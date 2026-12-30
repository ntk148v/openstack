// Browser tests for the "create a VM" figure of the home page. Usage: node tools/test-home-flow.mjs
import {open} from './cdp.mjs';import {resolve} from 'node:path';import {readFileSync,existsSync} from 'node:fs';
const url='file://'+resolve('index.html'),sleep=t=>new Promise(r=>setTimeout(r,t));
const SHOW=`document.querySelector('#createFlow').scrollIntoView({block:'start',behavior:'instant'})`,S=`({t:createPlayer.t,on:createPlayer.playing})`;
const CASES=[[0,0],[1,0],[0,1]],pick=(b,f)=>`document.querySelectorAll('#createDisk button')[${b}].click();document.querySelectorAll('#createResult button')[${f}].click()`;
/* starts once, when it becomes visible */
async function start(ok){
  for(const [width,height] of [[1280,900],[1920,1080],[390,844],[844,390]]){const tag=width+' px',p=await open(url,{width,height,mobile:width<900});
    await sleep(300);let s=await p.eval(S);ok(s.t===0&&!s.on,'at rest before it is visible '+tag+': '+JSON.stringify(s));
    await p.eval(SHOW);await sleep(500);s=await p.eval(S);ok(s.on&&s.t>0,'starts when it becomes visible '+tag+': '+JSON.stringify(s));
    ok(await p.eval(`document.querySelector('#createText').closest('[aria-live]').getAttribute('aria-live')==='off'`),'no announcements while it plays by itself '+tag);
    await p.eval('scrollTo({top:document.body.scrollHeight,behavior:"instant"})');await sleep(300);s=await p.eval(S);ok(!s.on&&s.t>0,'pauses when it leaves the screen '+tag);
    await p.eval(SHOW);await sleep(400);const u=await p.eval(S);ok(!u.on&&u.t===s.t,'does not start again by itself '+tag);
    await p.eval(`document.querySelector('#createFlow .fl-next').click()`);ok(await p.eval(`document.querySelector('#createText').closest('[aria-live]').getAttribute('aria-live')==='polite'`),'announces the steps that the reader selects '+tag);
    ok(p.errors.length===0,'no errors '+tag+': '+p.errors.join(' | '));await p.close()}
}
/* a reader who acts first keeps control */
async function control(ok){
  for(const [name,js] of [['a storage choice',`document.querySelectorAll('#createDisk button')[1].click()`],['Next',`document.querySelector('#createFlow .fl-next').click()`],['a slider key',`document.querySelector('#createFlow .fl-seek').dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true}))`]]){
    const p=await open(url,{width:1280,height:900});await p.eval(js);const a=await p.eval(S);await p.eval(SHOW);await sleep(400);const b=await p.eval(S);ok(!b.on&&a.t===b.t,'does not start after '+name+': '+JSON.stringify([a,b]));await p.close()}
  const p=await open(url,{width:1280,height:900,reduced:true});await p.eval(SHOW);await sleep(400);const s=await p.eval(S);ok(s.t===0&&!s.on,'does not start with reduced motion');await p.close();
}
/* what the reader sees in each case */
async function content(ok){
  const p=await open(url,{width:1280,height:900});await p.eval(pick(0,0));
  for(const [b,f] of CASES){await p.eval(pick(b,f));const tag=['image','volume'][b]+'/'+['none','novalid'][f];
    const r=await p.eval(`(()=>{const r={bad:[],n:0},P=createPlayer,R=e=>e.getBoundingClientRect(),hit=(a,b)=>a.left<b.right-1&&b.left<a.right-1&&a.top<b.bottom-1&&b.top<a.bottom-1,q=s=>[...document.querySelectorAll('#createFlow '+s)];r.start=[P.t,P.playing];
      for(const s of P.flow.steps){P.step(s.i);r.n++;const T=q('.fl-lab').map(e=>[e.textContent,R(e),e.dataset.of]);
        T.forEach(([t,a,of],i)=>{T.slice(i+1).forEach(([u,b])=>{if(hit(a,b))r.bad.push(t+' × '+u)});const c=of&&document.querySelector('#createFlow [data-comp="'+of+'"] rect');if(c){const d=R(c);if(a.left<d.left||a.right>d.right||a.top<d.top||a.bottom>d.bottom)r.bad.push(t+' leaves '+of)}});
        q('[data-obj]').forEach(o=>{const w=R(o.querySelector('rect'));o.querySelectorAll('text').forEach(e=>{const a=R(e);if(e.textContent!=='?'&&(a.left<w.left||a.right>w.right))r.bad.push('text too wide: '+e.textContent)})});
        const d=CREATE(${JSON.stringify(['image','volume'][b])},${JSON.stringify(['none','novalid'][f])});if(!$('createStep').textContent.includes(d.msgs[s.i][2])||!$('createText').textContent.trim())r.bad.push('text of step '+s.i)}
      r.end=P.flow.steps.at(-1).title;r.err=q('[data-obj].bad').length;r.off=q('.fl-comp.off').length;
      r.guides=q('[data-phase]:not(:disabled)').map(b=>{b.click();P.pause();return $('createGuide').getAttribute('href')});r.closed=q('[data-phase]:disabled').length;return r})()`);
    ok(r.start.join()==='0,false','a choice starts at rest '+tag);ok(r.bad.length===0,'labels and texts '+tag+': '+[...new Set(r.bad)].slice(0,5).join(' | '));
    ok(f?r.err===1&&r.closed===4&&r.off===0:r.err===0&&r.closed===0&&r.off===10,'the end shows the result '+tag+': '+[r.err,r.closed,r.off]);
    ok(new Set(r.guides).size===(f?3:7),'each phase shows its guide '+tag);for(const g of r.guides){const [d,id]=g.split('/#'),file=d+'/index.html';ok(existsSync(file)&&readFileSync(file,'utf8').includes('id="'+id+'"'),'guide link exists '+g)}}
  /* a storage choice keeps the failure */
  await p.eval(pick(0,1)+`;document.querySelectorAll('#createDisk button')[1].click()`);ok(await p.eval(`!!createPlayer.flow.stop&&createPlayer.t===0&&document.querySelectorAll('#createResult button')[1].getAttribute('aria-pressed')==='true'`),'the storage choice keeps the failure');
  await p.eval(pick(0,0)+';createPlayer.step(3)');await p.eval(`createPlayer.play()`);await sleep(150);await p.eval(pick(1,0));await sleep(150);ok(await p.eval('createPlayer.t===0&&!createPlayer.playing'),'a choice during play resets the flow');
  ok(await p.eval(`!!document.querySelector('.index a[href="#create"]')&&!!document.querySelector('.top nav a[href="#create"]')&&!!document.querySelector('.hero a[href="#create"]')`),'the page links to the figure');
  ok(p.errors.length===0,'no errors in the figure: '+p.errors.join(' | '));await p.close();
}
async function phone(ok){
  const p=await open(url,{width:390,height:844,mobile:true});
  for(const [b,f] of CASES){await p.eval(pick(b,f));const r=await p.eval(`(()=>{const out=[],P=createPlayer,g=document.querySelector('#createFlow .fl-stage').getBoundingClientRect();for(let t=0;t<=P.dur;t+=.1){P.seek(t);const o=document.querySelector('#createFlow [data-obj] rect');if(!o)continue;const a=o.getBoundingClientRect(),x=(a.left+a.right)/2;if(x<g.left||x>g.right)out.push(t.toFixed(1))}return {out,over:document.documentElement.scrollWidth-innerWidth}})()`);
    ok(r.out.length===0&&r.over<=1,'the message stays in view on a phone, no overflow '+[b,f]+': '+JSON.stringify(r))}
  ok(p.errors.length===0,'no errors on a phone');await p.close();
}
export async function testHomeFlow(ok){await Promise.all([start,control,content,phone].map(f=>f(ok).catch(e=>ok(false,f.name+' threw: '+e.message))))}
if(process.argv[1]&&resolve(process.argv[1])===resolve('tools/test-home-flow.mjs')){let y=0,n=0;await testHomeFlow((c,m)=>{if(c)y++;else{n++;console.log('FAIL',m)}});console.log(`${y} passed, ${n} failed`);process.exit(n?1:0)}
