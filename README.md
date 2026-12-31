# OpenStack learning guide

An offline, interactive English guide to how an OpenStack cloud works. Open `index.html` (home: OpenStack overview and curriculum) or one of the guides in a browser: `keystone/index.html`, `nova/index.html`, `placement/index.html`, `glance/index.html`, `neutron/index.html`, `cinder/index.html` and `octavia/index.html`. No external runtime dependencies.

Published layout (GitHub Pages): `/openstack/` → `index.html`, `/openstack/<guide>/` → `<guide>/index.html` for `keystone`, `nova`, `placement`, `glance`, `neutron`, `cinder` and `octavia`.

## Layout

| Path | Purpose |
|---|---|
| `index.html` | Home page: what OpenStack is, the architecture diagram, the example cloud and the curriculum. |
| `neutron/index.html` | The Neutron guide. Authoritative for its prose, page-only CSS and page scripts. Also works as a standalone download. |
| `keystone/`, `nova/`, `placement/`, `glance/`, `cinder/`, `octavia/` `index.html` | The Keystone, Nova, Placement, Glance, Cinder and Octavia guides. Authoritative for their prose, page-only CSS and page data (explorer walks, incidents, quiz). |
| `src/guide.css` | Authoritative layout for all guide pages: side index, chapters, figures, explorer, notes, tables, quiz, glossary and sources. |
| `src/guide.js` | Authoritative shared behaviour for every guide except Neutron: side index, chips, the request explorer, staged incidents, symptom finder, quiz, glossary and sources filter. |
| `src/flow.js` | Authoritative flow player: it turns the steps of a packet walk or a list of messages into smooth movement, draws it and owns the clock and controls. |
| `src/flow-neutron.js` | Neutron data for the flow player: the tables inside each bridge, the port-to-flows messages and the OVS and OVN comparison text. |
| `src/flow-create.js` | The server create request of the home page: messages, texts and guide links. |
| `src/walk-<guide>.js` | The moving messages of the request explorer, for every guide except Neutron: the place of each component, the phases, and the messages of each explorer step. |
| `src/models-<guide>.js` | Diagram models and sequence data for every guide except Neutron. `FIGURES` lists the figures that `export-svg` writes. |
| `src/system.css` | Authoritative shared design system for all pages: tokens, fonts, base rules, controls, tables, figures and the diagram styles. See `design.md`. |
| `fonts/` | Hanken Grotesk, Newsreader and IBM Plex Mono (SIL Open Font License), served with the pages so they work offline. A standalone copy of a page falls back to system fonts. |
| `src/diagram-lib.js` | Authoritative diagram library: data models for the logical, physical, control-plane and sequence views, the renderer and the packet-walk engine `trace()`. |
| `<guide>/diagrams/*.svg`, `cloud-overview.svg` | Standalone SVGs exported from the same models. |
| `tools/` | Build, export, test and screenshot scripts (Node 18+ and Google Chrome, no npm packages). |

## Commands

Run from the repository root.

```sh
node tools/build.mjs        # inline src/system.css, src/guide.css, src/diagram-lib.js, src/flow*.js, src/walk-*.js, src/models-*.js and src/guide.js into the pages (add a guide name to build one page)
node tools/export-svg.mjs   # regenerate the SVG files
node tools/test.mjs         # browser tests: home page, links, every Neutron scenario, direction and fault, every guide explorer path and fault, invariants, phone width
node tools/test-flow.mjs    # flow player checks without a browser
node tools/test-neutron-flow.mjs   # browser checks for the Neutron flow figures
node tools/test-home-flow.mjs      # browser checks for the create request on the home page
node tools/test-guide-flow.mjs nova  # the moving messages of the request explorer of one guide
node tools/test-figures.mjs          # one box style in every figure, at desktop and phone width
node tools/test-guides.mjs nova   # the generic guide checks for one guide
node tools/screens.mjs screens 1280        # review screenshots into ./screens (ignored; use 390 for phone width)
```

The parts do not depend on each other. To save time, run `test-flow.mjs`, `test-neutron-flow.mjs`, `test-home-flow.mjs`, `test-guide-flow.mjs`, `test-figures.mjs`, `test.mjs neutron home` and `test.mjs guides` at the same time.

Set `CHROME=/path/to/chrome` if `google-chrome` is not on the PATH.

## Publish

`.github/workflows/pages.yml` runs the test suite, then publishes `index.html`, `cloud-overview.svg`, `fonts/` and the `keystone/`, `nova/`, `placement/`, `glance/`, `neutron/`, `cinder/` and `octavia/` directories to GitHub Pages on every push to `main`. Nothing else in the repository is published. Enable it once in the repository settings: Pages → Source → GitHub Actions.

## Edit a diagram

Change the model in `src/diagram-lib.js` (`cloudModel`, `logicalModel`, `physModel`, `ctlModel`, `fwModel`), a packet walk in `trace()`, or a model in `src/models-<guide>.js`. Then run `build`, `export-svg` and `test`.

The moving figures use the same data. To change a packet path, change `trace()`. To change a bridge table or a port message, change `src/flow-neutron.js`. To change the create request on the home page, change `src/flow-create.js`. The request explorer of the other guides reads its steps from `walk()` (in the page, or in `src/models-<guide>.js` for Cinder, Glance and Octavia) and its messages from `src/walk-<guide>.js`. If you add, rename or remove a step, change the line of that step too. `test-guide-flow.mjs` reports a step without a line and a line without a step. Check table names and numbers against the sources named in these files.
