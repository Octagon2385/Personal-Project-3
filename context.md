# Context

## Goal

A portfolio piece with design mockups for SAP SD and MM, reached from one main page: a Fiori elements site with as many extensions and annotations as possible, to learn what such an app can do, and a freestyle UI5 site. The full design is in `docs/design.md`.

## Stack

- HTML, CSS and JavaScript with no framework, dependencies or build step.
- Freestyle site: WebGL 2, with a flat 2D version as the fallback.
- Fonts: Anybody and Hanken Grotesk, stored in `shared/fonts` with their licences.

## Current status

All three pages are built and checked in Chrome. Not checked: Firefox, Safari, real phones, screen readers, sound, and the 3D view on a computer without a dedicated graphics card. The UI5 code samples have not been run in a real SAPUI5 app; the JSON samples of the home page were checked against SAP's manifest schema.

## Hosting

GitHub Pages, from `main` at the repo root: <https://octagon2385.github.io/Personal-Project-3/>. Every push updates the live site.

## Constraints

- Mockups only: nothing here is reusable UI5 code.
- The clock is fixed at Monday 11 October 2027, 08:15, so the story always lines up.
