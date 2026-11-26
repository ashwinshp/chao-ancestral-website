import { redirect } from 'next/navigation'
import Link from 'next/link'
import { getCurrentAdmin, hasAnyUserAccount } from '@/lib/admin-access'
import { db } from '@/lib/db'
import { user } from '@/lib/db/schema'
import { desc } from 'drizzle-orm'
import { UsersManager } from '@/components/users-manager'

export const dynamic = 'force-dynamic'

export default async function AdminUsersPage() {
  const admin = await getCurrentAdmin()
  if (!admin) redirect(await hasAnyUserAccount() ? '/admin/login' : '/admin/setup')

  const users = await db.select({
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    banned: user.banned,
    createdAt: user.createdAt,
  }).from(user).orderBy(desc(user.createdAt))

  return (
    <main className="admin-shell">
      <section className="admin-panel admin-users-panel" aria-labelledby="users-title">
        <header className="admin-heading">
          <div>
            <p className="admin-eyebrow">Terreiro Chão Ancestral</p>
            <h1 className="admin-title" id="users-title">Gerenciar usuários</h1>
            <p className="admin-description">Cadastre e administre os acessos à área administrativa.</p>
          </div>
          <Link className="admin-back-link" href="/admin">Voltar ao painel</Link>
        </header>
        <UsersManager users={users.map((item) => ({
          id: item.id,
          name: item.name,
          email: item.email,
          role: item.role,
          banned: item.banned,
          createdAt: item.createdAt.toISOString(),
          isPrimaryAdmin: item.email.trim().toLowerCase() === (process.env.SITE_ADMIN_EMAIL ?? '').trim().toLowerCase(),
        }))} />
      </section>
    </main>
  )
}
