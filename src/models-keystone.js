/* Keystone guide models (/keystone/). Plain data for topoSVG and seqSVG in src/diagram-lib.js.
   Authoritative copy: this file. tools/build.mjs inlines it into <script id="models"> in keystone/index.html.
   Colour roles: ext = public API (HTTPS), ctl = database, cache and directory traffic, dash = optional relation. */

/* The request explorer layout: one drawing for every variant, so a walk keeps its place when you change the variant. */
function ksModel(v='sql'){
  const N={},E=[],p=(i,x,y,w,label,sub,o={})=>{N[i]={t:'proc',x,y,w,h:42,label,sub,...o}},e=(a,b,o={})=>E.push([a,b,o]);
  const G=[{x:10,y:70,w:170,h:340,label:'Client side'},{x:190,y:70,w:390,h:340,label:'Controller roles · ctl1 to ctl3'},{x:600,y:70,w:390,h:340,label:'Services with keystonemiddleware'}];
  N.vip={t:'bar',x1:20,x2:980,y:40,label:'HAProxy VIP · https://api.example.com · :5000 identity · :8774 compute · :9696 network',net:'ext',lx:200};
  p('cli',95,120,140,v==='oidc'?'alice · CLI':'alice · CLI','keystoneauth');
  p('idp',95,300,140,'OIDC provider','idp.example.com',{ghost:v!=='oidc'});
  p('ks1',290,120,150,'keystone · ctl1','Apache + WSGI');p('ks2',470,120,150,'keystone · ctl2','Apache + WSGI');
  p('k1',270,205,130,'fernet-keys · ctl1','0 staged · 2 primary');p('k2',450,205,130,'fernet-keys · ctl2','0 staged · 2 primary');
  N.lan={t:'bar',x1:200,x2:570,y:290,label:'Controller network · memcached · MariaDB · LDAP',net:'ctl',lx:204};
  p('mc',260,360,110,'memcached','token and role cache');
  p('db',385,360,120,'MariaDB',v==='ldap'?'assignments, catalog':'users, assignments');
  p('ldap',515,360,100,'LDAP',v==='ldap'?'users, groups':'not used',{ghost:v!=='ldap'});
  p('nova',700,120,160,'nova-api','auth_token · policy');p('neu',890,120,150,'neutron-server','auth_token · policy');
  p('np',700,215,160,'Nova policy','oslo.policy rules');p('qp',890,215,150,'Neutron policy','oslo.policy rules');
  p('nc',795,320,170,'nova-conductor','service user nova');
  ['cli','ks1','ks2','nova','neu'].forEach(i=>e(i,'vip',{net:'ext'}));
  e('cli','idp',{net:'ext',dash:true,label:'OIDC'});
  e('ks1','k1',{label:'read',pts:[[270,141],[270,184]]});e('ks2','k2',{label:'read',pts:[[450,141],[450,184]]});
  e('ks1','lan',{net:'ctl',pts:[[352,141],[352,290]]});e('ks2','lan',{net:'ctl',pts:[[532,141],[532,290]]});
  e('mc','lan',{net:'ctl'});e('db','lan',{net:'ctl'});e('ldap','lan',{net:'ctl',dash:v!=='ldap'});
  e('nova','np',{label:'enforce'});e('neu','qp',{label:'enforce'});
  e('nova','nc',{net:'ctl',label:'RPC',pts:[[620,120],[610,120],[610,320],[710,320]]});
  return {w:1000,h:420,nodes:N,edges:E,groups:G,title:'Keystone request explorer: '+({sql:'SQL users',ldap:'LDAP domain',oidc:'federated OIDC user'}[v]),
    desc:'A client reaches every API through the HAProxy virtual IP. Two of the three keystone nodes are drawn. Each node reads its own copy of the Fernet key repository and shares memcached and MariaDB on the controller network. An LDAP directory or an OpenID Connect provider can hold the user. Nova and Neutron validate tokens with keystonemiddleware and authorize each call with oslo.policy.'};
}

/* Services, endpoints and the catalog */
function ksCatalogModel(){
  const N={},E=[],p=(i,x,y,w,label,sub,o={})=>{N[i]={t:'proc',x,y,w,h:42,label,sub,...o}},e=(a,b,o={})=>E.push([a,b,o]);
  const G=[{x:10,y:90,w:250,h:250,label:'Client'},{x:280,y:90,w:250,h:250,label:'Keystone'},{x:550,y:90,w:440,h:250,label:'Service APIs · region RegionOne'}];
  N.pub={t:'bar',x1:20,x2:980,y:50,label:'Public endpoints · https://api.example.com',net:'ext',lx:24};
  N.int={t:'bar',x1:290,x2:980,y:380,label:'Internal endpoints · controller network',net:'ctl',lx:294};
  p('cli',135,150,200,'alice · openstack CLI','auth_url :5000/v3');p('tok',135,260,200,'Token + catalog','project demo · roles');
  p('ks',405,150,200,'keystone','identity :5000');p('cat',405,260,200,'Catalog in MariaDB','services · endpoints');
  p('nova',650,150,170,'Nova','compute :8774');p('neu',870,150,170,'Neutron','network :9696');
  p('cin',650,260,170,'Cinder','block-storage :8776');p('gl',870,260,170,'Glance','image :9292');
  e('cli','pub',{net:'ext'});e('ks','pub',{net:'ext'});e('nova','pub',{net:'ext',x:640});e('neu','pub',{net:'ext',x:860});
  e('cli','tok',{label:'issued'});e('ks','cat',{label:'SQL'});
  e('cin','int',{net:'ctl'});e('gl','int',{net:'ctl'});e('cat','int',{net:'ctl',dash:true});
  e('nova','cin',{net:'ctl',dash:true,label:'internal URL'});e('neu','gl',{dash:true,label:'service token'});
  return {w:1000,h:410,nodes:N,edges:E,groups:G,title:'Services, endpoints and the service catalog',
    desc:'Keystone stores services and endpoints in MariaDB and returns them as the catalog inside each scoped token. A client uses public endpoints through api.example.com. Services call each other on internal endpoints and send a service token next to the user token.'};
}

/* Where keystone sits in the example cloud */
function ksPlaceModel(){
  const N={},E=[],p=(i,x,y,w,label,sub,o={})=>{N[i]={t:'proc',x,y,w,h:42,label,sub,...o}},e=(a,b,o={})=>E.push([a,b,o]);
  const G=[{x:10,y:80,w:300,h:220,label:'Identity sources'},{x:330,y:80,w:300,h:220,label:'Keystone decides who'},{x:650,y:80,w:340,h:220,label:'Each service decides what'}];
  N.api={t:'bar',x1:20,x2:980,y:40,label:'Public API · a token in X-Auth-Token on every request',net:'ext',lx:24};
  p('sql',160,140,240,'SQL identity driver','local users and passwords');p('ext',160,240,240,'LDAP or external IdP','users and groups elsewhere',{ghost:1});
  p('auth',480,140,240,'Authentication','methods: password, token, …');p('asg',480,240,240,'Assignments','role on project, domain or system');
  p('mw',820,140,280,'keystonemiddleware auth_token','validates the token');p('pol',820,240,280,'oslo.policy','role + scope + target');
  e('sql','auth',{label:'verify',pts:[[280,132],[360,132]]});e('ext','auth',{dash:true,pts:[[280,240],[315,240],[315,152],[360,152]]});e('auth','asg',{label:'scope'});e('auth','api',{net:'ext'});e('mw','api',{net:'ext'});e('mw','pol',{label:'enforce'});
  return {w:1000,h:310,nodes:N,edges:E,groups:G,title:'Authentication and authorization are separate decisions',
    desc:'Keystone authenticates the user against an identity source and builds a token from the role assignments on one scope. Each service validates the token with keystonemiddleware and then asks oslo.policy whether the roles and scope permit the action on the target.'};
}

/* Sequence diagrams */
const KS_SEQ={
  tokens:[
    {title:'Issue a project-scoped token',lanes:['alice (CLI)','HAProxy','keystone ctl1','MariaDB','fernet-keys'],msgs:[
      [0,1,'POST /v3/auth/tokens · password + scope demo','api'],[1,2,'forward to one node','api'],[2,3,'find user, check password hash','db'],[2,3,'role assignments on demo','db'],
      [2,2,'expand implied roles, build catalog','local'],[2,4,'encrypt payload with the primary key','local'],[2,0,'201 · X-Subject-Token + token body','api'],[0,4,'the token body is not stored anywhere','note']]},
    {title:'Validate a token at Nova',lanes:['alice (CLI)','nova-api auth_token','keystone ctl2','memcached','fernet-keys'],msgs:[
      [0,1,'GET /v2.1/servers · X-Auth-Token','api'],[1,3,'token in the middleware cache?','db'],[1,2,'GET /v3/auth/tokens · X-Subject-Token + service token','api'],
      [2,4,'decrypt with each key in turn','local'],[2,3,'revocation events, role cache','db'],[2,1,'200 · user, project, roles, expiry','api'],[1,1,'set X-Roles, X-Project-Id','local'],[1,0,'policy check, then 200','api']]},
    {title:'Revoke a token',lanes:['alice (CLI)','keystone ctl1','MariaDB','keystone ctl2','nova-api auth_token'],msgs:[
      [0,1,'DELETE /v3/auth/tokens · X-Subject-Token','api'],[1,2,'insert a revocation event','db'],[0,4,'same token again','api'],
      [4,4,'cache hit: accepted until token_cache_time ends','local'],[4,3,'validate after the cache entry expires','api'],[3,2,'match revocation events','db'],[3,4,'404 Not Found','api'],[4,0,'401 Unauthorized','api']]}
  ],
  mfa:{title:'Password and TOTP with an auth receipt',lanes:['alice (CLI)','keystone','MariaDB'],msgs:[
    [0,1,'POST /v3/auth/tokens · password','api'],[1,2,'password ok · rule [password, totp]','db'],[1,0,'401 · Openstack-Auth-Receipt + required methods','api'],
    [0,1,'POST · totp passcode + receipt header','api'],[1,2,'TOTP credential, time window','db'],[1,0,'201 · token with methods password, totp','api']]},
  fed:[
    {title:'OpenID Connect: a CLI user with an access token',lanes:['alice (CLI)','OIDC provider','Apache mod_auth_openidc','keystone','MariaDB'],msgs:[
      [0,1,'authenticate, get an access token','api'],[0,2,'POST …/identity_providers/corp/protocols/openid/auth','api'],[2,1,'validate the access token','api'],
      [2,3,'claims as request environment','local'],[3,3,'mapping rules → user, groups, projects','local'],[3,4,'shadow user, group membership','db'],[3,0,'unscoped token','api'],[0,3,'rescope to project demo','api'],[3,0,'project-scoped token','api']]},
    {title:'SAML2 WebSSO through Horizon',lanes:['browser','Horizon','keystone (SP)','SAML IdP'],msgs:[
      [0,1,'choose the identity provider','api'],[1,0,'redirect to keystone websso','api'],[0,2,'GET …/protocols/saml2/websso','api'],[2,0,'redirect with AuthnRequest','api'],
      [0,3,'log in at the IdP','api'],[3,0,'signed assertion (POST)','api'],[0,2,'assertion to the SP endpoint','api'],[2,2,'mapping → unscoped token','local'],[2,0,'post token to trusted_dashboard','api'],[0,1,'Horizon rescopes','api']]},
    {title:'Keystone to Keystone: cloud A is the IdP',lanes:['alice (CLI)','keystone A (IdP)','keystone B (SP)'],msgs:[
      [0,1,'token for cloud A','api'],[0,1,'POST /v3/auth/OS-FEDERATION/saml2/ecp · service provider B','api'],[1,0,'SAML assertion for B','api'],
      [0,2,'assertion to B (ECP)','api'],[2,2,'mapping for IdP A','local'],[2,0,'unscoped token in cloud B','api']]}
  ]
};

/* 01.1 Who owns what, and where can a token act? A containment picture, not a topology.
   o.focus: 'domain' | 'project' | 'user' | 'assign' highlights one kind of object.
   o.hl: ids that answer a request (users, groups, projects, targets, assignment tags); the rest is muted. o.bad: ids drawn as the failing target. */
const KS_ROLE={reader:'#0d8a5a',member:'#2563eb',manager:'#b06a00',admin:'#7c3aed',service:'#475569'};
function ksOwnSVG(o={}){
  const id=o.id||'ko',INK='#1b2430',LINE='#8e97a0',HOST='#f3f6f8',MUT='#56606c',ACC='#a0186a',WASH='#f4e2ec',ERR='#c0392b',ERRW='#fbe4e1',hl=o.hl?new Set(o.hl):null,bad=new Set(o.bad||[]);
  const T=(x,y,t,st,a='')=>'<text x="'+x+'" y="'+y+'"'+a+' style="'+st+'">'+t+'</text>';
  const H='fill:'+INK+';font-size:17px;font-weight:600',S='fill:'+MUT+';font-size:13px',B='fill:'+INK+';font-size:22px;font-weight:600';
  const op=(k,i)=>{if(hl)return hl.has(i)||bad.has(i)?'':' opacity="0.3"';return o.focus&&o.focus!==k?' opacity="0.28"':''};
  const mark=i=>bad.has(i)?[ERR,ERRW,3]:hl&&hl.has(i)?[ACC,WASH,3]:[LINE,'#fbfcfd',1.2];
  const user=(i,x,y,name,sub,h=46,sub2)=>{const [c,f,w]=mark(i);return '<g data-id="'+i+'"'+op('user',i)+'><rect x="'+x+'" y="'+y+'" width="200" height="'+h+'" fill="'+f+'" stroke="'+c+'" stroke-width="'+w+'"/>'+
    '<rect x="'+(x+13)+'" y="'+(y+9)+'" width="11" height="11" fill="'+MUT+'"/><rect x="'+(x+9)+'" y="'+(y+23)+'" width="19" height="13" fill="'+MUT+'"/>'+T(x+38,y+20,name,H)+T(x+38,y+38,sub,S)+(sub2?T(x+38,y+54,sub2,S):'')+'</g>'};
  const tag=(i,x,y,who,role)=>{const c=KS_ROLE[role.split(',')[0]];return '<g data-id="'+i+'"'+op('assign',i)+'><rect x="'+x+'" y="'+y+'" width="9" height="24" fill="'+c+'"/>'+T(x+16,y+18,who+' · <tspan style="fill:'+c+';font-weight:600">'+role+'</tspan>','fill:'+INK+';font-size:15px')+'</g>'};
  const proj=(i,x,y,h,name,tags)=>{const [c,f,w]=mark(i);let s='<g data-id="'+i+'"'+op('project',i)+'><rect x="'+x+'" y="'+y+'" width="394" height="'+h+'" fill="'+f+'" stroke="'+c+'" stroke-width="'+w+'"/>'+
    '<path d="M'+(x+12)+' '+(y+12)+'h13l4 5h15v15h-32z" fill="none" stroke="'+MUT+'" stroke-width="1.5"/>'+T(x+54,y+29,'project '+name,H)+'</g>';
    tags.forEach((t,k)=>{s+=tag(t[0],x+16,y+44+k*30,t[1],t[2])});return s};
  let s='<svg xmlns="http://www.w3.org/2000/svg" class="topo ksown" viewBox="0 0 1000 612" role="img" aria-labelledby="'+id+'-t '+id+'-d"><title id="'+id+'-t">Domains, projects, users and role assignments</title><desc id="'+id+'-d">The system box is the whole deployment. It contains two domains. Domain Default contains the users alice, bob, carol, dave and admin, the service users, the group demo-operators with bob, and the projects demo, admin and service. Domain corp reads its users from LDAP and contains another user named alice. Role assignments: alice has member on demo. bob has reader on demo. The group demo-operators has member on demo. carol has manager on domain Default. dave has member on domain Default, inherited to its projects. admin has admin on project admin and on the system. The service users have service on project service.</desc>';
  const [sc,,sw]=mark('system');
  s+='<g'+op('domain','system')+'><rect x="10" y="10" width="980" height="552" fill="'+HOST+'" stroke="'+sc+'" stroke-width="'+(sw>2?3:1.2)+'"/>'+T(26,44,'System',B)+T(116,43,'the whole deployment: services, endpoints, hypervisors',S)+'</g>';
  s+=tag('a-sys',760,24,'admin','admin');
  const [dc,,dw]=mark('dDefault');
  s+='<g'+op('domain','dDefault')+'><rect x="30" y="62" width="676" height="486" fill="'+HOST+'" stroke="'+dc+'" stroke-width="'+(dw>2?3:1.2)+'"/>'+T(44,92,'Domain Default',B)+T(46,112,'SQL identity backend',S)+'</g>';
  s+=tag('a-carol',290,76,'carol','manager')+tag('a-dave',466,76,'dave','member, inherited');
  s+='<g'+op('user','')+'>'+T(46,140,'Users and groups',H)+'</g><g'+op('project','')+'>'+T(290,140,'Projects',H)+'</g>';
  s+=user('alice',46,150,'alice','member of no group');
  s+='<g data-id="grp"'+op('user','grp')+'><rect x="38" y="204" width="216" height="88" fill="none" stroke="'+(hl&&hl.has('grp')?ACC:'#0d8a5a')+'" stroke-width="2.5" stroke-dasharray="7 5"/>'+T(48,284,'group demo-operators','fill:#0d8a5a;font-size:14px;font-weight:600')+'</g>';
  s+=user('bob',46,212,'bob','in demo-operators');
  s+=user('carol',46,302,'carol','domain manager')+user('dave',46,356,'dave','extra example user')+user('admin',46,410,'admin','created by bootstrap');
  s+=user('svc',46,464,'service users','nova, neutron, cinder,',62,'glance, placement');
  s+=proj('demo',290,150,140,'demo',[['a-alice','alice','member'],['a-bob','bob','reader'],['a-grp','group demo-operators','member']]);
  s+=proj('padmin',290,304,80,'admin',[['a-admin','admin','admin']]);
  s+=proj('psvc',290,398,80,'service',[['a-svc','service users','service']]);
  s+='<g'+op('domain','dDefault')+'>'+T(290,504,'dave’s inherited member applies to demo, admin',S)+T(290,522,'and service, not to the domain itself.',S)+'</g>';
  const [cc,,cw]=mark('dcorp');
  s+='<g'+op('domain','dcorp')+'><rect x="722" y="62" width="252" height="486" fill="'+HOST+'" stroke="'+cc+'" stroke-width="'+(cw>2?3:1.2)+'"/>'+T(736,92,'Domain corp',B)+T(738,112,'LDAP identity backend',S)+'</g>';
  s+=user('alicecorp',738,150,'alice','another user: alice@corp');
  s+='<g'+op('user','alicecorp')+'>'+T(738,222,'Same name, different user ID.',S)+T(738,240,'No assignment in this figure.',S)+'</g>';
  s+='<g>';Object.keys(KS_ROLE).forEach((r,i)=>{const x=20+i*140;s+='<rect x="'+x+'" y="580" width="9" height="22" fill="'+KS_ROLE[r]+'"/>'+T(x+16,597,r,'fill:'+INK+';font-size:15px;font-weight:600')});
  s+='<line x1="740" y1="591" x2="780" y2="591" stroke="#0d8a5a" stroke-width="2.5" stroke-dasharray="7 5"/>'+T(788,597,'group membership','fill:'+INK+';font-size:15px')+'</g>';
  return s+'</svg>';
}

const FIGURES=[
  {file:'keystone-domains-projects-roles.svg',svg:()=>ksOwnSVG({id:'kz'})},
  {file:'keystone-place.svg',model:()=>ksPlaceModel(),opts:{id:'kp'}},
  {file:'keystone-catalog.svg',model:()=>ksCatalogModel(),opts:{id:'kc'}},
  {file:'keystone-explorer-sql.svg',model:()=>ksModel('sql'),opts:{id:'kx'}},
  {file:'keystone-explorer-oidc.svg',model:()=>ksModel('oidc'),opts:{id:'ko'}}
];
if(typeof module!=='undefined')module.exports={ksModel,ksCatalogModel,ksPlaceModel,ksOwnSVG,KS_SEQ,FIGURES};
