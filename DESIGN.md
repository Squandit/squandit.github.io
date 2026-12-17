# Design

## What it is

Quinn's site (squandit.github.io). It's a home on the internet: who he is, projects, writing, and his setup. Readers are friends, people from GitHub/Discord, and anyone who finds his stuff. Only his first name and handle go on it. No city, school, age or real email.

## Direction: biro on printer paper

A quiet text page written in one blue ballpoint ink. One narrow column, small type, lots of empty paper. The personality lives in a few details, not the layout:

- the 3D ASCII squid on the home page, drawn like donut.c (turns to watch the cursor, tentacles sway, drag it to spin it)
- hand-drawn red biro underlines that draw in on link hover
- j / k keyboard navigation

**It must never be:** busy, themed (the orienteering map version was tried and rejected), dark-mode, a card grid, or a copy of nav's site.

## The squid (logo)

The mark is simple enough to draw by hand in 3 steps:

1. a pointy arch, closed flat at the bottom
2. two dots, low down near the flat bit
3. three squiggles hanging off the bottom (they never have to match)

Canonical geometry on a 32 grid, `viewBox="0 1 32 32"`:

- head `M9 20 C9 12 12 7 16 3 C20 7 23 12 23 20 Z`
- tentacles `M12 20 Q10 22.5 12 25 T12 30`, `M16 20 Q14 23 16 26 T16 31`, `M20 20 Q18 22.5 20 25 T20 30`
- eyes: dots at (13.5, 16.5) and (18.5, 16.5)

`static/squid.svg`, `static/favicon.svg` and `static/squid.js` all use these. Change them together.

Sizes: the ASCII `<squid-mark>` is for 240 px and up. It's a 3D model built from these paths (the arch spun into a head, the squiggles as tubes), sampled as points, z-buffered onto a character grid in Recursive with MONO on, and shaded like ink: lit side `.,:`, shadow and outline `#%`, eyes `@`. Head-on it's the logo. Below 240 px use the line SVG (stroke 2.5, or 3 at 16 px).

## Palette (light only)

| name  | hex       | role                                  |
|-------|-----------|---------------------------------------|
| paper | `#ECEEF2` | background: grey-blue, never plain white |
| ink   | `#1E3BB3` | all text, the squid, links (7.7:1 on paper) |
| muted | `#4E60A6` | secondary text (5:1 on paper)         |
| rule  | `#D3D8E6` | hairlines, if ever needed             |
| red   | `#C8282E` | the second biro: hover underlines and the "right now" circle only (4.8:1) |

No other colours. Hierarchy comes from weight and ink vs muted. Red is a pen mark, never text.

## Type

One family (Google Fonts):

- **Recursive** for everything. The name (`.name`) is Recursive at weight 1000, `CASL 1`, `clamp(64px, 8vw, 120px)`, tracked -0.04em: fat and chunky against the ASCII squid. (Shrikhand was tried for the name and dropped on 2026-12-17.) Everything else: Body 17 px / 1.6, `CASL 0` (linear). Small headings `CASL 1` (casual), weight 600–650. Small print 14 px muted.

Lowercase, casual copy. Swearing is fine.

## Space and layout

4 px base: 4, 8, 12, 16, 24, 32, 48, 64. Reading column is 560 px (480 on the home hero). Sections are 32 apart, paragraphs 16.

Home first screen (`.hero`): text and squid sit together as one centred group, like nav's site but mirrored: words on the left, the squid on the right at 90% of the screen height. The text column (min 360 px) shrinks before the squid does. Under 880 px the squid goes on top (320 px wide) and the text follows.

## Motion

- transforms about 0.2–0.4 s, pen strokes 0.7–0.8 s, `cubic-bezier(.16, 1, .3, 1)`
- with `prefers-reduced-motion`, the squid stops swaying (its eyes still follow) and underlines appear instantly
