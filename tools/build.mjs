// Inline src/diagram-lib.js into every page that has a diagram-lib script tag.
// Usage: node tools/build.mjs   (run from the repository root)
import {readFileSync,writeFileSync} from 'node:fs';
const lib=readFileSync('src/diagram-lib.js','utf8'),start='<script id="diagram-lib">',end='</script>';
for(const page of ['index.html','neutron/index.html']){
  const html=readFileSync(page,'utf8'),i=html.indexOf(start);if(i<0)throw new Error('diagram-lib marker missing in '+page);
  const j=html.indexOf(end,i);writeFileSync(page,html.slice(0,i+start.length)+'\n'+lib+'\n'+html.slice(j));console.log('inlined into',page);
}
