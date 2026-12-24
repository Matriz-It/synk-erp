/** Segmentos de empresa — espelham o enum TenantSegment da API. */
export const SEGMENTO_OPTIONS = [
  { value: 'comercio',  label: 'Comércio' },
  { value: 'industria', label: 'Indústria' },
  { value: 'servicos',  label: 'Serviços' },
  { value: 'ecommerce', label: 'E-commerce' },
  { value: 'logistica', label: 'Logística' },
  { value: 'outros',    label: 'Outros' },
] as const

export const SEGMENTO_LABEL: Record<string, string> = Object.fromEntries(
  SEGMENTO_OPTIONS.map((o) => [o.value, o.label]),
)

/**
 * Segmentos com acesso a todos os módulos do sistema, inclusive os que
 * normalmente são restritos a um segmento (ex: Serviços).
 */
export const FULL_ACCESS_SEGMENTS: readonly string[] = ['ecommerce', 'logistica']
