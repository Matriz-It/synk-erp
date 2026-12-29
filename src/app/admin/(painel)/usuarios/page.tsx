import Link from 'next/link'
import { listAdminUsers } from '@/lib/admin-api'
import { DeleteUserButton } from '@/components/admin/delete-user-button'
import {
  Card, EmptyRow, PageHeader, Pagination, ROLE_LABEL, SearchForm, Table, Td, formatDateTime, pageParam,
} from '@/components/admin/ui'
import { cn } from '@/lib/utils'

const PATH = '/admin/usuarios'

export default async function AdminUsersPage({ searchParams }: {
  searchParams: Promise<{ q?: string; page?: string }>
}) {
  const sp = await searchParams
  const q = sp.q?.trim() || undefined
  const data = await listAdminUsers({ q, page: pageParam(sp.page) })

  return (
    <>
      <PageHeader title="Usuários" description="Todas as pessoas com acesso ao Synk, de todas as empresas.">
        <span className="text-[13px] text-[#64748B]">{data.total} {data.total === 1 ? 'usuário' : 'usuários'}</span>
      </PageHeader>

      <Card>
        <div className="flex p-5">
          <SearchForm path={PATH} q={q} placeholder="Nome, e-mail ou empresa" />
        </div>

        <Table head={['Usuário', 'Empresa', 'Papel', 'Status', 'Outras empresas', 'Cadastro', '']} minWidth={880}>
          {data.items.length === 0
            ? <EmptyRow colSpan={7}>Nenhum usuário encontrado.</EmptyRow>
            : data.items.map((u) => (
              <tr key={u.id} className="hover:bg-[#F8FAFC]">
                <Td>
                  <p className="font-medium text-synk-navy">{u.name}</p>
                  <a href={`mailto:${u.email}`} className="text-[12px] text-synk-indigo hover:underline">{u.email}</a>
                </Td>
                <Td>
                  {u.tenant
                    ? <Link href={`/admin/empresas/${u.tenant.id}`} className="text-synk-navy hover:text-synk-indigo">{u.tenant.name}</Link>
                    : '—'}
                </Td>
                <Td>{ROLE_LABEL[u.role] ?? u.role}</Td>
                <Td>
                  <span className={cn(
                    'rounded-sm px-2 py-0.5 text-[11px] font-semibold',
                    u.status === 'active' ? 'bg-synk-success-bg text-[#047857]' : 'bg-[#F1F5F9] text-[#475569]',
                  )}>
                    {u.status === 'active' ? 'Ativo' : 'Inativo'}
                  </span>
                </Td>
                <Td>{u.extraCompanies > 0 ? `+${u.extraCompanies}` : '—'}</Td>
                <Td className="whitespace-nowrap text-[#475569]">{formatDateTime(u.createdAt)}</Td>
                <Td><DeleteUserButton user={{ id: u.id, name: u.name, email: u.email }} /></Td>
              </tr>
            ))}
        </Table>
        <Pagination path={PATH} page={data.page} pageSize={data.pageSize} total={data.total} keep={{ q }} />
      </Card>
    </>
  )
}
