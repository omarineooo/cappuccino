# Cappuccino — Design Plan (UI v1)

## Subject, audience, job
- Subject: an ICPC practice platform built on Codeforces problems, plus a private AI problem-maker (Barista).
- Audience: Arab university students starting competitive programming, mostly on laptops in labs and on phones on the go.
- Primary job: get a beginner from "I don't know where to start" to solving the right next problem in under a minute.

## Tokens
Colors come from [brand.md](brand.md).
- Night `#1E1714`: landing hero, code editor, the "brewing" moments.
- Crema `#F5EFE6`: app background where people read and work.
- Espresso `#35251F`: text, primary actions.
- Caramel `#D5AA83`: the light in the scene: steam, focus rings, progress.
- Mocha `#8B5E3C`: links and secondary text on Crema.
- Verdicts: ok / bad / warn / info from brand.md.

Type:
- Plus Jakarta Sans: everything in the UI. Display weight 800 with tight tracking (-0.035em), body 400/500.
- IBM Plex Sans Arabic: Arabic UI.
- JetBrains Mono: code only (editor, samples, inline code). Never for labels.

## The one bold thing
The hero is a real-time 3D cup made in Three.js, flanked by the two `< >` brackets of the logo.
The crema surface is a shader that swirls slowly. Steam rises as particles. The cup follows the pointer.
On scroll, the camera dives into the cup and the page "pours" into the next section.
Everything else stays calm: flat surfaces, one shadow level, motion only when it answers an action or shows progress.

## Layout
Landing (left-aligned on desktop, stacked on mobile):
```
[ nav: logo ............................ Problems  Barista  Sign in  (EN/AR) ]
[ HERO (Night)  headline + 1 line + 2 CTAs   |   3D cup between < >           ]
[ HOW IT WORKS  1 Placement → 2 Practice → 3 Diagnose  (real sequence, pinned) ]
[ TWO TRACKS    Codeforces Track (wide)  |  Barista (dark, brewing animation)  ]
[ DIAGNOSIS     live mock: verdict → reason → fix step                         ]
[ PROGRESS      skill map + today's cup                                        ]
[ CTA           find your level                                                ]
```
App (Crema): top bar on desktop, bottom tab bar on mobile. Problem page splits statement | editor on desktop, tabs on mobile.

## Principles
1. The cup is the brand: reuse it as the loader, the streak, the "brewing" state, never as decoration elsewhere.
2. Verdicts are the loudest color on any app screen.
3. Motion answers the user: submit → judging → verdict; generate → brewing → problem.
4. Code is always LTR, even in Arabic.

## Review against the brief
- First idea was a cream landing with a serif display — the generic "warm cream + serif" look. Changed: the landing opens on Night with the 3D cup; Crema is kept for the working screens where reading matters.
- Dropped mono for small labels and ALL-CAPS eyebrows.
- Numbered markers only in "How it works", which is a real sequence.
