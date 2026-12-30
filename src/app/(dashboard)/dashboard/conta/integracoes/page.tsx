import { listEmployeesAction } from '@/app/actions/employees'
import { listIntegrationsAction } from '@/app/actions/integrations'
import { IntegracoesView } from '@/components/integracoes/integracoes-view'

export default async function IntegracoesPage({ searchParams }: {
  searchParams: Promise<{ ml_conectado?: string; ml_erro?: string }>
}) {
  const [data, employees, sp] = await Promise.all([
    listIntegrationsAction(),
    listEmployeesAction().catch(() => []),
    searchParams,
  ])
  const sellers = employees
    .filter((e) => e.status === 'active')
    .map((e) => ({ id: e.id, name: e.name }))

  // Resultado da volta do login no marketplace (mostrado uma vez, como aviso)
  const notice = sp.ml_conectado
    ? { type: 'success' as const, message: `Conta ${sp.ml_conectado} do Mercado Livre conectada.` }
    : sp.ml_erro
      ? { type: 'error' as const, message: sp.ml_erro }
      : null

  return <IntegracoesView catalog={data.catalog} companies={data.companies} initialAccounts={data.accounts} sellers={sellers} notice={notice} />
}
