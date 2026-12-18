// Export the guide's diagrams as standalone, editable SVG files into neutron/diagrams/.
// The SVGs come from the same models as the pages (src/diagram-lib.js).
import {createRequire} from 'node:module';import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
const L=createRequire(import.meta.url)('../src/diagram-lib.js');
const html=readFileSync('neutron/index.html','utf8');
const css=(html.match(/svg\.(topo|seq)[^{]*\{[^}]*\}/g)||[]).join('\n').replace(/var\(--mono\)/g,'ui-monospace,Consolas,"Liberation Mono",monospace');
const wrap=svg=>svg.replace(/^<svg([^>]*)>/,(m,a)=>'<svg'+a+' font-family="Segoe UI, Arial, sans-serif"><style>\n'+css+'\n</style><rect width="100%" height="100%" fill="#fff"/>');
const D='neutron/diagrams/';mkdirSync(D,{recursive:true});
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
