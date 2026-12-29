// Minimal Chrome DevTools Protocol driver. No npm dependencies.
// Usage (module): import {open} from './cdp.mjs'; const p=await open(url,{width,height}); await p.eval('1+1'); await p.shot('out.png'); await p.close();
import {spawn} from 'node:child_process';
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';import {join} from 'node:path';
/* each browser gets its own profile directory, deleted when the browser stops */
const drop=dir=>{try{rmSync(dir,{recursive:true,force:true,maxRetries:5,retryDelay:50})}catch{}};
const running=new Map();process.on('exit',()=>{running.forEach((dir,p)=>p.kill('SIGKILL'));running.forEach(drop)});
const CHROME=process.env.CHROME||'google-chrome';
export async function open(url,{width=1280,height=900,mobile=false,reduced=false}={}){
  const dir=mkdtempSync(join(tmpdir(),'cdp-'));
  const proc=spawn(CHROME,['--headless=new','--no-sandbox','--disable-gpu','--hide-scrollbars',`--remote-debugging-port=0`,`--user-data-dir=${dir}`,'about:blank'],{stdio:'ignore',env:{...process.env,TMPDIR:dir}});running.set(proc,dir);
  /* Chrome picks a free port, so several test parts can run together. A busy computer can need many seconds to start it. */
  let ws;for(let i=0;i<250;i++){try{const port=readFileSync(join(dir,'DevToolsActivePort'),'utf8').split('\n')[0];const r=await fetch(`http://127.0.0.1:${port}/json/list`);const l=await r.json();const t=l.find(x=>x.type==='page');if(t){ws=t.webSocketDebuggerUrl;break}}catch{}await new Promise(r=>setTimeout(r,150))}
  if(!ws)throw new Error('chrome did not start');
  const sock=new WebSocket(ws);await new Promise(r=>sock.onopen=r);
  let id=0;const pend=new Map();const errors=[];
  sock.onmessage=e=>{const m=JSON.parse(e.data);if(m.id&&pend.has(m.id)){pend.get(m.id)(m);pend.delete(m.id)}
    if(m.method==='Runtime.exceptionThrown')errors.push(m.params.exceptionDetails.exception?.description||m.params.exceptionDetails.text);
    if(m.method==='Runtime.consoleAPICalled'&&m.params.type==='error')errors.push(m.params.args.map(a=>a.value).join(' '))};
  const send=(method,params={})=>new Promise(r=>{const i=++id;pend.set(i,r);sock.send(JSON.stringify({id:i,method,params}))});
  await send('Runtime.enable');await send('Page.enable');
  await send('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:mobile?2:1,mobile});
  if(reduced)await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
  await send('Page.navigate',{url});
  /* wait for the page itself: a fixed delay is too short on a busy computer */
  for(let i=0;;i++){const r=await send('Runtime.evaluate',{expression:"location.href!=='about:blank'&&document.readyState==='complete'",returnByValue:true});if(r.result?.result?.value)break;if(i>300)throw new Error('page did not load: '+url);await new Promise(r=>setTimeout(r,100))}
  await new Promise(r=>setTimeout(r,300));
  const api={errors,
    async eval(expr){const r=await send('Runtime.evaluate',{expression:expr,awaitPromise:true,returnByValue:true});if(r.result.exceptionDetails)throw new Error(r.result.exceptionDetails.exception?.description||'eval error');return r.result.result.value},
    async key(key){for(const type of ['keyDown','keyUp'])await send('Input.dispatchKeyEvent',{type,key,code:key,windowsVirtualKeyCode:{ArrowLeft:37,ArrowRight:39,Home:36,End:35}[key]})},
    async shot(file,sel){let clip;if(sel){const b=await api.eval(`(()=>{const e=document.querySelector(${JSON.stringify(sel)});e.scrollIntoView({block:'start'});const r=e.getBoundingClientRect();return {x:r.x+scrollX,y:r.y+scrollY,width:r.width,height:r.height}})()`);await new Promise(r=>setTimeout(r,300));clip={...b,scale:1}}
      const r=await send('Page.captureScreenshot',{format:'png',captureBeyondViewport:true,...(clip?{clip}:{})});writeFileSync(file,Buffer.from(r.result.data,'base64'))},
    /* a clean exit also ends the child processes, which would write to the profile again */
    async close(){const gone=new Promise(r=>proc.once('exit',r)),late=setTimeout(()=>proc.kill('SIGKILL'),5000);send('Browser.close');await gone;clearTimeout(late);sock.close();running.delete(proc);drop(dir)}};
  return api;
}
