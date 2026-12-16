import { prepareImageFileForUpload } from '~/lib/image-blob-client'
import type { ProjectAsset } from '~/types/project-asset'

export async function replaceCharacterAssetImage (input: {
  projectId: string
  assetId: string
  file: File
  token: string
  metadataPatch?: Record<string, unknown>
}): Promise<ProjectAsset> {
  if (!input.file.type.startsWith('image/')) {
    throw new Error('Choose an image file (JPEG, PNG, WebP, or GIF).')
  }

  const uploadFile = await prepareImageFileForUpload(input.file)
  const fd = new FormData()
  fd.append('file', uploadFile)
  if (input.metadataPatch && Object.keys(input.metadataPatch).length) {
    fd.append('metadata', JSON.stringify(input.metadataPatch))
  }

  const res = await $fetch<{ asset: ProjectAsset }>(
    `/api/projects/${input.projectId}/assets/${input.assetId}/replace-file`,
    {
      method: 'POST',
      headers: { Authorization: `Bearer ${input.token}` },
      body: fd
    }
  )

  return res.asset
}