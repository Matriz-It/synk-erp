import type { AdminOverview } from '@/lib/admin-api'
import { formatBRL, formatMonth } from './ui'

/**
 * Receita recebida por mês: uma série só (sem legenda), barras finas com topo
 * arredondado, valor no hover/foco e tabela equivalente para leitores de tela.
 * Novas empresas aparecem como texto sob cada mês — não como segundo eixo.
 */
export function RevenueChart({ data }: { data: AdminOverview['monthly'] }) {
  const max = Math.max(...data.map((d) => d.revenue), 1)
  const last = data.length - 1

  return (
    <div className="px-5 pb-4 pt-6">
      <div className="relative flex h-48 items-end gap-3 border-b border-[#E2E8F0]" aria-hidden>
        {[0.5, 1].map((f) => (
          <div key={f} className="pointer-events-none absolute inset-x-0 border-t border-dashed border-[#F1F5F9]" style={{ bottom: `${f * 100}%` }} />
        ))}
        {data.map((d, i) => (
          <div key={d.month} tabIndex={0} className="group relative flex h-full flex-1 items-end justify-center outline-none">
            {i === last && d.revenue > 0 && (
              <span className="absolute text-[11px] font-semibold text-synk-navy" style={{ bottom: `calc(${(d.revenue / max) * 100}% + 4px)` }}>
                {formatBRL(d.revenue)}
              </span>
            )}
            <div
              className="w-full max-w-10 rounded-t-[4px] bg-synk-indigo transition-opacity group-hover:opacity-80 group-focus:opacity-80"
              style={{ height: d.revenue > 0 ? `max(${(d.revenue / max) * 100}%, 2px)` : '0' }}
            />
            <div className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-2 hidden w-max -translate-x-1/2 rounded-md bg-synk-navy px-3 py-2 text-[12px] text-white shadow-lg group-hover:block group-focus:block">
              <p className="font-semibold">{formatMonth(d.month)}</p>
              <p>{formatBRL(d.revenue)} recebidos</p>
              <p className="text-[#CBD5E1]">{d.payments} {d.payments === 1 ? 'pagamento' : 'pagamentos'} · {d.signups} {d.signups === 1 ? 'empresa nova' : 'empresas novas'}</p>
            </div>
          </div>
        ))}
      </div>
      <div className="mt-2 flex gap-3" aria-hidden>
        {data.map((d) => (
          <div key={d.month} className="flex-1 text-center">
            <p className="text-[12px] font-medium text-[#475569]">{formatMonth(d.month)}</p>
            <p className="text-[11px] text-[#94A3B8]">+{d.signups} {d.signups === 1 ? 'empresa' : 'empresas'}</p>
          </div>
        ))}
      </div>

      <table className="sr-only">
        <caption>Receita recebida e novas empresas por mês</caption>
        <thead><tr><th>Mês</th><th>Recebido</th><th>Pagamentos</th><th>Empresas novas</th></tr></thead>
        <tbody>
          {data.map((d) => (
            <tr key={d.month}><td>{formatMonth(d.month)}</td><td>{formatBRL(d.revenue)}</td><td>{d.payments}</td><td>{d.signups}</td></tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
