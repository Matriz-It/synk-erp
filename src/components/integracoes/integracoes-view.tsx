'use client'

import { useEffect, useMemo, useState } from 'react'
import { usePathname, useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { ChevronDown, ExternalLink, Info, Plus, RefreshCw, Search } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  connectIntegrationAction, disconnectIntegrationAction, removeIntegrationAction,
  type GroupCompany, type IntegrationAccount, type IntegrationSettings, type MarketplaceCatalogEntry, type MarketplaceProvider,
} from '@/app/actions/integrations'
import { AccountSheet, type Seller, type SheetTarget } from './account-sheet'
import { ConnectStoreDialog } from './connect-store-dialog'
import { SyncProductsDialog } from './sync-products-dialog'
import { STORES, StatusPill, StoreTile, formatDateTime } from './shared'

/** Lojas previstas para as próximas etapas (só exibição). */
const COMING_SOON = [
  { name: 'Amazon', mark: 'A' },
  { name: 'Magalu', mark: 'M' },
  { name: 'Shein', mark: 'SH' },
  { name: 'Shopify', mark: 'SY' },
  { name: 'Nuvemshop', mark: 'N' },
  { name: 'Americanas', mark: 'AM' },
]

/** Página de cadastro de vendedor de cada loja ("Abrir uma loja no ..."). */
const SELLER_SIGNUP: Partial<Record<MarketplaceProvider, string>> = {
  mercado_livre: 'https://www.mercadolivre.com.br/vender',
  shopee: 'https://seller.shopee.com.br',
  tiktok_shop: 'https://seller-br.tiktok.com',
}

type PlatformTab = 'plataformas' | 'em_breve'
type StatusFilter = 'all' | 'active' | 'inactive'

/** Contas com sincronização de produtos/anúncios, estoque e pedidos */
const canSync = (a: IntegrationAccount) =>
  (a.provider === 'loja_propria' || a.provider === 'mercado_livre') && a.status === 'connected'

export function IntegracoesView({ catalog, companies, initialAccounts, sellers, notice }: {
  catalog: MarketplaceCatalogEntry[]
  /** Empresas do grupo: as integrações valem para todas */
  companies: GroupCompany[]
  initialAccounts: IntegrationAccount[]
  sellers: Seller[]
  /** Resultado da volta do login no marketplace */
  notice?: { type: 'success' | 'error'; message: string } | null
}) {
  const router = useRouter()
  const pathname = usePathname()
  const [accounts, setAccounts] = useState(initialAccounts)

  const [target, setTarget] = useState<SheetTarget | null>(null)
  const [platformTab, setPlatformTab] = useState<PlatformTab>('plataformas')
  const [selected, setSelected] = useState<MarketplaceProvider | null>(catalog[0]?.provider ?? null)
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all')
  const [query, setQuery] = useState('')
  const [busyId, setBusyId] = useState<string | null>(null)
  /** Site próprio aguardando URL + chave */
  const [storeTarget, setStoreTarget] = useState<IntegrationAccount | null>(null)
  /** Site próprio aguardando a sincronização de produtos */
  // Conta do ML recém-conectada: já abre a primeira sincronização
  const [syncTarget, setSyncTarget] = useState<IntegrationAccount | null>(() =>
    notice?.type === 'success'
      ? initialAccounts.find((a) => a.provider === 'mercado_livre' && a.status === 'connected' && !a.productsSyncedAt) ?? null
      : null,
  )

  // Mostra o resultado da conexão uma vez e limpa a URL
  useEffect(() => {
    if (!notice) return
    if (notice.type === 'success') toast.success(notice.message)
    else toast.error(notice.message, { duration: 10000 })
    router.replace(pathname, { scroll: false })
  }, [notice, pathname, router])

  const selectedEntry = catalog.find((c) => c.provider === selected) ?? null
  const connected = accounts.filter((a) => a.status === 'connected').length

  const ofPlatform = useMemo(
    () => accounts.filter((a) => !selected || a.provider === selected),
    [accounts, selected],
  )
  const counts = {
    all: ofPlatform.length,
    active: ofPlatform.filter((a) => a.active).length,
    inactive: ofPlatform.filter((a) => !a.active).length,
  }
  const rows = useMemo(() => {
    const q = query.trim().toLowerCase()
    return ofPlatform
      .filter((a) => statusFilter === 'all' || (statusFilter === 'active' ? a.active : !a.active))
      .filter((a) => !q || [a.description, a.shopName, a.externalShopId].some((v) => v?.toLowerCase().includes(q)))
  }, [ofPlatform, statusFilter, query])

  function upsert(account: IntegrationAccount) {
    setAccounts((list) => list.some((a) => a.id === account.id)
      ? list.map((a) => (a.id === account.id ? account : a))
      : [...list, account])
  }

  async function connect(account: IntegrationAccount) {
    if (account.provider === 'loja_propria') { setStoreTarget(account); return }
    setBusyId(account.id)
    const result = await connectIntegrationAction(account.id)
    setBusyId(null)
    if ('error' in result) { toast.info(result.error); return }
    window.location.assign(result.authorizationUrl)
  }

  async function disconnect(account: IntegrationAccount) {
    if (!window.confirm(`Desconectar ${account.description}? Pedidos e estoque deixam de sincronizar.`)) return
    setBusyId(account.id)
    const result = await disconnectIntegrationAction(account.id)
    setBusyId(null)
    if ('error' in result) { toast.error(result.error); return }
    upsert(result)
    toast.success(`${account.description} desconectada`)
  }

  async function remove(account: IntegrationAccount) {
    if (!window.confirm(`Excluir a loja ${account.description}? A configuração dela será perdida.`)) return
    setBusyId(account.id)
    const result = await removeIntegrationAction(account.id)
    setBusyId(null)
    if (result?.error) { toast.error(result.error); return }
    setAccounts((list) => list.filter((a) => a.id !== account.id))
    toast.success('Loja excluída')
  }

  return (
    <div className="flex w-full flex-col gap-4">
      <div className="flex items-baseline gap-3">
        <h1 className="font-display text-2xl font-bold text-synk-navy">Integrações</h1>
        <span className="flex items-center gap-1.5 text-[14px] text-[#64748B]">
          Lojas integradas
          <span className="font-semibold text-synk-navy">{connected}/{accounts.length}</span>
          <span title="Lojas conectadas / lojas cadastradas">
            <Info className="size-3.5 text-[#94A3B8]" strokeWidth={1.75} />
          </span>
        </span>
      </div>

      {/* Plataformas */}
      <section className="rounded-lg border border-[#E2E8F0] bg-white p-5 shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
        <SegmentedTabs
          value={platformTab}
          onChange={setPlatformTab}
          options={[
            { value: 'plataformas', label: 'Plataformas', count: catalog.length },
            { value: 'em_breve', label: 'Em breve', count: COMING_SOON.length },
          ]}
        />

        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 2xl:grid-cols-6">
          {platformTab === 'plataformas'
            ? catalog.map((entry) => {
                const isSelected = entry.provider === selected
                return (
                  <button
                    key={entry.provider}
                    type="button"
                    onClick={() => { setSelected(entry.provider); setStatusFilter('all'); setQuery('') }}
                    aria-pressed={isSelected}
                    className={cn(
                      'flex items-center gap-3 rounded-md border bg-white px-4 py-3.5 text-left transition-colors',
                      isSelected ? 'border-synk-indigo ring-1 ring-synk-indigo' : 'border-[#E2E8F0] hover:border-[#CBD5E1]',
                    )}
                  >
                    <StoreTile store={STORES[entry.provider]} size="sm" />
                    <div className="min-w-0">
                      <p className="truncate text-[14px] font-semibold text-synk-navy">{entry.name}</p>
                      <p className="text-[12px] text-[#94A3B8]">
                        Lojas: {accounts.filter((a) => a.provider === entry.provider).length}
                      </p>
                    </div>
                  </button>
                )
              })
            : COMING_SOON.map((s) => (
                <div key={s.name} className="flex items-center gap-3 rounded-md border border-dashed border-[#E2E8F0] px-4 py-3.5">
                  <StoreTile store={{ mark: s.mark, tile: 'bg-[#F1F5F9] text-[#94A3B8]' }} size="sm" />
                  <div className="min-w-0">
                    <p className="truncate text-[14px] font-semibold text-[#64748B]">{s.name}</p>
                    <p className="text-[12px] text-[#94A3B8]">Em breve</p>
                  </div>
                </div>
              ))}
        </div>
      </section>

      {/* Lojas da plataforma selecionada */}
      <section className="rounded-lg border border-[#E2E8F0] bg-white shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
        <header className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] px-5 py-4">
          <h2 className="font-display text-[16px] font-bold text-synk-navy">Integrações de lojas</h2>
          {selectedEntry && SELLER_SIGNUP[selectedEntry.provider] && (
            <a
              href={SELLER_SIGNUP[selectedEntry.provider]} target="_blank" rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-[13px] text-[#475569] hover:text-synk-indigo"
            >
              Abrir uma loja no {selectedEntry.name}
              <ExternalLink className="size-3.5" strokeWidth={1.75} />
            </a>
          )}
          {selectedEntry?.provider === 'loja_propria' && (
            <span className="text-[13px] text-[#64748B]">Para sites que implementam a API Synk para lojas próprias</span>
          )}
        </header>

        <div className="flex flex-col gap-4 p-5">
          <div className="flex flex-wrap items-center gap-3">
            <SegmentedTabs
              value={statusFilter}
              onChange={setStatusFilter}
              options={[
                { value: 'all', label: 'Tudo', count: counts.all },
                { value: 'active', label: 'Ativo', count: counts.active },
                { value: 'inactive', label: 'Inativo', count: counts.inactive },
              ]}
            />
            <div className="relative w-full sm:w-72">
              <Input
                value={query} onChange={(e) => setQuery(e.target.value)}
                placeholder="Nome da sua loja" aria-label="Buscar loja"
                className="h-9 pr-9 text-[13px]"
              />
              <Search className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-[#94A3B8]" strokeWidth={1.75} />
            </div>
            <Button
              onClick={() => selectedEntry && setTarget({ mode: 'create', catalog: selectedEntry })}
              disabled={!selectedEntry}
              className="h-9 bg-synk-indigo text-[13px] font-semibold hover:bg-synk-indigo-hover sm:ml-auto"
            >
              <Plus className="size-4" strokeWidth={2} />Conectar loja
            </Button>
          </div>

          <div className="overflow-x-auto rounded-md border border-[#E2E8F0]">
            <table className="w-full min-w-[900px] text-left text-[13px]">
              <thead className="bg-[#F8FAFC] text-[#475569]">
                <tr>
                  <Th>Nome da sua loja</Th>
                  <Th>Nome/ID na plataforma</Th>
                  <Th>Sincroniza</Th>
                  <Th>Status</Th>
                  <Th>Conectada em</Th>
                  <Th>Última sincronização</Th>
                  <Th className="w-36">Ações</Th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {rows.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-12 text-center">
                      <p className="text-[13px] font-medium text-synk-navy">
                        {ofPlatform.length === 0
                          ? selectedEntry?.provider === 'loja_propria'
                            ? 'Nenhum site próprio conectado'
                            : `Nenhuma loja do ${selectedEntry?.name ?? 'marketplace'} conectada`
                          : 'Nenhuma loja encontrada'}
                      </p>
                      <p className="mt-1 text-[12px] text-[#94A3B8]">
                        {ofPlatform.length === 0 ? 'Clique em "Conectar loja" para adicionar a primeira.' : 'Ajuste a busca ou o filtro.'}
                      </p>
                    </td>
                  </tr>
                ) : rows.map((a) => (
                  <tr key={a.id} className="align-top transition-colors hover:bg-[#F8FAFC]">
                    <td className="px-4 py-3.5">
                      <button
                        type="button" onClick={() => setTarget({ mode: 'edit', account: a })}
                        className="text-left font-medium text-synk-navy hover:text-synk-indigo"
                      >
                        {a.description}
                      </button>
                      {companies.length > 1 && (
                        <p className="text-[12px] text-[#64748B]">{companies.find((c) => c.id === a.companyId)?.name ?? '—'}</p>
                      )}
                      <div className="mt-1">
                        <span className={cn(
                          'rounded-sm px-1.5 py-0.5 text-[11px] font-medium',
                          a.active ? 'bg-synk-success-bg text-synk-success' : 'bg-[#F1F5F9] text-[#64748B]',
                        )}>
                          {a.active ? 'Ativa' : 'Pausada'}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <p className="text-synk-navy">{a.shopName ?? '—'}</p>
                      <p className="font-mono text-[12px] text-[#94A3B8]">{a.externalShopId ?? 'Não conectada'}</p>
                      {canSync(a) && (
                        <p className="mt-1 text-[12px] text-[#64748B]">
                          {a.productsSyncedAt
                            ? `${a.linkedProducts} ${a.provider === 'mercado_livre' ? 'anúncios vinculados' : 'produtos vinculados'}`
                            : a.provider === 'mercado_livre' ? 'Anúncios ainda não sincronizados' : 'Produtos ainda não sincronizados'}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3.5"><SyncSummary settings={a.settings} /></td>
                    <td className="px-4 py-3.5">
                      <StatusPill status={a.status} />
                      {a.lastError && a.status !== 'disconnected' && (
                        <p className={cn('mt-1 max-w-[200px] text-[11px]', a.status === 'error' ? 'text-synk-danger' : 'text-[#B45309]')}>
                          {a.lastError}
                        </p>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3.5 text-[#475569]">{formatDateTime(a.connectedAt)}</td>
                    <td className="whitespace-nowrap px-4 py-3.5 text-[#475569]">{formatDateTime(a.lastSyncAt)}</td>
                    <td className="px-4 py-3.5">
                      <div className="flex flex-col items-start gap-1.5">
                        {canSync(a) && (
                          <button
                            type="button" onClick={() => setSyncTarget(a)}
                            className="inline-flex items-center gap-1 text-left font-medium text-synk-indigo hover:underline"
                          >
                            {(a.provider === 'mercado_livre' ? 'Sincronizar anúncios' : 'Sincronizar produtos') + (a.productsSyncedAt ? '' : ' (pendente)')}
                          </button>
                        )}
                        <button
                          type="button" disabled={busyId === a.id} onClick={() => connect(a)}
                          className="inline-flex items-center gap-1 font-medium text-synk-indigo hover:underline disabled:opacity-50"
                        >
                          {busyId === a.id && <RefreshCw className="size-3.5 animate-spin" strokeWidth={2} />}
                          {a.status === 'disconnected' ? 'Conectar' : 'Reconectar'}
                        </button>
                        <DropdownMenu modal={false}>
                          <DropdownMenuTrigger className="inline-flex items-center gap-0.5 font-medium text-synk-indigo hover:underline focus:outline-none">
                            Mais<ChevronDown className="size-3.5" strokeWidth={2} />
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="start" className="w-44">
                            <DropdownMenuItem onSelect={() => setTarget({ mode: 'edit', account: a })}>
                              Configurações
                            </DropdownMenuItem>
                            {a.status !== 'disconnected' && (
                              <DropdownMenuItem onSelect={() => disconnect(a)}>Desconectar</DropdownMenuItem>
                            )}
                            <DropdownMenuSeparator />
                            <DropdownMenuItem onSelect={() => remove(a)} className="text-synk-danger focus:text-synk-danger">
                              Excluir loja
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      <AccountSheet
        target={target}
        catalog={catalog}
        sellers={sellers}
        companies={companies}
        onClose={() => setTarget(null)}
        onSaved={(a) => {
          upsert(a)
          // Site próprio recém-criado: segue direto para a URL + chave
          if (target?.mode === 'create' && a.provider === 'loja_propria') setStoreTarget(a)
          setTarget((t) => (t?.mode === 'edit' ? { mode: 'edit', account: a } : t))
        }}
        onRemoved={(id) => setAccounts((list) => list.filter((a) => a.id !== id))}
        onConnectStore={(a) => { setTarget(null); setStoreTarget(a) }}
      />

      <ConnectStoreDialog
        account={storeTarget}
        onClose={() => setStoreTarget(null)}
        onConnected={(a) => {
          upsert(a)
          // Primeira conexão: segue para a sincronização dos produtos
          if (!a.productsSyncedAt) setSyncTarget(a)
        }}
      />

      <SyncProductsDialog
        account={syncTarget}
        onClose={() => setSyncTarget(null)}
        onSynced={upsert}
      />
    </div>
  )
}

function SegmentedTabs<T extends string>({ value, onChange, options }: {
  value: T
  onChange: (v: T) => void
  options: { value: T; label: string; count: number }[]
}) {
  return (
    <div role="tablist" className="inline-flex">
      {options.map((o, i) => {
        const active = o.value === value
        return (
          <button
            key={o.value} type="button" role="tab" aria-selected={active}
            onClick={() => onChange(o.value)}
            className={cn(
              'relative h-9 border px-3.5 text-[13px] transition-colors',
              i === 0 ? 'rounded-l-md' : '-ml-px',
              i === options.length - 1 && 'rounded-r-md',
              active
                ? 'z-10 border-synk-indigo bg-synk-indigo-light/40 text-synk-indigo'
                : 'border-[#E2E8F0] bg-white text-synk-navy hover:bg-[#F8FAFC]',
            )}
          >
            {o.label} <span className={active ? 'text-synk-indigo' : 'text-[#94A3B8]'}>{o.count}</span>
          </button>
        )
      })}
    </div>
  )
}

function Th({ children, className }: { children: React.ReactNode; className?: string }) {
  return <th className={cn('px-4 py-3 text-[13px] font-medium', className)}>{children}</th>
}

/** O que está ligado na loja, em texto curto. */
function SyncSummary({ settings }: { settings: IntegrationSettings }) {
  const on = [
    settings.importOrders && 'Pedidos',
    settings.syncStock && 'Estoque',
    settings.syncPrices && 'Preços',
    settings.autoIssueNfe && 'NF-e',
  ].filter(Boolean)
  return <span className="text-[#475569]">{on.length ? on.join(' · ') : '—'}</span>
}
