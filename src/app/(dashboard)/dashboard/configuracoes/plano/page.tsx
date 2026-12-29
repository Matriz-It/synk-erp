import { getCurrentPlanAction } from '@/app/actions/plano'
import { PlanoView } from '@/components/plano/plano-view'

export default async function PlanoPage() {
  const current = await getCurrentPlanAction()
  if (!current) {
    return <p className="text-sm text-[#64748B]">Não foi possível carregar o seu plano agora. Recarregue a página.</p>
  }
  return <PlanoView current={current} />
}
