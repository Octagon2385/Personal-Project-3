# Project instructions

@context.md
@memory.md

Read `docs/design.md` before changing a page. Its rules apply to every page.

## Commands

- Install: nothing to install. There is no build step and no dependencies.
- Run: `python -m http.server 8000`, then open <http://localhost:8000>.
- Test: `node --test` checks the shared data. Check pages in a browser at phone and desktop widths, with a keyboard, and with reduced motion on.

## Rules

- Keep code, dependencies and secrets inside this project folder.
- When a decision is made or a lesson learned, add it to `memory.md`.
- When the goal, stack or status changes, update `context.md`.
