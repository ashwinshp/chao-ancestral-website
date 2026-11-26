import Link from 'next/link'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'
import { AgendaEditor } from '@/components/agenda-editor'
import { SignOutButton } from '@/components/sign-out-button'
import { auth } from '@/lib/auth'
import { getPublicAgenda } from '@/lib/agenda-settings'

export const dynamic = 'force-dynamic'

export default async function EditAgendaPage() {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session?.user) redirect('/login')

  const agenda = await getPublicAgenda()

  return (
    <main className="admin-shell">
      <section className="admin-panel" aria-labelledby="agenda-user-title">
        <header className="admin-heading">
          <div>
            <p className="admin-eyebrow">Terreiro Chão Ancestral</p>
            <h1 className="admin-title" id="agenda-user-title">Editar agenda</h1>
            <p className="admin-description">
              Atualize as datas, os horários, os nomes e as cores das giras. As demais configurações do site não ficam disponíveis nesta área.
            </p>
          </div>
          <nav className="admin-heading__actions" aria-label="Navegação da agenda">
            <Link className="admin-back-link" href="/conta/senha">Alterar minha senha</Link>
            <Link className="admin-back-link" href="/">Voltar ao site</Link>
            <SignOutButton />
          </nav>
        </header>
        <AgendaEditor initialAgenda={agenda} />
      </section>
    </main>
  )
}
