import Link from 'next/link'
import {
  CYCLE_LABEL, LIMIT_ROWS, cycleSavings, defaultCycle, formatLimit, formatPrice, isFree, listPrice,
  offeredCycles, type PlanView,
} from '@/lib/plans'

const API_URL = process.env.API_URL ?? 'http://localhost:3000/api/v1'
const SALES_MAIL = 'mailto:vendas@synkerp.com?subject=Plano%20personalizado%20Synk%20ERP'

async function loadPlans(): Promise<PlanView[]> {
  try {
    // Revalida a cada 5 min: mudanças de preço no admin aparecem na landing logo depois.
    const res = await fetch(`${API_URL}/plans`, { next: { revalidate: 300 } })
    if (!res.ok) return []
    return (await res.json()) as PlanView[]
  } catch {
    return []
  }
}

/** Cards de preço da landing, a partir do catálogo editado no painel admin. */
export async function PricingPlans() {
  const plans = await loadPlans()

  if (plans.length === 0) {
    return (
      <div className="section-center">
        <Link href="/signup" className="btn-primary btn-primary-lg">Começar grátis</Link>
      </div>
    )
  }

  return (
    <div className="plans-grid plans-grid-dynamic" style={{ ['--plan-count' as string]: Math.min(plans.length, 5) }}>
      {plans.map((p) => {
        const cycle = defaultCycle(p)
        const price = cycle ? p.prices[cycle] : null
        const was = cycle ? listPrice(p, cycle) : null
        const savings = cycle ? cycleSavings(p, cycle) : 0
        const free = isFree(p)
        const cycles = offeredCycles(p)

        return (
          <div key={p.code} className={`plan-card${p.highlight ? ' highlighted' : ''}`}>
            {p.highlight ? <div className="plan-tag">✦ MAIS POPULAR</div> : <div className="plan-tag-spacer" />}
            <div className="plan-name" style={p.highlight ? undefined : { color: 'var(--gray-700)' }}>{p.name}</div>

            {p.isCustom ? (
              <div className="plan-price-row"><span className="plan-price">Sob orçamento</span></div>
            ) : (
              <>
                <div className="plan-price-row">
                  <span className="plan-price">{formatPrice(price ?? 0)}</span>
                </div>
                <div className="plan-period">/mês</div>
                {was !== null && <div className="plan-was">{formatPrice(was)}/mês</div>}
                {!free && cycle && (
                  <div className="plan-cycle-note">
                    {cycles.length > 1 ? `no plano ${CYCLE_LABEL[cycle].toLowerCase()}` : `apenas pagamento ${CYCLE_LABEL[cycle].toLowerCase()}`}
                    {savings > 0 && ` · economize ${formatPrice(savings)}`}
                  </div>
                )}
                {free && <div className="plan-cycle-note">gratuito para sempre</div>}
              </>
            )}

            <div className="plan-desc">{p.description}</div>
            <div className="plan-divider"></div>
            <div className="plan-features">
              {LIMIT_ROWS.map((row) => (
                <div key={row.key} className="plan-feature">
                  <span className="check-icon">✓</span>{formatLimit(row, p.limits[row.key])}
                </div>
              ))}
              {p.features.map((f) => (
                <div key={f} className="plan-feature"><span className="check-icon">✓</span>{f}</div>
              ))}
            </div>

            {p.isCustom ? (
              <a href={SALES_MAIL} className="btn-plan btn-plan-outline">Falar com vendas</a>
            ) : (
              <Link href="/signup" className={`btn-plan ${p.highlight ? 'btn-plan-white' : 'btn-plan-outline'}`}>
                {free ? 'Começar grátis' : 'Começar agora'}
              </Link>
            )}
          </div>
        )
      })}
    </div>
  )
}
