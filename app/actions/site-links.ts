'use server'

import { revalidatePath } from 'next/cache'
import { getCurrentAdmin } from '@/lib/admin-access'
import { db } from '@/lib/db'
import { siteSettings } from '@/lib/db/schema'
import { defaultAgendaConfig } from '@/lib/agenda-config'

type SaveSiteLinksResult = {
  success: boolean
  message: string
}

function parseHttpsUrl(value: FormDataEntryValue | null) {
  const rawValue = typeof value === 'string' ? value.trim() : ''
  if (!rawValue) return { value: '', valid: true }
  if (rawValue.length > 2048) return { value: '', valid: false }

  try {
    const url = new URL(rawValue)
    if (url.protocol !== 'https:' || !url.hostname || url.username || url.password) {
      return { value: '', valid: false }
    }

    return { value: url.toString(), valid: true }
  } catch {
    return { value: '', valid: false }
  }
}

export async function saveSiteLinks(formData: FormData): Promise<SaveSiteLinksResult> {
  const admin = await getCurrentAdmin()

  if (!admin) {
    return { success: false, message: 'Sua sessão expirou. Entre novamente para salvar.' }
  }

  const drive = parseHttpsUrl(formData.get('driveUrl'))
  const drivePhotos = parseHttpsUrl(formData.get('drivePhotosUrl'))
  const points = parseHttpsUrl(formData.get('pointsPdfUrl'))

  if (!drive.valid || !drivePhotos.valid || !points.valid) {
    return { success: false, message: 'Informe links HTTPS válidos ou deixe o campo vazio.' }
  }

  await db
    .insert(siteSettings)
    .values({
      id: 'main',
      agendaConfig: defaultAgendaConfig,
      driveUrl: drive.value,
      drivePhotosUrl: drivePhotos.value,
      pointsPdfUrl: points.value,
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: siteSettings.id,
      set: {
        driveUrl: drive.value,
        drivePhotosUrl: drivePhotos.value,
        pointsPdfUrl: points.value,
        updatedAt: new Date(),
      },
    })

  revalidatePath('/')
  revalidatePath('/admin')

  return { success: true, message: 'Links atualizados.' }
}
