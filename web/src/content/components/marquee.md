---
slug: "marquee"
name: "Marquee"
description: >-
  Zero-JS infinite ticker for logo strips, tag rows and announcements.
category: data-display
importPath: "@parsakafi/astro-ui"
exportName: "Marquee"
js: false
since: "0.4.0"
isNew: true
related: ["badge", "reveal", "carousel"]
features:
  - "Fills its container, even as a flex or grid item"
  - "2–8 copies; one copy should be at least as wide as the strip"
  - "4 directions: left, right, up, down"
  - "Speed in seconds, gap scale, edge fade"
  - "Zero-JS pause switch (WCAG 2.2.2), plus optional pause-on-hover"
  - "Vertical strips are height-bounded (`height`, 10rem default)"
  - "Clones hidden from assistive tech and the tab order"
a11y:
  - "Every copy after the first is `aria-hidden` and `inert`: read once, and out of the tab order"
  - "The pause switch is a real checkbox: Space toggles it, the label is announced, and the paused state persists after the pointer leaves"
  - "`pauseOnHover` is an extra convenience; it is not the WCAG 2.2.2 control, because hover and focus do not exist on touch"
  - "Auto-moving content that lasts more than 5 seconds has a visible pause control by default (WCAG 2.2.2); the switch is hidden under reduced motion, where nothing moves"
  - "Reduced motion stops the animation, removes the clones and turns the strip into a scroll container"
usage: |-
  ---
  import { Marquee, Badge } from "@parsakafi/astro-ui";
  ---
  
  <Marquee ariaLabel="Featured tags">
    <Badge variant="soft">Astro</Badge>
    <Badge variant="soft">CSS</Badge>
    <Badge variant="soft">Tokens</Badge>
  </Marquee>
demoIds: ["basic", "edges", "vertical"]
props:
  - name: "direction"
    type: "\"left\" | \"right\" | \"up\" | \"down\""
    def: "\"left\""
    description: "Travel direction. Physical, so left/right do not mirror in RTL."
  - name: "speed"
    type: "number"
    def: "30"
    description: "Seconds for one copy's width; higher is slower."
  - name: "gap"
    type: "\"sm\" | \"md\" | \"lg\""
    def: "\"md\""
    description: "Space between the repeated items."
  - name: "pauseOnHover"
    type: "boolean"
    def: "false"
    description: "Pause while hovered or while focus is inside the strip. An extra convenience — the visible pause switch is the WCAG control."
  - name: "pauseControl"
    type: "boolean"
    def: "true"
    description: "Render the zero-JS pause switch. Keep it unless another visible control pauses the strip."
  - name: "pauseLabel"
    type: "string"
    def: "\"Pause animation\""
    description: "Accessible name for the pause switch."
  - name: "fade"
    type: "boolean"
    def: "false"
    description: "Soften both edges with a mask."
  - name: "height"
    type: "string"
    def: "\"10rem\""
    description: "Height of the vertical strip (any CSS length). Ignored for horizontal directions. Pass 100% to fill a sized parent."
  - name: "copies"
    type: "number"
    def: "2"
    description: "Copies of the slot to render (2–8). One copy should be at least as wide as the strip; raise it for short content."
  - name: "class"
    type: "string"
    def: "—"
    description: "Merged via cn(); Tailwind classes welcome."
  - name: "id"
    type: "string"
    def: "—"
    description: "Element id."
  - name: "ariaLabel"
    type: "string"
    def: "—"
    description: "Accessible name."
slots:
  - name: "default"
    description: "Content to repeat. Keep it id-free — it is emitted `copies` times."
faq:
  - q: "Why is my content in the DOM more than once?"
    a: "The loop needs copies to be seamless without JavaScript. Every copy after the first is aria-hidden and inert, so it is neither announced nor focusable, and reduced motion removes them. Avoid ids inside the slot because they appear once per copy."
  - q: "Why is there a blank band at the end of each loop?"
    a: "One copy is narrower than the strip, so it runs out before the loop restarts. Raise copies so that (copies − 1) × one copy's width covers the strip — for 300px of badges in a 700px strip, 4 copies. `copies` is capped at 8; past that, repeat the items in your data or widen the group."
  - q: "Can I put links or buttons inside?"
    a: "They work in the visible copy — the clone is inert — and the built-in pause switch stops the movement, so users can aim. Moving targets are still hard to hit: prefer non-essential content, and keep the pause switch (it is on by default)."
  - q: "How do users pause it?"
    a: "A visible pause switch ships by default — no JavaScript, no app wiring. It is a checkbox styled as a small round button in the corner; clicking/tapping it or pressing Space toggles `animation-play-state`, and the state survives the pointer leaving. Pass `pauseControl={false}` only when a different visible control pauses the strip. Under `prefers-reduced-motion: reduce` the switch is hidden because the loop is already stopped."
  - q: "How do I size the strip?"
    a: "Horizontally it fills its container and clips the track, so there is no width to set. Vertically it needs a bounded height: `height` defaults to 10rem, and one copy must be taller than that bound or raise `copies` — otherwise both copies show at once. Pass `height=\"100%\"` to fill a sized parent."
---

Marquee repeats its slotted content and loops it with a CSS animation. There is no JavaScript and no measurement: the strip fills its container, the track holds two or more identical copies and shifts by exactly one copy per loop. One copy should be at least as wide as the strip — when the content is narrower, raise `copies` (2–8) so the loop never runs out. The strip also renders a visible pause switch by default — a real checkbox that sets `animation-play-state: paused` through `:has()`, so users can stop the loop with a pointer, touch or the keyboard and no JavaScript runs. Choose a direction, a speed in seconds, an optional edge fade and pause-on-hover. Vertical strips are height-bounded by `height` (10rem by default), because an unbounded strip grows to both copies and reads as a doubled list. Every copy after the first is `aria-hidden` and `inert`, so assistive tech reads the content once and the tab order contains it once.
