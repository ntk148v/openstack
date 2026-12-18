# OpenStack learning guide

The current deliverable is `neutron.html`, a standalone, offline English guide to OpenStack Neutron. Open it in a browser. It has no external runtime dependencies.

## Layout

| Path | Purpose |
|---|---|
| `neutron.html` | The guide. Authoritative for prose, CSS and page scripts. |
| `src/diagram-lib.js` | Authoritative diagram library: data models for the logical, physical, control-plane and sequence views, the renderer and the packet-walk engine `trace()`. |
| `diagrams/*.svg` | Standalone SVGs exported from the same models. |
| `docs/` | Audit, test report, backlog and before/after screenshots. |
| `tools/` | Build, export, test and screenshot scripts (Node 18+ and Google Chrome, no npm packages). |

## Commands

Run from the repository root.

```sh
node tools/build.mjs        # inline src/diagram-lib.js into neutron.html (run after editing the library)
node tools/export-svg.mjs   # regenerate diagrams/*.svg
node tools/test.mjs         # browser test suite: links, every scenario, direction and fault, invariants, phone width
node tools/screens.mjs docs/screens 1280   # review screenshots (use 390 for phone width)
```

Set `CHROME=/path/to/chrome` if `google-chrome` is not on the PATH.

## Publish

`.github/workflows/pages.yml` runs the test suite, then publishes `neutron.html` (also as `index.html`) and `diagrams/` to GitHub Pages on every push to `main`. Nothing else in the repository is published. Enable it once in the repository settings: Pages → Source → GitHub Actions.

## Edit a diagram

Change the model in `src/diagram-lib.js` (`logicalModel`, `physModel`, `ctlModel`, `fwModel`) or a packet walk in `trace()`. Then run `build`, `export-svg` and `test`.
