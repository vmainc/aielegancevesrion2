# Large Production Drive uploads (browser → R2)

Files over **~100 MB** cannot go through the app server reliably (`client_max_body_size` on nginx). When R2 is configured, Production Drive uses **presigned PUT URLs** so the browser uploads straight to Cloudflare R2 (up to **5 GB** per file).

## One-time: R2 bucket CORS

In Cloudflare dashboard: **R2 → your bucket (`aifilmstudio`) → Settings → CORS policy**, or use Wrangler.

Example policy (add local dev origin if needed):

```json
[
  {
    "AllowedOrigins": [
      "https://aifilmstud.io",
      "https://www.aifilmstud.io",
      "http://localhost:3000"
    ],
    "AllowedMethods": ["GET", "PUT", "HEAD"],
    "AllowedHeaders": ["*"],
    "ExposeHeaders": ["ETag", "Content-Length"],
    "MaxAgeSeconds": 3600
  }
]
```

Without CORS, uploads fail in the browser with a network/CORS error after the progress panel appears.

## Server env (production)

Same as normal R2:

- `CLOUDFLARE_ACCOUNT_ID`
- `R2_BUCKET_NAME`
- `R2_ACCESS_KEY_ID`
- `R2_SECRET_ACCESS_KEY`

From your Mac (SSH to the VPS):

```bash
npm run enable:r2-on-vps
```

That verifies local R2 credentials, copies the four R2 vars into `/var/www/aielegance/.env`, restarts the app with `--update-env`, and deploys the build (includes `upload-direct` routes).

Or step by step: `npm run sync:r2-env-vps` then `npm run deploy`.

In Production Drive, when R2 is live, `GET /api/storage/r2-status` returns `{ "configured": true, "directUpload": true }`. Files over **100 MB** then upload browser → R2 automatically (under **5 GB** each).

## Flow

1. `POST .../assets/upload-direct/init` — creates PocketBase row + presigned URL  
2. Browser `PUT` file to R2  
3. `POST .../assets/upload-direct/complete` — verifies object, finalizes metadata  

Small files (&lt;100 MB) still use the classic multipart route when R2 direct mode is on; large files always use direct upload.