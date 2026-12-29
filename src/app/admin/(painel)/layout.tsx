import Link from 'next/link'
import type { ReactNode } from 'react'
import { ExternalLink, LogOut } from 'lucide-react'
import { SynkLogo } from '@/components/synk-logo'
import { AdminNav } from '@/components/admin/admin-nav'
import { adminLogoutAction } from '@/app/actions/admin'

export default function AdminPanelLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen bg-[#F8F9FC]">
      <header className="sticky top-0 z-20 bg-synk-navy">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3 sm:px-6 lg:px-8">
          <Link href="/admin" className="flex items-center gap-2">
            <SynkLogo variant="dark" />
            <span className="rounded-sm bg-white/10 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#CBD5E1]">Admin</span>
          </Link>
          <AdminNav />
          <div className="ml-auto flex items-center gap-1">
            <Link href="/" className="flex items-center gap-1.5 rounded-md px-3 py-1.5 text-[13px] text-[#94A3B8] hover:bg-white/5 hover:text-white">
              Ver site<ExternalLink className="size-3.5" strokeWidth={1.75} />
            </Link>
            <form action={adminLogoutAction}>
              <button type="submit" className="flex items-center gap-1.5 rounded-md px-3 py-1.5 text-[13px] text-[#94A3B8] hover:bg-white/5 hover:text-white">
                <LogOut className="size-3.5" strokeWidth={1.75} />Sair
              </button>
            </form>
          </div>
        </div>
      </header>
      <main className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-8 sm:px-6 lg:px-8">{children}</main>
    </div>
  )
}
