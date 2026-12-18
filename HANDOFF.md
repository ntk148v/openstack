# Build an interactive OpenStack learning guide

You are the local coding agent, an OpenStack architect, an SRE and a technical educator. Work in this repository. Inspect what exists, make changes, run the result, and leave a working deliverable. Use this document as the project brief across sessions.

## Current priority

Session 1 is exclusively about improving Neutron. Read the session instructions below before planning any work. The OpenStack curriculum is the long-term goal.

## Goal

Build a comprehensive English-language guide to how an OpenStack cloud works, from the underlying systems to production troubleshooting. Neutron is the first existing module. The product is a connected OpenStack curriculum for cloud engineers, SREs and operators. Readers may have Linux experience but gaps in networking, storage, virtualization or distributed systems.

The reader should be able to draw the architecture, predict what happens next, explain why, and isolate a failure using evidence. Prioritize mechanisms, architecture and operational reasoning. Keep installation recipes, configuration listings and CLI catalogs secondary.

## Start with the existing work

1. Read repository instructions, inspect the working tree and find `Neutron.html` or its source equivalent. Preserve unrelated edits. If a built file and source disagree, identify the authoritative source before making changes.
2. Open the guide in a browser. Inspect its headings, diagrams, packet explorer, glossary, incident exercises and references. Record what works, where the model simplifies reality, and what is missing. If the guide is absent, record that fact and continue with the independent work below.
3. The supplied HTML is a standalone English teaching artifact. Its useful anchors include `#basic`, `#architecture`, `#ovs`, `#traffic`, `#trouble`, `#ovn` and `#pipeline`. It compares centralized ML2/OVS, OVS DVR, and ML2/OVN with centralized or distributed floating IPs. It models eight connection scenarios, both directions, packet headers and selected faults. Preserve a working baseline and verify these features before refactoring. Its illustrative traces are not production evidence.
4. Follow the official Neutron Admin Guide's progression within networking. For other services, use the relevant project's architecture, concepts, administration and operations documentation to shape the outline. Add missing prerequisites and visual explanations. Treat all examples in this brief as starting points. Identify important concepts the examples omit.

## Session 1 — improve the existing Neutron guide

The first deliverable is a substantially improved, working `Neutron.html`. Focus this session on **technical depth and readable architecture diagrams**. Preserve the English, the progression of the official Neutron Admin Guide, the offline format and working interactions. Defer the course homepage, general OpenStack architecture module and full VM-launch walkthrough to later sessions. Explain adjacent services only where they help a reader understand Neutron.

### 1. Review what the diagrams communicate

Open the current page at `#architecture` and inspect “One logical topology.” In the starter bundle, `references/before.webp` shows the problem and `references/Neutron-Topology.svg` is an editable example of the intended logical view. If only the prompt and HTML are available, follow the description below.

The current diagram uses wide pastel rows. It combines A and B, breaks one router into several apparent devices and leaves the reader guessing which interfaces share a network. Changing the palette will not fix this. A diagram must answer **what exists, where it runs, what connects to what, and which links this packet actually uses**.

Read the actual figures and captions in the official documents below. Study the separation of overview, components and connectivity, and numbered traffic flows. Use the figures as architectural references. Draw original, editable diagrams that match the selected deployment and cite the source next to each diagram.

| Reference | What to inspect |
|---|---|
| [Neutron Admin Guide](https://docs.openstack.org/neutron/latest/admin/) | Preserve the sequence from basic networking through components, tunnels, namespaces, NAT and OpenStack Networking. Compare the existing content to the upstream outline for missing concepts. |
| [OVS self-service networks](https://docs.openstack.org/neutron/latest/admin/deploy-ovs-selfservice.html) | Look at the [components and connectivity figure](https://docs.openstack.org/neutron/latest/_images/deploy-ovs-selfservice-compconn1.png) and the east–west and north–south traffic figures. Follow each named interface across the host boundary. |
| [OVS provider networks](https://docs.openstack.org/neutron/latest/admin/deploy-ovs-provider.html) and [OVS DVR](https://docs.openstack.org/neutron/latest/admin/deploy-ovs-ha-dvr.html) | Compare provider attachment, local routing, FIP placement and the centralized SNAT service. Check the firewall driver assumed in each figure. |
| [OVN reference architecture](https://docs.openstack.org/neutron/latest/admin/ovn/refarch/refarch.html) and [OVN routing](https://docs.openstack.org/neutron/latest/admin/ovn/routing.html) | Compare hardware layout, service placement, local compute wiring, [cross-subnet traffic](https://docs.openstack.org/neutron/latest/_images/ovn-east-west-3.png), gateway selection and distributed FIP paths. |
| [Red Hat networking guide on DVR](https://docs.redhat.com/en/documentation/red_hat_openstack_platform/17.1/html/configuring_red_hat_openstack_platform_networking/config-dvr_rhosp-network) and [OVN architecture](https://www.ovn.org/support/dist-docs/ovn-architecture.7.html) | Check placement assumptions against the selected release and distinguish logical behavior from physical implementation. |

### 2. Replace the diagram system, starting at the screenshot

Build linked views that answer different questions. Keep the same object names and network colors across views. Use precise SVG or an equivalent format with separately addressable nodes, ports and edges. The diagram should work as a static technical illustration before adding animation.

**Logical topology — who is connected?** Draw each VM separately, with an attachment to a visible L2 network. Show one router R with distinct interface endpoints. Put the interface name and IP next to the correct link. Use this lab consistently.

| Network | Attachments |
|---|---|
| LAN 1 · 10.10.1.0/24 | VM A .11, VM B .22 and router interface R1 .1 |
| LAN 2 · 10.10.2.0/24 | VM C .33 and router interface R2 .1 |
| External flat · 203.0.113.0/24 | Router R external port .2 and upstream router UP .1, with the Internet peer 198.51.100.9 beyond UP |
| Optional address mapping | 203.0.113.42 ↔ 10.10.1.11. Show a NAT annotation. A floating IP does not add another guest NIC in this example. |

**Deployment and wiring — where does forwarding happen?** Draw explicit boundaries for controller roles, compute 01, compute 02, network node or gateway chassis and the physical fabric. Nest the actual interfaces, bridges, namespaces and processes where they run. Use separate detailed figures or selectable layers for these designs.

- ML2/OVS centralized. Follow vNIC, TAP, br-int, patch pair, br-tun, tunnel endpoint and underlay NIC. Show the remote end. Inside the network node, show qrouter with separate internal qr interfaces and an external qg interface, provider bridge and uplink. Explain native versus hybrid firewall wiring separately.
- ML2/OVS DVR. Show which router functions move to the compute, the local FIP namespace path when enabled, and where shared SNAT remains. Show the provider-only path separately.
- ML2/OVN. Distinguish logical switches, router ports, ACLs and NAT from physical OVS br-int, Geneve tunnel interfaces, localnet attachment, provider bridge and uplink. Compare centralized and distributed FIPs. Do not insert the OVS-agent br-tun or qrouter model into the native OVN datapath.
- Keep control-plane diagrams separate from traffic overlays. Show the Neutron API, ML2, database and the appropriate agent/RPC path or OVN NB, northd, SB, controller and local OVS path. Label configuration, event and binding relationships. An ordinary guest packet never traverses this chain.

**Packet paths — what happens now?** Reuse the same underlying topology when the reader changes steps or reverses direction. Keep inactive components visible but muted. Highlight only the traversed ports and links. Add direction arrows, numbered hops and a compact inspector synchronized with the diagram. Keep entry and exit interfaces distinguishable when the same bridge is visited twice. A drop must stop the path at the supported boundary. When the evidence only locates a gap between two observations, mark that span as uncertain.

**Visual rules.** Use recognizable network symbols, short labels, explicit connection points and restrained, orthogonal connectors. Show junctions only where links really join. Use a legend for network types, control links and packet direction. Avoid rows of full-width cards, decorative gradients, unlabeled arrows and tiny lines that end in whitespace. Keep descriptions outside the topology. On phones provide readable focused views or zoom with an overview. Verify that labels, ports and arrows remain unambiguous at actual reading size. Apply the same reasoning to every architecture figure, including OVS, OVN and the explorer.

### 3. Deepen the mechanisms

Audit the full guide for places that name a component without explaining its decisions. Preserve approachable basics. For each difficult mechanism, explain the problem it solves, what state exists, who populates that state, the lookup key, the action on a hit or miss, what changes on the wire and how to prove it. Use worked examples with concrete values and diagrams. Put configuration snippets behind optional disclosures.

- **First packet versus steady state.** Walk from route selection and ARP or IPv6 ND through MAC learning or controller-provided mappings. Compare empty and warm caches, unknown destinations, BUM replication and proxy responses. Explain why an ARP broadcast might never cross the tunnel.
- **Isolation and encapsulation.** Follow a frame across guest VLAN, subport, local switching context, overlay key and provider VLAN. Distinguish IDs that coexist from mutually exclusive paths. Compare VXLAN and Geneve headers, inner and outer MAC/IP/TTL, MTU, fragmentation feedback and ECMP. Explain how the remote TEP is chosen.
- **Intent to forwarding.** Trace one port UUID from Neutron IPAM and host binding to VIF attachment, local switch programming and remote reachability. Show the OVS-agent and OVN paths side by side. Distinguish OVSDB, OpenFlow, datapath cache and conntrack. Explain how OVN logical datapath and port keys relate to a tunnel capture. Include a stale binding after migration.
- **Routing and security.** Use one TCP connection to show next-hop resolution, L2 rewrite, tenant TTL, policy direction, anti-spoof checks, stateful reply handling, SNAT/PAT, DNAT and reverse translation. Identify exactly which host owns state in each design. Explore failover, asymmetric return and lost mappings.
- **Supporting services.** Trace DHCP, resolver queries, metadata and address allocation separately. Compare agent-based services and native OVN behavior. Include provider connectivity, gateway HA and the limits of a successful liveness test.

Use the reader’s next question to identify additional gaps. The subjects above are examples of the expected depth, not an exhaustive syllabus.

### 4. Make troubleshooting part of each walkthrough

Preserve all eight connectivity cases, four deployment choices and both request and reply directions. Include worked comparisons of same-LAN local versus remote, same-host and cross-host routing, direct provider VLAN, shared SNAT, and both inbound and outbound FIP. Explain why each route is chosen and which hosts are bypassed.

For each path show the expected interface or logical stage, the observable packet or state, a likely failure and a discriminating check. Compare Neutron intent, OVN logical trace, host OpenFlow trace and real interface evidence. Make assumptions about offload, synthetic packets and observation points explicit.

Develop at least three incidents with staged evidence and competing explanations. Include a cross-host failure with healthy local traffic, a floating IP failure after moving a VM, and a large-transfer failure after a successful handshake. Ask the reader to select the next observation before revealing the conclusion.

### 5. Prove the diagrams teach the right model

Before finishing, open the result in a browser. Check these questions with the prose and step descriptions hidden.

- Can a reader point to both VM attachments on LAN 1, identify its gateway, and see why A → B bypasses R while A → C uses two interfaces of R?
- Can they trace a cross-host frame through both switches and the actual tunnel endpoints, and identify which MAC, IP or TTL changed at the router?
- Can they explain why a centralized same-host routed flow may leave the host and return, while a distributed routed flow can remain local?
- Can they locate the public attachment for a FIP in each deployment and distinguish it from the shared SNAT path?
- Does switching to the reply preserve the layout and show the actual reverse tuple, including a restored PAT port? Can the reader identify the last confirmed point under a fault?

Deliver the revised standalone guide, editable sources, a brief audit of corrected misconceptions, before/after views of the logical topology and a representative physical packet path, and a concise test report. Save the next-session backlog. End this session after improving and validating Neutron.

## Teaching approach

Start every module with a concrete question. Introduce a small working example before adding scale, high availability and alternate backends. Explain each acronym at first use. Reuse earlier concepts through links. Write direct technical English.

For each major topic, teach the following where applicable.

- **Foundations.** Explain the Linux, hardware, protocol or distributed-systems concepts the topic depends on. Show how the pieces work without OpenStack, then how OpenStack uses them.
- **Architecture.** Show both the logical resource model and physical process placement. Identify API endpoints, schedulers, agents, databases, queues, hosts and backends. Mark ownership and failure domains. Separate control traffic, tenant traffic, storage I/O and management access. Label each arrow with the operation or protocol.
- **Lifecycle.** Follow one resource from request through asynchronous work, convergence, steady state and deletion. Show what is persisted, what is cached, which component acts next, and where retries, partial failure, rollback or cleanup occur.
- **Runtime paths.** Follow an actual packet, I/O operation or request in both directions where meaningful. Show identifiers and state before and after each boundary. Distinguish a successful API response, completion of provisioning, data-plane reachability and application health.
- **Tradeoffs.** Compare supported designs under the same workload. Explain how placement, latency, scaling, consistency, availability and the location of diagnostic evidence change. Label release and backend assumptions.
- **Troubleshooting.** Start from a symptom. Identify the last confirmed good observation and first known failure. Give competing hypotheses, a discriminating test, expected evidence, an alternative interpretation, and a recovery check. Explain what each command or trace cannot establish. Put optional commands in expandable sections.
- **Practice.** Ask readers to predict a result, change one variable and explain the difference. Provide an incident with a staged evidence reveal and a reasoned solution. Include knowledge checks with explanations and links back to the relevant section.

## Long-term curriculum for later sessions

Use this as the initial dependency map. Adjust ordering when the source material or repository warrants it. Distinguish core services from optional projects and deployment-specific integrations. Track depth and remaining gaps for every module.

| Area | Concepts and workflows to cover |
|---|---|
| Foundations | Linux processes, namespaces, cgroups, virtual devices, CPU and memory, KVM/QEMU/libvirt, Ethernet and IP, block/file/object storage, HTTP/TLS, messaging, transactions, replication, quorum and failure domains. |
| Cloud architecture | Regions, availability zones, host aggregates, cells, projects, service catalog, API workers, RPC, notifications, databases, caches, service discovery, load balancers and HA. Show which services actually use each mechanism. |
| Identity and access | Keystone authentication, scopes, roles, service users, tokens, policy evaluation, endpoint discovery and cross-service trust. Trace a request from credentials to an authorized operation. |
| Images, compute and placement | Glance image lifecycle and stores, Nova API, conductor, scheduler, Cells v2, Placement inventories, traits, allocations and claims, compute service, hypervisor, guest boot and metadata. Compare image-backed and volume-backed instances. |
| Networking | Retain and improve Neutron from network fundamentals through ML2, OVS, OVN, DHCP, DNS, metadata, security, provider and project networks, routing, NAT, HA, MTU and physical fabrics. Show east–west and north–south request and reply paths. |
| Storage | Cinder API, scheduler, volumes, attachments, connectors, snapshots, backups, multipathing, Ceph RBD and a contrasting block transport. Trace guest reads and writes separately from provisioning. Cover Swift and Manila with their distinct access models. |
| Service delivery and automation | Octavia VIPs, listeners, pools, members and health monitors. Compare supported providers. Cover Designate, Barbican, Heat and Ironic through their actual responsibilities, integration points and failure modes. |
| Operations and reliability | Request IDs, logs, metrics, traces, quotas, capacity, noisy neighbors, live and cold migration, evacuation, upgrades, backup and restore, infrastructure dependencies, security boundaries and recovery verification. |

Build cross-service walkthroughs throughout the curriculum. Include instance creation and deletion, boot from volume, attaching a data volume, first network packet, external access through a floating IP or load balancer, live migration and recovery after host loss. Link every step to the responsible module. A reader should be able to start from a symptom and work backward across service boundaries.

## A consistent example cloud

Use a small fictional environment that can be drawn on one screen. Reuse the Neutron lab's compute 01 and 02, VMs A/B/C, two tenant subnets, logical router and external gateway when possible. Extend it with named controller roles, a compute cell, an image store and a storage backend. Clearly distinguish roles from machines. Introduce a larger HA topology only when explaining failure behavior.

Keep one shared set of example identifiers, IPs, actor names and assumptions. Use a single scenario definition to drive the diagram, timeline, state inspector and expected observations. Switching backend or direction must change the actual flow. Highlight the active component, edge and changed state. Show concurrent branches and joins where ordering varies. Do not invent a single mandatory order for asynchronous events.

Use interactive HTML and precise diagrams. Include play, pause, next, previous, reset and direct step selection where useful. Ensure keyboard access, readable phone layouts, clear legends and text equivalents. Support reduced motion. Keep the guide usable offline after download or build. Avoid external runtime dependencies. Preserve a downloadable standalone Neutron guide while integrating it into the larger curriculum. Prefer the existing project tooling. In an empty repository, use a simple maintainable static build with modular content and reusable diagram components.

## Evidence and version discipline

Start with these sources and follow their links to the relevant service manuals.

- OpenStack documentation and releases — https://docs.openstack.org/ and https://releases.openstack.org/
- Neutron Admin Guide — https://docs.openstack.org/neutron/latest/admin/
- Nova and Placement — https://docs.openstack.org/nova/latest/ and https://docs.openstack.org/placement/latest/
- Keystone, Glance and Cinder — https://docs.openstack.org/keystone/latest/ , https://docs.openstack.org/glance/latest/ and https://docs.openstack.org/cinder/latest/
- Red Hat OpenStack Platform and Red Hat OpenStack Services on OpenShift — https://docs.redhat.com/en/documentation/red_hat_openstack_platform/ and https://docs.redhat.com/en/documentation/red_hat_openstack_services_on_openshift/
- Upstream implementation references — https://docs.openvswitch.org/ , https://www.ovn.org/ , https://docs.ceph.com/ and https://libvirt.org/

Determine the target release from the repository or user guidance. Otherwise select a supported stable upstream release after checking official release information. Document the choice. Use versioned documentation for release-sensitive claims. Treat latest pages as discovery sources. Separate Red Hat defaults and packaging from upstream behavior. Use specifications, source code, RFCs and official implementation manuals to close gaps. If a claim cannot be checked, mark the uncertainty.

Write original explanations and diagrams. Link important claims, diagrams and example flows to specific source sections. Record the release, assumptions and last verification date. Distinguish conceptual diagrams, synthetic examples and observations from a real lab. Never claim to have tested a live cloud without doing so. This is a local authoring task. No production access, live infrastructure changes or external publishing are required.

## Later milestone — connecting Neutron to a VM launch

Defer this work until the Neutron milestone is complete and a subsequent session begins.

1. **Curriculum and entry point.** Create or update the curriculum map, a navigable home page, and a progress file. Show prerequisites, reading order, direct links to completed material and honest status for upcoming work. Integrate the current Neutron guide without losing its interactive features.
2. **OpenStack architecture.** Build an English introductory module with an interactive deployment diagram. Let readers switch between logical services, host placement and runtime traffic. Show which components remain on the steady-state data path after a VM boots.
3. **What happens when I launch a VM?** Build one complete cross-service walkthrough. Start with authentication and endpoint selection. Follow the server request through Nova, scheduling and Placement, cell and compute work, image or volume preparation, Neutron port binding, libvirt/QEMU, guest initialization, DHCP or static addressing, metadata and the first successful application connection. Explain what happens before and after the API response and where tasks can overlap. Link into the existing Neutron packet explorer.
4. **Compare two boot paths.** Contrast an image-backed instance with a Cinder volume-backed instance. Show which service prepares the root device and where guest reads and writes go after boot. Identify backend-dependent optimizations and deletion behavior.
5. **Make failures teachable.** Include at least three selectable incidents. Start with no valid host, a port binding failure and a VM reported ACTIVE that cannot serve traffic. For each, show what succeeded, what evidence distinguishes the causes, which resources might remain, and how to verify recovery. Include a worked trace that correlates request, server, port, host and volume identifiers when present.

## Validation and handoff

- Build from a clean local checkout using documented commands. Open the result in a browser. Test navigation, deep links, diagrams, scenario changes, direction changes, fault paths, glossary search and knowledge checks. Check desktop and mobile widths and offline use.
- Test scenario invariants. For example, same-LAN switching preserves inner TTL, a centralized routing detour can use two tunnels, shared SNAT replies need the correct mapping, and a direct provider VLAN flow uses no overlay in this lab.
- Check that diagrams, accompanying text and state inspectors agree. Record checks actually run, discrepancies and limits. A working animation does not validate the underlying OpenStack behavior.
- Leave source, build instructions, test instructions, current deliverables and a concise progress record in the repository. Document important choices and remaining work. End the session with the entry point, completed scope, validation results and the next recommended task.

Begin by inspecting the existing guide, the supplied visual example and the upstream figures. Give a short plan, then implement and validate the Neutron improvements. Do not stop at an audit or a proposal.
