# Design: OpenStack visual field guide

The locked system. Every Hallmark run reads this first and pages share it. Change it on purpose; the file is the rule.

## System
- Genre: editorial
- Shape of the first page: Index-First (`/`); each guide is a Long Document with a side index (`/keystone/`, `/nova/`, `/placement/`, `/glance/`, `/neutron/`, `/cinder/`, `/octavia/`). The guides share `src/guide.css`.
- Theme: Almanac
- Axes: mid/grotesk-sans/chromatic-magenta · posture: restrained

## Tokens
`src/system.css` is the source of truth. `node tools/build.mjs` inlines it into every page. The roles:
```css
:root {
  --color-paper: oklch(84% 0.012 245);  --color-paper-2: oklch(81% 0.012 245);  --color-paper-3: oklch(77% 0.012 245);
  --color-sheet: oklch(93.5% 0.008 245);  --color-sheet-2: oklch(90% 0.009 245);
  --color-ink: oklch(16% 0.020 245);  --color-ink-2: oklch(24% 0.018 245);  --color-muted: oklch(38% 0.016 245);
  --color-rule: oklch(73% 0.013 240);  --color-rule-2: oklch(32% 0.018 240);
  --color-accent: oklch(45% 0.180 350);  --color-accent-ink: oklch(97% 0.006 245);  --color-focus: oklch(46% 0.190 350);
  --color-on-ink: oklch(93.5% 0.008 245);  --color-accent-on-ink: oklch(80% 0.11 350);
  --font-display: "Hanken Grotesk", ui-sans-serif, system-ui, sans-serif;
  --font-body: "Newsreader", ui-serif, Georgia, serif;
  --font-outlier: "IBM Plex Mono", ui-monospace, monospace;   /* figures, addresses and code only */
  --radius-card: 0;  --radius-pill: 2px;  --rule-hair: 1px;  --rule-bar: 2px;  --shadow-card: none;
}
```
The diagram palette (`--net-lan1` and the other `--net-*` tokens) must match `NC` in `src/diagram-lib.js`. The spacing scale, the type scale, the easings and the durations are in `src/system.css`.

## Surfaces
- Figures and labs sit on the sheet (`--color-sheet`) under a 2px ink rule. Notes and hints are paper-2 wells. No cards, no shadows, square corners.
- At most two ink bands a page (the example cloud on `/`, the opening figure of each guide).
- Chapter numbers hang in the left margin beside the `h2` (`data-no`); never a label above a heading.

## Figures
One style for every illustration: box figures, maps, sequences and flow figures.
- Box: `--dg-node` fill, thin `--dg-line` border, 2px radius, name in Hanken 600 ink, second line small and muted. A host or a group is a `--dg-host` frame with the same border. No solid ink headers.
- Connector: a thin line with a small head. Between layers, a short line from box to box. A shared medium is a rounded `--color-sheet-2` bar.
- State: selected or active has a 2px magenta border (`.box.on`); failed, standby or missing has a dashed border and no fill (`.box.off`). Amber marks the current step on a map.
- Colour is only for a network or a message type, never for decoration: API violet, RPC and database slate (dashed and dotted in a sequence), data amber, LAN 1 blue, LAN 2 green. Packet headers show it as a 3px top line: outer slate, tunnel amber, inner blue.
- `tools/test-figures.mjs` checks the boxes.

## Controls
- Primary: magenta fill, `--color-accent-ink` text · 2px radius · 48px. One per page.
- Secondary: ink hairline outline, same radius and height.
- Toggles and chips: sheet fill, muted edge; pressed is ink fill with sheet text.

## Motion
- Character: still, except where motion explains a flow. In a flow figure, a packet or message moves along the path that it takes in OpenStack. No decorative motion.
- Outside flow figures, state changes only (hover tint, underline weight, 1px press).
- Under reduced motion, a flow moves from step to step without travel.

## Exports
`src/system.css` in this project. Tailwind, DTCG or shadcn blocks are added here on request.
