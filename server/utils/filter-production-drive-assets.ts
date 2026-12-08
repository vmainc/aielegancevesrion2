import {
  driveFolderOfAsset,
  isProductionDriveAsset,
  normalizeDriveFolderPath
} from '~/lib/production-drive'
import type { ProjectAsset } from '~/types/project-asset'

export function filterProductionDriveAssets (
  items: ProjectAsset[],
  options?: { folder?: string }
): ProjectAsset[] {
  const folderNorm = normalizeDriveFolderPath(options?.folder ?? '')
  return items.filter((a) => {
    if (!isProductionDriveAsset(a.metadata)) return false
    if (options?.folder === undefined) return true
    return driveFolderOfAsset(a.metadata) === folderNorm
  })
}