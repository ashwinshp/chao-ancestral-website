'use server'

import { getCurrentAccountRole } from '@/lib/admin-access'

export async function getSignedInAccountRole() {
  return getCurrentAccountRole()
}
