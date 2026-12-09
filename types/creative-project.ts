import type { CharacterCostume } from '~/lib/costume-lock'

export type ProjectAspectRatio = '16:9' | '9:16' | '1:1'

export type ProjectGoal = 'film' | 'social' | 'commercial' | 'other'
/** How the project was started — drives Overview and sidebar steps. */
export type ProjectWorkflowMode = 'import' | 'idea' | 'generate' | 'adapt'

/** How long the finished piece should feel — drives AI script/treatment scale. */
export type ProjectTargetLength = 'spot' | 'short' | 'music_video' | 'episode' | 'feature'

export type ProjectSource = 'local' | 'pocketbase'

export type ProjectAccessRole = 'owner' | 'member'

/** Creative direction bible for the project (presets + manual edits). */
export interface ProjectDirector {
  name: string
  style: string
  tone: string
  camera_preferences: string
  lighting_style: string
  pacing: string
}

/** Row from PocketBase creative_characters (script import + workflow). */
export interface CreativeCharacter {
  id: string
  name: string
  roleDescription: string
  /** Estimated share of dialogue + significant on-page presence (0–100). */
  screenSharePercent: number | null
  /** Cast audio bible — tone, pace, accent (not used for TTS). */
  voiceDescription?: string
  /** Locked visual anchor: face, build, age, hair, wardrobe, distinguishing marks. */
  appearanceDescription?: string
  /** Personality, attitude, and on-screen mannerisms for performance continuity. */
  personality?: string
  /** Signature props, accessories, catchphrases, or tics that should recur. */
  signatureDetails?: string
  /** Per-character negative / avoid list — things that must never appear for this role. */
  avoidDescription?: string
  /** Everyday outfit first, then up to two scene changes. */
  costumes?: CharacterCostume[]
}

export interface CreativeProject {
  id: string
  name: string
  aspectRatio: ProjectAspectRatio
  goal: ProjectGoal
  workflowMode?: ProjectWorkflowMode
  preferredModelId?: string
  /** Intended runtime scope (spot vs feature). Default short when unset. */
  targetLength?: ProjectTargetLength
  /** Optional hard cap in seconds (e.g. 90 for a social spot). Drives scene/shot counts. */
  targetDurationSeconds?: number
  synopsis: string
  treatment: string
  conceptNotes: string
  createdAt: string
  updatedAt: string
  /** Last time someone opened or worked in this project (when PocketBase field is set). */
  lastWorkedAt?: string
  /** Present when loaded from PocketBase (script import or API). */
  source?: ProjectSource
  /** Owner or shared member when loaded from API. */
  accessRole?: ProjectAccessRole
  genre?: string
  tone?: string
  themes?: string[]
  director?: ProjectDirector
  /** Free-form continuity notes: traits, events, tone rules (AI can append). */
  continuityMemory?: string
  /** Last continuity check output (plain text for UI). */
  continuityLastIssues?: string
}
