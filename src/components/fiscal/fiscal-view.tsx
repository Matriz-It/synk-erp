'use client'

import { useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { AlertTriangle, Info, Loader2, MoreHorizontal, Pencil, Plus, Settings, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { cn } from '@/lib/utils'
import {
  deleteFiscalAccountAction, deleteTaxClassAction, saveFiscalSettingsAction, updateFiscalAccountAction,
  type FiscalAccount, type FiscalSettings, type TaxClass,
} from '@/app/actions/fiscal'
import type { GroupCompany } from '@/app/actions/integrations'
import { StoresDialog } from './stores-dialog'
import { TaxClassDialog } from './tax-class-dialog'
import { Field, Toggle, certRemaining, crtLabel, formatCnpj, productValueLabel, selectClass } from './shared'

type Tab = 'empresas' | 'impostos' | 'config'

export function FiscalView({ companies, initialAccounts, initialTaxClasses, initialSettings }: {
  companies: GroupCompany[]
  initialAccounts: FiscalAccount[]
  initialTaxClasses: TaxClass[]
  initialSettings: FiscalSettings | null
}) {
  const [tab, setTab] = useState<Tab>('empresas')
  const [accounts, setAccounts] = useState(initialAccounts)
  const [taxClasses, setTaxClasses] = useState(initialTaxClasses)

  const tabs: { id: Tab; label: string; count?: number }[] = [
    { id: 'empresas', label: 'Empresas', count: accounts.length },
    { id: 'impostos', label: 'Classe de Impostos', count: taxClasses.length },
    { id: 'config', label: 'Configuração' },
  ]

  return (
    <div className="flex w-full flex-col gap-4">
      <div>
        <h1 className="font-display text-2xl font-bold text-synk-navy">Configurações fiscais</h1>
        <p className="mt-1 text-[13px] text-[#64748B]">
          Notas fiscais (NF-e e NFC-e) de todas as empresas do grupo{companies.length > 1 ? ` · ${companies.length} empresas` : ''}.
        </p>
      </div>

      <div className="rounded-lg border border-[#E2E8F0] bg-white">
        <div className="flex gap-6 border-b border-[#E2E8F0] px-5" role="tablist">
          {tabs.map((t) => (
            <button
              key={t.id} type="button" role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)}
              className={cn(
                '-mb-px border-b-2 py-3.5 text-[14px] font-medium transition-colors',
                tab === t.id ? 'border-synk-indigo text-synk-indigo' : 'border-transparent text-[#64748B] hover:text-synk-navy',
              )}
            >
              {t.label}{t.count !== undefined && <span className="ml-1.5">{t.count}</span>}
            </button>
          ))}
        </div>

        <div className="p-5">
          {tab === 'empresas' && <AccountsTab accounts={accounts} setAccounts={setAccounts} companies={companies} />}
          {tab === 'impostos' && <TaxClassesTab taxClasses={taxClasses} setTaxClasses={setTaxClasses} />}
          {tab === 'config' && <SettingsTab initial={initialSettings} />}
        </div>
      </div>
    </div>
  )
}

// ── Empresas (contas da nota fiscal) ─────────────────────────────

function AccountsTab({ accounts, setAccounts, companies }: {
  accounts: FiscalAccount[]
  setAccounts: (fn: (a: FiscalAccount[]) => FiscalAccount[]) => void
  companies: GroupCompany[]
}) {
  const router = useRouter()
  const [storesOf, setStoresOf] = useState<FiscalAccount | null>(null)
  const [search, setSearch] = useState('')
  const q = search.trim().toLowerCase()
  const rows = q
    ? accounts.filter((a) => a.razaoSocial.toLowerCase().includes(q) || a.cnpj.includes(q.replace(/\D/g, '') || q))
    : accounts

  const replace = (a: FiscalAccount) => setAccounts((list) => list.map((x) => (x.id === a.id ? a : x)))

  async function toggleActive(a: FiscalAccount) {
    const res = await updateFiscalAccountAction(a.id, { active: !a.active })
    if ('error' in res) { toast.error(res.error); return }
    replace(res)
    toast.success(res.active ? 'Conta ativada' : 'Conta desativada')
  }

  async function remove(a: FiscalAccount) {
    if (!window.confirm(`Excluir a conta ${a.razaoSocial}? O certificado e as lojas associadas também saem.`)) return
    const res = await deleteFiscalAccountAction(a.id)
    if ('error' in res) { toast.error(res.error); return }
    setAccounts((list) => list.filter((x) => x.id !== a.id))
    toast.success('Conta excluída')
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Input
            value={search} onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por nome ou CNPJ" aria-label="Buscar conta" className="h-9 w-72 bg-white text-[13px]"
          />
          <span className="text-[13px] text-[#64748B]">
            Quantidade de empresas: <span className="font-semibold text-synk-navy">{accounts.length}</span>
          </span>
        </div>
        <Button asChild className="bg-synk-indigo hover:bg-synk-indigo-hover">
          <Link href="/dashboard/conta/fiscal/nova"><Plus className="size-4" />Adicionar empresa</Link>
        </Button>
      </div>

      <div className="overflow-x-auto rounded-md border border-[#E2E8F0]">
        <table className="w-full min-w-[1000px] text-left text-[13px]">
          <thead className="bg-[#F8FAFC] text-[#475569]">
            <tr>
              <Th>Conta da Nota Fiscal</Th>
              <Th>CNPJ</Th>
              <Th>Loja associada</Th>
              <Th>Classe de imposto padrão</Th>
              <Th>Certificado A1</Th>
              <Th>Estado</Th>
              <Th className="w-40">Ações</Th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E2E8F0]">
            {rows.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-12 text-center">
                  <p className="font-medium text-synk-navy">{accounts.length ? 'Nenhuma conta encontrada' : 'Nenhuma empresa emissora cadastrada'}</p>
                  <p className="mt-1 text-[12px] text-[#94A3B8]">
                    {accounts.length ? 'Ajuste a busca.' : 'Cadastre o CNPJ que emite as notas, envie o certificado A1 e associe as lojas.'}
                  </p>
                </td>
              </tr>
            ) : rows.map((a) => {
              const edit = `/dashboard/conta/fiscal/${a.id}`
              const company = companies.find((c) => c.id === a.companyId)
              const noStore = a.stores.length === 0
              return (
                <tr key={a.id} className="align-top hover:bg-[#F8FAFC]">
                  <td className="max-w-[260px] px-4 py-3.5">
                    <Link href={edit} className="font-medium text-synk-navy hover:text-synk-indigo">{a.razaoSocial}</Link>
                    {company && companies.length > 1 && <p className="text-[12px] text-[#94A3B8]">Empresa no Synk: {company.name}</p>}
                    {a.issues.length > 0 && (
                      <ul className="mt-1.5 flex flex-col gap-1">
                        {a.issues.map((i) => (
                          <li key={i} className="flex items-start gap-1 text-[12px] leading-snug text-synk-danger">
                            <AlertTriangle className="mt-0.5 size-3 shrink-0" />{i}
                          </li>
                        ))}
                      </ul>
                    )}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3.5 text-[#475569]">{formatCnpj(a.cnpj)}</td>
                  <td className="px-4 py-3.5">
                    {noStore ? (
                      <button type="button" onClick={() => setStoresOf(a)} className="text-synk-indigo hover:underline">
                        + Associar/Editar loja
                      </button>
                    ) : (
                      <StoresPopover account={a} onEdit={() => setStoresOf(a)} />
                    )}
                  </td>
                  <td className="px-4 py-3.5">
                    {a.defaultTaxClass ? (
                      <>
                        <p className="text-synk-navy">{a.defaultTaxClass.codigo} · {a.defaultTaxClass.nome}</p>
                        <p className="text-[12px] text-[#94A3B8]">{crtLabel(a.crt)}</p>
                      </>
                    ) : <Link href={`${edit}#impostos`} className="text-synk-indigo hover:underline">Escolher</Link>}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3.5"><CertCell account={a} href={`${edit}#certificado`} /></td>
                  <td className="px-4 py-3.5">
                    <span className={cn(
                      'rounded-sm px-1.5 py-0.5 text-[11px] font-medium',
                      a.active ? 'bg-synk-success-bg text-synk-success' : 'bg-[#F1F5F9] text-[#64748B]',
                    )}>
                      {a.active ? 'Ativo' : 'Inativo'}
                    </span>
                  </td>
                  <td className="px-4 py-3.5">
                    <div className="flex items-center gap-3">
                      <Link href={edit} className="flex items-center gap-1 text-synk-indigo hover:underline">
                        <Settings className="size-3.5" />Configurações
                      </Link>
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <button type="button" aria-label="Mais ações" className="rounded p-1 text-[#64748B] hover:bg-[#F1F5F9]">
                            <MoreHorizontal className="size-4" />
                          </button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem onSelect={() => setStoresOf(a)}>Associar/Editar loja</DropdownMenuItem>
                          <DropdownMenuItem onSelect={() => router.push(`${edit}#certificado`)}>Certificado A1</DropdownMenuItem>
                          <DropdownMenuItem onSelect={() => toggleActive(a)}>{a.active ? 'Desativar' : 'Ativar'}</DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem onSelect={() => remove(a)} className="text-synk-danger focus:text-synk-danger">
                            <Trash2 className="size-3.5" />Excluir
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </div>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      <StoresDialog account={storesOf} onClose={() => setStoresOf(null)} onSaved={() => router.refresh()} />
    </div>
  )
}

/** "Loja Associada (N) Editar": lista as lojas que emitem por esta conta */
function StoresPopover({ account, onEdit }: { account: FiscalAccount; onEdit: () => void }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button type="button" className="text-left text-synk-navy hover:text-synk-indigo">
          <span className="font-medium">{account.stores.length} {account.stores.length === 1 ? 'loja' : 'lojas'}</span>
          <span className="block max-w-[200px] truncate text-[12px] text-[#94A3B8]">{account.stores.map((s) => s.name).join(', ')}</span>
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-[480px] p-0">
        <div className="flex items-center justify-between border-b border-[#E2E8F0] px-3 py-2.5">
          <span className="text-[13px] font-semibold text-synk-navy">Loja associada ({account.stores.length})</span>
          <button type="button" onClick={onEdit} className="flex items-center gap-1 text-[13px] text-synk-indigo hover:underline">
            <Pencil className="size-3" />Editar
          </button>
        </div>
        <div className="max-h-72 overflow-y-auto">
          <table className="w-full text-left text-[12px]">
            <thead className="bg-[#F8FAFC] text-[#64748B]">
              <tr><th className="px-3 py-2 font-medium">Plataforma/Site</th><th className="px-3 py-2 font-medium">Loja</th><th className="px-3 py-2 font-medium">Valor do produto</th></tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9]">
              {account.stores.map((s) => (
                <tr key={s.key}>
                  <td className="px-3 py-2 text-[#475569]">{s.platform}</td>
                  <td className="px-3 py-2 text-synk-navy">{s.name}</td>
                  <td className="px-3 py-2 text-[#475569]">{productValueLabel(s.productValue)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function CertCell({ account, href }: { account: FiscalAccount; href: string }) {
  if (!account.certificate) return <Link href={href} className="text-synk-indigo hover:underline">Enviar certificado</Link>
  const r = certRemaining(account.certificate.validTo)
  return (
    <div>
      <p className={cn('font-medium', r.expired ? 'text-synk-danger' : r.soon ? 'text-[#B45309]' : 'text-synk-navy')}>{r.text}</p>
      <p className="text-[12px] text-[#94A3B8]">até {new Date(account.certificate.validTo).toLocaleDateString('pt-BR')}</p>
    </div>
  )
}

// ── Classes de impostos ──────────────────────────────────────────

function TaxClassesTab({ taxClasses, setTaxClasses }: {
  taxClasses: TaxClass[]
  setTaxClasses: (fn: (t: TaxClass[]) => TaxClass[]) => void
}) {
  const [editing, setEditing] = useState<TaxClass | 'new' | null>(null)

  async function remove(t: TaxClass) {
    const used = t.accounts ? ` Ela é a padrão de ${t.accounts} ${t.accounts === 1 ? 'conta' : 'contas'}, que ficarão sem classe.` : ''
    if (!window.confirm(`Excluir a classe ${t.codigo} · ${t.nome}?${used}`)) return
    const res = await deleteTaxClassAction(t.id)
    if ('error' in res) { toast.error(res.error); return }
    setTaxClasses((list) => list.filter((x) => x.id !== t.id))
    toast.success('Classe excluída')
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <p className="flex items-center gap-1.5 text-[13px] text-[#64748B]">
          <Info className="size-3.5" />Regras de impostos aplicadas aos itens da nota. Valem para todas as empresas do grupo.
        </p>
        <Button onClick={() => setEditing('new')} className="bg-synk-indigo hover:bg-synk-indigo-hover">
          <Plus className="size-4" />Adicionar classe
        </Button>
      </div>

      <div className="overflow-x-auto rounded-md border border-[#E2E8F0]">
        <table className="w-full min-w-[900px] text-left text-[13px]">
          <thead className="bg-[#F8FAFC] text-[#475569]">
            <tr>
              <Th className="w-20">Código</Th>
              <Th>Nome</Th>
              <Th>Regime</Th>
              <Th>CFOP (estadual / interestadual)</Th>
              <Th>ICMS</Th>
              <Th>PIS / COFINS</Th>
              <Th>Em uso</Th>
              <Th className="w-28">Ações</Th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E2E8F0]">
            {taxClasses.length === 0 ? (
              <tr>
                <td colSpan={8} className="px-4 py-12 text-center">
                  <p className="font-medium text-synk-navy">Nenhuma classe de impostos</p>
                  <p className="mt-1 text-[12px] text-[#94A3B8]">Crie a primeira e escolha-a como padrão na conta da nota fiscal.</p>
                </td>
              </tr>
            ) : taxClasses.map((t) => (
              <tr key={t.id} className="hover:bg-[#F8FAFC]">
                <td className="px-4 py-3 font-medium text-synk-navy">{t.codigo}</td>
                <td className="px-4 py-3">
                  <button type="button" onClick={() => setEditing(t)} className="text-left font-medium text-synk-navy hover:text-synk-indigo">{t.nome}</button>
                  <p className="text-[12px] text-[#94A3B8]">{t.naturezaOperacao}</p>
                </td>
                <td className="px-4 py-3 text-[#475569]">{t.regime === 'simples' ? 'Simples Nacional' : 'Regime Normal'}</td>
                <td className="px-4 py-3 text-[#475569]">{t.cfopEstadual} / {t.cfopInterestadual}</td>
                <td className="px-4 py-3 text-[#475569]">{t.regime === 'simples' ? 'CSOSN' : 'CST'} {t.icmsCst} · {t.icmsAliquota}%</td>
                <td className="px-4 py-3 text-[#475569]">{t.pisCst} ({t.pisAliquota}%) / {t.cofinsCst} ({t.cofinsAliquota}%)</td>
                <td className="px-4 py-3 text-[#475569]">{t.accounts ? `${t.accounts} ${t.accounts === 1 ? 'conta' : 'contas'}` : '—'}</td>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-3">
                    <button type="button" onClick={() => setEditing(t)} className="text-synk-indigo hover:underline">Editar</button>
                    <button type="button" aria-label="Excluir" onClick={() => remove(t)} className="text-[#94A3B8] hover:text-synk-danger">
                      <Trash2 className="size-4" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <TaxClassDialog
        target={editing}
        onClose={() => setEditing(null)}
        onSaved={(t) => setTaxClasses((list) => {
          const i = list.findIndex((x) => x.id === t.id)
          if (i < 0) return [...list, { ...t, accounts: 0 }]
          return list.map((x) => (x.id === t.id ? { ...t, accounts: x.accounts } : x))
        })}
      />
    </div>
  )
}

// ── Configuração geral ───────────────────────────────────────────

function SettingsTab({ initial }: { initial: FiscalSettings | null }) {
  const [s, setS] = useState<FiscalSettings>(initial ?? {
    autoIssueOnPaid: false, sendToMarketplace: true, emailBuyer: false,
    danfeFormat: 'retrato', defaultInfo: '', minOrderValue: 0,
  })
  const [pending, setPending] = useState(false)
  const set = <K extends keyof FiscalSettings>(k: K, v: FiscalSettings[K]) => setS((x) => ({ ...x, [k]: v }))

  async function save() {
    setPending(true)
    const res = await saveFiscalSettingsAction(s)
    setPending(false)
    if ('error' in res) { toast.error(res.error); return }
    setS(res)
    toast.success('Configuração salva')
  }

  return (
    <div className="flex max-w-2xl flex-col gap-5">
      <section className="flex flex-col gap-3">
        <h3 className="text-[14px] font-semibold text-synk-navy">Emissão</h3>
        <Toggle
          label="Emitir NF-e automaticamente quando o pedido for pago"
          description="Pedidos das lojas associadas a uma conta com certificado válido."
          checked={s.autoIssueOnPaid} onChange={(v) => set('autoIssueOnPaid', v)}
        />
        <Field label="Valor mínimo do pedido para emitir automaticamente" hint="0 = qualquer valor">
          <Input
            type="number" min={0} step="0.01" value={s.minOrderValue}
            onChange={(e) => set('minOrderValue', Math.max(0, Number(e.target.value) || 0))}
            className="h-9 w-48 bg-white text-[13px]"
          />
        </Field>
      </section>

      <section className="flex flex-col gap-3">
        <h3 className="text-[14px] font-semibold text-synk-navy">Depois de emitir</h3>
        <Toggle
          label="Enviar a nota para o marketplace"
          description="Anexa o XML da NF-e no pedido do Mercado Livre e das outras lojas integradas."
          checked={s.sendToMarketplace} onChange={(v) => set('sendToMarketplace', v)}
        />
        <Toggle
          label="Enviar a nota por e-mail ao comprador"
          description="Quando o pedido tiver o e-mail do comprador."
          checked={s.emailBuyer} onChange={(v) => set('emailBuyer', v)}
        />
        <Field label="Formato do DANFE">
          <select value={s.danfeFormat} onChange={(e) => set('danfeFormat', e.target.value as FiscalSettings['danfeFormat'])} className={cn(selectClass, 'w-64')}>
            <option value="retrato">Retrato (A4)</option>
            <option value="simplificado">Simplificado (etiqueta)</option>
          </select>
        </Field>
      </section>

      <Field label="Informações complementares padrão" hint="Saem em todas as notas, depois das informações da classe de impostos.">
        <textarea
          value={s.defaultInfo} maxLength={2000} rows={4} onChange={(e) => set('defaultInfo', e.target.value)}
          className="w-full rounded-md border border-[#E2E8F0] bg-white px-3 py-2 text-[13px] text-synk-navy outline-none focus:border-synk-indigo"
        />
      </Field>

      <div>
        <Button onClick={save} disabled={pending} className="bg-synk-indigo hover:bg-synk-indigo-hover">
          {pending && <Loader2 className="size-4 animate-spin" />}Salvar
        </Button>
      </div>
    </div>
  )
}

function Th({ children, className }: { children?: React.ReactNode; className?: string }) {
  return <th className={cn('px-4 py-2.5 text-[12px] font-medium', className)}>{children}</th>
}
