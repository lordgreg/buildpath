# Alert voice clips

These are ExileFoundry's own spoken alert labels, generated with
[Piper](https://github.com/rhasspy/piper) and the `en_US-john-medium` voice.
The John dataset is public domain (LibriVox) and the Piper voice model is MIT,
so the clips contain no game audio and no GGG voice work.

| Alert | Clip |
| --- | --- |
| `PlayAlertSound 1` … `16` | `Alert_01.mp3` … `Alert_16.mp3` |
| `ShMirror` | `ShMirror.mp3` — “Mirror of Kalandra” |
| `ShDivine` | `ShDivine.mp3` — “Divine Orb” |
| `ShExalted` | `ShExalted.mp3` — “Exalted Orb” |
| `ShChaos` | `ShChaos.mp3` — “Chaos Orb” |
| other `Sh` names | their short name, e.g. “Alchemy” |

The numeric clips say “Alert 8”, not the full filter command. The goal is a
short label that identifies the alert without talking over the cue.

These files are only used by the Loot simulator. The downloaded filter stores
`PlayAlertSound` ids; Path of Exile plays its own sounds, which are copyright
Grinding Gear Games.
