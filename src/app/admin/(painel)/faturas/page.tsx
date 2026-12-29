import { listAdminFaturas, type FaturaFilter } from '@/lib/admin-api'
import { MarkPaidButton } from '@/components/admin/mark-paid-button'
import {
  Card, EmptyRow, FaturaPill, FilterTabs, PageHeader, Pagination, SearchForm, Table, Td,
  formatBRL, formatDay, pageParam,
} from '@/components/admin/ui'

const PATH = '/admin/faturas'
const FILTERS: { value: FaturaFilter; label: string }[] = [
  { value: 'pendente', label: 'A vencer' },
  { value: 'vencida', label: 'Vencidas' },
  { value: 'pago', label: 'Pagas' },
  { value: 'cancelado', label: 'Canceladas' },
]

export default async function AdminFaturasPage({ searchParams }: {
  searchParams: Promise<{ q?: string; status?: string; page?: string }>
}) {
  const sp = await searchParams
  const status = FILTERS.some((f) => f.value === sp.status) ? sp.status : undefined
  const q = sp.q?.trim() || undefined
  const data = await listAdminFaturas({ q, status, page: pageParam(sp.page) })

  return (
    <>
      <PageHeader title="Faturas" description="Cobranças das assinaturas de todas as empresas." />

      <Card>
        <div className="flex flex-wrap items-center gap-3 p-5">
          <FilterTabs
            path={PATH} param="status" value={status} keep={{ q }}
            options={[
              { label: 'Todas', count: data.counts.all },
              ...FILTERS.map((f) => ({ value: f.value, label: f.label, count: data.counts[f.value] })),
            ]}
          />
          <div className="sm:ml-auto">
            <SearchForm path={PATH} q={q} hidden={{ status }} placeholder="Nome da empresa" />
          </div>
        </div>

        <Table head={['Fatura', 'Empresa', 'Ciclo', 'Vencimento', 'Valor', 'Situação', 'Pagamento', '']}>
          {data.items.length === 0
            ? <EmptyRow colSpan={8}>Nenhuma fatura encontrada.</EmptyRow>
            : data.items.map((f) => (
              <tr key={f.id} className="hover:bg-[#F8FAFC]">
                <Td className="font-mono text-[12px] text-[#475569]">#{f.numero}</Td>
                <Td className="font-medium text-synk-navy">{f.tenant.name}</Td>
                <Td className="whitespace-nowrap text-[#475569]">{formatDay(f.cicloInicio)} – {formatDay(f.cicloFim)}</Td>
                <Td className="whitespace-nowrap">{formatDay(f.vencimento)}</Td>
                <Td className="font-semibold text-synk-navy">{formatBRL(f.valor)}</Td>
                <Td><FaturaPill status={f.status} overdueDays={f.overdueDays} /></Td>
                <Td>
                  {f.status === 'pago' ? (
                    <>
                      <p className="text-synk-navy">{formatDay(f.pagoEm)} · {formatBRL(f.valorPago ?? f.valor)}</p>
                      <p className="text-[12px] text-[#94A3B8]">{f.viaMercadoPago ? 'Mercado Pago' : 'Baixa manual'}</p>
                    </>
                  ) : '—'}
                </Td>
                <Td>{f.status === 'pendente' && <MarkPaidButton id={f.id} label={`fatura #${f.numero} de ${f.tenant.name}`} />}</Td>
              </tr>
            ))}
        </Table>
        <Pagination path={PATH} page={data.page} pageSize={data.pageSize} total={data.total} keep={{ q, status }} />
      </Card>
    </>
  )
}
