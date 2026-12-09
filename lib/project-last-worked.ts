import type { CreativeProject } from '~/types/creative-project'

const POCKETBASE_ID = /^[a-z0-9]{15}$/

const SESSION_TOUCH_MS = 60_000
const touchedAtByProject = new Map<string, number>()

/**
 * Record that the user opened this project workspace (debounced).
 * Persists to PocketBase via touch API so /projects stays sorted across devices.
 */
export function scheduleProjectLastWorkedTouch (
  projectId: string,
  getToken: () => string | null,
  onSynced?: (project: CreativeProject) => void
): void {
  if (!import.meta.client || !POCKETBASE_ID.test(projectId)) return

  const now = Date.now()
  const last = touchedAtByProject.get(projectId) ?? 0
  if (now - last < SESSION_TOUCH_MS) return
  touchedAtByProject.set(projectId, now)

  const token = getToken()
  if (!token) return

  void $fetch<{ project: CreativeProject }>(`/api/projects/${projectId}/touch`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` }
  })
    .then((res) => {
      if (res?.project) onSynced?.(res.project)
    })
    .catch(() => {
      /* non-fatal — list still sorts by last known updatedAt */
    })
}