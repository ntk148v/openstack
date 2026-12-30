// Inline the shared sources into every page that has their markers.
// Usage: node tools/build.mjs [dir ...]   (run from the repository root; dirs limit the build, for example: keystone)
//   <style id="system">      src/system.css      every page
//   <style id="guide">       src/guide.css       guide pages
//   <script id="diagram-lib"> src/diagram-lib.js every page
//   <script id="flow">        src/flow.js         pages with flow figures
//   <script id="flow-neutron"> src/flow-neutron.js the Neutron guide
//   <script id="flow-create">  src/flow-create.js  the home page
//   <script id="models">     src/models-<dir>.js guide pages with their own diagram models
//   <script id="walk">       src/walk-<dir>.js   the messages of the request explorer, same pages
//   <script id="guide-js">   src/guide.js        guide pages that use the shared page behaviour
import {readFileSync,writeFileSync} from 'node:fs';
const src=f=>readFileSync('src/'+f,'utf8');
const inline=(html,start,end,body,page,optional)=>{const i=html.indexOf(start);if(i<0){if(optional)return html;throw new Error(start+' marker missing in '+page)}
  const j=html.indexOf(end,i);return html.slice(0,i+start.length)+'\n'+body+'\n'+html.slice(j)};
const PAGES=[['index.html','fonts',null],['neutron/index.html','../fonts',null],['keystone/index.html','../fonts','keystone'],['nova/index.html','../fonts','nova'],['cinder/index.html','../fonts','cinder'],['glance/index.html','../fonts','glance'],['placement/index.html','../fonts','placement'],['octavia/index.html','../fonts','octavia']];
const only=process.argv.slice(2);
for(const [page,fonts,svc] of PAGES){
  if(only.length&&!only.some(d=>page.startsWith(d+'/')))continue;
  let html;try{html=readFileSync(page,'utf8')}catch{console.log('skip (missing)',page);continue}
  html=inline(html,'<style id="system">','</style>',src('system.css').trim().replaceAll('__FONTS__',fonts),page);
  html=inline(html,'<style id="guide">','</style>',src('guide.css').trim(),page,true);
  html=inline(html,'<script id="diagram-lib">','</script>',src('diagram-lib.js'),page);
  html=inline(html,'<script id="flow">','</script>',src('flow.js'),page,true);
  html=inline(html,'<script id="flow-neutron">','</script>',src('flow-neutron.js'),page,true);
  html=inline(html,'<script id="flow-create">','</script>',src('flow-create.js'),page,true);
  if(svc)html=inline(html,'<script id="models">','</script>',src('models-'+svc+'.js'),page,true);
  if(svc)html=inline(html,'<script id="walk">','</script>',src('walk-'+svc+'.js'),page,true);
  html=inline(html,'<script id="guide-js">','</script>',src('guide.js'),page,true);
  writeFileSync(page,html);console.log('inlined into',page);
}
