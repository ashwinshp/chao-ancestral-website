'use server'

import { revalidatePath } from 'next/cache'
import { headers } from 'next/headers'
import { auth } from '@/lib/auth'
import { db } from '@/lib/db'
import { siteSettings } from '@/lib/db/schema'
import { isHexColor, type AgendaConfig, type AgendaEvent } from '@/lib/agenda-config'

type SaveAgendaResult = {
  success: boolean
  message: string
}

function isCalendarDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(`${value}T00:00:00.000Z`)
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
}

function relativeLuminance(hexColor: string) {
  const channel = (offset: number) => {
    const value = Number.parseInt(hexColor.slice(offset, offset + 2), 16) / 255
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
  }

  return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5)
}

function hasTextContrast(foreground: string, background: string) {
  const foregroundLuminance = relativeLuminance(foreground)
  const backgroundLuminance = relativeLuminance(background)
  const lighter = Math.max(foregroundLuminance, backgroundLuminance)
  const darker = Math.min(foregroundLuminance, backgroundLuminance)
  return (lighter + 0.05) / (darker + 0.05) >= 4.5
}

export async function saveAgenda(formData: FormData): Promise<SaveAgendaResult> {
  const session = await auth.api.getSession({ headers: await headers() })

  if (!session?.user) {
    return { success: false, message: 'Sua sessão expirou. Entre novamente para salvar.' }
  }

  const titleValue = formData.get('title')
  const dayLabelValue = formData.get('dayLabel')
  const imageUrlValue = formData.get('imageUrl')
  const textColorValue = formData.get('textColor')
  const dateTextColorValue = formData.get('dateTextColor')
  const dateCircleColorValue = formData.get('dateCircleColor')
  const eventNameBackgroundColorValue = formData.get('eventNameBackgroundColor')
  const serializedEvents = formData.get('events')

  if (
    typeof titleValue !== 'string' ||
    typeof dayLabelValue !== 'string' ||
    typeof imageUrlValue !== 'string' ||
    imageUrlValue.length > 2_048 ||
    typeof textColorValue !== 'string' ||
    typeof dateTextColorValue !== 'string' ||
    typeof dateCircleColorValue !== 'string' ||
    typeof eventNameBackgroundColorValue !== 'string' ||
    typeof serializedEvents !== 'string' ||
    serializedEvents.length > 32_000
  ) {
    return { success: false, message: 'Não foi possível validar os dados da agenda.' }
  }

  const title = titleValue.trim()
  const dayLabel = dayLabelValue.trim()
  const imageUrl = imageUrlValue.trim()
  const textColor = textColorValue.trim().toLowerCase()
  const dateTextColor = dateTextColorValue.trim().toLowerCase()
  const dateCircleColor = dateCircleColorValue.trim().toLowerCase()
  const eventNameBackgroundColor = eventNameBackgroundColorValue.trim().toLowerCase()

  if (imageUrl) {
    try {
      const parsedImageUrl = new URL(imageUrl)
      if (parsedImageUrl.protocol !== 'https:') throw new Error('Invalid image URL')
    } catch {
      return { success: false, message: 'A foto da agenda precisa ser uma imagem HTTPS válida.' }
    }
  }

  if (!title || title.length > 80 || dayLabel.length > 80) {
    return { success: false, message: 'O título deve ter até 80 caracteres e a chamada até 80 caracteres.' }
  }

  if (
    !isHexColor(textColor) ||
    !isHexColor(dateTextColor) ||
    !isHexColor(dateCircleColor) ||
    !isHexColor(eventNameBackgroundColor)
  ) {
    return { success: false, message: 'Escolha cores válidas para a agenda.' }
  }

  if (!['#eee5d5', '#d6c7af'].every((background) => hasTextContrast(textColor, background))) {
    return { success: false, message: 'A cor principal precisa manter contraste suficiente sobre os fundos da agenda.' }
  }

  if (!hasTextContrast(dateTextColor, dateCircleColor)) {
    return { success: false, message: 'A cor do texto das datas precisa contrastar com o fundo do círculo.' }
  }

  if (!hasTextContrast(textColor, eventNameBackgroundColor)) {
    return { success: false, message: 'A cor do texto precisa contrastar com o fundo do nome da gira.' }
  }

  let parsedEvents: unknown
  try {
    parsedEvents = JSON.parse(serializedEvents)
  } catch {
    return { success: false, message: 'Não foi possível validar a lista de giras.' }
  }

  if (!Array.isArray(parsedEvents) || parsedEvents.length > 40) {
    return { success: false, message: 'A agenda pode ter até 40 giras.' }
  }

  const events: AgendaEvent[] = []
  const eventIds = new Set<string>()

  for (const value of parsedEvents) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
      return { success: false, message: 'Revise os dados de cada gira antes de salvar.' }
    }

    const event = value as Record<string, unknown>
    const id = typeof event.id === 'string' ? event.id.trim() : ''
    const date = typeof event.date === 'string' ? event.date.trim() : ''
    const time = typeof event.time === 'string' ? event.time.trim() : ''
    const name = typeof event.name === 'string' ? event.name.trim() : ''

    if (
      !/^[a-zA-Z0-9_-]{1,80}$/.test(id) ||
      eventIds.has(id) ||
      !isCalendarDate(date) ||
      !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time) ||
      !name ||
      name.length > 120
    ) {
      return { success: false, message: 'Cada gira precisa de data, horário e nome válidos.' }
    }

    eventIds.add(id)
    events.push({ id, date, time, name })
  }

  const agendaConfig: AgendaConfig = {
    title,
    dayLabel,
    imageUrl: imageUrl || undefined,
    textColor,
    dateTextColor,
    dateCircleColor,
    eventNameBackgroundColor,
    events,
  }

  await db
    .insert(siteSettings)
    .values({ id: 'main', agendaConfig, updatedAt: new Date() })
    .onConflictDoUpdate({
      target: siteSettings.id,
      set: { agendaConfig, updatedAt: new Date() },
    })

  revalidatePath('/')
  revalidatePath('/admin')
  revalidatePath('/agenda/editar')

  return { success: true, message: 'Agenda atualizada.' }
}
