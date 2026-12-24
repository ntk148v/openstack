/* Placement guide diagram models (/placement/). Plain data for topoSVG() and seqSVG() in src/diagram-lib.js.
   Authoritative copy: this file. tools/build.mjs inlines it into <script id="models"> in placement/index.html.
   Colour roles: ext = REST over HTTPS, ctl = database and RPC, tun = data path (migration stream), lan1 = guest NIC. */

/* The lab for the request explorer. v = flat | nested | sharing */
function placementModel(v='flat'){
  const N={},E=[],p=(i,x,y,w,label,sub,o={})=>{N[i]={t:'proc',x,y,w,h:42,label,sub,...o}},e=(a,b,o={})=>E.push([a,b,o]);
  const G=[{x:10,y:104,w:600,h:200,label:'Controllers · ctl1 to ctl3'},{x:630,y:104,w:360,h:200,label:'Placement records · placement DB'},
    {x:10,y:322,w:980,h:262,label:'Cell 1'},{x:24,y:376,w:460,h:198,label:'compute01',sub:'10.30.0.11'},{x:500,y:376,w:476,h:198,label:'compute02',sub:'10.30.0.12'}];
  p('cli',100,36,170,'Operator · CLI','openstack · osc-placement',{h:38});p('ks',300,36,150,'Keystone','tokens · catalog',{h:38});
  N.api={t:'bar',x1:20,x2:980,y:84,label:'HTTPS endpoints · Placement on :8778 · a Keystone token on every call',net:'ext',lx:440};
  p('napi',100,150,150,'nova-api','REST · policy · quota');p('sc',310,150,160,'super conductor','build and move tasks');p('sch',515,150,160,'nova-scheduler','candidates · filters · claim');
  N.amq={t:'bar',x1:20,x2:600,y:207,label:'API message queue · RPC',net:'ctl',lx:22};
  p('apidb',310,262,160,'nova_api DB','request specs · mappings');p('plc',515,262,160,'placement-api','WSGI · policy · microversions');
  N.rows={t:'bar',x1:640,x2:980,y:207,label:'rows in the placement DB',net:'ctl',lx:642};
  p('cn1',720,150,160,'compute01','root provider');p('cn2',900,150,160,'compute02','root provider');
  p('con',720,262,160,'vm-a','consumer · allocations');
  if(v==='nested')p('gpu',900,262,160,'pGPU child','child of compute02 · VGPU');
  if(v==='sharing')p('ss',900,262,160,'ceph-vms','sharing · DISK_GB · agg-ceph');
  N.cmq={t:'bar',x1:20,x2:980,y:350,label:'cell1 message queue · RPC',net:'ctl',lx:300};
  p('nc1',140,428,180,'nova-compute','resource tracker');N.vmA={t:'vm',x:370,y:428,w:170,h:42,label:'VM A · vm-a',sub:'m1.small · QEMU/KVM',net:'lan1'};
  p('hw1',140,518,180,'host resources','8 CPUs · 16 GB · 500 GB');
  p('nc2',620,428,180,'nova-compute','resource tracker');N.vmT={t:'vm',x:850,y:428,w:170,h:42,label:'vm-a after a move',sub:'QEMU/KVM',net:'lan1',ghost:1};
  p('hw2',620,518,180,'host resources','16 CPUs · 64 GB · 1000 GB');
  if(v==='nested')p('pgpu',850,518,170,'physical GPU','0000:84:00.0 · mdev');
  for(const i of ['cli','ks','napi'])e(i,'api',{net:'ext'});
  e('napi','amq',{net:'ctl'});e('sc','amq',{net:'ctl'});e('sch','amq',{net:'ctl',jump:1});
  e('sc','apidb',{label:'SQL',jump:1});e('sch','plc',{net:'ext',label:'REST',jump:1,lx:18});
  e('sc','plc',{net:'ext',label:'REST',pts:[[390,150],[412,150],[412,262],[435,262]]});
  e('plc','api',{net:'ext',pts:[[595,252],[614,252],[614,84]]});
  e('plc','rows',{label:'SQL',pts:[[595,272],[650,272],[650,207]]});
  for(const i of ['cn1','cn2','con'])e(i,'rows');if(v==='nested')e('gpu','rows');if(v==='sharing')e('ss','rows');
  e('sc','cmq',{net:'ctl',pts:[[230,150],[205,150],[205,350]]});
  e('nc1','cmq',{net:'ctl'});e('nc2','cmq',{net:'ctl'});
  e('nc1','api',{net:'ext',label:'REST',pts:[[50,428],[16,428],[16,84]]});e('nc2','api',{net:'ext',label:'REST',pts:[[620,407],[620,380],[622,380],[622,84]]});
  e('nc1','vmA',{label:'libvirt'});e('nc1','hw1',{label:'reads'});e('nc2','vmT',{label:'libvirt'});e('nc2','hw2',{label:'reads'});
  if(v==='nested')e('nc2','pgpu',{label:'mdev',pts:[[710,440],[740,440],[740,518],[765,518]]});
  e('vmA','vmT',{net:'tun',label:'migration'});
  return {w:1000,h:600,nodes:N,edges:E,groups:G,title:'Placement in the lab ('+v+'): callers, placement-api and its records',
    desc:'Clients and services call placement-api over HTTPS with a Keystone token. placement-api reads and writes the placement database: resource providers, inventories, traits, aggregates and the allocations of each consumer. nova-compute on compute01 and compute02 reports inventories. nova-scheduler reads allocation candidates and claims. The super conductor moves allocations during a migration.'};
}

/* Who calls Placement. k = 0 Nova only | 1 with Neutron | 2 with Cyborg | 3 everything */
function callersModel(){
  const N={},E=[],p=(i,x,y,w,label,sub,o={})=>{N[i]={t:'proc',x,y,w,h:42,label,sub,...o}},e=(a,b,o={})=>E.push([a,b,o]);
  const G=[{x:20,y:118,w:300,h:250,label:'Nova'},{x:350,y:118,w:300,h:250,label:'Placement service',sub:'ctl1 to ctl3'},{x:680,y:118,w:300,h:250,label:'Other services',sub:'optional'}];
  p('op',170,36,200,'Operator','openstack CLI · osc-placement',{h:38});p('ks',830,36,180,'Keystone','token validation',{h:38});
  N.api={t:'bar',x1:20,x2:980,y:88,label:'HTTPS · https://api.example.com:8778 · OpenStack-API-Version: placement 1.x',net:'ext',lx:300};
  p('nc',170,170,220,'nova-compute','resource tracker: inventories, traits');p('sch',170,250,220,'nova-scheduler','allocation candidates, claims');p('sc',170,330,220,'nova-conductor','moves, migration consumers');
  p('plc',500,170,200,'placement-api','policy · microversions · queries');p('pdb',500,290,200,'placement DB','providers · inventories · allocations');
  p('neu',830,170,220,'Neutron server','bandwidth and packet-rate providers',{dash:1});p('cyb',830,250,220,'Cyborg','accelerator providers',{dash:1});
  N.note={t:'note',x:830,y:330,w:240,h:44,lines:['Each service writes','only its own providers']};
  e('op','api',{net:'ext'});e('ks','api',{net:'ext'});e('nc','api',{net:'ext'});e('plc','api',{net:'ext'});e('neu','api',{net:'ext',dash:1});
  e('sch','api',{net:'ext',pts:[[60,250],[40,250],[40,88]]});e('sc','api',{net:'ext',pts:[[60,330],[30,330],[30,88]]});
  e('cyb','api',{net:'ext',dash:1,pts:[[940,250],[966,250],[966,88]]});
  e('plc','pdb',{label:'SQL'});
  return {w:1000,h:380,nodes:N,edges:E,groups:G,title:'Who calls Placement',
    desc:'nova-compute writes the inventories and traits of each compute node. nova-scheduler reads allocation candidates and writes claims. nova-conductor moves allocations during migrations. Neutron and Cyborg can write child providers for bandwidth and accelerators. placement-api stores everything in the placement database.'};
}

/* Sequence diagrams: lanes, then [from, to, label, kind] */
const PL_SEQ={
  claim:{title:'Schedule and claim m1.small for vm-a',lanes:['nova-scheduler','placement-api','placement DB','super conductor','nova-compute (compute01)'],msgs:[
    [3,0,'select_destinations (call)','rpc'],
    [0,1,'GET /allocation_candidates?resources=VCPU:1,MEMORY_MB:2048,DISK_GB:20','api'],[1,2,'providers with free capacity and the traits','db'],
    [1,0,'200 · allocation_requests + provider_summaries','api'],[0,0,'filters and weighers sort the hosts','local'],
    [0,1,'PUT /allocations/vm-a · consumer_generation null','api'],[1,2,'check capacity · write rows · provider generation + 1','db'],
    [1,0,'204 No Content','api'],[0,3,'host and alternates (RPC reply)','rpc'],[3,4,'build_and_run_instance (cast)','rpc'],[4,4,'local claim in the resource tracker','local']]},
  pgen:{title:'Provider generation: two writers, one provider',lanes:['nova-compute (compute01)','placement-api','nova-scheduler'],msgs:[
    [0,1,'GET /resource_providers/compute01 → generation 42','api'],[2,1,'PUT /allocations/vm-b on compute01','api'],[1,1,'compute01 generation 42 → 43','local'],
    [0,1,'PUT inventories · resource_provider_generation 42','api'],[1,0,'409 placement.concurrent_update','api'],
    [0,1,'GET again → generation 43','api'],[0,1,'PUT inventories · resource_provider_generation 43','api'],[1,0,'200 · generation 44','api']]},
  cgen:{title:'Consumer generation: two writers, one consumer',lanes:['nova-conductor','placement-api','second writer'],msgs:[
    [0,1,'GET /allocations/vm-a → consumer_generation 1','api'],[2,1,'PUT /allocations/vm-a · consumer_generation 1','api'],[1,1,'vm-a generation 1 → 2','local'],
    [0,1,'POST /allocations · vm-a consumer_generation 1','api'],[1,0,'409 placement.concurrent_update','api'],
    [0,1,'GET again, compute the change again','api'],[0,1,'POST /allocations · vm-a consumer_generation 2','api'],[1,0,'204 No Content','api']]},
  live:{title:'Allocations during a live migration of vm-a',lanes:['super conductor','nova-scheduler','placement-api','compute02 (dest)','compute01 (source)'],msgs:[
    [0,2,'POST /allocations: compute01 usage moves from vm-a to the migration consumer','api'],
    [0,1,'select_destinations (call) · compute01 is ignored','rpc'],[1,2,'GET /allocation_candidates','api'],[1,2,'PUT /allocations/vm-a → compute02','api'],
    [0,3,'check the destination (call)','rpc'],[4,3,'libvirt copies the memory','pkt'],[3,3,'vm-a runs on compute02','local'],
    [4,2,'remove the allocation of the migration consumer','api'],[2,2,'compute01 usage drops · generation + 1','local']]}
};

/* Standalone SVG exports (tools/export-svg.mjs) */
const FIGURES=[
  {file:'placement-lab-flat.svg',model:()=>placementModel('flat'),opts:{id:'pf'}},
  {file:'placement-lab-nested.svg',model:()=>placementModel('nested'),opts:{id:'pn'}},
  {file:'placement-lab-sharing.svg',model:()=>placementModel('sharing'),opts:{id:'ps'}},
  {file:'placement-callers.svg',model:()=>callersModel(),opts:{id:'pc'}}
];
if(typeof module!=='undefined')module.exports={placementModel,callersModel,PL_SEQ,FIGURES};
