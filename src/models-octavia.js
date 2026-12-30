/* Octavia guide models (/octavia/). Plain data for topoSVG and seqSVG in src/diagram-lib.js,
   plus the request walks of the explorer. Authoritative copy: this file.
   tools/build.mjs inlines it into <script id="models"> in octavia/index.html.
   Colour roles: ext = public API (HTTPS) and the external network, ctl = database, RPC and lb-mgmt-net,
   tun = data path through the load balancer, lan1/lan2 = guest NICs. */

/* ---------- the lab ---------- */
const OLAB={vip:'10.10.1.100',fip:'203.0.113.80',client:'198.51.100.9',mgmt:'172.31.0.0/24',
  amp1:{mgmt:'172.31.0.107',lan1:'10.10.1.104',lan2:'10.10.2.104'},amp2:{mgmt:'172.31.0.145',lan1:'10.10.1.105',lan2:'10.10.2.105'},
  hm:'172.31.0.11:5555, 172.31.0.12:5555, 172.31.0.13:5555'};
const OVAR={single:'Amphora, SINGLE',as:'Amphora, ACTIVE_STANDBY',ovn:'OVN provider'};
function octModel(v='single'){
  const ovn=v==='ovn',as=v==='as',N={},E=[],e=(a,b,o={})=>E.push([a,b,o]);
  const p=(i,x,y,w,label,sub,o={})=>{N[i]={t:'proc',x,y,w,h:42,label,sub,...o}};
  const G=[{x:10,y:112,w:630,h:140,label:'Controllers',sub:ovn?'ctl1–ctl3 · OVN NB and SB databases':'ctl1–ctl3 · o-hm0 172.31.0.11–.13'},
    {x:660,y:112,w:330,h:140,label:'Network node',sub:ovn?'gateway chassis of R':'qrouter of R'},
    {x:10,y:384,w:480,h:156,label:'compute01'},{x:510,y:384,w:480,h:156,label:'compute02'}];
  N.cli={t:'proc',x:100,y:28,w:180,h:36,label:'Client · openstack CLI',sub:'alice, project demo',stop:1};
  N.web={t:'proc',x:880,y:28,w:150,h:36,label:'Internet client',sub:OLAB.client,stop:1};
  N.api={t:'bar',x1:10,x2:640,y:62,label:'Public API · HTTPS · Keystone token',net:'ext',lx:206};
  N.extnet={t:'bar',x1:680,x2:990,y:62,label:'External 203.0.113.0/24',net:'ext',lx:684};
  N.mq={t:'bar',x1:10,x2:640,y:96,label:'Octavia database (MariaDB) · RabbitMQ',net:'ctl',lx:206};
  p('oapi',70,156,110,'octavia-api',ovn?'+ OVN provider driver':'token · policy · quota');
  p('worker',205,156,110,'octavia-worker','taskflow flows');
  p('hm',335,156,110,'health-manager','heartbeats · failover');
  p('hk',465,156,110,'housekeeping','cleanup · cert rotation');
  p('drv',590,156,90,'driver-agent',ovn?'OVN agent':'status · stats');
  p('nova',140,222,104,'nova-api','servers');p('neutron',270,222,104,'neutron-server','ports · AAP');
  if(ovn)p('ovnnb',400,222,104,'OVN NB DB','ovn-northd');else p('glance',400,222,104,'glance-api','amphora image');
  p('barb',530,222,104,'barbican-api','TLS secrets');
  N.fip={t:'port',x:760,y:150,w:150,h:34,label:'FIP '+OLAB.fip,sub:'→ VIP '+OLAB.vip,net:'ext'};
  N.R={t:'router',x:760,y:222,r:20,label:'Router R',sub:ovn?'LB DNAT · NAT':'SNAT · FIP NAT'};
  N.mgmt={t:'bar',x1:10,x2:640,y:282,label:ovn?'OVN Southbound DB connections':'lb-mgmt-net · '+OLAB.mgmt,net:'ctl',lx:226};
  N.lan1={t:'bar',x1:10,x2:990,y:330,label:'LAN 1 · 10.10.1.0/24 · VIP '+OLAB.vip,net:'lan1',lx:236};
  N.lan2={t:'bar',x1:10,x2:990,y:362,label:'LAN 2 · 10.10.2.0/24',net:'lan2',lx:236};
  if(ovn){
    p('amp1',125,428,190,'ovn-controller','br-int · LB flows',{stop:1});p('amp2',625,428,190,'ovn-controller','br-int · health checks',{stop:1});
  }else{
    N.amp1={t:'vm',x:125,y:428,w:190,h:42,label:'amphora-1',sub:as?'MASTER · HAProxy · keepalived':'STANDALONE · HAProxy',net:'lan1',stop:1};
    N.amp2={t:'vm',x:625,y:428,w:190,h:42,label:as?'amphora-2':'replacement amphora',sub:as?'BACKUP · HAProxy · keepalived':'built only on failover',net:'lan1',stop:1,ghost:!as};
    p('nc1',125,505,190,'nova-compute','libvirt · compute01',{h:36});p('nc2',625,505,190,'nova-compute','libvirt · compute02',{h:36});
  }
  N.vmA={t:'vm',x:370,y:428,w:170,h:42,label:'VM A · 10.10.1.11',sub:'member · HTTP :80',net:'lan1',stop:1};
  N.vmC={t:'vm',x:865,y:428,w:170,h:42,label:'VM C · 10.10.2.33',sub:'member · HTTP :80',net:'lan2',stop:1};
  /* order matters: the explorer draws the first shortest path */
  e('cli','api',{net:'ext'});e('web','extnet',{net:'ext'});
  e('fip','extnet',{net:'ext'});e('fip','R',{net:'ext'});e('R','lan1',{net:'lan1',x:752});e('R','lan2',{net:'lan2',x:772});
  e('oapi','mq',{net:'ctl',x:100});e('oapi','api',{net:'ext',x:50});
  e('worker','mq',{net:'ctl',x:230});e('worker','api',{net:'ext',x:180});
  e('hm','mq',{net:'ctl',x:350});e('hm','api',{net:'ext',x:320});
  e('hk','mq',{net:'ctl',x:480});e('drv','mq',{net:'ctl',x:590});
  if(!ovn){e('worker','mgmt',{net:'ctl',x:205});e('hm','mgmt',{net:'ctl',x:335});e('hk','mgmt',{net:'ctl',x:465})}
  e('nova','api',{net:'ext',x:140});e('neutron','api',{net:'ext',x:270});
  if(ovn){e('oapi','ovnnb',{net:'ctl',my:187,label:'OVSDB'});e('drv','ovnnb',{net:'ctl',my:195});e('ovnnb','mgmt',{net:'ctl',x:400})}
  else e('glance','api',{net:'ext',x:400});
  e('barb','api',{net:'ext',x:530});
  /* hosts: the VIP network first, so VRRP between amphorae is drawn on LAN 1 */
  e('amp1','lan1',{net:'lan1',x:170});e('amp1','mgmt',{net:'ctl',x:60,jump:1});e('amp1','lan2',{net:'lan2',x:200});
  e('amp2','lan1',{net:'lan1',x:650});e('amp2','mgmt',{net:'ctl',x:600,jump:1});e('amp2','lan2',{net:'lan2',x:690});
  e('vmA','lan1',{net:'lan1',x:370});e('vmC','lan2',{net:'lan2',x:865});
  if(!ovn){
    e('nova','nc1',{net:'ctl',dash:'5 4',pts:[[88,222],[20,222],[20,505],[30,505]]});
    e('nova','nc2',{net:'ctl',dash:'5 4',pts:[[150,243],[150,266],[735,266],[735,505],[720,505]]});
    e('nc1','amp1',{dash:true});e('nc2','amp2',{dash:true});
  }
  return {w:1000,h:550,nodes:N,edges:E,groups:G,title:'Octavia in the example cloud: '+OVAR[v],
    desc:ovn?'The OVN provider driver runs inside octavia-api. It writes a Load_Balancer row in the OVN Northbound database. ovn-northd and the ovn-controller of each chassis turn it into flows. No amphora exists. Router R on the gateway chassis translates the floating IP 203.0.113.80 and the VIP 10.10.1.100 to a member: VM A on LAN 1 or VM C on LAN 2.'
      :'Clients call octavia-api. octavia-worker, health-manager and housekeeping share the database and RabbitMQ, and reach the amphorae over lb-mgmt-net 172.31.0.0/24. Nova boots '+(as?'amphora-1 on compute01 and amphora-2 on compute02':'amphora-1 on compute01')+' from the tagged Glance image. The amphora has a port on LAN 1 that carries the VIP 10.10.1.100 as an allowed address pair, and a port on LAN 2 for VM C. Router R translates the floating IP 203.0.113.80 to the VIP.'};
}
/* node focus sets for the architecture figure */
const OFOCUS={control:['cli','oapi','worker','hm','hk','drv','nova','neutron','glance','barb','nc1','nc2','amp1','amp2'],
  data:['web','fip','R','amp1','amp2','vmA','vmC']};

/* ---------- request walks ---------- */
const OSTATE=[['prov','LB provisioning_status'],['op','LB operating_status'],['lis','Listener'],['amp','Amphora'],['role','VRRP roles'],['vip','VIP'],['mem','VM C member status'],['src','Source address at the member'],['http','Client result']];
const OSC=[['create','Create lb-web'],['request','Client HTTP request to the VIP'],['member','VM C fails its health check'],['failover','Amphora failover'],['https','HTTPS listener with a Barbican secret']];
function octFaults(v,sc){
  const ovn=v==='ovn';
  return {create:ovn?[['quota','Load balancer quota exceeded'],['nb','OVN Northbound database unreachable']]
      :[['quota','Load balancer quota exceeded'],['image','No Glance image has the amphora tag'],['novalid','Nova finds no valid host for the amphora'],['mgmt','lb-mgmt-net does not reach the amphora']],
    request:[['sg','Security group of VM C blocks the '+(ovn?'client address':'amphora address')],['route','Member without subnet_id behind a missing route']],
    member:ovn?[['nohm','No health monitor on the pool'],['agent','OVN provider agent not running']]:[['nohm','No health monitor on the pool'],['mgmt','Heartbeats do not reach the health manager']],
    failover:ovn?[]:[['novalid',v==='as'?'No host satisfies anti-affinity':'Nova finds no valid host'],['breaker','failover_threshold reached']],
    https:ovn?[]:[['acl','Barbican ACL missing for the Octavia service user'],['ca','Controller and amphora certificates do not match']]}[sc];
}
function octWalk(v,sc,f='none'){
  const ovn=v==='ovn',as=v==='as',H=[],kind=OSC.find(x=>x[0]===sc)[1];
  const add=(n,net,place,title,desc,s={},o={})=>{H.push({n,net,place,title,desc,s,...o});return H[H.length-1]};
  const fail=(o)=>{Object.assign(H[H.length-1],o);if(!o.gap)H[H.length-1].drop=1;return {hops:H,kind}};
  const amps=as?'amphora-1 and amphora-2':'amphora-1';
  if(sc==='create'){
    add('cli','ext','Client','Request the load balancer','alice runs <code>openstack loadbalancer create --name lb-web --vip-subnet-id lan1-subnet'+(as?' --flavor lb-ha':'')+(ovn?' --provider ovn':'')+'</code>. The request names a subnet for the VIP. It does not name a host.',{prov:'—',op:'—'},
      {obs:'The CLI prints lb-web with provisioning_status PENDING_CREATE. The command returns before the work is done.',fail:'HTTP 401: the token failed validation. HTTP 403: the policy or the quota rejected the request.',check:'openstack loadbalancer show lb-web -c provisioning_status -c operating_status'});
    add('oapi','ext','Controller · API','octavia-api checks the request','octavia-api validates the token and the policy. alice needs the role load-balancer_member and the Keystone role member on project demo. The API then checks the load balancer quota of the project.'+(ovn?' The provider is ovn, so the API will call the OVN provider driver in its own process.':''),{},
      {obs:'octavia-api logs the request and the result code.',fail:'A policy failure returns HTTP 403. A quota failure also returns HTTP 403, with a message that names the quota.',check:'openstack loadbalancer quota show demo'});
    if(f==='quota')return fail({title:'The quota rejects the request',desc:'Project demo already has as many load balancers as its quota allows. The API returns HTTP 403 before it creates a port or a database row.',s:{prov:'none: not created',http:'HTTP 403, quota met'},check:'openstack loadbalancer quota show demo -c load_balancer'});
    add('neutron','ext','Controller · Neutron','Neutron creates the VIP port','The API asks Neutron for a port on LAN 1. Neutron allocates 10.10.1.100. The port has no host binding: no instance plugs it. It reserves the address and carries the security group of the VIP.',{vip:OLAB.vip+' (port DOWN, unbound)'},
      {obs:'A port named octavia-lb-&lt;id&gt; with device_owner Octavia and the fixed IP 10.10.1.100.',fail:'An empty subnet pool or a policy error in Neutron stops the create here.',check:'openstack port list --fixed-ip ip-address=10.10.1.100 --long'});
    add('oapi','ctl','Controller · API','The API records lb-web and answers 201','The API writes the load balancer row with provisioning_status PENDING_CREATE and operating_status OFFLINE. It returns 201 Created to alice.'+(ovn?' The OVN driver continues in a helper thread.':' It then casts create_load_balancer to the worker over RabbitMQ.'),{prov:'PENDING_CREATE',op:'OFFLINE'},
      {obs:'A PENDING_* status is a lock. No other request can change lb-web until the flow ends.',check:'openstack loadbalancer show lb-web -c provisioning_status'});
    if(ovn){
      add('ovnnb','ctl','Controller · OVN NB','The driver writes a Load_Balancer row','The OVN provider driver connects to the Northbound database over OVSDB. It adds a Load_Balancer row for the VIP and associates it with the logical switch of LAN 1 and with router R.',{},
        {obs:'<code>ovn-nbctl lb-list</code> shows a row named after the load balancer ID.',fail:'If the driver cannot reach the NB database, the row is not written.',check:'ovn-nbctl lb-list'});
      if(f==='nb')return fail({title:'The driver cannot reach the NB database',desc:'The OVSDB connection from octavia-api to the Northbound database fails. The driver sets the load balancer to ERROR.',s:{prov:'ERROR'},check:'grep -i ovsdb /var/log/octavia/octavia-api.log'});
      add('amp1','ctl','compute01 · ovn-controller','Every chassis receives the flows','ovn-northd translates the row into logical flows in the Southbound database. The ovn-controller of every chassis installs them in br-int. No virtual machine boots.',{amp:'none: OVN flows on every chassis'},
        {obs:'<code>ovn-sbctl lflow-list</code> shows ct_lb or ct_lb_mark actions for 10.10.1.100.',check:'ovn-sbctl lflow-list | grep 10.10.1.100'});
      add('drv','ctl','Controller · driver agent','The provider reports ACTIVE','The driver sends the new status through the status socket of the driver agent. The driver agent writes it to the Octavia database.',{prov:'ACTIVE',op:'ONLINE'},
        {obs:'The driver agent log shows the status update.',check:'openstack loadbalancer show lb-web -c provisioning_status -c operating_status'});
      add('cli','ext','Client','alice sees ACTIVE','The load balancer is ready after a few seconds. It has no listener yet, so it carries no traffic.',{},{check:'openstack loadbalancer show lb-web'});
      return {hops:H,kind,meaning:'The OVN provider did not boot anything. octavia-api wrote one row in the OVN Northbound database, and every chassis received the flows. Creation takes seconds, not minutes.'};
    }
    add('worker','ctl','Controller · worker','The worker starts the create flow','octavia-worker takes the request from RabbitMQ. It runs a taskflow flow. Each task has a revert step, so a failure later undoes the earlier steps.',{},
      {obs:'octavia-worker.log shows the flow name and the load balancer ID.',fail:'If no worker consumes the queue, lb-web stays in PENDING_CREATE.',check:'grep <lb-id> /var/log/octavia/octavia-worker.log'});
    add('glance','ext','Controller · Glance','The worker finds the amphora image','The worker asks Glance for an image with the tag in <code>[controller_worker] amp_image_tag</code>. <code>amp_image_owner_id</code> limits the search to images of the Octavia service project.',{},
      {obs:'An image with the tag amphora, owned by project service.',fail:'No image with the tag: the flow fails.',check:'openstack image list --tag amphora --long'});
    if(f==='image')return fail({title:'No image has the tag',desc:'The image was uploaded without the tag, or by another project. The worker cannot choose an image and the flow reverts. lb-web goes to ERROR.',s:{prov:'ERROR',amp:'none'},obs:'octavia-worker.log names the tag that matched no image.',check:'openstack image list --tag amphora --long'});
    add('nova','ext','Controller · Nova','The worker asks Nova for '+(as?'two servers':'a server'),'The worker creates '+(as?'two servers':'a server')+' with <code>amp_flavor_id</code>, a port on lb-mgmt-net from <code>amp_boot_network_list</code>, the security groups in <code>amp_secgroup_list</code> and a config drive. The config drive carries the agent certificate and configuration.'+(as?' With <code>[nova] enable_anti_affinity = True</code>, both servers join one server group with the anti-affinity policy.':''),{amp:as?'amphora-1, amphora-2 BOOTING':'amphora-1 BOOTING'},
      {obs:'Nova servers named amphora-&lt;id&gt; in project service.',check:'openstack server list --project service --name amphora'});
    add('nc1','ctl','compute01 · nova-compute','Nova schedules amphora-1 on compute01','The Nova scheduler asks Placement for a host with room for the amphora flavor. compute01 receives the build.',{},
      {obs:'nova-compute on compute01 logs the build of the server.',fail:'NoValidHost: the server goes to ERROR.',check:'openstack server show <amphora-server-id> -c OS-EXT-SRV-ATTR:host -c fault'});
    if(f==='novalid')return fail({n:'nova',place:'Controller · Nova',title:'Nova finds no valid host',desc:'No compute host has room for the amphora flavor'+(as?', or no second host is free for anti-affinity':'')+'. The server goes to ERROR. The worker stops waiting and reverts the flow. lb-web goes to ERROR.',s:{prov:'ERROR',amp:'ERROR'},obs:'The server fault says No valid host was found.',check:'openstack server show <amphora-server-id> -c fault'});
    add('amp1','ctl','compute01 · amphora-1','amphora-1 boots','The amphora gets '+OLAB.amp1.mgmt+' on lb-mgmt-net. The amphora agent starts and listens on TCP 9443. The worker polls Nova until the server is ACTIVE: <code>amp_active_retries</code> × <code>amp_active_wait_sec</code>.',{amp:'amphora-1 BOOTING · '+OLAB.amp1.mgmt},
      {obs:'The server is ACTIVE and has an address on lb-mgmt-net.',check:'openstack loadbalancer amphora list --loadbalancer lb-web'});
    if(as){add('nc2','ctl','compute02 · nova-compute','Anti-affinity places amphora-2 on compute02','The server group forbids a second amphora on compute01. compute02 builds amphora-2.',{},{check:'openstack server group show <server-group-id>'});
      add('amp2','ctl','compute02 · amphora-2','amphora-2 boots','amphora-2 gets '+OLAB.amp2.mgmt+' on lb-mgmt-net.',{amp:'amphora-1, amphora-2 BOOTING'},{check:'openstack loadbalancer amphora list --loadbalancer lb-web'})}
    add('worker','ctl','Controller · worker','The worker connects to the amphora agent','The worker opens HTTPS to port 9443 of each amphora on lb-mgmt-net. Both sides check certificates: the worker presents its client certificate, the amphora presents a certificate signed by the server CA.',{},
      {obs:'The worker log shows a successful connection to the amphora.',fail:'The worker retries for <code>connection_max_retries</code> × <code>connection_retry_interval</code> (120 × 5 s by default).',check:'grep "Could not connect to instance" /var/log/octavia/octavia-worker.log'});
    add('amp1','ctl','compute01 · amphora agent','The amphora agent answers','The agent answers the GET of its info endpoint. From now on the worker controls the amphora through this REST API.',{},
      {obs:'The agent log in the amphora shows the request from the controller address.',check:'openstack loadbalancer amphora show <amphora-id> -c lb_network_ip -c status'});
    if(f==='mgmt')return fail({gap:1,title:'No answer from 172.31.0.107:9443',desc:'The worker cannot reach the agent. The cause can be the bridge to lb-mgmt-net on the controller (o-hm0), the security group of the amphora, routing or the amphora itself. The evidence does not place the loss. After the retries, the flow reverts and lb-web goes to ERROR.',s:{prov:'ERROR'},obs:'The worker log repeats “Could not connect to instance” for the address on lb-mgmt-net.',check:'ping -c3 -I o-hm0 172.31.0.107; openstack console log show <amphora-server-id>'});
    add('neutron','ext','Controller · Neutron','The worker plugs '+amps+' into LAN 1','For each amphora, the worker creates a base port on LAN 1 ('+OLAB.amp1.lan1+(as?', '+OLAB.amp2.lan1:'')+') with an allowed address pair for 10.10.1.100. It attaches the port to the server through Nova. The VIP port stays unbound.',{vip:OLAB.vip+' (allowed address pair on the base port)'},
      {obs:'The base port lists allowed_address_pairs ip_address 10.10.1.100.',check:'openstack port show <base-port-id> -c allowed_address_pairs -c fixed_ips'});
    add('worker','ctl','Controller · worker','The worker sends the VIP configuration','The worker calls the agent API of each amphora with the addresses and routes of the VIP subnet.',{});
    add('amp1','ctl','compute01 · '+amps,'The amphora configures the VIP','The agent creates the network namespace amphora-haproxy and moves the LAN 1 interface into it. It adds 10.10.1.100.'+(as?' keepalived starts VRRP between the two amphorae on LAN 1. amphora-1 becomes MASTER and holds the VIP.':''),{role:as?'amphora-1 MASTER, amphora-2 BACKUP':'STANDALONE'},
      {obs:'Inside the amphora, <code>ip netns exec amphora-haproxy ip addr</code> shows 10.10.1.100.',check:'openstack loadbalancer amphora list --loadbalancer lb-web -c role -c ha_ip -c vrrp_ip'});
    add('hm','ctl','Controller · health manager','The first heartbeats arrive','Each amphora sends a UDP heartbeat every 10 s to the addresses in <code>controller_ip_port_list</code> ('+OLAB.hm+'). The message is signed with <code>heartbeat_key</code>.',{},
      {obs:'The amphora_health table has a recent last_update for each amphora.',check:'tcpdump -ni o-hm0 udp port 5555'});
    add('worker','ctl','Controller · worker','The worker marks lb-web ACTIVE','The last task writes provisioning_status ACTIVE and operating_status ONLINE. The amphora status becomes ALLOCATED.',{prov:'ACTIVE',op:'ONLINE',amp:as?'amphora-1, amphora-2 ALLOCATED':'amphora-1 ALLOCATED'},
      {obs:'The load balancer is ACTIVE. It has no listener, so HAProxy has nothing to serve yet.',check:'openstack loadbalancer show lb-web -c provisioning_status -c operating_status'});
    return {hops:H,kind,meaning:'The request named only a subnet. Octavia turned it into '+(as?'two Nova servers on two hosts':'one Nova server')+', a VIP port, '+(as?'two base ports':'a base port')+' with an allowed address pair, and a TLS session to each amphora agent. Any of these services can stop the create, and the status shows only the result. Read the worker log to find the failing task.'};
  }
  if(sc==='request'){
    add('web','tun','Internet','The client connects to 203.0.113.80:80','The client at 198.51.100.9 opens TCP to the floating IP of lb-web.',{http:'—'},
      {obs:'A SYN to 203.0.113.80:80 leaves the client.',check:'curl -v http://203.0.113.80/'});
    add('fip','tun','Network node · router R','R translates the floating IP to the VIP','The floating IP is associated with the VIP port. R changes the destination from 203.0.113.80 to 10.10.1.100. The source stays 198.51.100.9.',{},
      {obs:'The NAT rule or the OVN NAT entry maps 203.0.113.80 to 10.10.1.100.',fail:'A missing association gives no answer at all.',check:'openstack floating ip show 203.0.113.80 -c port_id -c fixed_ip_address'});
    if(ovn){
      add('R','tun','Network node · router R','The gateway chassis applies the load balancer','OVN associated the Load_Balancer row with router R. The chassis that holds the gateway port of R translates 10.10.1.100:80 to a member. The algorithm SOURCE_IP_PORT hashes the client address and port. This connection goes to VM C.',{src:OLAB.client+' (no proxy)'},
        {obs:'conntrack on the gateway chassis shows the translation to 10.10.2.33:80.',check:'ovn-nbctl lb-list; ovn-appctl -t ovn-controller ct-zone-list'});
      add('vmC','tun','compute02 · VM C','VM C receives the client address','The packet reaches VM C over LAN 2 with the source 198.51.100.9. OVN does not proxy. The security group of VM C must allow the client source, not a load balancer address.',{},
        {obs:'The access log of VM C shows 198.51.100.9.',fail:'A drop here gives a client timeout.',check:'tcpdump -ni eth0 port 80   # inside VM C'});
      if(f==='sg')return fail({title:'The security group of VM C drops the client',desc:'The security group of VM C allows TCP 80 only from 10.10.1.0/24, a rule written for an amphora. With OVN, the source is the client 198.51.100.9. The SYN is dropped and the client times out.',s:{http:'timeout'},check:'openstack security group rule list <vm-c-security-group>'});
      if(f==='route')return fail({gap:1,title:'No answer from the member',desc:'The member was added without <code>--subnet-id</code>, on a subnet that the logical router of the load balancer does not reach. OVN cannot deliver the translated packet, or the reply takes another path. The evidence does not place the loss.',s:{http:'timeout'},check:'openstack loadbalancer member show pool-web <member> -c subnet_id -c address'});
      add('R','tun','Network node · router R','R reverses the translation','The reply from 10.10.2.33 matches the conntrack entry. R restores 10.10.1.100 and then 203.0.113.80 as the source.',{});
      add('web','tun','Internet','The client receives HTTP 200','The client sees a reply from 203.0.113.80. It cannot tell which member answered.',{http:'200 OK'},{check:'curl -s -o /dev/null -w "%{http_code}\\n" http://203.0.113.80/'});
      return {hops:H,kind,meaning:'OVN translated the destination in the flows of the gateway chassis. No process terminated TCP, so VM C saw the real client address. The security group of every member must allow the client sources.'};
    }
    add('R','tun','Network node · router R','R delivers to the VIP on LAN 1','R sends an ARP request for 10.10.1.100 on LAN 1. '+(as?'keepalived on the MASTER, amphora-1, holds the VIP and answers.':'amphora-1 answers: the allowed address pair lets its base port use the VIP.'),{},
      {obs:'The ARP table of R maps 10.10.1.100 to the MAC of the base port of '+(as?'the MASTER':'amphora-1')+'.',check:'openstack loadbalancer amphora list --loadbalancer lb-web -c role -c vrrp_ip'});
    add('amp1','tun','compute01 · amphora-1','HAProxy accepts the connection','HAProxy runs in the namespace amphora-haproxy and listens on 10.10.1.100:80. It terminates the TCP connection of the client and reads the HTTP request.',{},
      {obs:'The listener statistics count one more connection.',check:'openstack loadbalancer listener stats show listener-http'});
    add('vmC','tun','compute02 · VM C','ROUND_ROBIN chooses VM C','HAProxy opens a new TCP connection to 10.10.2.33:80 from '+OLAB.amp1.lan2+', the port of amphora-1 on LAN 2. Octavia created that port when VM C joined the pool with <code>--subnet-id lan2-subnet</code>.',{src:OLAB.amp1.lan2+' (amphora-1 on LAN 2)'},
      {obs:'The access log of VM C shows '+OLAB.amp1.lan2+', not the client. Add <code>--insert-headers X-Forwarded-For=true</code> to the listener to pass the client address in a header.',fail:'If the member does not answer, HAProxy waits <code>timeout_member_connect</code> (5000 ms by default).',check:'openstack loadbalancer member list pool-web -c address -c subnet_id -c operating_status'});
    if(f==='sg')return fail({title:'The security group of VM C drops the SYN',desc:'The security group of VM C allows TCP 80 only from 198.51.100.0/24, the client network. The amphora connects from '+OLAB.amp1.lan2+'. Without a health monitor, HAProxy keeps sending part of the connections to VM C. Those clients receive an error after the connect timeout.',s:{http:'error for part of the requests'},check:'openstack security group rule list <vm-c-security-group>'});
    if(f==='route')return fail({gap:1,title:'No answer from the member',desc:'The member was added without <code>--subnet-id</code>. Octavia then expects the VIP subnet to reach it and plugs no port on its subnet. HAProxy sends the SYN through the default route of the namespace, 10.10.1.1. If no router has a route to the member, or the member has no route back, no answer comes. The evidence does not place the loss.',s:{src:OLAB.amp1.lan1+' via 10.10.1.1',http:'error for part of the requests'},check:'openstack loadbalancer member show pool-web <member> -c subnet_id'});
    add('amp1','tun','compute01 · amphora-1','HAProxy relays the response','VM C answers to '+OLAB.amp1.lan2+'. HAProxy sends the response to the client on the first connection.',{});
    add('web','tun','Internet','The client receives HTTP 200','R translates the source back to 203.0.113.80. The next connection can go to VM A.',{http:'200 OK'},{check:'curl -s -o /dev/null -w "%{http_code}\\n" http://203.0.113.80/'});
    return {hops:H,kind,meaning:'The amphora is a full proxy. The client talks to HAProxy, and HAProxy talks to the member from its own address on the member subnet. The member never sees 198.51.100.9 unless the listener inserts X-Forwarded-For.'};
  }
  if(sc==='member'){
    add('vmC','lan2','compute02 · VM C','The web service on VM C stops','The guest is up and answers ping. The HTTP service does not listen on port 80.',{mem:'ONLINE',op:'ONLINE'},
      {obs:'<code>curl http://10.10.2.33/</code> from VM A fails with “connection refused”.',check:'openstack loadbalancer member show pool-web vm-c -c operating_status'});
    if(ovn){
      add('amp2','ctl','compute02 · ovn-controller','ovn-controller sends the health checks','The OVN provider supports TCP and UDP-CONNECT health monitors. The ovn-controller of the chassis that hosts VM C sends the probes. The TCP connection to port 80 is refused.',{},
        {obs:'The Service_Monitor row of VM C changes to offline.',check:'ovn-sbctl list Service_Monitor'});
      if(f==='nohm')return fail({title:'No health check exists',desc:'pool-web has no health monitor. OVN keeps VM C in the load balancer flows. Part of the new connections reach VM C and are refused.',s:{mem:'NO_MONITOR',http:'errors for part of the requests'},check:'openstack loadbalancer pool show pool-web -c healthmonitor_id'});
      add('ovnnb','ctl','Controller · OVN databases','ovn-northd removes VM C from the flows','ovn-northd reads the offline status and removes 10.10.2.33 from the backends of the logical flows. New connections go to VM A only.',{},
        {check:'ovn-sbctl lflow-list | grep 10.10.2.33'});
      add('drv','ctl','Controller · driver agent','The OVN provider agent reports ERROR','The OVN provider agent runs in the driver agent. It sees the Service_Monitor change and sends the member status to Octavia.',{mem:'ERROR',op:'DEGRADED'},
        {obs:'The driver agent log shows a member status update.',check:'journalctl -u octavia-driver-agent | grep -i member'});
      if(f==='agent')return fail({title:'No status update reaches Octavia',desc:'<code>[driver_agent] enabled_provider_agents</code> does not list ovn, or the driver agent is stopped. OVN already removed VM C from the flows, so clients see no error. The API still shows VM C ONLINE.',s:{mem:'ONLINE (stale)'},check:'grep enabled_provider_agents /etc/octavia/octavia.conf; systemctl status octavia-driver-agent'});
    }else{
      add('amp1','tun','compute01 · amphora-1','HAProxy health checks fail','The health monitor sends HTTP GET / every 5 s, with a timeout of 3 s. After <code>max-retries-down</code> failures (3), HAProxy marks VM C DOWN. New connections go to VM A only.',{},
        {obs:'The HAProxy log in the amphora reports VM C DOWN.',fail:'Without a health monitor, HAProxy never marks the member DOWN.',check:'openstack loadbalancer healthmonitor show hm-web'});
      if(f==='nohm')return fail({title:'HAProxy still sends traffic to VM C',desc:'pool-web has no health monitor. HAProxy does not test VM C. Part of the connections go to VM C and fail.',s:{mem:'NO_MONITOR',http:'errors for part of the requests'},check:'openstack loadbalancer pool show pool-web -c healthmonitor_id'});
      add('hm','ctl','Controller · health manager','The heartbeat carries the member status','The next heartbeat of amphora-1 includes the status of each listener, pool and member. The health manager reads it.',{},
        {obs:'tcpdump on o-hm0 shows the UDP message from '+OLAB.amp1.mgmt+'.',check:'tcpdump -ni o-hm0 udp port 5555 and host '+OLAB.amp1.mgmt});
      if(f==='mgmt')return fail({gap:1,title:'No heartbeat reaches the health manager',desc:'HAProxy already avoids VM C, so clients see no error. The API still shows VM C ONLINE, because no heartbeat arrives. After <code>heartbeat_timeout</code> (60 s), the health manager also treats amphora-1 as failed and starts a failover. The evidence does not show where the UDP messages are lost.',s:{mem:'ONLINE (stale)'},check:'tcpdump -ni o-hm0 udp port 5555; openstack loadbalancer amphora list -c status'});
      add('mq','ctl','Database','The health manager writes the status tree','The member goes to ERROR. The pool, the listener and the load balancer become DEGRADED: one of their parts is in ERROR.',{mem:'ERROR',op:'DEGRADED'},
        {obs:'The status tree shows DEGRADED down to the member in ERROR.',check:'openstack loadbalancer status show lb-web'});
    }
    add('oapi','ctl','Controller · API','The API reads the status','octavia-api serves the status from the database. It does not ask the '+(ovn?'OVN databases':'amphora')+'.',{});
    add('cli','ext','Client','alice reads the status tree','<code>openstack loadbalancer status show lb-web</code> prints the tree. VM C is ERROR, VM A is ONLINE.',{},{check:'openstack loadbalancer status show lb-web'});
    return {hops:H,kind,meaning:ovn?'OVN tested the member on its own chassis, changed the flows, and then reported the result to Octavia. The traffic decision and the API status come from different processes.':'HAProxy removed VM C from the traffic before the API knew. The API status comes from the heartbeats: a lost heartbeat makes the status old, not the traffic wrong.'};
  }
  if(sc==='failover'){
    if(ovn){
      add('web','tun','Internet','A client connects during a network node failure','The client sends to 203.0.113.80:80. The network node that holds the gateway port of R has just stopped. No amphora exists to fail over.',{http:'—',amp:'none: no amphora'},{check:'curl -v http://203.0.113.80/'});
      add('fip','tun','Network node · router R','OVN moves the gateway port of R','The gateway port of R is scheduled on several chassis with priorities. BFD detects the failed chassis. The next chassis claims the port and announces 203.0.113.80 with gratuitous ARP.',{},
        {check:'ovn-nbctl lrp-get-gateway-chassis <lrp-name>; ovn-sbctl show'});
      add('R','tun','Network node · router R','The new chassis applies the same load balancer','The flows of the Load_Balancer row already exist on every chassis. Octavia does nothing and the provisioning status does not change.',{prov:'ACTIVE (unchanged)'});
      add('vmC','tun','compute02 · VM C','VM C answers','The translation to 10.10.2.33 works as before.',{});
      add('web','tun','Internet','The client receives HTTP 200','The client saw a short interruption, then normal service. <code>openstack loadbalancer failover</code> is not supported by the OVN provider: there is nothing to rebuild.',{http:'200 OK'});
      return {hops:H,kind,meaning:'With OVN, high availability comes from the distributed flows and the gateway chassis of the router. Octavia has no amphora to replace.'};
    }
    add('amp1','ctl','compute01 · amphora-1','amphora-1 stops','The guest kernel of amphora-1 stops. Nova still shows the server ACTIVE.',{amp:'amphora-1 ALLOCATED',role:as?'amphora-1 MASTER, amphora-2 BACKUP':'STANDALONE',prov:'ACTIVE',http:as?'200 OK':'connections fail'},
      {obs:as?'For a moment, clients that use the VIP get no answer.':'Every client of lb-web gets a timeout.',check:'openstack console log show <amphora-1-server-id>'});
    if(as){
      add('amp2','lan1','compute02 · amphora-2','keepalived on amphora-2 takes the VIP','amphora-1 sends VRRP advertisements every <code>vrrp_advert_int</code> (1 s) on LAN 1. They stop. amphora-2 becomes MASTER, adds 10.10.1.100 and sends gratuitous ARP.',{role:'amphora-2 MASTER'},
        {obs:'The ARP table of R now maps 10.10.1.100 to the MAC of the base port of amphora-2.',check:'openstack loadbalancer amphora list --loadbalancer lb-web -c role -c status'});
      add('web','tun','Internet','Clients reach lb-web through amphora-2','New connections work after a few seconds. Open connections through amphora-1 are lost and the clients reconnect.',{http:'200 OK (new connections)'});
      add('amp2','ctl','compute02 · amphora-2','amphora-2 keeps sending heartbeats','The health manager receives heartbeats from amphora-2 only.',{});
    }
    add('hm','ctl','Controller · health manager','amphora-1 is stale','No heartbeat from amphora-1 for <code>heartbeat_timeout</code> (60 s). The health manager marks it stale and starts a failover flow. <code>failover_threads</code> limits parallel failovers.',{prov:'PENDING_UPDATE'},
      {obs:'The health manager log names the stale amphora and starts the failover.',check:'grep -i "stale amphora" /var/log/octavia/octavia-health-manager.log'});
    if(f==='breaker')return fail({title:'The circuit breaker stops the failover',desc:'compute01 lost its network. Four amphorae became stale at the same time and <code>failover_threshold</code> is 3. The health manager stops automatic failovers and sets the stale amphorae to FAILOVER_STOPPED.',s:{amp:'amphora-1 FAILOVER_STOPPED',prov:'ACTIVE'},obs:'The log says that the stale amphora count reached the threshold.',check:'openstack loadbalancer amphora list --status FAILOVER_STOPPED'});
    add('nova','ext','Controller · Nova','The health manager asks Nova for amphora-3','The failover flow builds a new amphora with the same flavor and image tag.'+(as?' The server group still applies: amphora-3 cannot run on compute02, where amphora-2 runs.':''),{amp:'amphora-3 BOOTING'});
    add(as?'nc1':'nc2','ctl',(as?'compute01':'compute02')+' · nova-compute','Nova places amphora-3 on '+(as?'compute01':'compute02'),'The scheduler finds a host with room.'+(as?' compute01 is healthy: only the guest of amphora-1 failed.':''),{},
      {fail:'NoValidHost stops the failover.',check:'openstack server show <amphora-3-server-id> -c OS-EXT-SRV-ATTR:host -c fault'});
    if(f==='novalid')return fail({n:'nova',place:'Controller · Nova',title:as?'No host satisfies anti-affinity':'Nova finds no valid host',desc:as?'amphora-2 runs on compute02, and no other host has room. The strict anti-affinity policy forbids compute02. The failover fails. lb-web keeps working on amphora-2 alone, without a standby.':'No host has room for the amphora flavor. The failover fails and lb-web has no amphora.',s:{amp:'amphora-3 ERROR',prov:'ERROR'},check:'openstack server show <amphora-3-server-id> -c fault'});
    add(as?'amp1':'amp2','ctl',(as?'compute01':'compute02')+' · amphora-3','amphora-3 boots','amphora-3 gets a new address on lb-mgmt-net.',{});
    add('hm','ctl','Controller · health manager','The health manager reaches the new agent','The failover flow connects to the agent of amphora-3 over lb-mgmt-net. Failover connections use their own retry options.',{});
    add('neutron','ext','Controller · Neutron','The ports move to amphora-3','A new base port on LAN 1 gets the allowed address pair 10.10.1.100. A new port on LAN 2 serves VM C. The ports of amphora-1 are deleted.',{},
      {check:'openstack port list --device-owner Octavia --network lan1'});
    add('hm','ctl','Controller · health manager','The health manager sends the configuration','The flow sends the listener and pool configuration'+(as?' and the VRRP configuration':'')+' to the agent of amphora-3.',{});
    add(as?'amp1':'amp2','ctl',(as?'compute01':'compute02')+' · amphora-3',as?'amphora-3 joins as BACKUP':'amphora-3 serves the VIP',as?'keepalived on amphora-3 sees amphora-2 as MASTER and stays BACKUP. The flow deletes the server of amphora-1 and marks lb-web ACTIVE.':'amphora-3 adds 10.10.1.100 and starts HAProxy. The flow deletes the server of amphora-1 and marks lb-web ACTIVE.',
      {prov:'ACTIVE',amp:'amphora-3 ALLOCATED',role:as?'amphora-2 MASTER, amphora-3 BACKUP':'STANDALONE',http:'200 OK'},{check:'openstack loadbalancer amphora list --loadbalancer lb-web'});
    return {hops:H,kind,meaning:as?'VRRP restored the traffic in seconds. The health manager restored the redundancy one minute later. The two repairs are independent: a failed failover leaves a working load balancer without a standby.':'In SINGLE topology, the outage lasts from the failure until amphora-3 serves the VIP: at least heartbeat_timeout plus the boot time of a server.'};
  }
  /* https */
  add('cli','ext','Client','alice stores the certificate in Barbican','alice packs the certificate, the key and the intermediates into one PKCS12 file and runs <code>openstack secret store --name lb-web-tls -t application/octet-stream -e base64 --payload "$(base64 &lt; server.p12)"</code>.',{lis:'—'},
    {obs:'Barbican returns a secret reference (an HTTPS URL).',check:'openstack secret list --name lb-web-tls'});
  add('barb','ext','Controller · Barbican','Barbican stores the secret','The secret belongs to project demo. Only users of demo can read it.',{});
  add('oapi','ext','Controller · API','alice requests a TERMINATED_HTTPS listener','<code>openstack loadbalancer listener create --protocol TERMINATED_HTTPS --protocol-port 443 --default-tls-container-ref &lt;secret-ref&gt; --default-pool pool-web lb-web</code>.',{});
  if(ovn){
    add('cli','ext','Client','The API rejects the protocol','The OVN provider supports TCP, UDP and SCTP. It cannot terminate TLS. The API returns an error that names the provider. No listener is created.',{lis:'not created',http:'error: not supported by provider ovn'},
      {obs:'Use a TCP listener on 443 and terminate TLS in the members, or use the amphora provider.',check:'openstack loadbalancer provider list'});
    return {hops:H,kind,meaning:'The provider decides which features exist. The API asks the provider before it records anything, so the error comes back at once.'};
  }
  add('barb','ext','Controller · Barbican','The API gives the Octavia service user access','With <code>barbican_auth = barbican_acl_auth</code>, the API uses the token of alice to add a read ACL for the Octavia service user to the secret. It then loads the bundle and checks that it parses.',{},
    {obs:'<code>openstack acl get &lt;secret-ref&gt;</code> lists the Octavia service user.',fail:'If the ACL cannot be added or the bundle does not parse, the API rejects the listener.',check:'openstack acl get <secret-ref>'});
  if(f==='acl')return fail({title:'The Octavia service user gets no access',desc:'The secret belongs to another project, and alice cannot change its ACL. The API cannot read the certificate. It rejects the request and creates no listener.',s:{lis:'not created',http:'error: certificate cannot be retrieved'},check:'openstack secret get <secret-ref>; openstack acl get <secret-ref>'});
  add('oapi','ctl','Controller · API','The API records the listener','The listener is PENDING_CREATE. lb-web is PENDING_UPDATE: it is locked until the worker ends.',{lis:'PENDING_CREATE',prov:'PENDING_UPDATE'});
  add('worker','ctl','Controller · worker','The worker starts the listener flow','The worker receives the cast from RabbitMQ.',{});
  add('barb','ext','Controller · Barbican','The worker reads the certificate','The worker reads the secret as the Octavia service user. The ACL from the API step allows it.',{});
  add('amp1','ctl','compute01 · '+amps,'The agent installs the PEM and reloads HAProxy','The worker sends the certificate and the new HAProxy configuration to the agent'+(as?' of each amphora':'')+' over port 9443. HAProxy binds 10.10.1.100:443 with the certificate. The worker marks the listener and lb-web ACTIVE.',{lis:'ACTIVE',prov:'ACTIVE'},
    {obs:'The listener is ACTIVE. <code>openssl s_client</code> shows the certificate of lb-web.',check:'openstack loadbalancer listener show listener-https -c provisioning_status'});
  if(f==='ca')return fail({title:'The TLS session to the agent fails',desc:'An operator replaced the client CA on the controllers, but the amphorae still trust the old one. The agent rejects the client certificate of the worker. After the retries, the listener goes to ERROR. The amphora keeps serving the old configuration.',s:{lis:'ERROR'},obs:'The worker log shows TLS handshake errors for '+OLAB.amp1.mgmt+':9443.',check:'openssl s_client -connect '+OLAB.amp1.mgmt+':9443 -cert /etc/octavia/certs/client.cert-and-key.pem -CAfile /etc/octavia/certs/server_ca.cert.pem'});
  add('web','tun','Internet','The client connects to https://203.0.113.80/','R translates the floating IP to the VIP. The client starts a TLS handshake with HAProxy.',{},{check:'openssl s_client -connect 203.0.113.80:443 -servername www.example.com'});
  add('amp1','tun','compute01 · amphora-1','HAProxy terminates TLS','HAProxy completes the handshake with the certificate from Barbican. It decrypts the request. The default TLS versions are TLSv1.2 and TLSv1.3.',{});
  add('vmA','tun','compute01 · VM A','VM A receives plain HTTP','HAProxy sends the request to VM A on port 80 from '+OLAB.amp1.lan1+'. The pool does not use TLS, so this leg is not encrypted.',{src:OLAB.amp1.lan1+' (amphora-1 on LAN 1)',http:'200 OK over TLS'},
    {obs:'The access log of VM A shows a plain HTTP request.',check:'openstack loadbalancer pool show pool-web -c tls_enabled'});
  return {hops:H,kind,meaning:'The certificate passed through three trust decisions: alice owned the secret, the API gave the Octavia service user read access, and the worker used its own TLS session to install the PEM in the amphora. A failure in any of them stops the listener, not the existing traffic.'};
}

/* ---------- sequence figures ---------- */
const OSEQ={
  create:{
    single:{title:'Create lb-web, SINGLE topology',lanes:['CLI','octavia-api','octavia-worker','Glance · Nova','Neutron','amphora-1 agent'],msgs:[
      [0,1,'POST /v2/lbaas/loadbalancers','api'],[1,4,'create VIP port 10.10.1.100','api'],[1,1,'row: PENDING_CREATE, OFFLINE','db'],[1,0,'201 Created','api'],[1,2,'create_load_balancer (cast)','rpc'],
      [2,3,'image by tag; boot server on lb-mgmt-net','api'],[3,5,'amphora-1 boots; agent listens on :9443','local'],[2,5,'HTTPS :9443, two-way TLS (retries)','pkt'],
      [2,4,'base port on LAN 1 + allowed address pair .100','api'],[2,5,'plug VIP into namespace amphora-haproxy','pkt'],[5,5,'UDP heartbeats to :5555 every 10 s','local'],[2,2,'ACTIVE, ONLINE; amphora ALLOCATED','db']]},
    as:{title:'Create lb-web, ACTIVE_STANDBY topology',lanes:['CLI','octavia-api','octavia-worker','Glance · Nova','Neutron','amphora-1','amphora-2'],msgs:[
      [0,1,'POST loadbalancers --flavor lb-ha','api'],[1,4,'create VIP port 10.10.1.100','api'],[1,0,'201 Created, PENDING_CREATE','api'],[1,2,'create_load_balancer (cast)','rpc'],
      [2,3,'server group anti-affinity; boot two servers','api'],[3,5,'amphora-1 on compute01','local',1],[3,6,'amphora-2 on compute02','local',1],[2,5,'TLS to both agents','pkt'],
      [2,4,'two base ports, both with pair .100','api'],[2,6,'keepalived: VRRP on LAN 1, priorities','pkt'],[5,6,'VRRP adverts every 1 s','pkt'],[5,5,'MASTER holds .100','local'],[2,2,'ACTIVE, ONLINE','db']]},
    ovn:{title:'Create lb-web, OVN provider',lanes:['CLI','octavia-api + OVN driver','Neutron','OVN NB DB','northd · ovn-controller','driver agent'],msgs:[
      [0,1,'POST loadbalancers --provider ovn','api'],[1,2,'create VIP port 10.10.1.100','api'],[1,0,'201 Created, PENDING_CREATE','api'],[1,3,'Load_Balancer row (OVSDB)','db'],
      [3,4,'logical flows → OpenFlow on every chassis','local'],[1,5,'status update (unix socket)','local'],[5,5,'ACTIVE, ONLINE in the Octavia DB','db']]}
  },
  mgmt:{title:'Control traffic on lb-mgmt-net',lanes:['octavia-worker','amphora agent :9443','health manager :5555','housekeeping'],msgs:[
    [0,1,'HTTPS with client certificate (client CA on the amphora)','pkt'],[1,0,'server certificate (signed by the server CA)','pkt'],[0,1,'PUT config, PEM, VIP; reload HAProxy','api'],
    [1,2,'UDP heartbeat every 10 s, signed with heartbeat_key','pkt'],[2,2,'amphora_health.last_update; member status','db'],[3,3,'every cert_interval (3600 s): check cert_expiration','db'],[3,1,'rotate the amphora certificate before expiry','pkt']]},
  failover:[
    {title:'Failover in SINGLE topology',lanes:['amphora-1','health manager','Nova','Neutron','amphora-3','client'],msgs:[
      [0,1,'heartbeats stop','note'],[1,1,'stale after heartbeat_timeout (60 s)','db'],[1,2,'boot amphora-3','api'],[2,4,'server ACTIVE on a host','local'],[1,3,'new base port, pair .100; delete old ports','api'],
      [1,4,'configure VIP, listeners, pools','pkt'],[1,2,'delete amphora-1','api'],[5,4,'traffic again (outage until here)','pkt'],[1,1,'lb-web ACTIVE','db']]},
    {title:'Failover in ACTIVE_STANDBY topology',lanes:['amphora-1 MASTER','amphora-2 BACKUP','health manager','Nova · Neutron','amphora-3','client'],msgs:[
      [0,1,'VRRP adverts stop','note'],[1,1,'becomes MASTER; gratuitous ARP for .100','local'],[5,1,'traffic again after a few seconds','pkt'],[2,2,'amphora-1 stale after 60 s','db'],
      [2,3,'boot amphora-3 (anti-affinity), new ports','api'],[2,4,'configure as BACKUP','pkt'],[2,3,'delete amphora-1','api'],[2,2,'lb-web ACTIVE, redundancy back','db']]}
  ]
};

/* 01.3 What is inside lb-web? A containment picture: the object tree on top, the hosts and networks below.
   o.mode: 'objects' | 'run' | 'status' | 'fail' | 'l7' | 'as'. */
function lbTreeSVG(o={}){
  const id=o.id||'lbt',m=o.mode||'objects',as=m==='as',INK='#1b2430',MUT='#56606c',ACC='#a0186a',RED='#c0262d',AMB='#b06a00',GRN='#0d8a5a',
    C={mgmt:'#475569',lan1:'#2563eb',lan2:'#0d8a5a'},Y={mgmt:352,lan1:382,lan2:412};
  const HI={objects:['lb','lh','lhs','l7','pw','hm','ma','mc','ps','ref'],run:['bands','c1','c2','amp1','vma','vmc','links','ma','mc'],status:null,
    fail:['lb','lh','lhs','pw','hm','ma','mc','amp1','vmc','c1','c2','bands','links'],l7:['lb','lh','l7','ps','ref7','amp1','c1','bands'],as:['lb','bands','c1','c2','amp1','amp2']}[m];
  const MARK={fail:{mc:RED,vmc:RED},l7:{l7:ACC,ps:ACC},as:{amp1:ACC,amp2:ACC}}[m]||{};
  const TAG=m==='status'?{lb:['ACTIVE · ONLINE',GRN],lh:['ACTIVE · ONLINE',GRN],lhs:['ACTIVE · ONLINE',GRN],pw:['ACTIVE · ONLINE',GRN],ma:['ACTIVE · ONLINE',GRN],mc:['ACTIVE · ONLINE',GRN]}
    :m==='fail'?{lb:['ACTIVE · DEGRADED',AMB],lh:['ACTIVE · DEGRADED',AMB],lhs:['ACTIVE · DEGRADED',AMB],pw:['ACTIVE · DEGRADED',AMB],ma:['ACTIVE · ONLINE',GRN],mc:['ACTIVE · ERROR',RED]}:{};
  const t=(x,y,s,sz=15,fill=INK,a='')=>'<text x="'+x+'" y="'+y+'"'+a+' style="fill:'+fill+';font-size:'+sz+'px">'+s+'</text>';
  const B='font-weight="600"',E=' text-anchor="end"';
  const g=(k,inner)=>'<g data-k="'+k+'"'+(HI&&!HI.includes(k)?' opacity="0.3"':'')+'>'+inner+'</g>';
  const box=(k,x,y,w,h,fill='none',dash='')=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="'+fill+'" stroke="'+(MARK[k]||INK)+'" stroke-width="'+(MARK[k]?3:1.5)+'"'+(dash?' stroke-dasharray="'+dash+'"':'')+'/>';
  const tag=(k,x,y)=>TAG[k]?t(x,y,TAG[k][0],13,TAG[k][1],E+' '+B):'';
  const ref=(pts,label,lx,ly)=>'<path d="M'+pts.map(p=>p.join(',')).join(' L')+'" fill="none" stroke="'+MUT+'" stroke-width="1.5" stroke-dasharray="6 4" marker-end="url(#'+id+'-a)"/>'+(label?t(lx,ly,label,12,MUT):'');
  const port=(x,top,net,label)=>'<line x1="'+x+'" y1="'+(top-5)+'" x2="'+x+'" y2="'+Y[net]+'" stroke="'+C[net]+'" stroke-width="2"/><circle cx="'+x+'" cy="'+Y[net]+'" r="4" fill="'+C[net]+'"/><rect x="'+(x-5)+'" y="'+(top-5)+'" width="10" height="10" fill="'+C[net]+'"/>'+t(x+6,436,label,12,C[net]);
  const vm=(k,x,y,w,title,lines,fill='#fbfcfd',dash='')=>box(k,x,y,w,100,fill,dash)+'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="24" fill="'+(dash?'#c3cad2':INK)+'"/>'+t(x+10,y+17,title,15,dash?INK:'#eef1f4','  '+B)+lines.map((l,i)=>t(x+10,y+46+i*20,l,13,INK)).join('');
  let s='<svg xmlns="http://www.w3.org/2000/svg" class="topo lbtree" viewBox="0 0 1000 660" role="img" aria-labelledby="'+id+'-t '+id+'-d"><title id="'+id+'-t">What is inside lb-web</title><desc id="'+id+'-d">The load balancer lb-web, VIP 10.10.1.100, provider amphora, contains two listeners and two pools. listener-http, HTTP port 80, holds the L7 policy static that sends paths that start with /static to pool-static. listener-https, TERMINATED_HTTPS port 443, uses a certificate from Barbican. Both listeners use pool-web as the default pool. pool-web holds the health monitor hm-web and the members vm-a 10.10.1.11 and vm-c 10.10.2.33, port 80. Below, three networks: lb-mgmt-net 172.31.0.0/24, LAN 1 10.10.1.0/24 and LAN 2 10.10.2.0/24. amphora-1 runs on compute01 with ports on all three networks; the VIP is an allowed address pair on its LAN 1 port. VM A runs on compute01 on LAN 1. VM C runs on compute02 on LAN 2. amphora-2 runs on compute02 only in ACTIVE_STANDBY.</desc>';
  s+='<defs><marker id="'+id+'-a" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="8" markerHeight="8" orient="auto"><path d="M0,0 L8,4 L0,8 z" fill="'+MUT+'"/></marker></defs>';
  /* the object tree */
  s+=g('lb',box('lb',20,14,960,296)+t(36,42,'lb-web',20,INK,' '+B)+t(110,42,'VIP 10.10.1.100 · provider amphora · topology '+(as?'ACTIVE_STANDBY':'SINGLE'),14,MUT)+tag('lb',964,42));
  s+=g('lh',box('lh',40,60,300,150)+t(56,84,'listener-http',16,INK,' '+B)+t(56,104,'HTTP · port 80',13,MUT)+tag('lh',330,84));
  s+=g('l7',box('l7',56,118,268,80,'#fbfcfd')+t(68,140,'L7 policy static',15,INK,' '+B)+t(68,160,'rule: PATH STARTS_WITH /static',13)+t(68,180,'action: REDIRECT_TO_POOL',13));
  s+=g('lhs',box('lhs',40,222,300,78)+t(56,246,'listener-https',16,INK,' '+B)+t(56,266,'TERMINATED_HTTPS · port 443',13,MUT)+t(56,286,'certificate from Barbican',13,MUT)+tag('lhs',330,246));
  s+=g('pw',box('pw',420,60,380,240)+t(436,84,'pool-web',16,INK,' '+B)+t(436,104,'ROUND_ROBIN · HTTP',13,MUT)+tag('pw',790,84));
  s+=g('hm',box('hm',436,114,348,44,'#fbfcfd')+t(448,133,'health monitor hm-web',14,INK,' '+B)+t(448,151,'HTTP · delay 5 s · timeout 3 s · max retries 3',12,MUT));
  s+=g('ma',box('ma',436,168,348,56,'#fbfcfd')+t(448,190,'member vm-a',15,INK,' '+B)+t(448,212,'10.10.1.11 : 80 · subnet of LAN 1',13)+tag('ma',774,190));
  s+=g('mc',box('mc',436,234,348,56,'#fbfcfd')+t(448,256,'member vm-c',15,INK,' '+B)+t(448,278,'10.10.2.33 : 80 · subnet of LAN 2',13)+tag('mc',774,256));
  s+=g('ps',box('ps',820,60,145,240)+t(834,84,'pool-static',16,INK,' '+B)+t(834,108,'its members are',12,MUT)+t(834,124,'not in this figure',12,MUT));
  s+=g('ref',ref([[340,96],[418,96]],'default pool',346,90)+ref([[340,262],[418,262]],'default pool',346,256));
  s+=g('ref7',ref([[324,150],[356,150],[356,52],[892,52],[892,58]],'redirect',600,48));
  /* networks and hosts */
  s+=g('bands',[['mgmt','lb-mgmt-net · 172.31.0.0/24'],['lan1','LAN 1 · 10.10.1.0/24'],['lan2','LAN 2 · 10.10.2.0/24']].map(([n,l])=>'<line x1="20" y1="'+Y[n]+'" x2="980" y2="'+Y[n]+'" stroke="'+C[n]+'" stroke-width="5"/>'+t(976,Y[n]-7,l,13,C[n],E+' '+B)).join(''));
  s+=g('c1','<rect x="20" y="446" width="470" height="164" fill="none" stroke="'+INK+'" stroke-width="2"/>'+t(476,600,'compute01',16,INK,E+' '+B));
  s+=g('c2','<rect x="510" y="446" width="470" height="164" fill="none" stroke="'+INK+'" stroke-width="2"/>'+t(966,600,'compute02',16,INK,E+' '+B));
  s+=g('amp1',vm('amp1',40,478,250,'amphora-1',as?['HAProxy · keepalived MASTER','holds the VIP 10.10.1.100']:['HAProxy · STANDALONE','topology SINGLE'])+port(60,478,'mgmt','.107')+port(100,478,'lan2','.104')+port(140,478,'lan1','.104 + VIP .100'));
  s+=g('amp2',as?vm('amp2',530,478,250,'amphora-2',['HAProxy · keepalived BACKUP','takes the VIP on failure'])+port(550,478,'mgmt','.145')+port(590,478,'lan2','.105')+port(630,478,'lan1','.105 + VIP .100')
    :'<g opacity="0.45">'+vm('amp2',530,478,250,'amphora-2',['exists only with','ACTIVE_STANDBY'],'none','6 4')+'</g>');
  s+=g('vma',vm('vma',320,478,150,'VM A',['web server :80','10.10.1.11'])+port(345,478,'lan1','.11'));
  s+=g('vmc',vm('vmc',830,478,140,'VM C',m==='fail'?['HTTP check','fails']:['web server :80','10.10.2.33'])+port(900,478,'lan2','.33'));
  s+=g('links',ref([[436,196],[405,196],[405,474]])+ref([[784,262],[810,262],[810,530],[826,530]]));
  /* legend */
  s+=t(20,646,'Solid box: contains',13,INK)+'<line x1="170" y1="642" x2="210" y2="642" stroke="'+MUT+'" stroke-width="1.5" stroke-dasharray="6 4"/>'+t(216,646,'refers to: default pool, redirect, member address',13,INK)+'<rect x="560" y="636" width="10" height="10" fill="'+C.lan1+'"/>'+t(576,646,'Neutron port, with its fixed IP on the network above',13,INK);
  return s+'</svg>';
}

/* standalone SVG exports (tools/export-svg.mjs) */
const FIGURES=[
  {file:'octavia-inside-lb-web.svg',svg:()=>lbTreeSVG({id:'lbx'})},
  {file:'octavia-architecture.svg',model:()=>octModel('as'),opts:{id:'oa'}},
  {file:'create-single.svg',model:()=>octModel('single'),opts:{id:'oc',route:octWalk('single','create').hops,animate:false}},
  {file:'request-amphora.svg',model:()=>octModel('as'),opts:{id:'or',route:octWalk('as','request').hops,animate:false}},
  {file:'request-ovn.svg',model:()=>octModel('ovn'),opts:{id:'ov',route:octWalk('ovn','request').hops,animate:false}},
  {file:'failover-active-standby.svg',model:()=>octModel('as'),opts:{id:'of',route:octWalk('as','failover').hops,animate:false}}
];
if(typeof module!=='undefined')module.exports={OLAB,OVAR,octModel,OFOCUS,OSTATE,OSC,octFaults,octWalk,OSEQ,lbTreeSVG,FIGURES};
