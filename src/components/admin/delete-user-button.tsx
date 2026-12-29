'use client'

import { useTransition } from 'react'
import { toast } from 'sonner'
import { adminDeleteUserAction } from '@/app/actions/admin'

/** Exclusão definitiva de um usuário (a API recusa o único dono de uma empresa). */
export function DeleteUserButton({ user }: { user: { id: string; name: string; email: string } }) {
  const [pending, start] = useTransition()
  return (
    <button
      type="button" disabled={pending}
      onClick={() => {
        if (!window.confirm(`Excluir ${user.name} (${user.email})? A pessoa perde o acesso ao Synk. Esta ação não pode ser desfeita.`)) return
        start(async () => {
          const result = await adminDeleteUserAction(user.id)
          if (result?.error) toast.error(result.error, { duration: 8000 })
          else toast.success(`${user.name} excluído(a)`)
        })
      }}
      className="whitespace-nowrap text-[13px] font-medium text-synk-danger hover:underline disabled:opacity-50"
    >
      {pending ? 'Excluindo…' : 'Excluir'}
    </button>
  )
}
