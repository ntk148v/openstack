# Session 1 audit: Neutron guide

Target release: OpenStack 2026.1 (Gazpacho), maintained SLURP. Checked against releases.openstack.org and the 2026.1 Neutron admin pages on 2026-12-18. The `references/` bundle (before.webp, Neutron-Topology.svg) was not in the repository. The redesign follows the description in HANDOFF.md.

## Baseline (before)

What worked: the 8 connection scenarios, 4 deployments, request and reply, faults, glossary search, quiz, troubleshooting selector, deep links. All were kept.

Problems found:

| Area | Problem |
|---|---|
| Logical topology | Full-width pastel rows. A and B merged into one box. R drawn as three separate devices (R, R1, R2). No visible L2 networks, so the reader could not see which interfaces share a network. |
| Physical figure | Three identical host cards. No patch ports, tunnel ports, NICs, namespaces or router ports. The "Network node" box showed `qrouter` even for OVN. Bridges were boxes, not switching domains. |
| Packet explorer | The layout was rebuilt for every scenario. Groups appeared and disappeared, so request and reply did not share one drawing. Steps were not tied to real ports. A second visit to br-int could not be told apart from the first. |
| Faults | A tunnel loss was drawn as a drop at the receiver, which the evidence does not support. |
| Depth | No first-packet and steady-state model, no ID walk across trunk, local VLAN, VNI and provider VLAN, no port-binding lifecycle, no state-ownership table for NAT and conntrack. |
| Incidents | Six text cases with one reveal each. No staged evidence. |

## Misconceptions corrected or made explicit

1. A router is one device with several interfaces. R1 and R2 are interfaces of R, not routers.
2. A floating IP is a NAT mapping on the router. It adds no guest NIC.
3. OVN has no br-tun and no qrouter namespace. Routing happens in OpenFlow tables of br-int on the sending chassis. Geneve ports attach to br-int.
4. In ML2/OVS, the qr-, qg-, sg- and fg- ports are internal ports on br-int (as in the upstream components and connectivity figures). They are not on br-ex.
5. The upstream OVS figures use `iptables_hybrid` (qbr, qvb, qvo). The guide draws the native firewall and shows both wirings side by side.
6. DVR shared SNAT routes twice on the request (local qrouter, then the snat namespace) and once on the reply. The asymmetry is expected.
7. DVR rewrites the router source MAC to a per-host DVR MAC on the tunnel and restores it on the receiver.
8. An ARP broadcast can stay on the sending host. The l2population ARP responder or the OVN logical switch answers it.
9. The OVN Geneve VNI carries the datapath key, not a port. Port keys are in the OVN option. An A → C capture shows the LS2 key because the sender already routed.
10. Shared SNAT stays on the gateway even with distributed FIPs.
11. A tunnel loss only locates the fault between two captures. The explorer marks that span as uncertain.
12. Gateway failover keeps new connections but drops established NAT sessions, because conntrack is not replicated.
13. 2026.1 names the OVN metadata agent. The latest docs name `ovn-agent`. Release-sensitive claims cite 2026.1.

## Uncertain or simplified

- The OVN distributed-gateway redirect and the DVR internal transit are drawn at the level of their logical decisions. Intermediate MAC and TTL fields there can differ between releases.
- The TTL from the Internet, the local VLAN numbers, the tunnel keys and the PAT port are illustrative.
- The OVN datapath tunnel key is not assumed to equal the Neutron segmentation ID.
- No claim was tested on a live cloud.
