# Design system — "Swahili coast"

Warm terracotta, sand and deep-brown tones inspired by the Kenyan coast, in light and dark themes. All tokens live in [`src/index.css`](../src/index.css).

## Colour

### The one rule: write dark-first

Pages use the `surface` scale as if the background were dark: `bg-surface-950` for the page, `bg-surface-900` for cards, `border-surface-800`, `text-surface-100` for body text, `text-surface-400/500` for secondary text. In light mode the scale **flips** (950 becomes cream, 100 becomes deep brown), so the same classes work in both themes.

- ✅ `className="bg-surface-900 text-surface-100 border-surface-800"`
- ❌ `className="bg-white dark:bg-surface-900"`: don't pair `dark:` variants on theme scales
- ❌ `text-white` on a surface: it disappears in light mode. Use `text-surface-100`. Keep `text-white` only on photos and on `bg-privium-500` fills.

### Tokens

| Token | Light | Dark | Use |
|---|---|---|---|
| `surface-950` | `#f8f2ea` | `#15100c` | Page background |
| `surface-900` | `#fffdf9` | `#1d1712` | Cards, sidebar, inputs |
| `surface-800` | `#ebe0d2` | `#2b231c` | Borders, hover fills |
| `surface-500` | `#6e5c4b` | `#a08c79` | Muted text (AA on 950 and 900) |
| `surface-400` | `#57483b` | `#bfae9c` | Secondary text |
| `surface-100` | `#22190f` | `#f6efe7` | Body text, headings |
| `privium-300/400` | `#9a3412` / `#a3360a` | `#fdc9a6` / `#f59e6b` | Accent **text** and icons |
| `privium-500` | `#c2410c` | `#c2410c` | Primary fills with white text (5.2:1) |
| `privium-600` | `#a3360a` | `#a3360a` | Hover on fills |
| `ocean-400/500` | `#0f766e` / `#0d9488` | `#5eead4` / `#14b8a6` | Secondary accent, charts |
| `success` | `#047857` | `#6ee7a8` | Positive text, `bg-success/10` chips |
| `warning` | `#92400e` | `#fcd34d` | Caution text and banners |
| `danger` | `#b91c1c` | `#fca5a5` | Errors, destructive actions |
| `info` | `#1d4ed8` | `#93c5fd` | Informational text |
| `accent` | `#b45309` | `#fbbf24` | Amber highlights, gradient stop |

`blockacre-*` is an alias of `privium-*`. Semantic tokens (`bg-background`, `text-foreground`, `bg-card`, `bg-muted`, `border-border`, `text-muted-foreground`, `bg-primary`, `ring`) follow the theme too.

Chart colours (`src/hooks/use-dashboard.ts`): operating `#c2410c`, reserve `#d97706`, payroll `#0d9488`, treasury `#9f1239`, other `#8a7766`.

Don't use fixed Tailwind hues (`emerald-500`, `blue-400` …) for text: they don't flip and usually fail contrast in one theme.

## Typography

| Role | Font | Notes |
|---|---|---|
| Body, UI | Inter Variable | `font-sans` |
| Page and section titles (`h1`, `h2`) | Fraunces Variable | Applied automatically; opt in elsewhere with `font-display` |
| Card titles | Inter (semibold) | `CardTitle` renders an `h2` with `font-sans` |
| Numbers, addresses | system mono | `font-mono`; long hashes wrap instead of overflowing |

## Photos

`<PropertyPhoto property={p} />` (`src/components/property-photo.tsx`):

- Loads the listing's Unsplash photo with `srcset` (400–1600 px) and `sizes`; `loading="lazy"` unless `priority`.
- Paints the listing's warm gradient first, fades the photo in, and keeps the gradient if the photo fails (offline, blocked).
- Children are drawn over a warm scrim (`.photo-scrim`) so white text stays readable.
- `showCredit` adds "Illustrative photo · Photographer / Unsplash" with links.

Photos are representative coastal views, not the listed sites; the landing page says so. To change one, edit `photo` in `src/lib/properties.ts` (`unsplashId`, `alt`, `credit`, `creditUrl`). Always write a real `alt` describing the picture.

## Layout and responsiveness

- Content width `max-w-7xl` with `px-4 sm:px-6 lg:px-8`; the property page uses `max-w-5xl`.
- Breakpoints: Tailwind defaults (`sm` 640, `md` 768, `lg` 1024, `xl` 1280). Sidebar is a drawer below `lg`, collapsible (remembered) above.
- Grids start at one column and add columns at `sm`/`md`/`lg`. Tables scroll horizontally inside their card on small screens.
- Header controls shrink on phones: the wallet button becomes icon-only, secondary labels hide.
- Verified at 320, 375, 768, 1024 and 1440 px with no horizontal overflow.

## Accessibility (WCAG 2.1 AA)

Built in:
- **Skip link** to `#main` on every page (visible on keyboard focus).
- **Landmarks**: `header`, `nav` (labelled), `main`, `footer`; one `h1` per page and no skipped heading levels.
- **Focus**: a 2px terracotta `:focus-visible` outline everywhere; hover-only controls also appear on focus.
- **Mobile menu**: a real dialog (`role="dialog"`, `aria-modal`), focus moves in and is trapped, Escape closes, focus returns, page behind doesn't scroll; closes on navigation. The menu button has `aria-expanded`.
- **Names**: icon-only buttons have `aria-label`s; decorative icons are `aria-hidden`; form inputs have labels.
- **Contrast**: every text token pairing ≥ 4.5:1 in both themes; white on `privium-500` is 5.2:1.
- **Motion**: `prefers-reduced-motion` turns off animations and smooth scrolling.
- **Theme**: follows the device's light/dark setting until the user picks one; no flash on load.
- **Links vs buttons**: navigation uses `<Link className={buttonVariants(…)}>`, never a `<button>` inside a link.

## Checking your work

1. `npm run build && npm run preview`
2. Check both themes (header toggle) at 320 px and 1440 px.
3. Run axe in the browser (axe DevTools extension), or script it with Playwright + `axe-core` as done for this redesign: WCAG 2a/2aa/21a/21aa + best-practice on every route, both themes, mobile and desktop. Target: zero violations.
4. Tab through the page: every control reachable, focus always visible, Escape closes dialogs.
