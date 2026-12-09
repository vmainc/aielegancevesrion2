# Master bible — `ALIEN RAPTORS 69 MINUTES` (source of truth)

## Canonical picture master

| Field | Value |
|--------|--------|
| **File** | `/Users/doughigson/Movies/Alien Raptor/FULL/ALIEN RAPTORS 69 MINUTES_1080p.mp4` |
| **Duration** | ~69:34 (`4173.97s`) |
| **Resolution** | 1080p · 16:9 |
| **AIFS project** | [Alien Raptors](https://aifilmstud.io/projects/if27sesu9gvxjrl) (`if27sesu9gvxjrl`) |

**Rule:** If script import, old prompts, Director tab, or a downloaded PNG disagree with a frame in this file, **the master wins**. Pull stills and audio windows from here only (ffmpeg), not re-graded guesses.

Legacy path `~/Downloads/ALIEN RAPTORS 69 MINUTES_1080p.mp4` is deprecated — same title, use **FULL** above.

---

## Video generation model (locked)

| Policy | Detail |
|--------|--------|
| **Model** | **ByteDance Seedance 2.5** (`bytedance/seedance-2.5`) only for new storyboard / patch work |
| **Do not use** | Seedance 2.0 / 2.0-fast / 2.0-mini for new inserts (early master may contain 2.0-era gens) |
| **Resolution** | 1080p when the project route supports it (WaveSpeed / Atlas for 2.5) |
| **AIFS `preferred_model_id`** | Stays **LLM default** (`gpt-4o`) — do not point at Seedance; pick **2.5** in Video Generation UI / scripts |
| **Aspect** | 16:9 feature |

### ~20 minutes = stylistic handoff (not a bible split)

The assembled master mixes material from earlier and later gen passes. Roughly **from ~00:20:00 onward** the cut is predominantly **2.5-era** polish (texture, motion, night exteriors). **New patches should match the look of the master at the splice timecode**, not the first reel.

- QA reference for brush / 37:30: master **`00:37:30–00:37:51`**
- QA reference for “current feature look”: sample **`00:21:00+`** on the same file

---

## How look locks work (priority order)

1. **Master frame or plate** at the splice TC (I2V start still from this MP4)
2. **Character lookbook** plates derived from master (e.g. Claude face MCU, scout raptor PNG from approved master stills)
3. **Location set plate** from master (upload to AIFS location — e.g. Brush Thicket @ 37:15)
4. **Shot `videoPrompt`** — motion beat only; must not contradict 1–3
5. **Project Director / script-import lighting** — **secondary**; override per-scene when patching master

For **master patches** (37:30 buckshot, etc.): **Apply project look OFF** · **Generate audio OFF** (dialog from master in NLE). See `WORKFLOW_AIFS.md`.

---

## On-screen look (from master — not script-only)

### Rural night exteriors (brush, trailer approach)

- Moon in sky, cool desaturated grade, **lifted blacks** (not crushed AI noir)
- **Flashlight + shotgun** practicals; dust in beam
- Dry **bare brush** — tan twigs, not lush green fog forest
- Claude: **olive/grey work shirt**, grey beard, wild grey hair, **no cap** in brush scenes
- Dog (**Moose** / **Moonbeam** in cast): bloodhound-type, brown, collar — one dog in frame

### Construction / day

- Hazy milky sun, dust, wide vistas — as in early master

### Crater / military night (later reels)

- Harsher artificial light when story is at the crater — **do not** apply crater floodlight look to brush @ 37:30

### Scout raptor (creature)

Match **on-master** scout: featherless olive-gray pebbled hide, narrow snout, blue eyes, **cyan lines** + **chest orb**, sickle claws — per cast **RAPTOR** and `scout_raptor_front.png`. **Not** “biomechanical metal” unless a specific master shot shows it.

---

## Audio

Dialog and performance: **master track** at timecode. Example: buckshot @ `00:37:33` → see `audio/buckshot_claude_EXACT.md` (extract once from this master path).

---

## Local work folder

`ALIEN_RAPTORS_work/` — lifts, plates, manifests. Every lift should record **`source_master`** path and **`master_tc_in/out`** in the manifest or filename.

**Set plate (brush):** `refs/master_SET_brush_thicket_37m15.jpg` — export from this master @ 37:15; upload to AIFS **Brush Thicket** when you want location lock on new gens.

---

## Quick ffmpeg

```bash
MASTER="/Users/doughigson/Movies/Alien Raptor/FULL/ALIEN RAPTORS 69 MINUTES_1080p.mp4"

# Still @ 37:30 wide
ffmpeg -ss 2250 -i "$MASTER" -frames:v 1 -q:v 2 plates/from_master_37m30.jpg

# Scene lift 37:30–37:51
ffmpeg -ss 2250 -t 21 -i "$MASTER" -c copy scene_37-30_to_37-51_RAW.mp4
```

Update TC math: `seconds = h*3600 + m*60 + s` (e.g. 37:30 → 2250).