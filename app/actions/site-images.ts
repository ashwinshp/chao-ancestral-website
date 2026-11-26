'use server'

import { revalidatePath } from 'next/cache'
import { getCurrentAdmin } from '@/lib/admin-access'
import { db } from '@/lib/db'
import { siteSettings } from '@/lib/db/schema'
import { defaultAgendaConfig } from '@/lib/agenda-config'

type SaveSiteImagesResult = {
  success: boolean
  message: string
}

function parseBlobImageUrl(value: FormDataEntryValue | null) {
  if (typeof value !== 'string' || value.length > 2_048) return { valid: false, url: null }
  const rawValue = value.trim()
  if (!rawValue) return { valid: true, url: null }

  try {
    const url = new URL(rawValue)
    const isBlobImage =
      url.protocol === 'https:' &&
      url.hostname.endsWith('.public.blob.vercel-storage.com') &&
      url.pathname.startsWith('/site-images/')

    return isBlobImage ? { valid: true, url: url.toString() } : { valid: false, url: null }
  } catch {
    return { valid: false, url: null }
  }
}

export async function saveSiteImages(formData: FormData): Promise<SaveSiteImagesResult> {
  const admin = await getCurrentAdmin()

  if (!admin) {
    return { success: false, message: 'Sua sessão expirou. Entre novamente para salvar.' }
  }

  const hero = parseBlobImageUrl(formData.get('heroImageUrl'))
  const about = parseBlobImageUrl(formData.get('aboutImageUrl'))
  const collective = parseBlobImageUrl(formData.get('collectiveImageUrl'))
  const playlist = parseBlobImageUrl(formData.get('playlistImageUrl'))
  const points = parseBlobImageUrl(formData.get('pointsImageUrl'))

  if (!hero.valid || !about.valid || !collective.valid || !playlist.valid || !points.valid) {
    return { success: false, message: 'Uma das imagens não é válida. Envie a imagem novamente.' }
  }

  await db
    .insert(siteSettings)
    .values({
      id: 'main',
      agendaConfig: defaultAgendaConfig,
      heroImageUrl: hero.url,
      aboutImageUrl: about.url,
      collectiveImageUrl: collective.url,
      playlistImageUrl: playlist.url,
      pointsImageUrl: points.url,
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: siteSettings.id,
      set: {
        heroImageUrl: hero.url,
        aboutImageUrl: about.url,
        collectiveImageUrl: collective.url,
        playlistImageUrl: playlist.url,
        pointsImageUrl: points.url,
        updatedAt: new Date(),
      },
    })

  revalidatePath('/')
  revalidatePath('/admin')

  return { success: true, message: 'Imagens do site atualizadas.' }
}
