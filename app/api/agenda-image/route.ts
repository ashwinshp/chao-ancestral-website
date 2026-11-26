import { put } from '@vercel/blob'
import { headers } from 'next/headers'
import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth'

export const runtime = 'nodejs'

const allowedTypes = new Set(['image/jpeg', 'image/png', 'image/webp'])
const maxFileSize = 8 * 1024 * 1024

async function hasValidImageSignature(file: File) {
  const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer())
  if (file.type === 'image/png') {
    return bytes.length >= 8 && [137, 80, 78, 71, 13, 10, 26, 10].every((byte, index) => bytes[index] === byte)
  }
  if (file.type === 'image/jpeg') return bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255
  if (file.type === 'image/webp') {
    return String.fromCharCode(...bytes.slice(0, 4)) === 'RIFF' && String.fromCharCode(...bytes.slice(8, 12)) === 'WEBP'
  }
  return false
}

export async function POST(request: Request) {
  const session = await auth.api.getSession({ headers: await headers() })

  if (!session?.user) {
    return NextResponse.json({ error: 'Entre na sua conta para enviar uma imagem.' }, { status: 401 })
  }

  const formData = await request.formData().catch(() => null)
  const file = formData?.get('file')

  if (
    !(file instanceof File) ||
    !allowedTypes.has(file.type) ||
    file.size === 0 ||
    file.size > maxFileSize ||
    !(await hasValidImageSignature(file))
  ) {
    return NextResponse.json(
      { error: 'Escolha uma imagem JPG, PNG ou WebP de até 8 MB.' },
      { status: 400 },
    )
  }

  try {
    const extension = file.type === 'image/jpeg' ? 'jpg' : file.type.split('/')[1]
    const blob = await put(`agenda/${crypto.randomUUID()}.${extension}`, file, {
      access: 'public',
      addRandomSuffix: false,
      contentType: file.type,
      cacheControlMaxAge: 31_536_000,
    })

    return NextResponse.json({ url: blob.url })
  } catch {
    return NextResponse.json({ error: 'Não foi possível enviar a imagem. Tente novamente.' }, { status: 500 })
  }
}
