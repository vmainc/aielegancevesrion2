/** Moose is Claude's bloodhound — never the human "Moonbeam" cast name in refs. */
export const MOOSE_DOG_REFERENCE_NAME = 'MOOSE (bloodhound dog)'

export const MOOSE_DOG_REFERENCE_DESCRIPTION =
  'BLOODHOUND DOG only — animal on four legs. Long droopy ears, heavy jowls, tan and black saddle coat, simple collar. Match the attached dog image exactly. NOT a human. NOT Moonbeam the person. Never a woman, girl, or human face for this slot.'

export function isMooseDogCharacterName (name: string): boolean {
  const n = name.trim().toLowerCase()
  return n === 'moose' || n === 'moonbeam'
}

/** Drop human Moonbeam hybrid plates from lookbook / video ref picks. */
export function isMoonbeamHumanLegacyPlateTitle (title: string): boolean {
  return /moonbeam|hybrid/i.test((title || '').trim())
}

export function mooseDogVideoReferenceDescription (baseDescription: string): string {
  const stripped = (baseDescription || '')
    .replace(/\bmoonbeam\b/gi, '')
    .replace(/soft for moonbeam/gi, '')
    .trim()
  return `${MOOSE_DOG_REFERENCE_DESCRIPTION}${stripped ? ` ${stripped}` : ''}`
}