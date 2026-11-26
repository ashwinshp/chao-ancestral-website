import Link from 'next/link'
import { redirect } from 'next/navigation'
import { AgendaEditor } from '@/components/agenda-editor'
import { SiteImagesEditor } from '@/components/site-images-editor'
import { SiteLinksEditor } from '@/components/site-links-editor'
import { getCurrentAdmin, hasAnyUserAccount } from '@/lib/admin-access'
import { getPublicAgenda } from '@/lib/agenda-settings'
import { getPublicSiteImages } from '@/lib/site-image-settings'
import { getPublicSiteLinks } from '@/lib/site-settings'

export const dynamic = 'force-dynamic'

export default async function AdminPage() {
  const admin = await getCurrentAdmin()

  if (!admin) {
    redirect(await hasAnyUserAccount() ? '/admin/login' : '/admin/setup')
  }

  const [agenda, images, links] = await Promise.all([
    getPublicAgenda(),
    getPublicSiteImages(),
    getPublicSiteLinks(),
  ])

  return (
    <main className="admin-shell">
      <section className="admin-panel" aria-labelledby="admin-title">
        <header className="admin-heading">
          <div>
            <p className="admin-eyebrow">Terreiro Chão Ancestral</p>
            <h1 className="admin-title" id="admin-title">Painel administrativo</h1>
            <p className="admin-description">
              Edite as imagens do site, a agenda pública, as giras e os links dos materiais.
            </p>
          </div>
          <nav className="admin-heading__actions" aria-label="Navegação administrativa">
            <Link className="admin-back-link" href="/admin/users">Gerenciar usuários</Link>
            <Link className="admin-back-link" href="/conta/senha">Alterar minha senha</Link>
            <Link className="admin-back-link" href="/">Voltar ao site</Link>
          </nav>
        </header>

        <section className="admin-subsection" aria-labelledby="agenda-admin-title">
          <div className="admin-subsection__heading">
            <h2 className="admin-subsection__title" id="agenda-admin-title">Agenda pública</h2>
            <p className="admin-subsection__description">
              Altere título, cores, datas, horários e giras; adicione, remova ou reordene os eventos.
            </p>
          </div>
          <AgendaEditor initialAgenda={agenda} />
        </section>

        <section className="admin-subsection" aria-labelledby="site-images-admin-title">
          <div className="admin-subsection__heading">
            <h2 className="admin-subsection__title" id="site-images-admin-title">Imagens do site</h2>
            <p className="admin-subsection__description">
              Troque a imagem inicial, o retrato do sacerdote e a foto coletiva. As alterações só são publicadas após salvar.
            </p>
          </div>
          <SiteImagesEditor initialImages={images} />
        </section>

        <section className="admin-subsection" aria-labelledby="links-admin-title">
          <div className="admin-subsection__heading">
            <h2 className="admin-subsection__title" id="links-admin-title">Links dos materiais</h2>
            <p className="admin-subsection__description">
              Atualize os endereços do Drive e do PDF de Pontos exibidos nos cards públicos.
            </p>
          </div>
          <SiteLinksEditor initialLinks={links} />
        </section>
      </section>
    </main>
  )
}
