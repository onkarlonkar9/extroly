---
name: "Extroly — Local Plans & Communities"
description: "Warm, grounded, and trust-forward design system for Extroly's local activity discovery and community app in Pune."
---

## Overview

Extroly connects people in the same city around real-world, low-pressure plans—from sunrise breathwork in Koregaon Park to badminton doubles in Deccan Gymkhana. The interface feels airy, modern, and playful, inspired by flat-editorial illustration, overlapping rounded white sheets, and crisp ice-blue surfaces.

We pair a **Cobalt Blue** primary (`#0037B0` / `#1D4ED8`) with an **Ocean Teal** secondary (`#00677F`) on an airy **Ice Blue** canvas (`#F6FAFE`), using crisp `Sora` geometric headlines and legible `Instrument Sans` body copy.

## Colors

The palette anchors on a vibrant Cobalt Blue (`#0037B0` / `#1D4ED8`) for primary pill CTAs (`Join plan`, `Explore activities`), paired with Ocean Teal (`#00677F`) and soft Ice Blue (`#F0F4F8` / `#F6FAFE`) for illustrated hero banners, circular category icons, and list cards.

- **Primary:** Cobalt Blue for primary CTAs, active tabs, and interactive highlights.
- **Secondary:** Ocean Teal for illustrated scene accents, progress rings, and community badges.
- **Surfaces:** Crisp Ice Blue (`surface`) and pure white (`surface-container-lowest`) overlapping sheets, with soft tinted list cards (`surface-container-low`).

```yaml
colors:
  light:
    primary: "#0037B0"
    on-primary: "#FFFFFF"
    primary-container: "#1D4ED8"
    on-primary-container: "#CAD3FF"
    secondary: "#00677F"
    on-secondary: "#FFFFFF"
    secondary-container: "#8EE0FD"
    on-secondary-container: "#00647B"
    tertiary: "#7F2500"
    on-tertiary: "#FFFFFF"
    tertiary-container: "#A73400"
    on-tertiary-container: "#FFC9B7"
    error: "#BA1A1A"
    on-error: "#FFFFFF"
    error-container: "#FFDAD6"
    on-error-container: "#93000A"
    background: "#F6FAFE"
    on-background: "#171C1F"
    surface: "#F6FAFE"
    surface-dim: "#D6DADE"
    surface-bright: "#F6FAFE"
    surface-container-lowest: "#FFFFFF"
    surface-container-low: "#F0F4F8"
    surface-container: "#EAEEF2"
    surface-container-high: "#E4E9ED"
    surface-container-highest: "#DFE3E7"
    on-surface: "#171C1F"
    surface-variant: "#E0E1F4"
    on-surface-variant: "#434655"
    outline: "#747686"
    outline-variant: "#C4C5D7"
    inverse-surface: "#2C3134"
    inverse-on-surface: "#EDF1F5"
    inverse-primary: "#B7C4FF"
  dark:
    primary: "#B7C4FF"
    on-primary: "#002682"
    primary-container: "#1D4ED8"
    on-primary-container: "#CAD3FF"
    secondary: "#80D2EE"
    on-secondary: "#003543"
    secondary-container: "#01728B"
    on-secondary-container: "#C6EFFF"
    tertiary: "#FFB59C"
    on-tertiary: "#5C1900"
    tertiary-container: "#A73400"
    on-tertiary-container: "#FFC9B7"
    error: "#FFB4AB"
    on-error: "#690005"
    error-container: "#93000A"
    on-error-container: "#FFDAD6"
    background: "#0F1417"
    on-background: "#DFE3E7"
    surface: "#0F1417"
    surface-dim: "#0F1417"
    surface-bright: "#353A3D"
    surface-container-lowest: "#0A0F12"
    surface-container-low: "#171C1F"
    surface-container: "#1B2023"
    surface-container-high: "#262B2E"
    surface-container-highest: "#313539"
    on-surface: "#DFE3E7"
    surface-variant: "#434655"
    on-surface-variant: "#C4C5D7"
    outline: "#8E90A0"
    outline-variant: "#434655"
    inverse-surface: "#DFE3E7"
    inverse-on-surface: "#2C3134"
    inverse-primary: "#2151DA"
```

## Typography

**Sora** brings tight geometric energy to screen titles, section headers, and card titles. **Instrument Sans** handles all descriptions, metadata rows, and form labels with high legibility at small mobile sizes. **Space Mono** is reserved for tabular timestamps, spot counters (`4/10`), and distances (`1.2 km`).

```yaml
typography:
  display-lg:
    fontFamily: "Sora"
    fontSize: 36px
    fontWeight: 700
    lineHeight: 42px
    letterSpacing: -0.75px
  display-lg-mobile:
    fontFamily: "Sora"
    fontSize: 28px
    fontWeight: 700
    lineHeight: 34px
    letterSpacing: -0.5px
  headline-lg:
    fontFamily: "Sora"
    fontSize: 24px
    fontWeight: 700
    lineHeight: 30px
    letterSpacing: -0.4px
  headline-md:
    fontFamily: "Sora"
    fontSize: 20px
    fontWeight: 700
    lineHeight: 26px
    letterSpacing: -0.3px
  headline-sm:
    fontFamily: "Sora"
    fontSize: 17px
    fontWeight: 600
    lineHeight: 22px
    letterSpacing: -0.2px
  title-md:
    fontFamily: "Instrument Sans"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 22px
    letterSpacing: 0px
  title-sm:
    fontFamily: "Instrument Sans"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0px
  body-md:
    fontFamily: "Instrument Sans"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0px
  body-sm:
    fontFamily: "Instrument Sans"
    fontSize: 13px
    fontWeight: 400
    lineHeight: 18px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Instrument Sans"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 18px
    letterSpacing: 0.1px
  label-md:
    fontFamily: "Instrument Sans"
    fontSize: 12px
    fontWeight: 600
    lineHeight: 16px
    letterSpacing: 0.2px
  label-sm:
    fontFamily: "Instrument Sans"
    fontSize: 11px
    fontWeight: 500
    lineHeight: 14px
    letterSpacing: 0.3px
  mono-sm:
    fontFamily: "Space Mono"
    fontSize: 12px
    fontWeight: 400
    lineHeight: 16px
    letterSpacing: 0px
```

## Layout & Spacing

Mobile-first single-column **Fluid Grid** (`390px` baseline) with `16px` horizontal page margins and a strict `4px` / `8px` spacing rhythm. Cards use `16px` internal padding and `12px`–`16px` vertical gaps between siblings, while major sections are separated by `24px`–`32px`. Bottom navigation docks persistently with `80px` bottom clearance on scrollable main content.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 12px
  gutter-lg: 16px
  gutter-xl: 24px
  section: 32px
  page-margin: 16px
```

## Elevation & Depth

We use **Tonal Layers** paired with **Low-Contrast Outlines** (`1px solid` using `outline-variant` at subtle opacity) rather than heavy drop shadows. The warm Sand base (`light-surface`) sits beneath crisp white cards (`light-surface-container-lowest`), while secondary pills and metadata chips sit in `light-surface-container-low`. Sticky headers and the bottom navigation bar use clean solid surfaces with a `1px` hairline divider—no glassmorphic blur.

## Shapes

Friendly, tactile **Soft Pill & Layered Cards**: primary activity and community cards use `20px` corners (`rounded-xl`), inner media thumbnails step down to `14px` (`rounded-lg`), and all filter chips, badges, search bars, and primary buttons use full pill radii (`rounded-full`).

```yaml
rounded:
  sm: 8px
  DEFAULT: 12px
  md: 14px
  lg: 16px
  xl: 20px
  2xl: 28px
  full: 9999px
```

## Motion & Micro-interaction

Interactions feel immediate and tactile. Chip selections and button presses respond within `100ms` (`ease-out`), while view transitions and detail sheets enter smoothly over `220ms` with a decelerating curve. Only `transform`, `opacity`, and color properties animate.

```yaml
motion:
  state-change:
    duration: 100ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 220ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-exit:
    duration: 150ms
    delay: 0ms
    timingFunction: cubic-bezier(0.3, 0, 1, 1)
```

## Voice & Content Strategy

- **Tone of voice:** Warm, local, and direct—like a friend inviting you out in Pune. Avoid corporate buzzwords or robotic labels.
- **Capitalisation:** Sentence case for headings, buttons, and filter chips (`Good plans start close by`, `Free today`, `Join plan`). Proper nouns for Pune neighborhoods (`Koregaon Park`, `Baner`, `FC Road`).
- **Terminology:** Use **Plan** or **Activity** for individual meetups, **Community** for recurring groups, and **Host** for the organizer.
- **Button labels:** Action-oriented verb phrases (`Join plan`, `Explore activities`, `Create a plan`, `Join community`).
- **Numbers & dates:** 12-hour or clean 24-hour time (`6:30 AM`, `7:30 PM`), tabular spot counts (`6/10 going`), and short dates (`Sat, 28 Nov`).

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Avatar** → `@components/avatar.html` — `avatar-image`, `avatar-editable`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Chip** → `@components/chip.html` — `chip-action`, `chip-input`, `chip-with-icon`
- **Searchbar** → `@components/searchbar.html` — `searchbar-standard`, `searchbar-with-suggestions`
