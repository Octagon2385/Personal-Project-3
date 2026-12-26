# Memory

Short, dated notes. Newest first. No passwords or keys.

## Decisions

- 2026-12-26: the Fiori elements site is for learning what is possible, so every app gets extensions and the Annotations tab lists the terms, including those SAP documents nowhere for Fiori elements.
- 2026-12-26: goods issue asks first when pieces are not picked yet. Picking is part of the delivery.
- 2026-12-26: the home page of the Fiori elements site follows SAP's My Home, because visitors who know SAP look for their apps there. X-ray marks which parts are standard and which are custom.
- 2026-12-26: a late delivery leaves the To-Dos once no sales order is waiting for it.
- 2026-12-26: liquid glass look for the main page only. The edge refraction runs in Chromium browsers; the others get a plain blur.
- 2026-12-25: portfolio piece, so visuals matter most, but the SD and MM terms and steps must be right.
- 2026-12-25: a new repo instead of adding to Personal Project 2, because the port has its own story and design.
- 2026-12-25: SD and MM share one story, a sales order held up by a late purchase order.
- 2026-12-25: the missing item is a bought-in grinder, so the story works without production planning (PP).

## Lessons

- 2026-12-26: a button inside a table row must stop its click, otherwise the row opens its page and closes the dialog.
- 2026-12-26: `.popin dl div` styled every nested div and squashed the small charts. Use child selectors around drawings.
- 2026-12-26: the page area of the Fiori elements site needs its own stacking level (`isolation` on `.stage`). Without it, sticky headers and X-ray numbers cover the side panel on screens narrower than 1200 pixels.
