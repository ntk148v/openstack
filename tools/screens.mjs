// Capture review screenshots of the main figures. Usage: node tools/screens.mjs [outdir] [width]
import {open} from './cdp.mjs';import {resolve} from 'node:path';import {mkdirSync} from 'node:fs';
const out=process.argv[2]||'screens',w=+(process.argv[3]||1280);mkdirSync(out,{recursive:true});
const p=await open('file://'+resolve('neutron/index.html'),{width:w,height:900,mobile:w<600});
const sleep=t=>new Promise(r=>setTimeout(r,t));
const click=async(sel,i)=>{await p.eval(`document.querySelectorAll(${JSON.stringify(sel)})[${i}].click()`);await sleep(250)};
const tag=w<600?'-mobile':'';
await click('#lgCases button',2);await p.shot(`${out}/after-logical-topology${tag}.png`,'#logicalFigure');
await click('#archPick button',0);await click('#phCases button',1);await p.shot(`${out}/after-physical-ovs-route${tag}.png`,'#architecture figure.diagram:nth-of-type(2)');
await click('#archPick button',1);await click('#phCases button',2);await p.shot(`${out}/after-physical-dvr-snat${tag}.png`,'#architecture figure.diagram:nth-of-type(2)');
await click('#archPick button',3);await click('#phCases button',3);await p.shot(`${out}/after-physical-ovn-dfip${tag}.png`,'#architecture figure.diagram:nth-of-type(2)');
await click('#ctlPick button',1);await p.shot(`${out}/after-control-ovn${tag}.png`,'#architecture figure.diagram:nth-of-type(3)');
await p.eval(`document.getElementById('backend').value='ovs';document.getElementById('scenario').value='near';document.getElementById('backend').onchange();show(8)`);await sleep(300);
await p.shot(`${out}/after-explorer-ovs-samehost${tag}.png`,'#sim');
await p.eval(`document.getElementById('backend').value='ovs';document.getElementById('scenario').value='snat';document.querySelectorAll('#direction button')[1].click();show(5)`);await sleep(300);
await p.shot(`${out}/after-explorer-snat-reply${tag}.png`,'#sim');
await p.eval(`document.getElementById('fault').value='ct';document.getElementById('fault').onchange();show(99)`);await sleep(300);
await p.shot(`${out}/after-explorer-snat-fault${tag}.png`,'#sim');
await p.eval(`$('full').click()`);await sleep(300);
await p.shot(`${out}/after-explorer-full${tag}.png`,'#sim');await p.eval(`$('full').click()`);
await p.shot(`${out}/after-firstpacket${tag}.png`,'#firstpacket figure.diagram');
await p.eval(`cmpPlayer.seek(11.5)`);await p.shot(`${out}/after-compare${tag}.png`,'#cmpBox');
await p.eval(`document.querySelectorAll('#direction button')[0].click();document.getElementById('backend').value='ovs';document.getElementById('scenario').value='remote';document.getElementById('scenario').onchange();show(1);document.getElementById('bridgeOpen').click();bridgePlayer.step(5);bindPlayer.seek(3)`);await p.shot(`${out}/after-bridge${tag}.png`,'#bridgePanel');
await p.shot(`${out}/after-binding${tag}.png`,'#binding figure.diagram');
await p.shot(`${out}/after-firewall${tag}.png`,'#fwFigure');
await p.shot(`${out}/after-incident${tag}.png`,'#incident');
if(p.errors.length)console.log('ERRORS',p.errors);await p.close();
const h=await open('file://'+resolve('index.html'),{width:w,height:900,mobile:w<600});
for(const [name,disk,result] of [['image',0,0],['volume',1,0],['nohost',0,1]]){await h.eval(`document.querySelectorAll('#createDisk button')[${disk}].click();document.querySelectorAll('#createResult button')[${result}].click();createPlayer.seek(createPlayer.dur)`);await h.shot(`${out}/after-create-${name}${tag}.png`,'#create')}
if(h.errors.length)console.log('ERRORS',h.errors);await h.close();
/* one request, one fault and the full map of each guide with a request explorer */
await Promise.all([['keystone','oidc/token','sql/svc/nosvc'],['nova','local/create','ceph/live/precheck'],['placement','nested/claim','flat/live/novalid'],['glance','file/direct','ceph/boot/store'],['cinder','lvm/attach','ceph/retype/copy'],['octavia','as/create','ovn/member/agent']].map(async([dir,one,two])=>{
  const g=await open('file://'+resolve(dir+'/index.html'),{width:w,height:900,mobile:w<600});
  const set=s=>g.eval(`(()=>{const [v,s,f]='${s}'.split('/');$('variant').value=v;$('variant').onchange();$('scenario').value=s;$('scenario').onchange();if(f){$('fault').value=f;$('fault').onchange()}})()`);
  await set(one);await g.eval(`simPlayer.seek(simPlayer.flow.steps[6].t0+.45)`);await g.shot(`${out}/after-${dir}-request${tag}.png`,'#sim');
  await set(two);await g.eval('xShow(99)');await g.shot(`${out}/after-${dir}-fault${tag}.png`,'#sim');
  await g.eval(`$('full').click()`);await sleep(300);await g.shot(`${out}/after-${dir}-full${tag}.png`,'#sim');
  if(g.errors.length)console.log('ERRORS',dir,g.errors);await g.close()}));console.log('done');
