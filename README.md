# OpenStack learning guide

An offline, interactive English guide to how an OpenStack cloud works. Open `index.html` (home: OpenStack overview and curriculum) or `neutron/index.html` (the Neutron guide) in a browser. No external runtime dependencies.

Published layout (GitHub Pages): `/openstack/` → `index.html`, `/openstack/neutron/` → `neutron/index.html`.

## Layout

| Path | Purpose |
|---|---|
| `index.html` | Home page: what OpenStack is, the architecture diagram, the example cloud and the curriculum. |
| `neutron/index.html` | The Neutron guide. Authoritative for its prose, CSS and page scripts. Also works as a standalone download. |
| `src/system.css` | Authoritative shared design system for both pages: tokens, fonts, base rules, controls, tables, figures and the diagram styles. See `design.md`. |
| `fonts/` | Hanken Grotesk, Newsreader and IBM Plex Mono (SIL Open Font License), served with the pages so they work offline. A standalone copy of a page falls back to system fonts. |
| `src/diagram-lib.js` | Authoritative diagram library: data models for the logical, physical, control-plane and sequence views, the renderer and the packet-walk engine `trace()`. |
| `neutron/diagrams/*.svg`, `cloud-overview.svg` | Standalone SVGs exported from the same models. |
| `tools/` | Build, export, test and screenshot scripts (Node 18+ and Google Chrome, no npm packages). |

## Commands

Run from the repository root.

```sh
node tools/build.mjs        # inline src/system.css and src/diagram-lib.js into index.html and neutron/index.html
node tools/export-svg.mjs   # regenerate the SVG files
node tools/test.mjs         # browser tests: home page, links, every scenario, direction and fault, invariants, phone width
node tools/screens.mjs screens 1280        # review screenshots into ./screens (ignored; use 390 for phone width)
```

Set `CHROME=/path/to/chrome` if `google-chrome` is not on the PATH.

## Publish

`.github/workflows/pages.yml` runs the test suite, then publishes `index.html`, `cloud-overview.svg`, `fonts/` and `neutron/` to GitHub Pages on every push to `main`. Nothing else in the repository is published. Enable it once in the repository settings: Pages → Source → GitHub Actions.

## Edit a diagram

Change the model in `src/diagram-lib.js` (`cloudModel`, `logicalModel`, `physModel`, `ctlModel`, `fwModel`) or a packet walk in `trace()`. Then run `build`, `export-svg` and `test`.
