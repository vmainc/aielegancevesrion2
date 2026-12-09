# Reference hygiene (picture department)

We are cutting a feature — references are **frames**, not desktop grabs.

**Master file (all lifts):**  
`/Users/doughigson/Movies/Alien Raptor/FULL/ALIEN RAPTORS 69 MINUTES_1080p.mp4`  
See [`MASTER_BIBLE.md`](./MASTER_BIBLE.md). New inserts: **Seedance 2.5**; match on-screen look at splice TC (post–~20:00 = 2.5-era polish).

## Never use as gen input
- macOS full-screen screenshots (menu bar, dock, browser chrome, bookmarks sidebar)
- QuickTime window chrome
- URLs or UI text in frame

## Always use
- **AIFS:** download start still via API → `plates/_*.jpg` (already picture-only)
- **Master:** `ffmpeg` frame export from `*.mp4` → `frame_*s.jpg` / `plates/*.mp4`
- **Cast bible:** export JPEG from grading stills or **tight crop** of picture area only (no UI)

## 02B buckshot close (current)
| Asset | Path |
|-------|------|
| Face identity | `refs/Claude_FACE_BIBLE_aifs_MCU.jpg` |
| Composition lock | `frame_5s.jpg` |
| Approved start (locked) | `refs/02B_START_APPROVED_picture_only.jpg` (= server still, no UI) |

QA compares **video** to `plates/02_REPLACE_claude_close_BUCKSHOT_LINE.mp4`, not browser previews.

## Audio
Keep generation and review in **AI Film Studio** — no WAV extract/mux loop in this work folder (`WORKFLOW_AIFS.md`).