# Test report: session 1

Date: 2026-12-18. Environment: Linux, Node 24, Google Chrome headless (CDP), no network access at runtime.

## Automated (`node tools/test.mjs`)

Result: **895 passed, 0 failed** (after the home page was added).

Coverage:
- Offline: no external scripts, stylesheets or images.
- All internal `#` links resolve. Element IDs are unique. The required anchors exist (`#basic #architecture #ovs #traffic #trouble #ovn #pipeline` and the new sections).
- Every deployment × connection × direction × available fault (114 combinations) is driven through the real UI. Each one renders one badge per hop. Healthy paths end at an endpoint. Faulted paths stop and name the last confirmed hop. A tunnel loss is drawn as an uncertain span.
- Invariants: the underlay never changes inner TTL or MAC. Same-host L2 uses no tunnel. Cross-host L2 uses one tunnel and keeps MAC and TTL. Routed paths decrement TTL once. OVS centralized uses two tunnel legs for routed traffic, including same host. DVR and OVN same-host routing uses none. Provider VLAN uses no overlay and no Neutron router. SNAT creates 203.0.113.2:62001, and the reply restores 10.10.1.11:51000. Inbound FIP lands on the correct uplink for each design. DVR SNAT routes twice on the request and once on the reply. The OVN path never uses br-tun or qrouter. Request and reply use the same layout.
- Figures and interactions: logical path highlight, physical path and summary, the deep link to the explorer, control-plane switch, firewall and sequence figures, glossary search, quiz feedback, staged incident to its conclusion, keyboard selection of a hop.
- Home page: the architecture diagram renders, the data-plane view mutes the control plane, anchors and local links resolve, no errors, no phone overflow. The Neutron page links back to the home page.
- Phone (390 px): no page-level horizontal overflow. The explorer follows the packet with a focused host view.

## Manual visual inspection

Screenshots at 1280 px and 390 px are in `docs/screens/` (`before-*` and `after-*`). Problems found and fixed during inspection: CSS overrode SVG text anchors, the CSS fill hid the badge colors, arrowheads scaled with the stroke width, path segments along a bridge between hops were lost, control-plane connectors crossed boxes or ended in whitespace, a sequence label was clipped, the phone init order unchecked "Follow the packet", and the phone logical view was unreadable (now cropped to the path).

The HANDOFF section 5 questions were checked against the figures with the prose hidden:
- LAN 1 attachments and gateway: visible in the logical view. A → B stays on LAN 1. A → C passes R1 and R2.
- Cross-host frame: br-int → patch → br-tun → vxlan port → eth1 → underlay → remote eth1 → br-tun → br-int, with the outer IP pair and key in the inspector. The router hop shows the changed MAC and TTL.
- Centralized same-host routing leaves the host twice. Distributed routing stays local.
- FIP public attachment per design versus the shared SNAT path: shown by the Inbound FIP and Shared SNAT chips.
- Reply keeps the layout and shows the restored port 51000. Under a fault, the hop list marks the last confirmed hop.

## Limits

The animation and invariants validate the teaching model, not a real OpenStack deployment. Screen-reader output was not tested with a real screen reader. Print layout was not re-checked.
