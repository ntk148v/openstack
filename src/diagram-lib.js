/* Neutron diagram library.
   One renderer draws the logical topology, the physical wiring of each deployment,
   the control planes and sequence diagrams. Models are plain data, so each figure
   stays editable. trace() produces the packet walk that both the architecture
   figure and the packet explorer use.
   Authoritative copy: this file. tools/build.mjs inlines it into neutron.html. */
const NC={lan1:'#2563eb',lan2:'#0d8a5a',ext:'#7c3aed',tun:'#b06a00',vlan:'#d6336c',dvr:'#a21caf',ctl:'#475569',none:'#64748b'};
const NET_NAME={lan1:'LAN 1 · 10.10.1.0/24',lan2:'LAN 2 · 10.10.2.0/24',ext:'External flat · 203.0.113.0/24',tun:'Underlay · TEP network 192.0.2.0/24',vlan:'Provider VLAN 120 · 10.120.0.0/24',dvr:'DVR internal link (fpr ↔ rfp)'};
const xesc=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/"/g,'&quot;');

/* ---------- geometry ---------- */
function prepModel(m){
  if(m.E)return m;m.E={};m.adj={};
  for(const [a,b,o={}] of m.edges){
    if(!m.nodes[a]||!m.nodes[b])throw new Error('edge to missing node '+a+'|'+b);
    m.E[a+'|'+b]={a,b,...o};(m.adj[a]=m.adj[a]||[]).push(b);(m.adj[b]=m.adj[b]||[]).push(a);
  }
  for(const n of Object.values(m.nodes))if(n.t==='router'){n.w=n.h=2*(n.r||20)}
  return m;
}
function edgeOf(m,a,b){return m.E[a+'|'+b]||m.E[b+'|'+a]}
function bfs(m,u,v){
  if(u===v)return [u];
  const prev={[u]:null},q=[u];
  while(q.length){const x=q.shift();for(const y of m.adj[x]||[]){if(y in prev)continue;
    /* do not route through a VM or an endpoint unless it is the target */
    if(y!==v&&m.nodes[y].stop)continue;prev[y]=x;if(y===v){const p=[v];let c=x;while(c!==null){p.unshift(c);c=prev[c]}return p}q.push(y)}}
  return null;
}
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
function edgePts(m,a,b){
  const A=m.nodes[a],B=m.nodes[b],e=edgeOf(m,a,b);
  if(e&&e.pts)return e.a===a?e.pts:[...e.pts].reverse();
  if(A.t==='bar'&&B.t==='bar')throw new Error('bar-bar edge '+a+'|'+b);
  if(A.t==='bar'){const x=e&&e.x!=null?e.x:clamp(B.x,A.x1+5,A.x2-5);return [[x,A.y],[x,B.y+(B.y>A.y?-B.h/2:B.h/2)]]}
  if(B.t==='bar')return edgePts(m,b,a).reverse();
  const dx=B.x-A.x,dy=B.y-A.y;
  if(Math.abs(dy)<(A.h+B.h)/2-2){const s=Math.sign(dx)||1,ax=A.x+s*A.w/2,bx=B.x-s*B.w/2;
    if(Math.abs(dy)<1)return [[ax,A.y],[bx,B.y]];const mx=(ax+bx)/2;return [[ax,A.y],[mx,A.y],[mx,B.y],[bx,B.y]]}
  const s=Math.sign(dy),ay=A.y+s*A.h/2,by=B.y-s*B.h/2;
  if(Math.abs(dx)<1)return [[A.x,ay],[B.x,by]];
  const my=e&&e.my!=null?e.my:(ay+by)/2;return [[A.x,ay],[A.x,my],[B.x,my],[B.x,by]];
}
function polyOf(m,ids){
  /* consecutive segments meet on a bar (horizontal run) or inside a box (hidden) */
  const pts=[];for(let i=0;i<ids.length-1;i++)pts.push(...edgePts(m,ids[i],ids[i+1]));return pts;
}
const dOf=p=>p.map((q,i)=>(i?'L':'M')+q[0].toFixed(1)+' '+q[1].toFixed(1)).join('');

/* ---------- renderer ---------- */
function icon(t,col){
  if(t==='vm')return '<g stroke="'+col+'" fill="none" stroke-width="1.5"><rect x="-7" y="-6" width="14" height="10" rx="1.5"/><path d="M-4 7H4M0 4V7"/></g>';
  return '';
}
function nodeSVG(n,id,cls){
  const c=NC[n.net]||NC.none,x0=n.x-n.w/2,y0=n.y-n.h/2;let s='<g class="nd '+cls+'" data-node="'+id+'">';
  const two=n.sub!=null&&n.sub!=='';
  if(n.t==='bar'){
    s+='<rect x="'+n.x1+'" y="'+(n.y-4)+'" width="'+(n.x2-n.x1)+'" height="8" rx="4" fill="'+(n.net?c+'26':'#e2e8f0')+'" stroke="'+(n.net?c:'#94a3b8')+'" stroke-width="1"/>';
    s+='<text x="'+(n.lx??n.x1+2)+'" y="'+(n.y-9)+'" class="bl" fill="'+(n.net?c:'#334155')+'">'+xesc(n.label)+'</text>';
    if(n.sub)s+='<text x="'+(n.lx??n.x1+2)+'" y="'+(n.y+19)+'" class="bs">'+xesc(n.sub)+'</text>';
    return s+'</g>';
  }
  if(n.t==='router'){
    const r=n.w/2;s+='<circle cx="'+n.x+'" cy="'+n.y+'" r="'+r+'" fill="#fff" stroke="'+(n.net?c:'#334155')+'" stroke-width="2"/>';
    s+='<g transform="translate('+n.x+' '+n.y+')" stroke="#334155" stroke-width="1.6" fill="none" stroke-linecap="round"><path d="M-9 -3H6M3 -6L6 -3L3 0M9 4H-6M-3 1L-6 4L-3 7"/></g>';
    const right=n.lab!=='left',lx=n.x+(right?r+6:-r-6),an=right?'start':'end';
    s+='<text x="'+lx+'" y="'+(n.y-(n.sub?2:-4))+'" text-anchor="'+an+'" class="nl">'+xesc(n.label)+'</text>';
    if(n.sub)s+='<text x="'+lx+'" y="'+(n.y+12)+'" text-anchor="'+an+'" class="ns">'+xesc(n.sub)+'</text>';
    return s+'</g>';
  }
  if(n.t==='note'){
    s+='<rect x="'+x0+'" y="'+y0+'" width="'+n.w+'" height="'+n.h+'" rx="4" fill="#fffbeb" stroke="#d6a243" stroke-dasharray="4 3"/>';
    n.lines.forEach((l,i)=>{s+='<text x="'+(x0+8)+'" y="'+(y0+16+i*15)+'" class="'+(i?'ns mono':'nl')+'" text-anchor="start">'+xesc(l)+'</text>'});
    return s+'</g>';
  }
  const fill=n.t==='port'?(n.net?c+'1c':'#f1f5f9'):n.t==='nic'?'#fff':n.t==='cloud'?'#f8fafc':n.t==='proc'?'#f8fafc':'#fff';
  const stroke=n.t==='box'||n.t==='proc'?'#64748b':c;
  s+='<rect x="'+x0+'" y="'+y0+'" width="'+n.w+'" height="'+n.h+'" rx="'+(n.t==='cloud'?16:n.t==='port'?4:6)+'" fill="'+fill+'" stroke="'+stroke+'" stroke-width="'+(n.t==='vm'||n.t==='nic'?1.8:1.2)+'"'+(n.ghost||n.t==='cloud'?' stroke-dasharray="5 3"':'')+'/>';
  if(n.t==='vm')s+='<rect x="'+x0+'" y="'+y0+'" width="5" height="'+n.h+'" rx="2" fill="'+c+'"/>';
  const tx=n.x+(n.t==='vm'?3:0);
  const cl=n.t==='port'||n.t==='nic'?'pl':'nl';
  if(two){s+='<text x="'+tx+'" y="'+(n.y-2)+'" text-anchor="middle" class="'+cl+'">'+xesc(n.label)+'</text><text x="'+tx+'" y="'+(n.y+11)+'" text-anchor="middle" class="ns">'+xesc(n.sub)+'</text>'}
  else s+='<text x="'+tx+'" y="'+(n.y+4)+'" text-anchor="middle" class="'+cl+'">'+xesc(n.label)+'</text>';
  return s+'</g>';
}
/* route: [{n, net, gap, drop, title}] ; o: {id, at, title, desc, mute, planned} */
function topoSVG(m,o={}){
  prepModel(m);
  const id=o.id||'d',route=o.route||[],at=o.at==null?route.length-1:o.at,N=m.nodes;
  const legs=[],used=new Set(),usedE=new Set();
  route.forEach((h,i)=>{used.add(h.n);if(!i)return;const ids=bfs(m,route[i-1].n,h.n);
    if(!ids)throw new Error('no path '+route[i-1].n+' → '+h.n);
    ids.forEach(x=>used.add(x));for(let k=0;k<ids.length-1;k++)usedE.add([ids[k],ids[k+1]].sort().join('|'));
    let pts=ids.length>1?polyOf(m,ids):null;
    /* continue along a bar from the point where the previous leg reached it */
    const pv=legs[i-1];if(pts&&N[route[i-1].n].t==='bar'&&pv&&pv.pts)pts=[pv.pts[pv.pts.length-1],...pts];
    legs[i]={ids,pts}});
  if(o.focus){o.focus.forEach(x=>used.add(x));for(const e of Object.values(m.E))if(used.has(e.a)&&used.has(e.b))usedE.add([e.a,e.b].sort().join('|'))}
  const mute=o.mute!==false&&(route.length>0||!!o.focus);
  let s='<svg xmlns="http://www.w3.org/2000/svg" class="topo" viewBox="'+(o.viewBox||'0 0 '+m.w+' '+m.h)+'" role="img" aria-labelledby="'+id+'-t '+id+'-d"><title id="'+id+'-t">'+xesc(o.title||m.title||'Topology')+'</title><desc id="'+id+'-d">'+xesc(o.desc||m.desc||'')+'</desc>';
  s+='<defs>'+Object.entries({...NC,plan:'#94a3b8',drop:'#dc2626',cur:'#f59e0b'}).map(([k,c])=>'<marker id="'+id+'-ah-'+k+'" viewBox="0 0 10 10" refX="8.5" refY="5" markerUnits="userSpaceOnUse" markerWidth="11" markerHeight="11" orient="auto-start-reverse"><path d="M0 0L10 5L0 10Z" fill="'+c+'"/></marker>').join('')+'</defs>';
  /* groups: hosts, namespaces, zones */
  let late='';
  for(const g of m.groups||[]){
    const on=!mute||g.keep||Object.entries(N).some(([k,n])=>used.has(k)&&n.x>=g.x&&n.x<=g.x+g.w&&n.y>=g.y&&n.y<=g.y+g.h&&n.t!=='bar');
    s+='<g class="grp '+(g.cls||'host')+(on?'':' mut')+'"><rect x="'+g.x+'" y="'+g.y+'" width="'+g.w+'" height="'+g.h+'" rx="'+(g.cls==='ns'?6:10)+'"/></g>';
    /* labels are drawn after the links (see late), so no line crosses them */
    late+='<g class="grp lab'+(on?'':' mut')+'">';
    if(g.label)late+='<text x="'+(g.x+(g.cls==='ns'?6:10))+'" y="'+(g.y+(g.cls==='ns'?13:19))+'" class="'+(g.cls==='ns'?'gn':'gl')+'">'+xesc(g.label)+'</text>';
    if(g.sub)late+='<text x="'+(g.x+g.w-10)+'" y="'+(g.y+19)+'" class="gs" text-anchor="end">'+xesc(g.sub)+'</text>';
    late+='</g>';
  }
  /* bars first so links sit on top of them */
  for(const [k,n] of Object.entries(N))if(n.t==='bar'){const c=mute&&!used.has(k)?'mut':'',b=nodeSVG(n,k,c),i=b.indexOf('<text');
    if(i<0){s+=b;continue}s+=b.slice(0,i)+'</g>';late+='<g class="lab '+c+'">'+b.slice(i,-4)+'</g>'}
  /* static links */
  for(const e of Object.values(m.E)){
    const p=edgePts(m,e.a,e.b),on=!mute||usedE.has([e.a,e.b].sort().join('|'));
    const col=e.net?NC[e.net]:'#8a9bb0';
    if(e.jump)s+='<path d="'+dOf(p)+'" stroke="#fff" stroke-width="7" fill="none" class="'+(on?'':'mut')+'"/>';
    s+='<path d="'+dOf(p)+'" class="ln'+(on?'':' mut')+'" stroke="'+col+'" stroke-width="'+(e.w||1.4)+'" fill="none"'+(e.dash?' stroke-dasharray="'+(e.dash===true?'5 4':e.dash)+'"':'')+(e.arrow?' marker-end="url(#'+id+'-ah-'+(e.net||'plan')+')"':'')+'/>';
    for(const [end,other] of [[e.a,e.b],[e.b,e.a]])if(N[end].t==='bar'){const q=edgePts(m,end,other)[0];s+='<circle cx="'+q[0]+'" cy="'+q[1]+'" r="2.6" fill="'+(N[end].net?NC[N[end].net]:'#475569')+'" class="'+(on?'':'mut')+'"/>'}
    if(e.label){let best=0,bi=0;for(let i=0;i<p.length-1;i++){const L=Math.abs(p[i+1][0]-p[i][0])+Math.abs(p[i+1][1]-p[i][1]);if(L>best){best=L;bi=i}}
      const mx=(p[bi][0]+p[bi+1][0])/2+(e.lx||0),my=(p[bi][1]+p[bi+1][1])/2+(e.ly||0),vert=Math.abs(p[bi][0]-p[bi+1][0])<1;
      s+='<text x="'+(mx+(vert&&!e.lc?5:0))+'" y="'+(my+(vert?3:-4))+'" class="el'+(on?'':' mut')+'" text-anchor="'+(vert&&!e.lc?'start':'middle')+'">'+xesc(e.label)+'</text>'}
  }
  /* packet legs */
  const rm=o.reduced;
  legs.forEach((L,i)=>{if(!L||!L.pts)return;const h=route[i],done=i<=at,col=h.gap||h.drop&&i===at?'drop':(h.net==='tun'?'tun':(route[i-1].net||h.net||'plan'));
    const cls=i===at?'leg cur':done?'leg done':'leg plan';
    s+='<path d="'+dOf(L.pts)+'" class="'+cls+(h.gap?' gap':'')+'" stroke="'+(done?(NC[col]||'#dc2626'):'#94a3b8')+'" marker-end="url(#'+id+'-ah-'+(done?col:'plan')+')" data-leg="'+i+'"/>';
    if(h.gap&&done){const mp=L.pts[Math.floor(L.pts.length/2)],mq=L.pts[Math.floor(L.pts.length/2)-1]||mp;s+='<g class="gapmark"><rect x="'+((mp[0]+mq[0])/2-58)+'" y="'+((mp[1]+mq[1])/2-24)+'" width="116" height="17" rx="8"/><text x="'+((mp[0]+mq[0])/2)+'" y="'+((mp[1]+mq[1])/2-12)+'" text-anchor="middle">? loss somewhere here</text></g>'}
  });
  s+=late;
  /* nodes */
  for(const [k,n] of Object.entries(N))if(n.t!=='bar')s+=nodeSVG(n,k,mute&&!used.has(k)&&!n.keep?'mut':'');
  /* hop badges */
  const taken={};
  if(o.badges!==false)route.forEach((h,i)=>{const n=N[h.n];let x,y;
    if(n.t==='bar'){const L=legs[i];x=L&&L.pts?L.pts[L.pts.length-1][0]:(legs[i+1]&&legs[i+1].pts?legs[i+1].pts[0][0]:n.x1+20);y=n.y-13}
    else if(n.t==='router'){x=n.x-n.w/2;y=n.y-n.h/2}
    else{x=n.x+n.w/2-2;y=n.y-n.h/2-1}
    let key=Math.round(x/6)+','+Math.round(y/6);while(taken[key]){x+=19;key=Math.round(x/6)+','+Math.round(y/6)}taken[key]=1;
    const st=h.drop&&i<=at?'drop':i===at?'cur':i<at?'done':'plan';
    s+='<g class="badge '+st+'" data-hop="'+i+'" role="button" tabindex="0" aria-label="Hop '+(i+1)+': '+xesc(h.title||h.n)+'"><circle cx="'+x+'" cy="'+y+'" r="'+(st==='cur'?11:9)+'"'+(st==='done'?' data-net="'+(NC[h.net]?h.net:'')+'"':'')+'/><text x="'+x+'" y="'+(y+3.6)+'" text-anchor="middle">'+(st==='drop'?'✕':i+1)+'</text></g>';
  });
  /* moving packet on the current leg */
  if(legs[at]&&legs[at].pts&&!rm&&o.animate!==false){s+='<circle r="5" class="pkt"><animateMotion dur="0.9s" fill="freeze" path="'+dOf(legs[at].pts)+'"/></circle>'}
  return s+'</svg>';
}

/* ---------- models ---------- */
function logicalModel(){
  return {w:1000,h:486,title:'Logical topology of the lab',desc:'VM A 10.10.1.11 and VM B 10.10.1.22 attach to LAN 1. VM C 10.10.2.33 attaches to LAN 2. Router R has interface R1 10.10.1.1 on LAN 1, R2 10.10.2.1 on LAN 2 and external port 203.0.113.2 on the external flat network. Upstream router UP 203.0.113.1 connects to the Internet peer 198.51.100.9. Floating IP 203.0.113.42 maps to 10.10.1.11 by NAT on R. Separately, VM P 10.120.0.11 and physical host H 10.120.0.77 share provider VLAN 120.',
  nodes:{
    P:{t:'vm',x:96,y:50,w:120,h:38,label:'VM P',sub:'10.120.0.11',net:'vlan',stop:1},
    H:{t:'vm',x:256,y:50,w:150,h:38,label:'Host H (physical)',sub:'10.120.0.77',net:'vlan',stop:1},
    v120:{t:'bar',x1:30,x2:340,y:112,label:'Provider VLAN 120 · 10.120.0.0/24',sub:'No Neutron router. A physical gateway is outside this lab.',net:'vlan'},
    inet:{t:'cloud',x:880,y:42,w:180,h:42,label:'Internet peer',sub:'198.51.100.9',stop:1},
    UP:{t:'router',x:880,y:124,r:20,label:'UP · upstream router',sub:'203.0.113.1',lab:'left'},
    ext:{t:'bar',x1:420,x2:980,y:192,label:'External flat · 203.0.113.0/24',net:'ext'},
    Rx:{t:'port',x:560,y:232,w:150,h:22,label:'R ext · 203.0.113.2',net:'ext'},
    R:{t:'router',x:560,y:292,r:24,label:'Router R',sub:'one device, 3 interfaces',lab:'right'},
    nat:{t:'note',x:842,y:300,w:264,h:54,lines:['NAT on R · no extra guest NIC','SNAT 10.10.x.x → .2 + new port','FIP  203.0.113.42 ↔ 10.10.1.11'],keep:1},
    R1:{t:'port',x:420,y:350,w:120,h:22,label:'R1 · 10.10.1.1',net:'lan1'},
    R2:{t:'port',x:700,y:350,w:120,h:22,label:'R2 · 10.10.2.1',net:'lan2'},
    lan1:{t:'bar',x1:30,x2:470,y:404,label:'LAN 1 · 10.10.1.0/24',net:'lan1'},
    lan2:{t:'bar',x1:640,x2:980,y:404,label:'LAN 2 · 10.10.2.0/24',net:'lan2'},
    A:{t:'vm',x:130,y:456,w:130,h:38,label:'VM A',sub:'10.10.1.11',net:'lan1',stop:1},
    B:{t:'vm',x:310,y:456,w:130,h:38,label:'VM B',sub:'10.10.1.22',net:'lan1',stop:1},
    C:{t:'vm',x:800,y:456,w:130,h:38,label:'VM C',sub:'10.10.2.33',net:'lan2',stop:1},
  },
  edges:[['P','v120',{net:'vlan'}],['H','v120',{net:'vlan'}],['inet','UP',{label:'routed Internet'}],['UP','ext',{net:'ext',label:'.1'}],['Rx','ext',{net:'ext',label:'.2'}],['R','Rx',{net:'ext'}],
    ['R','R1',{net:'lan1'}],['R','R2',{net:'lan2'}],['R1','lan1',{net:'lan1',label:'.1'}],['R2','lan2',{net:'lan2',label:'.1'}],
    ['A','lan1',{net:'lan1',label:'.11'}],['B','lan1',{net:'lan1',label:'.22'}],['C','lan2',{net:'lan2',label:'.33'}],['nat','R',{dash:'2 3'}]]};
}
const TEP={c1:'192.0.2.11',c2:'192.0.2.12',gw:'192.0.2.20'};
/* dep: ovs | ovsd | ovn | ovnd ; slot: 'B' | 'C' | null (VM moved to compute 01) */
function physModel(dep,slot=null){
  const ovn=dep.startsWith('ovn'),dvr=dep==='ovsd',N={},E=[],G=[];
  const n=(id,o)=>{N[id]=o},e=(a,b,o={})=>E.push([a,b,o]);
  const hosts=[['c1',10,520,'Compute 01'],['gw',545,300,ovn?'Gateway chassis':'Network node'],['c2',860,330,'Compute 02']];
  for(const [h,x,w,l] of hosts)G.push({x,y:30,w,h:356,label:l,sub:'TEP '+TEP[h]});
  /* the three hosts share the same rows */
  const rows={vm:86,port:152,int:210,patch:241,br:274,tp:304,nic:344};
  const vm=(id,x,label,sub,net,o={})=>{n(id,{t:'vm',x,y:rows.vm,w:84,h:36,label,sub,net,stop:1,...o})};
  const tap=(id,x,label,net,host,o={})=>{n(id,{t:'port',x,y:rows.port,w:52,h:20,label,net,...o});e(id,host+'.int')};
  const S=slot==='B'?['VM B','10.10.1.22','lan1','tapB']:slot==='C'?['VM C','10.10.2.33','lan2','tapC']:['free slot','same-host cases',null,'tap'];
  vm('c1.A',56,'VM A','10.10.1.11','lan1');vm('c1.S',146,S[0],S[1],S[2],{ghost:!slot});vm('c1.P',236,'VM P','10.120.0.11','vlan');
  tap('c1.tA',56,'tapA','lan1','c1');tap('c1.tS',146,S[3],S[2],'c1',{ghost:!slot});tap('c1.tP',236,'tapP','vlan','c1');
  e('c1.A','c1.tA');e('c1.S','c1.tS');e('c1.P','c1.tP');
  const gb=slot==='B',gc=slot==='C';
  vm('c2.B',904,gb?'VM B moved':'VM B',gb?'now on compute 01':'10.10.1.22','lan1',{ghost:gb});vm('c2.C',994,gc?'VM C moved':'VM C',gc?'now on compute 01':'10.10.2.33','lan2',{ghost:gc});
  tap('c2.tB',904,'tapB','lan1','c2',{ghost:gb});tap('c2.tC',994,'tapC','lan2','c2',{ghost:gc});e('c2.B','c2.tB');e('c2.C','c2.tC');
  const geo={c1:{x1:22,x2:518,tun:[22,270],ex:[300,518],pt:146,px:400},gw:{x1:557,x2:833,tun:[557,700],ex:[716,833],pt:625,px:772},c2:{x1:872,x2:1178,tun:[872,1010],ex:[1040,1178],pt:940,px:1110}};
  for(const [h,g] of Object.entries(geo)){
    n(h+'.int',{t:'bar',x1:g.x1,x2:g.x2,y:rows.int,label:'br-int',lx:g.x2-48});
    n(h+'.ex',{t:'bar',x1:g.ex[0],x2:g.ex[1],y:rows.br,label:'br-ex',net:'ext',lx:g.ex[1]-40});
    n(h+'.px',{t:'port',x:g.px,y:rows.patch,w:130,h:18,label:ovn?'localnet patch pair':'int-br-ex ↔ phy-br-ex'});
    e(h+'.int',h+'.px');e(h+'.px',h+'.ex');
    n(h+'.e1',{t:'nic',x:g.pt,y:rows.nic,w:132,h:26,label:'eth1 · '+TEP[h],net:'tun'});
    n(h+'.e2',{t:'nic',x:g.px,y:rows.nic,w:112,h:26,label:'eth2 · physnet1',net:'ext'});
    e(h+'.ex',h+'.e2');
    if(ovn){
      n(h+'.gv',{t:'port',x:g.pt,y:rows.tp,w:120,h:20,label:'ovn-* Geneve ports',net:'tun'});
      e(h+'.int',h+'.gv');e(h+'.gv',h+'.e1',{label:'host IP route'});
    }else{
      n(h+'.pt',{t:'port',x:g.pt,y:rows.patch,w:130,h:18,label:'patch-int ↔ patch-tun'});
      n(h+'.tun',{t:'bar',x1:g.tun[0],x2:g.tun[1],y:rows.br,label:'br-tun',net:'tun',lx:g.tun[0]+2});
      n(h+'.vx',{t:'port',x:g.pt,y:rows.tp,w:120,h:20,label:'vxlan-* ports',net:'tun'});
      e(h+'.int',h+'.pt');e(h+'.pt',h+'.tun');e(h+'.tun',h+'.vx');e(h+'.vx',h+'.e1',{label:'host IP route'});
    }
  }
  /* routers and gateways */
  const ns=(id,x,w,label,y=50,h=136)=>G.push({x,y,w,h,label,cls:'ns'});
  const port=(id,x,label,net,host,y=rows.port,w=46)=>{n(id,{t:'port',x,y,w,h:20,label,net});if(host)e(id,host+'.int')};
  if(ovn){
    for(const [h,x,w,sub] of [['c1',405,180,'LS1 · LR · LS2 · ACL · NAT'],['gw',690,240,'LR gateway port (cr-lrp) · SNAT · FIP'],['c2',1112,128,'LS1 · LR · LS2 · ACL']]){
      n(h+'.pipe',{t:'proc',x,y:132,w,h:38,label:'OVN logical pipeline',sub});e(h+'.pipe',h+'.int',{dash:'2 3',label:'OpenFlow tables'});
    }
  }else{
    if(dvr){
      ns('c1.q',284,118,'qrouter (DVR)');n('c1.rt',{t:'proc',x:328,y:96,w:82,h:32,label:'route+NAT',sub:'kernel'});
      port('c1.qr1',306,'qr-1','lan1','c1');port('c1.qr2',362,'qr-2','lan2','c1');n('c1.rfp',{t:'port',x:390,y:96,w:28,h:18,label:'rfp',net:'dvr'});
      ns('c1.f',412,108,'fip namespace');n('c1.fpr',{t:'port',x:428,y:96,w:28,h:18,label:'fpr',net:'dvr'});
      n('c1.frt',{t:'proc',x:482,y:96,w:62,h:32,label:'route',sub:'proxy ARP'});port('c1.fg',482,'fg','ext','c1');
      e('c1.rt','c1.qr1');e('c1.rt','c1.qr2');e('c1.rt','c1.rfp');e('c1.rfp','c1.fpr',{net:'dvr'});e('c1.fpr','c1.frt');e('c1.frt','c1.fg');
      ns('c2.q',1044,138,'qrouter (DVR)');n('c2.rt',{t:'proc',x:1112,y:92,w:96,h:30,label:'route · NAT',sub:'kernel'});
      port('c2.qr1',1074,'qr-1','lan1','c2');port('c2.qr2',1150,'qr-2','lan2','c2');e('c2.rt','c2.qr1');e('c2.rt','c2.qr2');
      ns('gw.s',557,200,'snat namespace');n('gw.rt',{t:'proc',x:657,y:92,w:120,h:30,label:'route · SNAT',sub:'kernel + conntrack'});
      port('gw.sg1',587,'sg-1','lan1','gw');port('gw.sg2',643,'sg-2','lan2','gw');port('gw.qg',727,'qg','ext','gw');
      e('gw.rt','gw.sg1');e('gw.rt','gw.sg2');e('gw.rt','gw.qg');
      ns('gw.q',766,68,'qrouter');n('gw.qn',{t:'proc',x:800,y:112,w:56,h:30,label:'unused',sub:'dvr_snat'});
    }else{
      ns('gw.q',557,200,'qrouter namespace');n('gw.rt',{t:'proc',x:657,y:92,w:120,h:30,label:'route · NAT',sub:'kernel + conntrack'});
      port('gw.qr1',587,'qr-1','lan1','gw');port('gw.qr2',643,'qr-2','lan2','gw');port('gw.qg',727,'qg','ext','gw');
      e('gw.rt','gw.qr1');e('gw.rt','gw.qr2');e('gw.rt','gw.qg');
      ns('gw.d',766,68,'qdhcp');port('gw.dh',800,'tap','lan1','gw',rows.port,40);
    }
  }
  /* physical fabric */
  n('und',{t:'bar',x1:20,x2:1182,y:420,label:'Underlay · TEP 192.0.2.0/24 (routed)',net:'tun',lx:170});
  n('fab',{t:'bar',x1:20,x2:1182,y:470,label:'physnet1 trunk · flat + VLAN 120',lx:412});
  for(const h of ['c1','gw','c2']){e(h+'.e1','und',{net:'tun'});e(h+'.e2','fab',{jump:true})}
  n('H',{t:'vm',x:236,y:518,w:150,h:34,label:'Host H · 10.120.0.77',sub:'access port VLAN 120',net:'vlan',stop:1});
  n('UP',{t:'router',x:900,y:520,r:17,label:'UP · 203.0.113.1',sub:'upstream router',lab:'left',net:'ext'});
  n('inet',{t:'cloud',x:1092,y:520,w:156,h:36,label:'Internet peer',sub:'198.51.100.9',stop:1});
  e('H','fab',{net:'vlan',label:'VID 120 → untagged'});e('UP','fab',{net:'ext'});e('UP','inet');
  return {w:1200,h:550,nodes:N,edges:E,groups:G,
    title:{ovs:'ML2/OVS with a centralized router',ovsd:'ML2/OVS with DVR',ovn:'ML2/OVN with centralized floating IPs',ovnd:'ML2/OVN with distributed floating IPs'}[dep]+' · physical wiring',
    desc:'Compute 01, the '+(ovn?'gateway chassis':'network node')+' and compute 02 with their bridges, ports and namespaces, the routed underlay and the physnet1 trunk to UP and host H.'};
}
const FOCUS={all:[0,20,1200,530],c1:[2,22,536,372],gw:[537,22,316,372],c2:[852,22,346,372],fab:[0,380,1200,170]};

/* control planes (no packet ever follows these arrows) */
function ctlModel(kind){
  const N={},E=[],G=[],n=(i,o)=>{N[i]={t:'proc',w:150,h:38,...o}},e=(a,b,o={})=>E.push([a,b,{arrow:1,...o}]);
  if(kind==='ovs'){
    G.push({x:10,y:70,w:300,h:310,label:'Controller roles'},{x:330,y:70,w:330,h:310,label:'Network node'},{x:680,y:70,w:310,h:310,label:'Compute 01'});
    n('api',{x:190,y:130,label:'neutron-server',sub:'REST API · ML2 · L3 plugin'});n('db',{x:190,y:330,w:130,label:'MariaDB',sub:'desired state'});
    n('nova',{x:75,y:230,w:100,label:'nova-api',sub:'conductor'});
    n('l3',{x:410,y:130,w:130,label:'L3 agent',sub:'qrouter, NAT, qr/qg'});n('dhcp',{x:580,y:130,w:130,label:'DHCP agent',sub:'dnsmasq'});
    n('ag1',{x:410,y:240,w:130,label:'OVS agent',sub:'br-int / br-tun flows'});n('md',{x:580,y:240,w:130,label:'metadata agent',sub:'haproxy proxy'});
    n('db1',{x:410,y:335,w:130,label:'ovsdb-server',sub:'local OVSDB'});n('vs1',{x:580,y:335,w:130,label:'ovs-vswitchd',sub:'OpenFlow + datapath'});
    n('nc',{x:760,y:130,w:130,label:'nova-compute',sub:'os-vif · libvirt'});n('ag2',{x:910,y:130,w:130,label:'OVS agent',sub:'+ L3 agent in DVR'});
    n('db2',{x:760,y:335,w:130,label:'ovsdb-server',sub:'tapA iface-id'});n('vs2',{x:910,y:335,w:130,label:'ovs-vswitchd',sub:'OpenFlow + datapath'});
    N.mq={t:'bar',x1:20,x2:980,y:40,label:'RabbitMQ · oslo.messaging RPC (topics and fanout)',net:'ctl'};
    E.push(['api','mq',{net:'ctl',label:'RPC'}],['l3','mq',{net:'ctl'}],['dhcp','mq',{net:'ctl'}],['ag1','mq',{net:'ctl',pts:[[345,240],[337,240],[337,40]]}],['ag2','mq',{net:'ctl'}],['md','mq',{net:'ctl',dash:'2 3',pts:[[645,240],[653,240],[653,40]]}]);
    e('api','db',{label:'SQL'});e('nova','api',{label:'REST: create/bind port',pts:[[75,211],[75,130],[115,130]]});e('nc','db2',{label:'os-vif: add tapA',pts:[[740,149],[740,316]]});e('ag2','db2',{label:'OVSDB',pts:[[845,142],[835,142],[835,290],[790,290],[790,316]]});e('ag2','vs2',{label:'OpenFlow'});
    e('ag1','db1',{label:'OVSDB'});e('ag1','vs1',{label:'OpenFlow'});e('db1','vs1',{arrow:0,dash:'2 3'});e('db2','vs2',{arrow:0,dash:'2 3'});
    return {w:1000,h:390,nodes:N,edges:E,groups:G,title:'ML2/OVS control plane',desc:'neutron-server stores state in MariaDB and sends RPC over RabbitMQ to the L3, DHCP, metadata and OVS agents. Each OVS agent programs its local ovsdb-server and ovs-vswitchd. nova-compute plugs tapA into br-int with os-vif.'};
  }
  G.push({x:10,y:70,w:440,h:310,label:'Controller roles'},{x:470,y:70,w:210,h:310,label:'Gateway chassis'},{x:700,y:70,w:290,h:310,label:'Compute 01'});
  n('api',{x:110,y:130,w:170,label:'neutron-server',sub:'ML2/OVN driver · REST'});n('db',{x:90,y:330,w:120,label:'MariaDB',sub:'Neutron state'});
  n('nb',{x:330,y:130,w:150,label:'OVN NB DB',sub:'LS, LSP, LR, ACL, NAT'});n('nd',{x:330,y:230,w:150,label:'ovn-northd',sub:'logical flows'});n('sb',{x:330,y:330,w:150,label:'OVN SB DB',sub:'flows, bindings, chassis'});
  n('gc',{x:575,y:150,w:150,label:'ovn-controller',sub:'gateway role'});n('gd',{x:575,y:330,w:150,label:'ovsdb + vswitchd',sub:'br-int, br-ex'});
  n('cc',{x:770,y:150,w:120,label:'ovn-controller',sub:'claims pA'});n('meta',{x:915,y:150,w:130,label:'OVN metadata',sub:'agent · ovnmeta-*'});
  n('nc',{x:915,y:240,w:130,label:'nova-compute',sub:'os-vif · libvirt'});n('cd',{x:770,y:330,w:120,label:'ovsdb + vswitchd',sub:'iface-id=pA'});
  N.sbb={t:'bar',x1:20,x2:980,y:40,label:'OVN Southbound OVSDB connection (TCP 6642)',net:'ctl',lx:470};
  e('api','db',{label:'SQL',lc:1});e('api','nb',{label:'OVSDB 6641'});e('nb','nd',{});e('nd','sb',{label:'Logical_Flow, Port_Binding'});
  E.push(['sb','sbb',{net:'ctl',pts:[[405,330],[425,330],[425,40]]}],['gc','sbb',{net:'ctl'}],['cc','sbb',{net:'ctl'}],['meta','sbb',{net:'ctl',dash:'2 3'}],['api','sbb',{net:'ctl',dash:'2 3',label:'watch'}]);
  e('gc','gd',{label:'OVSDB + OpenFlow'});e('cc','cd',{label:'OVSDB + OpenFlow',ly:-48});e('nc','cd',{label:'os-vif: add tapA'});
  return {w:1000,h:390,nodes:N,edges:E,groups:G,title:'ML2/OVN control plane',desc:'neutron-server writes intent to the OVN Northbound database. ovn-northd compiles logical flows into the Southbound database. Each ovn-controller reads the Southbound database through the shared OVSDB connection, claims local ports and programs its local Open vSwitch.'};
}
/* native versus hybrid firewall wiring */
function fwModel(){
  const N={},E=[],G=[{x:10,y:24,w:300,h:250,label:'Native OVS firewall'},{x:330,y:24,w:360,h:250,label:'iptables_hybrid (upstream figures)'}];
  N.a={t:'vm',x:160,y:76,w:110,h:34,label:'VM A',sub:'eth0',net:'lan1'};N.ta={t:'port',x:160,y:142,w:60,h:20,label:'tapA',net:'lan1'};
  N.i={t:'bar',x1:24,x2:296,y:200,label:'br-int · SG = OpenFlow + conntrack zones',lx:26};
  N.b={t:'vm',x:420,y:76,w:110,h:34,label:'VM A',sub:'eth0',net:'lan1'};N.tb={t:'port',x:420,y:142,w:60,h:20,label:'tapA',net:'lan1'};
  N.q={t:'bar',x1:390,x2:600,y:166,label:'qbr · Linux bridge + iptables',net:'lan1',lx:470};
  N.qvb={t:'port',x:575,y:142,w:44,h:18,label:'qvb',net:'lan1'};N.qvo={t:'port',x:575,y:232,w:44,h:18,label:'qvo',net:'lan1'};
  N.j={t:'bar',x1:350,x2:676,y:206,label:'br-int · no SG flows',lx:352};
  E.push(['a','ta',{label:'virtio'}],['ta','i'],['b','tb',{label:'virtio'}],['tb','q'],['qvb','q'],['qvb','qvo',{label:'veth pair',pts:[[597,142],[640,142],[640,232],[597,232]]}],['qvo','j']);
  return {w:700,h:286,nodes:N,edges:E,groups:G,title:'Native versus hybrid security group wiring',desc:'With the native OVS firewall, tapA attaches directly to br-int and security groups are OpenFlow rules with conntrack. With iptables_hybrid, tapA attaches to the Linux bridge qbr, where iptables filters, and a veth pair qvb–qvo connects qbr to br-int.'};
}

/* sequence diagram: lanes, then messages [from,to,label,kind,par] ; kind: api|rpc|db|local|note */
function seqSVG(sq,id){
  const W=sq.w||1000,lw=(W-40)/sq.lanes.length,lx=i=>20+lw*(i+.5),top=54,step=sq.step||36,H=top+sq.msgs.length*step+20;
  let s='<svg xmlns="http://www.w3.org/2000/svg" class="seq" viewBox="0 0 '+W+' '+H+'" role="img" aria-labelledby="'+id+'-t '+id+'-d"><title id="'+id+'-t">'+xesc(sq.title)+'</title><desc id="'+id+'-d">'+xesc(sq.msgs.map((m,i)=>(i+1)+'. '+sq.lanes[m[0]]+(m[3]==='note'?': ':' → '+sq.lanes[m[1]]+': ')+m[2]).join(' '))+'</desc>';
  s+='<defs>'+['api','rpc','db','local','pkt'].map(k=>'<marker id="'+id+'-m-'+k+'" viewBox="0 0 10 10" refX="9" refY="5" markerUnits="userSpaceOnUse" markerWidth="9" markerHeight="9" orient="auto-start-reverse"><path d="M0 0L10 5L0 10Z" class="sm-'+k+'"/></marker>').join('')+'</defs>';
  sq.lanes.forEach((l,i)=>{s+='<rect x="'+(lx(i)-lw/2+4)+'" y="6" width="'+(lw-8)+'" height="30" rx="6" class="lane"/><text x="'+lx(i)+'" y="25" class="lanet">'+xesc(l)+'</text><path d="M'+lx(i)+' 36V'+(H-8)+'" class="life"/>'});
  sq.msgs.forEach(([a,b,label,kind='api',par],k)=>{const y=top+k*step+14;
    s+='<text x="12" y="'+(y+4)+'" class="sqn">'+(k+1)+'</text>';
    if(par)s+='<rect x="'+(Math.min(lx(a),lx(b))-lw/2+10)+'" y="'+(y-14)+'" width="'+(Math.abs(lx(b)-lx(a))+lw-20)+'" height="'+(step-4)+'" rx="4" class="par"/>';
    if(kind==='note'){const x1=lx(a)-lw/2+8,x2=lx(b)+lw/2-8;s+='<rect x="'+x1+'" y="'+(y-12)+'" width="'+(x2-x1)+'" height="22" rx="4" class="snote"/><text x="'+((x1+x2)/2)+'" y="'+(y+3)+'" class="sl">'+xesc(label)+'</text>';return}
    if(a===b){const L=a===sq.lanes.length-1,sg=L?-1:1;s+='<path d="M'+lx(a)+' '+(y-6)+'h'+(26*sg)+'v12h'+(-24*sg)+'" class="sm '+kind+'" marker-end="url(#'+id+'-m-'+kind+')"/><text x="'+(lx(a)+32*sg)+'" y="'+(y+4)+'" class="sl" style="text-anchor:'+(L?'end':'start')+'">'+xesc(label)+'</text>';return}
    const x1=lx(a),x2=lx(b);s+='<path d="M'+x1+' '+y+'H'+(x2+(x2>x1?-3:3))+'" class="sm '+kind+'" marker-end="url(#'+id+'-m-'+kind+')"/><text x="'+((x1+x2)/2)+'" y="'+(y-5)+'" class="sl">'+xesc(label)+'</text>';
  });
  return s+'</svg>';
}

/* ---------- packet walks ---------- */
const LV={c1:{lan1:17,lan2:18,ext:19,vlan:20},gw:{lan1:31,lan2:32,ext:33},c2:{lan1:42,lan2:43,ext:44}};
const DVRMAC={c1:'DVR-MAC-01',c2:'DVR-MAC-02',gw:'DVR-MAC-NN'};
const VNI={lan1:5001,lan2:5002},DPK={lan1:7,lan2:8,R:9,ext:10},PK={A:2,B:3,C:2,cr:3};
const IPS={A:'10.10.1.11',B:'10.10.1.22',C:'10.10.2.33',W:'198.51.100.9',E:'203.0.113.2',F:'203.0.113.42',P:'10.120.0.11',H:'10.120.0.77'};
function trace(dep,sc,reply=false,fault='none'){
  const ovn=dep.startsWith('ovn'),dvr=dep==='ovsd',dfip=dep==='ovnd',tcp=reply?'SYN-ACK':'SYN',udp=ovn?6081:4789;
  const slot=sc==='local'?'B':sc==='near'?'C':null;
  const vmN=v=>v==='A'?'c1.A':v==='P'?'c1.P':v===slot?'c1.S':'c2.'+v,hostOf=n=>n.split('.')[0];
  const lanOf=v=>v==='C'?'lan2':v==='P'?'vlan':'lan1',num=l=>l==='lan1'?1:2;
  const HN={c1:'Compute 01',c2:'Compute 02',gw:ovn?'Gateway chassis':'Network node',und:'Underlay fabric',fab:'Physical fabric',UP:'External',inet:'Internet',H:'Provider VLAN 120'};
  const hops=[];let h={},halt=false;
  function add(n,lg,title,desc,o={},patch={}){if(halt)return;h={...h,...patch};
    for(const k in h)if(h[k]==null)delete h[k];
    if(lg==='vlan')lg='v120';const hop={n,lg,title,desc,h:{...h},net:h.net,place:HN[hostOf(n)]||HN[n]||'',...o};hops.push(hop);if(o.drop||o.gap)halt=true}
  const drop=(n,lg,title,desc,check)=>add(n,lg,title,desc,{drop:true,check,obs:'The previous hop is the last confirmed observation.',fail:'This is the selected fault.'});
  const lastN=()=>hops.length?hops[hops.length-1].n:null;
  const fw=ovn?'OVN ACLs':'the native OVS firewall';
  /* ---- building blocks ---- */
  function send(v,gwMac){
    const n=vmN(v),x=hostOf(n),lan=lanOf(v),dstName=h.eth.split(' → ')[1];
    add(n,v,'VM '+v+' sends the '+tcp,
      (gwMac?'The destination '+h.dst+' is off-link, so the guest routing table selects its default gateway. The guest puts the gateway MAC ('+dstName+') in the frame. ':'The destination '+h.dst+' is on-link, so the guest puts the MAC of '+dstName+' in the frame. ')+'The guest resolved that MAC earlier with ARP. TTL starts at 64.',
      {obs:'Inside the guest or on '+(v==='A'?'tapA':'the tap')+': '+h.eth+', '+h.src+':'+h.sp+' → '+h.dst+':'+h.dp+', '+tcp+'.',check:'ip route get '+h.dst+' ; ip neigh show ; tcpdump -eni eth0 in the guest.',fail:'Wrong default route or stale neighbor entry in the guest. A guest firewall that drops the reply.'});
    add(x+'.int',lan,ovn?'br-int runs the ingress pipeline of '+(lan==='vlan'?'the provider switch':'LS'+num(lan)):'br-int classifies the frame from '+(v==='A'?'tapA':'tap'+v),
      ovn?'ovn-controller translated the logical flows into OpenFlow on br-int. Port security checks that the source MAC and IP belong to the port. The from-lport ACL '+(reply?'matches an established, related connection (ct.est).':'commits a new conntrack entry for this connection (allow-related).')+' The L2 lookup uses the MAC addresses from the Northbound database. OVN does not learn MAC addresses here.'
        :'The tap is an OpenFlow port on br-int. The native OVS firewall checks the source MAC and IP against the port and its allowed address pairs (anti-spoofing). It then evaluates the egress rules with conntrack: '+(reply?'the reply matches +est in the zone of the port.':'the SYN is +new and is committed.')+' The frame receives local VLAN '+LV[x][lan]+'. The NORMAL action uses the learned MAC table of that VLAN.',
      {},{enc:ovn?'Logical port '+v+' · in-port key '+(PK[v]||1):'Local VLAN '+LV[x][lan]+' (inside this host only)'});
  }
  function tunnel(x,y,lan,o={}){
    const lg=o.lg||lan,netAfter=o.net||lan;
    const key=ovn?(o.dp||DPK[lan]):VNI[lan];
    if(ovn){
      add(x+'.gv',lg,'Encapsulate in Geneve toward '+HN[y],'The output port is bound to '+HN[y]+' (Port_Binding.chassis). The tunnel to that chassis uses its Encap IP '+TEP[y]+'. The VNI carries the datapath key '+key+' ('+(o.dpName||'LS'+num(lan))+'). An OVN option carries the in-port and out-port keys, so the receiver skips the ingress pipeline.',
        {obs:'tcpdump -ni eth1 udp port 6081: VNI '+key+', option class 0x0102.',check:'ovn-sbctl --columns=logical_port,chassis find Port_Binding logical_port=<port UUID> ; ovn-sbctl list Encap',fail:'Port_Binding names the wrong chassis after a migration, or no tunnel exists to the remote chassis.'},
        {enc:'Geneve',key:'VNI '+key+(o.dpName?' · '+o.dpName:' · LS'+num(lan)),opt:'in-port '+(o.inK||PK.A)+' → out-port '+(o.outK||2)});
    }else{
      add(x+'.tun',lg,'br-tun maps local VLAN '+LV[x][lan]+' to VNI '+key,'The frame crosses the patch pair into br-tun. A unicast flow, installed by l2population, matches the destination MAC and selects the vxlan port to '+TEP[y]+'. br-tun strips local VLAN '+LV[x][lan]+' and sets tunnel ID '+key+'.'+(o.dvr?' DVR: br-tun also replaces the router source MAC with the unique DVR MAC of this host.':''),
        {obs:'ovs-ofctl dump-flows br-tun table=20 shows the unicast entry for the destination MAC.',check:'ovs-ofctl dump-flows br-tun table=20 ; table=22 (flooding) ; ovs-vsctl show for vxlan-* options:remote_ip',fail:'Missing l2population entry: the frame floods to all tunnels or is lost. Missing tunnel port to the remote TEP.'},
        {enc:'VXLAN',key:'VNI '+key,...(o.dvr?{eth:DVRMAC[x]+' → '+h.eth.split(' → ')[1]}:{})});
    }
    add('und',lg,'The underlay routes the outer packet '+TEP[x]+' → '+TEP[y],'The kernel routes the encapsulated packet out of eth1. Physical switches and routers use only the outer Ethernet and IP headers. The outer UDP source port is a hash of the inner flow, which spreads flows over ECMP paths. The inner TTL does not change.',
      {gap:fault==='tep',obs:'The same inner tuple at both eth1 captures. The outer TTL falls at each physical router. The inner TTL stays '+h.ttl+'.',check:'tcpdump -ni eth1 udp port '+udp+' on both hosts with the same inner filter. ping -M do -s 1472 '+TEP[y]+' from '+TEP[x]+'.',fail:'An underlay route, ACL or MTU problem. One ECMP member that drops traffic. When only the sender capture shows the packet, the loss is somewhere between the two observation points.'},
      {outer:TEP[x]+' → '+TEP[y]+' · UDP '+udp,net:'tun'});
    if(fault==='tep')return false;
    if(ovn){
      add(y+'.int',lg,'br-int on '+HN[y]+' receives the Geneve packet','The table 0 flows of ovn-controller match the tunnel port and load the datapath key and out-port key from the header. Only the egress pipeline of the logical switch runs here: the to-lport ACL and port security.',
        {rx:1},{outer:null,key:null,opt:null,enc:'Logical port '+(o.dst||'')+' (egress pipeline)',net:netAfter});
    }else{
      add(y+'.tun',lg,'br-tun maps VNI '+key+' to local VLAN '+LV[y][lan],'br-tun decapsulates the packet and maps tunnel ID '+key+' to the local VLAN of this host. The two hosts do not need the same local VLAN number. The frame crosses the patch pair to br-int.'+(o.dvr?' br-int then sees the DVR MAC of the sender and rewrites the source MAC back to the router interface MAC.':''),
        {obs:'ovs-ofctl dump-flows br-tun table=4 shows the tun_id → mod_vlan_vid flow and its packet counter.',check:'ovs-ofctl dump-flows br-tun table=4 ; ovs-ofctl dump-flows br-int | grep dl_vlan='+LV[y][lan],fail:'No flow for this VNI on this host: the agent has not wired the network here, or it wired the network after a restart without a resync.'},
        {outer:null,key:null,enc:'Local VLAN '+LV[y][lan],net:lan,...(o.dvr?{eth:(lan==='lan2'?'R2':'R1')+' → '+h.eth.split(' → ')[1]}:{})});
    }
    return true;
  }
  function deliver(v){
    const n=vmN(v),x=hostOf(n),lan=lanOf(v);
    if(fault==='sg'&&!reply){drop(x+'.int',lan,'Dropped by the ingress security group of '+v,'No rule allows this new TCP SYN to port '+h.dp+' from '+h.src+'. The frame stops in br-int before the tap. The guest never sees it.','Check every security group on the port of '+v+', the real source IP after NAT, the address family and port '+h.dp+'. '+(ovn?'ovn-trace shows the ACL that drops the packet.':'ovs-ofctl dump-flows br-int table=82 shows the drop counters.'));return}
    const last=hops[hops.length-1];
    if(!(last&&last.n===x+'.int'&&last.rx))add(x+'.int',lan,'br-int applies the ingress policy of '+v,
      reply?'The SYN-ACK matches the conntrack entry of the connection (+est). A stateless policy would need an explicit rule for this reply tuple.':(ovn?'The to-lport ACL':fw)+' allows TCP port '+h.dp+' for '+v+' and commits the connection.',
      {},{enc:ovn?'Logical port '+v:'Local VLAN '+(LV[x][lan])});
    add(n,v,'VM '+v+' receives the '+tcp,reply?'The client sees the expected reply tuple. The final ACK completes the handshake.':'The SYN reaches the guest. If a service listens and the guest firewall allows it, the guest sends a SYN-ACK. Select Reply to follow it.',
      {obs:'tcpdump in '+v+' shows '+h.src+':'+h.sp+' → '+h.dst+':'+h.dp+'. ss -tan shows the socket state.',check:'ss -ltn in the guest; guest firewall counters.',fail:'No listener (the guest sends RST), or a guest firewall drops the packet.'},{enc:'Untagged · virtio',net:lan});
  }
  function nsRoute(x,inL,outL,dstVm){
    const qi=x+'.qr'+num(inL),qo=x+'.qr'+num(outL),R='R'+num(outL);
    add(qi,'R'+num(inL),'qr-'+num(inL)+' delivers the frame into the qrouter namespace','qr-'+num(inL)+' is an OVS internal port on br-int, moved into the router namespace. The destination MAC is the router MAC of LAN '+num(inL)+', so the kernel accepts the frame for IP processing.',
      {obs:'ip netns exec qrouter-<id> tcpdump -eni qr-'+num(inL)+'…',check:'ip netns exec qrouter-<id> ip -br addr',fail:'The interface is missing or down in the namespace. The L3 agent did not finish its sync.'},{enc:'qr-'+num(inL)+' (kernel)'});
    add(x+'.rt','R','The kernel routes from LAN '+num(inL)+' to LAN '+num(outL),'The connected route '+(outL==='lan1'?'10.10.1.0/24 dev qr-1':'10.10.2.0/24 dev qr-2')+' matches. The kernel decrements the TTL and uses the neighbor entry of '+dstVm+' to build a new Ethernet header. The source and destination IP addresses and ports do not change.'+(dvr?' In DVR, the L3 agent installs permanent neighbor entries for the ports of the subnet, so the router does not flood ARP across hosts.':''),
      {obs:'ip netns exec qrouter-<id> ip route get '+h.dst,check:'ip netns exec qrouter-<id> ip neigh ; conntrack -L in the namespace',fail:'Missing connected route, or a FAILED neighbor entry for '+dstVm+'.'},{ttl:h.ttl-1,eth:R+' → '+dstVm,net:outL});
    add(qo,R,'qr-'+num(outL)+' transmits onto LAN '+num(outL),'The routed frame leaves through the second router interface and re-enters br-int with local VLAN '+LV[x][outL]+'.',{},{enc:'Local VLAN '+LV[x][outL]});
  }
  function ovnRoute(x,dstVm,remote){
    add(x+'.pipe','R','The logical router runs on '+HN[x],'The egress pipeline of LS1 hands the packet to router port R1. lr_in_ip_routing matches 10.10.2.0/24 and selects R2. The pipeline decrements the TTL. lr_in_arp_resolve takes the MAC of '+dstVm+' from the Northbound database. The ingress pipeline of LS2 then selects the port of '+dstVm+(remote?', which is bound on compute 02.':', which is bound on this chassis.')+' All three datapaths run in br-int on the sending host.',
      {obs:'ovn-trace shows the LS1 → LR → LS2 stages. ovs-appctl ofproto/trace br-int shows the same decision in OpenFlow tables.',check:'ovn-trace --summary \'inport=="A" && eth.src==… && ip4.dst==10.10.2.33 && tcp.dst==443\'',fail:'The router port or route is missing in the NB database, or the logical flows did not reach this chassis.'},
      {ttl:h.ttl-1,eth:'R2 → '+dstVm,net:'lan2',enc:'Datapath LS2'});
  }
  /* external legs, by deployment */
  function outToUP(pub,port,isF){
    /* packet from A towards the Internet; returns false if dropped */
    const ct=(isF?'1:1 ':'PAT ')+'10.10.1.11:'+h.sp+' ⇄ '+pub+':'+port;
    if(ovn){
      const local=dfip&&isF;
      add('c1.pipe','R','The logical router routes towards UP'+(local?' and applies the FIP locally':''),'lr_in_ip_routing matches the default route via 203.0.113.1 and decrements the TTL.'+(local?' The FIP NAT row names logical port A and an external MAC, so this chassis applies dnat_and_snat itself and sends from its own localnet port.':' The external router port is a distributed gateway port. lr_in_gw_redirect sends the packet to the chassisredirect port (cr-lrp) on the gateway chassis, where the NAT stages run.'),
        {check:'ovn-nbctl lr-nat-list R ; ovn-nbctl lrp-get-gateway-chassis lrp-ext',fail:local?'The NAT row has no logical_port or external_mac, so the FIP is centralized.':'No gateway chassis is bound for the router port.'},
        local?{ttl:h.ttl-1,eth:'FIP-MAC → UP',src:pub,sp:port,net:'ext',enc:'Datapath LR',ct:'Compute 01 conntrack · '+ct}:{ttl:h.ttl-1,eth:'Rx → UP',net:'ext',enc:'Datapath LR'});
      if(!local){
        if(!tunnel('c1','gw','lan1',{dp:DPK.R,dpName:'LR',inK:1,outK:PK.cr,dst:'cr-lrp',lg:'Rx',net:'ext'}))return false;
        add('gw.pipe','Rx','The gateway chassis applies '+(isF?'dnat_and_snat':'SNAT'),'The router egress pipeline runs on the chassis that hosts cr-lrp. lr_out_snat rewrites the source to '+pub+(isF?'.':' and conntrack chooses a free source port (62001 here).'),
          {obs:'ovs-appctl dpctl/dump-conntrack | grep '+pub,check:'ovn-sbctl find Port_Binding logical_port=cr-lrp-<id> → chassis',fail:'The NAT entry is missing, or traffic reaches a gateway that is not the active one.'},
          {src:pub,sp:port,ct:'Gateway conntrack · '+ct,enc:'Datapath LR'});
      }
      const x=local?'c1':'gw';
      if(fault==='uplink'){drop(x+'.e2','ext','The external uplink of '+HN[x]+' is down','The localnet port maps physnet1 to br-ex, but eth2 has no carrier. Overlay traffic on eth1 is still healthy.','ip link show eth2 ; ovs-vsctl get open . external-ids:ovn-bridge-mappings');return false}
      add(x+'.e2','ext','The localnet port sends the frame out of eth2','The external logical switch has a localnet port. It maps to physnet1, which ovn-bridge-mappings ties to br-ex. The frame leaves untagged on the flat network.',{},{enc:'Untagged · flat'});
      return true;
    }
    if(dvr&&isF){
      add('c1.qr1','R1','qr-1 receives the frame in the local DVR router','Every compute with a port on the router has a qrouter namespace with the same R1 MAC and IP. The local copy answers.',{},{enc:'qr-1 (kernel)'});
      add('c1.rt','R','Policy routing selects the FIP path','An ip rule matches source 10.10.1.11 and selects a FIP route table. Its default route points to fpr through rfp. iptables SNAT changes the source to '+pub+'. The TTL falls once.',{check:'ip netns exec qrouter-<id> ip rule ; ip route show table <n> ; iptables -t nat -S',fail:'Missing ip rule for the FIP after an agent restart.'},{ttl:h.ttl-1,src:pub,sp:port,net:'dvr',eth:'rfp → fpr',ct:'Compute 01 qrouter conntrack · '+ct,enc:'veth · 169.254.x.x/31'});
      add('c1.rfp','Rx','rfp → fpr crosses into the fip namespace','A veth pair with a link-local /31 on each end joins the router namespace and the fip namespace on this host.',{},{});
      add('c1.frt','Rx','The fip namespace routes to UP','The fip namespace owns fg on the external network. It routes towards 203.0.113.1, so the TTL falls again.',{},{ttl:h.ttl-1,eth:'fg → UP',net:'ext',enc:'fip namespace'});
      add('c1.fg','ext','fg transmits on the external network','fg is an OVS internal port on br-int. br-int sends the frame through the int-br-ex patch to br-ex with the local VLAN of the external network.',{},{enc:'Local VLAN '+LV.c1.ext});
    }else{
      const sgP=dvr?'gw.sg1':'gw.qr1';
      if(dvr){
        add('c1.qr1','R1','qr-1 receives the frame in the local DVR router','The local router answers for R1. This port has no floating IP, so it needs the central SNAT namespace.');
        add('c1.rt','R','The DVR router routes to the SNAT port','An ip rule selects a table whose default route is the sg-1 address (10.10.1.5 here) on LAN 1. The kernel decrements the TTL and addresses the frame to the MAC of sg-1.',{check:'ip netns exec qrouter-<id> ip rule ; ip route show table <n>',fail:'No route to the SNAT port after the SNAT service moved.'},{ttl:h.ttl-1,eth:'R1 → SG1'});
        add('c1.qr1','R1','qr-1 sends the frame back onto LAN 1','The next hop is on LAN 1, so the frame leaves through the same interface it arrived on.',{},{enc:'Local VLAN '+LV.c1.lan1});
        if(!tunnel('c1','gw','lan1',{dvr:1}))return false;
      }else{if(!tunnel('c1','gw','lan1'))return false}
      add(sgP,dvr?'R1':'R1',(dvr?'sg-1':'qr-1')+' receives the frame on the '+(dvr?'network node':'network node'),dvr?'sg-1 is the LAN 1 port of the snat namespace. The DVR MAC was rewritten in br-int, so the namespace sees an ordinary frame.':'The qrouter namespace on the network node is the only router instance.',{},{enc:(dvr?'sg-1':'qr-1')+' (kernel)'});
      add('gw.rt','R',(isF?'DNAT/SNAT':'SNAT')+' and route on the network node','The default route points to 203.0.113.1 through qg. iptables in the nat table changes the source to '+pub+(isF?' (the floating IP).':'. Conntrack records the original source port 51000 and selects 62001.')+' The TTL falls by one.',
        {obs:'ip netns exec '+(dvr?'snat':'qrouter')+'-<id> conntrack -L -p tcp --dport 443',check:'iptables -t nat -S inside the namespace ; conntrack -L',fail:'SNAT port exhaustion or a lost conntrack table after failover.'},
        {ttl:h.ttl-1,eth:'qg → UP',src:pub,sp:port,net:'ext',ct:'Network node conntrack · '+ct,enc:'Kernel'});
      add('gw.qg','Rx','qg transmits on the external network','qg is an OVS internal port on br-int with 203.0.113.2'+(isF?' and the floating IP as /32 addresses.':'.')+' br-int sends the frame through the patch pair to br-ex.',{},{enc:'Local VLAN '+LV.gw.ext});
    }
    const x=dvr&&isF?'c1':'gw';
    if(fault==='uplink'){drop(x+'.e2','ext','The external uplink of '+HN[x]+' is down','br-ex strips the local VLAN, but eth2 has no carrier. Tunnel traffic on eth1 can remain healthy.','ip link show eth2 ; ovs-vsctl list-ports br-ex ; bridge_mappings in the agent configuration');return false}
    add(x+'.e2','ext','br-ex sends the frame untagged out of eth2','phy-br-ex flows strip local VLAN '+LV[x].ext+' because the external network is flat.',{},{enc:'Untagged · flat'});
    return true;
  }
  function inFromUP(pub,port,isF){
    const aPort=sc==='in'?443:51000,ct=(isF?'1:1 ':'PAT ')+'10.10.1.11:'+aPort+' ⇄ '+pub+':'+port;
    const local=(dfip||dvr)&&isF,x=local?'c1':'gw';
    add('UP','ext','UP resolves '+pub+' and forwards the frame',local?(ovn?'ovn-controller on compute 01 answers ARP for the FIP with its external MAC and sends gratuitous ARP. UP forwards to that MAC.':'The fip namespace on compute 01 answers ARP for the FIP (proxy ARP on fg). UP forwards to the fg MAC.'):'The '+(ovn?'gateway chassis':'network node')+' answers ARP for '+pub+'. UP decrements the TTL and forwards to that MAC.',
      {obs:'The ARP table of UP maps '+pub+' to the expected MAC.',check:'On UP: show arp '+pub+'. After a move or failover, look for gratuitous ARP.',fail:'A stale ARP entry on UP points to the old owner of the address.'},{ttl:h.ttl-1,eth:'UP → '+(local?(ovn?'FIP-MAC':'fg'):(ovn?'Rx':'qg')),net:'ext',enc:'Untagged · flat'});
    if(fault==='uplink'){drop(x+'.e2','ext','The external uplink of '+HN[x]+' is down','UP sends the frame, but the link to eth2 of '+HN[x]+' has no carrier. Internal traffic can remain healthy.','ip link show eth2 on '+HN[x]+' ; switch port status');return false}
    add(x+'.e2','ext','eth2 on '+HN[x]+' receives the frame',(ovn?'br-ex passes the frame through the localnet patch to br-int.':'br-ex tags the frame with local VLAN '+LV[x].ext+' and passes it through phy-br-ex to br-int.'),{},{enc:ovn?'Localnet · physnet1':'Local VLAN '+LV[x].ext});
    if(ovn){
      if(fault==='ct'){drop(x+'.pipe','R','No reverse NAT mapping','The reply reached '+pub+':'+port+', but conntrack on '+HN[x]+' has no entry for it. The gateway cannot restore 10.10.1.11:51000.','ovs-appctl dpctl/dump-conntrack | grep '+port+' ; check for a gateway failover. Conntrack is not synchronized between gateway chassis.');return false}
      add(x+'.pipe','R',(isF?'DNAT':'Un-SNAT')+' and route on '+HN[x],(isF?'lr_in_dnat translates '+pub+' to 10.10.1.11.':'lr_in_unsnat finds the conntrack entry of the connection and restores 10.10.1.11:51000.')+' The router routes to LS1, decrements the TTL and resolves the MAC of A. The LS1 ingress pipeline selects port A'+(local?' on this chassis.':', which is bound on compute 01.'),
        {obs:'ovs-appctl dpctl/dump-conntrack shows both tuples.',check:'ovn-nbctl lr-nat-list R ; ovn-trace from the localnet port',fail:isF?'No NAT row for the FIP.':'Conntrack lost the entry, so un-SNAT fails.'},
        {dst:IPS.A,dp:aPort,ttl:h.ttl-1,eth:'R1 → A',net:'lan1',ct:(local?'Compute 01':'Gateway')+' conntrack · '+ct,enc:'Datapath LS1'});
      if(!local&&!tunnel('gw','c1','lan1',{inK:1,outK:PK.A,dst:'A'}))return false;
      return true;
    }
    if(local){
      add('c1.fg','ext','fg receives the frame in the fip namespace','fg is an OVS internal port on br-int. br-int removes local VLAN '+LV.c1.ext+'. The fip namespace answered ARP for the FIP.',{},{enc:'fip namespace'});
      add('c1.frt','Rx','The fip namespace routes to the router namespace','A host route for the FIP points to the rfp end of the veth pair. The TTL falls once.',{},{ttl:h.ttl-1,net:'dvr',eth:'fpr → rfp',enc:'veth · 169.254.x.x/31'});
      add('c1.rfp','Rx','rfp delivers the packet to the DVR router','The router namespace owns the FIP for NAT purposes.',{},{});
      add('c1.rt','R','DNAT and route in the DVR router','iptables DNAT translates '+pub+' to 10.10.1.11. The kernel routes to qr-1, decrements the TTL again and writes the MAC of A.',{check:'ip netns exec qrouter-<id> iptables -t nat -S | grep '+pub,fail:'The DNAT rule is missing on this host after migration.'},{dst:IPS.A,dp:aPort,ttl:h.ttl-1,eth:'R1 → A',net:'lan1',ct:'Compute 01 qrouter conntrack · '+ct,enc:'Kernel'});
      add('c1.qr1','R1','qr-1 transmits onto LAN 1','The frame re-enters br-int with local VLAN '+LV.c1.lan1+'.',{},{enc:'Local VLAN '+LV.c1.lan1});
      return true;
    }
    add('gw.qg','Rx','qg receives the frame in the '+(dvr?'snat':'qrouter')+' namespace','qg owns '+pub+'. br-int delivers the frame by MAC with local VLAN '+LV.gw.ext+'.',{},{enc:'qg (kernel)'});
    if(fault==='ct'){drop('gw.rt','R','No reverse NAT mapping','The reply reached '+pub+':'+port+', but conntrack in the namespace has no entry. Without it, the kernel cannot restore 10.10.1.11:51000.','ip netns exec '+(dvr?'snat':'qrouter')+'-<id> conntrack -L -p tcp --dport '+port+' ; check for an L3 HA failover without conntrackd.');return false}
    add('gw.rt','R',isF?'DNAT and route on the network node':'Un-SNAT and route on the network node',(isF?'iptables DNAT translates '+pub+' to 10.10.1.11.':'Conntrack matches the reply tuple and restores the destination 10.10.1.11:51000.')+' The kernel routes to LAN 1 and decrements the TTL.',{obs:'conntrack -L in the namespace shows the original and reply tuples.',check:'ip netns exec '+(dvr?'snat':'qrouter')+'-<id> conntrack -L',fail:'Lost conntrack state after a failover.'},
      {dst:IPS.A,dp:aPort,ttl:h.ttl-1,eth:(dvr?'SG1':'R1')+' → A',net:'lan1',ct:'Network node conntrack · '+ct,enc:'Kernel'});
    add(dvr?'gw.sg1':'gw.qr1','R1',(dvr?'sg-1':'qr-1')+' transmits onto LAN 1',dvr?'The snat namespace owns sg-1 on LAN 1. It sends directly to A, without the DVR router on compute 01. The return path is not the mirror of the request path.':'The routed frame re-enters br-int with local VLAN '+LV.gw.lan1+'.',{},{enc:'Local VLAN '+LV.gw.lan1});
    if(!tunnel('gw','c1','lan1'))return false;
    return true;
  }

  /* ---- scenarios ---- */
  let meaning='';
  if(sc==='provider'){
    if(!reply){
      h={eth:'P → H',src:IPS.P,sp:51000,dst:IPS.H,dp:443,ttl:64,net:'vlan'};send('P');
      add('c1.ex','vlan',ovn?'The localnet port tags VLAN 120':'br-ex rewrites the local VLAN to VID 120',ovn?'The provider logical switch has a localnet port with tag 120. The frame crosses the localnet patch into br-ex with VLAN 120.':'The frame crosses int-br-ex → phy-br-ex. A br-ex flow rewrites local VLAN '+LV.c1.vlan+' to provider VID 120.',{check:ovn?'ovn-nbctl show (localnet port, tag 120) ; ovs-vsctl get open . external-ids:ovn-bridge-mappings':'ovs-ofctl dump-flows br-ex | grep mod_vlan_vid:120',fail:'Wrong bridge mapping or VLAN translation.'},{enc:'802.1Q VID 120'});
      add('c1.e2','vlan','eth2 sends the tagged frame to the ToR','The frame leaves on the trunk with VID 120. No overlay and no Neutron router are involved.',{},{});
      if(fault==='vlan'){drop('fab','vlan','The ToR trunk does not allow VLAN 120','eth2 sent the tagged frame, but the switch port does not carry VLAN 120. The link can show carrier and other VLANs can work.','Compare the allowed VLAN list on the ToR port with the segmentation ID 120 of the network.');}
      else{add('fab','vlan','The ToR switches within VLAN 120','The ToR looks up the MAC of H in VLAN 120 and removes the tag on the access port.',{},{enc:'Untagged access port'});
        add('H','H','Host H receives the SYN','The MAC addresses, IP addresses and TTL are unchanged. Both ends are on one broadcast domain.',{obs:'tcpdump on H shows 10.120.0.11 → 10.120.0.77.'},{})}
    }else{
      h={eth:'H → P',src:IPS.H,sp:443,dst:IPS.P,dp:51000,ttl:64,net:'vlan',enc:'Untagged access port'};
      add('H','H','Host H sends the SYN-ACK','H sends an untagged frame on its access port.',{});
      if(fault==='vlan'){drop('fab','vlan','The ToR trunk does not allow VLAN 120','The ToR cannot forward VLAN 120 to the compute trunk.','Compare the allowed VLAN list on both ends of the trunk.')}
      else{add('fab','vlan','The ToR tags VID 120 towards compute 01','The switch learned the MAC of P on the trunk port.',{},{enc:'802.1Q VID 120'});
        add('c1.e2','vlan','eth2 receives VID 120','The frame enters br-ex.',{},{});
        add('c1.ex','vlan',ovn?'The localnet port removes VLAN 120':'br-ex rewrites VID 120 to the local VLAN','The frame crosses the patch pair to br-int.',{},{enc:ovn?'Localnet':'Local VLAN '+LV.c1.vlan});deliver('P')}
    }
    meaning='P and H share provider VLAN 120. The frame crosses an 802.1Q trunk without an overlay and without a Neutron router. The TTL never changes.';
  }else if(['local','remote','route','near'].includes(sc)){
    const r=sc==='route'||sc==='near',same=!!slot;
    const s=reply?(r?'C':'B'):'A',d=reply?'A':(r?'C':'B'),inL=lanOf(s),outL=lanOf(d);
    h={eth:s+' → '+(r?'R'+num(inL):d),src:IPS[s],sp:reply?443:51000,dst:IPS[d],dp:reply?51000:443,ttl:64,net:inL};
    send(s,r);
    const xs=hostOf(vmN(s)),xd=hostOf(vmN(d));
    let ok=true;
    if(!r){ if(xs!==xd)ok=tunnel(xs,xd,inL,{dst:d,inK:PK[s],outK:PK[d]}); }
    else if(ovn){ovnRoute(xs,d,xs!==xd);if(xs!==xd)ok=tunnel(xs,xd,outL,{dst:d,inK:1,outK:PK[d]})}
    else if(dvr){nsRoute(xs,inL,outL,d);if(xs!==xd)ok=tunnel(xs,xd,outL,{dvr:1,dst:d})}
    else{ok=tunnel(xs,'gw',inL);if(ok){nsRoute('gw',inL,outL,d);ok=tunnel('gw',xd,outL)}}
    if(ok)deliver(d);
    meaning=!r?(same?'Same broadcast domain and same host. br-int switches the frame locally. No router, no tunnel and no physical link.':'One tunnel carries the original frame. Both MAC addresses, both IP addresses and the inner TTL survive the underlay.')
      :dep==='ovs'?(same?'Both guests are on compute 01, but the only router is on the network node. The packet uses two tunnel legs, and the router changes the inner MAC and TTL.':'Two tunnel legs: compute → network node on LAN '+num(inL)+', then network node → compute on LAN '+num(outL)+'.')
      :(same?'Both guests and the routing decision are local. The router still changes the Ethernet header and the TTL.':'The sending compute routes before the tunnel. The tunnel carries LAN '+num(outL)+'. In the reply the other compute routes, so the network inside the tunnel changes.');
  }else{
    const isF=sc!=='snat',pub=isF?IPS.F:IPS.E,fromWeb=(sc==='in')!==reply;
    const pPort=sc==='snat'?62001:sc==='in'?443:51000;
    if(!fromWeb){
      /* A sends: request of out/snat, reply of in */
      h={eth:'A → R1',src:IPS.A,sp:sc==='in'?443:51000,dst:IPS.W,dp:sc==='in'?51000:443,ttl:64,net:'lan1',};
      send('A',true);
      if(outToUP(pub,pPort,isF)){
        add('UP','ext','UP receives the translated frame','UP routes '+IPS.W+' onward. The Internet peer sees the source '+pub+':'+pPort+'.',{obs:'A capture on the UP side shows the public tuple.'},{ttl:h.ttl-1,eth:'UP → next hop'});
        add('inet','inet','The Internet peer receives the '+tcp,'The peer replies to '+pub+':'+pPort+'. Select the other direction to follow that packet.',{},{enc:'Internet'});
      }
    }else{
      h={eth:'peer → …',src:IPS.W,sp:sc==='in'?51000:443,dst:pub,dp:pPort,ttl:62,net:'ext',enc:'Internet'};
      add('inet','inet','The Internet peer sends the '+tcp,'The peer addresses '+pub+':'+pPort+'. The TTL shown is an example after several Internet hops.',{});
      if(inFromUP(pub,pPort,isF))deliver('A');
    }
    const owner=isF?((dfip||dvr)?'compute 01':(ovn?'the gateway chassis':'the network node')):(ovn?'the gateway chassis':'the network node');
    meaning=(isF?'The floating IP '+IPS.F+' is translated on '+owner+'.':'Shared SNAT state lives on '+owner+'. The original source port 51000 is represented as 62001 outside, and the reply must reach the same conntrack table.')+(dvr&&sc==='snat'?' DVR routes twice on the request (compute 01, then the snat namespace) but only once on the reply.':'');
  }
  for(const x of hops){const k=x.n.split('.').pop();x.kind=k}
  return {hops,meaning,slot,tunnels:hops.filter(x=>x.n==='und').length,halted:halt};
}
/* the whole cloud: services, shared infrastructure and hosts (home page) */
function cloudModel(){
  const N={},E=[],p=(i,x,y,w,label,sub,o={})=>{N[i]={t:'proc',x,y,w,h:42,label,sub,...o}},e=(a,b,o={})=>E.push([a,b,o]);
  const G=[{x:10,y:100,w:980,h:150,label:'Controller roles · often three nodes for HA'},{x:10,y:280,w:230,h:160,label:'Compute 01'},{x:255,y:280,w:230,h:160,label:'Compute 02'},{x:500,y:280,w:200,h:160,label:'Network node / gateway'},{x:715,y:280,w:275,h:160,label:'Storage'}];
  p('cli',150,34,220,'Users · CLI · Horizon','REST over HTTPS',{h:40});
  N.api={t:'bar',x1:20,x2:980,y:78,label:'Public API endpoints · Keystone token on every request',net:'ext',lx:300};
  [['ks',90,'Keystone','identity, tokens, catalog'],['nova',250,'Nova','API, scheduler, conductor'],['plc',410,'Placement','inventory, allocations'],['neu',570,'Neutron server','ML2, L3, IPAM'],['gl',730,'Glance','image API'],['ci',890,'Cinder','API, scheduler']].forEach(([i,x,l,s])=>{p(i,x,152,140,l,s);e(i,'api',{net:'ext'});e(i,'inf',{net:'ctl'})});
  N.inf={t:'bar',x1:20,x2:980,y:222,label:'MariaDB (state) · RabbitMQ (RPC) · memcached',net:'ctl',lx:300};
  p('nc1',68,322,100,'nova-compute','libvirt');N.vmA={t:'vm',x:180,y:322,w:90,h:42,label:'VM A',sub:'QEMU/KVM',net:'lan1'};
  p('ovs1',95,398,140,'Open vSwitch','agent or ovn-controller');p('io1',200,398,56,'disk','I/O');
  p('nc2',313,322,100,'nova-compute','libvirt');N.vmC={t:'vm',x:425,y:322,w:90,h:42,label:'VM C',sub:'QEMU/KVM',net:'lan2'};
  p('ovs2',340,398,140,'Open vSwitch','agent or ovn-controller');p('io2',445,398,56,'disk','I/O');
  p('l3',600,322,170,'L3 agent or OVN gateway','routing, SNAT, FIP');p('ex',600,398,170,'br-ex','external uplink');
  p('cv',785,322,130,'cinder-volume','volume driver');p('gs',920,322,120,'Glance store','file, Ceph, Swift');p('be',850,398,200,'Ceph or LVM backend','block and image data');
  N.data={t:'bar',x1:20,x2:980,y:470,label:'Data networks · tenant overlay · provider / external · storage',net:'tun',lx:300};
  e('cli','api',{net:'ext'});
  e('nc1','inf',{net:'ctl'});e('nc2','inf',{net:'ctl'});e('l3','inf',{net:'ctl'});e('cv','inf',{net:'ctl'});
  e('ovs1','inf',{net:'ctl',pts:[[122,377],[122,222]]});e('ovs2','inf',{net:'ctl',pts:[[367,377],[367,222]]});
  e('nc1','vmA');e('nc2','vmC');
  e('vmA','ovs1',{net:'lan1',label:'tap'});e('vmA','io1');e('vmC','ovs2',{net:'lan2',label:'tap'});e('vmC','io2');
  e('ovs1','data',{net:'tun'});e('io1','data',{net:'tun'});e('ovs2','data',{net:'tun'});e('io2','data',{net:'tun'});
  e('l3','ex');e('ex','data',{net:'tun'});e('cv','be',{pts:[[785,343],[785,377]]});e('gs','be',{dash:true,pts:[[920,343],[920,377]]});e('be','data',{net:'tun'});
  return {w:1000,h:500,nodes:N,edges:E,groups:G,title:'An OpenStack cloud: services, shared infrastructure and hosts',desc:'Clients call public API endpoints with a Keystone token. Keystone, Nova, Placement, Neutron, Glance and Cinder run on controller roles and share MariaDB and RabbitMQ. Compute hosts run nova-compute, QEMU/KVM guests and Open vSwitch. A network node or gateway provides routing and the external uplink. Storage hosts run cinder-volume and a Ceph or LVM backend. Data networks connect guests, gateways and storage.'};
}
if(typeof module!=='undefined')module.exports={cloudModel,trace,physModel,logicalModel,ctlModel,fwModel,topoSVG,seqSVG,prepModel,bfs,FOCUS,NC,NET_NAME};
