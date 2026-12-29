import { listAdminPlans } from '@/lib/admin-api'
import { PageHeader } from '@/components/admin/ui'
import { PlanEditor } from '@/components/admin/plan-editor'

export default async function AdminPlansPage() {
  const plans = await listAdminPlans()
  return (
    <>
      <PageHeader
        title="Planos"
        description="Catálogo exibido na landing e na tela de plano dos clientes. Preço e limites são editados aqui."
      />
      <PlanEditor plans={plans} />
    </>
  )
}
