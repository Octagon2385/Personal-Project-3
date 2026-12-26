# Project instructions

@context.md
@memory.md

Read `docs/design.md` before changing a page. Its rules apply to every page.

## Commands

- Install: nothing to install. There is no build step and no dependencies.
- Run: `python -m http.server 8000`, then open <http://localhost:8000>.
- Test: `node --test` checks the shared data. Check pages in a browser at phone and desktop widths, with a keyboard, and with reduced motion on.

## Code layout

- `shared/`: `supply.js` (all the data and business rules), `brand.css` (fonts, colours, page transitions).
- `index.html` and `main/`: the main page. `flow.js` runs the order through the pipes, `tubes.js` shades the glass pipework, and `glass.css` with `lens.js` makes the glass surfaces. Add the class `glass` to an element to give it the look.
- `fiori-elements/`: Order to Delivery. The home page is in `js/home.js`, `js/todo.js` and `js/tiles.js`, with its X-ray texts in `js/home-parts.js`. The extension catalogue is in `js/extensions.js` and the `js/ext-*.js` files, and X-ray mode is in `js/xray.js`. The apps are defined in the `js/defs-*.js` files, `js/chain.js` holds picking, billing, payment and stock outlook, `js/annotations.js` writes the generated code, and `js/terms.js` is the list of annotations.
- `freestyle/`: Supply Live. `js/story.js` holds the shortage logic, `js/renderer.js` the WebGL view, `js/flat.js` the 2D fallback.
- Every page repeats the page transition rule inside its `<head>`, because Chrome can miss it in `brand.css`.

## Rules

- Keep code, dependencies and secrets inside this project folder.
- When a decision is made or a lesson learned, add it to `memory.md`.
- When the goal, stack or status changes, update `context.md`.
