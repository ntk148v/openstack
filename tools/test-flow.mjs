// Pure Node tests for src/flow.js, src/flow-neutron.js and src/flow-create.js. No browser. Usage: node tools/test-flow.mjs
import {readFileSync} from 'node:fs';import {createHash} from 'node:crypto';
const src=f=>readFileSync('src/'+f,'utf8');
export const load=(...files)=>new Function('matchMedia',files.map(src).join('\n')+';return {Flow:typeof Flow==="undefined"?null:Flow,NFLOW:typeof NFLOW==="undefined"?null:NFLOW,CREATE:typeof CREATE==="undefined"?null:CREATE,trace}')(()=>({matches:false}));
export function testFlow(ok){
  const {Flow,NFLOW,CREATE,trace}=load('diagram-lib.js','flow.js','flow-neutron.js','flow-create.js');
  const DEPS=['ovs','ovsd','ovn','ovnd'],SCS=['local','remote','route','near','snat','in','out','provider'];
  const hit=(a,b)=>a.x<b.x+b.w&&b.x<a.x+a.w&&a.y<b.y+b.h&&b.y<a.y+a.h;
  let walks=0,faults=0;
  for(const d of DEPS)for(const sc of SCS){
    const scene=Flow.scene(d,sc),C=Object.entries(scene.comps);
    ok(JSON.stringify(scene.comps)===JSON.stringify(Flow.scene(d,sc).comps),'stable layout '+d+'/'+sc);
    ok(!C.some(([a,x],i)=>C.slice(i+1).some(([b,y])=>hit(x,y))),'component boxes do not overlap '+d+'/'+sc);
    ok(C.every(([,c])=>c.x>=0&&c.y>=0&&c.x+c.w<=scene.w&&c.y+c.h<=scene.h),'boxes stay in the picture '+d+'/'+sc);
    for(const reply of [false,true]){
      const base=trace(d,sc,reply).hops;
      for(const fault of ['none','tep','sg','ct','vlan','uplink']){
        const tr=trace(d,sc,reply,fault);if(fault!=='none'&&!tr.halted)continue;
        const hops=tr.hops,f=Flow.fromHops(scene,hops,base),tag=[d,sc,reply?'reply':'req',fault].join('/');walks++;
        ok(f.steps.length===hops.length&&f.steps.every((s,i)=>s.i===i&&s.t0<s.t1&&s.arrive>=s.t0&&s.arrive<s.t1&&(!i||s.t0===f.steps[i-1].t1)),'each step once, in order '+tag);
        const P=f.phases.filter(p=>p.reached);
        ok(f.phases.length<=8&&P[0].t0===0&&P.at(-1).t1===f.dur&&P.every((p,i)=>!i||p.t0===P[i-1].t1),'phases cover the clock '+tag);
        let jump=0,p=f.stateAt(0).objects[0];
        for(let t=1/60;t<f.dur;t+=1/60){const q=f.stateAt(t).objects[0];jump=Math.max(jump,Math.hypot(p.x-q.x,p.y-q.y));p=q}
        ok(jump<=60,'no jump: '+jump.toFixed(0)+' '+tag);
        const S=f.steps.map(s=>f.stateAt(Flow.rest(f,s.i)));
        ok(S.every((s,i)=>s.step===i&&s.active.join()===f.steps[i].comp),'the resting step is active '+tag);
        ok(S.every((s,i)=>{const o=s.objects[0],c=scene.comps[f.steps[i].comp],h=Flow.size(o).h;return o.x-Flow.CHIP/2>=c.x&&o.x+Flow.CHIP/2<=c.x+c.w&&o.y-h/2>=c.y+34&&o.y+h/2<=c.y+c.h}),'the packet rests inside its component, below the label '+tag);
        ok(S.every(s=>s.objects[0].layers.every(l=>l.text.length<=28)&&Object.values(s.rules).every(r=>r.length<=28)),'short labels '+tag);
        if(fault!=='none'){faults++;const s=f.stateAt(f.dur);
          ok(s.step===hops.length-1&&s.objects[0].bad&&f.stop.kind===(fault==='tep'?'gap':'drop'),'fault stops the flow '+tag);
          ok(f.phases.filter(p=>!p.reached).length===Flow.fromHops(scene,base).phases.filter(p=>p.first>hops.length-1).length,'later phases are not reached '+tag)}
        else ok(!f.stop&&f.phases.every(p=>p.reached)&&!f.stateAt(f.dur).objects[0].bad,'healthy flow completes '+tag);
      }
    }
  }
  ok(walks>=100&&faults>=40,'walks '+walks+', faults '+faults);
  /* fixed facts */
  const mk=(d,sc,r=false)=>Flow.fromHops(Flow.scene(d,sc),trace(d,sc,r).hops);
  const L=(d,sc,i,r)=>{const f=mk(d,sc,r);return Object.fromEntries(f.stateAt(Flow.rest(f,i)).objects[0].layers.map(l=>[l.id,l.text]))};
  const R=(d,sc,i,r)=>{const f=mk(d,sc,r);return Object.values(f.stateAt(Flow.rest(f,i)).rules)[0]};
  const names=(d,sc,r)=>mk(d,sc,r).phases.map(p=>p.name).join();
  ok(/VLAN 17/.test(L('ovs','remote',1).tag),'br-int adds VLAN 17');
  ok(/5001/.test(L('ovs','remote',2).key)&&!L('ovs','remote',2).tag,'br-tun replaces the VLAN with the VNI');
  ok(L('ovs','remote',3).outer==='192.0.2.11 → 192.0.2.12','the underlay uses the outer addresses');
  {const f=mk('ovs','remote'),o=f.stateAt(Flow.rest(f,3)).objects[0];ok(o.layers.map(l=>l.net).join()==='tun,tun,lan1,lan1','the inner frame keeps its LAN colour in the tunnel: '+o.layers.map(l=>l.net))}
  ok(/VLAN 42/.test(L('ovs','remote',4).tag)&&!L('ovs','remote',4).key,'the receiver maps to VLAN 42');
  ok(Object.keys(L('ovs','remote',6)).join()==='eth,ip','VM B receives a plain frame');
  ok(R('ovs','remote',2)==='VLAN 17 → VNI 5001','rule at the sending br-tun: '+R('ovs','remote',2));
  ok(R('ovs','remote',4)==='VNI 5001 → VLAN 42','rule at the receiving br-tun');
  ok(R('ovs','route',6)==='TTL 64 → 63','rule at the router: '+R('ovs','route',6));
  ok(/203\.0\.113\.2:62001/.test(R('ovs','snat',6)),'rule at SNAT: '+R('ovs','snat',6));
  ok(names('ovs','route')==='Send,Encapsulate,Underlay,Route,Underlay,Decapsulate,Deliver','OVS route phases: '+names('ovs','route'));
  ok(names('ovn','route')==='Send,Route,Encapsulate,Underlay,Deliver','OVN route phases: '+names('ovn','route'));
  ok(names('ovs','in')==='External,Route,Underlay,Decapsulate,Deliver','inbound FIP phases: '+names('ovs','in'));
  /* comparison */
  const D=(a,b,s)=>NFLOW.diff(a,b,s),d=D('ovs','ovn','route');
  ok(d.ovs.tunnels===2&&d.ovn.tunnels===1,'tunnel legs differ');ok(d.ovs.routedOn==='Network node'&&d.ovn.routedOn==='Compute 01','place of routing: '+d.ovs.routedOn+' / '+d.ovn.routedOn);
  ok(d.ovs.hosts===3&&d.ovn.hosts===2&&d.ovs.hops===13&&d.ovn.hops===7,'hosts and hops');
  ok(D('ovsd','ovn','route').ovs.routedOn==='Compute 01','DVR routes on the source host');ok(D('ovs','ovn','remote').ovs.routedOn===null,'no routing on one LAN');
  ok(D('ovsd','ovn','snat').ovs.routedOn==='Compute 01 and Network node','DVR SNAT routes twice');
  ok(/network node/i.test(d.text)&&/Compute 01/.test(d.text)&&!/network node/i.test(D('ovsd','ovn','route').text),'the text states the difference: '+d.text);
  for(const dep of DEPS)for(const sc of SCS){const s=Flow.scene(dep,sc,{compact:true}),f=Flow.fromHops(s,trace(dep,sc).hops),C=Object.entries(s.comps),tag=dep+'/'+sc;
    ok(!C.some(([a,x],i)=>C.slice(i+1).some(([b,y])=>hit(x,y))),'compact boxes do not overlap '+tag);
    ok(f.steps.every(p=>{const o=f.stateAt(Flow.rest(f,p.i)).objects[0],c=s.comps[p.comp];return o.layers.length===1&&o.layers[0].text.length<=16&&o.x-s.chip/2>=c.x&&o.x+s.chip/2<=c.x+c.w&&o.y+s.row/2<=c.y+c.h}),'the compact packet has one short label and fits '+tag);
    ok(!s.comps['c2.router']||f.steps.some(p=>p.comp==='c2.router'),'the compact picture shows only the request path '+tag)}
  /* inside the bridges */
  const T=(d,s,i,r=false,f='none')=>NFLOW.tables(d,s,r,f,i),ids=(...a)=>T(...a)?.map(r=>r.id).join();
  ok(ids('ovs','remote',1)==='0,58,59,60,71,72,73,91,94','br-int, sending: '+ids('ovs','remote',1));ok(ids('ovs','remote',2)==='0,2,20','br-tun, sending');
  ok(ids('ovs','remote',4)==='0,4,10','br-tun, receiving');ok(ids('ovs','remote',5)==='0,58,59,60,81,82','br-int, receiving');
  ok(ids('ovs','route',8)==='0,2,20'&&ids('ovs','route',4)==='0,4,10'&&ids('ovs','route',11)==='0,58,59,60,81,82','the routed path opens the same bridges');
  ok(ids('ovn','remote',1)==='0,ls_in_check_port_sec,ls_in_acl_eval,ls_in_l2_lkup','OVN LS1 ingress');ok(ids('ovn','remote',2)==='44','OVN remote output');
  ok(ids('ovn','route',2)==='lr_in_admission,lr_in_ip_routing,lr_in_arp_resolve,lr_out_delivery,ls_in_l2_lkup','OVN router stages: '+ids('ovn','route',2));
  ok(ids('ovn','remote',4)==='0,46,ls_out_acl_eval,ls_out_check_port_sec,65','OVN, receiving');
  const act=(d,s,i,id)=>T(d,s,i).find(r=>r.id===id).action;
  ok(/logging/.test(act('ovs','remote',1,'91'))&&/ls_in_stateful/.test(act('ovn','remote',1,'ls_in_acl_eval'))&&/ls_out_stateful/.test(act('ovn','remote',4,'ls_out_acl_eval')),'the tables say where logging and the commit happen');
  const num=(d,s,i)=>T(d,s,i).map(r=>r.table).join();
  ok(num('ovn','remote',1)==='0,8,17,40'&&num('ovn','route',2)==='8,24,30,54,40'&&num('ovn','remote',4)==='0,46,54,62,65','OpenFlow numbers of OVN 26.03: '+num('ovn','route',2));
  ok(!T('ovs','remote',0)&&!T('ovs','remote',3)&&!T('ovs','route',6),'a VM, the underlay and the kernel router have no flow table');
  ok(!T('ovsd','route',1)&&!T('ovnd','remote',1)&&!T('ovs','snat',1)&&!T('ovs','remote',1,true)&&!T('ovs','remote',1,false,'sg'),'other cases are not covered');
  for(const [d,sc] of [['ovs','remote'],['ovs','route'],['ovn','remote'],['ovn','route']])trace(d,sc).hops.forEach((h,i)=>{const r=T(d,sc,i);if(!r)return;const tag=[d,sc,i].join('/');
    ok(r.every(x=>x.name&&x.match&&x.action&&x.name.length<=30&&x.match.length<=50&&x.action.length<=62&&x.versioned===(d==='ovn')),'rows are complete and short '+tag+': '+r.filter(x=>x.match.length>50||x.action.length>62).map(x=>x.id));
    const f=Flow.fromTables(r);ok(f.steps.length===r.length&&f.phases.length<=8&&f.phases.at(-1).t1===f.dur,'tables make a flow '+tag);
    let j=0,p=f.stateAt(0).objects[0];for(let t=0;t<f.dur;t+=1/60){const q=f.stateAt(t).objects[0];j=Math.max(j,Math.hypot(p.x-q.x,p.y-q.y));p=q}ok(j<=60,'no jump between tables '+tag);
    ok(f.steps.every(s=>f.stateAt(Flow.rest(f,s.i)).active[0]===s.comp),'the active table follows the clock '+tag)});
  ok(/VLAN 31/.test(JSON.stringify(T('ovs','route',4)))&&/VNI 5002/.test(JSON.stringify(T('ovs','route',8))),'rows use the values of the hop');
  /* messages: from a port to installed flows */
  ok(NFLOW.bind.length===2&&NFLOW.bind.every(b=>b.msgs.length===12),'two sequences of 12 messages');
  for(const b of NFLOW.bind){const f=Flow.fromMsgs(b),C=f.scene.comps,ids=b.lanes.map(l=>l[0]),tag=b.title,M=b.msgs,seen=M.map(()=>[]);let two=0,mixed=0;
    ok(f.steps.length===12&&f.steps.every((s,i)=>!i||s.t0>f.steps[i-1].t0)&&f.phases.length<=8&&f.phases[0].t0===0&&f.phases.at(-1).t1===f.dur,'one step for each message '+tag);
    ok(b.msgs.every(m=>m[5]&&m[5].length<=23),'short labels '+tag);
    const cs=Object.values(C);ok(!cs.some((x,i)=>cs.slice(i+1).some(y=>hit(x,y))),'boxes do not overlap '+tag);
    for(let t=0;t<=f.dur;t+=1/60){const o=f.stateAt(t).objects;o.forEach(x=>seen[+x.id.slice(1)].push(x));if(o.length>1){two++;if(o.some(x=>!M[+x.id.slice(1)][4]))mixed++}}
    ok(two>0&&mixed===0,'only messages that can overlap move together '+tag+': '+two+'/'+mixed);
    M.forEach(([a,z],i)=>{const s=seen[i];if(a===z){ok(!s.length,'a local step does not travel');return}
      const A=C[ids[a]].lane,Z=C[ids[z]].lane,near=(o,p)=>Math.hypot(o.x-p[0],o.y-p[1])<25;ok(near(s[0],A)&&near(s.at(-1),Z),'message '+i+' goes from its sender to its receiver '+tag);
      ok(s.every((o,k)=>!k||Math.hypot(o.x-s[k-1].x,o.y-s[k-1].y)<=60),'message '+i+' does not jump')});
    M.forEach((m,i)=>{if(!m[4]&&i)ok(f.steps[i].t0>=Math.max(...f.steps.slice(0,i).map(s=>s.t1))-.001,'message '+i+' waits for the ones before it');
      for(let j=i-1;j>=0&&m[4]&&M[j][4];j--)if(M[j][1]===m[0])ok(f.steps[i].t0>=f.steps[j].arrive,'message '+i+' starts after its cause '+j)});
    ok(f.steps.every(s=>f.stateAt(Flow.rest(f,s.i)).step===s.i),'Next stops once at each message, also when messages overlap '+tag);
    M.forEach((m,i)=>ok(f.stateAt(f.steps[i].t1-.01).active.includes(ids[m[1]]),'the receiver works on message '+i))}
  {const f=Flow.fromMsgs(NFLOW.bind[0]);ok(f.steps[11].t0>=f.steps[10].arrive&&f.steps[10].t0<f.steps[9].t1,'compute 02 installs flows only after the l2population message')}
  /* more rows, a failure end and faded parts */
  {const lanes=[];for(let r=0;r<3;r++)for(let c=0;c<5;c++)lanes.push(['n'+r+c,'N'+r+c,'',c,r]);
    const msgs=[];lanes.forEach((_,a)=>lanes.forEach((_,z)=>{if(a!==z)msgs.push([a,z,'m','api',0,'m'])}));
    const f=Flow.fromMsgs({lanes,frames:[],phases:[['All',0]],msgs}),C=f.scene.comps,cross=new Set();
    msgs.forEach(([a,z],i)=>{for(let u=0;u<=1.0001;u+=1/60){const s=f.steps[i],o=f.stateAt(s.t0+u*.999*(s.arrive-s.t0)).objects.find(o=>o.id==='m'+i);
      for(const k in C)if(k!==lanes[a][0]&&k!==lanes[z][0]&&o.x>C[k].x&&o.x<C[k].x+C[k].w&&o.y>C[k].y&&o.y<C[k].y+C[k].h)cross.add(lanes[a][0]+'>'+lanes[z][0]+' over '+k)}});
    ok(cross.size===0,'no message crosses another component: '+[...cross].slice(0,4).join(' | '));
    ok(Object.values(C).every(c=>c.x>=0&&c.x+c.w<=f.scene.w&&c.y+c.h<=f.scene.h),'three rows and five columns fit in the picture')}
  {const L=[['a','A','',0,0],['b','B','',1,0],['c','C','',0,1]],m=[[0,1,'x','api',0,'x'],[1,2,'y','data',0,'y']],mk=o=>Flow.fromMsgs({lanes:L,frames:[],phases:[['One',0],['Two',1]],msgs:m,...o});
    const f=mk({fail:'drop',phases:[['One',0],['Two',1],['Three',null]]}),o=f.stateAt(f.dur).objects[0],c=f.scene.comps.c;
    ok(f.stop&&f.stop.kind==='drop'&&Math.abs(f.stop.t-f.steps[1].arrive)<.001&&o&&o.bad&&o.opacity===1&&o.x>c.x&&o.x<c.x+c.w&&o.y>c.y&&o.y<c.y+c.h,'a failed message rests at its receiver');
    ok(!f.stateAt(f.stop.t-.01).objects[0].bad&&f.phases.map(p=>p.reached).join()==='true,true,false','the failure shows on arrival, later phases are not reached');
    const g=mk({run:{phase:1,keep:['b']}});ok(!g.stop&&g.stateAt(0).off.length===0&&g.stateAt(g.phases[1].t0-.01).off.length===0&&g.stateAt(g.phases[1].t0+.01).off.join()==='a,c'&&g.stateAt(g.dur).off.join()==='a,c','other parts fade in the run phase');
    ok(Math.abs(mk({work:.5}).dur-(mk({}).dur-1.2))<.001,'the work time can be shorter');
    ok(g.stateAt(g.steps[1].t0+.5).objects[0].layers[0].net==='tun','data has the storage network colour')}
  ok(NFLOW.bind.map(b=>{const f=Flow.fromMsgs(b);return createHash('sha1').update(JSON.stringify([f.scene,f.steps,f.phases,f.dur])).digest('hex').slice(0,12)}).join()==='4b6d0bb919b2,a68878c4f886','the port flows keep their layout and times');
  /* the home page: one server create request */
  {const NAMES=['Authenticate','Accept','Schedule','Network','Storage','Start','Run'],D={};
    for(const [boot,fault] of [['image','none'],['volume','none'],['image','novalid'],['volume','novalid']]){const tag='create '+boot+'/'+fault,d=D[boot+fault]=CREATE(boot,fault),f=d.f=Flow.fromMsgs(d),C=f.scene.comps,cs=Object.values(C),ids=d.lanes.map(l=>l[0]),bad=fault!=='none',M=d.msgs;
      ok(f.phases.map(p=>p.name).join()===NAMES.join()&&f.phases.every((p,i)=>p.reached===(!bad||i<3)),'phases in order '+tag);
      ok(f.steps.length===M.length&&f.steps.every((s,i)=>!i||s.t0>f.steps[i-1].t0),'one step for each message '+tag);
      ok(!cs.some((x,i)=>cs.slice(i+1).some(y=>hit(x,y)))&&cs.every(c=>c.label.length<=20&&c.sub.length<=26),'boxes do not overlap, names are short '+tag);
      ok(M.every(m=>m[5].length<=23&&d.text[M.indexOf(m)].length>=30)&&d.text.length===M.length,'short labels and a text for each message '+tag+': '+M.filter(m=>m[5].length>23).map(m=>m[5]));
      const got=new Set([0]);let lost='';M.forEach(([a,z],i)=>{const free=!bad&&i>=d.phases[6][1];if(!got.has(a)&&!free)lost+=ids[a]+'@'+i+' ';got.add(z)});ok(!lost,'every sender has received something before '+tag+': '+lost);
      ok(f.dur<=60,'at most one minute '+tag+': '+f.dur.toFixed(1));ok(NAMES.every(n=>/^[a-z]+\/#[a-z0-9-]+$/.test(d.guide[n][1])),'a guide link for each phase '+tag);
      const s=i=>f.steps[i],ix=t=>M.findIndex(m=>m[5]===t),ov=(a,b)=>s(b).t0<s(a).arrive;ok(ov(ix('202 Accepted'),ix('Build vm-a')),'the answer to the client and the cast overlap '+tag);
      ok(!/BUILD/.test(M[ix('202 Accepted')]?.[2])&&!/only request/.test(d.text.join()),'the 202 answer has no status, and the reader sends more than one request '+tag);
      if(bad){const o=f.stateAt(f.dur).objects;ok(f.stop&&o.length===1&&o[0].bad&&/ERROR/.test(o[0].layers[0].text)&&f.steps.at(-1).comp==='cli','the client sees ERROR at the end '+tag)}
      else{ok(!f.stop&&f.stateAt(f.dur).off.join()===ids.filter(k=>!['qemu','ovs','disk'].includes(k)).join()&&f.stateAt(f.phases[6].t0-.01).off.length===0,'only the data plane stays at the end '+tag);
        const r=ix('Resume vm-a');ok(s(r).t0>=s(ix('Port event')).arrive&&s(r).t0>=s(ix('Start vm-a, paused')).arrive&&ix('Status ACTIVE')>r,'the guest runs after the port event '+tag)}}
    const q=D.imagenone.msgs.findIndex(m=>/allocation_candidates/.test(m[2])),j=(d,a,b)=>JSON.stringify([d.msgs,d.text].map(l=>l.slice(a,b).filter((_,i)=>i!==q))),n=D.imagenone.phases[4][1];ok(n===D.volumenone.phases[4][1]&&j(D.imagenone,0,n)===j(D.volumenone,0,n),'image and volume differ only from Storage on, and in the request to Placement');
    ok(/20 GB/.test(D.imagenone.msgs[q][2])&&!/20 GB/.test(D.volumenone.msgs[q][2]),'a volume root disk asks for no disk space on the host');
    ok(D.volumenone.f.scene.links.some(l=>l.length===2&&l[0][0]===l[1][0]&&Math.abs(l[0][1]-l[1][1])>300),'a free column gives a straight line from Cinder to the storage');
    ok(D.imagenone.lanes.some(l=>l[1]==='Glance')&&D.volumenone.lanes.some(l=>l[1]==='Cinder'),'the storage choice shows the right service');
    ok(!/compute01/.test(D.imagenone.msgs.find(m=>/cell1/.test(m[5]))[2]),'the new server record has no host yet')}
  /* a request walk of a guide */
  {const cells={cli:[0,0],api1:[1,0],api2:[2,0],db:[1,2],hv:[3,4]},model={nodes:Object.fromEntries(Object.keys(cells).map(k=>[k,{label:'N '+k,sub:k==='db'?'a long sub text · that does not fit':'sub'}]))};
    const walk={cells,frames:[['Controllers',['api1','api2','db']],['compute01',['hv']]],names:{hv:'Compute'},moves:{a:`# Ask
The client asks :: =Ask
An API accepts :: cli>+Request ; >db~Store
An API accepts nothing :: cli>+Request
# Work
The host works :: api>*Data ; @>api1~Twice ; hv>hv~Itself
# Done
The client reads :: api>cli+Answer`}};
    const H=(n,title,o={})=>({n,title,...o}),base=[H('cli','The client asks for x'),H('api2','An API accepts x'),H('hv','The host works'),H('cli','The client reads x')],bad=[base[0],H('api2','An API accepts nothing',{drop:1})];
    const mk=(hops,all=[bad])=>Flow.fromWalk({hops,base,all,model,walk,scenario:'a'}),f=mk(base),b=mk(bad),say=f=>f.sends.map(m=>m.a+(m.a===m.z?'=':'>'+m.z+' ')+m.text).join('; ');
    ok(say(f)==='cli=Ask; cli>api2 Request; api2>db Store; api2>hv Data; api2>api1 Twice; api2>cli Answer','names, prefixes, @ and the own component resolve: '+say(f));
    ok(say(b)==='cli=Ask; cli>api2 Request','the longest title wins: '+say(b));
    ok(f.phases.map(p=>p.name+p.first+p.last).join()==='Ask01,Work22,Done33'&&f.phases[0].t0===0&&f.phases.at(-1).t1===f.dur,'phases follow the steps: '+f.phases.map(p=>p.name+p.first+p.last));
    ok(f.steps.length===4&&f.steps.every((s,i)=>s.title===base[i].title&&s.comp===base[i].n&&f.stateAt(Flow.rest(f,i)).step===i),'one step for each hop, with its title');
    ok(!f.stop&&b.stop.kind==='drop'&&b.stateAt(b.dur).objects[0].bad&&b.phases.map(p=>p.name+p.reached).join()==='Asktrue,Workfalse,Donefalse','a fault stops, later phases are not reached: '+b.phases.map(p=>p.name+p.reached));
    {const g=mk([base[0],H('api2','An API accepts nothing',{gap:1})]),o=g.stateAt(g.dur).objects[0],A=g.scene.comps.cli.lane,Z=g.scene.comps.api2.lane;let j=0,p=null;for(let t=g.steps[1].t0+.01;t<=g.dur;t+=1/60){const q=g.stateAt(t).objects[0];if(p)j=Math.max(j,Math.hypot(p.x-q.x,p.y-q.y));p=q}
      ok(g.stop.kind==='gap'&&o.gap&&o.x>A[0]+30&&o.x<Z[0]-30&&!g.stateAt(g.dur).active.includes('api2')&&j<60,'an unlocated fault stays between sender and receiver, without a jump: '+[o.x,o.y,j])}
    ok(JSON.stringify(f.scene.comps)===JSON.stringify(b.scene.comps)&&f.scene.w===b.scene.w,'a fault keeps the place of each component');
    ok(f.scene.comps.hv.label==='Compute'&&f.scene.comps.db.sub==='a long sub text'&&f.scene.comps.hv.y-f.scene.comps.db.y===f.scene.comps.db.y-f.scene.comps.cli.y,'short names, short subs, no empty rows');
    const no=x=>{try{x();return false}catch{return true}};ok(no(()=>mk([H('cli','Unknown title')]))&&no(()=>Flow.parseMoves('a :: b>c no mark')),'a step without a message and a bad message are errors')}
  let threw=false;try{Flow.fromHops(Flow.scene('ovs','remote'),[{n:'c9.x',h:{}}])}catch{threw=true}ok(threw,'an unknown node is an error');
}
if(process.argv[1]&&process.argv[1].endsWith('test-flow.mjs')){
  let f=0,n=0;testFlow((c,m)=>{if(c)n++;else{f++;if(f<40)console.log('FAIL',m)}});
  console.log(`${n} passed, ${f} failed`);process.exit(f?1:0);
}
