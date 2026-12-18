// Inline src/diagram-lib.js into neutron.html between the diagram-lib script tags.
// Usage: node tools/build.mjs   (run from the repository root)
import {readFileSync,writeFileSync} from 'node:fs';
const html=readFileSync('neutron.html','utf8'),lib=readFileSync('src/diagram-lib.js','utf8');
const start='<script id="diagram-lib">',end='</script>';
const i=html.indexOf(start);if(i<0)throw new Error('diagram-lib marker missing');
const j=html.indexOf(end,i);
writeFileSync('neutron.html',html.slice(0,i+start.length)+'\n'+lib+'\n'+html.slice(j));
console.log('inlined',lib.length,'bytes');
