/** Brush-night scout raptor — not armored/escort/handler variants. */
export const SCOUT_RAPTOR_REFERENCE_NAME = 'RAPTOR (scout)'

export const SCOUT_RAPTOR_REFERENCE_DESCRIPTION =
  'SCOUT RAPTOR from the feature master only — same head size and snout proportions as the attached scout front plate and master @ ~37:15. Human-scout scale: crouched adult-sized creature, narrow elongated snout (not bulldog-wide), small blue eye relative to snout length. Partially hidden in brush — only snout, jaw, and one eye between twigs; head must NOT dominate the frame or read larger than the bloodhound in the walk-off. NOT armored, escort, or handler raptor. NOT Jurassic macro head, NOT enlarged fisheye creature.'

export function isScoutRaptorCharacterName (name: string): boolean {
  const n = name.trim().toLowerCase()
  return n === 'raptor' || n === 'scout raptor' || n === 'scout'
}

/** Non–brush-night variants that must not drive lookbook / video refs. */
export function isNonScoutRaptorPlateTitle (title: string): boolean {
  const t = (title || '').trim().toLowerCase()
  if (!t) return false
  if (/\bscout\b/.test(t) && !/\b(armored|escort|handler)\b/.test(t)) return false
  if (/\braptor\s*—\s*(front|back|left|right|headshot)\b/.test(t)) return false
  if (t.includes('scout raptor')) return false
  return /\b(armored|escort|handler|surface alpha)\b/.test(t) || /^scout raptor$/i.test(title || '')
}

/** Macro head crops inflate on-screen scale in bush shots — prefer scout front / sheet. */
export function isScoutRaptorMacroHeadPlateTitle (title: string): boolean {
  return /\bscout\s+raptor\s+head\b/i.test((title || '').trim()) && !/\bfront\b/i.test(title || '')
}

export function scoutRaptorVideoReferenceDescription (baseDescription: string): string {
  const stripped = (baseDescription || '')
    .replace(/\bbiomechanical\b/gi, '')
    .replace(/\bmetal\b/gi, '')
    .trim()
  return `${SCOUT_RAPTOR_REFERENCE_DESCRIPTION}${stripped ? ` ${stripped}` : ''}`
}

/** Best identity plate for in-scene scout scale (front master lift beats macro head). */
export function scoutRaptorIdentityPlateTitlePreference (title: string): number {
  const t = (title || '').trim().toLowerCase()
  if (/\bscout\s+raptor\s+front\b/.test(t)) return 0
  if (/\bscout\s+raptor\s+(reference sheet|side)\b/.test(t)) return 1
  if (/\bscout\s+raptor\b/.test(t) && !/\bhead\b/.test(t)) return 2
  if (/\braptor\s*—\s*front\b/.test(t)) return 3
  if (isScoutRaptorMacroHeadPlateTitle(title)) return 9
  if (/\bscout\s+raptor\s+head\b/.test(t)) return 8
  return 5
}