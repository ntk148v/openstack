// One figure style: every box figure on every guide uses the same box, in every state of its buttons. Usage: node tools/test-figures.mjs (needs google-chrome or $CHROME)
import {open} from './cdp.mjs';import {resolve} from 'node:path';
let fails=0,passes=0;const ok=(c,msg)=>{if(c)passes++;else{fails++;console.log('FAIL',msg)}};
const check=async(g,width)=>{
  const p=await open('file://'+resolve(g+'/index.html'),{width,height:900});
  const r=await p.eval(`(()=>{const out={n:0,bad:[],split:[],wide:[]},seen=new Set();
    const v=n=>{const e=document.createElement('i');e.style.color='var('+n+')';document.body.append(e);const c=getComputedStyle(e).color;e.remove();return c};
    const node=v('--dg-node'),line=v('--dg-line'),clear='rgba(0, 0, 0, 0)';
    const look=f=>{f.querySelectorAll('.box, .packet > div').forEach(b=>{
      const key=b.className+b.innerHTML+b.parentElement.children.length;if(seen.has(key)||!b.offsetWidth)return;seen.add(key);out.n++;
      const s=getComputedStyle(b),t=b.textContent,off=b.classList.contains('off');
      if(s.backgroundColor!==(off?clear:node)||s.borderLeftColor!==line||s.borderLeftWidth!=='1px'||s.boxShadow!=='none')out.bad.push(t);
      if([...b.classList].some(c=>!['box','on','off','alone','o','t','i'].includes(c)))out.bad.push(b.className+' '+t);
      const span=b.querySelector('span');b.style.overflowWrap='normal';const q=document.createRange();q.selectNodeContents(b);if(span)q.setEndBefore(span);
      const in_=b.getBoundingClientRect();for(const k of q.getClientRects())if(k.left<in_.left-0.5||k.right>in_.right+0.5){out.split.push(t);break}
      b.style.overflowWrap='';if(b.scrollWidth>b.clientWidth+1)out.wide.push(t);
    })};
    document.querySelectorAll('figure').forEach(f=>{look(f);f.querySelectorAll('.chips button').forEach(b=>{b.click();look(f)})});
    return out})()`);
  const tag=g+' at '+width+'px: ';
  ok(!p.errors.length,tag+'no script errors: '+p.errors.join(' | '));ok(r.n>0,tag+'has box figures');
  for(const [k,m] of [['bad','box does not use the figure style'],['split','a name breaks inside a word'],['wide','text leaves the box']])ok(!r[k].length,tag+m+': '+r[k].join(' | '));
  passes+=r.n;await p.close();
};
const G=['neutron','keystone','nova','placement','glance','cinder','octavia'];
await Promise.all([1280,390].map(async w=>{for(const g of G)await check(g,w)}));
console.log(passes+' checks passed, '+fails+' failed');process.exit(fails?1:0);
