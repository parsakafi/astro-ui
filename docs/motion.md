# Motion

Motion in AstroUI is **CSS only**. No component ships an animation loop,
a pointer listener or a hydration directive to move something; motion is
`@keyframes`, a transition, or a scroll-driven timeline the browser
already renders. Components read the same motion tokens as color, so a
theme can calm or speed up the whole UI from one place.

## Tokens

Defined in `src/styles/tokens.css`. Components compose a duration with an
easing — `transition: color var(--ui-duration-fast)
var(--ui-ease-standard)` — instead of hard-coding milliseconds, so a theme
can retime the whole UI from one place. Override them on `:root`,
`[data-theme]` or a subtree; no component source change is needed.

| Token | Default | Use for |
| --- | --- | --- |
| `--ui-duration-fast` | 150ms | hover, press and focus colour changes |
| `--ui-duration-normal` | 250ms | the default transition |
| `--ui-duration-slow` | 400ms | larger surfaces and layout shifts |
| `--ui-duration-slower` | 650ms | entrances and long fades |
| `--ui-duration-spin` | 750ms | continuous rotation (spinners) |
| `--ui-duration-pulse` | 2s | ambient pulse (skeletons) |
| `--ui-duration-cycle` | 1.4s | indeterminate loops (progress, shimmer) |
| `--ui-duration-drift` | 3s | slow decorative rotation (avatar rings) |

Easings: `--ui-ease-standard` for default transitions,
`--ui-ease-emphasized` for entrances, `--ui-ease-out` for exits and
`--ui-ease-spring` for press/pop. `--ui-motion-stagger` (60ms) spaces a
list, `--ui-motion-delay` (300ms) delays hover-triggered surfaces, and
`--ui-motion-distance-*` set travel distance.

### Deprecated aliases

`--ui-transition-fast`, `--ui-transition-normal`, `--ui-transition-slow`
and `--ui-transition-delay` remain for one release (0.4.x) and resolve to
the tokens above; they are removed in 0.5.0. Replace
`var(--ui-transition-fast)` with
`var(--ui-duration-fast) var(--ui-ease-standard)`. Note
`--ui-transition-slow` now resolves to 400ms (was 350ms), and all three
use `--ui-ease-standard` instead of the browser's `ease`.

## Rules

1. **Content is never hidden for the sake of motion.** Animate `opacity`,
   `translate`, `scale` and `filter`; never `display`, `visibility` or
   `height` on content that has to be read. The markup is in the DOM,
   focusable and announced from the first byte, and it prints.
2. **Animate individual transform properties** (`translate`, `scale`,
   `rotate`) rather than `transform`, so a consumer's Tailwind or inline
   `transform` still applies.
3. **Reduced motion belongs to the component, not only to `base.css`.**
   `base.css` clamps durations globally but is optional; every animating
   component ships its own `prefers-reduced-motion` rule that lands on the
   final state.
4. **Entrances degrade to visible, and say what they are.**
   `Reveal trigger="view"` uses `animation-timeline: view()`; that is
   scroll-linked, not a one-shot trigger — progress follows the
   scrollbar, so it can rest mid-fade and it reverses on scroll back. The
   default `trigger="load"` is the one-shot entrance. Where scroll-driven
   animations are unsupported the view trigger keeps the document
   timeline, so the element reveals on load instead of waiting for a
   scroll that is never tracked.
5. **Auto-moving content is pausable or decorative.** WCAG 2.2.2 asks for
   a pause mechanism when content moves on its own for more than five
   seconds. `Marquee` ships one by default: a visible checkbox switch in
   the corner that sets `animation-play-state: paused` through `:has()` —
   no JavaScript, works with pointer, touch and keyboard, and the paused
   state survives the pointer leaving. `pauseOnHover` is an added
   convenience, not the compliance path (hover does not exist on touch).
   The switch is hidden under reduced motion, where the loop is already
   stopped and the strip becomes a scroll container.
6. **JS is not the motion engine.** Pointer-follow, springs and per-frame
   physics belong in an app island; the library exposes the static surface
   and the app owns the loop.
7. **Overlays animate in *and* out, and land instantly under reduced
   motion.** Dialog, AlertDialog, Sheet, Popover, Menu, HoverCard and
   Toast transition on the duration/ease tokens. Where `display`
   toggles (native dialogs, sheets, popovers, menus) the opening frame
   comes from `@starting-style` and `transition-behavior:
   allow-discrete` — plus the `overlay` property — keeps the element in
   the top layer until the exit finishes. HoverCard is hover-driven, so
   it transitions between states instead. Reduced motion disables the
   transitions rather than shortening them.

## Staggering a list

```astro
---
import { Reveal, Card } from "@parsakafi/astro-ui";
const items = ["One", "Two", "Three"];
---
{items.map((label, i) => (
  <Reveal animation="fade-up" delay={i * 60}>
    <Card size="sm"><p>{label}</p></Card>
  </Reveal>
))}
```

`delay` is milliseconds and composes with the duration tokens, so a theme
that shortens motion shortens the whole sequence.
