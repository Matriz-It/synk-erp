'use client'

import { useState } from 'react'
import { Loader2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { adminLoginAction } from '@/app/actions/admin'

export function AdminLoginForm({ expired }: { expired: boolean }) {
  const [error, setError] = useState<string | null>(expired ? 'Sua sessão do painel expirou. Entre novamente.' : null)
  const [loading, setLoading] = useState(false)

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = new FormData(e.currentTarget)
    setLoading(true)
    setError(null)
    const result = await adminLoginAction(String(form.get('email') ?? ''), String(form.get('password') ?? ''))
    if (result?.error) {
      setError(result.error)
      setLoading(false)
      return
    }
    window.location.assign('/admin')
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="admin-email">E-mail</Label>
        <Input id="admin-email" name="email" type="email" autoComplete="username" required autoFocus />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="admin-password">Senha</Label>
        <Input id="admin-password" name="password" type="password" autoComplete="current-password" required />
      </div>
      {error && <p role="alert" className="rounded-md bg-synk-danger-bg px-3 py-2 text-[13px] text-[#B91C1C]">{error}</p>}
      <Button type="submit" disabled={loading} className="h-10 bg-synk-indigo font-semibold hover:bg-synk-indigo-hover">
        {loading && <Loader2 className="size-4 animate-spin" />}Entrar no painel
      </Button>
    </form>
  )
}
