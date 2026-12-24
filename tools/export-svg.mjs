// Export the guides' diagrams as standalone, editable SVG files into <guide>/diagrams/.
// The SVGs come from the same models as the pages (src/diagram-lib.js) and the diagram rules in src/system.css.
import {createRequire} from 'node:module';import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs';
const req=createRequire(import.meta.url),L=req('../src/diagram-lib.js');
const sys=readFileSync('src/system.css','utf8');
// Resolve var(--token) from the :root block, so the SVG files need no page around them.
const tokens=Object.fromEntries([...sys.slice(sys.indexOf(':root')).matchAll(/(--[\w-]+):\s*([^;]+);/g)].map(m=>[m[1],m[2].trim()]));
// oklch() to #rrggbb, so SVG editors that do not read CSS Color 4 keep the colours.
const hex=(L,C,H)=>{const h=H*Math.PI/180,a=C*Math.cos(h),b=C*Math.sin(h);
  const l=(L+.3963377774*a+.2158037573*b)**3,m=(L-.1055613458*a-.0638541728*b)**3,s=(L-.0894841775*a-1.291485548*b)**3;
  const rgb=[4.0767416621*l-3.3077115913*m+.2309699292*s,-1.2684380046*l+2.6097574011*m-.3413193965*s,-.0041960863*l-.7034186147*m+1.707614701*s];
  return '#'+rgb.map(v=>{v=v<=.0031308?12.92*v:1.055*v**(1/2.4)-.055;return Math.round(Math.min(1,Math.max(0,v))*255).toString(16).padStart(2,'0')}).join('')};
const resolve=s=>{for(let k=0;k<5&&s.includes('var(--');k++)s=s.replace(/var\((--[\w-]+)\)/g,(m,n)=>tokens[n]??m);
  return s.replace(/oklch\(([\d.]+)%\s+([\d.]+)\s+([\d.]+)\)/g,(m,L,C,H)=>hex(L/100,+C,+H))};
const css=resolve((sys.match(/svg\.(topo|seq)[^{]*\{[^}]*\}/g)||[]).filter(r=>!r.includes(':focus-visible')).join('\n'));
const wrap=svg=>svg.replace(/^<svg([^>]*)>/,(m,a)=>'<svg'+a+' font-family="'+resolve('var(--font-display)').replace(/"/g,"'")+'"><style>\n'+css+'\n</style><rect width="100%" height="100%" fill="'+resolve('var(--color-sheet)')+'"/>');
let D='neutron/diagrams/';mkdirSync(D,{recursive:true});
const out=(f,svg)=>{writeFileSync(D+f,'<?xml version="1.0" encoding="UTF-8"?>\n'+wrap(svg)+'\n');console.log(D+f)};
out('logical-topology.svg',L.topoSVG(L.logicalModel(),{id:'lg'}));
const sc={ovs:'route',ovsd:'snat',ovn:'route',ovnd:'in'};
for(const d of ['ovs','ovsd','ovn','ovnd']){
  out(`physical-${d}.svg`,L.topoSVG(L.physModel(d),{id:'ph'}));
  const t=L.trace(d,sc[d]);out(`path-${d}-${sc[d]}.svg`,L.topoSVG(L.physModel(d,t.slot),{id:'pp',route:t.hops,animate:false}));
}
out('control-ovs.svg',L.topoSVG(L.ctlModel('ovs'),{id:'c1'}));out('control-ovn.svg',L.topoSVG(L.ctlModel('ovn'),{id:'c2'}));
out('firewall-native-vs-hybrid.svg',L.topoSVG(L.fwModel(),{id:'fw'}));
out('../../cloud-overview.svg',L.topoSVG(L.cloudModel(),{id:'cl'}));
// Keystone, Nova, Cinder, Glance, Placement and Octavia: each src/models-<dir>.js lists its exported figures in FIGURES.
for(const dir of ['keystone','nova','cinder','glance','placement','octavia']){
  if(!existsSync('src/models-'+dir+'.js'))continue;
  const M=req('../src/models-'+dir+'.js');D=dir+'/diagrams/';mkdirSync(D,{recursive:true});
  for(const f of M.FIGURES||[])out(f.file,f.svg?f.svg():L.topoSVG(f.model(),{animate:false,...f.opts}));
}
