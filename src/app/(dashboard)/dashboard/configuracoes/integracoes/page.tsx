import { listEmployeesAction } from '@/app/actions/employees'
import { listIntegrationsAction } from '@/app/actions/integrations'
import { IntegracoesView } from '@/components/integracoes/integracoes-view'

export default async function IntegracoesPage() {
  const [data, employees] = await Promise.all([
    listIntegrationsAction(),
    listEmployeesAction().catch(() => []),
  ])
  const sellers = employees
    .filter((e) => e.status === 'active')
    .map((e) => ({ id: e.id, name: e.name }))

  return <IntegracoesView catalog={data.catalog} initialAccounts={data.accounts} sellers={sellers} />
}
