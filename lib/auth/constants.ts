const FALLBACK_OWNER_EMAIL = 'sj2282@sina.com'

export const OWNER_EMAIL = (
  process.env.NEXT_PUBLIC_OWNER_EMAIL ||
  process.env.OWNER_EMAIL ||
  FALLBACK_OWNER_EMAIL
)
  .trim()
  .toLowerCase()

export function isOwnerEmail(email?: string | null) {
  if (!email) return false
  return email.trim().toLowerCase() === OWNER_EMAIL
}