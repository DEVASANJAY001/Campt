# FrameBill Studio — Master Design System

Grounded in the installed `ui-ux-pro-max` skill + `first-principles-thinking`: **Warm Studio Editorial & Tactile Bento**.

## Visual Direction
- **Tone:** Humanized, approachable, trustworthy creative studio workspace — warm alabaster paper canvas, crisp white cards with warm linen hairline borders, expressive `Fraunces` editorial accents, friendly `Plus Jakarta Sans` headings, and `Inter` tabular data.
- **Default Theme:** Warm Studio Paper (Light mode: `#FAF8F5` canvas + `#1C1917` rich espresso sidebar + `#C2410C` warm terracotta primary accent).
- **Dark Theme:** Warm Studio Night (`#12100E` canvas + `#1C1917` cards + `#0C0A09` sidebar, contrast-checked ≥ 4.5:1).

## Color Tokens

### Light Theme (Default)
| Token | Value | Usage |
|-------|-------|-------|
| `--bg-canvas` | `#FAF8F5` | Warm studio paper canvas |
| `--bg-surface` | `#FFFFFF` | Cards, modals, inputs, topbar |
| `--bg-subtle` | `#F3EFE9` | Warm stone wells, table headers, hover states |
| `--bg-warm-tint` | `#FFF8F3` | Highlighted welcome/spotlight cards |
| `--border-default` | `#E6DFD5` | Warm hairline card/table/input borders |
| `--border-strong` | `#D4CABD` | Interactive hover borders |
| `--text-primary` | `#1C1917` | Warm espresso headings & primary labels |
| `--text-secondary` | `#57534E` | Body copy, subtitles, metadata |
| `--text-muted` | `#78716C` | Captions, table headers, placeholders |
| `--sidebar-bg` | `#1C1917` | Rich espresso fixed left navigation |
| `--sidebar-hover` | `#292524` | Sidebar item hover surface |
| `--accent-primary` | `#C2410C` | Warm terracotta primary CTA & focus ring (≥5.1:1 on white) |
| `--accent-primary-hover` | `#9A3412` | Primary hover |
| `--accent-soft` | `#FFF1EB` | Active pills, soft washes |
| `--accent-secondary` | `#0F766E` | Calm sage-teal secondary studio accent |

## Typography
- **Display Accent:** `Fraunces` (editorial warmth for hero headlines & studio greetings)
- **Headings:** `Plus Jakarta Sans` (friendly, crisp, organized section headings)
- **UI & Tabular Data:** `Inter` (`tabular-nums` on every INR amount, KPI, badge count, date, and chart axis)

## Spacing, Radius & Motion
- Card radius: `14px`, Modal radius: `14px`, Input/Button radius: `8px–9px`, Badge radius: `9999px`.
- Motion: Spring entrance (`220ms cubic-bezier(0.22, 1, 0.36, 1)`), fast exit (`140ms`), `prefers-reduced-motion` respected globally.
