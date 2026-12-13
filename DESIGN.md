# pocket Design System

## Identity
Quiet, friendly iOS utility apps: crisp flat surfaces on a soft grouped canvas, generous corners, hairline separators, and `ui-rounded` (SF Pro Rounded) for large titles and big numerals. No emoji icons, no grey bordered boxes, no gradients. Light and dark modes are both first-class (`color-scheme: light dark`, >= 4.5:1 body contrast).

## Tokens (`<style id="base">`)
| Group | Token | Light | Dark | Role |
|---|---|---|---|---|
| Canvas | `--bg` | `#FFFFFF` | `#0C0C0E` | Plain full-bleed page bg |
| Canvas | `--bg-grouped` | `#F2F2F7` | `#0C0C0E` | Grouped-list page bg (default `body`) |
| Surface | `--surface` | `#FFFFFF` | `#1A1A1E` | Cards, grouped lists, sheets |
| Surface | `--surface-raised` | `#E9E9EF` | `#26262C` | Secondary buttons, tracks, inputs |
| Line | `--separator` | `rgba(20,20,23,.11)` | `rgba(245,245,247,.12)` | 0.5px hairlines |
| Ink | `--text` / `--text-2` / `--text-3` | `#141417` / `#585862` / `#6C6C75` | `#F5F5F7` / `#A0A0AB` / `#8C8C98` | Primary / secondary / tertiary |
| Accent | `--accent` / `--on-accent` / `--accent-tint` | per `data-app` | per `data-app` | Brand colour, text on accent, alpha wash |
| Status | `--good` / `--warn` / `--bad` | `#128347` / `#AD5800` / `#D92D20` | `#34D399` / `#FBBF24` / `#FF5C54` | Positive, caution, error/destructive |
| Radius | `--r-sm` / `--r-md` / `--r-lg` | `10px` / `16px` / `24px` | same | Controls / cards / sheets & pads |
| Space | `--s-1` `--s-2` `--s-3` `--s-4` `--s-5` `--s-6` `--s-8` | `4 8 12 16 20 24 32px` | same | 4-pt spacing grid |
| Type | `--fs-13` `15` `17` `20` `28` `34` | `13 15 17 20 28 34px` | same | iOS type scale; `--font` & `--font-round` |
| FX | `--shadow` / `--dur` / `--ease` | soft drop / `180ms` / ease-out | deeper drop / same | Elevation & native motion |

**Per-app accents (`<html data-app="...">`):**
- `gym`: `#FF5A3C` (light & dark)
- `subway`: `#2F6BFF` (light) / `#5286FF` (dark)
- `tuner`: `#12B76A` (light) / `#26CF7E` (dark, `--on-accent: #052214`)
- `clock`: `#7C5CFF` (light) / `#967DFF` (dark)
- `bikes`: `#0A9BD6` (light) / `#2CB5EC` (dark, `--on-accent: #041D29`)
- `index`: `var(--text)`
- `outbox`: `#D6336C` (light) / `#FF6B9D` (dark, `--on-accent: #2A0614`) — used by the separate Outbox app

## Components (class names in `<style id="base">`)
- **Shell & header**: `.page` (540px centered, 4-edge safe-area padding), `.hdr`, `.hdr-text`, `.title` / `.hdr h1` (34px rounded bold), `.sub`, `.sec-label`, `.num` (rounded tabular numerals), `svg.ico` (20px stroke-2 round-cap icon).
- **Cards & grouped lists**: `.card`, `.group`, `.row` (with `a.row` / `button.row` press states and inset 0.5px hairlines), `.row-body`, `.row-title`, `.row-sub`, `.chev`.
- **Segmented control**: `.seg` containing `<button aria-pressed="true|false">` (or `aria-selected`).
- **Buttons**: `.btn` + `.btn-primary` | `.btn-secondary` | `.btn-destructive` | `.btn-ghost`, modifiers `.btn-sm`, `.btn-block`.
- **Inputs & steppers**: `.input` (>= 16px, stops iOS zoom); `.stepper` > `.stepper-btn` + `.stepper-field` (`input` + `.stepper-unit`) + `.stepper-btn`.
- **Feedback & empty states**: `.status` (`.is-good`, `.is-warn`, `.is-bad`), `.banner` (`role="alert"`, collapses when empty), `.toast` (`.is-open`), `.empty` (`.empty-ico`, `h2`, `p`, `.btn`).
- **Bottom sheet**: `<dialog class="sheet">` with `.sheet-handle`, `.sheet-title`, `.sheet-sub`, `.sheet-actions`.

## Do / Don't
- **Do** keep `<style id="base">` byte-identical across all 6 HTML files; put page CSS in a second plain `<style>` block after it.
- **Do** keep every tappable target >= 44×44 CSS px, inputs >= 16px, and safe-area insets on every touching edge.
- **Do** pair empty states with a friendly headline, one help line, and a primary action.
- **Do** use small inline SVGs (`class="ico"`, stroke 2, round caps, `currentColor`) sparingly when an icon helps scanning.
- **Don't** use emoji as icons/decoration, default grey bordered boxes, gradients, web fonts, or `transition: all`.
- **Don't** touch `<script id="logic">`, storage keys, data shapes, feed URLs, or the service-worker registration line.

## Applying to another page
1. Add `data-app="subway|tuner|clock|bikes"` on `<html>`.
2. Replace the single `<meta name="theme-color">` with the two light/dark metas (`#F2F2F7` light, `#0C0C0E` dark; or `#FFFFFF` light if `body` uses `--bg`).
3. Copy `<style id="base">…</style>` verbatim from `index.html` as the first `<style>` in `<head>`.
4. Put page-only layout styles in a second `<style>` block (full-screen pages like `tuner`/`clock` can omit `.page` and style `body` directly with safe-area padding).
5. Swap markup to base components (`.hdr`, `.seg`, `.group`/`.row`, `.card`, `.btn`, `.input`, `.status`, `.empty`, `.sheet`) while keeping all IDs, ARIA roles, and `<script id="logic">` intact.
6. Run `node test.mjs` and confirm both light and dark modes at 375px width.
