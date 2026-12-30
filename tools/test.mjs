// Browser test suite for index.html, neutron/index.html and the guides in tools/test-guides.mjs. Usage: node tools/test.mjs [neutron] [home] [guides] [flow]  (no name runs every part; needs google-chrome or $CHROME)
import {open} from './cdp.mjs';import {resolve} from 'node:path';import {readFileSync} from 'node:fs';
const url='file://'+resolve('neutron/index.html'),home='file://'+resolve('index.html');let fails=0,passes=0;
const ok=(c,msg)=>{if(c)passes++;else{fails++;console.log('FAIL',msg)}};
const parts=process.argv.slice(2),part=n=>!parts.length||parts.includes(n);
const sleep=t=>new Promise(r=>setTimeout(r,t));
/* static: offline, no external runtime dependencies */
const html=readFileSync('neutron/index.html','utf8')+readFileSync('index.html','utf8');
ok(!/<script[^>]+src=/i.test(html),'no external scripts');ok(!/<link[^>]+href="https?:/i.test(html),'no external stylesheets');ok(!/<img[^>]+src="https?:/i.test(html),'no external images');
if(part('neutron')){
const p=await open(url,{width:1280,height:900});
ok(p.errors.length===0,'no errors on load: '+p.errors.join(' | '));
/* links */
const broken=await p.eval(`[...document.querySelectorAll('a[href^="#"]')].map(a=>a.getAttribute('href')).filter(h=>h.length>1&&!document.getElementById(h.slice(1)))`);
ok(broken.length===0,'internal anchors resolve: '+[...new Set(broken)].join(' '));
for(const id of ['basic','architecture','ovs','traffic','trouble','ovn','pipeline','firstpacket','encap','binding','l3state'])ok(await p.eval(`!!document.getElementById('${id}')`),'anchor #'+id);
const ids=await p.eval(`(()=>{const c={};document.querySelectorAll('[id]').forEach(e=>c[e.id]=(c[e.id]||0)+1);return Object.entries(c).filter(x=>x[1]>1).map(x=>x[0])})()`);
ok(ids.length===0,'unique element ids: '+ids.join(' '));
/* every scenario, direction and fault through the real UI, on the full deployment map */
await p.eval(`$('full').click()`);
const res=await p.eval(`(()=>{const out=[];const deps=['ovs','ovsd','ovn','ovnd'],scs=['local','remote','route','near','snat','in','out','provider'];
 for(const d of deps)for(const sc of scs)for(const dir of [0,1]){
  $('backend').value=d;$('scenario').value=sc;document.querySelectorAll('#direction button')[dir].click();
  const faults=[...$('fault').options].map(o=>o.value);
  for(const f of faults){$('fault').value=f;$('fault').onchange();
    const H=steps.map(s=>({n:s.n,h:s.h,drop:!!s.drop,gap:!!s.gap}));
    const nodes=document.querySelectorAll('#map [data-node]').length,badges=document.querySelectorAll('#map [data-hop]').length;
    show(steps.length-1,false);const pos=[...document.querySelectorAll('#map [data-node]')].map(e=>e.dataset.node).join();
    out.push({d,sc,dir,f,H,tunnels:cur.tunnels,nodes,badges,pos,fields:$('fields').textContent,insight:$('insight').textContent});}
 }return out})()`);
const by=(d,sc,dir,f='none')=>res.find(r=>r.d===d&&r.sc===sc&&r.dir===dir&&r.f===f);
ok(res.length>=64+40,'all combinations rendered: '+res.length);
for(const r of res){const tag=r.d+'/'+r.sc+'/'+(r.dir?'reply':'req')+'/'+r.f,last=r.H[r.H.length-1];
  ok(r.badges===r.H.length,'one badge per hop '+tag);ok(r.nodes>30,'wiring drawn '+tag);
  if(r.f==='none'){ok(!last.drop&&!last.gap,'healthy path completes '+tag);
    ok(['c1.A','c1.S','c2.B','c2.C','c1.P','H','inet'].includes(last.n),'ends at an endpoint '+tag)}
  else{ok(last.drop||last.gap,'fault stops the path '+tag);ok(/Last confirmed/.test(r.insight),'fault names last confirmed hop '+tag);
    if(r.f==='tep')ok(last.n==='und'&&last.gap,'tunnel loss marked as an uncertain span '+tag)}
  /* the underlay never changes inner fields */
  r.H.forEach((h,i)=>{if(h.n==='und'&&i>0)ok(h.h.ttl===r.H[i-1].h.ttl&&h.h.eth===r.H[i-1].h.eth,'inner TTL and MAC survive the underlay '+tag)});
}
/* layout is preserved between request and reply */
for(const d of ['ovs','ovsd','ovn','ovnd'])for(const sc of ['remote','route','snat','in'])ok(by(d,sc,0).pos===by(d,sc,1).pos,'same layout for request and reply '+d+'/'+sc);
/* scenario invariants */
for(const d of ['ovs','ovsd','ovn','ovnd'])for(const dir of [0,1]){
  const L=by(d,'local',dir),R=by(d,'remote',dir),X=by(d,'route',dir),N=by(d,'near',dir),P=by(d,'provider',dir);
  ok(L.tunnels===0&&L.H.at(-1).h.ttl===64,'same-host L2: no tunnel, TTL 64 '+d);
  ok(R.tunnels===1&&R.H.at(-1).h.ttl===64&&R.H.at(-1).h.eth===R.H[0].h.eth,'cross-host L2: one tunnel, TTL and MACs preserved '+d);
  ok(X.H.at(-1).h.ttl===63&&N.H.at(-1).h.ttl===63,'routed paths decrement TTL once '+d);
  ok(X.tunnels===(d==='ovs'?2:1),'cross-host routed tunnel legs '+d);
  ok(N.tunnels===(d==='ovs'?2:0),'same-host routed: centralized detour uses two tunnels, distributed none '+d);
  ok(P.tunnels===0&&P.H.some(h=>/VID 120/.test(h.h.enc||''))&&P.H.at(-1).h.ttl===64,'provider VLAN: no overlay, tagged 120 '+d);
  ok(!P.H.some(h=>/\\.(rt|pipe|qr1|qr2)$/.test(h.n)),'provider VLAN bypasses the Neutron router '+d);
}
for(const d of ['ovs','ovsd','ovn','ovnd']){
  const rq=by(d,'snat',0),rp=by(d,'snat',1);
  ok(rq.H.some(h=>h.h.src==='203.0.113.2'&&h.h.sp===62001),'SNAT allocates the shared address and port '+d);
  ok(rp.H.at(-1).h.dst==='10.10.1.11'&&rp.H.at(-1).h.dp===51000,'SNAT reply restores 10.10.1.11:51000 '+d);
  ok(rp.H.some(h=>h.h.dst==='203.0.113.2'&&h.h.dp===62001),'SNAT reply arrives at the PAT tuple '+d);
  ok(rq.H.some(h=>h.n.startsWith('gw.')),'shared SNAT uses the gateway or network node '+d);
  const fin=by(d,'in',0);const local=d==='ovsd'||d==='ovnd';
  ok(fin.tunnels===(local?0:1),'inbound FIP tunnel legs '+d);
  ok(fin.H.some(h=>h.n===(local?'c1.e2':'gw.e2')),'inbound FIP public attachment '+d);
  ok(fin.H.at(-1).h.dst==='10.10.1.11'&&fin.H.at(-1).h.src==='198.51.100.9','DNAT keeps the client source '+d);
  ok(by(d,'out',0).H.some(h=>h.h.src==='203.0.113.42'),'outbound FIP source '+d);
}
const dv=by('ovsd','snat',0),dr=by('ovsd','snat',1);
ok(dv.H.filter(h=>/\.rt$/.test(h.n)).length===2&&dr.H.filter(h=>/\.rt$/.test(h.n)).length===1,'DVR SNAT: two routing hops on request, one on reply');
ok(dv.H.some(h=>/DVR-MAC/.test(h.h.eth)),'DVR source MAC rewrite is visible on the tunnel');
ok(!by('ovn','route',0).H.some(h=>/\.(tun|qr1|rt)$/.test(h.n)),'OVN path never uses br-tun or qrouter');
/* figures and interactions */
const fig=await p.eval(`(()=>{const r={};document.querySelectorAll('#lgCases button')[2].click();r.lg=document.querySelectorAll('#topoLogical .leg').length;
 document.querySelectorAll('#archPick button')[1].click();document.querySelectorAll('#phCases button')[3].click();r.ph=document.querySelectorAll('#physical [data-hop]').length;r.phs=$('phSummary').textContent;
 document.querySelector('#deployView button').click();r.dl=$('backend').value+'/'+$('scenario').value;
 document.querySelectorAll('#ctlPick button')[1].click();r.ctl=$('ctlView').textContent.includes('ovn-northd');
 r.fw=!!document.querySelector('#fwView svg');r.fp=document.querySelectorAll('#fpView .sm').length;$('bindSeq').click();r.bind=document.querySelectorAll('#bindView .sm').length;
 $('termSearch').value='geneve';$('termSearch').oninput();r.gl=$('matches').textContent;
 const q=document.querySelector('[data-q="0"][data-answer="1"]');q.click();r.quiz=q.className;
 document.querySelectorAll('#incPick button')[2].click();let b=document.querySelector('[data-inc="0"][data-opt="0"]');b.click();return r})()`);
await sleep(100);
const inc=await p.eval(`(()=>{document.querySelector('[data-inc="1"][data-opt="0"]').click();return 0})()`);await sleep(100);
const incEnd=await p.eval(`$('incident').textContent.includes('Conclusion')`);
ok(fig.lg>=3,'logical path highlighted');ok(fig.ph>5&&/tunnel/.test(fig.phs),'physical path drawn with summary');ok(fig.dl==='ovsd/in','deep link opens the explorer with the same path');
ok(fig.ctl,'OVN control plane view');ok(fig.fw,'firewall figure');ok(fig.fp>8&&fig.bind>8,'sequence diagrams');ok(/[1-9]/.test(fig.gl),'glossary search');ok(fig.quiz==='correct','quiz feedback');ok(incEnd,'staged incident reaches its conclusion');
/* keyboard: badge activation */
const kb=await p.eval(`(()=>{const b=document.querySelector('#map [data-hop="2"]');b.focus();b.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true}));return at})()`);
ok(kb===2,'keyboard selects a hop');
ok(p.errors.length===0,'no runtime errors after interaction: '+p.errors.join(' | '));
await p.close();
/* phone width */
const m=await open(url,{width:390,height:844,mobile:true});
const mob=await m.eval(`(()=>{const over=document.documentElement.scrollWidth-innerWidth;$('full').click();return {over:Math.max(over,document.documentElement.scrollWidth-innerWidth),follow:$('follow').checked,focus:$('map').dataset.focus}})()`);
ok(mob.over<=1,'no page-level horizontal overflow on a phone: '+mob.over);ok(mob.follow&&mob.focus!=='all','phone uses the focused host view');
ok(m.errors.length===0,'no errors on phone: '+m.errors.join(' | '));await m.close();
}
/* home page */
if(part('home')){
const h=await open(home,{width:1280,height:900});
const hr=await h.eval(`(()=>{const r={};r.svg=!!document.querySelector('#cloudView svg');document.querySelectorAll('#cloudPick button')[2].click();r.mut=document.querySelectorAll('#cloudView .mut').length;
 r.links=[...document.querySelectorAll('a[href]')].map(a=>a.getAttribute('href')).filter(x=>!/^https?:/.test(x));r.bad=r.links.filter(x=>x.startsWith('#')&&x.length>1&&!document.getElementById(x.slice(1)));return r})()`);
ok(hr.svg,'home: architecture diagram renders');ok(hr.mut>5,'home: data-plane view mutes the control plane');ok(hr.bad.length===0,'home: anchors resolve '+hr.bad);
for(const g of ['keystone/','nova/','placement/','glance/','neutron/','cinder/','octavia/'])ok(hr.links.includes(g),'home links to the guide '+g);
const {existsSync}=await import('node:fs');for(const l of hr.links.filter(x=>!x.startsWith('#')))ok(existsSync(resolve(l.split('#')[0].replace(/\/$/,'/index.html')||'index.html')),'home: local link target exists '+l);
ok(h.errors.length===0,'home: no errors '+h.errors.join(' | '));await h.close();
const hm=await open(home,{width:390,height:844,mobile:true});ok(await hm.eval('document.documentElement.scrollWidth-innerWidth<=1'),'home: no horizontal overflow on a phone');ok(hm.errors.length===0,'home phone: no errors');await hm.close();
ok(html.includes('href="../"'),'Neutron page links back to the home page');
}
/* the other guide pages */
if(part('guides')){
const {testGuides}=await import('./test-guides.mjs');await testGuides(ok);
}
/* the moving figures; these files also run alone */
if(part('flow')){
const {testFlow}=await import('./test-flow.mjs');testFlow(ok);
const {default:testNeutronFlow}=await import('./test-neutron-flow.mjs');await testNeutronFlow(ok);
const {testHomeFlow}=await import('./test-home-flow.mjs');await testHomeFlow(ok);
const {default:testGuideFlow}=await import('./test-guide-flow.mjs');await testGuideFlow(ok);
}
console.log(`${passes} passed, ${fails} failed`);process.exit(fails?1:0);
