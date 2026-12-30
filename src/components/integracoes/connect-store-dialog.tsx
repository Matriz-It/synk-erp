'use client'

import { useState } from 'react'
import { toast } from 'sonner'
import { Eye, EyeOff, Loader2, Plug } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { connectStoreAction, type IntegrationAccount } from '@/app/actions/integrations'
import { STORES, StoreTile } from './shared'

/**
 * Conexão de um site próprio: a loja implementa a API Synk para lojas
 * próprias, e o usuário cola aqui a URL dessa API e a chave gerada no painel
 * da loja (Configurações › Integrações).
 */
export function ConnectStoreDialog({ account, onClose, onConnected }: {
  account: IntegrationAccount | null
  onClose: () => void
  onConnected: (account: IntegrationAccount) => void
}) {
  return (
    <Dialog open={!!account} onOpenChange={(o) => { if (!o) onClose() }}>
      <DialogContent className="sm:max-w-lg">
        {account && <ConnectForm key={account.id} account={account} onClose={onClose} onConnected={onConnected} />}
      </DialogContent>
    </Dialog>
  )
}

function ConnectForm({ account, onClose, onConnected }: {
  account: IntegrationAccount
  onClose: () => void
  onConnected: (account: IntegrationAccount) => void
}) {
  const [apiUrl, setApiUrl] = useState(account.apiUrl ?? '')
  const [apiKey, setApiKey] = useState('')
  const [showKey, setShowKey] = useState(false)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const ready = apiUrl.trim().length > 0 && apiKey.trim().length >= 16

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!ready || pending) return
    setPending(true)
    setError(null)
    const result = await connectStoreAction(account.id, apiUrl.trim(), apiKey.trim())
    setPending(false)
    if ('error' in result) { setError(result.error); return }
    onConnected(result.account)
    toast.success(`${result.storeName} conectada`)
    if (result.warning) toast.warning(result.warning, { duration: 12000 })
    onClose()
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-5">
      <DialogHeader>
        <div className="flex items-center gap-3">
          <StoreTile store={STORES.loja_propria} size="sm" />
          <div className="min-w-0 text-left">
            <DialogTitle className="truncate">Conectar {account.description}</DialogTitle>
            <DialogDescription>Site próprio · API de integração da loja</DialogDescription>
          </div>
        </div>
      </DialogHeader>

      <ol className="list-decimal space-y-1 rounded-md bg-[#F8FAFC] py-3 pl-8 pr-3 text-[12px] leading-relaxed text-[#475569]">
        <li>No painel do seu site, abra <b>Configurações › Integrações</b> e clique em <b>Gerar chave</b>.</li>
        <li>Copie a chave (ela aparece uma única vez) e cole abaixo, junto com a URL da API.</li>
        <li>O Synk testa a conexão e cadastra os avisos automáticos de pedidos e estoque.</li>
      </ol>

      <label className="flex flex-col gap-1.5 text-[13px]">
        <span className="font-medium text-synk-navy">URL da API de integração</span>
        <Input
          value={apiUrl} onChange={(e) => setApiUrl(e.target.value)} disabled={pending}
          placeholder="https://api.sualoja.com.br/api/v1/integration/v1"
          inputMode="url" autoComplete="off" spellCheck={false}
          className="font-mono text-[12px]"
        />
        <span className="text-[12px] text-[#94A3B8]">Costuma terminar em /integration/v1.</span>
      </label>

      <label className="flex flex-col gap-1.5 text-[13px]">
        <span className="font-medium text-synk-navy">Chave de integração</span>
        <div className="relative">
          <Input
            value={apiKey} onChange={(e) => setApiKey(e.target.value)} disabled={pending}
            type={showKey ? 'text' : 'password'}
            placeholder={account.status === 'connected' ? 'Cole uma nova chave para reconectar' : 'lir_live_…'}
            autoComplete="off" spellCheck={false}
            className="pr-10 font-mono text-[12px]"
          />
          <button
            type="button" onClick={() => setShowKey((v) => !v)}
            aria-label={showKey ? 'Ocultar chave' : 'Mostrar chave'}
            className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-[#94A3B8] hover:text-synk-navy"
          >
            {showKey ? <EyeOff className="size-4" strokeWidth={1.75} /> : <Eye className="size-4" strokeWidth={1.75} />}
          </button>
        </div>
        <span className="text-[12px] text-[#94A3B8]">Fica guardada criptografada e nunca é mostrada de novo.</span>
      </label>

      {error && <p role="alert" className="rounded-md bg-synk-danger-bg px-3 py-2 text-[13px] text-[#B91C1C]">{error}</p>}

      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={onClose} disabled={pending}>Cancelar</Button>
        <Button type="submit" disabled={!ready || pending} className="bg-synk-indigo font-semibold hover:bg-synk-indigo-hover">
          {pending ? <Loader2 className="size-4 animate-spin" /> : <Plug className="size-4" strokeWidth={1.75} />}
          {pending ? 'Testando conexão…' : 'Conectar'}
        </Button>
      </div>
    </form>
  )
}
