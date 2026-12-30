'use client'

import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import {
  listFiscalStoresAction, setFiscalStoresAction,
  type FiscalAccount, type FiscalStore, type ProductValueMode,
} from '@/app/actions/fiscal'
import { PRODUCT_VALUE_OPTIONS, selectClass } from './shared'

/**
 * Associa lojas a uma conta da nota fiscal: as notas dos pedidos dessas
 * lojas saem com este CNPJ. Uma loja só emite por uma conta.
 */
export function StoresDialog({ account, onClose, onSaved }: {
  account: FiscalAccount | null
  onClose: () => void
  onSaved: (a: FiscalAccount) => void
}) {
  return (
    <Dialog open={!!account} onOpenChange={(o) => { if (!o) onClose() }}>
      <DialogContent className="sm:max-w-3xl">
        {account && <StoresForm key={account.id} account={account} onClose={onClose} onSaved={onSaved} />}
      </DialogContent>
    </Dialog>
  )
}

function StoresForm({ account, onClose, onSaved }: {
  account: FiscalAccount
  onClose: () => void
  onSaved: (a: FiscalAccount) => void
}) {
  const [stores, setStores] = useState<FiscalStore[] | null>(null)
  const [chosen, setChosen] = useState<Map<string, ProductValueMode>>(
    () => new Map(account.stores.map((s) => [s.key, s.productValue ?? 'nfe_total'])),
  )
  const [pending, setPending] = useState(false)

  useEffect(() => {
    let alive = true
    listFiscalStoresAction().then((list) => { if (alive) setStores(list) })
    return () => { alive = false }
  }, [])

  function toggle(key: string) {
    setChosen((m) => {
      const n = new Map(m)
      if (n.has(key)) n.delete(key)
      else n.set(key, 'nfe_total')
      return n
    })
  }

  async function save() {
    if (!stores) return
    const moving = stores.filter((s) => chosen.has(s.key) && s.fiscalAccountId && s.fiscalAccountId !== account.id)
    if (moving.length && !window.confirm(
      `${moving.map((s) => s.name).join(', ')} ${moving.length === 1 ? 'emite' : 'emitem'} hoje por outra conta. Passar para ${account.razaoSocial}?`,
    )) return
    setPending(true)
    const payload = stores
      .filter((s) => chosen.has(s.key))
      .map((s) => ({
        ...(s.integrationId ? { integrationId: s.integrationId } : { companyId: s.companyId! }),
        productValue: chosen.get(s.key)!,
      }))
    const res = await setFiscalStoresAction(account.id, payload)
    setPending(false)
    if ('error' in res) { toast.error(res.error); return }
    toast.success('Lojas associadas')
    onSaved(res)
    onClose()
  }

  return (
    <div className="flex flex-col gap-4">
      <DialogHeader>
        <DialogTitle>Lojas associadas · {account.razaoSocial}</DialogTitle>
        <DialogDescription>As notas dos pedidos destas lojas saem com o CNPJ desta conta.</DialogDescription>
      </DialogHeader>

      {!stores ? (
        <div className="flex justify-center py-10"><Loader2 className="size-5 animate-spin text-[#94A3B8]" /></div>
      ) : (
        <div className="max-h-[55vh] overflow-y-auto rounded-md border border-[#E2E8F0]">
          <table className="w-full text-left text-[13px]">
            <thead className="sticky top-0 bg-[#F8FAFC] text-[#475569]">
              <tr>
                <th className="w-10 px-3 py-2.5" />
                <th className="px-3 py-2.5 font-medium">Plataforma/Site</th>
                <th className="px-3 py-2.5 font-medium">Loja</th>
                <th className="px-3 py-2.5 font-medium">Valor do produto</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F1F5F9]">
              {stores.map((s) => {
                const on = chosen.has(s.key)
                const other = s.fiscalAccountId && s.fiscalAccountId !== account.id ? s.fiscalAccountName : null
                return (
                  <tr key={s.key} className={on ? 'bg-synk-indigo-light/30' : undefined}>
                    <td className="px-3 py-2.5">
                      <input type="checkbox" aria-label={`Associar ${s.name}`} checked={on} onChange={() => toggle(s.key)} className="size-4 accent-synk-indigo" />
                    </td>
                    <td className="px-3 py-2.5 text-[#475569]">{s.platform}</td>
                    <td className="px-3 py-2.5">
                      <p className="font-medium text-synk-navy">{s.name}</p>
                      <p className="text-[12px] text-[#94A3B8]">{s.companyName}{other && <span className="text-[#B45309]"> · emite por {other}</span>}</p>
                    </td>
                    <td className="px-3 py-2.5">
                      <select
                        aria-label="Valor do produto" disabled={!on} value={chosen.get(s.key) ?? 'nfe_total'}
                        onChange={(e) => setChosen((m) => new Map(m).set(s.key, e.target.value as ProductValueMode))}
                        className={selectClass}
                      >
                        {PRODUCT_VALUE_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                      </select>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}

      <div className="flex justify-end gap-2">
        <Button variant="outline" onClick={onClose} disabled={pending}>Cancelar</Button>
        <Button onClick={save} disabled={pending || !stores} className="bg-synk-indigo hover:bg-synk-indigo-hover">
          {pending && <Loader2 className="size-4 animate-spin" />}Salvar
        </Button>
      </div>
    </div>
  )
}
