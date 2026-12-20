# FrameBill Studio — Master Design System

Grounded in the installed `ui-ux-pro-max` skill (`Minimalism & Swiss Style` + `Data-Dense Dashboard` + `SaaS (General)` palette + `Minimal Swiss` Inter typography).

## Visual Direction
- **Tone:** Calm, trustworthy B2B SaaS operations console — crisp surfaces, 1px hairline borders, disciplined accent usage, zero glassmorphism bloat, zero neon/rainbow cards.
- **Default Theme:** Light mode (soft off-white canvas + deep navy sidebar).
- **Optional Theme:** Dark mode (toggled in topbar & Settings, persisted in `localStorage`, independently contrast-checked ≥ 4.5:1).

## Color Tokens

### Light Theme (Default)
| Token | Value | Usage |
|-------|-------|-------|
| `--bg-canvas` | `#F8FAFC` | Main app background |
| `--bg-surface` | `#FFFFFF` | Cards, modals, inputs, topbar |
| `--bg-subtle` | `#F1F5F9` | Table headers, hover rows, inset wells |
| `--border-default` | `#E2E8F0` | Hairline card/table/input borders |
| `--border-strong` | `#CBD5E1` | Focus-adjacent & secondary button borders |
| `--text-primary` | `#0F172A` | Headings, KPI values, primary labels |
| `--text-secondary` | `#475569` | Body copy, subtitles, metadata |
| `--text-muted` | `#64748B` | Captions, table headers, placeholders |
| `--sidebar-bg` | `#0F172A` | Deep navy fixed left navigation |
| `--sidebar-hover` | `#1E293B` | Sidebar item hover surface |
| `--sidebar-active` | `#2563EB` | Active route pill / indicator |
| `--accent-primary` | `#2563EB` | Primary CTA, links, focus ring |
| `--accent-primary-hover` | `#1D4ED8` | Primary hover |
| `--status-success` | `#15803D` / `#DCFCE7` | Paid, Published, Approved (≥4.5:1 text) |
| `--status-warning` | `#B45309` / `#FEF3C7` | Pending, Awaiting Approval, Revision |
| `--status-danger` | `#B91C1C` / `#FEE2E2` | Overdue, Cancelled, Destructive |
| `--status-info` | `#1D4ED8` / `#DBEAFE` | Editing, Scheduled, Sent |

### Dark Theme
| Token | Value | Usage |
|-------|-------|-------|
| `--bg-canvas` | `#0B1120` | Main canvas |
| `--bg-surface` | `#111827` | Cards & panels |
| `--bg-subtle` | `#1E293B` | Wells, table header, hover |
| `--border-default` | `#263244` | Dividers & card borders |
| `--text-primary` | `#F1F5F9` | Primary text |
| `--text-secondary` | `#CBD5E1` | Secondary text |
| `--text-muted` | `#94A3B8` | Muted labels (contrast verified on `#111827`) |
| `--sidebar-bg` | `#070C17` | Deepened navy sidebar |

## Typography
- **Font:** `Inter`, system-ui, `-apple-system`, sans-serif (`font-display: swap`).
- **Numeric rule:** `font-variant-numeric: tabular-nums` on every currency amount, KPI, badge count, date column, and chart axis.
- **Scale:**
  - Page Title: `20px / 600` (tracking `-0.02em`) — never giant hero headings
  - Section Heading: `15px / 600`
  - KPI Value: `24px / 600` (`tabular-nums`)
  - Body / Table Cell: `13.5px–14px / 400–500`
  - Caption / Meta / Table Header: `12px / 500–600`

## Spacing & Radius
- Base unit: `4px` / `8px` rhythm (`p-4`, `p-5`, `gap-4`, `gap-6`).
- Card radius: `10px` (`rounded-[10px]`), Input/Button radius: `8px`, Badge radius: `9999px` (pill).
- Elevation: flat `1px` border + ultra-subtle `shadow-xs` (`0 1px 2px rgba(15,23,42,0.04)`); modals use crisp `shadow-xl`.

## Accessibility & UX Rules (from UI/UX Pro Max)
- Minimum `4.5:1` contrast for all text; color is never the sole status indicator (always icon + text label or clear text badge).
- Visible `2px` focus rings (`focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2`).
- Icon-only buttons always carry `aria-label`; decorative Lucide icons beside visible text carry `aria-hidden="true"`.
- Modals trap focus appropriately, close on `Escape`, and restore trigger focus; forms keep visible `<label htmlFor>` elements and inline field errors.
- Respect `prefers-reduced-motion`; animate only `opacity` and `transform` (150–200ms ease-out).
- Minimum responsive width tested down to `375px` with zero horizontal page overflow.
