import { getFiscalSettingsAction, listFiscalAccountsAction, listTaxClassesAction } from '@/app/actions/fiscal'
import { FiscalView } from '@/components/fiscal/fiscal-view'

export default async function FiscalPage() {
  const [data, taxClasses, settings] = await Promise.all([
    listFiscalAccountsAction(),
    listTaxClassesAction(),
    getFiscalSettingsAction(),
  ])
  return (
    <FiscalView
      companies={data.companies} initialAccounts={data.accounts}
      initialTaxClasses={taxClasses} initialSettings={settings}
    />
  )
}
