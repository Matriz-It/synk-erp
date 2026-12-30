import { redirect } from 'next/navigation'

/** Integrações mudaram para o menu do usuário (valem para todas as empresas). */
export default async function IntegracoesAntigaPage({ searchParams }: {
  searchParams: Promise<Record<string, string | undefined>>
}) {
  const sp = await searchParams
  const qs = new URLSearchParams(Object.entries(sp).filter((e): e is [string, string] => !!e[1])).toString()
  redirect(`/dashboard/conta/integracoes${qs ? `?${qs}` : ''}`)
}
