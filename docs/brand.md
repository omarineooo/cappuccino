# Cappuccino — Brand Identity v1

Warm, calm, focused. A coffee-shop feel for long practice sessions, not a neon hacker look.
Rule of thumb: Espresso for text and primary actions, Cream for space, Caramel and Cappuccino for accents only.

## Colors

### Core (light mode — default for the site)

| Token | Hex | Use | Contrast |
|---|---|---|---|
| `--espresso` | `#35251F` | Text, primary buttons, headings | 12.8 on cream |
| `--mocha` | `#8B5E3C` | Links, secondary text, active tab | 4.88 on cream |
| `--cappuccino` | `#B98A65` | Borders, icons, illustrations — **never small text** | 2.67 (decorative only) |
| `--caramel` | `#D5AA83` | Highlights, secondary button fill, progress bars | decorative |
| `--cream` | `#F5EFE6` | Page background | — |
| `--white` | `#FFFFFF` | Cards, inputs | — |
| `--muted` | `#6B5A4E` | Captions, meta info | 5.75 on cream |

### Verdict / status colors (light)

| Token | Hex | Meaning | Contrast on cream |
|---|---|---|---|
| `--ok` | `#2F6B45` | Accepted | 5.55 |
| `--bad` | `#A8322A` | Wrong Answer / Runtime Error | 5.82 |
| `--warn` | `#8A5A12` | Time / Memory Limit | 5.17 |
| `--info` | `#2F5D7C` | Hints, AI messages, running | 6.17 |

Use each with a 10–12% tint of itself as background for badges.

### Dark mode (and the code editor — always dark)

| Token | Hex | Contrast on bg |
|---|---|---|
| `--bg` | `#1E1714` | — |
| `--card` | `#2A201B` | — |
| `--text` | `#F5EFE6` | 15.5 |
| `--accent` | `#D5AA83` | 8.3 |
| `--muted` | `#B8A797` | 7.6 |
| `--ok` | `#6FBF8B` | 8.0 |
| `--bad` | `#E58A80` | 7.0 |
| `--warn` | `#E3B465` | 9.3 |
| `--info` | `#86B4D4` | 8.0 |

## Typography

| Role | Font | Notes |
|---|---|---|
| UI (English) | Plus Jakarta Sans | Rounded, friendly, matches the logo wordmark |
| UI (Arabic) | IBM Plex Sans Arabic | Clean, readable, pairs well with Latin |
| Code | JetBrains Mono | Editor, samples, inline code — always LTR |

Scale: 14 / 16 (body) / 20 / 28 / 40. Line height 1.6 for body text.

## Buttons

- Primary: Espresso fill, Cream text. Hover: `#4A3429`. Focus: 2px Caramel ring.
- Secondary: Caramel fill, Espresso text.
- Ghost: transparent, Mocha text, Cappuccino border.

## Shape & motion

- Radius: 12px cards, 10px buttons, 999px badges.
- Shadow: one soft level only — `0 2px 12px rgba(53,37,31,.08)`.
- Motion: 150–200ms ease-out. No bouncing, no glow effects.

## Logo

- Source: `Imgs/Logo/Cappuccino Code Cup Logo (1).png` (raster, cream background).
- Needed: SVG with transparent background, color + Cream-on-Espresso versions.
- Needed: icon-only mark `<cup>` without steam or wordmark for favicon / app icon.
- Logo cream and steam colors must be aligned to the tokens above.

## Language

- Default UI: English. Arabic toggle (RTL layout, IBM Plex Sans Arabic).
- Code, problem I/O and submissions: English only, always LTR.
