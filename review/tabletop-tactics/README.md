# V4 advanced solo opponent

V4 keeps the previous policy IDs intact for saved games. It adds a tactical
overlay for White Fox, Crow, Asylum and Kitchen leaders. Gate, Moth, Virus and
Cinnabar retain the V3 strategy, rather than generalizing weaker or mixed results.
The overlay uses visible board facts, the pilot's own hand, and counts of other
zones. It estimates printed contributions to rituals and raid disruption. It
does not execute actions speculatively, inspect hidden opponent card identities,
promise trigger outcomes, or bypass the engine's legal action list.

Independent verification after selecting the four-faction overlay:

| Panel | Exact configurations per policy | V3 vs V4 wins | V3 vs V4 ritual attempts | V3 vs V4 completed rituals |
|---|---:|---:|---:|---:|
| Eight prebuilt decks | 512 | 267 -> 278 | 1,109 -> 1,213 | 474 -> 494 |
| Four curated mixed decks | 192 | 118 -> 129 | 428 -> 513 | 215 -> 242 |

Both policies faced the same V3 opponent, seed, deck assignment, and starting
seat in each paired configuration. Both seats took turns going first. The prebuilt
panel had 26 loss-to-win and 15 win-to-loss changes, and the curated panel 16 and
5 respectively. All 1,408 games completed with no stops in these two panels.
A ritual attempt can still be accused; it is not a completed ritual. These
results apply to these computer matchups, not to human win rates, and not every
seed or deck improves.

Reproduce without additional packages:
```sh
node tools/check-tabletop4.cjs 38410 32
node tools/check-tabletop4.cjs 52180 24 --curated
```
The exact breakdown and stop counts are in [prebuilt.json](prebuilt.json) and
[curated.json](curated.json).
