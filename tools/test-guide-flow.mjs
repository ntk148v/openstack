// Browser tests for the moving messages of the request explorer in the guides that use src/guide.js and src/walk-<guide>.js.
// Usage: node tools/test-guide-flow.mjs [dir ...]
import {open} from './cdp.mjs';import {resolve} from 'node:path';
const DIRS=['keystone','nova','placement','glance','cinder','octavia'],url=d=>'file://'+resolve(d+'/index.html');
const sleep=t=>new Promise(r=>setTimeout(r,t));
/* these components start something without a request: a daemon, a health check, a client at another time */
const SELF=['octavia amp1','octavia amp2','octavia cli','octavia web','octavia R','glance scrub','glance ops'];
/* the real sender or receiver, and what a fault must not show: [guide, deployment/request/fault, expected messages, forbidden text] */
const FACTS=[
  ['cinder','lvm/attach/none','cli>napi Attach vol-a; napi>capi Reserve the volume; napi>ncomp Attach vol-a',/^cli>capi/],
  ['cinder','ceph/backup/none','capi>csch Create a backup; csch>cbak Create a backup',/^capi>cbak/],
  ['cinder','nfs/create/driver','cvol>mnt Create the volume',/>nfsx/],['cinder','nfs/snapshot/driver','cvol>mnt Take a snapshot',/>nfsx/],
  ['nova','local/live/none','sc>plc compute01 to migration; sc>sch Select a host; sch>plc Which hosts fit?|Claim compute02'],['nova','ceph/live/novalid','sc>plc compute01 to migration; sc>sch Select a host'],['nova','bfv/cold/none','sc>plc compute01 to migration; sc>sch Select a host'],
  ['keystone','sql/svc/nosend','nc>neu User token only; neu>ks1 Is the token valid?',/service|both/],
  ['octavia','single/create/novalid','nova=No valid host',/>nc/],['octavia','as/failover/novalid','nova=No valid host',/>nc/],['octavia','ovn/request/route','R>vmC TCP SYN',/^amp/],
  ['glance','file/copy/target','gapi1>pimg Write the image'],['glance','ceph/copy/target','gapi1>nfsx Write the image'],
  ['placement','flat/register/token','nc1>ks Password of nova',/Token|>plc/],['placement','nested/register/dup','nc2>plc Create the provider',/Create compute01/]];
/* every deployment, request and fault: the data fits the walk and the picture is readable */
async function data(ok,dir){
  const p=await open(url(dir),{width:1280,height:900}),T=s=>dir+': '+s;
  const r=await p.eval(`(()=>{const X=G.X,bad=new Set(),used=new Set(),hit=(a,b)=>a.x<b.x+b.w&&b.x<a.x+a.w&&a.y<b.y+b.h&&b.y<a.y+a.h,self=${JSON.stringify(SELF)};let n=0,max=0;
    const inside=(a,b)=>a.left>=b.left-.5&&a.right<=b.right+.5&&a.top>=b.top-.5&&a.bottom<=b.bottom+.5,R=e=>e.getBoundingClientRect(),opts=id=>[...$(id).options].map(o=>o.value);
    const look=t=>{const c={};document.querySelectorAll('#simFlow [data-comp]').forEach(e=>c[e.dataset.comp]=R(e.firstChild));
      document.querySelectorAll('#simFlow .fl-lab[data-of]').forEach(e=>{if(!inside(R(e),c[e.dataset.of]))bad.add('text leaves its box: '+e.textContent)});
      const L=[...document.querySelectorAll('#simFlow .fl-lab')].map(e=>[e.textContent,R(e)]),o=document.querySelector('#simFlow [data-obj]');
      L.forEach(([t,a],i)=>L.slice(i+1).forEach(([u,b])=>{if(a.left<b.right-1&&b.left<a.right-1&&a.top<b.bottom-1&&b.top<a.bottom-1)bad.add('labels overlap: '+t+' × '+u)}));
      if(o){const t=o.querySelector('text');if(!inside(R(t),R(o.querySelector('rect'))))bad.add('message text is too wide: '+t.textContent)}};
    for(const v of opts('variant')){$('variant').value=v;$('variant').onchange();for(const sc of opts('scenario')){$('scenario').value=sc;$('scenario').onchange();const rows=Flow.parseMoves(WALK.moves[sc]),base=JSON.stringify(simPlayer.flow.scene.comps);
      for(const f of opts('fault')){$('fault').value=f;$('fault').onchange();n++;const tag=v+'/'+sc+'/'+f,F=simPlayer.flow,S=F.sends,hops=G.steps,C=F.scene.comps,K=Object.keys(C),say=t=>bad.add(tag+': '+t);max=Math.max(max,F.dur);
        hops.forEach(h=>{const c=rows.filter(r=>h.title.startsWith(r.key)).sort((a,b)=>b.key.length-a.key.length);used.add(sc+'|'+c[0].key);if(c[1]&&c[1].key===c[0].key)say('two lines for '+h.title)});
        if(F.steps.length!==hops.length||simPlayer.t!==0||simPlayer.playing)say('not at the start');
        if(F.phases.length>8||F.phases.length<2||new Set(F.phases.map(p=>p.name)).size!==F.phases.length)say('phases '+F.phases.map(p=>p.name));
        if(JSON.stringify(C)!==base)say('a component moves when a fault is selected');
        S.forEach(m=>{if(m.text.length>23)say('long label '+m.text)});
        const seen=new Set([S[0].a]);S.forEach(m=>{if(m.a!==m.z&&!seen.has(m.a)&&!self.includes('${dir} '+m.a))say(m.a+' sends "'+m.text+'" before it takes part');seen.add(m.a);seen.add(m.z)});
        K.forEach((a,i)=>K.slice(i+1).forEach(b=>{if(hit(C[a],C[b]))say('boxes overlap '+a+' '+b)}));
        F.scene.frames.forEach((g,i)=>{const own=WALK.frames.find(x=>x[0]===g.label)[1];K.forEach(k=>{if(own.includes(k)!==hit(C[k],g))say('frame '+g.label+' and '+k)});F.scene.frames.slice(i+1).forEach(h=>{if(hit(g,h))say('frames overlap '+g.label+' '+h.label)})});
        const list=f==='none'?hops.map((_,i)=>i):[hops.length-1];for(const i of list){xShow(i);if(G.at!==i||$('what').textContent!==hops[i].title||!document.querySelectorAll('#hoplist li')[i].classList.contains('on'))say('details of step '+i);look()}
        if(F.stop&&F.stop.kind==='gap'){const o=F.stateAt(F.dur).objects[0],m=S.at(-1);if(m.a!==m.z&&[m.a,m.z].some(k=>{const l=C[k].lane;return Math.hypot(o.x-l[0],o.y-l[1])<30}))say('an unlocated failure must stay between two components');
          xShow(99);const b=R(document.querySelector('#simFlow [data-obj] rect'));document.querySelectorAll('#simFlow .fl-lab').forEach(e=>{const a=R(e);if(a.left<b.right-1&&b.left<a.right-1&&a.top<b.bottom-1&&b.top<a.bottom-1)say('the lost message covers '+e.textContent)})}
        const last=hops.at(-1),x=document.querySelector('#simFlow .fl-x');if(f==='none'?x:!x||(x.textContent==='?')!==!!last.gap||F.phases.filter(p=>!p.reached).length!==document.querySelectorAll('#simFlow [data-phase]:disabled').length)say('end mark')}}}
    for(const sc in WALK.moves)Flow.parseMoves(WALK.moves[sc]).forEach(r=>{if(!used.has(sc+'|'+r.key))bad.add('unused line '+sc+': '+r.key)});
    return {bad:[...bad],n,max}})()`);
  for(const [,c,want,not] of FACTS.filter(x=>x[0]===dir)){
    const s=await p.eval(`(()=>{const [v,s,f]='${c}'.split('/');$('variant').value=v;$('variant').onchange();$('scenario').value=s;$('scenario').onchange();$('fault').value=f;$('fault').onchange();return simPlayer.flow.sends.map(m=>m.a+(m.a===m.z?'=':'>'+m.z+' ')+m.text)})()`);
    let i=-1;const miss=want.split('; ').filter(w=>{const [head,...alt]=w.split('|'),j=s.findIndex((x,k)=>k>i&&(x===head||alt.some(a=>x===head.split(' ')[0]+' '+a)));if(j<0)return true;i=j;return false});
    ok(!miss.length&&!(not&&s.some(x=>not.test(x))),T(c+' has the real messages: '+(miss.length?'missing '+miss:'')+' · '+s.join('; ')))}
  ok(r.n>=12,T('combinations: '+r.n));ok(r.bad.length===0,T('messages fit every walk: '+r.bad.length+' · '+r.bad.slice(0,8).join(' | ')));ok(r.max<=60,T('at most one minute: '+r.max.toFixed(1)));
  ok(p.errors.length===0,T('no errors: '+p.errors.join(' | ')));await p.close();
}
async function use(ok,dir){
  const p=await open(url(dir),{width:1280,height:900}),T=s=>dir+': '+s;
  const a=await p.eval(`({stage:!!document.querySelector('#simFlow svg.fl')&&$('simFlow').offsetHeight>200,map:$('map').offsetParent===null,badge:[...document.querySelectorAll('#sim .legend3 .bdg')].every(e=>e.offsetParent===null),t:simPlayer.t,on:simPlayer.playing,live:document.querySelector('#what').closest('[aria-live]').contains($('fields')),hidden:[...document.querySelectorAll('#sim button,#sim input,#sim select')].filter(e=>!(e.textContent.trim()||e.getAttribute('aria-label')||e.closest('label'))).length})`);
  ok(a.stage&&a.map&&a.badge&&a.t===0&&!a.on,T('the moving view is the default, at rest: '+JSON.stringify(a)));ok(!a.live&&!a.hidden,T('the live region leaves out the field table, controls have names'));
  await p.eval(`$('sim').scrollIntoView()`);await sleep(200);
  for(const [name,js] of [['request',`$('scenario').selectedIndex=1;$('scenario').onchange()`],['deployment',`$('variant').selectedIndex=1;$('variant').onchange()`],['fault',`$('fault').selectedIndex=1;$('fault').onchange()`]]){
    await p.eval('simPlayer.seek(3);simPlayer.play()');await sleep(120);const on=await p.eval('simPlayer.playing&&simPlayer.t>3');await p.eval(js);await sleep(120);
    const r=await p.eval('({p:simPlayer.playing,t:simPlayer.t,at:G.at})');ok(on&&!r.p&&r.t===0&&r.at===0,T('a change of '+name+' during play resets the flow: '+on+JSON.stringify(r)))}
  const f=await p.eval(`(()=>{$('variant').selectedIndex=0;$('variant').onchange();simPlayer.seek(4.5);const none=$('map').innerHTML;$('full').click();const r={none:none==='',t:simPlayer.t,n:document.querySelectorAll('#map [data-hop]').length===G.steps.length,shown:$('map').offsetParent!==null,stage:document.querySelector('#simFlow .fl-stage').offsetParent===null,phases:document.querySelector('#simFlow .fl-phases').offsetParent!==null};
    document.querySelector('#map [data-hop="2"]').dispatchEvent(new MouseEvent('click',{bubbles:true}));r.at=G.at;document.querySelector('#hoplist [data-step="1"]').click();r.at+='-'+G.at;$('sim').scrollIntoView();simPlayer.play();return r})()`);
  ok(f.none&&f.t===4.5&&f.n&&f.shown&&f.stage&&f.phases&&f.at==='2-1',T('the full map keeps the clock and its badges work: '+JSON.stringify(f)));
  await sleep(2600);ok(await p.eval(`simPlayer.playing&&G.at>=2&&+document.querySelector('#map .bdg.cur,#map .badge.cur').dataset.hop===G.at`),T('the full map follows the clock'));
  /* deep links: with a fault, during play and with the full map open; then without the map */
  const d=await p.eval(`(()=>{const out=[],L=[...document.querySelectorAll('[data-explore]')];let n=0;
    if(!L.length){const a=document.createElement('a'),v=$('variant').options[1].value,s=$('scenario').options[0].value;a.href='#sim';a.dataset.explore=[v,s,G.X.faults(v,s)[0][0]].join('/');document.body.append(a);L.push(a)}
    for(const full of [1,0]){if($('full').checked!==!!full)$('full').click();for(const a of L){simPlayer.play();a.dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true}));n++;const [v,s,f='none']=a.dataset.explore.split('/');
    if([$('variant').value,$('scenario').value,$('fault').value].join('/')!==[v,s,f].join('/')||simPlayer.t!==0||simPlayer.playing||G.at!==0||$('full').checked!==!!full||full&&document.querySelectorAll('#map [data-hop]').length!==G.steps.length)out.push(a.dataset.explore)}}return {out,n}})()`);
  ok(d.n>0&&d.out.length===0,T(d.n+' deep links open their case at the start: '+d.out));
  await p.eval(`$('sim').scrollIntoView();simPlayer.play()`);await sleep(100);ok(await p.eval(`(()=>{const on=simPlayer.playing;window.onbeforeprint();const r=on&&!simPlayer.playing;window.onafterprint();return r})()`),T('print stops the clock'));
  ok(p.errors.length===0,T('no errors in use: '+p.errors.join(' | ')));await p.close();
}
async function phone(ok,dir){
  const p=await open(url(dir),{width:390,height:844,mobile:true}),T=s=>dir+': '+s;
  const r=await p.eval(`(()=>{const out=[],y=scrollY;for(const v of [...$('variant').options]){$('variant').value=v.value;$('variant').onchange();for(const s of [...$('scenario').options]){$('scenario').value=s.value;$('scenario').onchange();
    const g=document.querySelector('#simFlow .fl-stage'),F=simPlayer.flow;for(let t=0;t<=F.dur;t+=.35){simPlayer.seek(t);const st=F.stateAt(t),e=document.querySelector('#simFlow [data-obj]')||(st.active[0]&&document.querySelector('#simFlow [data-comp="'+st.active[0]+'"]'));if(!e)continue;const a=e.getBoundingClientRect(),b=g.getBoundingClientRect(),x=(a.left+a.right)/2;if(x<b.left||x>b.right)out.push(v.value+'/'+s.value+'@'+t.toFixed(1))}
    if(document.documentElement.scrollWidth-innerWidth>1)out.push('overflow '+s.value)}}return {out,jump:scrollY!==y,small:Math.min(...[...document.querySelectorAll('#simFlow .fl-name')].map(e=>e.getBoundingClientRect().height))}})()`);
  ok(r.out.length===0&&!r.jump,T('the message stays in view on a phone, the page does not move: '+r.out.slice(0,5)));ok(r.small>=11,T('names are readable on a phone: '+r.small));await p.close();
}
async function reduced(ok,dir){
  const p=await open(url(dir),{width:1280,height:900,reduced:true}),T=s=>dir+': '+s;
  const r=await p.eval(`(async()=>{$('sim').scrollIntoView();const seen=[];for(let i=0;i<3;i++){document.querySelector('#simFlow .fl-play').click();await new Promise(r=>setTimeout(r,60));seen.push([G.at,simPlayer.playing,simPlayer.t===Flow.rest(simPlayer.flow,G.at)].join())}return seen})()`);
  ok(r.every(x=>/false,true$/.test(x))&&new Set(r).size===3,T('reduced motion moves from step to step: '+r.join(' ')));await p.close();
}
export default async function testGuideFlow(ok,dirs=DIRS){
  /* at most four browsers at a time */
  const jobs=dirs.flatMap(d=>[data,use,phone,reduced].map(f=>()=>f(ok,d).catch(e=>ok(false,d+' '+f.name+' threw: '+e.message))));
  await Promise.all([0,1,2,3].map(async()=>{while(jobs.length)await jobs.shift()()}));
}
if(process.argv[1]&&process.argv[1].endsWith('test-guide-flow.mjs')){
  let f=0,n=0;await testGuideFlow((c,m)=>{if(c)n++;else{f++;console.log('FAIL',m)}},process.argv.slice(2).length?process.argv.slice(2):undefined);
  console.log(`${n} passed, ${f} failed`);process.exit(f?1:0);
}
