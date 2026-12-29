import Link from 'next/link'
import { notFound } from 'next/navigation'
import { ArrowLeft } from 'lucide-react'
import { ApiError } from '@/lib/api'
import { getAdminTenant, type AdminTenantDetail } from '@/lib/admin-api'
import { CYCLE_LABEL, LIMIT_ROWS, LIMIT_TITLE, formatPrice, formatStorage, type Usage } from '@/lib/plans'
import { MarkPaidButton } from '@/components/admin/mark-paid-button'
import { TenantBillingForm } from '@/components/admin/tenant-billing-form'
import { DeleteTenantButton } from '@/components/admin/delete-tenant-button'
import {
  Card, EmptyRow, FaturaPill, PageHeader, StatePill, Table, Td, formatBRL, formatDateTime, formatDay,
} from '@/components/admin/ui'
import { cn } from '@/lib/utils'

const ENFORCED: (keyof Usage)[] = ['ordersPerMonth', 'marketplaceStores', 'companies', 'subaccounts']

async function load(id: string): Promise<AdminTenantDetail> {
  try {
    return await getAdminTenant(id)
  } catch (err) {
    if (err instanceof ApiError && (err.status === 404 || err.status === 400)) notFound()
    throw err
  }
}

export default async function AdminTenantPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const detail = await load(id)
  const { tenant: t, subscription: sub, plan, limits, usage, group, faturas } = detail
  const planNames = Object.fromEntries(detail.plans.map((p) => [p.code, p.name]))
  const root = group.find((g) => g.isRoot)

  return (
    <>
      <Link href="/admin/empresas" className="inline-flex items-center gap-1 text-[13px] text-[#64748B] hover:text-synk-navy">
        <ArrowLeft className="size-3.5" />Empresas
      </Link>

      <PageHeader title={t.name} description={[t.document, t.owner ? `${t.owner.name} · ${t.owner.email}` : null].filter(Boolean).join(' · ')}>
        <StatePill state={t.state} />
      </PageHeader>

      {t.parent && (
        <div className="rounded-md border border-synk-indigo/20 bg-synk-info-bg px-4 py-3 text-[13px] text-synk-navy">
          Esta empresa está incluída no plano de{' '}
          <Link href={`/admin/empresas/${t.parent.id}`} className="font-semibold text-synk-indigo hover:underline">{t.parent.name}</Link>.
          Assinatura, limites e faturas são da empresa principal.
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Info label="Plano" value={plan.name} hint={sub.billingExempt ? 'Isenta de cobrança' : `${CYCLE_LABEL[sub.billingCycle]}${sub.customMonthlyPrice !== null ? ' · preço negociado' : ''}`} />
        <Info label="Valor" value={sub.monthlyPrice > 0 && !sub.billingExempt ? `${formatPrice(sub.monthlyPrice)}/mês` : 'Sem cobrança'}
          hint={sub.monthlyPrice > 0 && !sub.billingExempt ? `Fatura de ${formatBRL(sub.cycleTotal)} por ciclo` : undefined} />
        <Info label="Em aberto" value={formatBRL(t.pendingAmount)} hint={t.overdueDays > 0 ? `${t.overdueDays} dias de atraso` : t.oldestDue ? `Vence ${formatDay(t.oldestDue)}` : undefined} danger={t.overdueDays > 0} />
        <Info label="Cadastro" value={formatDateTime(t.createdAt)} hint={`${t.users} ${t.users === 1 ? 'usuário' : 'usuários'}`} />
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1fr_1.4fr]">
        <div className="flex flex-col gap-4">
          <Card title="Uso do plano">
            <ul className="flex flex-col gap-4 p-5">
              {LIMIT_ROWS.map((row) => {
                const limit = limits[row.key]
                const custom = sub.customLimits?.[row.key] !== undefined
                const used = ENFORCED.includes(row.key as keyof Usage) ? usage[row.key as keyof Usage] : null
                const pct = used !== null && limit ? Math.min(100, (used / limit) * 100) : 0
                return (
                  <li key={row.key}>
                    <div className="flex items-baseline justify-between gap-2 text-[13px]">
                      <span className="text-[#475569]">{LIMIT_TITLE[row.key]}{custom && <span className="ml-1 text-[11px] text-synk-indigo">(personalizado)</span>}</span>
                      <span className="font-medium text-synk-navy">
                        {used !== null && `${used} / `}
                        {limit === null ? 'ilimitado' : row.storage ? formatStorage(limit) : limit}
                      </span>
                    </div>
                    {used !== null && limit !== null && (
                      <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-[#E2E8F0]">
                        <div className={cn('h-full rounded-full', pct >= 100 ? 'bg-synk-danger' : pct >= 80 ? 'bg-synk-warning' : 'bg-synk-indigo')} style={{ width: `${limit === 0 ? 100 : pct}%` }} />
                      </div>
                    )}
                  </li>
                )
              })}
            </ul>
            <p className="border-t border-[#E2E8F0] px-5 py-3 text-[12px] text-[#94A3B8]">Uso somado de todas as empresas do grupo. Mídias e NF-e ainda não são medidos.</p>
          </Card>

          <Card title={`Grupo (${group.length})`}>
            <ul className="divide-y divide-[#E2E8F0]">
              {group.map((g) => (
                <li key={g.id} className="flex items-center justify-between px-5 py-3 text-[13px]">
                  {g.id === t.id
                    ? <span className="font-semibold text-synk-navy">{g.name}</span>
                    : <Link href={`/admin/empresas/${g.id}`} className="font-medium text-synk-navy hover:text-synk-indigo">{g.name}</Link>}
                  <span className="text-[12px] text-[#94A3B8]">{g.isRoot ? 'Principal (paga)' : 'Incluída'}</span>
                </li>
              ))}
            </ul>
          </Card>
        </div>

        <Card title="Assinatura" className="scroll-mt-6" id="assinatura">
          {t.parent
            ? <p className="p-5 text-[13px] text-[#64748B]">Edite a assinatura em <Link href={`/admin/empresas/${root?.id ?? t.parent.id}`} className="font-medium text-synk-indigo hover:underline">{root?.name ?? t.parent.name}</Link>.</p>
            : <TenantBillingForm key={JSON.stringify(sub)} tenantId={t.id} detail={detail} />}
        </Card>
      </div>

      <Card title="Faturas">
        <Table head={['Nº', 'Plano', 'Ciclo', 'Vencimento', 'Valor', 'Status', '']} minWidth={760}>
          {faturas.length === 0
            ? <EmptyRow colSpan={7}>Nenhuma fatura.</EmptyRow>
            : faturas.map((f) => (
              <tr key={f.id} className="border-t border-[#F1F5F9]">
                <Td><span className="font-mono text-[12px]">#{f.numero}</span></Td>
                <Td>{f.planCode ? (planNames[f.planCode] ?? f.planCode) : '—'}{f.billingCycle && <span className="block text-[12px] text-[#94A3B8]">{CYCLE_LABEL[f.billingCycle]}</span>}</Td>
                <Td>{formatDay(f.cicloInicio)} – {formatDay(f.cicloFim)}</Td>
                <Td>{formatDay(f.vencimento)}</Td>
                <Td>
                  {formatBRL(f.valor)}
                  {f.pagoEm && <span className="block text-[12px] text-[#94A3B8]">pago {formatDay(f.pagoEm)}{f.viaMercadoPago ? ' · Mercado Pago' : ''}</span>}
                </Td>
                <Td><FaturaPill status={f.status} overdueDays={f.overdueDays} /></Td>
                <Td>{f.status === 'pendente' && <MarkPaidButton id={f.id} label={`fatura #${f.numero} de ${root?.name ?? t.name}`} />}</Td>
              </tr>
            ))}
        </Table>
      </Card>

      <Card title="Excluir empresa" className="border-synk-danger/30">
        <div className="flex flex-wrap items-center justify-between gap-4 p-5">
          <p className="max-w-xl text-[13px] text-[#64748B]">
            Apaga a empresa e todos os dados dela de forma definitiva.
            {t.children.length > 0 && ` As empresas incluídas no plano (${t.children.map((c) => c.name).join(', ')}) também serão excluídas.`}
          </p>
          <DeleteTenantButton tenant={{ id: t.id, name: t.name, users: t.users }} included={t.children} />
        </div>
      </Card>
    </>
  )
}

function Info({ label, value, hint, danger }: { label: string; value: string; hint?: string; danger?: boolean }) {
  return (
    <div className="rounded-lg border border-[#E2E8F0] bg-white p-5 shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
      <p className="text-[12px] font-medium uppercase tracking-wide text-[#64748B]">{label}</p>
      <p className={cn('mt-2 font-display text-[20px] font-bold leading-tight', danger ? 'text-[#B91C1C]' : 'text-synk-navy')}>{value}</p>
      {hint && <p className="mt-1.5 text-[12px] text-[#64748B]">{hint}</p>}
    </div>
  )
}
