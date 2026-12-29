// Pure Node tests for src/flow.js and src/flow-neutron.js. No browser. Usage: node tools/test-flow.mjs
import {readFileSync} from 'node:fs';
const src=f=>readFileSync('src/'+f,'utf8');
export const load=(...files)=>new Function('matchMedia',files.map(src).join('\n')+';return {Flow:typeof Flow==="undefined"?null:Flow,NFLOW:typeof NFLOW==="undefined"?null:NFLOW,trace}')(()=>({matches:false}));
export function testFlow(ok){
  const {Flow,NFLOW,trace}=load('diagram-lib.js','flow.js','flow-neutron.js');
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
  let threw=false;try{Flow.fromHops(Flow.scene('ovs','remote'),[{n:'c9.x',h:{}}])}catch{threw=true}ok(threw,'an unknown node is an error');
}
if(process.argv[1]&&process.argv[1].endsWith('test-flow.mjs')){
  let f=0,n=0;testFlow((c,m)=>{if(c)n++;else{f++;if(f<40)console.log('FAIL',m)}});
  console.log(`${n} passed, ${f} failed`);process.exit(f?1:0);
}
