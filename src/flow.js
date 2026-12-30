/* Flow figures: a packet or a message that moves between components.
   Authoritative copy: this file. tools/build.mjs inlines it into <script id="flow">.
   The pure half turns step data into a flow. flow.stateAt(t) gives the whole picture at clock position t, so play,
   drag and jumps always agree. The other half (Flow.svg, Flow.player) draws that picture and owns the clock.
   flow = {scene, dur, steps:[{i,t0,arrive,t1,comp,title}], phases:[{name,t0,t1,first,last,reached}], stop:null|{t,kind}, stateAt(t)}
   state = {step, phase, objects:[{id,x,y,opacity,bad,layers:[{id,text,net,k,hot}]}], active:[comp], rules:{comp:text}, trail:[{pts,net}], off:[comp]} */
const Flow=(()=>{
  const TRAVEL=0.9,WORK=1.1;
  /* full: all header layers and the rule of each component. compact: one label on the packet, for two pictures side by side */
  const FULL={chip:182,row:16,col:206,pad:10,label:36,rows:{small:3,big:5},min:900},COMPACT={compact:true,chip:104,row:17,col:122,pad:8,label:22,rows:{small:1,big:1},min:0};
  const lim=(x,a,b)=>Math.max(a,Math.min(b,x)),ease=u=>u<.5?2*u*u:1-2*(1-u)*(1-u),ramp=(t,a,b)=>b<=a?(t>=a?1:0):ease(lim((t-a)/(b-a),0,1));
  const size=(o,m=FULL)=>({w:m.chip,h:o.layers.reduce((s,l)=>s+m.row*l.k,0)});
  /* where the clock rests on a step: at its end, or just before the next message when the two overlap */
  const rest=(flow,i)=>i===flow.steps.length-1?flow.dur:Math.min(flow.steps[i].t1,flow.steps[i+1].t0)-.01;

  /* ---------- packets: layout ---------- */
  const VM={A:['VM A','10.10.1.11'],B:['VM B','10.10.1.22'],C:['VM C','10.10.2.33'],P:['VM P','10.120.0.11']};
  const EXT=['und','fab','UP','inet','H'];
  function compOf(n){
    if(EXT.includes(n))return n;
    const m=/^(c1|c2|gw)\.(.+)$/.exec(n);if(m){const [,h,k]=m;
      if(/^[ASBCP]$/.test(k))return h+'.vm'+k;if(k==='int')return h+'.int';if(k==='tun'||k==='gv')return h+'.tun';if(k==='e2'||k==='ex')return h+'.ex';
      if(/^(qr1|qr2|rt|qg|sg1|sg2|rfp|fpr|frt|fg|pipe)$/.test(k))return h+'.router'}
    throw new Error('flow: unknown node '+n);
  }
  function scene(dep,sc,{compact=false,min=0}={}){
    const m=compact?COMPACT:FULL,{col:COL,pad:PAD,label:LABEL}=m,small=LABEL+m.rows.small*m.row+8,big=LABEL+m.rows.big*m.row+8;
    const ovn=dep.startsWith('ovn'),nodes=new Set([...trace(dep,sc).hops,...(compact?[]:trace(dep,sc,true).hops)].map(h=>h.n)),ids=new Set([...nodes].map(compOf));
    if(compact&&ids.has('und'))[...ids].filter(i=>i.endsWith('.int')).forEach(i=>ids.add(i.replace('.int','.tun')));
    const comps={},frames=[],links=[],hosts=['c1','gw','c2'].filter(h=>[...ids].some(i=>i.startsWith(h+'.')));
    const HN={c1:'Compute 01',c2:'Compute 02',gw:ovn?'Gateway chassis':'Network node'};
    const Y={top:40,int:40+small+24};Y.low=Y.int+small+24;Y.out=Y.low+big+38;
    const box=(id,x,y,w,h,label,sub,o={})=>{comps[id]={x,y,w,h,label,sub:compact?'':sub,host:id.includes('.')?id.split('.')[0]:null,wide:false,lane:[x+w/2,y+LABEL+(h-LABEL-6)/2],...o}};
    const cols=hosts.map(h=>{const has=k=>ids.has(h+'.'+k);return {h,top:['vmA','vmS','vmP','vmB','vmC','router'].filter(has),low:['tun','ex'].filter(has)}});
    const widths=cols.map(c=>Math.max(c.top.length,c.low.length)*COL+PAD),side=ids.has('inet')||ids.has('H');
    const inner=widths.reduce((a,b)=>a+b,0)+(hosts.length-1)*24+(side?COL+14:0),w=Math.max(m.min,min,inner+20);
    let x=(w-inner)/2;
    cols.forEach((c,ci)=>{const h=c.h,hw=widths[ci],at=k=>x+PAD+k*COL,bw=COL-PAD;
      frames.push({x,y:8,w:hw,h:Y.low+big+8-8,label:HN[h]});
      box(h+'.int',x+PAD,Y.int,hw-2*PAD,small,'br-int',ovn?'OVN flows':'local VLANs, firewall',{wide:true});
      c.top.forEach((k,i)=>{const id=h+'.'+k;
        if(k==='router'){const fip=dep==='ovsd'&&nodes.has(h+'.frt'),snat=dep==='ovsd'&&h==='gw';
          box(id,at(i),Y.top,bw,small,'Router R',ovn?'runs in br-int':fip?'qrouter + fip namespaces':snat?'snat namespace':'qrouter namespace')}
        else{const v=VM[k[2]==='S'?(sc==='near'?'C':'B'):k[2]];box(id,at(i),Y.top,bw,small,v[0],v[1])}
        links.push([[comps[id].lane[0],Y.top+small],[comps[id].lane[0],Y.int]])});
      c.low.forEach((k,i)=>{const id=h+'.'+k,ex=k==='ex';
        box(id,at(ex?c.low.length-1:i),Y.low,bw,(ex?small:big),ex?'br-ex · eth2':ovn?'Geneve port':'br-tun',ex?'physnet1':ovn?'TEP '+TEP[h]:'TEP '+TEP[h]);
        const lx=comps[id].lane[0];links.push([[lx,Y.int+small],[lx,Y.low]],[[lx,Y.low+(ex?small:big)],[lx,Y.out]])});
      x+=hw+24});
    if(ids.has('und')){const t=Object.entries(comps).filter(([k])=>k.endsWith('.tun')).map(([,c])=>c),x1=t[0].x,x2=t[t.length-1].x+t[t.length-1].w;
      box('und',x1,Y.out,x2-x1,big,'Underlay','physical switches and routers',{wide:true})}
    const ex=Object.entries(comps).find(([k])=>k.endsWith('.ex'));
    if(ex){const e=ex[1],up=ids.has('UP')?'UP':'fab',far=up==='UP'?'inet':'H',ox=e.x+COL+14;
      box(up,e.x,Y.out,e.w,small,up==='UP'?(compact?'UP router':'UP · 203.0.113.1'):'ToR switch',up==='UP'?'upstream router':'VLAN 120');
      box(far,ox,Y.out,e.w,small,far==='inet'?'Internet peer':'Host H',far==='inet'?'198.51.100.9':'10.120.0.77');
      links.push([[e.x+e.w,comps[up].lane[1]],[ox,comps[up].lane[1]]])}
    return {w,h:Y.out+(ids.has('und')?big:small)+10,comps,frames,links,compOf,...m};
  }

  /* ---------- packets: header layers and rules ---------- */
  const vlan=e=>{const m=/Local VLAN (\d+)/.exec(e||'');return m?'VLAN '+m[1]:/VID 120/.test(e||'')?'VID 120':null};
  function layersOf(h,inner){
    const L=[],tag=h.key?null:vlan(h.enc);
    if(h.outer)L.push({id:'outer',text:h.outer.split(' · ')[0],net:'tun'});
    if(h.key)L.push({id:'key',text:(h.enc==='Geneve'?'Geneve ':'VXLAN ')+h.key,net:'tun'});
    if(tag)L.push({id:'tag',text:tag==='VID 120'?'802.1Q VID 120':'local '+tag,net:'ctl'});
    L.push({id:'eth',text:h.eth,net:inner},{id:'ip',text:h.src+' → '+h.dst,net:inner});
    return L;
  }
  /* the outermost header only */
  function shortOf(h,inner){
    const tag=h.key?null:vlan(h.enc);
    return [{id:'sum',text:h.key?(h.enc==='Geneve'?'Geneve ':'VXLAN ')+h.key.split(' · ')[0]:tag||'TCP SYN',net:h.key?'tun':inner}];
  }
  function ruleOf(p,h,hop){
    if(hop.drop)return 'Packet dropped';if(hop.gap)return 'Packet lost';if(!p)return '';
    if(p.src!==h.src||p.sp!==h.sp)return 'Source '+h.src+':'+h.sp;
    if(p.dst!==h.dst||p.dp!==h.dp)return 'Dest. '+h.dst+':'+h.dp;
    const a=p.key?null:vlan(p.enc),b=h.key?null:vlan(h.enc),k=s=>s.split(' · ')[0];
    if(!p.key&&h.key)return a?a+' → '+k(h.key):'Add Geneve '+k(h.key);
    if(p.key&&!h.key)return b?k(p.key)+' → '+b:'Remove Geneve '+k(p.key);
    if(!p.outer&&h.outer)return 'To TEP '+h.outer.split(' → ')[1].split(' · ')[0];
    if(p.ttl!==h.ttl)return 'TTL '+p.ttl+' → '+h.ttl;
    if(a!==b)return !a?'Add '+b:!b?'Remove '+a:a+' → '+b;
    return '';
  }
  function phaseOf(id,i){
    const [h,k]=id.includes('.')?id.split('.'):[null,id];
    if(k==='und')return 'Underlay';if(!h||k==='ex')return 'External';if(h==='gw'||k==='router')return 'Route';
    if(k==='tun')return null;/* sending or receiving: the caller knows */
    return i<=1?'Send':'Deliver';
  }
  function phasesOf(hops){
    const P=[];hops.forEach((h,i)=>{const id=compOf(h.n),name=phaseOf(id,i)||(i&&hops[i-1].n==='und'?'Decapsulate':'Encapsulate'),l=P[P.length-1];
      if(l&&l.name===name)l.last=i;else P.push({name,first:i,last:i})});return P;
  }

  /* ---------- timelines ---------- */
  const along=(pts,u)=>{const d=pts.slice(1).map((p,i)=>Math.hypot(p[0]-pts[i][0],p[1]-pts[i][1])),L=d.reduce((a,b)=>a+b,0);let r=u*L;
    if(!L)return {p:pts[0],i:0};for(let i=0;i<d.length;i++){if(r<=d[i]&&d[i]){const k=r/d[i];return {p:[pts[i][0]+(pts[i+1][0]-pts[i][0])*k,pts[i][1]+(pts[i+1][1]-pts[i][1])*k],i}}r-=d[i]}
    return {p:pts[pts.length-1],i:d.length-1}};
  const clean=pts=>pts.filter((p,i)=>!i||p[0]!==pts[i-1][0]||p[1]!==pts[i-1][1]);
  const at=(list,t)=>{let i=0;while(i<list.length-1&&t>=list[i+1].t0)i++;return i};

  /* hops of the healthy walk (base) name the phases that a fault does not reach */
  function fromHops(sc,hops,base=hops){
    const C=sc.comps,get=id=>{if(!C[id])throw new Error('flow: '+id+' is not in the scene');return C[id]};
    const pos=[],paths=[],steps=[];let t=0;
    hops.forEach((h,i)=>{
      const id=compOf(h.n),c=get(id),pid=i?steps[i-1].comp:null,q=pos[i-1];let x=c.lane[0],pts=null;
      if(id===pid){pos.push(q);paths.push(null)}
      else{
        if(i){
          if(id==='und'){const m=Object.keys(TEP).find(k=>h.h.outer.split(' → ')[1].startsWith(TEP[k]+' ')),to=C[m+'.tun'];x=to?(q[0]+to.lane[0])/2:x}
          else if(c.wide)x=pid==='und'?get(c.host+'.tun').lane[0]:q[0];
          const p=get(pid),y=c.lane[1],viaInt=p.host&&p.host===c.host&&!p.wide&&!c.wide;
          if(viaInt){const iy=C[c.host+'.int'].lane[1];pts=[q,[q[0],iy],[x,iy],[x,y]]}
          else pts=p.wide?[q,[x,q[1]],[x,y]]:[q,[q[0],y],[x,y]];
          pts=clean(pts)}
        pos.push([x,c.lane[1]]);paths.push(pts)}
      const arrive=t+(paths[i]?TRAVEL:0);steps.push({i,t0:t,arrive,t1:arrive+WORK,comp:id,title:h.title});t=arrive+WORK});
    const dur=t,inner=hops.map((h,i)=>hops.slice(0,i+1).reduce((n,x)=>x.h.net&&x.h.net!=='tun'?x.h.net:n,null)),L=hops.map((h,i)=>(sc.compact?shortOf:layersOf)(h.h,inner[i])),last=hops[hops.length-1],lastS=steps[steps.length-1];
    const stop=last.drop||last.gap?{t:lastS.arrive,kind:last.gap?'gap':'drop'}:null;
    const phases=phasesOf(hops).map(p=>({...p,t0:steps[p.first].t0,t1:steps[p.last].t1,reached:true}));
    if(stop)phasesOf(base).filter(p=>p.first>hops.length-1).forEach(p=>phases.push({...p,t0:dur,t1:dur,reached:false}));
    const netOf=i=>hops[i].net==='tun'||hops[i-1].net==='tun'?'tun':hops[i-1].net||'none';
    const rules=hops.map((h,i)=>sc.compact?'':ruleOf(i?hops[i-1].h:null,h.h,h));
    function layersAt(i,t){
      const s=steps[i],B=L[i];if(!i)return B.map(l=>({...l,k:1,hot:false}));
      const A=L[i-1],u=ramp(t,s.arrive,s.arrive+WORK/2),out=[];
      for(const id of ['outer','key','tag','eth','ip','sum']){const a=A.find(l=>l.id===id),b=B.find(l=>l.id===id);if(!a&&!b)continue;
        const k=a&&b?1:b?u:1-u;if(k<=0)continue;const l=a&&(u<.5||!b)?a:b;out.push({...l,k,hot:u>0&&(!a||!b||a.text!==b.text)})}
      return out;
    }
    function stateAt(time){
      const t=lim(time,0,dur),i=at(steps,t),s=steps[i],trail=[];let [x,y]=pos[i];
      for(let j=1;j<i;j++)if(paths[j])trail.push({pts:paths[j],net:netOf(j)});
      if(paths[i]){const a=along(paths[i],ramp(t,s.t0,s.arrive));[x,y]=a.p;trail.push({pts:clean([...paths[i].slice(0,a.i+1),a.p]),net:netOf(i)})}
      const on=t>=s.arrive,bad=!!stop&&i===steps.length-1&&on;
      return {step:i,phase:phases.findIndex(p=>p.reached&&i>=p.first&&i<=p.last),objects:[{id:'packet',x,y,opacity:1,bad,gap:bad&&stop.kind==='gap',layers:layersAt(i,t)}],
        active:on?[s.comp]:[],rules:on&&rules[i]?{[s.comp]:rules[i]}:{},trail};
    }
    return {scene:sc,dur,steps,phases,stop,stateAt};
  }
  /* the flow tables of one bridge, from top to bottom. rows: see NFLOW.tables() */
  function fromTables(rows){
    const H=46,GAP=12,X=78,TOP=28,comps={},links=[],m=COMPACT,GO=.5;
    rows.forEach((r,i)=>{const y=TOP+i*(H+GAP),id='t'+i;comps[id]={x:10,y,w:880,h:H,label:r.table===r.id?r.id+' '+r.name:r.name,sub:r.match,note:(r.table===r.id?'':'table '+r.table+' · ')+r.action,tx:146,nx:490,lane:[X,y+H/2],wide:false};
      if(i)links.push([[X,y-GAP],[X,y]])});
    const steps=rows.map((r,i)=>{const t0=i?i*(GO+WORK)-GO:0;return {i,t0,arrive:i*(GO+WORK),t1:i*(GO+WORK)+WORK,comp:'t'+i,title:'table '+r.table+', '+r.name}}),dur=steps[steps.length-1].t1,phases=[];
    rows.forEach((r,i)=>{const p=phases[phases.length-1];if(p&&p.name===r.group){p.last=i;p.t1=steps[i].t1}else phases.push({name:r.group,first:i,last:i,t0:steps[i].t0,t1:steps[i].t1,reached:true})});
    const layer=r=>({id:'sum',text:r.pkt,net:r.net});
    function stateAt(time){
      const t=lim(time,0,dur),i=at(steps,t),s=steps[i],y1=comps[s.comp].lane[1],y0=i?comps['t'+(i-1)].lane[1]:y1,y=y0+(y1-y0)*ramp(t,s.t0,s.arrive),old=i&&t<s.arrive+WORK/4;
      return {step:i,phase:phases.findIndex(p=>i>=p.first&&i<=p.last),objects:[{id:'packet',x:X,y,opacity:1,bad:false,layers:[{...layer(rows[old?i-1:i]),k:1,hot:!old&&i>0&&rows[i].pkt!==rows[i-1].pkt}]}],
        active:t>=s.arrive?[s.comp]:[],rules:{},trail:i?[{pts:[[X,comps.t0.lane[1]],[X,y]],net:'none'}]:[]};
    }
    return {scene:{w:900,h:TOP+rows.length*(H+GAP),heads:[[X-52,'Packet'],[156,'Table and what it matches'],[500,'What it does']],comps,frames:[],links,...m},dur,steps,phases,stop:null,stateAt};
  }

  /* messages between components: each one appears at its sender, travels and is absorbed at its receiver.
     Messages that can overlap run together, but never before the message that causes them.
     lanes: [id, name, note, column, row]. phases: [name, first message], null when the flow does not reach the phase.
     fail: 'drop' or 'gap', the last message rests at its receiver in the error state. run: {phase, keep}, from this phase on, other components fade. */
  const KIND={api:'lan1',rpc:'ext',db:'lan2',local:'ctl',data:'tun'};
  function fromMsgs({lanes,frames,phases:names,msgs,work=WORK,fail=null,run=null,pitch=194,minCols=1}){
    const m={...FULL,chip:156,label:36},W=176,H=72,GO=1,WAIT=.6,cols=Math.max(...lanes.map(l=>l[3])),rows=Math.max(...lanes.map(l=>l[4])),TOP=r=>40+r*pitch,left=Math.min(...lanes.map(l=>l[3])),wide=Math.max(cols+1,minCols),X=c=>16+c*198+(minCols>1?(wide-cols-1-left)*99:0),comps={},ids=lanes.map(l=>l[0]);
    lanes.forEach(([id,label,sub,c,r])=>{comps[id]={x:X(c),y:TOP(r),w:W,h:H,label,sub,lane:[X(c)+W/2,TOP(r)+54],wide:false}});
    const fr=frames.map(([label,a,b,r,r2=r])=>({x:X(a)-8,y:TOP(r)-30,w:X(b)-X(a)+W+16,h:TOP(r2)-TOP(r)+H+38,label})),mid=r=>(TOP(r)+H+8+TOP(r+1)-30)/2;
    /* horizontal parts run between two rows; a route over more than one row changes rows between two columns */
    const route=(a,z)=>{const [x0,y0]=comps[ids[a]].lane,[x1,y1]=comps[ids[z]].lane,[,,,c0,r0]=lanes[a],[,,,c1,r1]=lanes[z],far=Math.abs(r1-r0);
      if(!far&&Math.abs(c1-c0)===1||c0===c1&&!lanes.some(l=>l[3]===c0&&(l[4]-r0)*(l[4]-r1)<0))return [[x0,y0],[x1,y1]];
      if(far<2){const m=mid(far?Math.min(r0,r1):Math.min(r0,rows-1));return clean([[x0,y0],[x0,m],[x1,m],[x1,y1]])}
      const m0=mid(r1>r0?r0:r0-1),m1=mid(r1>r0?r1-1:r1),g=c0<c1?X(c1)-11:X(c1)+W+11;return clean([[x0,y0],[x0,m0],[g,m0],[g,m1],[x1,m1],[x1,y1]])};
    const steps=[],paths=msgs.map(([a,z])=>a===z?null:route(a,z));let end=0,first=0;
    msgs.forEach(([a,z,label,,par],i)=>{
      if(!par||!msgs[i-1]||!msgs[i-1][4])first=i;
      let t0=first===i?end:steps[i-1].t0+WAIT;
      for(let j=first;j<i;j++)if(msgs[j][1]===a)t0=Math.max(t0,steps[j].arrive+WAIT);
      const arrive=t0+(paths[i]?GO:0);steps.push({i,t0,arrive,t1:arrive+work,comp:ids[z],title:a===z?lanes[a][1]+': '+label:lanes[a][1]+' → '+lanes[z][1]+': '+label});end=Math.max(end,arrive+work)});
    const dur=end,links=[],seen=new Set();
    paths.forEach((p,i)=>{const k=[msgs[i][0],msgs[i][1]].sort().join();if(p&&!seen.has(k)){seen.add(k);links.push(p)}});
    const phases=names.map(([name,f],j)=>{if(f===null)return {name,first:msgs.length,last:msgs.length,t0:dur,t1:dur,reached:false};
      const l=(names[j+1]?.[1]??msgs.length)-1;return {name,first:f,last:l,t0:steps[f].t0,t1:steps[l+1]?steps[l+1].t0:dur,reached:true}});
    /* nobody knows where an unlocated failure is, so its message stops between the two components: in the middle of the longest horizontal part, or between the two rows */
    const lost=fail==='gap'&&paths[paths.length-1],half=!lost?1:(()=>{const d=lost.slice(1).map((p,i)=>Math.hypot(p[0]-lost[i][0],p[1]-lost[i][1])),flat=d.map((x,i)=>lost[i][1]===lost[i+1][1]?x:0),L=d.reduce((a,b)=>a+b,0),k=flat.indexOf(Math.max(...flat));
      return flat[k]?(d.slice(0,k).reduce((a,b)=>a+b,0)+d[k]/2)/L:Math.abs(mid(Math.min(...msgs[msgs.length-1].slice(0,2).map(n=>lanes[n][4])))-lost[0][1])/L})();
    const end1=steps[steps.length-1],stop=fail?{t:end1.arrive,kind:fail}:null,away=run?ids.filter(k=>!run.keep.includes(k)):[];
    function stateAt(time){
      const t=lim(time,0,dur),step=at(steps,t),objects=[],active=new Set(),rules={},trail=[];
      steps.forEach((s,i)=>{const [a,z,,kind,,short]=msgs[i],net=KIND[kind]||kind;if(t<s.t0||t>s.t1)return;
        if(t<s.arrive){const u=(t-s.t0)/GO,gone=lost&&s===end1,q=along(paths[i],ramp(t,s.t0,s.arrive)*(gone?half:1));active.add(ids[a]);
          objects.push({id:'m'+i,x:q.p[0],y:q.p[1],opacity:lim((gone?u:Math.min(u,1-u))*8,0,1),bad:false,layers:[{id:'sum',text:short,net,k:1,hot:false}]});trail.push({pts:clean([...paths[i].slice(0,q.i+1),q.p]),net})}
        else if(t<s.t1||t===dur){if(!lost||s!==end1)active.add(ids[z]);if(stop&&s===end1){const [x,y]=lost?along(lost,half).p:comps[ids[z]].lane;objects.push({id:'m'+i,x,y,opacity:1,bad:true,gap:fail==='gap',layers:[{id:'sum',text:short,net,k:1,hot:false}]})}else rules[ids[z]]=short}});
      return {step,phase:phases.findIndex(p=>step>=p.first&&step<=p.last),objects,active:[...active],rules,trail,off:run&&t>=phases[run.phase].t0?away:[]};
    }
    return {scene:{w:16+(wide-1)*198+W+16,h:TOP(rows)+H+18,comps,frames:fr,links,...m},dur,steps,phases,stop,stateAt};
  }

  /* a request walk of a guide. hops: the steps of walk(). base: the healthy steps, they name the phases that a fault does not reach.
     all: the steps of every fault of this request, so that a component keeps its place. walk: see src/walk-<guide>.js */
  const MARK={'+':'ext','~':'ctl','*':'tun','%':'lan1','&':'lan2','=':'none'};
  function parseMoves(text){
    let phase='';return text.trim().split('\n').map(l=>l.trim()).flatMap(l=>{if(l[0]==='#'){phase=l.slice(2);return []}const [key,m]=l.split(' :: ');
      return [{key,phase,msgs:m.split(' ; ').map(x=>{const p=/^(?:([\w@]*)>([\w@]*))?([+~*%&=])(.+)$/.exec(x);if(!p)throw new Error('flow: bad message '+x);return {from:p[1],to:p[2],net:MARK[p[3]],text:p[4]}})}]});
  }
  function fromWalk({hops,base,all,model,walk,scenario}){
    const rows=parseMoves(walk.moves[scenario]),rowOf=h=>{const r=rows.filter(r=>h.title.startsWith(r.key)).sort((a,b)=>b.key.length-a.key.length)[0];if(!r)throw new Error('flow: no message for '+scenario+': '+h.title);return r};
    /* names in a message: a component, '' for the component of the step, @ for the one of the step before, or a prefix for the last one visited */
    const sends=list=>list.flatMap((h,i)=>{const id=k=>!k?h.n:k==='@'?list[i-1].n:walk.cells[k]?k:list.slice(0,i+1).findLast(x=>x.n.startsWith(k)).n,r=rowOf(h);
      /* a message from a component to itself does not move, for example "@>R" when the step before was already at R */
      return r.msgs.filter(m=>!(m.from&&m.to&&id(m.from)===id(m.to))).map((m,j,M)=>({i,a:id(m.net==='none'?'':m.from),z:id(m.to),net:m.net,text:m.text,end:j===M.length-1}))});
    const list=sends(hops),used=[...new Set([base,...all,hops].flatMap(sends).flatMap(m=>[m.a,m.z]))],lines=[...new Set(used.map(k=>walk.cells[k][1]))].sort((a,b)=>a-b);
    const cut=(s='')=>s.length<=26?s:cut(s.includes(' · ')?s.split(' · ')[0]:'');
    const lanes=used.map(k=>[k,walk.names[k]||model.nodes[k].label,cut(model.nodes[k].sub),walk.cells[k][0],lines.indexOf(walk.cells[k][1])]);
    const frames=walk.frames.map(([label,ids])=>[label,lanes.filter(l=>ids.includes(l[0]))]).filter(f=>f[1].length).map(([label,l])=>{const c=l.map(x=>x[3]),r=l.map(x=>x[4]);return [label,Math.min(...c),Math.max(...c),Math.min(...r),Math.max(...r)]});
    const last=hops[hops.length-1],ix=k=>used.indexOf(k),f=fromMsgs({lanes,frames,phases:[['all',0]],work:.8,pitch:160,minCols:5,fail:last.drop?'drop':last.gap?'gap':null,
      msgs:list.map(m=>[ix(m.a),ix(m.z),m.text,m.net,0,m.text])});
    const steps=hops.map((h,i)=>{const S=f.steps.filter((_,j)=>list[j].i===i),e=S[S.length-1];return {i,t0:S[0].t0,arrive:e.arrive,t1:e.t1,comp:h.n,title:h.title}}),phases=[];
    hops.forEach((h,i)=>{const name=rowOf(h).phase,p=phases[phases.length-1];if(p&&p.name===name){p.last=i;p.t1=steps[i].t1}else phases.push({name,first:i,last:i,t0:steps[i].t0,t1:steps[i].t1,reached:true})});
    if(f.stop){const names=base.map(h=>rowOf(h).phase),after=names.slice(names.lastIndexOf(phases[phases.length-1].name)+1);[...new Set(after)].filter(n=>!phases.some(p=>p.name===n)).forEach(name=>phases.push({name,first:hops.length,last:hops.length,t0:f.dur,t1:f.dur,reached:false}))}
    return {...f,steps,phases,sends:list,stateAt(t){const s=f.stateAt(t),step=list[s.step].i;return {...s,step,phase:phases.findIndex(p=>p.reached&&step>=p.first&&step<=p.last)}}};
  }

  /* ---------- drawing ---------- */
  const col=n=>'var(--net-'+(['lan1','lan2','ext','tun','vlan','dvr','ctl'].includes(n)?n:'none')+')',n1=x=>+x.toFixed(2);
  const lab=(cls,x,y,text,of,anchor)=>'<text class="fl-lab '+cls+'" x="'+n1(x)+'" y="'+n1(y)+'"'+(of?' data-of="'+of+'"':'')+(anchor?' text-anchor="'+anchor+'"':'')+'>'+xesc(text)+'</text>';
  const line=(pts,cls,style='')=>'<path class="'+cls+'"'+style+' d="'+dOf(pts)+'"/>';
  function objSVG(o,m){
    const CHIP=m.chip,ROW=m.row,H=size(o,m).h;let y=-H/2,s='<g data-obj="'+o.id+'" class="fl-obj'+(o.bad?' bad':'')+'" transform="translate('+n1(o.x)+' '+n1(o.y)+')" opacity="'+n1(o.opacity)+'"><rect class="fl-edge" x="'+(-CHIP/2)+'" y="'+n1(y)+'" width="'+CHIP+'" height="'+n1(H)+'"/>';
    for(const l of o.layers){const h=ROW*l.k;s+='<g class="fl-layer'+(l.hot?' hot':'')+'"><rect x="'+(-CHIP/2)+'" y="'+n1(y)+'" width="'+CHIP+'" height="'+n1(h)+'" fill="'+col(l.net)+'"/>'+(l.hot?'<rect class="fl-hot" x="'+(-CHIP/2)+'" y="'+n1(y)+'" width="4" height="'+n1(h)+'"/>':'')+'<text x="0" y="'+n1(y+h/2+3.5)+'" opacity="'+n1(lim(l.k*2-1,0,1))+'">'+xesc(l.text)+'</text></g>';y+=h}
    if(o.bad)s+='<g class="fl-x" transform="translate('+(CHIP/2-2)+' '+n1(-H/2)+')"><circle r="9"/>'+(o.gap?'<text x="0" y="4.5">?</text>':'<path d="M-3.5 -3.5L3.5 3.5M3.5 -3.5L-3.5 3.5"/>')+'</g>';
    return s+'</g>';
  }
  const trailSVG=st=>st.trail.map(s=>line(s.pts,'fl-trail',' style="stroke:'+col(s.net)+'"')).join('');
  function topSVG(flow,st){
    let s='';for(const [k,c] of Object.entries(flow.scene.comps)){const r=st.rules[k],x=c.x+(c.tx||8),off=st.off?.includes(k);s+=(off?'<g class="off">':'')+lab('fl-name',x,c.y+(c.tx?18:15),c.label,k)+(r?lab('fl-rule',x,c.y+31,r,k):c.sub?lab('fl-sub',x,c.y+(c.tx?35:31),c.sub,k):'')
      +(c.note?lab(st.active.includes(k)?'fl-rule':'fl-sub',c.x+c.nx,c.y+27,c.note,k):'')+(off?'</g>':'')}
    return s+st.objects.map(o=>objSVG(o,flow.scene)).join('');
  }
  function svg(flow,st,id){
    const sc=flow.scene;
    return '<svg xmlns="http://www.w3.org/2000/svg" class="fl" viewBox="0 0 '+n1(sc.w)+' '+n1(sc.h)+'" role="img" aria-labelledby="'+id+'-t"><title id="'+id+'-t">'+xesc(titleOf(flow,st))+'</title>'
      +sc.frames.map(f=>'<rect class="fl-frame" x="'+f.x+'" y="'+f.y+'" width="'+f.w+'" height="'+f.h+'"/>'+lab('fl-host',f.x+10,f.y+20,f.label)).join('')
      +(sc.heads||[]).map(([x,t])=>lab('fl-host',x,18,t)).join('')+sc.links.map(l=>line(l,'fl-link')).join('')
      +Object.entries(sc.comps).map(([k,c])=>'<g data-comp="'+k+'" class="fl-comp'+(st.active.includes(k)?' on':'')+(st.off?.includes(k)?' off':'')+'"><rect x="'+c.x+'" y="'+c.y+'" width="'+c.w+'" height="'+c.h+'"/></g>').join('')
      +'<g data-dyn="trail">'+trailSVG(st)+'</g><g data-dyn="top">'+topSVG(flow,st)+'</g></svg>';
  }
  const titleOf=(flow,st)=>'Step '+(st.step+1)+' of '+flow.steps.length+': '+flow.steps[st.step].title;

  /* ---------- player ---------- */
  let players=0;
  /* load() takes one flow or a list. A list shares one clock: each flow gets its own picture and phase bar, and a short flow
     waits at its end. onStep gets the step of the first flow. */
  function player(root,{label='Flow',names=[],onStep=()=>{}}={}){
    const id='fl'+(++players),RM=matchMedia('(prefers-reduced-motion: reduce)');
    root.classList.add('fl-player');
    root.innerHTML='<div class="fl-views"></div><div class="controls fl-controls"><button class="action fl-play"></button><button class="fl-back" aria-label="Previous step">Previous</button><button class="fl-next" aria-label="Next step">Next</button>'
      +'<input type="range" class="fl-seek" min="0" step="0.01" aria-label="'+xesc(label)+': position"><span class="count fl-count"></span>'
      +'<select class="fl-speed" aria-label="Playback speed"><option value="0.5">0.5×</option><option value="1" selected>1×</option><option value="2">2×</option></select></div>';
    const q=s=>root.querySelector(s),host=q('.fl-views'),playB=q('.fl-play'),back=q('.fl-back'),next=q('.fl-next'),seekI=q('.fl-seek'),count=q('.fl-count'),speed=q('.fl-speed');
    let views=[],stops=[],dur=0,t=0,playing=false,last=0,step=-1,run=0;
    const EPS=.002,nextStop=x=>stops.find(s=>s>x+EPS),prevStop=x=>stops.findLast(s=>s<x-EPS);
    function draw(v){
      const {flow,stage,bar}=v,st=flow.stateAt(t),s=stage.firstChild;
      s.querySelector('[data-dyn=trail]').innerHTML=trailSVG(st);s.querySelector('[data-dyn=top]').innerHTML=topSVG(flow,st);
      s.querySelectorAll('[data-comp]').forEach(e=>{e.classList.toggle('on',st.active.includes(e.dataset.comp));e.classList.toggle('off',!!st.off?.includes(e.dataset.comp))});
      [...bar.children].forEach((b,j)=>{const p=flow.phases[j],on=j===st.phase;b.classList.toggle('on',on);if(on)b.setAttribute('aria-current','step');else b.removeAttribute('aria-current');
        b.lastChild.style.transform='scaleX('+(on?n1(lim((t-p.t0)/(p.t1-p.t0),0,1)):0)+')'});
      /* follow the moving object, or the component that works while nothing moves */
      if(stage.scrollWidth>stage.clientWidth){const o=st.objects[0],c=flow.scene.comps[st.active[0]],x=o?o.x:c&&c.x+c.w/2;if(x!==undefined)stage.scrollLeft=x*s.clientWidth/flow.scene.w-stage.clientWidth/2}
      if(st.step!==v.step){v.step=st.step;s.querySelector('title').textContent=titleOf(flow,st);const b=bar.children[st.phase];if(b)bar.scrollLeft=b.offsetLeft+b.offsetWidth/2-bar.clientWidth/2}
      return st;
    }
    function render(){
      const S=views.map(draw),name=i=>names[i]?names[i]+' ':'';
      seekI.value=t;seekI.setAttribute('aria-valuetext',S.map((st,i)=>name(i)+titleOf(views[i].flow,st)).join('. '));
      count.textContent=S.map((st,i)=>name(i)+(st.step+1)+' / '+views[i].flow.steps.length).join(' · ');
      back.disabled=prevStop(t)===undefined;next.disabled=t>=dur;
      const text=playing?'Ⅱ Pause':t>=dur?'↻ Replay':'▶︎ Play';if(playB.textContent!==text)playB.textContent=text;
      if(S[0].step!==step){step=S[0].step;onStep(step)}
    }
    function seek(x){t=lim(x,0,dur);render()}
    function toStep(i){pause();seek(stops[lim(i,0,stops.length-1)])}
    function toPrev(){pause();seek(prevStop(t)??0)}
    function toNext(){pause();seek(nextStop(Math.max(t,stops[0]))??dur)}
    function frame(now,mine){if(!playing||mine!==run)return;t=Math.min(dur,t+lim((now-last)/1000,0,.1)*+speed.value);last=now;if(t>=dur)playing=false;render();if(playing)requestAnimationFrame(n=>frame(n,mine))}
    function play(){
      if(!views.length||playing)return;
      if(RM.matches){if(t>=dur)toStep(0);else toNext();return}
      if(t>=dur)t=0;playing=true;last=performance.now();const mine=++run;render();requestAnimationFrame(n=>frame(n,mine));
    }
    function pause(){if(!playing)return;playing=false;render()}
    function load(list,at=0){
      const flows=[].concat(list);playing=false;run++;dur=Math.max(...flows.map(f=>f.dur));t=lim(at,0,dur);step=-1;seekI.max=dur;
      stops=flows.flatMap(f=>f.steps.map(s=>rest(f,s.i))).sort((a,b)=>a-b).filter((x,i,a)=>!i||x-a[i-1]>EPS);
      host.innerHTML=flows.map((f,i)=>'<div class="fl-view">'+(names[i]?'<div class="fl-title">'+xesc(names[i])+'</div>':'')+'<div class="fl-stage">'+svg(f,f.stateAt(t),id+'-'+i)+'</div><div class="fl-phases" role="group" aria-label="'+xesc(names[i]||label)+': phases">'
        +f.phases.map((p,j)=>'<button data-phase="'+j+'"'+(p.reached?'':' disabled title="The flow does not reach this phase"')+'>'+xesc(p.name)+'<i></i></button>').join('')+'</div></div>').join('');
      host.classList.toggle('pair',flows.length>1&&flows.every(f=>f.scene.w<=560));
      views=flows.map((flow,i)=>({flow,step:-1,stage:host.children[i].querySelector('.fl-stage'),bar:host.children[i].querySelector('.fl-phases')}));
      render();
    }
    playB.onclick=()=>playing?pause():play();
    back.onclick=toPrev;
    next.onclick=toNext;
    seekI.oninput=()=>{pause();const x=+seekI.value;seek(RM.matches?nextStop(x-2*EPS)??dur:x)};
    /* one key press moves one step; the pointer keeps the fine movement */
    seekI.onkeydown=e=>{const f={ArrowRight:toNext,ArrowUp:toNext,PageUp:toNext,ArrowLeft:toPrev,ArrowDown:toPrev,PageDown:toPrev,Home:()=>{pause();seek(0)},End:()=>{pause();seek(dur)}}[e.key];if(f&&!e.altKey&&!e.ctrlKey&&!e.metaKey){e.preventDefault();f()}};
    host.onclick=e=>{const b=e.target.closest('[data-phase]');if(!b)return;const f=views[[...host.children].indexOf(b.closest('.fl-view'))].flow,p=f.phases[b.dataset.phase];if(RM.matches){pause();seek(rest(f,p.first));return}seek(p.t0);play()};
    new IntersectionObserver(es=>{if(!es[es.length-1].isIntersecting)pause()}).observe(root);
    document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()});
    return {load,seek,step:toStep,play,pause,get t(){return t},get dur(){return dur},get playing(){return playing},get flows(){return views.map(v=>v.flow)},get flow(){return views[0]&&views[0].flow}};
  }
  return {CHIP:FULL.chip,scene,fromHops,fromTables,fromMsgs,fromWalk,parseMoves,rest,size,svg,player};
})();
