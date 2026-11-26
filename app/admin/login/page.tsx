import { redirect } from 'next/navigation'
import { AdminAuthForm } from '@/components/admin-auth-form'
import { getCurrentAccountRole, hasAnyUserAccount } from '@/lib/admin-access'

export const dynamic = 'force-dynamic'

export default async function AdminLoginPage() {
  if (!(await hasAnyUserAccount())) redirect('/admin/setup')

  const role = await getCurrentAccountRole()
  if (role) redirect(role === 'admin' ? '/admin' : '/agenda/editar')

  return <AdminAuthForm mode="sign-in" />
}
