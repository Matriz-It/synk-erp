'use client'

import { useState } from 'react'
import { toast } from 'sonner'
import { Info, KeyRound, Loader2, Plug, Trash2, Unplug } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Sheet, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle,
} from '@/components/ui/sheet'
import {
  connectIntegrationAction, createIntegrationAction, disconnectIntegrationAction,
  removeIntegrationAction, updateIntegrationAction,
  type GroupCompany, type IntegrationAccount, type IntegrationSettings, type MarketplaceCatalogEntry,
} from '@/app/actions/integrations'
import {
  FREIGHT_OPTIONS, LABEL_MODEL_OPTIONS, ORDER_STATUS_OPTIONS, STORES,
  StatusPill, StoreTile, Switch, formatDateTime,
} from './shared'

export interface Seller { id: string; name: string }

/** Conta aberta no painel: existente, ou nova (ainda sem id) de uma loja. */
export type SheetTarget =
  | { mode: 'edit'; account: IntegrationAccount }
  | { mode: 'create'; catalog: MarketplaceCatalogEntry }

type Tab = 'geral' | 'pedidos' | 'financeiro' | 'nota' | 'expedicao' | 'estoque'

const TABS: { id: Tab; label: string }[] = [
  { id: 'geral',      label: 'Geral' },
  { id: 'pedidos',    label: 'Pedidos' },
  { id: 'financeiro', label: 'Financeiro' },
  { id: 'nota',       label: 'Nota fiscal' },
  { id: 'expedicao',  label: 'Expedição' },
  { id: 'estoque',    label: 'Estoque e preço' },
]

const DEFAULT_SETTINGS: IntegrationSettings = {
  syncStock: true, stockSafetyMargin: 0, syncPrices: false, priceAdjustmentPercent: 0,
  importOrders: true, importStatuses: [], closeOrder: true,
  orderStatusOnImport: null, orderStatusOnInvoice: null,
  considerShipping: true, shippingAsSurcharge: false, considerDiscounts: true, sellerUserId: null,
  marketplaceCommissionPercent: null, deductFeesFromFinance: false,
  autoIssueNfe: false, sendInvoiceToMarketplace: false, freightModality: null,
  carrier: null, defaultVolumes: null, labelModel: 'etiqueta_declaracao',
  contentDeclaration: { tradeName: null, cnpj: null, cep: null },
}

// ── Máscaras e conversões ────────────────────────────────────────

function maskCNPJ(v: string) {
  return v.replace(/\D/g, '').slice(0, 14)
    .replace(/^(\d{2})(\d)/, '$1.$2')
    .replace(/^(\d{2})\.(\d{3})(\d)/, '$1.$2.$3')
    .replace(/\.(\d{3})(\d)/, '.$1/$2')
    .replace(/(\d{4})(\d)/, '$1-$2')
}
function maskCEP(v: string) {
  return v.replace(/\D/g, '').slice(0, 8).replace(/^(\d{5})(\d)/, '$1-$2')
}
const toText = (n: number | null) => (n === null || n === undefined ? '' : String(n).replace('.', ','))
const toNumber = (s: string): number | null => {
  const t = s.trim().replace(',', '.')
  if (!t) return null
  const n = Number(t)
  return Number.isFinite(n) ? n : NaN
}

// ── Painel ───────────────────────────────────────────────────────

export function AccountSheet({ target, catalog, sellers, companies, onClose, onSaved, onRemoved, onConnectStore }: {
  target: SheetTarget | null
  catalog: MarketplaceCatalogEntry[]
  sellers: Seller[]
  companies: GroupCompany[]
  onClose: () => void
  onSaved: (account: IntegrationAccount) => void
  onRemoved: (id: string) => void
  /** Site próprio: abre o formulário de URL + chave */
  onConnectStore: (account: IntegrationAccount) => void
}) {
  const key = target ? (target.mode === 'edit' ? target.account.id : `new-${target.catalog.provider}`) : 'none'
  return (
    <Sheet open={!!target} onOpenChange={(o) => { if (!o) onClose() }}>
      <SheetContent className="w-full gap-0 bg-white p-0 sm:max-w-2xl">
        {target && (
          // key: reinicia o formulário ao trocar de conta
          <AccountForm
            key={key}
            target={target}
            catalog={catalog}
            sellers={sellers}
            companies={companies}
            onClose={onClose}
            onSaved={onSaved}
            onRemoved={onRemoved}
            onConnectStore={onConnectStore}
          />
        )}
      </SheetContent>
    </Sheet>
  )
}

function AccountForm({ target, catalog, sellers, companies, onClose, onSaved, onRemoved, onConnectStore }: {
  target: SheetTarget
  catalog: MarketplaceCatalogEntry[]
  sellers: Seller[]
  companies: GroupCompany[]
  onClose: () => void
  onSaved: (account: IntegrationAccount) => void
  onRemoved: (id: string) => void
  onConnectStore: (account: IntegrationAccount) => void
}) {
  const account = target.mode === 'edit' ? target.account : null
  const provider = account?.provider ?? (target.mode === 'create' ? target.catalog.provider : 'mercado_livre')
  const entry = catalog.find((c) => c.provider === provider)!
  const store = STORES[provider]
  const isStore = provider === 'loja_propria'

  const initial: IntegrationSettings = account?.settings ?? {
    ...DEFAULT_SETTINGS, importStatuses: [...entry.defaultImportStatuses],
  }

  const [tab, setTab] = useState<Tab>('geral')
  const [description, setDescription] = useState(account?.description ?? '')
  const [companyId, setCompanyId] = useState(account?.companyId ?? companies[0]?.id ?? '')
  const [active, setActive] = useState(account?.active ?? true)
  const [s, setS] = useState<IntegrationSettings>(initial)
  // Campos numéricos editados como texto
  const [safetyMargin, setSafetyMargin] = useState(String(initial.stockSafetyMargin))
  const [priceAdjust, setPriceAdjust] = useState(toText(initial.priceAdjustmentPercent))
  const [commission, setCommission] = useState(toText(initial.marketplaceCommissionPercent))
  const [volumes, setVolumes] = useState(toText(initial.defaultVolumes))
  const [cnpj, setCnpj] = useState(maskCNPJ(initial.contentDeclaration.cnpj ?? ''))
  const [cep, setCep] = useState(maskCEP(initial.contentDeclaration.cep ?? ''))

  const [busy, setBusy] = useState<null | 'save' | 'connect' | 'disconnect' | 'remove'>(null)

  function set<K extends keyof IntegrationSettings>(k: K, v: IntegrationSettings[K]) {
    setS((prev) => ({ ...prev, [k]: v }))
  }
  function toggleStatus(value: string) {
    set('importStatuses', s.importStatuses.includes(value)
      ? s.importStatuses.filter((x) => x !== value)
      : [...s.importStatuses, value])
  }

  /** Monta e valida o payload; devolve a mensagem de erro e a aba dela, se houver. */
  function build(): { settings: IntegrationSettings } | { error: string; tab: Tab } {
    if (!description.trim()) return { error: 'Informe a descrição da conta', tab: 'geral' }
    if (s.importOrders && s.importStatuses.length === 0)
      return { error: 'Selecione ao menos um status de pedido para importar', tab: 'pedidos' }

    const margin = toNumber(safetyMargin) ?? 0
    if (!Number.isInteger(margin) || margin < 0) return { error: 'Estoque de segurança deve ser um número inteiro, 0 ou maior', tab: 'estoque' }
    const adjust = toNumber(priceAdjust) ?? 0
    if (Number.isNaN(adjust) || adjust < -90 || adjust > 500) return { error: 'Ajuste de preço deve estar entre -90% e 500%', tab: 'estoque' }
    const comm = toNumber(commission)
    if (comm !== null && (Number.isNaN(comm) || comm < 0 || comm > 100)) return { error: 'Comissão deve estar entre 0% e 100%', tab: 'financeiro' }
    const vol = toNumber(volumes)
    if (vol !== null && (!Number.isInteger(vol) || vol < 1 || vol > 999)) return { error: 'Volume padrão deve ser um número inteiro de 1 a 999', tab: 'expedicao' }
    const cnpjDigits = cnpj.replace(/\D/g, '')
    if (cnpjDigits && cnpjDigits.length !== 14) return { error: 'CNPJ da declaração de conteúdo inválido', tab: 'expedicao' }
    const cepDigits = cep.replace(/\D/g, '')
    if (cepDigits && cepDigits.length !== 8) return { error: 'CEP da declaração de conteúdo inválido', tab: 'expedicao' }

    return {
      settings: {
        ...s,
        stockSafetyMargin: margin,
        priceAdjustmentPercent: adjust,
        marketplaceCommissionPercent: comm,
        defaultVolumes: vol,
        carrier: s.carrier?.trim() || null,
        contentDeclaration: {
          tradeName: s.contentDeclaration.tradeName?.trim() || null,
          cnpj: cnpjDigits || null,
          cep: cepDigits || null,
        },
      },
    }
  }

  async function save() {
    const built = build()
    if ('error' in built) { setTab(built.tab); toast.error(built.error); return }

    setBusy('save')
    const payload = {
      description: description.trim(), active, settings: built.settings,
      ...(!account && companyId ? { companyId } : {}),
    }
    const result = account
      ? await updateIntegrationAction(account.id, payload)
      : await createIntegrationAction(provider, payload)
    setBusy(null)
    if ('error' in result) { toast.error(result.error); return }
    onSaved(result)
    toast.success(account ? 'Conta atualizada' : `Conta ${result.description} criada`)
    onClose()
  }

  async function connect() {
    if (!account) return
    if (isStore) { onConnectStore(account); return }
    setBusy('connect')
    const result = await connectIntegrationAction(account.id)
    setBusy(null)
    if ('error' in result) { toast.info(result.error); return }
    window.location.assign(result.authorizationUrl)
  }

  async function disconnect() {
    if (!account) return
    if (!window.confirm(`Desconectar ${account.description}? Pedidos e estoque deixam de sincronizar.`)) return
    setBusy('disconnect')
    const result = await disconnectIntegrationAction(account.id)
    setBusy(null)
    if ('error' in result) { toast.error(result.error); return }
    onSaved(result)
    toast.success(`${account.description} desconectada`)
  }

  async function remove() {
    if (!account) return
    if (!window.confirm(`Excluir a conta ${account.description}? A configuração dela será perdida.`)) return
    setBusy('remove')
    const result = await removeIntegrationAction(account.id)
    setBusy(null)
    if (result?.error) { toast.error(result.error); return }
    onRemoved(account.id)
    toast.success('Conta excluída')
    onClose()
  }

  return (
    <div className="flex h-full flex-col">
      <SheetHeader className="border-b border-[#E2E8F0] p-6 pb-0">
        <div className="flex items-center gap-3 pr-6">
          <StoreTile store={store} />
          <div className="min-w-0">
            <SheetTitle className="truncate font-display text-lg font-bold text-synk-navy">
              {account ? account.description : `Nova conta · ${entry.name}`}
            </SheetTitle>
            <SheetDescription className="text-[13px] text-[#64748B]">
              {entry.name}{account?.externalShopId ? ` · Código ${account.externalShopId}` : ''}
            </SheetDescription>
          </div>
          {account && <span className="ml-auto"><StatusPill status={account.status} /></span>}
        </div>

        <nav className="-mb-px mt-4 flex gap-1 overflow-x-auto" aria-label="Seções">
          {TABS.map((t) => (
            <button
              key={t.id} type="button" onClick={() => setTab(t.id)}
              className={cn(
                'whitespace-nowrap border-b-2 px-3 py-2 text-[13px] font-medium transition-colors',
                tab === t.id ? 'border-synk-indigo text-synk-indigo' : 'border-transparent text-[#64748B] hover:text-synk-navy',
              )}
            >
              {t.label}
            </button>
          ))}
        </nav>
      </SheetHeader>

      <div className="flex-1 overflow-y-auto p-6">
        {tab === 'geral' && (
          <div className="flex flex-col gap-5">
            <Grid>
              <Field label="Descrição" required hint="Nome para identificar a conta (ex: o nome da loja)">
                <Input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Ex: Loja Oficial" maxLength={100} />
              </Field>
              <ToggleField label="Ativo" description="Conta pausada não importa pedidos nem sincroniza" checked={active} onChange={setActive} />
            </Grid>

            {companies.length > 1 && (
              <Field label="Empresa" hint={account ? 'Empresa que recebe os pedidos e o estoque desta loja' : 'Os pedidos e o estoque desta loja ficam nesta empresa'}>
                <select
                  value={companyId} disabled={!!account} onChange={(e) => setCompanyId(e.target.value)}
                  className="h-9 w-full rounded-md border border-[#E2E8F0] bg-white px-3 text-[13px] text-synk-navy outline-none focus:border-synk-indigo disabled:bg-[#F8FAFC] disabled:text-[#64748B]"
                >
                  {companies.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </Field>
            )}

            <div className="rounded-lg border border-[#E2E8F0] p-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-[13px] font-semibold text-synk-navy">Conexão com {entry.name}</p>
                  <p className="text-[12px] text-[#64748B]">
                    {!account
                      ? 'Salve a conta para poder conectá-la.'
                      : isStore
                        ? 'Informe a URL da API e a chave de integração geradas no painel do site.'
                        : 'Autorize o acesso do Synk à sua conta na loja.'}
                  </p>
                </div>
                {account?.status === 'connected' ? (
                  <Button variant="ghost" onClick={disconnect} disabled={!!busy}
                    className="h-8 px-2 text-[12px] text-synk-danger hover:bg-synk-danger-bg hover:text-synk-danger">
                    {busy === 'disconnect' ? <Loader2 className="size-3.5 animate-spin" /> : <Unplug className="size-3.5" strokeWidth={1.5} />}
                    Desconectar
                  </Button>
                ) : (
                  <Button onClick={connect} disabled={!account || !!busy}
                    className="h-8 bg-synk-indigo px-3 text-[12px] font-semibold hover:bg-synk-indigo-hover">
                    {busy === 'connect' ? <Loader2 className="size-3.5 animate-spin" /> : <Plug className="size-3.5" strokeWidth={1.5} />}
                    Conectar
                  </Button>
                )}
              </div>
              <dl className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
                <ReadOnly label={isStore ? 'Endereço da loja' : 'Código da integração'} value={account?.externalShopId ?? '—'} />
                <ReadOnly label="Conectada em" value={formatDateTime(account?.connectedAt ?? null)} />
                <ReadOnly label="Última sincronização" value={formatDateTime(account?.lastSyncAt ?? null)} />
              </dl>
              <p className="mt-4 flex items-start gap-2 rounded-md bg-[#F8FAFC] px-3 py-2.5 text-[12px] leading-relaxed text-[#64748B]">
                <KeyRound className="mt-0.5 size-3.5 shrink-0 text-synk-indigo" strokeWidth={1.5} />
                {isStore
                  ? 'A chave de integração e o segredo dos avisos automáticos ficam guardados criptografados. Para trocar a chave, gere outra no painel do site e conecte de novo.'
                  : 'Tokens e chaves de acesso são gerados automaticamente quando você conecta a conta e ficam guardados com segurança. Não é preciso copiar nenhuma chave.'}
              </p>
            </div>
          </div>
        )}

        {tab === 'pedidos' && (
          <div className="flex flex-col gap-5">
            <ToggleField label="Importar pedidos" description="Pedidos da loja entram em Vendas › Pedidos" checked={s.importOrders} onChange={(v) => set('importOrders', v)} />

            <Field label="Status do pedido na loja" required={s.importOrders} hint="O pedido é importado quando chega a um destes status">
              <div className="flex flex-wrap gap-1.5">
                {entry.orderStatuses.map((st) => {
                  const on = s.importStatuses.includes(st.value)
                  return (
                    <button
                      key={st.value} type="button" disabled={!s.importOrders} onClick={() => toggleStatus(st.value)}
                      aria-pressed={on}
                      className={cn(
                        'rounded-full border px-2.5 py-1 text-[12px] font-medium transition-colors disabled:opacity-50',
                        on ? 'border-synk-indigo bg-synk-indigo-light text-synk-indigo' : 'border-[#E2E8F0] bg-white text-[#64748B] hover:border-synk-indigo/40',
                      )}
                    >
                      {st.label} <span className="font-mono text-[10px] opacity-60">{st.value}</span>
                    </button>
                  )
                })}
              </div>
            </Field>

            <Grid>
              <ToggleField label="Fechar pedido de venda" description="Conclui o pedido no Synk automaticamente ao importar" checked={s.closeOrder} onChange={(v) => set('closeOrder', v)} />
              <Field label="Vendedor responsável pela venda" hint="Registrado como vendedor dos pedidos importados">
                <Select value={s.sellerUserId ?? ''} onChange={(v) => set('sellerUserId', v || null)}
                  options={[{ value: '', label: 'Nenhum' }, ...sellers.map((x) => ({ value: x.id, label: x.name }))]} />
              </Field>
              <Field label="Status do pedido após entrar no ERP">
                <Select value={s.orderStatusOnImport ?? ''} onChange={(v) => set('orderStatusOnImport', (v || null) as IntegrationSettings['orderStatusOnImport'])}
                  options={[{ value: '', label: 'Padrão do sistema' }, ...ORDER_STATUS_OPTIONS]} />
              </Field>
              <Field label="Status do pedido após faturar">
                <Select value={s.orderStatusOnInvoice ?? ''} onChange={(v) => set('orderStatusOnInvoice', (v || null) as IntegrationSettings['orderStatusOnInvoice'])}
                  options={[{ value: '', label: 'Não alterar' }, ...ORDER_STATUS_OPTIONS]} />
              </Field>
            </Grid>

            <div className="divide-y divide-[#E2E8F0] rounded-lg border border-[#E2E8F0]">
              <ToggleRow label="Considerar o valor do frete no pedido de venda" checked={s.considerShipping} onChange={(v) => set('considerShipping', v)} />
              <ToggleRow label="Considerar frete como acréscimo" description="O frete entra como acréscimo, e não como valor de frete" checked={s.shippingAsSurcharge} disabled={!s.considerShipping} onChange={(v) => set('shippingAsSurcharge', v)} />
              <ToggleRow label="Considerar o valor do desconto/acréscimo no pedido de venda" checked={s.considerDiscounts} onChange={(v) => set('considerDiscounts', v)} />
            </div>
          </div>
        )}

        {tab === 'financeiro' && (
          <div className="flex flex-col gap-5">
            <Grid>
              <Field label="Comissão do marketplace (%)" hint="Usada quando a loja não informa a tarifa do pedido">
                <Suffixed suffix="%">
                  <Input inputMode="decimal" value={commission} onChange={(e) => setCommission(e.target.value.replace(/[^\d,.]/g, ''))} placeholder="Ex: 16,5" />
                </Suffixed>
              </Field>
              <ToggleField label="Deduzir taxas/comissão do financeiro" description="Contas a Receber recebe o valor líquido, já sem as tarifas" checked={s.deductFeesFromFinance} onChange={(v) => set('deductFeesFromFinance', v)} />
            </Grid>
          </div>
        )}

        {tab === 'nota' && (
          <div className="flex flex-col gap-5">
            <Notice>A emissão de NF-e ainda está em desenvolvimento no Synk. Estas opções passam a valer quando ela for liberada.</Notice>
            <div className="divide-y divide-[#E2E8F0] rounded-lg border border-[#E2E8F0]">
              <ToggleRow label="Geração automática de nota fiscal" description="Emite a NF-e assim que o pedido é importado" checked={s.autoIssueNfe} onChange={(v) => set('autoIssueNfe', v)} />
              <ToggleRow label="Enviar nota fiscal" description="Envia a chave e o XML da NF-e de volta para a loja" checked={s.sendInvoiceToMarketplace} onChange={(v) => set('sendInvoiceToMarketplace', v)} />
            </div>
            <Grid>
              <Field label="Modalidade de frete" hint="Usada na NF-e dos pedidos desta conta">
                <Select value={s.freightModality ?? ''} onChange={(v) => set('freightModality', (v || null) as IntegrationSettings['freightModality'])}
                  options={[{ value: '', label: 'Padrão da nota' }, ...FREIGHT_OPTIONS]} />
              </Field>
            </Grid>
          </div>
        )}

        {tab === 'expedicao' && (
          <div className="flex flex-col gap-5">
            <Grid>
              <Field label="Transportadora">
                <Input value={s.carrier ?? ''} onChange={(e) => set('carrier', e.target.value)} placeholder="Ex: Mercado Envios" maxLength={120} />
              </Field>
              <Field label="Volume padrão" hint="Quantidade de volumes por pedido">
                <Input inputMode="numeric" value={volumes} onChange={(e) => setVolumes(e.target.value.replace(/\D/g, ''))} placeholder="Ex: 1" />
              </Field>
              <Field label="Modelo de etiqueta" span>
                <Select value={s.labelModel} onChange={(v) => set('labelModel', v as IntegrationSettings['labelModel'])} options={LABEL_MODEL_OPTIONS} />
              </Field>
            </Grid>

            <div className="flex flex-col gap-3">
              <SectionTitle hint="Remetente impresso na declaração. Em branco, usa os dados da empresa.">Declaração de conteúdo</SectionTitle>
              <Grid cols={3}>
                <Field label="Nome fantasia">
                  <Input value={s.contentDeclaration.tradeName ?? ''} maxLength={100}
                    onChange={(e) => set('contentDeclaration', { ...s.contentDeclaration, tradeName: e.target.value })} />
                </Field>
                <Field label="CNPJ">
                  <Input inputMode="numeric" className="font-mono" placeholder="00.000.000/0000-00" value={cnpj} onChange={(e) => setCnpj(maskCNPJ(e.target.value))} />
                </Field>
                <Field label="CEP">
                  <Input inputMode="numeric" className="font-mono" placeholder="00000-000" value={cep} onChange={(e) => setCep(maskCEP(e.target.value))} />
                </Field>
              </Grid>
            </div>
          </div>
        )}

        {tab === 'estoque' && (
          <div className="flex flex-col gap-5">
            <div className="divide-y divide-[#E2E8F0] rounded-lg border border-[#E2E8F0]">
              <ToggleRow label="Sincronizar estoque" description="O estoque do Synk é enviado para os anúncios da conta" checked={s.syncStock} onChange={(v) => set('syncStock', v)} />
              <ToggleRow label="Sincronizar preços" description="O preço do Synk, com o ajuste abaixo, é enviado para a loja" checked={s.syncPrices} onChange={(v) => set('syncPrices', v)} />
            </div>
            <Grid>
              <Field label="Estoque de segurança" hint="Unidades retidas do estoque enviado à loja">
                <Suffixed suffix="un.">
                  <Input inputMode="numeric" value={safetyMargin} disabled={!s.syncStock} onChange={(e) => setSafetyMargin(e.target.value.replace(/\D/g, ''))} />
                </Suffixed>
              </Field>
              <Field label="Ajuste de preço" hint="Sobre o preço do Synk (ex: 10 = +10%)">
                <Suffixed suffix="%">
                  <Input inputMode="decimal" value={priceAdjust} disabled={!s.syncPrices} onChange={(e) => setPriceAdjust(e.target.value.replace(/[^\d,.-]/g, ''))} />
                </Suffixed>
              </Field>
            </Grid>
          </div>
        )}
      </div>

      <SheetFooter className="mt-0 flex-row items-center border-t border-[#E2E8F0] p-4 px-6">
        {account && (
          <Button variant="ghost" onClick={remove} disabled={!!busy}
            className="h-10 px-3 text-synk-danger hover:bg-synk-danger-bg hover:text-synk-danger">
            {busy === 'remove' ? <Loader2 className="size-4 animate-spin" /> : <Trash2 className="size-4" strokeWidth={1.5} />}
            Excluir conta
          </Button>
        )}
        <div className="ml-auto flex gap-2">
          <Button variant="ghost" onClick={onClose} disabled={!!busy} className="h-10 text-[#64748B]">Cancelar</Button>
          <Button onClick={save} disabled={!!busy} className="h-10 bg-synk-indigo px-5 font-semibold hover:bg-synk-indigo-hover">
            {busy === 'save' && <Loader2 className="size-4 animate-spin" />}
            {account ? 'Salvar' : 'Criar conta'}
          </Button>
        </div>
      </SheetFooter>
    </div>
  )
}

// ── Peças do formulário ──────────────────────────────────────────

function Grid({ children, cols = 2 }: { children: React.ReactNode; cols?: 2 | 3 }) {
  return <div className={cn('grid grid-cols-1 gap-4', cols === 2 ? 'sm:grid-cols-2' : 'sm:grid-cols-3')}>{children}</div>
}

function Field({ label, required, hint, span, children }: {
  label: string; required?: boolean; hint?: string; span?: boolean; children: React.ReactNode
}) {
  return (
    <div className={cn('flex flex-col gap-1.5', span && 'sm:col-span-2')}>
      <Label className="text-[13px] font-medium text-synk-navy">
        {label}{required && <span className="text-synk-danger"> *</span>}
      </Label>
      {children}
      {hint && <p className="text-[11px] text-[#94A3B8]">{hint}</p>}
    </div>
  )
}

function Select({ value, onChange, options }: {
  value: string; onChange: (v: string) => void; options: { value: string; label: string }[]
}) {
  return (
    <select value={value} onChange={(e) => onChange(e.target.value)}
      className="h-9 w-full rounded-md border border-[#E2E8F0] bg-white px-3 text-sm text-synk-navy focus:border-synk-indigo focus:outline-none focus:ring-2 focus:ring-synk-indigo/20">
      {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
    </select>
  )
}

function Suffixed({ suffix, children }: { suffix: string; children: React.ReactNode }) {
  return (
    <div className="relative [&_input]:pr-10">
      {children}
      <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[12px] text-[#94A3B8]">{suffix}</span>
    </div>
  )
}

function ToggleField({ label, description, checked, onChange }: {
  label: string; description?: string; checked: boolean; onChange: (v: boolean) => void
}) {
  return (
    <div className="flex items-start justify-between gap-4 rounded-lg border border-[#E2E8F0] p-3.5">
      <div>
        <p className="text-[13px] font-medium text-synk-navy">{label}</p>
        {description && <p className="text-[12px] leading-relaxed text-[#64748B]">{description}</p>}
      </div>
      <Switch checked={checked} onChange={onChange} label={label} />
    </div>
  )
}

function ToggleRow({ label, description, checked, disabled, onChange }: {
  label: string; description?: string; checked: boolean; disabled?: boolean; onChange: (v: boolean) => void
}) {
  return (
    <div className={cn('flex items-start justify-between gap-4 p-3.5', disabled && 'opacity-50')}>
      <div>
        <p className="text-[13px] font-medium text-synk-navy">{label}</p>
        {description && <p className="text-[12px] leading-relaxed text-[#64748B]">{description}</p>}
      </div>
      <Switch checked={checked} onChange={(v) => { if (!disabled) onChange(v) }} label={label} />
    </div>
  )
}

function ReadOnly({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-[11px] text-[#94A3B8]">{label}</dt>
      <dd className="truncate font-mono text-[13px] text-synk-navy">{value}</dd>
    </div>
  )
}

function SectionTitle({ children, hint }: { children: React.ReactNode; hint?: string }) {
  return (
    <div>
      <h3 className="text-[11px] font-semibold uppercase tracking-wide text-[#94A3B8]">{children}</h3>
      {hint && <p className="text-[12px] text-[#64748B]">{hint}</p>}
    </div>
  )
}

function Notice({ children }: { children: React.ReactNode }) {
  return (
    <p className="flex items-start gap-2 rounded-md border border-synk-info/20 bg-synk-info-bg px-3 py-2.5 text-[12px] leading-relaxed text-synk-info">
      <Info className="mt-0.5 size-3.5 shrink-0" strokeWidth={1.5} />{children}
    </p>
  )
}
