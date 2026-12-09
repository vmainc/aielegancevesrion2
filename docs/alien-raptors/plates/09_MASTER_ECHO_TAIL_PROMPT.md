# 09 — Master echo tail (motion + dialogue split)

**Scene:** `EXT. BRUSH THICKET — NIGHT` (`phorhq5ak44inwi`)  
**Master QA:** `/Users/doughigson/Movies/Alien Raptor/FULL/ALIEN RAPTORS 69 MINUTES_1080p.mp4`  
**Model:** `bytedance/seedance-2.5` · 1080p · 15s · **Apply project look OFF**

---

## Rule

| Where | What |
|--------|------|
| **Motion prompt** (storyboard / video text box) | Picture, camera, acts — **no quoted dialogue** |
| **Include spoken dialogue** (dialogue panel) | **All lines**, order, speaker, tone |
| **NLE** | Lock buckshot with `audio/buckshot_claude_EXACT_stereo_48k.wav` if gen mimic is weak |

---

## Start frame (I2V)

`plates/_07_walkoff_start_from_raw.jpg` (master @ **2268s** / ~37:48)

---

## Image prompt (still regen only)

```text
Cast in this panel: CLAUDE, MOOSE.
EXT. NIGHT — EXTERIOR ONLY. Photoreal feature. Master-locked rural brush night @ 37:48:
MOOSE bloodhound foreground, CLAUDE on dirt path with flashlight spill, dry scrub behind.
Claude olive-grey work shirt, grey beard, wild grey hair, jeans, work boots. Lifted blacks, cool grade, light grain. 16:9. No subtitles.
```

---

## Motion prompt (09 — paste in video panel only)

```text
EXT. NIGHT — EXTERIOR ONLY. Photoreal cinematic ONE continuous shot, NO CUTS. Match start frame geography and wardrobe from ALIEN RAPTORS master @ 37:30 brush sequence. Moonlit rural night, lifted blacks, flashlight practical on dirt, dry tan bare brush — never crater floodlights or studio backdrop.

Cast in this panel: CLAUDE, MOOSE, RAPTOR (scout).

ACT 1 — WALK-OFF (~4s): CLAUDE and MOOSE the bloodhound turn away from the thicket and start down the dirt path. Flashlight spill on ground. Subtle walking motion.

ACT 2 — PAN TO THICKET (~3s): Camera slowly pans toward the dry brush they left — bare tangled branches as master @ 37:15. No humans by end of pan.

ACT 3 — RAPTOR REVEAL (~4s): Scout RAPTOR undissolves inside brush — optical resolve, NOT jump scare. Featherless olive-gray pebbled hide, narrow snout, bright blue eyes, thin cyan lines, small blue chest orb — match scout reference.

ACT 4 — MIMIC (~4s): Raptor settled in brush, subtle jaw and head motion on the mimic beat.

24fps feature. Quiet dread. No subtitles.
```

---

## Dialogue panel (Include spoken dialogue **ON**)

Turn on **Include spoken dialogue**. Add turns **in this order** (do not repeat these lines in the motion prompt):

| # | Speaker | Tone | Line |
|---|---------|------|------|
| 1 | **CLAUDE** | tired, calling the dog | Come on, Moose. |
| 2 | **RAPTOR** | mimicking Claude exactly, uncanny | Whoever's in there, come on out or you're going to get a load of buckshot. |

Use cast **CLAUDE** voice notes for timbre on the raptor mimic if the panel offers voice lock.

---

## Negative prompt

```text
subtitles, captions, daylight, jump scare, teleport, lush green forest, fog, interior, ceiling, studio wall, biomechanical metal raptor, wrong dog breed, two dogs, Claude in black denim, cap on Claude, crater floodlights, shaky horror cam, comedy
```

---

## 07 / 08 (split alternative)

**07 motion:** walk-off plate — dialogue **one turn** — CLAUDE · "Come on, Moose."  
**08 motion:** bush + undissolve — dialogue **one turn** — RAPTOR · buckshot line (mimic tone)

**05 / 06:** motion only — dialogue **off**.

---

## References

| Ref | Path |
|-----|------|
| Scout | `scout_raptor_front.png` |
| Brush | `refs/master_SET_brush_thicket_37m15.jpg` |
| Walk-off | `plates/_07_walkoff_start_from_raw.jpg` |

## Queue from CLI

```bash
cd /Users/doughigson/dev/aielegance-main
node --experimental-strip-types scripts/aifs-setup-echo-generate.mjs
```