# RC Capital — website & customer platform (first draft)

A clickable first draft of the public website, the customer web app and the admin panel.
It runs without a server-side backend: data is kept in the browser (localStorage) and
payments are simulated, so the whole experience can be reviewed before production development.

## Open it

Serve the folder with any static server (needed for fonts and clean URLs), for example:

```
python -m http.server 5510
```

Then open http://localhost:5510

| Page | What it is |
|---|---|
| `index.html` | Landing page: hero, services, store (9 tools), dashboard showcase, couples, 6 calculators, membership, why us, testimonials, about, blog, FAQ, booking |
| `services.html` | One section per service, each with an enquiry form and consultation booking |
| `app.html` | Customer web app: sign-up/login, couple households, 9 tools, checkout, subscriptions, invoices, reports |
| `app.html?demo=1` | Opens the demo couple household with 6 months of sample data |
| `admin.html` | Admin console (prototype login `admin@rccapital.in` / `admin123`) |
| `legal.html` | Privacy, terms, refunds, risk & regulatory disclosures, grievance redressal (draft for legal review) |
| `proposal.html` | Design structure, tech stack, timeline and cost estimates |

## Before launch — replace placeholders

- `js/data.js` → `RC.CONFIG`: WhatsApp number, phone, email, address, AMFI ARN, insurance licence
- `js/data.js` → `RC.TESTIMONIALS` are **sample** text: replace with real, consented reviews
- Prices for tools and plans in `js/data.js`
- `legal.html`: bracketed items, and review by legal/compliance

## Structure

```
css/base.css      design tokens + shared components
css/site.css      public website
css/app.css       customer app + admin
js/data.js        catalogue, services, plans, FAQ, blog seed
js/store.js       data layer (stand-in for the production API) + UI helpers
js/charts.js      dependency-free SVG charts
js/calc-engine.js  financial calculation engine (pure functions, no DOM)
js/calculators.js calculator interface (uses only RC.calc for numbers)
tests/            calculator tests, Python reference values and TEST-REPORT.md
js/previews.js    product dashboard illustrations
js/site.js        header, footer, guilloché pattern, shared behaviour
js/home.js        landing page
js/services.js    services page
js/app.js         customer web app
js/admin.js       admin console
```

## Calculators — accuracy tests

All calculator maths lives in `js/calc-engine.js`, separate from the interface. To check it:

```
node tests/run-tests.js
```

This compares every calculator with independent reference values (`tests/reference-values.json`,
produced by `python tests/reference_calcs.py` using 50-digit decimal arithmetic and month-by-month
simulation), checks edge cases and invalid inputs, and writes `tests/TEST-REPORT.md`. A calculator is
marked verified only when all its tests pass. Run it after any change to the engine.

The runner also writes `js/calc-verification.js` (pass counts plus a SHA-256 fingerprint of the engine).
Each calculator shows an "Accuracy verified" badge only when its tests passed **and** the engine the
page loads has that exact fingerprint, so editing the maths without re-running the tests hides the badge.

Direct links open a specific calculator: `index.html#calculators/sip` (also `lumpsum`, `emi`, `retire`,
`inflation`, `goal`, `home`).

CSS and JS links carry a `?v=` version tag. Change it in the HTML files when you deploy changes, so
browsers fetch the new files instead of a saved copy.
`tests/` is excluded from the Vercel deployment (`.vercelignore`).
