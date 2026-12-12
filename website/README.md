# Gevelcheck · website prototype

**Minor Digi · Casus 3 — prototype of the project website (compact revision v0.2)**

> ### Korte samenvatting in het Nederlands
>
> Deze map bevat het prototype van de **gevelcheck**: een korte vragenlijst over de
> gevelopbouw, de staat van de gevel en de gewenste maatregel, met daarna een
> **voorlopig** advies (mogelijk geschikt / nader onderzoek nodig / ongeschikt op
> basis van de beschikbare informatie).
>
> In deze versie is de website **compacter en overzichtelijker** gemaakt: kortere
> homepage, compactere vragenlijst, rustiger resultaatpagina en vereenvoudigde
> afbeeldingen zonder tekst in de tekening. De **adviesinhoud, de technische
> waarden en de huisstijl zijn niet inhoudelijk herzien**.
>
> Starten: `cd website && python -m http.server 8000` en open
> <http://localhost:8000>. Testen: `npm test`.
>
> **Publicatie is nog niet toegestaan** (zie sectie 5). Niets is gepusht,
> gemerged of gedeployed.

The rest of this document is written in English, as agreed for technical
documentation. All user-facing text in the website itself is Dutch.

---

## 1. Purpose of the website

The website helps homeowners understand how they can make their home more
sustainable **while taking structural safety into account**. It combines:

1. **an interactive assessment tool** — five short steps about the home, the
   facade build-up, the condition and the desired measure;
2. **a practical guide** — a preliminary suitability indication, the information
   that is still missing, candidate fixing methods, materials, installation
   points, maintenance, permit information and sources.

The project has **two workstreams** (`../plan.md`, `website.md`): this website and
the **modular facade connection**. They are not yet technically coupled.

---

## 2. Current functionality

| Area | Status |
| --- | --- |
| Compact homepage: purpose, one dominant action, three measures, workflow, background behind clearly labelled collapsibles | ✅ |
| Five-step questionnaire with progress, back/next, validation, conditional questions | ✅ |
| Short labels with a one-line help; longer explanation and illustrations behind "Wat betekent dit?" | ✅ |
| Summary step with "Aanpassen" per section and a direct "Naar overzicht" return while editing | ✅ |
| Preliminary assessment with three statuses, explained by the answers that mattered | ✅ |
| Result page: outcome + measure + essential warnings on top, grouped sections, collapsible sources | ✅ |
| Local-only optional photo upload with type/size/decode validation and a remove action | ✅ |
| Responsive layout for 320 / 390 / 768 / 1440 px without horizontal overflow | ✅ |
| Automated tests (assessment, photo, data, structure) | ✅ |
| Structural calculations or validated engineering values | ❌ by design (awaiting research) |
| Automatic photo analysis (VLM) | ❌ not in this version |
| Persistence between visits (accounts, storage) | ❌ not in this version |

---

## 3. Directory structure

```text
Minor-digi-casus-3/
├── README.md · plan.md · how-to-use-github.txt · als-we-tijd-over-hebben.md   (untouched)
├── cnc/ · verbinding/                                                       (untouched)
└── website/                          ← publish directory (when publishing is approved)
    ├── website.md                    original planning document (preserved)
    ├── README.md                     this document
    ├── index.html                    shell: header, three views, compact homepage, footer
    ├── .gitignore                    dependencies, caches and secrets
    ├── package.json                  no dependencies; type=module + test scripts
    ├── css/style.css                 styling; design tokens in :root
    ├── js/
    │   ├── app.js                    data loading, hash routing, state, skip link
    │   ├── questionnaire.js          steps, question types, validation, photo upload
    │   ├── assessment.js             pure assessment engine (no DOM)
    │   ├── results.js                renders the grouped result
    │   ├── data-utils.js             reading and resolving JSON data
    │   ├── photo.js                  pure photo validation rules (testable)
    │   └── dom.js                    small DOM helpers
    ├── data/
    │   ├── questions.json            questionnaire content (labels, help, explain)
    │   ├── materials.json            facade layers, insulation, backing materials
    │   └── recommendations.json      statuses, rules, reasons, warnings, measures
    ├── assets/
    │   ├── illustrations/            label-free SVG schematics (11 files)
    │   ├── icons/                    logo + favicon
    │   └── images/                   reserved for photos (see its README)
    └── tests/
        ├── assessment.test.js        behaviour of the assessment engine (19 tests)
        ├── photo.test.js             photo validation rules (11 tests)
        ├── data.test.js              data consistency, sources, compactness (20 tests)
        └── structure.test.js         paths, imports, assets, docs (16 tests)
```

---

## 4. Important files and the conventions behind them

### `index.html`
Single HTML shell with three views (`data-view="home"`, `"gevelcheck"`,
`"resultaten"`). The homepage is deliberately short: purpose → one dominant
action (`Start de gevelcheck`) → three measures → five-step workflow → collapsed
background. A visible prototype/safety notice stays above the fold; essential
safety information is **never** hidden behind a collapsible element.

### `js/app.js` — state and routing
Hash routing (`#home`, `#gevelcheck`, `#resultaten`), in-memory answers, and one
central `setAnswer()`:

- **every** answer change clears an earlier result (R03), including choosing a
  measure from a homepage card;
- the previous photo object URL is revoked when a photo is replaced or removed
  (R07);
- the skip link keeps the current view and moves focus to its heading (R09).

### `js/questionnaire.js`
Renders questions from `questions.json`:

- short `label`, one-line `help`, and an optional `explain` inside
  `<details><summary>Wat betekent dit?</summary>`;
- optional questions show "optioneel"; required questions carry
  `aria-required="true"` plus a visually hidden "(verplicht)" (R10);
- error states are removed as soon as the visitor answers (R10);
- after every step change the step title is scrolled into view below the sticky
  header, with `scroll-margin-top` as the CSS fallback (R08);
- the photo field validates type, size and decodability and offers
  "Foto verwijderen".

### `js/assessment.js` — unchanged advice engine
Pure function `assess(answers, data)`. **No rules, thresholds, weights or
capacities were changed in this revision.** Only the presentation around its
output changed. The engine still returns status, decisive rule, influence list,
missing information, flags and recommendation sections.

### `js/photo.js`
Pure validation: allowed types (JPG/PNG/WebP), maximum 8 MB, empty files, and
Dutch error messages. Decoding is verified in the browser with an `Image` probe.
Nothing is uploaded; the preview is a local `blob:` URL.

### `js/results.js`
Formats the result in a calmer order: outcome + measure + essential warnings +
actions, two key facts (weight and missing information), why-this-outcome,
"Bevestiging en materialen", "Onderhoud en vergunning", remaining warnings
(medium/info), disclaimers, and a collapsible source list.

### `data/questions.json` conventions

| Field | Purpose | Limit enforced by tests |
| --- | --- | --- |
| `label` | the question itself | ≤ 70 characters |
| `help` | one line of direct help | ≤ 120 characters |
| `explain` | background, shown in "Wat betekent dit?" | ≤ 400 characters |
| `illustration` + `illustrationCaption` | optional schematic | caption required |
| `showIf` | conditional question | target must exist |

### `assets/illustrations/`
Label-free SVG schematics: **no text inside the image**. All explanation lives
in HTML (`figcaption`, `figure-legend`), so it scales on mobile, can be zoomed,
translated or read by a screen reader. Every SVG has a `<title>`. Tests fail if a
`<text>` element or an unreferenced asset appears.

---

## 5. Running locally and publication status

### Run locally (required: the data is fetched as JSON)

```bash
cd Minor-digi-casus-3/website
python -m http.server 8000    # or: npm run serve
# alternative: npx serve .
```

Then open <http://localhost:8000>. No build step, no dependencies, no keys.

### Publication is not yet permitted (R13)

Deploying, publishing, pushing and merging are **not allowed at this stage of the
project**. There is intentionally:

- **no** Netlify configuration file in the repository;
- **no** continuous deployment, preview deployment or GitHub Actions workflow;
- **no** claim in this document that a branch or pull request is published.

When the project group and the client explicitly approve publication, the static
settings are: import the repository, leave the base directory empty, use **no
build command**, and set the publish directory to `website`. Every path in the
website is relative, so it also works on any other static host. Until that
approval, this README should not be used as a deployment instruction.

---

## 6. Adding questionnaire questions

Add an object to the `questions` array of a step in `data/questions.json`:

```json
{
  "id": "balconyAccess",
  "type": "radio",
  "required": false,
  "label": "Is er een bereikbare plek voor onderhoud?",
  "help": "Bijvoorbeeld vanaf de begane grond.",
  "explain": "Kortere of langere achtergrondinformatie, alleen zichtbaar als de bezoeker erom vraagt.",
  "options": [
    { "value": "yes", "label": "Ja" },
    { "value": "no", "label": "Nee" },
    { "value": "unknown", "label": "Ik weet het niet" }
  ]
}
```

Conventions:

- `id` unique and English; `label`, `help` and `explain` in Dutch and short.
- Types: `radio`, `checkboxes`, `select`, `text`, `textarea`, `number`, `file`.
- Technical questions always offer `"unknown"` ("Ik weet het niet").
- Reuse a list with `"optionsSource": "materials.backingMaterials"`.
- Conditional: `"showIf": { "question": "measure", "in": ["greenFacade"] }`.
- Do not put text inside SVG illustrations; use `illustrationCaption` and, for
  complex schematics, a `legend` array on the step.
- Run `npm test`; the data test checks ids, sources, caption and length limits.

---

## 7. Adding construction materials

Add an entry to the relevant list in `data/materials.json`:

```json
{
  "id": "steel-frame",
  "label": "Staalskeletbouw",
  "description": "Korte regel die naast het label verschijnt.",
  "note": "Technische toelichting voor het team (niet in de interface).",
  "engineeringAttention": "high",
  "requiredResearch": ["Profielafmetingen en staalkwaliteit vaststellen."],
  "maxAdditionalWeightKgPerM2": null,
  "validationStatus": "unvalidated"
}
```

Keep `description` short: it is rendered under the option label. Never fill in a
number for `maxAdditionalWeightKgPerM2` without documented, validated research —
the tests fail on any numeric value there.

---

## 8. Adding or changing assessment rules

Rules live in `data/recommendations.json` → `rules` (priority, `when`,
`status`, `reasonKey`, `answerIds`, `warnings`, `flags`). The rule with the lowest
priority number that has a `status` decides; rules with `"status": null` only add
warnings. Every `reasonKey` and warning key must exist in `reasons` / `warnings`.

**This revision did not change any rule, threshold, weight or warning text.**
Changes to the advisory model are explicitly out of scope until the client
provides input (see section 13).

---

## 9. Adding a new sustainability measure

1. Add an object to `measures` (label, summary, description, illustration,
   `maxAdditionalWeightKgPerM2: null`, `weightNote`, `fixingMethodIds`,
   `requiredMaterials`, installation, maintenance, permit, warnings, sources).
2. Add the SVG to `assets/illustrations/` (label-free, with `<title>`).
3. Add measure-specific questions with `showIf` on `measure`.
4. Add at least one rule so the engine can say something meaningful.
5. Run `npm test`.

Not implemented in this version: planters, water storage, green roofs, solar
panels, balcony solutions.

---

## 10. Tests

```bash
npm test                 # assessment + photo + data + structure
npm run test:assessment
npm run test:photo
npm run test:data
npm run test:structure
```

| Suite | Covers |
| --- | --- |
| `assessment.test.js` (19) | the three statuses, sunshade cantilever, unknown substrate, damage flag, no load-bearing layer, ETICS, green modules, empty answers, hidden follow-up answers, substrate-specific candidates, VvE, minor damage, permit verification, priority order, and a guard that no weight/capacity/specification is invented |
| `photo.test.js` (11) | allowed types, 8 MB limit and boundary, empty file, missing file, case-insensitive types, Dutch messages |
| `data.test.js` (20) | unique ids, resolvable option sources, valid `showIf`, traceable rules/reasons/warnings, null engineering values, **pinned repository source link (R11)**, short labels/help (compactness), caption or legend for every illustration, and no `<text>` labels inside SVGs |
| `structure.test.js` (16) | every local `href`/`src` exists, no absolute paths, module imports resolve, no third-party imports, **no unused assets**, alt text on every `<img>`, **no cropping CSS**, documentation present, **README publication block (R13)**, no TODO markers |

### Manual browser check (not automated here)

Automated browser scripting is not part of the repository, so verify once by hand
after a change of the interface:

1. Home → "Start de gevelcheck"; step 1 blocks an empty answer with a Dutch error.
2. Complete all five steps for each of the three measures.
3. Choose "Aanpassen" in the summary, change one answer, use "Naar overzicht".
4. On the result page: use "Antwoorden aanpassen" and "Opnieuw beginnen".
5. Pick another measure on the homepage and confirm the earlier result is gone.
6. Upload a photo (valid file, wrong type, > 8 MB), then "Foto verwijderen".
7. Keyboard only: Tab through the questionnaire, open a "Wat betekent dit?", and
   test "Direct naar de inhoud" on the questionnaire and on the result page.
8. Check 320 / 390 / 768 / 1440 px for horizontal scrolling.

---

## 11. Measured compactness (compact revision)

Same browser, same viewport, same answer set, measured on the rendered page in
an iframe whose height is smaller than the content (so `scrollHeight` equals the
content height). Values are reproducible with the manual check in section 10.

| Measurement | Before (v0.1) | After (v0.2) | Change |
| --- | --- | --- | --- |
| Homepage height, 390 px viewport | 6236 px | 3444 px | −45 % |
| Homepage height, 320 px viewport | 6729 px | 3499 px | −48 % |
| Homepage height, 768 px viewport | 4759 px | 2656 px | −44 % |
| Homepage height, 1440 px viewport | 3374 px | 1896 px | −44 % |
| Step "Gevelopbouw" form height, 390 px | 3922 px | 2768 px | −29 % |
| Step "Gevelopbouw" form height, 320 px | 4157 px | 3033 px | −27 % |
| Result content height, 390 px | not measured before | 4204 px | restructured, not comparable |

Additional measured facts:

- At 390 px the primary action is at y = 376 px and the hero illustration at
  y = 596 px: the action comes first, no large image has to be passed first.
- No horizontal overflow at 320 / 390 / 768 / 1440 px on the home, questionnaire
  and result views.
- Illustrated measure images now have 0 % aspect distortion (before: 44 % at
  390 px because of `object-fit: cover`).
- Text contrast: muted text 6.0:1, card text 8.4:1, warning notice 12.5:1
  (before: 4.28:1 for muted text, below AA).

The reductions come from removing repetition, showing explanations and
illustrations on request, and tightening the vertical rhythm. Text sizes,
palette and the 2.5 rem minimum option height were not reduced to reach these
numbers.

---

## 12. Known limitations

1. No structural calculation; unvalidated values stay `null` and are shown as
   "Nog niet vastgesteld".
2. No automated photo analysis; the photo is a local preview only.
3. No persistence: a refresh clears the answers (deliberate, no personal data).
4. Questionnaire content is not yet validated by a structural engineer.
5. Not coupled to the modular connection.
6. Permit information is generic and must be verified in the Omgevingsloket.
7. Three measures only; light facade elements only.
8. Modern browsers (ES modules, `fetch`, `<details>`, CSS custom properties).
9. Reloading on `#resultaten` returns to the questionnaire (no stored result).
10. Illustrations are simplified schematics: they show a principle, not one
    specific construction that is guaranteed to match a home.

---

## 13. Open review items (parked — waiting for client input)

This revision deliberately did **not** touch the advisory content. The following
points from the independent review remain open and need input from the client
before they can be addressed:

| Item | Status |
| --- | --- |
| R01 / R02 (outside this change) | open, not assessed here |
| R04 – R06, R12: substantive advisory problems (wording, judgement logic and the limits of what the tool may conclude) | open — needs client input on content and position |
| Weights, capacities and fixing specifications | open — needs structural research |
| Suitability criteria and damage thresholds | unchanged, awaiting the advisory revision |
| Brand, colour palette and typography | unchanged; client will provide direction |

Presentation-only improvements in this revision are **not** a solution to these
content questions.

---

## 14. Outstanding engineering research

- Pull-out and shear behaviour per substrate (concrete, solid and perforated
  brick, calcium silicate, aerated concrete, timber frame).
- Wind load on cantilevered sunshades, green facades and half-open screens.
- Wet weight of substrate, water storage and mature planting per m².
- Standoff mounting through external insulation (thermal bridge, watertightness,
  load transfer).
- Timber frame stud positions, sheeting type and capacity.
- Watertightness and corrosion class of the penetration detail.
- Fire behaviour of added materials (NEN 6068 context).
- Tolerance for DIY errors and repeated assembly.
- Municipal permit conditions and VvE situations.
- Mapping of each advice to a concrete rail/adapter/fixing set.

---

## 15. Assumptions in this revision

1. "Compact" means less repetition and better ordering — not smaller text or
   smaller click targets: type scale, palette and minimum option height are kept.
2. Explanations and illustrations are moved into `<details>` because they are
   background, while safety and limitations stay visible on the page.
3. Illustrations are simplified to label-free schematics; the readable
   explanation lives in HTML next to the figure.
4. Decorative step icons and the finish-type drawing were removed: they took
   space without adding understanding.
5. The internal research document is linked through a commit-pinned GitHub URL,
   because a relative link cannot work from the published website (R11).
6. The photo limit is 8 MB, validated client-side, documented here and in the
   questionnaire (no upload, no storage).
7. Publication settings are documented but explicitly not executed; nothing was
   pushed, merged or deployed.

---

## 16. Suggestions for future improvements

- Opt-in local persistence with a clear "verwijder mijn gegevens" action.
- A calculation module behind `assessment.js` that fills the same result shape.
- Vision-language model photo analysis as a *suggestion* the visitor confirms.
- Connection configurator linking advices to rail/adapter/fixing sets.
- Printable summary (print styles are already in the stylesheet).
- Additional measures once researched.
- Accessibility audit with a screen reader; contrast is now measured
  programmatically, but a manual pass is still recommended.

---

## 17. Changes in this revision

| File | Change |
| --- | --- |
| `index.html` | shorter homepage, one dominant CTA, compact workflow list, background in labelled collapsibles, visible safety notice |
| `css/style.css` | tighter spacing, compact question/option cards, `details` styling, grouped result layout, no image cropping (`object-fit: contain`), two text colours darkened for contrast |
| `js/app.js` | central `setAnswer()` that invalidates stale results (R03), photo URL cleanup (R07), skip-link handler (R09), edit-return flow |
| `js/questionnaire.js` | short labels + "Wat betekent dit?" details, optional markers, `aria-required`, error clearing (R10), scroll to step title (R08), photo validation + remove action (R07) |
| `js/results.js` | grouped, calmer presentation; essential warnings on top; sources and research collapsible; no change to content |
| `js/photo.js` | **new** pure validation module (R07) |
| `data/questions.json` | shorter labels, one-line help, `explain` fields, HTML legend for the layer schematic, photo limits; **same ids, options, types and conditions** |
| `data/materials.json` | shorter option descriptions; internal source link pinned to a commit (R11) |
| `data/recommendations.json` | only the source URL changed (R11); rules, reasons, warnings and measures untouched |
| `assets/illustrations/*` | rewritten as label-free schematics; `facade-finish.svg` removed |
| `assets/icons/step-*.svg` | removed (decorative, unused) |
| `tests/*` | new `photo.test.js`; extended data and structure tests (R14) |
| `package.json`, `README.md` | new test script, version 0.2.0, documentation of limits, publication block and parked review items |

`website.md`, `plan.md`, `README.md` (root), `cnc/` and `verbinding/` are
unchanged.
