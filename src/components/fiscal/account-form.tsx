'use client'

import { useRef, useState, type ReactNode } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { AlertTriangle, ArrowLeft, FileKey, ImagePlus, Loader2, Pencil, Search, Trash2, Upload } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'
import {
  createFiscalAccountAction, removeCertificateAction, updateFiscalAccountAction, uploadCertificateAction,
  type FiscalAccount, type FiscalAccountPayload, type TaxClass,
} from '@/app/actions/fiscal'
import type { GroupCompany } from '@/app/actions/integrations'
import { StoresDialog } from './stores-dialog'
import { CRT_OPTIONS, Field, Toggle, certRemaining, formatCnpj, productValueLabel, selectClass } from './shared'

const UFS = 'AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO'.split(' ')
const LOGO_MAX = 200 * 1024
const inputClass = 'h-9 bg-white text-[13px]'

type Form = {
  razaoSocial: string
  nomeFantasia: string
  cnpj: string
  tipo: 'matriz' | 'filial'
  crt: FiscalAccount['crt'] | ''
  ie: string
  im: string
  email: string
  telefone: string
  logo: string | null
  ibsCbs: boolean
  cep: string
  logradouro: string
  numero: string
  complemento: string
  bairro: string
  cidade: string
  uf: string
  codigoMunicipio: string
  ambiente: 'homologacao' | 'producao'
  nfeSerie: number
  nfeProximoNumero: number
  nfceSerie: number
  nfceProximoNumero: number
  nfceCscId: string
  nfceCsc: string
  companyId: string
  defaultTaxClassId: string
}

function formOf(a: FiscalAccount | null, companies: GroupCompany[]): Form {
  return {
    razaoSocial: a?.razaoSocial ?? '',
    nomeFantasia: a?.nomeFantasia ?? '',
    cnpj: a ? formatCnpj(a.cnpj) : '',
    tipo: a?.tipo ?? 'matriz',
    crt: a?.crt ?? '',
    ie: a?.ie ?? '',
    im: a?.im ?? '',
    email: a?.email ?? '',
    telefone: a?.telefone ?? '',
    logo: a?.logo ?? null,
    ibsCbs: a?.ibsCbs ?? false,
    cep: a?.cep ?? '',
    logradouro: a?.logradouro ?? '',
    numero: a?.numero ?? '',
    complemento: a?.complemento ?? '',
    bairro: a?.bairro ?? '',
    cidade: a?.cidade ?? '',
    uf: a?.uf ?? '',
    codigoMunicipio: a?.codigoMunicipio ?? '',
    ambiente: a?.ambiente ?? 'homologacao',
    nfeSerie: a?.nfeSerie ?? 1,
    nfeProximoNumero: a?.nfeProximoNumero ?? 1,
    nfceSerie: a?.nfceSerie ?? 1,
    nfceProximoNumero: a?.nfceProximoNumero ?? 1,
    nfceCscId: a?.nfceCscId ?? '',
    nfceCsc: '',
    companyId: a?.companyId ?? (a ? '' : companies[0]?.id ?? ''),
    defaultTaxClassId: a?.defaultTaxClassId ?? '',
  }
}

const SECTIONS = [
  { id: 'empresa', label: 'Informação da Empresa' },
  { id: 'serie', label: 'Número da Série' },
  { id: 'certificado', label: 'Certificado A1' },
  { id: 'lojas', label: 'Loja Associada' },
  { id: 'impostos', label: 'Classe de Impostos' },
] as const

export function AccountForm({ account, companies, taxClasses }: {
  account: FiscalAccount | null
  companies: GroupCompany[]
  taxClasses: TaxClass[]
}) {
  const router = useRouter()
  const [current, setCurrent] = useState(account)
  const [f, setF] = useState<Form>(() => formOf(account, companies))
  const [errors, setErrors] = useState<Partial<Record<keyof Form, string>>>({})
  const [pending, setPending] = useState(false)
  const [loadingCep, setLoadingCep] = useState(false)
  const [storesOpen, setStoresOpen] = useState(false)
  const logoInput = useRef<HTMLInputElement>(null)
  const isNew = !current

  const set = <K extends keyof Form>(k: K, v: Form[K]) => {
    setF((x) => ({ ...x, [k]: v }))
    setErrors((e) => (e[k] ? { ...e, [k]: undefined } : e))
  }

  async function lookupCep() {
    const digits = f.cep.replace(/\D/g, '')
    if (digits.length !== 8) return
    setLoadingCep(true)
    try {
      const res = await fetch(`https://viacep.com.br/ws/${digits}/json/`)
      const data = await res.json()
      if (data.erro) { setErrors((e) => ({ ...e, cep: 'CEP não encontrado.' })); return }
      setF((x) => ({
        ...x,
        logradouro: data.logradouro || x.logradouro,
        bairro: data.bairro || x.bairro,
        cidade: data.localidade || x.cidade,
        uf: data.uf || x.uf,
        codigoMunicipio: data.ibge || x.codigoMunicipio,
      }))
    } catch {
      setErrors((e) => ({ ...e, cep: 'Erro ao buscar CEP. Verifique sua conexão.' }))
    } finally {
      setLoadingCep(false)
    }
  }

  function pickLogo(file: File | undefined) {
    if (!file) return
    if (!/^image\/(png|jpe?g)$/.test(file.type)) { toast.error('Logo: só JPG ou PNG.'); return }
    if (file.size > LOGO_MAX) { toast.error('Logo: até 200 KB.'); return }
    const reader = new FileReader()
    reader.onload = () => set('logo', reader.result as string)
    reader.readAsDataURL(file)
  }

  function validate() {
    const e: Partial<Record<keyof Form, string>> = {}
    if (!f.razaoSocial.trim()) e.razaoSocial = 'Informe o nome da empresa'
    if (isNew && f.cnpj.replace(/\D/g, '').length !== 14) e.cnpj = 'CNPJ tem 14 dígitos'
    if (!f.crt) e.crt = 'Escolha o tipo de tributação'
    if (!/^(ISENTO|\d{2,14})$/i.test(f.ie.trim())) e.ie = 'Só números, ou ISENTO'
    if (!/^\S+@\S+\.\S+$/.test(f.email.trim())) e.email = 'E-mail inválido'
    if (f.codigoMunicipio && !/^\d{7}$/.test(f.codigoMunicipio)) e.codigoMunicipio = '7 dígitos (IBGE)'
    setErrors(e)
    return Object.keys(e).length === 0
  }

  async function save() {
    if (!validate()) {
      document.getElementById('empresa')?.scrollIntoView({ behavior: 'smooth' })
      return
    }
    const payload: FiscalAccountPayload = {
      razaoSocial: f.razaoSocial.trim(),
      nomeFantasia: f.nomeFantasia.trim() || null,
      tipo: f.tipo,
      crt: f.crt as FiscalAccount['crt'],
      ie: f.ie.trim().toUpperCase(),
      im: f.im.trim() || null,
      email: f.email.trim(),
      telefone: f.telefone.trim() || null,
      logo: f.logo,
      ibsCbs: f.ibsCbs,
      cep: f.cep.trim(),
      logradouro: f.logradouro.trim(),
      numero: f.numero.trim(),
      complemento: f.complemento.trim() || null,
      bairro: f.bairro.trim(),
      cidade: f.cidade.trim(),
      uf: f.uf,
      codigoMunicipio: f.codigoMunicipio || null,
      ambiente: f.ambiente,
      nfeSerie: f.nfeSerie,
      nfeProximoNumero: f.nfeProximoNumero,
      nfceSerie: f.nfceSerie,
      nfceProximoNumero: f.nfceProximoNumero,
      nfceCscId: f.nfceCscId.trim() || null,
      companyId: f.companyId || null,
      defaultTaxClassId: f.defaultTaxClassId || null,
      ...(f.nfceCsc.trim() ? { nfceCsc: f.nfceCsc.trim() } : {}),
    }
    setPending(true)
    const res = current
      ? await updateFiscalAccountAction(current.id, payload)
      : await createFiscalAccountAction({ ...payload, cnpj: f.cnpj.replace(/\D/g, '') })
    setPending(false)
    if ('error' in res) { toast.error(res.error); return }
    if (!current) {
      toast.success('Empresa cadastrada. Agora envie o certificado A1 e associe as lojas.')
      router.replace(`/dashboard/conta/fiscal/${res.id}#certificado`)
      return
    }
    setCurrent(res)
    setF((x) => ({ ...x, nfceCsc: '' }))
    toast.success('Salvo')
  }

  return (
    <div className="flex w-full flex-col gap-4">
      <div className="flex items-center gap-3">
        <Link href="/dashboard/conta/fiscal" aria-label="Voltar" className="rounded p-1 text-[#64748B] hover:bg-[#F1F5F9]">
          <ArrowLeft className="size-5" />
        </Link>
        <div>
          <h1 className="font-display text-2xl font-bold text-synk-navy">{current ? current.razaoSocial : 'Nova conta da nota fiscal'}</h1>
          <p className="text-[13px] text-[#64748B]">{current ? `CNPJ ${formatCnpj(current.cnpj)}` : 'CNPJ que emite as notas das lojas associadas'}</p>
        </div>
      </div>

      {current && current.issues.length > 0 && (
        <div className="rounded-md border border-[#FECACA] bg-[#FEF2F2] px-4 py-3">
          {current.issues.map((i) => (
            <p key={i} className="flex items-start gap-1.5 text-[13px] text-synk-danger"><AlertTriangle className="mt-0.5 size-3.5 shrink-0" />{i}</p>
          ))}
        </div>
      )}

      <div className="flex items-start gap-5">
        <nav className="sticky top-20 hidden w-52 shrink-0 flex-col rounded-lg border border-[#E2E8F0] bg-white py-2 lg:flex" aria-label="Seções">
          {SECTIONS.map((s) => {
            const locked = isNew && (s.id === 'certificado' || s.id === 'lojas')
            return (
              <a
                key={s.id} href={`#${s.id}`}
                className={cn('px-4 py-2 text-[13px] hover:bg-[#F8FAFC] hover:text-synk-indigo', locked ? 'text-[#CBD5E1]' : 'text-[#475569]')}
              >
                {s.label}
              </a>
            )
          })}
        </nav>

        <div className="flex min-w-0 flex-1 flex-col gap-4">
          <Section id="empresa" title="Informação da Empresa">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <Field label="Nome de empresa (razão social)" required error={errors.razaoSocial}>
                <Input value={f.razaoSocial} maxLength={150} onChange={(e) => set('razaoSocial', e.target.value)} className={inputClass} />
              </Field>
              <Field label="Nome fantasia">
                <Input value={f.nomeFantasia} maxLength={150} onChange={(e) => set('nomeFantasia', e.target.value)} className={inputClass} />
              </Field>
              <Field label="CNPJ" required error={errors.cnpj} hint={isNew ? undefined : 'O CNPJ não muda depois de cadastrado'}>
                <Input
                  value={f.cnpj} disabled={!isNew} inputMode="numeric" placeholder="00.000.000/0000-00"
                  onChange={(e) => set('cnpj', formatCnpj(e.target.value))} className={inputClass}
                />
              </Field>
              <Field label="Tipo de empresa" required>
                <select value={f.tipo} onChange={(e) => set('tipo', e.target.value as Form['tipo'])} className={selectClass}>
                  <option value="matriz">Matriz</option>
                  <option value="filial">Filial</option>
                </select>
              </Field>
              <Field label="Tipo de tributação (CRT)" required error={errors.crt}>
                <select value={f.crt} onChange={(e) => set('crt', e.target.value as Form['crt'])} className={selectClass}>
                  <option value="" disabled>Selecione</option>
                  {CRT_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                </select>
              </Field>
              <Field label="Inscrição estadual (IE)" required error={errors.ie} hint="Só números, ou ISENTO">
                <Input value={f.ie} maxLength={14} onChange={(e) => set('ie', e.target.value.replace(/[^0-9a-zA-Z]/g, ''))} className={inputClass} />
              </Field>
              <Field label="Inscrição municipal (IM)">
                <Input value={f.im} maxLength={20} onChange={(e) => set('im', e.target.value)} className={inputClass} />
              </Field>
              <Field label="E-mail" required error={errors.email}>
                <Input type="email" value={f.email} maxLength={150} onChange={(e) => set('email', e.target.value)} className={inputClass} />
              </Field>
              <Field label="Telefone">
                <Input value={f.telefone} maxLength={20} onChange={(e) => set('telefone', e.target.value)} className={inputClass} />
              </Field>
              {companies.length > 1 && (
                <Field label="Empresa no Synk" hint="Empresa do grupo a que este CNPJ pertence">
                  <select value={f.companyId} onChange={(e) => set('companyId', e.target.value)} className={selectClass}>
                    <option value="">Nenhuma</option>
                    {companies.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                  </select>
                </Field>
              )}
            </div>

            <div className="mt-4 flex items-center gap-4">
              <div className="flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-md border border-dashed border-[#CBD5E1] bg-[#F8FAFC]">
                {/* eslint-disable-next-line @next/next/no-img-element -- data URL local */}
                {f.logo ? <img src={f.logo} alt="Logo" className="size-full object-contain" /> : <ImagePlus className="size-6 text-[#94A3B8]" />}
              </div>
              <div className="flex flex-col gap-1.5">
                <span className="text-[13px] font-medium text-synk-navy">Logo</span>
                <span className="text-[12px] text-[#94A3B8]">JPG ou PNG, até 200 KB. Recomendado 200×200. Sai no DANFE.</span>
                <div className="flex gap-2">
                  <Button type="button" variant="outline" size="sm" onClick={() => logoInput.current?.click()}>
                    <Upload className="size-3.5" />{f.logo ? 'Trocar' : 'Enviar'}
                  </Button>
                  {f.logo && <Button type="button" variant="ghost" size="sm" onClick={() => set('logo', null)}>Remover</Button>}
                </div>
                <input
                  ref={logoInput} type="file" accept="image/png,image/jpeg" hidden
                  onChange={(e) => { pickLogo(e.target.files?.[0]); e.target.value = '' }}
                />
              </div>
            </div>

            <div className="mt-4">
              <Toggle
                label="Configurar regime tributário IBS/CBS"
                description="Reforma tributária: destaca IBS e CBS nas notas quando a empresa já estiver no novo regime."
                checked={f.ibsCbs} onChange={(v) => set('ibsCbs', v)}
              />
            </div>

            <h3 className="mb-3 mt-6 text-[14px] font-semibold text-synk-navy">Endereço da empresa</h3>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-6">
              <Field label="CEP" error={errors.cep} className="md:col-span-2">
                <div className="relative">
                  <Input
                    value={f.cep} maxLength={9} inputMode="numeric"
                    onChange={(e) => set('cep', e.target.value.replace(/\D/g, '').replace(/^(\d{5})(\d)/, '$1-$2'))}
                    onBlur={lookupCep} className={inputClass}
                  />
                  <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#94A3B8]">
                    {loadingCep ? <Loader2 className="size-4 animate-spin" /> : <Search className="size-4" />}
                  </span>
                </div>
              </Field>
              <Field label="Logradouro" className="md:col-span-4">
                <Input value={f.logradouro} maxLength={150} onChange={(e) => set('logradouro', e.target.value)} className={inputClass} />
              </Field>
              <Field label="Número" className="md:col-span-2">
                <Input value={f.numero} maxLength={20} onChange={(e) => set('numero', e.target.value)} className={inputClass} />
              </Field>
              <Field label="Complemento" className="md:col-span-4">
                <Input value={f.complemento} maxLength={100} onChange={(e) => set('complemento', e.target.value)} className={inputClass} />
              </Field>
              <Field label="Bairro" className="md:col-span-2">
                <Input value={f.bairro} maxLength={100} onChange={(e) => set('bairro', e.target.value)} className={inputClass} />
              </Field>
              <Field label="Cidade" className="md:col-span-2">
                <Input value={f.cidade} maxLength={100} onChange={(e) => set('cidade', e.target.value)} className={inputClass} />
              </Field>
              <Field label="UF">
                <select value={f.uf} onChange={(e) => set('uf', e.target.value)} className={selectClass}>
                  <option value="">—</option>
                  {UFS.map((u) => <option key={u} value={u}>{u}</option>)}
                </select>
              </Field>
              <Field label="Cód. IBGE" error={errors.codigoMunicipio}>
                <Input value={f.codigoMunicipio} maxLength={7} inputMode="numeric" onChange={(e) => set('codigoMunicipio', e.target.value.replace(/\D/g, ''))} className={inputClass} />
              </Field>
            </div>
          </Section>

          <Section id="serie" title="Número da Série">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <Field label="Ambiente" hint="Use homologação para testar: as notas não têm valor fiscal." className="md:col-span-2">
                <select value={f.ambiente} onChange={(e) => set('ambiente', e.target.value as Form['ambiente'])} className={cn(selectClass, 'md:w-1/2')}>
                  <option value="homologacao">Homologação (testes)</option>
                  <option value="producao">Produção</option>
                </select>
              </Field>
              <Field label="Série da NF-e">
                <NumberInput value={f.nfeSerie} min={0} max={999} onChange={(v) => set('nfeSerie', v)} />
              </Field>
              <Field label="Próximo número da NF-e" hint="Continue a numeração do sistema anterior">
                <NumberInput value={f.nfeProximoNumero} min={1} max={999_999_999} onChange={(v) => set('nfeProximoNumero', v)} />
              </Field>
              <Field label="Série da NFC-e">
                <NumberInput value={f.nfceSerie} min={0} max={999} onChange={(v) => set('nfceSerie', v)} />
              </Field>
              <Field label="Próximo número da NFC-e">
                <NumberInput value={f.nfceProximoNumero} min={1} max={999_999_999} onChange={(v) => set('nfceProximoNumero', v)} />
              </Field>
              <Field label="ID do CSC (NFC-e)" hint="Gerado no portal da SEFAZ do seu estado">
                <Input value={f.nfceCscId} maxLength={10} onChange={(e) => set('nfceCscId', e.target.value)} className={inputClass} />
              </Field>
              <Field label="CSC (token da NFC-e)" hint={current?.hasNfceCsc ? 'Já cadastrado. Preencha só para trocar.' : 'Guardado criptografado'}>
                <Input
                  type="password" autoComplete="off" value={f.nfceCsc} maxLength={100}
                  placeholder={current?.hasNfceCsc ? '••••••••' : ''} onChange={(e) => set('nfceCsc', e.target.value)} className={inputClass}
                />
              </Field>
            </div>
          </Section>

          <Section id="certificado" title="Certificado A1">
            {current
              ? <CertificateBox account={current} onChange={setCurrent} />
              : <Locked>Salve a empresa para enviar o certificado A1.</Locked>}
          </Section>

          <Section id="lojas" title="Loja Associada">
            {current ? (
              <div className="flex flex-col gap-3">
                <p className="text-[13px] text-[#64748B]">As notas dos pedidos destas lojas saem com este CNPJ.</p>
                {current.stores.length > 0 ? (
                  <div className="overflow-hidden rounded-md border border-[#E2E8F0]">
                    <table className="w-full text-left text-[13px]">
                      <thead className="bg-[#F8FAFC] text-[#475569]">
                        <tr><th className="px-3 py-2 font-medium">Plataforma/Site</th><th className="px-3 py-2 font-medium">Loja</th><th className="px-3 py-2 font-medium">Valor do produto</th></tr>
                      </thead>
                      <tbody className="divide-y divide-[#F1F5F9]">
                        {current.stores.map((s) => (
                          <tr key={s.key}>
                            <td className="px-3 py-2 text-[#475569]">{s.platform}</td>
                            <td className="px-3 py-2"><span className="text-synk-navy">{s.name}</span>{companies.length > 1 && <span className="text-[12px] text-[#94A3B8]"> · {s.companyName}</span>}</td>
                            <td className="px-3 py-2 text-[#475569]">{productValueLabel(s.productValue)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className="flex items-center gap-1.5 text-[13px] text-synk-danger">
                    <AlertTriangle className="size-3.5" />A conta da NF-e não está associada a nenhuma loja. Associe a loja primeiro.
                  </p>
                )}
                <div>
                  <Button type="button" variant="outline" onClick={() => setStoresOpen(true)}>
                    <Pencil className="size-3.5" />Associar/Editar loja
                  </Button>
                </div>
                <StoresDialog account={storesOpen ? current : null} onClose={() => setStoresOpen(false)} onSaved={setCurrent} />
              </div>
            ) : <Locked>Salve a empresa para associar as lojas.</Locked>}
          </Section>

          <Section id="impostos" title="Classe de Impostos">
            <Field label="Classe de impostos padrão" hint="Usada nos itens que não têm classe própria.">
              <select value={f.defaultTaxClassId} onChange={(e) => set('defaultTaxClassId', e.target.value)} className={cn(selectClass, 'md:w-1/2')}>
                <option value="">Nenhuma</option>
                {taxClasses.map((t) => <option key={t.id} value={t.id}>{t.codigo} · {t.nome}</option>)}
              </select>
            </Field>
            {taxClasses.length === 0 && (
              <p className="mt-2 text-[12px] text-[#64748B]">
                Nenhuma classe cadastrada. Crie na aba <Link href="/dashboard/conta/fiscal" className="text-synk-indigo hover:underline">Classe de Impostos</Link>.
              </p>
            )}
          </Section>

          <div className="sticky bottom-0 -mx-1 flex justify-end gap-2 border-t border-[#E2E8F0] bg-[#F8FAFC]/95 px-1 py-3 backdrop-blur">
            <Button variant="outline" asChild><Link href="/dashboard/conta/fiscal">Cancelar</Link></Button>
            <Button onClick={save} disabled={pending} className="bg-synk-indigo hover:bg-synk-indigo-hover">
              {pending && <Loader2 className="size-4 animate-spin" />}Salvar
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}

function CertificateBox({ account, onChange }: { account: FiscalAccount; onChange: (a: FiscalAccount) => void }) {
  const [file, setFile] = useState<File | null>(null)
  const [password, setPassword] = useState('')
  const [pending, setPending] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const cert = account.certificate

  async function upload() {
    if (!file) { toast.error('Escolha o arquivo .pfx'); return }
    if (!password) { toast.error('Informe a senha do certificado'); return }
    if (file.size > 70_000) { toast.error('Arquivo grande demais para um certificado A1.'); return }
    setPending(true)
    const b64 = await new Promise<string>((resolve, reject) => {
      const r = new FileReader()
      r.onload = () => resolve(String(r.result).replace(/^data:[^,]*,/, ''))
      r.onerror = () => reject(r.error)
      r.readAsDataURL(file)
    }).catch(() => '')
    const res = b64 ? await uploadCertificateAction(account.id, b64, password) : { error: 'Não foi possível ler o arquivo.' }
    setPending(false)
    if ('error' in res) { toast.error(res.error); return }
    setFile(null); setPassword('')
    onChange(res)
    toast.success('Certificado enviado')
  }

  async function remove() {
    if (!window.confirm('Remover o certificado? A conta não emite notas sem ele.')) return
    setPending(true)
    const res = await removeCertificateAction(account.id)
    setPending(false)
    if ('error' in res) { toast.error(res.error); return }
    onChange(res)
    toast.success('Certificado removido')
  }

  return (
    <div className="flex flex-col gap-4">
      {cert && (() => {
        const r = certRemaining(cert.validTo)
        return (
          <div className={cn('flex items-start justify-between gap-4 rounded-md border px-4 py-3', r.expired ? 'border-[#FECACA] bg-[#FEF2F2]' : 'border-[#E2E8F0] bg-[#F8FAFC]')}>
            <div className="flex items-start gap-3">
              <FileKey className={cn('mt-0.5 size-5', r.expired ? 'text-synk-danger' : 'text-synk-indigo')} />
              <div className="text-[13px]">
                <p className="font-medium text-synk-navy">{cert.subject ?? 'Certificado A1'}</p>
                {cert.cnpj && <p className="text-[#64748B]">CNPJ {formatCnpj(cert.cnpj)}</p>}
                <p className="text-[#64748B]">
                  Válido de {new Date(cert.validFrom).toLocaleDateString('pt-BR')} até {new Date(cert.validTo).toLocaleDateString('pt-BR')} ·{' '}
                  <span className={cn('font-medium', r.expired ? 'text-synk-danger' : r.soon ? 'text-[#B45309]' : 'text-synk-navy')}>
                    {r.expired ? 'vencido' : `vence em ${r.text}`}
                  </span>
                </p>
              </div>
            </div>
            <Button type="button" variant="ghost" size="sm" onClick={remove} disabled={pending} className="text-[#64748B] hover:text-synk-danger">
              <Trash2 className="size-3.5" />Remover
            </Button>
          </div>
        )
      })()}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <Field label={cert ? 'Trocar certificado (.pfx ou .p12)' : 'Arquivo do certificado (.pfx ou .p12)'}>
          <div className="flex items-center gap-2">
            <Button type="button" variant="outline" onClick={() => input.current?.click()}><Upload className="size-3.5" />Escolher</Button>
            <span className="truncate text-[13px] text-[#64748B]">{file?.name ?? 'Nenhum arquivo'}</span>
          </div>
          <input
            ref={input} type="file" accept=".pfx,.p12,application/x-pkcs12" hidden
            onChange={(e) => { setFile(e.target.files?.[0] ?? null); e.target.value = '' }}
          />
        </Field>
        <Field label="Senha do certificado" hint="Guardada criptografada; usada só para assinar as notas.">
          <Input type="password" autoComplete="off" value={password} maxLength={100} onChange={(e) => setPassword(e.target.value)} className={inputClass} />
        </Field>
      </div>
      <div>
        <Button type="button" onClick={upload} disabled={pending || !file} className="bg-synk-indigo hover:bg-synk-indigo-hover">
          {pending && <Loader2 className="size-4 animate-spin" />}Enviar certificado
        </Button>
      </div>
    </div>
  )
}

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section id={id} className="scroll-mt-20 rounded-lg border border-[#E2E8F0] bg-white p-5">
      <h2 className="mb-4 font-display text-[16px] font-bold text-synk-navy">{title}</h2>
      {children}
    </section>
  )
}

function Locked({ children }: { children: ReactNode }) {
  return <p className="rounded-md bg-[#F8FAFC] px-4 py-3 text-[13px] text-[#94A3B8]">{children}</p>
}

function NumberInput({ value, min, max, onChange }: { value: number; min: number; max: number; onChange: (v: number) => void }) {
  return (
    <Input
      type="number" min={min} max={max} step={1} value={value}
      onChange={(e) => onChange(Math.min(max, Math.max(min, Math.trunc(Number(e.target.value)) || min)))}
      className={inputClass}
    />
  )
}
