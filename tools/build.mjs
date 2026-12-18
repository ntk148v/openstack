// Inline src/diagram-lib.js and src/system.css into every page that has their markers.
// Usage: node tools/build.mjs   (run from the repository root)
import {readFileSync,writeFileSync} from 'node:fs';
const lib=readFileSync('src/diagram-lib.js','utf8'),sys=readFileSync('src/system.css','utf8');
const inline=(html,start,end,body,page)=>{const i=html.indexOf(start);if(i<0)throw new Error(start+' marker missing in '+page);
  const j=html.indexOf(end,i);return html.slice(0,i+start.length)+'\n'+body+'\n'+html.slice(j)};
for(const [page,fonts] of [['index.html','fonts'],['neutron/index.html','../fonts']]){
  let html=readFileSync(page,'utf8');
  html=inline(html,'<style id="system">','</style>',sys.trim().replaceAll('__FONTS__',fonts),page);
  html=inline(html,'<script id="diagram-lib">','</script>',lib,page);
  writeFileSync(page,html);console.log('inlined into',page);
}
