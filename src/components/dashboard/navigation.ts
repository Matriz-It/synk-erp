import {
  LayoutDashboard,
  Wallet,
  ShoppingCart,
  Package,
  Wrench,
  Factory,
  BarChart3,
  Settings,
  Receipt,
  type LucideIcon,
} from "lucide-react"
import { FULL_ACCESS_SEGMENTS } from "@/lib/segments"

export interface NavSubItem {
  label: string
  href: string
  badge?: string
}

export interface NavItem {
  label: string
  href: string
  icon: LucideIcon
  allowedRoles?: string[]
  /**
   * Só exibe o item se o segmento do tenant for igual (ex: 'servicos').
   * Segmentos de acesso total (FULL_ACCESS_SEGMENTS) sempre veem o item.
   */
  requiresSegment?: string
  /** Continua visível mesmo com o acesso bloqueado por inadimplência (ver Sidebar) */
  billingExempt?: boolean
  children?: NavSubItem[]
}

export const NAVIGATION: NavItem[] = [
  { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  {
    label: "Financeiro",
    href: "/dashboard/financeiro",
    icon: Wallet,
    allowedRoles: ["proprietario", "admin", "financeiro"],
    children: [
      { label: "Contas a Pagar", href: "/dashboard/financeiro/pagar" },
      { label: "Contas a Receber", href: "/dashboard/financeiro/receber" },
      { label: "Fluxo de Caixa", href: "/dashboard/financeiro/fluxo" },
      { label: "DRE", href: "/dashboard/financeiro/dre" },
    ],
  },
  {
    label: "Vendas",
    href: "/dashboard/vendas",
    icon: ShoppingCart,
    allowedRoles: ["proprietario", "admin", "vendedor"],
    children: [
      { label: "Pedidos", href: "/dashboard/vendas/pedidos" },
      { label: "Orçamentos", href: "/dashboard/vendas/orcamentos" },
      { label: "Clientes", href: "/dashboard/vendas/clientes" },
      { label: "NF-e", href: "/dashboard/vendas/nfe" },
    ],
  },
  {
    label: "Estoque",
    href: "/dashboard/estoque",
    icon: Package,
    allowedRoles: ["proprietario", "admin", "vendedor"],
    children: [
      { label: "Produtos", href: "/dashboard/estoque/produtos" },
      { label: "Movimentações", href: "/dashboard/estoque/movimentacoes" },
      { label: "Inventário", href: "/dashboard/estoque/inventario" },
    ],
  },
  {
    label: "Serviços",
    href: "/dashboard/servicos",
    icon: Wrench,
    allowedRoles: ["proprietario", "admin", "vendedor"],
    requiresSegment: "servicos",
  },
  {
    label: "Compras",
    href: "/dashboard/compras",
    icon: Factory,
    allowedRoles: ["proprietario", "admin", "vendedor"],
    children: [
      { label: "Pedidos de Compra", href: "/dashboard/compras/pedidos" },
      { label: "Fornecedores", href: "/dashboard/compras/fornecedores" },
    ],
  },
  { label: "Relatórios", href: "/dashboard/relatorios", icon: BarChart3 },
  {
    label: "Faturas",
    href: "/dashboard/faturas",
    icon: Receipt,
    allowedRoles: ["proprietario", "admin", "financeiro"],
    billingExempt: true,
  },
  {
    label: "Configurações",
    href: "/dashboard/configuracoes",
    icon: Settings,
    allowedRoles: ["proprietario", "admin"],
    children: [
      { label: "Empresa", href: "/dashboard/configuracoes/empresa" },
      { label: "Equipe", href: "/dashboard/configuracoes/equipe" },
      { label: "Integrações", href: "/dashboard/configuracoes/integracoes" },
      { label: "Plano", href: "/dashboard/configuracoes/plano" },
    ],
  },
]

/** O item aparece para o segmento do tenant? */
export function hasSegmentAccess(item: NavItem, segmento: string | null): boolean {
  if (!item.requiresSegment) return true
  if (segmento && FULL_ACCESS_SEGMENTS.includes(segmento)) return true
  return segmento === item.requiresSegment
}
