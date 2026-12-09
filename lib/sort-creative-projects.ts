import type { CreativeProject } from '~/types/creative-project'

function parseMs (iso: string | undefined): number {
  if (!iso) return 0
  const ms = Date.parse(iso)
  return Number.isFinite(ms) ? ms : 0
}

/** Most recent meaningful activity — used for “last worked on” ordering. */
export function creativeProjectActivityMs (p: CreativeProject): number {
  return Math.max(
    parseMs(p.lastWorkedAt),
    parseMs(p.updatedAt),
    parseMs(p.createdAt)
  )
}

export function sortCreativeProjectsByLastWorked<T extends CreativeProject> (items: T[]): T[] {
  return [...items].sort((a, b) => creativeProjectActivityMs(b) - creativeProjectActivityMs(a))
}