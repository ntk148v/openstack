/* The moving messages of the Octavia request explorer. Authoritative copy: this file. tools/build.mjs inlines it into <script id="walk">.
   The steps come from the walk of the guide. This file adds the place of each component, the host frames, and for each step
   the phase and the messages with their real sender. The format is explained at Flow.fromWalk in src/flow.js:
   "title prefix :: from>to+label ; ..."  kinds: + API, ~ database, RPC or management, * data, % LAN 1, & LAN 2, = work inside the component. */
const WALK={
  cells:{cli:[0,0],web:[3,0],oapi:[0,1],worker:[1,1],hm:[2,1],drv:[3,1],mq:[3,1],nova:[0,2],neutron:[1,2],glance:[2,2],ovnnb:[2,2],barb:[3,2],R:[2,3],fip:[3,3],nc1:[0,4],amp1:[1,4],vmA:[2,4],nc2:[0,5],amp2:[1,5],vmC:[2,5]},
  frames:[['Controllers',['oapi','worker','hm','drv','mq','nova','neutron','glance','ovnnb','barb']],['Network node',['R','fip']],['compute01',['nc1','amp1','vmA']],['compute02',['nc2','amp2','vmC']]],
  names:{cli:'openstack CLI',mq:'Octavia database',amp2:'',fip:'FIP 203.0.113.80',vmA:'VM A',vmC:'VM C'},
  moves:{
create:`# Accept
Request the load :: =Create lb-web
octavia-api checks :: cli>oapi+Create lb-web
The quota rejects :: cli>oapi+Create lb-web
Neutron creates :: oapi>neutron+Create the VIP port
The API records :: neutron>oapi+VIP 10.10.1.100 ; oapi>cli+201, PENDING_CREATE
# Build
The worker starts :: oapi>worker~Create lb-web
The worker finds :: worker>glance+Image with the tag?
No image has :: worker>glance+Image with the tag?
The worker asks Nova :: glance>worker+Image ID ; worker>nova+Create the amphora
Nova schedules :: nova>nc1~Build amphora-1
Nova finds no valid :: nova>nc1~Build amphora-1
amphora-1 boots :: nc1>amp1~Start amphora-1
Anti-affinity :: nova>nc2~Build amphora-2
amphora-2 boots :: nc2>amp2~Start amphora-2
The driver writes :: oapi>ovnnb~Load_Balancer row
The driver cannot reach :: oapi>ovnnb~Load_Balancer row
Every chassis :: ovnnb>amp1~Flows for lb-web
# Configure
The worker connects :: nova>worker+Server is ACTIVE
The amphora agent answers :: worker>amp1~GET agent info
No answer from :: worker>amp1~GET agent info
The worker plugs :: amp1>worker~Agent info ; worker>neutron+Port on LAN 1
The worker sends :: neutron>worker+Port is ready
The amphora configures :: worker>amp1~VIP configuration
# Report
The first heartbeats :: amp1>hm~Heartbeat
The worker marks :: =Status ACTIVE
The provider reports :: oapi>drv~Status ACTIVE
alice sees :: cli>oapi+Show lb-web ; oapi>cli+Status ACTIVE`,
request:`# Enter
The client connects :: =GET http://lb-web
R translates :: web>fip*To 203.0.113.80
R delivers :: fip>R*To 10.10.1.100
The gateway chassis :: fip>R*To 10.10.1.100
# Balance
HAProxy accepts :: R>amp1*HTTP request
ROUND_ROBIN :: amp1>vmC&New TCP connection
The security group of VM C drops the SYN :: amp1>vmC&New TCP connection
No answer from the member :: @>vmC&New TCP connection
VM C receives :: R>vmC&From 198.51.100.9
The security group of VM C drops the client :: R>vmC&From 198.51.100.9
# Answer
HAProxy relays :: vmC>amp1&HTTP 200
R reverses :: vmC>R&HTTP 200
The client receives :: @>R*HTTP 200 ; R>fip*HTTP 200 ; fip>web*HTTP 200`,
member:`# Fail
The web service :: =HTTP service stops
# Detect
HAProxy health checks :: amp1>vmC&GET / ; vmC>amp1&Refused
HAProxy still sends :: amp1>vmC&HTTP request ; vmC>amp1&Refused
ovn-controller sends :: amp2>vmC&TCP probe ; vmC>amp2&Refused
No health check exists :: R>vmC&HTTP request ; vmC>R&Refused
# Report
The heartbeat carries :: amp1>hm~VM C is DOWN
No heartbeat reaches :: amp1>hm~VM C is DOWN
The health manager writes :: hm>mq~VM C is in ERROR
ovn-northd removes :: amp2>ovnnb~VM C is offline
The OVN provider agent :: ovnnb>drv~VM C is offline
No status update :: ovnnb>drv~VM C is offline
# Show
The API reads :: cli>oapi+Show the status
alice reads :: oapi>cli+VM C is in ERROR`,
failover:`# Fail
amphora-1 stops :: =No more heartbeats
A client connects :: =GET http://lb-web
# Take over
keepalived on :: =MASTER, holds the VIP
Clients reach :: web>amp2*GET http://lb-web
OVN moves :: web>fip*To 203.0.113.80
The new chassis :: fip>R*To 10.10.1.100
VM C answers :: R>vmC&HTTP request
The client receives :: vmC>R&HTTP 200 ; R>fip*HTTP 200 ; fip>web*HTTP 200
# Detect
amphora-2 keeps :: amp2>hm~Heartbeat
amphora-1 is stale :: =No heartbeat for 60 s
The circuit breaker :: =Too many stale
# Rebuild
The health manager asks :: hm>nova+Create amphora-3
Nova places :: nova>~Build amphora-3
Nova finds no valid :: nova>~Build amphora-3
No host satisfies :: nova>~Build amphora-3
amphora-3 boots :: nc>~Start amphora-3
# Configure
The health manager reaches :: hm>amp~GET agent info ; amp>hm~Agent info
The ports move :: hm>neutron+New ports
The health manager sends :: neutron>hm+Ports are ready
amphora-3 serves :: hm>~Configuration
amphora-3 joins :: hm>~Configuration`,
https:`# Store
alice stores :: =Certificate bundle
Barbican stores :: cli>barb+Certificate bundle
# Accept
alice requests a TERMINATED :: cli>oapi+HTTPS listener
The API rejects :: oapi>cli+Protocol not allowed
The API gives :: oapi>barb+Let octavia read it
The Octavia service user :: oapi>barb+Let octavia read it
The API records :: barb>oapi+Bundle is readable
# Configure
The worker starts :: oapi>worker~Create the listener
The worker reads :: worker>barb+GET the certificate
The agent installs :: barb>worker+Certificate ; worker>amp1~Certificate, config
The TLS session :: barb>worker+Certificate ; worker>amp1~Certificate, config
# Use
The client connects :: =GET https://lb-web
HAProxy terminates :: web>amp1*TLS handshake
VM A receives :: amp1>vmA%Plain HTTP request`}};
