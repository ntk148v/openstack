// node tools/shot.mjs <file.html> <out.png> <selector> [width] [js-to-run-first]
import {open} from './cdp.mjs';import {resolve} from 'node:path';
const [f,out,sel,w='1280',js]=process.argv.slice(2);
const p=await open('file://'+resolve(f),{width:+w,height:900,mobile:+w<600});
if(js){await p.eval(js);await new Promise(r=>setTimeout(r,600))}
await p.shot(out,sel);if(p.errors.length)console.log('ERRORS',p.errors);await p.close();
