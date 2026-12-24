/* Shared page behaviour for the long-document guides (/keystone/, /nova/, /cinder/).
   Authoritative copy: this file. tools/build.mjs inlines it into <script id="guide-js">.
   It needs src/diagram-lib.js (topoSVG, seqSVG, prepModel, bfs, xesc) before it.
   A page defines its data, then calls initGuide({explorer, incidents, symptoms, quiz}).
   Every part is optional: a part runs only if the page has its markup. */
const $=id=>document.getElementById(id),all=s=>[...document.querySelectorAll(s)];
const RM=matchMedia('(prefers-reduced-motion: reduce)');

/* ---------- side index ---------- */
function menu(on){$('nav').classList.toggle('open',on);$('menu').setAttribute('aria-expanded',on)}
let activeSection='';
function highlight(){
  const secs=all('article > section');const el=secs.filter(s=>s.getBoundingClientRect().top<=120).pop()||secs[0];
  if(!el||activeSection===el.id)return;activeSection=el.id;
  all('nav a').forEach(a=>{const hit=a.hash==='#'+activeSection;a.classList.toggle('active',hit);
    if(hit&&innerWidth>960){const t=a.offsetTop-$('nav').offsetTop;if(t<$('nav').scrollTop||t>$('nav').scrollTop+$('nav').clientHeight-38)$('nav').scrollTop=t-80}});
}

/* ---------- small builders ---------- */
function choose(id,start,fn){const btns=all('#'+id+' button');btns.forEach((b,i)=>b.onclick=()=>{btns.forEach(x=>x.setAttribute('aria-pressed',b===x));fn(i)});btns[start].onclick()}
function flow(parts){return '<div class="flow tight">'+parts.map(([name,sub,cl=''])=>'<div class="box '+cl+'">'+name+'<span>'+sub+'</span></div>').join('<div class="arr">→</div>')+'</div>'}
function fields(rows){return '<div class="fields">'+rows.map(([k,v,ch])=>'<div><span>'+k+'</span><b'+(ch?' class="changed"':'')+'>'+v+'</b></div>').join('')+'</div>'}
function layer(parts){return '<div class="layer">'+parts.map(([n,d,c=''])=>'<div class="box '+c+'">'+n+'<span>'+d+'</span></div>').join('')+'</div>'}
function hint(t){return '<p class="interpret">'+t+'</p>'}

/* ---------- request explorer ----------
   X = { labels: [[key,label]...]            state rows in the inspector, in this order
         model(variant) -> topo model        one layout per deployment variant
         faults(variant,scenario) -> [[id,label]...]   'none' is added first
         walk(variant,scenario,fault) -> {hops:[{n,net,place,title,desc,s:{key:value},obs,fail,check,drop,gap}], meaning, kind}
       }
   Markup ids: sim variant scenario fault mode map play back next progress count speed where what how fields observe hoplist insight */
const G={steps:[],at:0,cur:null,timer:null,X:null};
function xBuild(clear=true){
  const X=G.X;xStop();G.at=0;
  const v=$('variant').value,sc=$('scenario').value;
  const opts=[['none','Healthy path'],...X.faults(v,sc)];
  let f=clear?'none':$('fault').value;
  $('fault').innerHTML=opts.map(([k,t])=>'<option value="'+k+'">'+xesc(t)+'</option>').join('');
  if(!opts.some(o=>o[0]===f))f='none';$('fault').value=f;
  const r=X.walk(v,sc,f);G.cur=r;G.steps=r.hops;r.model=prepModel(X.model(v));r.halted=f!=='none';
  const S=G.steps,last=S[S.length-1];
  $('mode').textContent=(r.kind?r.kind+', ':'')+S.length+' steps'+(r.halted?', fault: '+opts.find(o=>o[0]===f)[1].toLowerCase():'');
  $('insight').innerHTML=r.halted?'<p><b>Fault selected.</b> Last confirmed observation: step '+(S.length-1)+' · '+xesc(S[S.length-2].title)+'. '+(last.gap?'The failure is somewhere between that step and the next expected one. The evidence cannot place it more precisely.':'First failure: '+xesc(last.title)+'.')+'</p>':'<p>'+r.meaning+'</p>';
  $('progress').max=S.length-1;
  $('hoplist').innerHTML=S.map((s,i)=>'<li'+(s.drop||s.gap?' class="bad"':r.halted&&i===S.length-2?' class="lastok"':'')+'><button data-step="'+i+'">'+xesc(s.place)+'</button> '+xesc(s.title)+(r.halted&&i===S.length-2?' <b class="pill">last confirmed</b>':'')+'</li>').join('');
  xShow(0,false);
}
function xShow(i,motion=true){
  const S=G.steps;if(!S.length)return;G.at=Math.max(0,Math.min(i,S.length-1));const at=G.at,s=S[at],m=G.cur.model,X=G.X;
  $('count').textContent=(at+1)+' / '+S.length;$('progress').value=at;$('back').disabled=!at;$('next').disabled=at===S.length-1;
  $('map').dataset.focus='all';
  $('map').innerHTML=topoSVG(m,{id:'xp',route:S,at,reduced:!motion||RM.matches,title:m.title,desc:'Step '+(at+1)+' of '+S.length+': '+s.title});
  const nl=m.nodes[s.n].label||s.n;$('where').textContent=String(at+1).padStart(2,'0')+' · '+s.place+(nl.startsWith(s.place)?'':' · '+nl);
  $('what').textContent=s.title;$('how').innerHTML=s.desc;
  const st={},old={};S.slice(0,at+1).forEach((h,j)=>{if(j<at)Object.assign(old,h.s||{});Object.assign(st,h.s||{})});
  $('fields').innerHTML=X.labels.filter(([k])=>st[k]!=null).map(([k,l])=>'<div><span>'+l+'</span><b class="'+(at&&old[k]!==st[k]?'changed':'')+'">'+xesc(st[k])+'</b></div>').join('');
  $('observe').innerHTML=(s.drop||s.gap?'<p class="badline"><b>'+(s.gap?'Unlocated failure':'Failure')+'.</b> Last confirmed: step '+at+' · '+xesc(S[at-1].title)+'</p>':'')
    +(s.obs?'<p><b>Observe</b>'+s.obs+'</p>':'')+(s.fail?'<p><b>If this step fails</b>'+s.fail+'</p>':'')+(s.check?'<p><b>Discriminating check</b><code>'+xesc(s.check)+'</code></p>':'');
  all('#hoplist li').forEach((el,j)=>el.classList.toggle('on',j===at));
  if(at===S.length-1)xStop();
}
function xStop(){clearInterval(G.timer);G.timer=null;if($('play'))$('play').textContent='▶︎ Play'}
function xPlay(){if(G.timer){xStop();return}if(G.at===G.steps.length-1)xShow(0,false);$('play').textContent='Ⅱ Pause';G.timer=setInterval(()=>xShow(G.at+1),+$('speed').value)}
function initExplorer(X){
  G.X=X;
  $('play').onclick=xPlay;$('back').onclick=()=>{xStop();xShow(G.at-1)};$('next').onclick=()=>{xStop();xShow(G.at+1)};
  $('speed').onchange=()=>{if(G.timer){xStop();xPlay()}};$('progress').oninput=e=>{xStop();xShow(+e.target.value)};
  $('sim').addEventListener('click',e=>{const b=e.target.closest('[data-hop],[data-step]');if(!b)return;xStop();xShow(+(b.dataset.hop??b.dataset.step))});
  $('sim').addEventListener('keydown',e=>{const b=e.target.closest('[data-hop]');if(b&&[' ','Enter'].includes(e.key)){e.preventDefault();xStop();xShow(+b.dataset.hop)}});
  $('variant').onchange=$('scenario').onchange=()=>xBuild();$('fault').onchange=()=>xBuild(false);
  /* deep links: <a data-explore="variant/scenario[/fault]" href="#sim"> */
  document.addEventListener('click',e=>{const a=e.target.closest('[data-explore]');if(!a)return;const [v,sc,f]=a.dataset.explore.split('/');
    $('variant').value=v;$('scenario').value=sc;xBuild();if(f){$('fault').value=f;xBuild(false)}});
  xBuild();
}

/* ---------- staged incidents ----------
   INC = [{t, ctx, st:[{ev, q, o:[[text, correct(0|1), why]...]}...], end}] ; markup: #incPick buttons, #incident */
function initIncidents(INC){
  let incI=0,incS=0;
  function render(){const c=INC[incI];let s='<h4>'+c.t+'</h4><p>'+c.ctx+'</p>';
    c.st.forEach((st,k)=>{if(k>incS)return;s+='<div class="stage"><div class="meta">Evidence '+(k+1)+'</div><p>'+st.ev+'</p><p><b>'+st.q+'</b></p><div class="answers">'+st.o.map((o,j)=>'<button data-inc="'+k+'" data-opt="'+j+'">'+String.fromCharCode(65+j)+' · '+o[0]+'</button>').join('')+'</div><div class="explain" id="inc'+k+'"></div></div>'});
    if(incS>=c.st.length)s+='<div class="hint"><p><b>Conclusion.</b> '+c.end+'</p></div>';
    $('incident').innerHTML=s;
    all('[data-inc]').forEach(b=>b.onclick=()=>{const k=+b.dataset.inc,o=c.st[k].o[+b.dataset.opt];[...b.parentNode.children].forEach(x=>x.className='');b.className=o[1]?'correct':'wrong';
      $('inc'+k).innerHTML=(o[1]?'<b class="changed">Good choice.</b> ':'<b class="bad">Weak choice.</b> ')+o[2];
      if(o[1]&&k===incS){incS++;setTimeout(()=>{const keep=$('inc'+k).innerHTML;render();$('inc'+k).innerHTML=keep;all('[data-inc="'+k+'"]')[+b.dataset.opt].className='correct'},0)}});
  }
  choose('incPick',0,i=>{incI=i;incS=0;render()});
}

/* ---------- symptom finder ----------
   issues = [[symptom, hypothesis, comparison, collect, changes]] ; markup: select#symptom, #diagnosis */
function initSymptoms(issues){
  $('symptom').innerHTML=issues.map((q,i)=>'<option value="'+i+'">'+q[0]+'</option>').join('');
  $('symptom').onchange=()=>{$('diagnosis').innerHTML=issues[+$('symptom').value].slice(1).map((s,i)=>'<div class="diagnostic"><b>'+['Initial hypothesis','Controlled comparison','Collect next','Evidence that changes the search'][i]+'</b>'+s+'</div>').join('')};
  $('symptom').onchange();
}

/* ---------- knowledge check ----------
   qs = [[question, [answers], correctIndex, why, sectionId]] ; markup: #score, #reset, #questions */
function initQuiz(qs){
  function quiz(){
    const scores=new Set();const score=()=>{$('score').textContent=scores.size+' / '+qs.length+' correct'};score();
    $('questions').innerHTML=qs.map(([q,ans],j)=>'<div class="exercise"><h4>'+(j+1)+'. '+q+'</h4><div class="answers">'+ans.map((v,i)=>'<button data-q="'+j+'" data-answer="'+i+'">'+String.fromCharCode(65+i)+' · '+v+'</button>').join('')+'</div><div class="feedback" aria-live="polite"></div></div>').join('');
    all('[data-q]').forEach(el=>el.onclick=()=>{
      const j=+el.dataset.q,ok=qs[j][2]===+el.dataset.answer;[...el.parentNode.children].forEach(b=>b.className='');el.className=ok?'correct':'wrong';if(ok)scores.add(j);else scores.delete(j);
      el.parentNode.nextElementSibling.innerHTML=(ok?'<b class="changed">Correct.</b> ':'<b class="bad">Try again.</b> ')+qs[j][3]+' <a href="#'+qs[j][4]+'">Review this topic</a>';score();
    });
  }
  $('reset').onclick=quiz;quiz();
}

/* ---------- sources and glossary ---------- */
function initReference(){
  if($('bookSearch')){
    $('bookSearch').oninput=()=>{const q=$('bookSearch').value.toLowerCase().trim();let total=0;
      all('.refshelf').forEach(el=>{let n=0;el.querySelectorAll('li').forEach(li=>{const hit=li.textContent.toLowerCase().includes(q);li.hidden=!hit;if(hit)n++});el.hidden=!n;el.open=!!q&&!!n;total+=n});
      $('found').textContent=total+' reference'+(total===1?'':'s')};
    $('bookSearch').oninput();
    const reveal=hash=>{const li=hash&&$(hash.slice(1));if(!li||!li.matches('.sources li'))return;
      $('bookSearch').value='';$('bookSearch').oninput();li.closest('details').open=true;requestAnimationFrame(()=>li.scrollIntoView({block:'center'}))};
    window.addEventListener('hashchange',()=>reveal(location.hash));reveal(location.hash);
    all('.ref a').forEach(a=>a.addEventListener('click',()=>reveal(a.hash)));
  }
  if($('termSearch')){
    $('termSearch').oninput=()=>{const q=$('termSearch').value.trim().toLowerCase();let n=0;
      all('#definitions details').forEach(el=>{const hit=el.textContent.toLowerCase().includes(q);el.hidden=!hit;el.open=!!q&&hit;if(hit)n++});
      $('matches').textContent=n+' matching terms'};
    $('termSearch').oninput();
  }
}

function initGuide(o={}){
  $('menu').onclick=()=>menu(!$('nav').classList.contains('open'));
  document.addEventListener('click',e=>{if(!e.target.closest('#menu'))menu(false)});
  document.addEventListener('keydown',e=>{if(e.key==='Escape')menu(false)});
  window.addEventListener('scroll',highlight,{passive:true});highlight();
  if(o.explorer&&$('sim'))initExplorer(o.explorer);
  if(o.incidents&&$('incident'))initIncidents(o.incidents);
  if(o.symptoms&&$('symptom'))initSymptoms(o.symptoms);
  if(o.quiz&&$('questions'))initQuiz(o.quiz);
  initReference();
  window.onbeforeprint=()=>{xStop();all('details').forEach(e=>{e.dataset.open=e.open;e.open=true})};
  window.onafterprint=()=>all('details').forEach(e=>e.open=e.dataset.open==='true');
}
