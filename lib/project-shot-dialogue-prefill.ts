import type { VideoGenerationDialogueTurnPrefill } from '~/lib/video-generation-prefill'

/** Storyboard shots with scripted dialogue (motion prompt stays picture-only). */
const SHOT_DIALOGUE_BY_ID: Record<string, VideoGenerationDialogueTurnPrefill[]> = {
  // Alien Raptors — 09 master echo tail
  '3fhtme575vk14sh': [
    {
      speakerName: 'CLAUDE',
      line: 'Come on, Moose.',
      tone: 'tired, calling the dog'
    },
    {
      speakerName: 'RAPTOR',
      line: "Whoever's in there, come on out or you're going to get a load of buckshot.",
      tone: 'mimicking Claude exactly, uncanny'
    }
  ],
  '0knn4i1e50kxisq': [
    { speakerName: 'CLAUDE', line: 'Come on, Moose.', tone: 'tired, calling the dog' }
  ],
  'ci3x7itqtbvvkfu': [
    {
      speakerName: 'RAPTOR',
      line: "Whoever's in there, come on out or you're going to get a load of buckshot.",
      tone: 'mimicking Claude exactly, uncanny'
    }
  ],
  // Shot 2_9 — contiguous regen 00:08–00:18 (moose call ~clip 3–5.5s → master 11.8–14.3)
  cumv24sd3ip51bx: [
    {
      speakerName: 'CLAUDE',
      line: 'Moose… where are you, boy?',
      tone: 'tired, calling off-screen to his dog'
    }
  ]
}

export function dialoguePrefillForShot (shotId: string): VideoGenerationDialogueTurnPrefill[] | undefined {
  const rows = SHOT_DIALOGUE_BY_ID[shotId.trim()]
  return rows?.length ? rows.map((t) => ({ ...t })) : undefined
}