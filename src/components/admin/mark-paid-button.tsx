'use client'

import { useTransition } from 'react'
import { toast } from 'sonner'
import { adminMarkFaturaPaidAction } from '@/app/actions/admin'

export function MarkPaidButton({ id, label }: { id: string; label: string }) {
  const [pending, start] = useTransition()
  return (
    <button
      type="button" disabled={pending}
      onClick={() => {
        if (!window.confirm(`Dar baixa manual na ${label}? Use só se o pagamento já caiu fora do Mercado Pago. A próxima fatura é gerada automaticamente.`)) return
        start(async () => {
          const result = await adminMarkFaturaPaidAction(id)
          if (result?.error) toast.error(result.error)
          else toast.success('Fatura marcada como paga')
        })
      }}
      className="whitespace-nowrap text-[13px] font-medium text-synk-indigo hover:underline disabled:opacity-50"
    >
      {pending ? 'Salvando…' : 'Marcar como paga'}
    </button>
  )
}
