/* Flow figures: a packet or a message that moves between components.
   Authoritative copy: this file. tools/build.mjs inlines it into <script id="flow">.
   The pure half turns step data into a flow. flow.stateAt(t) gives the whole picture at clock position t, so play,
   drag and jumps always agree. The other half (Flow.svg, Flow.player) draws that picture and owns the clock.
   flow = {scene, dur, steps:[{i,t0,arrive,t1,comp}], phases:[{name,t0,t1,first,last,reached}], stop:null|{t,kind}, stateAt(t)}
   state = {step, phase, objects:[{id,x,y,opacity,bad,layers:[{id,text,net,k,hot}]}], active:[comp], rules:{comp:text}, trail:[{pts,net}]} */
const Flow=(()=>{
  const TRAVEL=0.9,WORK=1.1,CHIP=178,ROW=16,COL=190,PAD=10,LABEL=36;
  const lim=(x,a,b)=>Math.max(a,Math.min(b,x)),ease=u=>u<.5?2*u*u:1-2*(1-u)*(1-u),ramp=(t,a,b)=>b<=a?(t>=a?1:0):ease(lim((t-a)/(b-a),0,1));
  const boxH=rows=>LABEL+rows*ROW+8;
  const size=o=>({w:CHIP,h:o.layers.reduce((s,l)=>s+ROW*l.k,0)});
  const rest=(flow,i)=>i===flow.steps.length-1?flow.dur:flow.steps[i].t1-.01;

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
  function scene(dep,sc){
    const ovn=dep.startsWith('ovn'),nodes=new Set([...trace(dep,sc).hops,...trace(dep,sc,true).hops].map(h=>h.n)),ids=new Set([...nodes].map(compOf));
    const comps={},frames=[],links=[],hosts=['c1','gw','c2'].filter(h=>[...ids].some(i=>i.startsWith(h+'.')));
    const HN={c1:'Compute 01',c2:'Compute 02',gw:ovn?'Gateway chassis':'Network node'};
    const Y={top:40,int:40+boxH(3)+24};Y.low=Y.int+boxH(3)+24;Y.out=Y.low+boxH(5)+38;
    const box=(id,x,y,w,h,label,sub,o={})=>{comps[id]={x,y,w,h,label,sub,host:id.includes('.')?id.split('.')[0]:null,wide:false,lane:[x+w/2,y+LABEL+(h-LABEL-6)/2],...o}};
    const cols=hosts.map(h=>{const has=k=>ids.has(h+'.'+k);return {h,top:['vmA','vmS','vmP','vmB','vmC','router'].filter(has),low:['tun','ex'].filter(has)}});
    const widths=cols.map(c=>Math.max(c.top.length,c.low.length)*COL+PAD),side=ids.has('inet')||ids.has('H');
    const inner=widths.reduce((a,b)=>a+b,0)+(hosts.length-1)*24+(side?COL+14:0),w=Math.max(900,inner+20);
    let x=(w-inner)/2;
    cols.forEach((c,ci)=>{const h=c.h,hw=widths[ci],at=k=>x+PAD+k*COL,bw=COL-PAD;
      frames.push({x,y:8,w:hw,h:Y.low+boxH(5)+8-8,label:HN[h]});
      box(h+'.int',x+PAD,Y.int,hw-2*PAD,boxH(3),'br-int',ovn?'OVN flows':'local VLANs, firewall',{wide:true});
      c.top.forEach((k,i)=>{const id=h+'.'+k;
        if(k==='router'){const fip=dep==='ovsd'&&nodes.has(h+'.frt'),snat=dep==='ovsd'&&h==='gw';
          box(id,at(i),Y.top,bw,boxH(3),'Router R',ovn?'logical pipeline in br-int':fip?'qrouter + fip namespaces':snat?'snat namespace':'qrouter namespace')}
        else{const v=VM[k[2]==='S'?(sc==='near'?'C':'B'):k[2]];box(id,at(i),Y.top,bw,boxH(3),v[0],v[1])}
        links.push([[comps[id].lane[0],Y.top+boxH(3)],[comps[id].lane[0],Y.int]])});
      c.low.forEach((k,i)=>{const id=h+'.'+k,ex=k==='ex';
        box(id,at(ex?c.low.length-1:i),Y.low,bw,boxH(ex?3:5),ex?'br-ex · eth2':ovn?'Geneve port':'br-tun',ex?'physnet1':ovn?'TEP '+TEP[h]:'TEP '+TEP[h]);
        const lx=comps[id].lane[0];links.push([[lx,Y.int+boxH(3)],[lx,Y.low]],[[lx,Y.low+boxH(ex?3:5)],[lx,Y.out]])});
      x+=hw+24});
    if(ids.has('und')){const t=Object.entries(comps).filter(([k])=>k.endsWith('.tun')).map(([,c])=>c),x1=t[0].x,x2=t[t.length-1].x+t[t.length-1].w;
      box('und',x1,Y.out,x2-x1,boxH(5),'Underlay','physical switches and routers',{wide:true})}
    const ex=Object.entries(comps).find(([k])=>k.endsWith('.ex'));
    if(ex){const e=ex[1],up=ids.has('UP')?'UP':'fab',far=up==='UP'?'inet':'H',ox=e.x+COL+14;
      box(up,e.x,Y.out,e.w,boxH(3),up==='UP'?'UP · 203.0.113.1':'ToR switch',up==='UP'?'upstream router':'VLAN 120');
      box(far,ox,Y.out,e.w,boxH(3),far==='inet'?'Internet peer':'Host H',far==='inet'?'198.51.100.9':'10.120.0.77');
      links.push([[e.x+e.w,comps[up].lane[1]],[ox,comps[up].lane[1]]])}
    return {w,h:Y.out+boxH(ids.has('und')?5:3)+10,comps,frames,links,compOf};
  }

  /* ---------- packets: header layers and rules ---------- */
  const vlan=e=>{const m=/Local VLAN (\d+)/.exec(e||'');return m?'VLAN '+m[1]:/VID 120/.test(e||'')?'VID 120':null};
  function layersOf(h){
    const L=[],inner=/^(lan1|lan2|ext|vlan|dvr)$/.test(h.net)?h.net:null,tag=h.key?null:vlan(h.enc);
    if(h.outer)L.push({id:'outer',text:h.outer.split(' · ')[0],net:'tun'});
    if(h.key)L.push({id:'key',text:(h.enc==='Geneve'?'Geneve ':'VXLAN ')+h.key,net:'tun'});
    if(tag)L.push({id:'tag',text:tag==='VID 120'?'802.1Q VID 120':'local '+tag,net:'ctl'});
    L.push({id:'eth',text:h.eth,net:inner},{id:'ip',text:h.src+' → '+h.dst,net:inner});
    return L;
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
      const arrive=t+(paths[i]?TRAVEL:0);steps.push({i,t0:t,arrive,t1:arrive+WORK,comp:id});t=arrive+WORK});
    const dur=t,L=hops.map(h=>layersOf(h.h)),last=hops[hops.length-1],lastS=steps[steps.length-1];
    const stop=last.drop||last.gap?{t:lastS.arrive,kind:last.gap?'gap':'drop'}:null;
    const phases=phasesOf(hops).map(p=>({...p,t0:steps[p.first].t0,t1:steps[p.last].t1,reached:true}));
    if(stop)phasesOf(base).filter(p=>p.first>hops.length-1).forEach(p=>phases.push({...p,t0:dur,t1:dur,reached:false}));
    const netOf=i=>hops[i].net==='tun'||hops[i-1].net==='tun'?'tun':hops[i-1].net||'none';
    const rules=hops.map((h,i)=>ruleOf(i?hops[i-1].h:null,h.h,h));
    function layersAt(i,t){
      const s=steps[i],B=L[i];if(!i)return B.map(l=>({...l,k:1,hot:false}));
      const A=L[i-1],u=ramp(t,s.arrive,s.arrive+WORK/2),out=[];
      for(const id of ['outer','key','tag','eth','ip']){const a=A.find(l=>l.id===id),b=B.find(l=>l.id===id);if(!a&&!b)continue;
        const k=a&&b?1:b?u:1-u;if(k<=0)continue;const l=a&&(u<.5||!b)?a:b;out.push({...l,k,hot:u>0&&(!a||!b||a.text!==b.text)})}
      return out;
    }
    function stateAt(time){
      const t=lim(time,0,dur),i=at(steps,t),s=steps[i],trail=[];let [x,y]=pos[i];
      for(let j=1;j<i;j++)if(paths[j])trail.push({pts:paths[j],net:netOf(j)});
      if(paths[i]){const a=along(paths[i],ramp(t,s.t0,s.arrive));[x,y]=a.p;trail.push({pts:clean([...paths[i].slice(0,a.i+1),a.p]),net:netOf(i)})}
      const on=t>=s.arrive,bad=!!stop&&i===steps.length-1&&on;
      return {step:i,phase:phases.findIndex(p=>p.reached&&i>=p.first&&i<=p.last),objects:[{id:'packet',x,y,opacity:1,bad,layers:layersAt(i,t)}],
        active:on?[s.comp]:[],rules:on&&rules[i]?{[s.comp]:rules[i]}:{},trail};
    }
    return {scene:sc,dur,steps,phases,stop,stateAt};
  }
  return {CHIP,ROW,LABEL,scene,fromHops,rest,size};
})();
