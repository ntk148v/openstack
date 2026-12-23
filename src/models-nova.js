/* Nova guide diagram models (/nova/). Plain data for topoSVG() and seqSVG() in src/diagram-lib.js.
   Authoritative copy: this file. tools/build.mjs inlines it into <script id="models"> in nova/index.html.
   Colour roles: ext = REST over HTTPS, ctl = database and RPC, tun = data path (image, disk, migration stream), lan1 = guest NIC. */

/* The lab: API level, cell1 with compute01 and compute02, storage. v = local | ceph | bfv */
function novaModel(v='local'){
  const N={},E=[],p=(i,x,y,w,label,sub,o={})=>{N[i]={t:'proc',x,y,w,h:42,label,sub,...o}},e=(a,b,o={})=>E.push([a,b,o]);
  const disk={local:['local disk','_base cache · qcow2 overlay'],ceph:['RBD client','librbd inside QEMU'],bfv:['host block device','os-brick · iSCSI or RBD']}[v];
  const disk2={local:['local disk','instance directory'],ceph:['RBD client','librbd inside QEMU'],bfv:['host block device','os-brick · iSCSI or RBD']}[v];
  const st={local:['Glance image store','file backend'],ceph:['Ceph cluster','pools vms and images'],bfv:['Cinder backend','volume vol-root of vm-a']}[v];
  const G=[{x:10,y:104,w:620,h:200,label:'API level · controllers'},{x:10,y:322,w:980,h:296,label:'Cell 1'},
    {x:24,y:432,w:360,h:176,label:'compute01',sub:'10.30.0.11'},{x:400,y:432,w:360,h:176,label:'compute02',sub:'10.30.0.12'},{x:776,y:432,w:214,h:176,label:'Storage'}];
  p('cli',95,36,150,'Client','openstack CLI',{h:38});p('ks',290,36,140,'Keystone','tokens · catalog',{h:38});
  p('gl',640,36,140,'Glance API','image metadata',{h:38});p('neu',790,36,140,'Neutron server','ports · bindings',{h:38});p('cin',925,36,110,'Cinder API','attachments',{h:38});
  N.api={t:'bar',x1:20,x2:980,y:84,label:'REST endpoints · HTTPS · a Keystone token on every request',net:'ext',lx:440};
  p('napi',95,150,150,'nova-api','REST · policy · quota');p('plc',300,150,150,'Placement','inventories · allocations');p('sc',515,150,170,'super conductor','build and move tasks');
  N.amq={t:'bar',x1:20,x2:600,y:207,label:'API message queue · RPC',net:'ctl',lx:22};
  p('apidb',95,262,150,'nova_api DB','mappings · request specs');p('sch',300,262,150,'nova-scheduler','filters · weighers');p('c0',515,262,170,'cell0 DB','builds that never got a host');
  p('cc',95,362,150,'cell1 conductor','DB access for computes');p('c1db',300,362,150,'cell1 DB','instances · BDMs · migrations');
  N.cmq={t:'bar',x1:20,x2:760,y:410,label:'cell1 message queue · RPC',net:'ctl',lx:420};
  p('nc1',110,480,150,'nova-compute','resource tracker · libvirt driver');N.vmA={t:'vm',x:290,y:480,w:150,h:42,label:'VM A · vm-a',sub:'QEMU/KVM · libvirt',net:'lan1'};
  p('d1',110,566,150,disk[0],disk[1]);p('ovs1',290,566,150,'Open vSwitch','tap on br-int',{net:'lan1'});
  N.vmT={t:'vm',x:486,y:480,w:150,h:42,label:'vm-a after a move',sub:'QEMU/KVM · libvirt',net:'lan1',ghost:1};p('nc2',666,480,150,'nova-compute','resource tracker · libvirt driver');
  p('d2',486,566,150,disk2[0],disk2[1]);p('ovs2',666,566,150,'Open vSwitch','tap on br-int',{net:'lan1'});
  p('st',883,480,190,st[0],st[1]);p('gs',883,566,190,v==='local'?'image cache source':'Glance image store',v==='local'?'served by Glance API':'images pool or file backend');
  N.data={t:'bar',x1:20,x2:990,y:632,label:'Storage and migration network · 10.30.0.0/24',net:'tun',lx:420};
  for(const i of ['cli','ks','gl','neu','cin'])e(i,'api',{net:'ext'});e('napi','api',{net:'ext'});
  e('napi','amq',{net:'ctl'});e('sc','amq',{net:'ctl'});e('sch','amq',{net:'ctl'});
  e('napi','apidb',{label:'SQL',jump:1});e('sch','plc',{net:'ext',label:'REST',jump:1});e('sc','c0',{label:'SQL',jump:1});
  e('sc','c1db',{label:'SQL',pts:[[600,160],[612,160],[612,362],[375,362]]});e('sc','cmq',{net:'ctl',pts:[[600,160],[612,160],[612,410]]});
  e('cc','c1db',{label:'SQL'});e('cc','cmq',{net:'ctl'});e('nc1','cmq',{net:'ctl'});e('nc2','cmq',{net:'ctl'});
  e('nc1','api',{net:'ext',label:'REST',pts:[[35,480],[16,480],[16,84]]});e('nc2','api',{net:'ext',label:'REST',pts:[[741,480],[768,480],[768,84]]});
  e('nc1','vmA',{label:'libvirt'});e('nc1','d1');e('vmA','d1',{net:'tun'});e('vmA','ovs1',{net:'lan1',label:'tap'});
  e('nc2','vmT',{label:'libvirt'});e('nc2','d2');e('vmT','d2',{net:'tun'});e('vmT','ovs2',{net:'lan1',label:'tap'});
  e('vmA','vmT',{net:'tun',label:'migration'});
  e('d1','data',{net:'tun'});e('d2','data',{net:'tun'});e('gs','data',{net:'tun'});e('st','data',{net:'tun',pts:[[978,480],[986,480],[986,632]]});
  return {w:1000,h:650,nodes:N,edges:E,groups:G,title:'Nova in the lab: API level, cell1, two computes and storage ('+v+')',
    desc:'nova-api, Placement, the super conductor, nova-scheduler, the nova_api database and cell0 form the API level. Cell 1 has its conductor, its database, its message queue and the computes compute01 and compute02. nova-compute calls Neutron, Glance and Cinder over REST. Disk data and migration streams use the storage network.'};
}

/* Cells v2: one cell (the lab) or two cells */
function cellsModel(two=false){
  const N={},E=[],p=(i,x,y,w,label,sub,o={})=>{N[i]={t:'proc',x,y,w,h:42,label,sub,...o}},e=(a,b,o={})=>E.push([a,b,o]);
  const G=[{x:10,y:20,w:980,h:172,label:'API level · global'}];
  p('napi',110,70,150,'nova-api','REST · policy');p('sch',300,70,150,'nova-scheduler','select_destinations');p('sc',500,70,150,'super conductor','build · move · rebuild');p('c0',780,70,150,'cell0 DB','failed builds only');
  N.amq={t:'bar',x1:20,x2:640,y:112,label:'API message queue',net:'ctl',lx:22};
  p('apidb',110,152,150,'nova_api DB','cell, host and instance mappings');p('plc',300,152,150,'Placement','one view of every cell');
  N.note={t:'note',x:780,y:150,w:300,h:52,lines:['Global records','cell, host and instance mappings']};
  e('napi','amq',{net:'ctl'});e('sch','amq',{net:'ctl'});e('sc','amq',{net:'ctl'});e('napi','apidb',{label:'SQL',jump:1});e('sch','plc',{net:'ext',label:'REST',jump:1});e('sc','c0',{label:'SQL'});
  const cell=(k,x0,w,hosts)=>{G.push({x:x0,y:212,w,h:200,label:'Cell '+k,sub:'own DB and message queue'});
    p('cc'+k,x0+100,262,150,'cell'+k+' conductor','DB access for computes');p('db'+k,x0+300,262,150,'cell'+k+' DB','instances · BDMs · migrations');
    N['mq'+k]={t:'bar',x1:x0+10,x2:x0+w-10,y:316,label:'cell'+k+' message queue',net:'ctl',lx:x0+12};
    e('cc'+k,'db'+k,{label:'SQL'});e('cc'+k,'mq'+k,{net:'ctl'});
    hosts.forEach((h,i)=>{p(h,x0+100+i*200,370,150,h,'nova-compute · libvirt');e(h,'mq'+k,{net:'ctl'})})};
  if(!two){cell(1,10,980,['compute01','compute02']);e('sc','db1',{label:'SQL',pts:[[500,91],[500,262],[375,262]],jump:1});e('sc','mq1',{net:'ctl',pts:[[500,262],[500,316]]})}
  else{cell(1,10,485,['compute01','compute02']);cell(2,505,485,['compute03','compute04']);
    e('sc','db1',{label:'SQL',pts:[[500,91],[500,236],[300,236],[300,241]],jump:1});e('sc','mq1',{net:'ctl',pts:[[500,236],[500,300],[485,300],[485,316]]});
    e('sc','db2',{label:'SQL',pts:[[500,236],[805,236],[805,241]]});e('sc','mq2',{net:'ctl',pts:[[500,236],[500,300],[515,300],[515,316]]})}
  return {w:1000,h:430,nodes:N,edges:E,groups:G,title:two?'Cells v2 with two cells':'Cells v2 in the lab: one cell plus cell0',
    desc:'The API level holds nova-api, nova-scheduler, Placement, the super conductor, the nova_api database and cell0. Each cell has its own conductor, database and message queue, and its computes. The super conductor reaches every cell database and message queue.'};
}

/* Sequence diagrams: lanes, then [from, to, label, kind] */
const NOVA_SEQ={
  boot:{title:'openstack server create: from the API to a running guest',lanes:['Client','nova-api','super conductor','nova-scheduler','Placement','nova-compute','Neutron','Glance / Cinder'],msgs:[
    [0,1,'POST /servers (token)','api'],[1,1,'BuildRequest + RequestSpec in nova_api','db'],[1,0,'202 Accepted · server ID','api'],
    [1,2,'schedule_and_build_instances (cast)','rpc'],[2,3,'select_destinations (call)','rpc'],[3,4,'GET /allocation_candidates','api'],
    [3,3,'filters, then weighers','local'],[3,4,'PUT /allocations/{instance}','api'],[2,2,'instance row in cell1 · mapping updated','db'],
    [2,5,'build_and_run_instance (cast)','rpc'],[5,6,'update port: binding:host_id = compute01','api'],[5,7,'image data or volume attachment','api'],
    [5,5,'define the libvirt domain, plug the VIF','local'],[6,5,'network-vif-plugged event (via nova-api)','api'],[5,5,'start the guest · vm_state active','local']]},
  live:{title:'Live migration of vm-a from compute01 to compute02',lanes:['nova-api','super conductor','Placement','compute02 (dest)','compute01 (source)','Neutron'],msgs:[
    [0,1,'live_migrate (task_state migrating)','rpc'],[1,2,'claim on compute02 · move source allocation to the migration','api'],
    [1,3,'check_can_live_migrate_destination (call)','rpc'],[3,4,'check_can_live_migrate_source (call)','rpc'],
    [1,4,'live_migration (cast)','rpc'],[4,5,'create an inactive binding for compute02','api'],[4,3,'pre_live_migration: plug VIFs, connect disks','rpc'],
    [4,3,'libvirt: copy memory (and disk if block migration)','pkt'],[4,4,'pause and switch over','local'],
    [4,5,'activate the compute02 binding','api'],[4,3,'post_live_migration_at_destination','rpc'],[4,2,'delete the allocation of the migration','api'],[3,3,'host = compute02 · task_state None','local']]},
  cold:{title:'Resize vm-a to m1.medium (cold migration to compute02)',lanes:['nova-api','super conductor','Placement','compute02 (dest)','compute01 (source)','Neutron'],msgs:[
    [0,1,'resize (task_state resize_prep)','rpc'],[1,2,'claim m1.medium on compute02 · source allocation to the migration','api'],
    [1,3,'prep_resize (cast)','rpc'],[3,4,'resize_instance (cast)','rpc'],[4,4,'power off · disconnect disks and VIFs','local'],
    [4,3,'copy the disk (local disk only)','pkt'],[4,3,'finish_resize (cast)','rpc'],[3,5,'update the binding to compute02','api'],
    [3,3,'start the guest · vm_state resized','local'],[0,1,'confirm resize (user or resize_confirm_window)','note'],[4,2,'delete the allocation of the migration','api']]},
  evac:{title:'Evacuate vm-a after compute01 fails',lanes:['Operator','nova-api','super conductor','Placement','compute02','Neutron','compute01'],msgs:[
    [0,1,'compute service set --down compute01','api'],[0,1,'evacuate vm-a','api'],[1,2,'rebuild_instance task (evacuate)','rpc'],
    [2,3,'claim on compute02 for the instance','api'],[2,4,'rebuild_instance (cast)','rpc'],[4,5,'update the binding to compute02','api'],
    [4,4,'shared disk: reuse it · local disk: rebuild from the image','local'],[4,4,'start the guest · host = compute02','local'],
    [6,6,'later: compute01 starts and deletes the evacuated guest','note'],[6,3,'remove the compute01 allocation','api']]}
};

/* Standalone SVG exports (tools/export-svg.mjs) */
const FIGURES=[
  {file:'nova-lab-local.svg',model:()=>novaModel('local'),opts:{id:'nl'}},
  {file:'nova-lab-ceph.svg',model:()=>novaModel('ceph'),opts:{id:'nc'}},
  {file:'nova-cells-one.svg',model:()=>cellsModel(false),opts:{id:'c1'}},
  {file:'nova-cells-two.svg',model:()=>cellsModel(true),opts:{id:'c2'}}
];
if(typeof module!=='undefined')module.exports={novaModel,cellsModel,NOVA_SEQ,FIGURES};
