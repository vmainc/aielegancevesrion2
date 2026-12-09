# Workflow — AI Film Studio only

**Picture and review live in [Alien Raptors](https://aifilmstud.io/projects/if27sesu9gvxjrl)** (`if27sesu9gvxjrl`).  
Local `ALIEN_RAPTORS_work/` is plates pulled from master for **composition refs** and optional offline splice — not a parallel audio pipeline.

**Source of truth:** [`MASTER_BIBLE.md`](./MASTER_BIBLE.md) — picture and performance lock to  
`/Users/doughigson/Movies/Alien Raptor/FULL/ALIEN RAPTORS 69 MINUTES_1080p.mp4`.  
**New video gens:** **Seedance 2.5** only (`bytedance/seedance-2.5`), 1080p · 16:9.

## Dialogue
- **Motion prompt** = picture/beats only — no quoted lines on echo boards **07 / 08 / 09**.
- **Include spoken dialogue** panel = every line (see `plates/09_MASTER_ECHO_TAIL_PROMPT.md`).
- Queue script merges both the same way the UI does: `node --experimental-strip-types scripts/aifs-setup-echo-generate.mjs`

## Do in AIFS
- Start stills, Seedance (or other) video gens, QA, download approved clips
- Storyboard scene `phorhq5ak44inwi` — buckshot patch boards **02B**, **05**, **06**
- **Apply project look OFF** on these gens · **Generate audio OFF** (dialog stays from master in final conform)

## Do not (unless you explicitly ask)
- Extract new **WAV** pulls from master for each iteration
- **ffmpeg mux** buckshot onto downloads in this folder as part of the gen loop
- Treat local `audio/*.wav` as the source of truth — legacy reference only

## When a clip is approved
1. Download from AIFS → ingest to `plates/` if you want a local backup
2. Final sound + splice into `ALIEN RAPTORS 69 MINUTES` happens in your **NLE** (or a single conform pass later), using master audio — not repeated WAV generation here.

## Buckshot line
Performance is already on the master @ `00:37:33`. Replacement picture (02B) is **silent gen**; lock dialog in the edit bay once picture is locked.