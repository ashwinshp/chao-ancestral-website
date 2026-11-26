'use server'

import { auth } from '@/lib/auth'
import { getCurrentAdmin, isSiteAdminEmail } from '@/lib/admin-access'
import { user } from '@/lib/db/schema'
import { db } from '@/lib/db'
import { eq } from 'drizzle-orm'
import { headers } from 'next/headers'
import { revalidatePath } from 'next/cache'

async function requireAdmin() {
  const admin = await getCurrentAdmin()
  if (!admin) throw new Error('Acesso não autorizado.')
  return { admin, requestHeaders: await headers() }
}

function validateNameAndEmail(name: string, email: string) {
  const normalizedEmail = email.trim().toLowerCase()
  if (name.trim().length < 2 || name.trim().length > 100) throw new Error('Informe um nome válido.')
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail) || normalizedEmail.length > 254) {
    throw new Error('Informe um e-mail válido.')
  }
  return normalizedEmail
}

export async function createManagedUser(formData: FormData) {
  const { requestHeaders } = await requireAdmin()
  const name = String(formData.get('name') ?? '').trim()
  const email = validateNameAndEmail(name, String(formData.get('email') ?? ''))
  const password = String(formData.get('password') ?? '')
  const role = String(formData.get('role') ?? 'user')
  if (password.length < 12 || password.length > 128) throw new Error('A senha inicial deve ter entre 12 e 128 caracteres.')
  if (role !== 'user' && role !== 'admin') throw new Error('Nível de acesso inválido.')

  await auth.api.createUser({ body: { name, email, password, role }, headers: requestHeaders })
  revalidatePath('/admin/users')
}

export async function updateManagedUser(formData: FormData) {
  const { admin, requestHeaders } = await requireAdmin()
  const userId = String(formData.get('userId') ?? '').trim()
  const name = String(formData.get('name') ?? '').trim()
  const email = validateNameAndEmail(name, String(formData.get('email') ?? ''))
  const role = String(formData.get('role') ?? 'user')
  const password = String(formData.get('password') ?? '')
  if (!userId || (role !== 'user' && role !== 'admin')) throw new Error('Dados inválidos.')
  if (password && (password.length < 12 || password.length > 128)) {
    throw new Error('A nova senha deve ter entre 12 e 128 caracteres.')
  }
  const [target] = await db.select({ id: user.id, email: user.email }).from(user).where(eq(user.id, userId)).limit(1)
  if (!target) throw new Error('Usuário não encontrado.')
  if (isSiteAdminEmail(target.email) && (role !== 'admin' || email !== target.email.toLowerCase())) {
    throw new Error('A conta administrativa principal não pode ser rebaixada nem renomeada para outro e-mail.')
  }
  await auth.api.adminUpdateUser({ body: { userId, data: { name, email } }, headers: requestHeaders })
  await auth.api.setRole({ body: { userId, role }, headers: requestHeaders })
  if (password) await auth.api.setUserPassword({ body: { userId, newPassword: password }, headers: requestHeaders })
  revalidatePath('/admin/users')
}

export async function setManagedUserActive(userId: string, active: boolean) {
  const { requestHeaders } = await requireAdmin()
  const [target] = await db.select({ id: user.id, email: user.email }).from(user).where(eq(user.id, userId)).limit(1)
  if (!target) throw new Error('Usuário não encontrado.')
  if (isSiteAdminEmail(target.email)) throw new Error('A conta administrativa principal não pode ser desativada.')
  if (active) await auth.api.unbanUser({ body: { userId }, headers: requestHeaders })
  else await auth.api.banUser({ body: { userId, banReason: 'Conta desativada pelo administrador' }, headers: requestHeaders })
  revalidatePath('/admin/users')
}

export async function deleteManagedUser(userId: string) {
  const { requestHeaders } = await requireAdmin()
  const [target] = await db.select({ id: user.id, email: user.email }).from(user).where(eq(user.id, userId)).limit(1)
  if (!target) throw new Error('Usuário não encontrado.')
  if (isSiteAdminEmail(target.email)) throw new Error('A conta administrativa principal não pode ser excluída.')
  await auth.api.removeUser({ body: { userId }, headers: requestHeaders })
  revalidatePath('/admin/users')
}
