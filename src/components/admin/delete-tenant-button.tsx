'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { Loader2, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { adminDeleteTenantAction } from '@/app/actions/admin'

interface Props {
  tenant: { id: string; name: string; users: number }
  /** Empresas incluídas no plano (vão junto) */
  included: { id: string; name: string }[]
  /** Botão de texto (tabela) em vez de botão vermelho */
  variant?: 'link' | 'button'
  /** Para onde ir depois de excluir (padrão: lista de empresas) */
  redirectTo?: string
}

/** Exclusão definitiva da empresa, confirmada digitando o nome dela. */
export function DeleteTenantButton({ tenant, included, variant = 'button', redirectTo = '/admin/empresas' }: Props) {
  const router = useRouter()
  const [open, setOpen] = useState(false)
  const [typed, setTyped] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [pending, start] = useTransition()
  const matches = typed.trim() === tenant.name.trim()

  function close(next: boolean) {
    if (pending) return
    setOpen(next)
    if (!next) { setTyped(''); setError(null) }
  }

  function confirm() {
    setError(null)
    start(async () => {
      const result = await adminDeleteTenantAction(tenant.id, typed)
      if ('error' in result) { setError(result.error); return }
      const names = result.tenants.map((t) => t.name).join(', ')
      toast.success(`Excluída: ${names}`)
      setOpen(false)
      router.push(redirectTo)
      router.refresh()
    })
  }

  return (
    <>
      {variant === 'link' ? (
        <button type="button" onClick={() => setOpen(true)} className="whitespace-nowrap text-[13px] font-medium text-synk-danger hover:underline">
          Excluir
        </button>
      ) : (
        <Button type="button" variant="outline" onClick={() => setOpen(true)}
          className="border-synk-danger/40 text-synk-danger hover:bg-synk-danger-bg hover:text-synk-danger">
          <Trash2 className="size-4" />Excluir empresa
        </Button>
      )}

      <Dialog open={open} onOpenChange={close}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Excluir {tenant.name}?</DialogTitle>
            <DialogDescription>Esta ação é definitiva e não pode ser desfeita.</DialogDescription>
          </DialogHeader>

          <div className="flex flex-col gap-3 text-[13px] text-[#475569]">
            <p>Serão apagados para sempre:</p>
            <ul className="list-disc pl-5">
              <li>pedidos, produtos, clientes, fornecedores, orçamentos e compras;</li>
              <li>notas fiscais, contas a pagar e a receber e fluxo de caixa;</li>
              <li>faturas da assinatura e integrações com marketplaces;</li>
              <li>{tenant.users} {tenant.users === 1 ? 'usuário' : 'usuários'} (quem também participa de outra empresa continua com acesso a ela).</li>
            </ul>
            {included.length > 0 && (
              <div className="rounded-md bg-synk-warning-bg px-3 py-2 text-[#92400E]">
                É a empresa principal do grupo. As incluídas no plano também serão excluídas:{' '}
                <b>{included.map((c) => c.name).join(', ')}</b>.
              </div>
            )}
            <label className="flex flex-col gap-1.5">
              <span>Para confirmar, digite <b className="text-synk-navy">{tenant.name}</b>:</span>
              <Input value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" disabled={pending} />
            </label>
            {error && <p role="alert" className="rounded-md bg-synk-danger-bg px-3 py-2 text-[#B91C1C]">{error}</p>}
          </div>

          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => close(false)} disabled={pending}>Cancelar</Button>
            <Button type="button" onClick={confirm} disabled={!matches || pending}
              className={cn('bg-synk-danger text-white hover:bg-synk-danger/90')}>
              {pending && <Loader2 className="size-4 animate-spin" />}Excluir definitivamente
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  )
}
