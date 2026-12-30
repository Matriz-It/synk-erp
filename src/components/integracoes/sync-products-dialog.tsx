'use client'

import { useState } from 'react'
import { toast } from 'sonner'
import { AlertTriangle, CheckCircle2, Loader2, RefreshCw } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import {
  syncStoreProductsAction, type IntegrationAccount, type ProductImportSummary,
} from '@/app/actions/integrations'
import { STORES, StoreTile } from './shared'

type StockSource = 'store' | 'synk'

function sourcesFor(ml: boolean): { value: StockSource; title: string; description: string }[] {
  return [
    {
      value: 'store',
      title: ml ? 'Usar o estoque dos anúncios' : 'Usar o estoque da loja',
      description: ml
        ? 'Recomendado na primeira vez. O saldo de cada produto no Synk passa a ser o que está hoje no anúncio do Mercado Livre.'
        : 'Recomendado na primeira vez. O saldo de cada produto no Synk passa a ser o que está hoje no site.',
    },
    {
      value: 'synk',
      title: 'Manter o estoque do Synk',
      description: ml
        ? 'Para produtos que já existem no Synk com o saldo certo (ex.: já vendidos em outro canal). Os anúncios recebem o saldo do Synk.'
        : 'Para produtos que já existem nos dois lados com o saldo certo no Synk. O site recebe o saldo do Synk.',
    },
  ]
}

/**
 * Primeira sincronização (ou nova conferência) dos produtos de um site
 * próprio: vincula pelo SKU, cria no Synk o que faltar e passa o controle do
 * estoque para o Synk.
 */
export function SyncProductsDialog({ account, onClose, onSynced }: {
  account: IntegrationAccount | null
  onClose: () => void
  onSynced: (account: IntegrationAccount) => void
}) {
  return (
    <Dialog open={!!account} onOpenChange={(o) => { if (!o) onClose() }}>
      <DialogContent className="sm:max-w-lg">
        {account && <SyncForm key={account.id} account={account} onClose={onClose} onSynced={onSynced} />}
      </DialogContent>
    </Dialog>
  )
}

function SyncForm({ account, onClose, onSynced }: {
  account: IntegrationAccount
  onClose: () => void
  onSynced: (account: IntegrationAccount) => void
}) {
  const [source, setSource] = useState<StockSource>('store')
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [summary, setSummary] = useState<ProductImportSummary | null>(null)
  const first = !account.productsSyncedAt
  const ml = account.provider === 'mercado_livre'
  const what = ml ? 'anúncios' : 'produtos'

  async function run() {
    setPending(true)
    setError(null)
    const result = await syncStoreProductsAction(account.id, source)
    setPending(false)
    if ('error' in result) { setError(result.error); return }
    onSynced(result.account)
    setSummary(result.summary)
    toast.success(`${result.summary.linked} ${what} sincronizados`)
  }

  const name = account.shopName ?? account.description

  return (
    <div className="flex flex-col gap-5">
      <DialogHeader>
        <div className="flex items-center gap-3">
          <StoreTile store={STORES[account.provider]} size="sm" />
          <div className="min-w-0 text-left">
            <DialogTitle className="truncate">Sincronizar {what} · {name}</DialogTitle>
            <DialogDescription>
              {first ? 'Primeira sincronização: liga o estoque unificado e a entrada de pedidos.' : `Confere os ${what} de novo e vincula os novos.`}
            </DialogDescription>
          </div>
        </div>
      </DialogHeader>

      {summary ? <Result summary={summary} ml={ml} /> : (
        <>
          {ml ? (
            <ul className="flex flex-col gap-1.5 rounded-md bg-[#F8FAFC] px-4 py-3 text-[12px] leading-relaxed text-[#475569]">
              <li>• Cada anúncio ativo ou pausado (e cada variação) é ligado ao produto do Synk com o <b>mesmo SKU</b>. O que não existir é criado no Synk, com nome, preço e foto.</li>
              <li>• Depois disso o <b>Synk passa a controlar o estoque</b>: todos os anúncios recebem o saldo a cada mudança, inclusive os que vendem o mesmo produto.</li>
              <li>• Anúncios <b>Full</b> são vinculados, mas o estoque deles fica no armazém do Mercado Livre e não é alterado.</li>
              <li>• Vendas pagas entram em Vendas › Pedidos, baixam o estoque e seguem o fluxo de envio (etiqueta, retirada, enviado). As vendas dos últimos 30 dias ainda não enviadas também entram.</li>
            </ul>
          ) : (
            <ul className="flex flex-col gap-1.5 rounded-md bg-[#F8FAFC] px-4 py-3 text-[12px] leading-relaxed text-[#475569]">
              <li>• Cada produto do site é ligado ao produto do Synk com o <b>mesmo SKU</b>. O que não existir é criado no Synk, com nome, preço e foto.</li>
              <li>• Kits não viram produto: quando um kit é vendido, saem do estoque as peças dele.</li>
              <li>• Depois disso o <b>Synk passa a controlar o estoque</b>: o site mostra &ldquo;Estoque gerenciado pelo Synk&rdquo; e recebe o saldo a cada mudança.</li>
              <li>• Pedidos pagos no site entram em Vendas › Pedidos e baixam o estoque.</li>
            </ul>
          )}

          <fieldset className="flex flex-col gap-2" disabled={pending}>
            <legend className="mb-2 text-[13px] font-medium text-synk-navy">Produtos que já existem nos dois lados</legend>
            {sourcesFor(ml).map((s) => (
              <label
                key={s.value}
                className={cn(
                  'flex cursor-pointer gap-3 rounded-md border px-3.5 py-3 transition-colors',
                  source === s.value ? 'border-synk-indigo bg-synk-indigo-light/40' : 'border-[#E2E8F0] hover:border-[#CBD5E1]',
                )}
              >
                <input
                  type="radio" name="stockSource" value={s.value}
                  checked={source === s.value} onChange={() => setSource(s.value)}
                  className="mt-0.5 accent-synk-indigo"
                />
                <span>
                  <span className="block text-[13px] font-semibold text-synk-navy">{s.title}</span>
                  <span className="block text-[12px] text-[#64748B]">{s.description}</span>
                </span>
              </label>
            ))}
          </fieldset>
        </>
      )}

      {error && <p role="alert" className="rounded-md bg-synk-danger-bg px-3 py-2 text-[13px] text-[#B91C1C]">{error}</p>}

      <div className="flex justify-end gap-2">
        {summary ? (
          <Button type="button" onClick={onClose} className="bg-synk-indigo font-semibold hover:bg-synk-indigo-hover">Concluir</Button>
        ) : (
          <>
            <Button type="button" variant="outline" onClick={onClose} disabled={pending}>{first ? 'Depois' : 'Cancelar'}</Button>
            <Button type="button" onClick={run} disabled={pending} className="bg-synk-indigo font-semibold hover:bg-synk-indigo-hover">
              {pending ? <Loader2 className="size-4 animate-spin" /> : <RefreshCw className="size-4" strokeWidth={1.75} />}
              {pending ? 'Sincronizando…' : `Sincronizar ${what}`}
            </Button>
          </>
        )}
      </div>
    </div>
  )
}

function Result({ summary: s, ml }: { summary: ProductImportSummary; ml: boolean }) {
  const problems = s.conflicts.length + s.errors.length
  return (
    <div className="flex flex-col gap-3 text-[13px]">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Stat label={ml ? 'Anúncios/variações' : 'Na loja'} value={s.storeProducts} />
        <Stat label="Vinculados" value={s.linked} />
        <Stat label="Criados no Synk" value={s.created} />
        {ml ? <Stat label="No Full" value={s.full ?? 0} /> : <Stat label="Kits" value={s.kits} />}
      </div>
      {s.stockAdjusted > 0 && (
        <p className="text-[12px] text-[#64748B]">{s.stockAdjusted} produtos do Synk tiveram o saldo trocado pelo {ml ? 'do anúncio' : 'da loja'}.</p>
      )}

      {s.stockManaged ? (
        <p className="flex items-start gap-2 rounded-md bg-synk-success-bg px-3 py-2 text-synk-success">
          <CheckCircle2 className="mt-0.5 size-4 shrink-0" strokeWidth={1.75} />
          {ml
            ? 'Estoque unificado ligado: os anúncios agora recebem o saldo do Synk e as vendas pagas entram sozinhas.'
            : 'Estoque unificado ligado: o site agora recebe o saldo do Synk e os pedidos pagos entram sozinhos.'}
        </p>
      ) : s.stockError ? (
        <p className="flex items-start gap-2 rounded-md bg-synk-warning-bg px-3 py-2 text-[#92400E]">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" strokeWidth={1.75} />
          Produtos vinculados, mas o estoque ainda não foi enviado: {s.stockError} O Synk tenta de novo sozinho.
        </p>
      ) : null}

      {problems > 0 && (
        <div className="rounded-md border border-[#FDE68A] bg-[#FFFBEB] px-3 py-2 text-[12px] text-[#92400E]">
          <p className="font-semibold">{problems} {problems === 1 ? (ml ? 'anúncio ficou' : 'produto ficou') : (ml ? 'anúncios ficaram' : 'produtos ficaram')} sem vínculo</p>
          <ul className="mt-1 max-h-32 list-disc overflow-y-auto pl-4">
            {s.conflicts.map((sku) => (
              <li key={`c-${sku}`}><span className="font-mono">{sku}</span>: há mais de um produto com esse SKU no Synk. Deixe só um e sincronize de novo.</li>
            ))}
            {s.errors.map((e) => (
              <li key={`e-${e.sku}`}><span className="font-mono">{e.sku}</span>: {e.message}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-md border border-[#E2E8F0] px-3 py-2">
      <p className="text-[11px] text-[#94A3B8]">{label}</p>
      <p className="font-display text-lg font-bold text-synk-navy">{value}</p>
    </div>
  )
}
