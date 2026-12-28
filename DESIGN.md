# Design

## What it is

Quinn's site (squandit.github.io). It's a home on the internet: who he is, projects, writing, and his setup. Readers are friends, people from GitHub/Discord, and anyone who finds his stuff. Only his first name and handle go on it. No city, school, age or real email.

## Direction: biro on printer paper

A quiet text page written in one blue ballpoint ink. One narrow column, small type, lots of empty paper. The personality lives in a few details, not the layout:

- the halftone squid on the home page (tentacles sway, eyes follow the cursor). It has faces (added 2026-12-19, after Cassie Evans' portrait): it blinks every few seconds, squints `-_-` at a hovered or focused link and looks at it on j/k, blinks when poked, and three quick pokes give it a fright (wide eyes, a jump, flailing tentacles). The eyes are capsules, so dot, squint and shut morph in the same halftone. It fires `squid:poke` / `squid:startle` for sounds. ASCII versions, flat and 3D, were tried on 2026-12-17 and rejected: keep the dots
- hand-drawn navy biro underlines that draw in on link hover
- j / k keyboard navigation
- the setup page's desk: a biro line drawing of the real setup (pc through its glass panel, both screens, keyboard, mouse, headphones). Every part is clickable; the picked one gets the same biro loop as "right now" and its specs show beside the drawing. Shadows are diagonal hatching, and a light turbulence filter gives lines a pen wobble. Keep it to ink, muted and mark like everything else
- the projects page is a sketchbook page, wider (760 px): every project has a biro sketch (`templates/sketches/<slug>.svg`, same pen filter and hatching as the desk) beside its text, and the rows swap sides going down. Sketches draw in as they scroll into view; hovering a project lifts its sketch and the ink goes navy. The "right now" project's progress is an orienteering course (start triangle, numbered controls, finish double circle), solid up to where it's at and dashed after, set by `course` and `at` in its front matter. Under it, "other projects" (no `now`, no `claude` in the front matter) and then "made with claude". A new project needs a sketch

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

Sizes: the halftone `<squid-mark>` is for 120 px and up. Below that use the line SVG (stroke 2.5, or 3 at 16 px).

## Palette (light only)

| name  | hex       | role                                  |
|-------|-----------|---------------------------------------|
| paper | `#ECEEF2` | background: grey-blue, never plain white |
| ink   | `#1E3BB3` | all text, the squid, links (7.7:1 on paper) |
| muted | `#4E60A6` | secondary text (5:1 on paper)         |
| rule  | `#D3D8E6` | hairlines, if ever needed             |
| mark  | `#0C1C6B` | a darker navy biro: hover underlines and the "right now" circle only (red was tried and dropped) |

No other colours. Hierarchy comes from weight and ink vs muted. Mark is a pen mark, never text.

## Type

One family (Google Fonts):

- **Recursive** for everything, the name included (for now). The name (`.name`) is weight 700, `CASL 0`, `clamp(64px, 8vw, 120px)`, tracked -0.03em. Tried and dropped on 2026-12-17: Shrikhand, Recursive 1000 casual, and two boards of display faces (caveat, unbounded, syne, bricolage, pixelify, fraunces, rubik, dm serif, outfit). Everything else: Body 17 px / 1.6, `CASL 0` (linear). Small headings `CASL 1` (casual), weight 600–650. Small print 14 px muted.

Inner pages use one scale so headings never blend into body text (added 2026-12-18, after the projects and writing pages read as one flat block):

| size | used for |
|------|----------|
| 40 px, 700 | the page title (`.head h1`), description muted under it |
| 32–36 px, 700 | the one featured thing: the "right now" project, a picked setup part, a post title |
| 24 px, 700 | section heads ("made with claude") |
| 20 px, 650 | list item names (projects, devlog titles) and the featured lede |
| 17 px | body |
| 14–16 px | what describes a name, dates, urls: always muted |

Names are ink, anything describing them is muted. Headings use `CASL 1`.

Lowercase, casual copy. Swearing is fine.

## Space and layout

4 px base: 4, 8, 12, 16, 24, 32, 48, 64. Reading column is 560 px (480 on the home hero). Sections are 32 apart, paragraphs 16.

Home first screen (`.hero`): text and squid sit together as one centred group, like nav's site but mirrored: words on the left, the squid on the right at 90% of the screen height. The text column (min 360 px) shrinks before the squid does. Under 880 px the squid goes on top (320 px wide) and the text follows.

## Motion

- transforms about 0.2–0.4 s, pen strokes 0.7–0.8 s, `cubic-bezier(.16, 1, .3, 1)`
- with `prefers-reduced-motion`, the squid stops swaying (its eyes still follow) and underlines appear instantly

## Sound

Added 2026-12-19 (`static/sounds.js`), after Josh Comeau's like button. All synthesized with WebAudio, no files, each play nudged a little in pitch and volume so it never repeats exactly. Quiet, like a pen on a desk:

- links and buttons: a biro click, a tick on press and a lower tack on release
- hovering something whose underline draws in: a soft pen scratch about as long as the stroke
- j / k / tab: a tick a semitone higher per link down the page
- the squid: a bloop when poked (higher each poke), a squeak and a splash of bubbles on a fright

Nothing plays before the first click or key (browsers block it anyway). `m` or the word "sound" (bottom right, end of the page on phones) mutes it, struck out in biro when off, and the choice is remembered.
