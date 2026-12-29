// Browser tests for the flow figures of the Neutron guide. Usage: node tools/test-neutron-flow.mjs
import {open} from './cdp.mjs';import {resolve} from 'node:path';
const url='file://'+resolve('neutron/index.html');
const sleep=t=>new Promise(r=>setTimeout(r,t));
/* mounts one player at the top of the page and gives the page helpers for the checks */
const MOUNT=`(()=>{const r=document.createElement('div');r.id='tp';r.style.cssText='width:min(944px,100vw)';document.body.prepend(r);scrollTo(0,0);
  window.mk=(d,s,rev,f)=>{const h=trace(d,s,rev,f||'none').hops;return Flow.fromHops(Flow.scene(d,s),h,trace(d,s,rev).hops)};
  window.log=[];window.tp=Flow.player(r,{label:'Test flow',onStep:i=>log.push(i)});window.q=s=>r.querySelector(s);
  window.pic=()=>q('.fl-stage').innerHTML;
  /* labels must not touch each other, leave their box or hide under the resting packet */
  window.labels=()=>{const bad=[],R=e=>e.getBoundingClientRect(),hit=(a,b)=>a.left<b.right-1&&b.left<a.right-1&&a.top<b.bottom-1&&b.top<a.bottom-1;
    const T=[...r.querySelectorAll('.fl-lab')].map(e=>[e.textContent,R(e),e.dataset.of]),objs=[...r.querySelectorAll('[data-obj]')].map(R);
    T.forEach(([t,a,of],i)=>{T.slice(i+1).forEach(([u,b])=>{if(hit(a,b))bad.push(t+' × '+u)});objs.forEach(o=>{if(hit(a,o))bad.push('packet covers '+t)});
      const b=of&&r.querySelector('[data-comp="'+of+'"] rect');if(b){const c=R(b);if(a.left<c.left||a.right>c.right||a.top<c.top||a.bottom>c.bottom)bad.push(t+' leaves '+of)}});
    r.querySelectorAll('[data-obj] text').forEach(e=>{const a=R(e),b=R(e.closest('[data-obj]').querySelector('rect'));if(a.left<b.left||a.right>b.right)bad.push('layer text too wide: '+e.textContent)});return bad};return 0})()`;
async function player(ok){
  const p=await open(url,{width:1280,height:900});await p.eval(MOUNT);
  const one=await p.eval(`(()=>{const r={};tp.load(mk('ovs','remote'));r.start=[tp.t,tp.playing,log.join()];
    tp.seek(6.4);r.a=pic();tp.seek(0);tp.seek(12);tp.seek(6.4);r.b=pic();
    q('[data-phase="2"]').click();tp.pause();const t=tp.t;r.phase=pic();tp.seek(0);tp.seek(t);r.same=r.phase===pic();r.t=t;r.want=tp.flow.phases[2].t0;
    r.names=[...r2()].map(b=>b.textContent.trim());function r2(){return document.querySelectorAll('#tp button,#tp input,#tp select')}
    r.unnamed=[...r2()].filter(e=>!(e.textContent.trim()||e.getAttribute('aria-label'))).length+[...document.querySelectorAll('#tp input,#tp select')].filter(e=>!e.getAttribute('aria-label')).length;
    tp.step(0);q('.fl-next').click();r.next=[tp.t,Flow.rest(tp.flow,1),q('.fl-count').textContent,q('.fl-seek').getAttribute('aria-valuetext')];q('.fl-back').click();r.back=tp.t===Flow.rest(tp.flow,0);
    q('.fl-seek').value=7;q('.fl-seek').dispatchEvent(new Event('input'));r.seek=tp.t;
    r.role=q('svg').getAttribute('role');r.title=!!q('svg title').textContent;return r})()`);
  ok(one.start[0]===0&&!one.start[1]&&one.start[2]==='0','a loaded flow starts at 0, paused, and reports step 0: '+one.start);
  ok(one.a===one.b&&one.a.length>500,'a backward jump gives the same picture');ok(one.same&&Math.abs(one.t-one.want)<.2,'a phase click gives the same picture as the slider');
  ok(one.unnamed===0,'every control has an accessible name');ok(one.next[0]===one.next[1]&&/^2 \/ 7$/.test(one.next[2])&&/^Step 2 of 7: /.test(one.next[3]),'Next shows the result of step 2: '+one.next);
  ok(one.back,'Back returns to step 1');ok(one.seek===7,'the slider is continuous');ok(one.role==='img'&&one.title,'the picture has a role and a title');
  /* clock */
  await p.eval(`tp.seek(1);q('.fl-play').click()`);await sleep(500);
  const run=await p.eval(`(()=>{const t=tp.t;const s=q('.fl-speed');s.value='2';s.dispatchEvent(new Event('change'));return {t,after:tp.t,playing:tp.playing,label:q('.fl-play').textContent}})()`);
  ok(run.playing&&run.t>1.2&&run.t<2.5&&/Pause/.test(run.label),'the clock runs: '+run.t);ok(Math.abs(run.after-run.t)<.1,'a speed change keeps the position');
  const x1=await p.eval('tp.t');await sleep(400);const x2=await p.eval('tp.t');ok(x2-x1>.55,'2× is faster: '+(x2-x1));
  const gap=await p.eval(`(async()=>{tp.pause();q('.fl-speed').value='1';q('.fl-speed').dispatchEvent(new Event('change'));tp.seek(1);const real=window.requestAnimationFrame;let cb;window.requestAnimationFrame=f=>{cb=f;return 1};
    tp.play();const n=performance.now();cb(n+16);const a=tp.t;cb(n+5016);const b=tp.t;tp.pause();window.requestAnimationFrame=real;return b-a})()`);
  ok(gap>0&&gap<=.1001,'a 5 s gap between frames does not move the packet forward: '+gap);
  await p.eval(`tp.seek(1);tp.play()`);await sleep(150);const on=await p.eval('tp.playing');await p.eval('scrollTo(0,5000)');await sleep(300);
  ok(on&&!await p.eval('tp.playing'),'the player pauses when it leaves the screen');await p.eval('scrollTo(0,0)');await sleep(150);
  /* end and fault */
  await p.eval(`tp.load(mk('ovs','remote',false,'tep'));tp.seek(tp.flow.dur-.05);tp.play()`);await sleep(400);
  const end=await p.eval(`({playing:tp.playing,label:q('.fl-play').textContent,off:[...document.querySelectorAll('#tp [data-phase]')].map(b=>b.disabled).join(),bad:!!q('[data-obj].bad'),next:q('.fl-next').disabled})`);
  ok(!end.playing&&/Replay/.test(end.label)&&end.next,'the player stops at the end and offers Replay');ok(end.off==='false,false,false,true,true'&&end.bad,'phases after the fault are not available: '+end.off);
  await p.eval(`q('.fl-play').click()`);ok(await p.eval('tp.playing&&tp.t<1'),'Replay starts again');
  /* labels at rest */
  for(const c of ['ovs,route','ovn,route','ovsd,snat','ovn,snat','ovsd,in','ovn,near','ovs,provider']){const bad=await p.eval(`(()=>{const [d,s]='${c}'.split(','),out=new Set();for(const rev of [false,true]){tp.load(mk(d,s,rev));for(const x of tp.flow.steps){tp.step(x.i);labels().forEach(y=>out.add(y))}}return [...out]})()`);
    ok(bad.length===0,'labels are clear in '+c+': '+bad.slice(0,4).join(' | '))}
  ok(await keys(p),'the slider keys move one step');
  ok(p.errors.length===0,'no errors in the player: '+p.errors.join(' | '));await p.close();
}
/* real key presses on the position slider: right, right, left, end, left, home */
async function keys(p){
  await p.eval(`tp.load(mk('ovs','route'));q('.fl-seek').focus()`);const got=[];
  for(const k of ['ArrowRight','ArrowRight','ArrowLeft','End','ArrowLeft','Home']){await p.key(k);got.push(await p.eval('tp.t'))}
  const want=await p.eval(`(()=>{const s=tp.flow.steps.map(s=>Flow.rest(tp.flow,s.i)),n=s.length;return [s[1],s[2],s[1],tp.dur,s.findLast(x=>x<tp.dur-.002),0]})()`);
  return got.every((x,i)=>Math.abs(x-want[i])<.002);
}
async function reduced(ok){
  const p=await open(url,{width:1280,height:900,reduced:true});await p.eval(MOUNT);
  const r=await p.eval(`(async()=>{tp.load(mk('ovs','route'));const ends=new Set([0,...tp.flow.steps.map(s=>Flow.rest(tp.flow,s.i))]),seen=[];
    for(let k=0;k<4;k++){q('.fl-play').click();await new Promise(r=>setTimeout(r,60));seen.push(tp.t)}q('[data-phase="3"]').click();seen.push(tp.t);
    q('.fl-seek').value=9.13;q('.fl-seek').dispatchEvent(new Event('input'));seen.push(tp.t);return {ok:seen.every(t=>ends.has(t)),n:new Set(seen).size,playing:tp.playing}})()`);
  ok(r.ok&&r.n>=5&&!r.playing,'reduced motion moves from step to step: '+JSON.stringify(r));
  ok(await keys(p),'the slider keys move one step with reduced motion');
  ok(p.errors.length===0,'no errors with reduced motion');await p.close();
}
async function phone(ok){
  const p=await open(url,{width:390,height:844,mobile:true});await p.eval(MOUNT);
  const r=await p.eval(`(()=>{tp.load(mk('ovs','route'));const out=[];for(const s of tp.flow.steps){tp.step(s.i);const a=q('[data-obj]').getBoundingClientRect(),b=q('.fl-stage').getBoundingClientRect();if(a.left<b.left-1||a.right>b.right+1)out.push(s.i)}
    return {out,over:document.documentElement.scrollWidth-innerWidth}})()`);
  ok(r.out.length===0,'the packet stays in view on a phone: '+r.out);ok(r.over<=1,'no page overflow on a phone: '+r.over);await p.close();
}
async function explorer(ok){
  const p=await open(url,{width:1280,height:900});
  const first=await p.eval(`({map:getComputedStyle($('map')).display,focus:$('focus').offsetParent===null,stage:!!document.querySelector('#simFlow svg.fl'),t:simPlayer.t,playing:simPlayer.playing,live:document.querySelector('#what').closest('[aria-live]').contains($('fields'))})`);
  ok(first.stage&&first.focus&&first.t===0&&!first.playing&&await p.eval(`$('map').offsetParent===null`),'the moving view is the default, at rest');ok(!first.live,'the live region leaves out the field table');
  const bad=await p.eval(`(()=>{const out=[];let n=0;for(const d of ['ovs','ovsd','ovn','ovnd'])for(const sc of ['local','remote','route','near','snat','in','out','provider'])for(const dir of [0,1]){
    $('backend').value=d;$('scenario').value=sc;document.querySelectorAll('#direction button')[dir].click();
    for(const f of [...$('fault').options].map(o=>o.value)){$('fault').value=f;$('fault').onchange();n++;const tag=[d,sc,dir,f].join('/');
      if(simPlayer.flow.steps.length!==steps.length||simPlayer.t!==0)out.push('steps '+tag);
      for(const i of [0,steps.length>>1,steps.length-1]){simPlayer.step(i);if(at!==i||$('what').textContent!==steps[i].title||!document.querySelectorAll('#hoplist li')[i].classList.contains('on'))out.push('details '+tag+' '+i)}
      if(f!=='none'&&!document.querySelector('#simFlow [data-obj].bad'))out.push('fault not shown '+tag)}}
    out.push(n);return out})()`);
  const n=bad.pop();ok(n>=100&&bad.length===0,'the player and the details agree in '+n+' cases: '+bad.slice(0,4).join(' | '));
  await p.eval(`$('sim').scrollIntoView();$('backend').value='ovs';$('scenario').value='route';document.querySelectorAll('#direction button')[0].click()`);await sleep(150);
  for(const [name,js] of [['scenario',`$('scenario').value='remote';$('scenario').onchange()`],['deployment',`$('backend').value='ovn';$('backend').onchange()`],['direction',`document.querySelectorAll('#direction button')[1].click()`],['fault',`$('fault').value='tep';$('fault').onchange()`]]){
    await p.eval(`simPlayer.seek(3);simPlayer.play()`);await sleep(120);const on=await p.eval('simPlayer.playing&&simPlayer.t>3');await p.eval(js);await sleep(120);
    const r=await p.eval('({p:simPlayer.playing,t:simPlayer.t,at})');ok(on&&!r.p&&r.t===0&&r.at===0,'a change of '+name+' during play resets the flow: '+JSON.stringify(r))}
  await p.eval(`$('fault').value='none';$('fault').onchange();simPlayer.seek(5.5);$('full').click()`);
  const full=await p.eval(`({t:simPlayer.t,map:document.querySelectorAll('#map [data-node]').length,stage:document.querySelector('#simFlow .fl-stage').offsetParent===null,phases:document.querySelector('#simFlow .fl-phases').offsetParent!==null})`);
  ok(full.t===5.5&&full.map>30&&full.stage&&full.phases,'the full map keeps the clock and the phase bar: '+JSON.stringify(full));
  await p.eval(`$('sim').scrollIntoView();simPlayer.play()`);await sleep(900);ok(await p.eval(`simPlayer.playing&&simPlayer.t>6&&document.querySelector('#map .badge.cur').dataset.hop==at`),'the full map follows the clock');
  await p.eval(`simPlayer.pause();simPlayer.seek(7.25);$('full').click();$('simFlow').style.width='700px'`);await sleep(200);ok(await p.eval('simPlayer.t===7.25'),'a resize keeps the position');
  await p.eval(`$('simFlow').style.width='';simPlayer.play();document.querySelector('[data-case="route"]').click()`);await sleep(100);
  ok(await p.eval(`$('scenario').value==='route'&&simPlayer.t===0&&!simPlayer.playing&&steps.length===simPlayer.flow.steps.length`),'a deep link opens its case at the start');
  await p.eval(`document.querySelector('#hoplist [data-step="3"]').click()`);ok(await p.eval('at===3&&simPlayer.t===Flow.rest(simPlayer.flow,3)'),'the step list moves the packet');
  const mark=await p.eval(`(()=>{const m=f=>{$('backend').value='ovs';$('scenario').value='remote';$('scenario').onchange();$('fault').value=f;$('fault').onchange();simPlayer.step(99);const e=document.querySelector('#simFlow .fl-x');return e&&e.textContent};return [m('tep'),m([...$('fault').options].map(o=>o.value).find(v=>!['none','tep'].includes(v)))]})()`);
  ok(mark[0]==='?'&&mark[1]==='','a loss with an unknown place shows a question mark, a drop shows a cross: '+JSON.stringify(mark));
  ok(p.errors.length===0,'no errors in the explorer: '+p.errors.join(' | '));await p.close();
}
async function explorerPhone(ok){
  const p=await open(url,{width:390,height:844,mobile:true});
  const r=await p.eval(`(()=>{const out=[];for(const [d,s] of [['ovs','route'],['ovn','snat']]){$('backend').value=d;$('scenario').value=s;$('scenario').onchange();for(let i=0;i<steps.length;i++){show(i);const a=document.querySelector('#simFlow [data-obj]').getBoundingClientRect(),b=document.querySelector('#simFlow .fl-stage').getBoundingClientRect();if(a.left<b.left-1||a.right>b.right+1)out.push(d+i);const c=document.querySelector('#simFlow .fl-phases .on').getBoundingClientRect();if(c.left<b.left-1||c.right>b.right+1)out.push('phase '+d+i)}}
    return {out,over:document.documentElement.scrollWidth-innerWidth}})()`);
  ok(r.out.length===0&&r.over<=1,'the explorer works at phone width: '+JSON.stringify(r));
  const m=await p.eval(`(()=>{const out=[];for(const k of [0,1]){document.querySelectorAll('#bindPick button')[k].click();const P=bindPlayer,g=document.querySelector('#bindFlow .fl-stage');for(let t=0;t<=P.dur;t+=.1){P.seek(t);const st=P.flow.stateAt(t),e=document.querySelector('#bindFlow [data-obj]')||(st.active[0]&&document.querySelector('#bindFlow [data-comp="'+st.active[0]+'"]'));if(!e)continue;const a=e.getBoundingClientRect(),b=g.getBoundingClientRect(),x=(a.left+a.right)/2;if(x<b.left||x>b.right)out.push(k+'@'+t.toFixed(1))}}return out})()`);
  ok(m.length===0,'the message or its receiver stays in view on a phone: '+m.slice(0,6));await p.close();
}
async function compare(ok){
  const p=await open(url,{width:1280,height:900});
  const r=await p.eval(`(()=>{const r={bad:[]},P=cmpPlayer,F=()=>P.flows,L=s=>s.stateAt(P.t);
    r.first=[$('cmpScenario').value,$('cmpOvs').value,$('cmpOvn').value,P.t,P.playing,$('cmp').querySelectorAll('svg.fl').length].join();
    const [a,b]=F();r.dur=[a.dur,b.dur,P.dur];P.seek(b.dur);r.mid=[a.stateAt(P.t).step<a.steps.length-1,b.stateAt(P.t).step===b.steps.length-1];
    P.seek(P.dur);r.end=F().map(f=>f.steps[f.stateAt(P.t).step].comp).join();
    const want=[...new Set(F().flatMap(f=>f.steps.map(s=>Flow.rest(f,s.i))).map(x=>x.toFixed(3)))].map(Number).sort((x,y)=>x-y);
    P.step(0);const fw=[P.t],nx=$('cmp').querySelector('.fl-next'),bk=$('cmp').querySelector('.fl-back');while(!nx.disabled&&fw.length<99){nx.click();fw.push(P.t)}const bw=[P.t];while(!bk.disabled&&bw.length<99){bk.click();bw.push(P.t)}
    const same=(x,y)=>x.length===y.length&&x.every((v,i)=>Math.abs(v-y[i])<.002);r.fw=same(fw,want);r.bw=same(bw.reverse(),want);r.n=[fw.length,want.length];
    let n=0;for(const s of $('cmpScenario').options)for(const x of $('cmpOvs').options)for(const y of $('cmpOvn').options){$('cmpScenario').value=s.value;$('cmpOvs').value=x.value;$('cmpOvn').value=y.value;$('cmpScenario').onchange();n++;
      if(!$('cmpDiff').textContent.trim()||P.t!==0||$('cmp').querySelectorAll('[data-obj]').length!==2)r.bad.push(s.value+x.value+y.value);
      if(F()[0].scene.w!==F()[1].scene.w)r.bad.push('scale '+s.value);
      P.seek(P.dur/2);$('cmp').querySelectorAll('.fl-name').forEach(e=>{if(e.getBoundingClientRect().height<11)r.small=(r.small||0)+1})}
    r.count=n;return r})()`);
  ok(r.first==='route,ovs,ovn,0,false,2','the comparison starts with A → C, at rest: '+r.first);ok(r.dur[2]===Math.max(r.dur[0],r.dur[1])&&r.dur[0]>r.dur[1],'the longer flow sets the duration');
  ok(r.mid[0]&&r.mid[1],'OVS still moves when OVN has finished');ok(r.end==='c2.vmC,c2.vmC','both packets reach VM C: '+r.end);
  ok(r.fw&&r.bw,'Next and Back visit every step end of both flows: '+r.n);ok(r.count===32&&r.bad.length===0,'every choice loads: '+r.bad);ok(!r.small,'component names stay readable: '+r.small);
  ok(p.errors.length===0,'no errors in the comparison: '+p.errors.join(' | '));await p.close();
}
async function bridge(ok){
  const p=await open(url,{width:1280,height:900});
  const r=await p.eval(`(async()=>{const r={},b=$('bridgeOpen'),wait=t=>new Promise(r=>setTimeout(r,t)),set=(d,s)=>{$('backend').value=d;$('scenario').value=s;$('scenario').onchange()};$('sim').scrollIntoView();
    set('ovs','remote');r.vm=[b.disabled,$('bridgeNote').textContent];show(2);r.label=[b.disabled,b.textContent];await wait(100);simPlayer.play();b.click();
    r.open=[$('bridgePanel').hidden,simPlayer.playing,bridgePlayer.t,bridgePlayer.playing,[...document.querySelectorAll('#bridgeFlow .fl-name')].map(e=>e.textContent).join('|'),b.getAttribute('aria-expanded')];
    r.over=[...document.querySelectorAll('#bridgeFlow .fl-lab[data-of]')].filter(e=>{const c=document.querySelector('#bridgeFlow [data-comp="'+e.dataset.of+'"] rect');const a=e.getBoundingClientRect(),d=c.getBoundingClientRect();return a.right>d.right||a.bottom>d.bottom||a.left<d.left}).map(e=>e.textContent);
    r.wide=[];for(const [d,s] of [['ovs','remote'],['ovs','route'],['ovn','remote'],['ovn','route']]){set(d,s);for(let i=0;i<steps.length;i++){show(i);if(b.disabled)continue;b.click();bridgePlayer.step(0);bridgePlayer.step(99);
      document.querySelectorAll('#bridgeFlow .fl-lab[data-of]').forEach(e=>{const a=e.getBoundingClientRect(),c=document.querySelector('#bridgeFlow [data-comp="'+e.dataset.of+'"] rect').getBoundingClientRect();if(a.right>c.right-4)r.wide.push(e.textContent)})}}
    set('ovs','remote');show(2);b.click();$('simFlow').style.width='800px';await wait(120);r.resize=$('bridgePanel').hidden;$('simFlow').style.width='';show(3);r.closed=[$('bridgePanel').hidden,b.disabled,b.getAttribute('aria-expanded')];
    show(1);b.click();document.querySelector('[data-case="route"][data-mode="ovn"]').click();r.link=[$('bridgePanel').hidden,$('backend').value,$('scenario').value,simPlayer.t];
    show(1);b.click();$('full').click();r.full=[$('bridgePanel').hidden];r.fullStage=document.querySelector('#bridgeFlow .fl-stage').offsetHeight;document.querySelector('[data-case="route"][data-mode="ovn"]').click();r.fullLink=[$('bridgePanel').hidden,$('full').checked,document.querySelector('#map .badge.cur').dataset.hop];$('full').click();
    show(2);b.click();r.ovn=[$('bridgePanel').textContent.includes('OVN 26.03'),document.querySelectorAll('#bridgeFlow [data-comp]').length];$('bridgeClose').click();r.close=[$('bridgePanel').hidden,document.activeElement===b];
    set('ovs','remote');document.querySelectorAll('#direction button')[1].click();show(1);r.reply=$('bridgeNote').textContent;document.querySelectorAll('#direction button')[0].click();
    set('ovsd','snat');show(1);r.none=[b.disabled,$('bridgeNote').textContent];return r})()`);
  ok(r.vm[0]&&/no flow table/.test(r.vm[1]),'a VM has no flow table: '+r.vm);ok(!r.label[0]&&r.label[1]==='Open br-tun','the button names the bridge: '+r.label);
  ok(!r.open[0]&&!r.open[1]&&r.open[2]===0&&!r.open[3]&&/^0 .*\|2 .*\|20 /.test(r.open[4])&&r.open[5]==='true','the bridge opens at rest and pauses the packet: '+r.open);ok(r.over.length===0&&r.wide.length===0,'table text fits: '+r.over+r.wide);
  ok(!r.resize,'a resize keeps the bridge open');ok(r.closed.join()==='true,true,false','a new step closes the bridge: '+r.closed);
  ok(r.link.join()==='true,ovn,route,0','a deep link closes the bridge and shows its case: '+r.link);ok(!r.full[0]&&r.fullLink.join()==='true,true,0','the same with the full map: '+r.fullLink);
  ok(r.fullStage>100,'the bridge tables show with the full map: '+r.fullStage);ok(/request/.test(r.reply)&&/no fault/.test(r.reply),'the note explains why a reply has no table view: '+r.reply);
  ok(r.ovn[0]&&r.ovn[1]===5,'OVN numbers name their version');ok(r.close.join()==='true,true','Close returns the focus to the button');ok(r.none[0]&&/A → B and A → C/.test(r.none[1]),'other cases explain what is covered: '+r.none);
  ok(p.errors.length===0,'no errors in the bridge: '+p.errors.join(' | '));await p.close();
}
async function binding(ok){
  const p=await open(url,{width:1280,height:900});
  const r=await p.eval(`(()=>{const r={bad:[]},vis=e=>e.offsetParent!==null;r.start=[vis($('bindFlow')),vis($('bindView')),bindPlayer.t,bindPlayer.playing,$('bindSeq').checked];
    for(const k of [0,1]){document.querySelectorAll('#bindPick button')[k].click();r['cap'+k]=$('bindCap').textContent.length;for(let i=0;i<12;i++){bindPlayer.seek(bindPlayer.flow.steps[i].t0+.5);if(!$('bindStep').textContent.includes(NFLOW.bind[k].msgs[i][2]))r.bad.push(k+'/'+i)}
      const L=[...document.querySelectorAll('#bindFlow .fl-lab[data-of]')];L.forEach(e=>{const a=e.getBoundingClientRect(),c=document.querySelector('#bindFlow [data-comp="'+e.dataset.of+'"] rect').getBoundingClientRect();if(a.right>c.right||a.bottom>c.bottom)r.bad.push(e.textContent)})}
    $('bindSeq').click();r.seq=[vis($('bindFlow')),vis($('bindView')),document.querySelectorAll('#bindView .sm').length];$('bindSeq').click();r.back=vis($('bindFlow'));return r})()`);
  ok(r.start.join()==='true,false,0,false,false','the animation is the default, at rest: '+r.start);ok(r.bad.length===0&&r.cap0>50&&r.cap1>50,'the text follows the message: '+r.bad);
  ok(!r.seq[0]&&r.seq[1]&&r.seq[2]>8&&r.back,'the sequence diagram stays available: '+r.seq);ok(p.errors.length===0,'no errors in the port figure: '+p.errors.join(' | '));await p.close();
}
export default async function testNeutronFlow(ok){
  /* independent browsers, so they run together, at most four at a time */
  for(const group of [[player,reduced,phone,compare],[explorer,explorerPhone,bridge,binding]])await Promise.all(group.map(f=>f(ok).catch(e=>ok(false,f.name+' threw: '+e.message))));
}
if(process.argv[1]&&process.argv[1].endsWith('test-neutron-flow.mjs')){
  let f=0,n=0;await testNeutronFlow((c,m)=>{if(c)n++;else{f++;console.log('FAIL',m)}});
  console.log(`${n} passed, ${f} failed`);process.exit(f?1:0);
}
