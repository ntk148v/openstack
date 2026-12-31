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
/* 01.3 What can each provider still give? A containment picture, not a topology.
   o.focus: 'prov' | 'inv' | 'trait' | 'agg' highlights one kind of object.
   o.sup: {providerId:[resource classes it supplies]} for a request; other providers are muted. o.bad: providers that a required trait removes. */
const PL_PROV={
  c01:{name:'compute01',sub:'root provider',x:30,w:270,traits:['HW_CPU_X86_AVX2'],inv:[['VCPU',8,0,4.0,12],['MEMORY_MB',16384,512,1.0,9728],['DISK_GB',500,0,1.0,200]]},
  c02:{name:'compute02',sub:'root provider',x:316,w:390,traits:['HW_CPU_X86_AVX2','HW_CPU_X86_AVX512F'],inv:[['VCPU',16,0,4.0,40],['MEMORY_MB',65536,512,1.0,44544],['DISK_GB',1000,0,1.0,310]]},
  gpu:{name:'compute02_pci_0000_84_00_0',sub:'child of compute02',inv:[['VGPU',4,0,1.0,1]]},
  ceph:{name:'ceph-vms',sub:'sharing provider',x:722,w:258,traits:['MISC_SHARES_VIA_AGGREGATE'],inv:[['DISK_GB',20000,0,1.0,2400]]}
};
function plProvSVG(o={}){
  const id=o.id||'pp',INK='#1b2430',LINE='#8e97a0',HOST='#f3f6f8',MUT='#56606c',ACC='#a0186a',WASH='#f4e2ec',ERR='#c0392b',ERRW='#fbe4e1',AGG='#7c3aed',sup=o.sup||null,bad=new Set(o.bad||[]);
  const T=(x,y,t,st)=>'<text x="'+x+'" y="'+y+'" style="'+st+'">'+t+'</text>';
  const H='fill:'+INK+';font-size:18px;font-weight:600',S='fill:'+MUT+';font-size:14px',L='fill:'+INK+';font-size:16px;font-weight:600';
  const dim=k=>o.focus&&o.focus!=='prov'&&o.focus!==k||o.focus==='prov'&&k!=='prov'?' opacity="0.28"':'';
  const pdim=pid=>sup&&!sup[pid]&&!bad.has(pid)?' opacity="0.3"':'';
  const frame=pid=>bad.has(pid)?[ERR,ERRW,3]:sup&&sup[pid]?[ACC,WASH,3]:[LINE,'#fbfcfd',1.2];
  const ask={VCPU:1,MEMORY_MB:2048,DISK_GB:20,VGPU:1};
  const bars=(pid,x,y,w,inv)=>{let s='';inv.forEach(([rc,total,res,ratio,used],k)=>{const by=y+k*80,cap=(total-res)*ratio,uw=Math.round(w*used/cap),on=sup&&sup[pid]&&sup[pid].includes(rc),aw=on?Math.max(4,Math.round(w*ask[rc]/cap)):0;
      s+='<g'+dim('inv')+(sup&&sup[pid]&&!on?' opacity="0.35"':'')+'>'+T(x,by,rc,on?'fill:'+ACC+';font-size:16px;font-weight:600':L)+
        '<rect x="'+x+'" y="'+(by+7)+'" width="'+w+'" height="18" fill="#ffffff" stroke="'+LINE+'" stroke-width="1.2"/><rect x="'+x+'" y="'+(by+7)+'" width="'+uw+'" height="18" fill="#475569"/>'+
        (on?'<rect x="'+(x+uw)+'" y="'+(by+7)+'" width="'+aw+'" height="18" fill="'+ACC+'"/>':'')+
        T(x,by+43,'used '+used+' of '+cap,S)+T(x,by+60,'('+total+' − '+res+') × '+ratio.toFixed(1),S)+'</g>'});return s};
  const tags=(x,y,list,fs=14)=>{let s='<g'+dim('trait')+'>',cx=x;list.forEach(t=>{const w=Math.round(t.length*fs*0.67)+16;s+='<rect x="'+cx+'" y="'+y+'" width="'+w+'" height="26" fill="#eef1f4" stroke="'+MUT+'" stroke-width="1"/>'+T(cx+8,y+18,t,'fill:'+INK+';font-size:'+fs+'px');cx+=w+8});return s+'</g>'};
  const server=(x,y)=>{let s='<rect x="'+x+'" y="'+y+'" width="46" height="34" fill="#fbfcfd" stroke="'+LINE+'" stroke-width="1.2"/>';for(const d of [9,17,25])s+='<line x1="'+(x+7)+'" y1="'+(y+d)+'" x2="'+(x+30)+'" y2="'+(y+d)+'" stroke="'+MUT+'" stroke-width="4"/>';return s+'<circle cx="'+(x+38)+'" cy="'+(y+9)+'" r="2.5" fill="#0d8a5a"/>'};
  const disk=(x,y)=>'<rect x="'+x+'" y="'+y+'" width="46" height="34" fill="#fbfcfd" stroke="'+LINE+'" stroke-width="1.2"/><line x1="'+x+'" y1="'+(y+11)+'" x2="'+(x+46)+'" y2="'+(y+11)+'" stroke="'+MUT+'" stroke-width="1.25"/><line x1="'+x+'" y1="'+(y+22)+'" x2="'+(x+46)+'" y2="'+(y+22)+'" stroke="'+MUT+'" stroke-width="1.25"/>';
  let s='<svg xmlns="http://www.w3.org/2000/svg" class="topo plprov" viewBox="0 0 1000 656" role="img" aria-labelledby="'+id+'-t '+id+'-d"><title id="'+id+'-t">Resource providers, inventories, traits and an aggregate</title><desc id="'+id+'-d">Three root providers in one Placement aggregate agg-ceph. compute01 has VCPU 12 of 32 used, MEMORY_MB 9728 of 15872 and DISK_GB 200 of 500, and the trait HW_CPU_X86_AVX2. compute02 has VCPU 40 of 64, MEMORY_MB 44544 of 65024 and DISK_GB 310 of 1000, the traits HW_CPU_X86_AVX2 and HW_CPU_X86_AVX512F, and a child provider compute02_pci_0000_84_00_0 with VGPU 1 of 4. ceph-vms is a sharing provider with DISK_GB 2400 of 20000 and the trait MISC_SHARES_VIA_AGGREGATE. Capacity is (total minus reserved) times allocation ratio.</desc>';
  s+='<g'+dim('agg')+'><rect x="12" y="46" width="976" height="536" fill="none" stroke="'+AGG+'" stroke-width="2.5" stroke-dasharray="8 6"/>'+T(24,34,'agg-ceph','fill:'+AGG+';font-size:17px;font-weight:600')+T(112,34,'a Placement aggregate: a UUID that groups providers',S)+'</g>';
  for(const pid of ['c01','c02','ceph']){const P=PL_PROV[pid],[c,f,w]=frame(pid),y=64;
    s+='<g'+pdim(pid)+'><rect x="'+P.x+'" y="'+y+'" width="'+P.w+'" height="502" fill="'+f+'" stroke="'+c+'" stroke-width="'+w+'"/>'+(pid==='ceph'?disk(P.x+14,y+14):server(P.x+14,y+14))+T(P.x+72,y+32,P.name,H)+T(P.x+72,y+50,P.sub,S)+'</g>';
    s+='<g'+pdim(pid)+'>'+tags(P.x+14,y+64,P.traits,pid==='ceph'?12:14)+bars(pid,P.x+20,y+120,P.w-40,P.inv)+'</g>';
  }
  /* GPU child inside compute02 */
  const G=PL_PROV.gpu,[gc,gf,gw]=frame('gpu'),gx=332,gy=418;
  s+='<g'+pdim('gpu')+'><rect x="'+gx+'" y="'+gy+'" width="358" height="138" fill="'+gf+'" stroke="'+gc+'" stroke-width="'+gw+'"/>'+T(gx+12,gy+24,G.name,'fill:'+INK+';font-size:16px;font-weight:600')+T(gx+12,gy+40,G.sub,S)+bars('gpu',gx+12,gy+64,200,G.inv)+'</g>';
  s+='<g'+pdim('c01')+'>'+T(50,500,'No child providers.',S)+T(50,518,'Its disk is local to the host.',S)+'</g>';
  s+='<g'+pdim('ceph')+'>'+T(742,280,'Not a compute host:',S)+T(742,298,'no VCPU, no MEMORY_MB.',S)+'</g>';
  /* legend */
  s+='<rect x="20" y="618" width="30" height="16" fill="#475569"/>'+T(58,631,'used','fill:'+INK+';font-size:15px')+'<rect x="120" y="618" width="30" height="16" fill="#ffffff" stroke="'+LINE+'"/>'+T(158,631,'free','fill:'+INK+';font-size:15px')+
    '<rect x="220" y="618" width="30" height="16" fill="'+ACC+'"/>'+T(258,631,'the amount a request asks','fill:'+INK+';font-size:15px')+
    '<line x1="480" y1="626" x2="520" y2="626" stroke="'+AGG+'" stroke-width="2.5" stroke-dasharray="8 6"/>'+T(528,631,'aggregate','fill:'+INK+';font-size:15px')+
    '<rect x="640" y="616" width="30" height="20" fill="'+WASH+'" stroke="'+ACC+'" stroke-width="3"/>'+T(678,631,'supplies the request','fill:'+INK+';font-size:15px');
  return s+'</svg>';
}

const FIGURES=[
  {file:'placement-providers-inventories.svg',svg:()=>plProvSVG({id:'px'})},
  {file:'placement-lab-flat.svg',model:()=>placementModel('flat'),opts:{id:'pf'}},
  {file:'placement-lab-nested.svg',model:()=>placementModel('nested'),opts:{id:'pn'}},
  {file:'placement-lab-sharing.svg',model:()=>placementModel('sharing'),opts:{id:'ps'}},
  {file:'placement-callers.svg',model:()=>callersModel(),opts:{id:'pc'}}
];
if(typeof module!=='undefined')module.exports={placementModel,callersModel,plProvSVG,PL_SEQ,FIGURES};
