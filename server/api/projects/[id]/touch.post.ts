import { createError, getRouterParam } from 'h3'
import { requireProjectOwner } from '~/server/utils/bible-project-access'
import { pbRecordToCreativeProject } from '~/server/utils/creative-project-map'
import { formatPocketBaseRecordError } from '~/server/utils/pb-missing-collection-error'

export default defineEventHandler(async (event) => {
  const id = getRouterParam(event, 'id')
  if (!id) {
    throw createError({ statusCode: 400, message: 'Missing project id' })
  }

  const { pb, access } = await requireProjectOwner(event, id)
  const existing = await pb.collection('creative_projects').getOne(id) as Record<string, unknown>
  const now = new Date().toISOString()

  let updated: Record<string, unknown>
  try {
    updated = await pb.collection('creative_projects').update(id, {
      last_worked_at: now
    }) as Record<string, unknown>
  } catch (e: unknown) {
    const msg = formatPocketBaseRecordError(e) || ''
    if (/last_worked_at|unknown field|invalid data/i.test(msg)) {
      updated = await pb.collection('creative_projects').update(id, {
        name: String(existing.name || 'Project').slice(0, 500)
      }) as Record<string, unknown>
    } else {
      throw e
    }
  }

  return {
    project: pbRecordToCreativeProject(updated as Parameters<typeof pbRecordToCreativeProject>[0], {
      accessRole: access.role
    })
  }
})