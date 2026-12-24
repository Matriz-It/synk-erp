"use client"

import { useState } from "react"
import { AlertCircle, Building2, Check, ChevronsUpDown, Loader2, Plus } from "lucide-react"
import { toast } from "sonner"
import {
  createCompanyAction, listCompaniesAction, switchCompanyAction,
  type CompanySummary, type MeData,
} from "@/app/actions/auth"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel,
  DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import {
  Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle,
} from "@/components/ui/dialog"
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select"
import { SEGMENTO_LABEL, SEGMENTO_OPTIONS } from "@/lib/segments"

const PLAN_LABEL: Record<string, string> = { pro: 'Plano Pro', business: 'Plano Business', personalizado: 'Personalizado' }
const CAN_CREATE_ROLES = ['proprietario', 'admin']

function initials(name: string) {
  return name.split(' ').slice(0, 2).map((w) => w[0] ?? '').join('').toUpperCase() || '??'
}

function formatCNPJ(raw: string | null): string {
  if (!raw) return ''
  const d = raw.replace(/\D/g, '').padStart(14, '0')
  return `${d.slice(0, 2)}.${d.slice(2, 5)}.${d.slice(5, 8)}/${d.slice(8, 12)}-${d.slice(12, 14)}`
}

/** Recarrega o dashboard já na empresa nova, sem estado da empresa anterior. */
function enterDashboard() {
  window.location.assign('/dashboard')
}

export function CompanySwitcher({ me }: { me: MeData | null }) {
  const [companies, setCompanies] = useState<CompanySummary[] | null>(null)
  const [loading, setLoading] = useState(false)
  const [switchingId, setSwitchingId] = useState<string | null>(null)
  const [createOpen, setCreateOpen] = useState(false)

  const tenantName = me?.tenant.name || 'Minha Empresa'
  const cnpj = formatCNPJ(me?.tenant.document ?? null)
  const plan = PLAN_LABEL[me?.tenant.plan ?? ''] ?? ''
  const canCreate = CAN_CREATE_ROLES.includes(me?.user.role ?? '')
  const others = (companies ?? []).filter((c) => !c.active)

  async function handleOpenChange(open: boolean) {
    if (!open) return
    setLoading(true)
    setCompanies(await listCompaniesAction())
    setLoading(false)
  }

  async function handleSwitch(company: CompanySummary) {
    setSwitchingId(company.id)
    const result = await switchCompanyAction(company.id)
    if (result?.error) {
      toast.error(result.error)
      setSwitchingId(null)
      return
    }
    enterDashboard()
  }

  return (
    <>
      <DropdownMenu modal={false} onOpenChange={handleOpenChange}>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            className="group flex w-full items-center gap-2.5 rounded-md border border-[#1E293B] bg-[#1E293B]/50 p-2 text-left transition-colors hover:border-synk-indigo/40 hover:bg-[#1E293B]"
          >
            <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-synk-indigo text-[13px] font-bold text-white">
              {initials(tenantName)}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[13px] font-semibold text-white">{tenantName}</span>
              <span className="block truncate text-[11px] text-[#94A3B8]">
                {cnpj ? `CNPJ ${cnpj}` : plan}
              </span>
            </span>
            {switchingId
              ? <Loader2 className="size-4 shrink-0 animate-spin text-[#94A3B8]" strokeWidth={1.5} />
              : <ChevronsUpDown className="size-4 shrink-0 text-[#64748B] group-hover:text-[#94A3B8]" strokeWidth={1.5} />}
          </button>
        </DropdownMenuTrigger>

        <DropdownMenuContent align="start" className="w-60">
          <DropdownMenuLabel className="text-[11px] font-semibold uppercase tracking-wide text-[#94A3B8]">
            Empresas
          </DropdownMenuLabel>

          {/* Empresa atual */}
          <DropdownMenuItem disabled className="gap-2.5 opacity-100">
            <CompanyAvatar name={tenantName} />
            <CompanyText name={tenantName} sub={SEGMENTO_LABEL[me?.tenant.segmento ?? ''] ?? plan} />
            <Check className="size-4 shrink-0 text-synk-indigo" strokeWidth={2} />
          </DropdownMenuItem>

          {loading ? (
            <div className="flex items-center gap-2 px-2 py-2 text-[12px] text-[#94A3B8]">
              <Loader2 className="size-3.5 animate-spin" strokeWidth={1.5} />Carregando empresas...
            </div>
          ) : others.length > 0 ? (
            others.map((c) => (
              <DropdownMenuItem
                key={c.id}
                disabled={!!switchingId}
                onSelect={() => handleSwitch(c)}
                className="gap-2.5"
              >
                <CompanyAvatar name={c.name} />
                <CompanyText name={c.name} sub={SEGMENTO_LABEL[c.segmento ?? ''] ?? PLAN_LABEL[c.plan] ?? ''} />
                {switchingId === c.id && <Loader2 className="size-4 shrink-0 animate-spin text-[#94A3B8]" strokeWidth={1.5} />}
              </DropdownMenuItem>
            ))
          ) : (
            <p className="px-2 py-1.5 text-[12px] text-[#94A3B8]">Nenhuma outra empresa</p>
          )}

          {canCreate && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                disabled={!!switchingId}
                onSelect={() => setCreateOpen(true)}
                className="gap-2.5 font-medium text-synk-indigo focus:text-synk-indigo"
              >
                <span className="flex size-7 shrink-0 items-center justify-center rounded-md border border-dashed border-synk-indigo/50">
                  <Plus className="size-4" strokeWidth={2} />
                </span>
                Criar nova empresa
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>

      <CreateCompanyDialog open={createOpen} onOpenChange={setCreateOpen} />
    </>
  )
}

function CompanyAvatar({ name }: { name: string }) {
  return (
    <span className="flex size-7 shrink-0 items-center justify-center rounded-md bg-synk-indigo text-[11px] font-bold text-white">
      {initials(name)}
    </span>
  )
}

function CompanyText({ name, sub }: { name: string; sub: string }) {
  return (
    <span className="min-w-0 flex-1">
      <span className="block truncate text-[13px] font-medium text-synk-navy">{name}</span>
      {sub && <span className="block truncate text-[11px] text-[#94A3B8]">{sub}</span>}
    </span>
  )
}

// ── Cadastro de empresa (mesmos campos da etapa 2 do cadastro) ────────

interface CompanyForm {
  companyName: string
  segment: string
  size: string
  cnpj: string
}
type FormErrors = Partial<Record<keyof CompanyForm, string>>

const EMPTY_FORM: CompanyForm = { companyName: "", segment: "", size: "", cnpj: "" }

function maskCNPJ(value: string) {
  return value
    .replace(/\D/g, "").slice(0, 14)
    .replace(/^(\d{2})(\d)/, "$1.$2")
    .replace(/^(\d{2})\.(\d{3})(\d)/, "$1.$2.$3")
    .replace(/\.(\d{3})(\d)/, ".$1/$2")
    .replace(/(\d{4})(\d)/, "$1-$2")
}

function validateForm(f: CompanyForm): FormErrors {
  const errors: FormErrors = {}
  if (!f.companyName.trim()) errors.companyName = "Informe o nome da empresa"
  if (!f.segment) errors.segment = "Selecione um segmento"
  if (!f.size) errors.size = "Selecione o tamanho"
  if (f.cnpj) {
    const d = f.cnpj.replace(/\D/g, "")
    if (d.length !== 14 || /^(\d)\1+$/.test(d)) errors.cnpj = "CNPJ inválido"
  }
  return errors
}

function CreateCompanyDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const [form, setForm] = useState<CompanyForm>(EMPTY_FORM)
  const [errors, setErrors] = useState<FormErrors>({})
  const [submitted, setSubmitted] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)

  function update<K extends keyof CompanyForm>(key: K, value: CompanyForm[K]) {
    const next = { ...form, [key]: value }
    setForm(next)
    if (submitted) setErrors(validateForm(next))
  }

  function handleOpenChange(o: boolean) {
    if (isSubmitting) return
    if (!o) {
      setForm(EMPTY_FORM)
      setErrors({})
      setSubmitted(false)
      setSubmitError(null)
    }
    onOpenChange(o)
  }

  async function submit() {
    setSubmitted(true)
    const next = validateForm(form)
    setErrors(next)
    if (Object.keys(next).length > 0) return

    setIsSubmitting(true)
    setSubmitError(null)
    const result = await createCompanyAction({
      name: form.companyName.trim(),
      document: form.cnpj || undefined,
      segmento: form.segment,
    })
    if (result?.error) {
      setSubmitError(result.error)
      setIsSubmitting(false)
      return
    }
    toast.success("Empresa criada com sucesso")
    enterDashboard()
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-w-lg bg-white">
        <DialogHeader className="p-6 pb-2">
          <DialogTitle className="flex items-center gap-2 font-display text-xl font-bold tracking-tight text-synk-navy">
            <Building2 className="size-5 text-synk-indigo" strokeWidth={1.5} />
            Nova empresa
          </DialogTitle>
          <DialogDescription className="text-sm text-[#64748B]">
            Cadastre outra empresa na sua conta. Você entra nela assim que ela for criada.
          </DialogDescription>
        </DialogHeader>

        <form
          onSubmit={(e) => { e.preventDefault(); submit() }}
          className="space-y-5 overflow-y-auto px-6 pb-6 pt-2"
          noValidate
        >
          <div className="space-y-1.5">
            <Label htmlFor="new-company-name" className="text-[13px] font-medium text-synk-navy">Nome da empresa</Label>
            <Input
              id="new-company-name" placeholder="Razão social ou nome fantasia" autoFocus
              value={form.companyName} onChange={(e) => update("companyName", e.target.value)}
              aria-invalid={!!errors.companyName}
              className={`h-11 ${errors.companyName ? "border-synk-danger focus-visible:ring-synk-danger/40" : ""}`}
            />
            <FieldError message={errors.companyName} />
          </div>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label className="text-[13px] font-medium text-synk-navy">Segmento</Label>
              <Select value={form.segment} onValueChange={(v) => update("segment", v)}>
                <SelectTrigger className={`h-11 ${errors.segment ? "border-synk-danger focus:ring-synk-danger/40" : ""}`}>
                  <SelectValue placeholder="Selecione" />
                </SelectTrigger>
                <SelectContent>
                  {SEGMENTO_OPTIONS.map((o) => (
                    <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FieldError message={errors.segment} />
            </div>

            <div className="space-y-1.5">
              <Label className="text-[13px] font-medium text-synk-navy">Tamanho</Label>
              <Select value={form.size} onValueChange={(v) => update("size", v)}>
                <SelectTrigger className={`h-11 ${errors.size ? "border-synk-danger focus:ring-synk-danger/40" : ""}`}>
                  <SelectValue placeholder="Funcionários" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="1-5">1 a 5</SelectItem>
                  <SelectItem value="6-20">6 a 20</SelectItem>
                  <SelectItem value="21-50">21 a 50</SelectItem>
                  <SelectItem value="50+">50+</SelectItem>
                </SelectContent>
              </Select>
              <FieldError message={errors.size} />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="new-company-cnpj" className="flex items-center justify-between text-[13px] font-medium text-synk-navy">
              CNPJ
              <span className="text-xs font-normal text-[#94A3B8]">Opcional</span>
            </Label>
            <Input
              id="new-company-cnpj" inputMode="numeric" placeholder="00.000.000/0000-00"
              value={form.cnpj} onChange={(e) => update("cnpj", maskCNPJ(e.target.value))}
              aria-invalid={!!errors.cnpj}
              className={`h-11 font-mono ${errors.cnpj ? "border-synk-danger focus-visible:ring-synk-danger/40" : ""}`}
            />
            <FieldError message={errors.cnpj} />
          </div>

          {submitError && (
            <div role="alert" className="flex items-start gap-2.5 rounded-md border border-synk-danger/20 bg-synk-danger-bg/50 px-3.5 py-3">
              <AlertCircle className="mt-0.5 size-4 shrink-0 text-synk-danger" strokeWidth={1.5} />
              <p className="text-sm text-synk-danger">{submitError}</p>
            </div>
          )}

          <div className="flex flex-col-reverse gap-2 pt-1 sm:flex-row sm:justify-end">
            <Button
              type="button" variant="ghost" disabled={isSubmitting} onClick={() => handleOpenChange(false)}
              className="h-10 text-sm font-medium text-[#64748B] hover:bg-[#F1F5F9] hover:text-synk-navy"
            >
              Cancelar
            </Button>
            <Button
              type="submit" disabled={isSubmitting}
              className="h-10 bg-synk-indigo text-sm font-semibold hover:bg-synk-indigo-hover"
            >
              {isSubmitting
                ? <><Loader2 className="size-4 animate-spin" strokeWidth={1.5} />Criando empresa...</>
                : <><Check className="size-4" strokeWidth={2} />Criar empresa</>}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function FieldError({ message }: { message?: string }) {
  if (!message) return null
  return (
    <p className="flex items-center gap-1.5 text-xs text-synk-danger">
      <AlertCircle className="size-3.5" strokeWidth={1.5} />{message}
    </p>
  )
}
