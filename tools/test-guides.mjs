// Generic browser checks for the guide pages that use src/guide.js (every guide except /neutron/).
// A page can add its own checks in tools/test-<dir>.mjs: export default async function(page, ok){...}
import {open} from './cdp.mjs';import {resolve} from 'node:path';import {readFileSync,existsSync} from 'node:fs';
const sleep=t=>new Promise(r=>setTimeout(r,t));
export async function testGuides(ok,dirs=['keystone','nova','cinder','glance','placement','octavia']){
  for(const dir of dirs){
    const file=dir+'/index.html';if(!existsSync(file)){ok(false,dir+': page missing');continue}
    const T=s=>dir+': '+s,html=readFileSync(file,'utf8');
    ok(!/<script[^>]+src=/i.test(html)&&!/<link[^>]+href="https?:/i.test(html)&&!/<img[^>]+src="https?:/i.test(html),T('no external runtime dependencies'));
    ok(html.includes('href="../"'),T('links back to the home page'));
    const p=await open('file://'+resolve(file),{width:1280,height:900});
    ok(p.errors.length===0,T('no errors on load: '+p.errors.join(' | ')));
    const s=await p.eval(`(()=>{const r={};
      r.broken=[...document.querySelectorAll('a[href^="#"]')].map(a=>a.getAttribute('href')).filter(h=>h.length>1&&!document.getElementById(h.slice(1)));
      const c={};document.querySelectorAll('[id]').forEach(e=>c[e.id]=(c[e.id]||0)+1);r.dup=Object.entries(c).filter(x=>x[1]>1).map(x=>x[0]);
      r.sections=document.querySelectorAll('article > section').length;r.nav=document.querySelectorAll('#nav a[href^="#"]').length;
      r.numbered=[...document.querySelectorAll('article > section > h2')].every(h=>h.dataset.no);
      r.first=!!document.querySelector('figure.first svg, figure.first .flow, figure.first .fields');
      r.svgs=document.querySelectorAll('svg.topo, svg.seq').length;
      r.empty=[...document.querySelectorAll('[aria-live]')].filter(e=>e.id&&!e.id.match(/^(score|matches|found|incident|diagnosis)$/)&&!e.closest('#sim')&&!e.innerHTML.trim()).map(e=>e.id);
      return r})()`);
    ok(s.broken.length===0,T('internal anchors resolve: '+[...new Set(s.broken)].join(' ')));
    ok(s.dup.length===0,T('unique element ids: '+s.dup.join(' ')));
    ok(s.sections>=12,T('at least 12 chapters: '+s.sections));ok(s.nav>=s.sections,T('side index lists every chapter'));ok(s.numbered,T('every chapter head has a number'));
    ok(s.first,T('the opening ink-band figure renders'));ok(s.svgs>=4,T('diagrams render: '+s.svgs));ok(s.empty.length===0,T('interactive figures start with content: '+s.empty.join(' ')));
    /* request explorer: every variant, scenario and fault through the real UI */
    const xr=await p.eval(`(()=>{if(!document.getElementById('sim'))return null;const out=[];
      $('full').click();/* the badges are on the full deployment map */
      for(const v of [...$('variant').options].map(o=>o.value))for(const sc of [...$('scenario').options].map(o=>o.value)){
        $('variant').value=v;$('scenario').value=sc;$('scenario').onchange();
        for(const f of [...$('fault').options].map(o=>o.value)){$('fault').value=f;$('fault').onchange();xShow(G.steps.length-1,false);
          const S=G.steps,last=S[S.length-1];
          out.push({tag:v+'/'+sc+'/'+f,f,n:S.length,badges:document.querySelectorAll('#map [data-hop]').length,end:!!(last.drop||last.gap),
            mid:S.slice(0,-1).some(h=>h.drop||h.gap),titled:S.every(h=>h.title&&h.place&&h.desc),insight:$('insight').textContent,fields:$('fields').children.length})}}
      return out})()`);
    ok(xr&&xr.length>=12,T('request explorer has at least 12 combinations: '+(xr&&xr.length)));
    for(const r of xr||[]){const t=T(r.tag);
      ok(r.badges===r.n,'one badge per step '+t);ok(r.titled,'every step has a place, title and description '+t);ok(!r.mid,'only the last step can fail '+t);ok(r.fields>0,'state fields shown '+t);
      if(r.f==='none')ok(!r.end&&r.n>=4,'healthy path completes '+t);else ok(r.end&&/Last confirmed/.test(r.insight),'fault stops the path and names the last confirmed step '+t)}
    ok((xr||[]).some(r=>r.f!=='none'),T('the explorer offers faults'));
    /* staged incidents reach a conclusion */
    const incN=await p.eval(`document.querySelectorAll('#incPick button').length`);ok(incN>=3,T('three or more staged incidents'));
    for(let i=0;i<incN;i++){await p.eval(`document.querySelectorAll('#incPick button')[${i}].click()`);
      for(let k=0;k<15;k++){const done=await p.eval(`(()=>{const c=document.querySelector('#incident .hint');if(c)return true;
          const stage=[...document.querySelectorAll('#incident .stage')].pop();const bs=[...stage.querySelectorAll('[data-inc]')];
          const tryNext=bs.find(b=>!b.className);if(tryNext)tryNext.click();return false})()`);if(done)break;await sleep(60)}
      ok(await p.eval(`$('incident').textContent.includes('Conclusion')`),T('staged incident '+(i+1)+' reaches its conclusion'))}
    /* quiz, glossary, symptoms, sources */
    const q=await p.eval(`(()=>{const r={};r.qn=document.querySelectorAll('#questions .exercise').length;
      const b=document.querySelector('[data-q="0"]');const n=[...b.parentNode.children];n.forEach(x=>{if(!r.ok){x.click();if(x.className==='correct')r.ok=true}});
      r.link=!!document.querySelector('#questions .feedback a[href^="#"]');
      $('termSearch').value='token';$('termSearch').oninput();r.terms=document.querySelectorAll('#definitions details').length;r.gl=$('matches').textContent;$('termSearch').value='';$('termSearch').oninput();
      r.sym=$('symptom').options.length;r.diag=document.querySelectorAll('#diagnosis .diagnostic').length;
      $('bookSearch').value='';$('bookSearch').oninput();r.refs=document.querySelectorAll('.sources li').length;return r})()`);
    ok(q.qn>=12,T('at least 12 quiz questions: '+q.qn));ok(q.ok&&q.link,T('quiz feedback links back to a chapter'));
    ok(q.terms>=30,T('at least 30 glossary terms: '+q.terms));ok(q.sym>=5&&q.diag===4,T('symptom finder'));ok(q.refs>=20,T('at least 20 sources: '+q.refs));
    try{const extra=resolve('tools/test-'+dir+'.mjs');if(existsSync(extra))await (await import(extra)).default(p,ok)}catch(e){ok(false,T('page checks threw: '+e.message))}
    ok(p.errors.length===0,T('no runtime errors after interaction: '+p.errors.join(' | ')));await p.close();
    const m=await open('file://'+resolve(file),{width:390,height:844,mobile:true});
    ok(await m.eval('document.documentElement.scrollWidth-innerWidth<=1'),T('no page-level horizontal overflow on a phone'));
    ok(m.errors.length===0,T('no errors on a phone: '+m.errors.join(' | ')));await m.close();
  }
}
// Run alone: node tools/test-guides.mjs [dir ...]
if(process.argv[1]&&process.argv[1].endsWith('test-guides.mjs')){
  let f=0,n=0;const ok=(c,msg)=>{if(c)n++;else{f++;console.log('FAIL',msg)}};
  await testGuides(ok,process.argv.slice(2).length?process.argv.slice(2):undefined);console.log(`${n} passed, ${f} failed`);process.exit(f?1:0);
}
