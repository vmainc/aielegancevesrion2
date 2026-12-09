# Buckshot patch — next steps (AIFS)

**Studio hub:** [`AIFS_ECHO_SETUP.md`](./AIFS_ECHO_SETUP.md) · [Storyboard scene](https://aifilmstud.io/projects/if27sesu9gvxjrl/storyboard?scene=phorhq5ak44inwi)

## Echo tail — generating now (Dec 9)

| Board | Panel | Job |
|-------|--------|-----|
| **09** Hero (walk-off → pan → raptor → buckshot) | [Open](https://aifilmstud.io/tools/video-generation?projectId=if27sesu9gvxjrl&sceneId=phorhq5ak44inwi&shotId=3fhtme575vk14sh) | `4b416dd506dc4966930fa8574789bdb0` |
| **07** Walk-off | [Open](https://aifilmstud.io/tools/video-generation?projectId=if27sesu9gvxjrl&sceneId=phorhq5ak44inwi&shotId=0knn4i1e50kxisq) | `d184e825a5714b1da47b771bd9b1082d` |
| **08** Raptor mimic | [Open](https://aifilmstud.io/tools/video-generation?projectId=if27sesu9gvxjrl&sceneId=phorhq5ak44inwi&shotId=ci3x7itqtbvvkfu) | `9cab3ae7f50349f38b73623a14a30bb4` |
| **05** Bush emerge (silent) | [Open](https://aifilmstud.io/tools/video-generation?projectId=if27sesu9gvxjrl&sceneId=phorhq5ak44inwi&shotId=ngf1i9boe76j1xo) | `ee68b34245e046008a6bd5b3ebc2c245` |
| **06** Moose confused | [Open](https://aifilmstud.io/tools/video-generation?projectId=if27sesu9gvxjrl&sceneId=phorhq5ak44inwi&shotId=6d2uiuubf6h9z7r) | `90d86c1ae1bf4909a06e7930f80182c4` |

**In each panel:** Seedance **2.5** · **1080p** · **Apply project look OFF**

**Dialogue:** motion prompt = picture only. Lines only under **Include spoken dialogue** (see `plates/09_MASTER_ECHO_TAIL_PROMPT.md`) — do not duplicate lines in the motion box.

Master prompt doc: `plates/09_MASTER_ECHO_TAIL_PROMPT.md`

## Close-up (separate)

- **02B** — [face fix board](https://aifilmstud.io/tools/video-generation?projectId=if27sesu9gvxjrl&sceneId=phorhq5ak44inwi&shotId=pjrau83pyf4n6o3) · look **OFF** · gen audio **OFF**

## Re-queue echo boards

```bash
cd /Users/doughigson/dev/aielegance-main
node scripts/aifs-setup-echo-generate.mjs
```