import Link from 'next/link'
import { listAdminTenants, type TenantBillingState } from '@/lib/admin-api'
import { CYCLE_LABEL } from '@/lib/plans'
import { DeleteTenantButton } from '@/components/admin/delete-tenant-button'
import { SEGMENTO_LABEL } from '@/lib/segments'
import {
  Card, EmptyRow, FilterTabs, PageHeader, Pagination, STATE_LABEL, SearchForm, StatePill, Table, Td,
  formatBRL, formatDateTime, formatDay, pageParam,
} from '@/components/admin/ui'

const PATH = '/admin/empresas'
const STATES: TenantBillingState[] = ['em_dia', 'vencida', 'bloqueada', 'trial', 'gratuito', 'isenta', 'inativa']

export default async function AdminTenantsPage({ searchParams }: {
  searchParams: Promise<{ q?: string; state?: string; page?: string }>
}) {
  const sp = await searchParams
  const state = STATES.includes(sp.state as TenantBillingState) ? sp.state : undefined
  const q = sp.q?.trim() || undefined
  const data = await listAdminTenants({ q, state, page: pageParam(sp.page) })

  return (
    <>
      <PageHeader title="Empresas" description="Todas as empresas cadastradas, com plano e situação do pagamento." />

      <Card>
        <div className="flex flex-wrap items-center gap-3 p-5">
          <FilterTabs
            path={PATH} param="state" value={state} keep={{ q }}
            options={[
              { label: 'Todas', count: data.counts.all },
              ...STATES.map((s) => ({ value: s, label: STATE_LABEL[s], count: data.counts[s] })),
            ]}
          />
          <div className="sm:ml-auto">
            <SearchForm path={PATH} q={q} hidden={{ state }} placeholder="Empresa, CNPJ ou responsável" />
          </div>
        </div>

        <Table head={['Empresa', 'Responsável', 'Plano', 'Situação', 'Usuários', 'Em aberto', 'Último pagamento', 'Cadastro', 'Ações']} minWidth={1020}>
          {data.items.length === 0
            ? <EmptyRow colSpan={9}>Nenhuma empresa encontrada.</EmptyRow>
            : data.items.map((t) => (
              <tr key={t.id} className="hover:bg-[#F8FAFC]">
                <Td>
                  <Link href={`/admin/empresas/${t.id}`} className="font-medium text-synk-navy hover:text-synk-indigo">{t.name}</Link>
                  <p className="text-[12px] text-[#94A3B8]">
                    {[t.document, t.segmento ? SEGMENTO_LABEL[t.segmento] : null].filter(Boolean).join(' · ') || '—'}
                  </p>
                </Td>
                <Td>
                  <p className="text-synk-navy">{t.owner?.name ?? '—'}</p>
                  {t.owner && <a href={`mailto:${t.owner.email}`} className="text-[12px] text-synk-indigo hover:underline">{t.owner.email}</a>}
                </Td>
                <Td>
                  <p className="text-synk-navy">{t.planName}</p>
                  <p className="text-[12px] text-[#94A3B8]">
                    {t.parent
                      ? `Incluída em ${t.parent.name}`
                      : t.billingExempt || t.planPrice === 0
                        ? 'Sem cobrança'
                        : `${formatBRL(t.planPrice)}/mês · ${CYCLE_LABEL[t.billingCycle]}${t.negotiatedPrice ? ' · negociado' : ''}`}
                  </p>
                </Td>
                <Td>
                  <StatePill state={t.state} />
                  <p className="mt-1 text-[12px] text-[#64748B]">
                    {t.state === 'trial' && t.trialEndsAt && `Teste até ${formatDay(t.trialEndsAt)}`}
                    {(t.state === 'vencida' || t.state === 'bloqueada') && `Atraso de ${t.overdueDays} ${t.overdueDays === 1 ? 'dia' : 'dias'}`}
                  </p>
                </Td>
                <Td>{t.users}</Td>
                <Td>
                  {t.pendingAmount > 0 ? (
                    <>
                      <p className="font-medium text-synk-navy">{formatBRL(t.pendingAmount)}</p>
                      <p className="text-[12px] text-[#94A3B8]">vence {formatDay(t.oldestDue)}</p>
                    </>
                  ) : '—'}
                </Td>
                <Td>
                  {t.lastPaymentAt ? (
                    <>
                      <p className="text-synk-navy">{formatDay(t.lastPaymentAt)}</p>
                      <p className="text-[12px] text-[#94A3B8]">{formatBRL(t.lastPaymentValue ?? 0)}</p>
                    </>
                  ) : <span className="text-[#94A3B8]">Nunca pagou</span>}
                </Td>
                <Td className="whitespace-nowrap text-[#475569]">{formatDateTime(t.createdAt)}</Td>
                <Td>
                  <div className="flex flex-col items-start gap-1.5">
                    {/* Plano é da principal: na filha, o atalho leva para ela */}
                    <Link href={`/admin/empresas/${t.parent?.id ?? t.id}#assinatura`} className="whitespace-nowrap text-[13px] font-medium text-synk-indigo hover:underline">
                      Alterar plano
                    </Link>
                    <DeleteTenantButton variant="link" tenant={{ id: t.id, name: t.name, users: t.users }} included={t.children} />
                  </div>
                </Td>
              </tr>
            ))}
        </Table>
        <Pagination path={PATH} page={data.page} pageSize={data.pageSize} total={data.total} keep={{ q, state }} />
      </Card>
    </>
  )
}
