import { redirect } from 'next/navigation'
import { AdminAuthForm } from '@/components/admin-auth-form'
import { getCurrentAdmin, hasAnyUserAccount } from '@/lib/admin-access'

export const dynamic = 'force-dynamic'

export default async function AdminSetupPage() {
  if (await getCurrentAdmin()) redirect('/admin')
  if (await hasAnyUserAccount()) redirect('/admin/login')

  return <AdminAuthForm mode="setup" />
}
