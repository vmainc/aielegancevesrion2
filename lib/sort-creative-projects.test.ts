import { describe, expect, it } from 'vitest'
import { sortCreativeProjectsByLastWorked } from './sort-creative-projects'
import type { CreativeProject } from '~/types/creative-project'

function p (partial: Partial<CreativeProject> & Pick<CreativeProject, 'id' | 'name'>): CreativeProject {
  return {
    aspectRatio: '16:9',
    goal: 'film',
    synopsis: '',
    treatment: '',
    conceptNotes: '',
    createdAt: '2020-01-01T00:00:00.000Z',
    updatedAt: '2020-01-01T00:00:00.000Z',
    ...partial
  }
}

describe('sortCreativeProjectsByLastWorked', () => {
  it('orders by lastWorkedAt then updatedAt', () => {
    const items = [
      p({ id: 'aaaaaaaaaaaaaaa', name: 'Old', updatedAt: '2024-01-01T00:00:00.000Z' }),
      p({
        id: 'bbbbbbbbbbbbbbb',
        name: 'Recent touch',
        updatedAt: '2023-01-01T00:00:00.000Z',
        lastWorkedAt: '2025-06-01T00:00:00.000Z'
      }),
      p({ id: 'ccccccccccccccc', name: 'Mid', updatedAt: '2024-06-01T00:00:00.000Z' })
    ]
    const sorted = sortCreativeProjectsByLastWorked(items)
    expect(sorted.map((x) => x.id)).toEqual([
      'bbbbbbbbbbbbbbb',
      'ccccccccccccccc',
      'aaaaaaaaaaaaaaa'
    ])
  })
})