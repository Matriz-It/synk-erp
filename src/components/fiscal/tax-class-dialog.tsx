'use client'

import { useState } from 'react'
import { toast } from 'sonner'
import { Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { saveTaxClassAction, type TaxClass } from '@/app/actions/fiscal'
import { Field, selectClass } from './shared'

const ORIGENS = [
  ['0', '0 — Nacional'],
  ['1', '1 — Estrangeira, importação direta'],
  ['2', '2 — Estrangeira, adquirida no mercado interno'],
  ['3', '3 — Nacional, conteúdo de importação entre 40% e 70%'],
  ['4', '4 — Nacional, produção conforme processos básicos'],
  ['5', '5 — Nacional, conteúdo de importação até 40%'],
  ['6', '6 — Estrangeira, importação direta sem similar (CAMEX)'],
  ['7', '7 — Estrangeira, mercado interno sem similar (CAMEX)'],
  ['8', '8 — Nacional, conteúdo de importação acima de 70%'],
] as const

type Form = Omit<TaxClass, 'id' | 'codigo' | 'accounts'>

const EMPTY: Form = {
  nome: '', regime: 'simples', naturezaOperacao: 'Venda de mercadoria',
  cfopEstadual: '5102', cfopInterestadual: '6102', origem: '0',
  icmsCst: '102', icmsAliquota: 0, pisCst: '49', pisAliquota: 0,
  cofinsCst: '49', cofinsAliquota: 0, ipiCst: null, ipiAliquota: 0, infoComplementar: null,
}

export function TaxClassDialog({ target, onClose, onSaved }: {
  target: TaxClass | 'new' | null
  onClose: () => void
  onSaved: (t: TaxClass) => void
}) {
  return (
    <Dialog open={!!target} onOpenChange={(o) => { if (!o) onClose() }}>
      <DialogContent className="sm:max-w-2xl">
        {target && (
          <TaxClassForm
            key={target === 'new' ? 'new' : target.id}
            current={target === 'new' ? null : target} onClose={onClose} onSaved={onSaved}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}

function TaxClassForm({ current, onClose, onSaved }: {
  current: TaxClass | null
  onClose: () => void
  onSaved: (t: TaxClass) => void
}) {
  const [f, setF] = useState<Form>(() => {
    if (!current) return EMPTY
    const keys = Object.keys(EMPTY) as (keyof Form)[]
    return Object.fromEntries(keys.map((k) => [k, current[k]])) as Form
  })
  const [pending, setPending] = useState(false)
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setF((x) => ({ ...x, [k]: v }))
  const simples = f.regime === 'simples'

  function setRegime(regime: Form['regime']) {
    // Simples usa CSOSN (3 dígitos); regime normal usa CST (2 dígitos)
    setF((x) => ({ ...x, regime, icmsCst: regime === 'simples' ? '102' : '00', pisCst: regime === 'simples' ? '49' : '01', cofinsCst: regime === 'simples' ? '49' : '01' }))
  }

  async function save() {
    if (!f.nome.trim()) { toast.error('Informe o nome da classe'); return }
    setPending(true)
    const res = await saveTaxClassAction(current?.id ?? null, {
      ...f,
      ipiCst: f.ipiCst?.trim() || null,
      infoComplementar: f.infoComplementar?.trim() || null,
    })
    setPending(false)
    if ('error' in res) { toast.error(res.error); return }
    toast.success(current ? 'Classe salva' : 'Classe criada')
    onSaved(res)
    onClose()
  }

  const text = (k: 'cfopEstadual' | 'cfopInterestadual' | 'icmsCst' | 'pisCst' | 'cofinsCst', max: number) => (
    <Input value={f[k]} maxLength={max} inputMode="numeric" onChange={(e) => set(k, e.target.value.replace(/\D/g, ''))} className="h-9 bg-white text-[13px]" />
  )
  const rate = (k: 'icmsAliquota' | 'pisAliquota' | 'cofinsAliquota' | 'ipiAliquota') => (
    <Input
      type="number" min={0} max={100} step="0.01" value={f[k]}
      onChange={(e) => set(k, Math.min(100, Math.max(0, Number(e.target.value) || 0)))}
      className="h-9 bg-white text-[13px]"
    />
  )

  return (
    <div className="flex flex-col gap-4">
      <DialogHeader>
        <DialogTitle>{current ? `Classe de impostos ${current.codigo}` : 'Nova classe de impostos'}</DialogTitle>
        <DialogDescription>Como os impostos dos itens saem na nota. Confira os códigos com o seu contador.</DialogDescription>
      </DialogHeader>

      <div className="grid max-h-[60vh] grid-cols-2 gap-4 overflow-y-auto pr-1">
        <Field label="Nome" required className="col-span-2">
          <Input value={f.nome} maxLength={100} onChange={(e) => set('nome', e.target.value)} placeholder="Ex.: Venda Simples Nacional" className="h-9 bg-white text-[13px]" />
        </Field>
        <Field label="Regime">
          <select value={f.regime} onChange={(e) => setRegime(e.target.value as Form['regime'])} className={selectClass}>
            <option value="simples">Simples Nacional</option>
            <option value="normal">Regime Normal</option>
          </select>
        </Field>
        <Field label="Natureza da operação">
          <Input value={f.naturezaOperacao} maxLength={60} onChange={(e) => set('naturezaOperacao', e.target.value)} className="h-9 bg-white text-[13px]" />
        </Field>
        <Field label="CFOP dentro do estado" hint="Ex.: 5102">{text('cfopEstadual', 4)}</Field>
        <Field label="CFOP para outro estado" hint="Ex.: 6102">{text('cfopInterestadual', 4)}</Field>
        <Field label="Origem da mercadoria" className="col-span-2">
          <select value={f.origem} onChange={(e) => set('origem', e.target.value)} className={selectClass}>
            {ORIGENS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </Field>

        <h4 className="col-span-2 mt-1 text-[13px] font-semibold text-synk-navy">ICMS</h4>
        <Field label={simples ? 'CSOSN' : 'CST'} hint={simples ? 'Ex.: 102 (sem crédito)' : 'Ex.: 00 (tributada integralmente)'}>{text('icmsCst', 3)}</Field>
        <Field label="Alíquota (%)">{rate('icmsAliquota')}</Field>

        <h4 className="col-span-2 mt-1 text-[13px] font-semibold text-synk-navy">PIS e COFINS</h4>
        <Field label="CST do PIS">{text('pisCst', 2)}</Field>
        <Field label="Alíquota do PIS (%)">{rate('pisAliquota')}</Field>
        <Field label="CST do COFINS">{text('cofinsCst', 2)}</Field>
        <Field label="Alíquota do COFINS (%)">{rate('cofinsAliquota')}</Field>

        <h4 className="col-span-2 mt-1 text-[13px] font-semibold text-synk-navy">IPI (indústria)</h4>
        <Field label="CST do IPI" hint="Deixe vazio se não destaca IPI">
          <Input value={f.ipiCst ?? ''} maxLength={2} inputMode="numeric" onChange={(e) => set('ipiCst', e.target.value.replace(/\D/g, ''))} className="h-9 bg-white text-[13px]" />
        </Field>
        <Field label="Alíquota do IPI (%)">{rate('ipiAliquota')}</Field>

        <Field label="Informações complementares" className="col-span-2" hint="Ex.: Documento emitido por ME ou EPP optante pelo Simples Nacional.">
          <textarea
            value={f.infoComplementar ?? ''} maxLength={2000} rows={3} onChange={(e) => set('infoComplementar', e.target.value)}
            className="w-full rounded-md border border-[#E2E8F0] bg-white px-3 py-2 text-[13px] text-synk-navy outline-none focus:border-synk-indigo"
          />
        </Field>
      </div>

      <div className="flex justify-end gap-2">
        <Button variant="outline" onClick={onClose} disabled={pending}>Cancelar</Button>
        <Button onClick={save} disabled={pending} className="bg-synk-indigo hover:bg-synk-indigo-hover">
          {pending && <Loader2 className="size-4 animate-spin" />}Salvar
        </Button>
      </div>
    </div>
  )
}
