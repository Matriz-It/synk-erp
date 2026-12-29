import { ShieldCheck } from 'lucide-react'
import { SynkLogo } from '@/components/synk-logo'
import { AdminLoginForm } from '@/components/admin/admin-login-form'

export default async function AdminLoginPage({ searchParams }: { searchParams: Promise<{ expired?: string }> }) {
  const { expired } = await searchParams
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#F8F9FC] px-6 py-10">
      <div className="w-full max-w-sm">
        <div className="mb-8 flex flex-col items-center gap-3 text-center">
          <SynkLogo variant="light" />
          <div className="flex items-center gap-1.5 text-[13px] font-medium text-[#64748B]">
            <ShieldCheck className="size-4 text-synk-indigo" strokeWidth={1.75} />
            Painel administrativo
          </div>
        </div>
        <div className="rounded-lg border border-[#E2E8F0] bg-white p-6 shadow-[0_1px_3px_rgba(0,0,0,0.04)]">
          <AdminLoginForm expired={expired !== undefined} />
        </div>
        <p className="mt-6 text-center text-[12px] text-[#94A3B8]">Acesso restrito ao time Synk.</p>
      </div>
    </main>
  )
}
