import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import { getAdminOverview, type TenantBillingState } from '@/lib/admin-api'
import { RevenueChart } from '@/components/admin/revenue-chart'
import {
  Card, PageHeader, STATE_LABEL, StatTile, StatePill, Table, Td, EmptyRow,
  formatBRL, formatDateTime, formatDay,
} from '@/components/admin/ui'

const STATE_ORDER: TenantBillingState[] = ['em_dia', 'vencida', 'bloqueada', 'trial', 'gratuito', 'isenta', 'inativa']

export default async function AdminOverviewPage() {
  const data = await getAdminOverview()
  const { revenue, receivables } = data
  const paying = data.tenants.byState.em_dia + data.tenants.byState.vencida
  const delta = revenue.previousMonth > 0
    ? Math.round(((revenue.currentMonth - revenue.previousMonth) / revenue.previousMonth) * 100)
    : null

  return (
    <>
      <PageHeader title="Visão geral" description={`Atualizado em ${formatDateTime(data.generatedAt)}`} />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatTile
          label="MRR"
          value={formatBRL(data.mrr)}
          hint={<>{paying} {paying === 1 ? 'empresa pagante' : 'empresas pagantes'} · +{formatBRL(data.trialPotential)} se os testes converterem</>}
        />
        <StatTile
          label="Recebido no mês"
          value={formatBRL(revenue.currentMonth)}
          hint={delta === null
            ? `Mês anterior: ${formatBRL(revenue.previousMonth)}`
            : `${delta >= 0 ? '▲' : '▼'} ${Math.abs(delta)}% vs. mês anterior (${formatBRL(revenue.previousMonth)})`}
        />
        <StatTile
          label="A receber"
          value={formatBRL(receivables.upcoming.amount)}
          hint={`${receivables.upcoming.count} ${receivables.upcoming.count === 1 ? 'fatura a vencer' : 'faturas a vencer'}`}
        />
        <StatTile
          label="Em atraso"
          value={formatBRL(receivables.overdue.amount)}
          tone={receivables.overdue.amount > 0 ? 'danger' : 'default'}
          hint={`${receivables.overdue.count} ${receivables.overdue.count === 1 ? 'fatura vencida' : 'faturas vencidas'}`}
        />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card title="Receita recebida por mês" className="lg:col-span-2">
          <RevenueChart data={data.monthly} />
        </Card>

        <div className="flex flex-col gap-6">
          <Card title="Empresas" action={<SeeAll href="/admin/empresas" />}>
            <div className="flex items-baseline gap-2 px-5 pt-4">
              <span className="font-display text-[26px] font-bold text-synk-navy">{data.tenants.total}</span>
              <span className="text-[13px] text-[#64748B]">
                cadastradas · {data.users.total} usuários ({data.users.active} ativos)
              </span>
            </div>
            <ul className="flex flex-col gap-1 p-3">
              {STATE_ORDER.map((s) => (
                <li key={s}>
                  <Link href={`/admin/empresas?state=${s}`} className="flex items-center justify-between rounded-md px-2 py-1.5 hover:bg-[#F8FAFC]">
                    <StatePill state={s} />
                    <span className="text-[13px] font-semibold text-synk-navy">{data.tenants.byState[s]}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </Card>

          <Card title="Planos" action={<SeeAll href="/admin/planos" label="Gerenciar" />}>
            <ul className="divide-y divide-[#E2E8F0]">
              {data.byPlan.map((p) => (
                <li key={p.plan} className="flex items-center justify-between px-5 py-3">
                  <div>
                    <p className="text-[13px] font-semibold text-synk-navy">
                      {p.name}{!p.active && <span className="ml-1.5 text-[11px] font-normal text-[#94A3B8]">(fora de venda)</span>}
                    </p>
                    <p className="text-[12px] text-[#94A3B8]">{p.tenants} {p.tenants === 1 ? 'empresa' : 'empresas'}</p>
                  </div>
                  <div className="text-right">
                    <p className="text-[13px] font-semibold text-synk-navy">{formatBRL(p.revenue)}/mês</p>
                    <p className="text-[12px] text-[#94A3B8]">{p.paying} {p.paying === 1 ? 'pagante' : 'pagantes'}</p>
                  </div>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </div>

      <Card title="Precisa de atenção" action={<SeeAll href="/admin/faturas?status=vencida" label="Ver faturas vencidas" />}>
        <Table head={['Empresa', 'Responsável', 'Situação', 'Em aberto', 'Venceu em', 'Último pagamento']} minWidth={760}>
          {data.attention.length === 0
            ? <EmptyRow colSpan={6}>Nenhuma empresa com fatura vencida. 🎉</EmptyRow>
            : data.attention.map((t) => (
              <tr key={t.id}>
                <Td><Link href={`/admin/empresas/${t.id}`} className="font-medium text-synk-navy hover:text-synk-indigo">{t.name}</Link></Td>
                <Td>
                  <p className="text-synk-navy">{t.owner?.name ?? '—'}</p>
                  {t.owner && <a href={`mailto:${t.owner.email}`} className="text-[12px] text-synk-indigo hover:underline">{t.owner.email}</a>}
                </Td>
                <Td>
                  <StatePill state={t.state} />
                  <p className="mt-1 text-[12px] text-[#64748B]">há {t.overdueDays} {t.overdueDays === 1 ? 'dia' : 'dias'}</p>
                </Td>
                <Td className="font-semibold text-synk-navy">{formatBRL(t.pendingAmount)}</Td>
                <Td>{formatDay(t.oldestDue)}</Td>
                <Td>{t.lastPaymentAt ? `${formatDay(t.lastPaymentAt)} · ${formatBRL(t.lastPaymentValue ?? 0)}` : 'Nunca pagou'}</Td>
              </tr>
            ))}
        </Table>
      </Card>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card title="Últimos pagamentos" action={<SeeAll href="/admin/faturas?status=pago" />}>
          <ul className="divide-y divide-[#E2E8F0]">
            {data.recentPayments.length === 0 && <li className="px-5 py-10 text-center text-[13px] text-[#94A3B8]">Nenhum pagamento ainda.</li>}
            {data.recentPayments.map((p) => (
              <li key={p.id} className="flex items-center justify-between gap-3 px-5 py-3">
                <div className="min-w-0">
                  <p className="truncate text-[13px] font-medium text-synk-navy">{p.tenant.name}</p>
                  <p className="text-[12px] text-[#94A3B8]">Fatura #{p.numero} · {p.viaMercadoPago ? 'Mercado Pago' : 'Baixa manual'}</p>
                </div>
                <div className="text-right">
                  <p className="text-[13px] font-semibold text-synk-navy">{formatBRL(p.valor)}</p>
                  <p className="text-[12px] text-[#94A3B8]">{formatDay(p.pagoEm)}</p>
                </div>
              </li>
            ))}
          </ul>
        </Card>

        <Card title="Empresas recentes" action={<SeeAll href="/admin/empresas" />}>
          <ul className="divide-y divide-[#E2E8F0]">
            {data.recentTenants.length === 0 && <li className="px-5 py-10 text-center text-[13px] text-[#94A3B8]">Nenhuma empresa cadastrada.</li>}
            {data.recentTenants.map((t) => (
              <li key={t.id} className="flex items-center justify-between gap-3 px-5 py-3">
                <div className="min-w-0">
                  <Link href={`/admin/empresas/${t.id}`} className="block truncate text-[13px] font-medium text-synk-navy hover:text-synk-indigo">{t.name}</Link>
                  <p className="truncate text-[12px] text-[#94A3B8]">{t.owner?.email ?? '—'} · {t.planName}</p>
                </div>
                <div className="flex flex-col items-end gap-1">
                  <StatePill state={t.state} />
                  <p className="text-[12px] text-[#94A3B8]">{formatDateTime(t.createdAt)}</p>
                </div>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <p className="text-[12px] text-[#94A3B8]">
        MRR = soma do plano das empresas {STATE_LABEL.em_dia.toLowerCase()} ou com fatura {STATE_LABEL.vencida.toLowerCase()} (ainda não bloqueadas).
        Empresas em teste, bloqueadas e inativas ficam de fora.
      </p>
    </>
  )
}

function SeeAll({ href, label = 'Ver todas' }: { href: string; label?: string }) {
  return (
    <Link href={href} className="inline-flex items-center gap-1 text-[12px] font-medium text-synk-indigo hover:underline">
      {label}<ArrowRight className="size-3.5" />
    </Link>
  )
}
