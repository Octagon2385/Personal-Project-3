# Corvane: order to delivery

**Live site:** <https://octagon2385.github.io/Personal-Project-3/>

One made-up sales order held up by missing stock, shown two ways: as an SAP Fiori elements app and as a freestyle UI5 app. It covers Sales and Distribution (SD) and Materials Management (MM).

These are design mockups in plain HTML, CSS and JavaScript. They are not real UI5 apps, all the data is invented, and the project is not affiliated with SAP.

| Page | What it shows |
|---|---|
| `index.html` | The main page: follow the order through the pipes, then choose a site |
| `fiori-elements/index.html` | Order to Delivery: seven apps from sales order to payment, 73 extensions you can switch on and off, 67 annotations explained in place, and an X-ray mode |
| `freestyle/index.html` | Supply Live: a 3D supply map and warehouse where you solve the shortage by hand |

## The puzzle

Larkspur Hotels wants 60 espresso machines, 60 grinders and 120 filter kits in one delivery by Friday 22 October 2027. 42 grinders are missing, and the purchase order for them is late. Find the cheapest way to deliver on time.

## Setup

Nothing to install.

## Run

Open `index.html` in a browser, or serve the folder:

```
python -m http.server 8000
```

Then go to <http://localhost:8000>.

## Test

`node --test` checks the shared data.
