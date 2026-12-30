import { notFound } from 'next/navigation'
import { getFiscalAccountAction, listFiscalAccountsAction, listTaxClassesAction } from '@/app/actions/fiscal'
import { AccountForm } from '@/components/fiscal/account-form'

export default async function FiscalAccountPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const isNew = id === 'nova'
  const [account, data, taxClasses] = await Promise.all([
    isNew ? Promise.resolve(null) : getFiscalAccountAction(id),
    listFiscalAccountsAction(),
    listTaxClassesAction(),
  ])
  if (!isNew && !account) notFound()
  return <AccountForm key={account?.id ?? 'nova'} account={account} companies={data.companies} taxClasses={taxClasses} />
}
