import { isR2Configured } from '~/server/utils/r2-config'

/** Whether the server can write new project asset blobs to R2 (no secrets in response). */
export default defineEventHandler(() => {
  const configured = isR2Configured()
  return {
    configured,
    /** Large Production Drive uploads go browser → R2 (not through nginx). */
    directUpload: configured
  }
})