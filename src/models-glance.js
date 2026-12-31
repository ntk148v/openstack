/* Glance guide models (/glance/). Plain data for topoSVG and seqSVG in src/diagram-lib.js,
   plus the request walks of the explorer. Authoritative copy: this file.
   tools/build.mjs inlines it into <script id="models"> in glance/index.html.
   Colour roles: ext = public API (HTTPS), ctl = database and RPC, tun = image bytes on the storage network, lan1 = guest disk and NIC. */

/* ---------- the lab: two stores, one layout ---------- */
const GV={
  file:{name:'file store, no conversion',store:'nfsx',other:'ceph',otherNode:'pimg',id:'file',
    loc:'file:///var/lib/glance/images/<id>',disk:'qcow2',size:'596 MiB',storeName:'file'},
  ceph:{name:'Ceph store, conversion to raw',store:'pimg',other:'file',otherNode:'nfsx',id:'ceph',
    loc:'rbd://<fsid>/images/<id>/snap',disk:'raw',size:'3.5 GiB',storeName:'ceph'}
};
function glanceModel(v='file'){
  const N={},E=[],p=(i,x,y,w,label,sub,o={})=>{N[i]={t:'proc',x,y,w,h:40,label,sub,...o}},e=(a,b,o={})=>E.push([a,b,o]);
  const G=[{x:55,y:96,w:590,h:216,label:'Controllers ctl1–ctl3',sub:'storage .21–.23'},{x:660,y:96,w:150,h:216,label:'nfs01 · .70'},{x:825,y:96,w:165,h:216,label:'Identity'},
    {x:10,y:360,w:575,h:150,label:'',sub:'compute01 · .11'},{x:600,y:360,w:390,h:150,label:'Ceph cluster',sub:'MON .61–.63'}];
  p('cli',120,28,190,'Client · openstack CLI','alice (demo) or admin',{h:36,stop:1});
  p('ops',345,28,170,'Project ops · CLI','image member',{h:36,stop:1});
  N.web={t:'cloud',x:860,y:28,w:240,h:36,label:'Image source (web server)',sub:'cloud-images.example.org',stop:1};
  N.api={t:'bar',x1:10,x2:990,y:70,label:'HAProxy VIP · https://api.example.com:9292 · Keystone token',net:'ext',lx:380};
  [['gapi1','ctl1',135],['gapi2','ctl2',295],['gapi3','ctl3',455]].forEach(([id,h,x],k)=>{
    p(id,x,148,140,'glance-api · '+h,'worker URL '+h+':9292');p('stg'+(k+1),x-25,210,90,'staging · '+h,'local directory',{h:36});
    e(id,'api',{net:'ext'});e(id,'stg'+(k+1),{label:k?'':'stage'});e(id,'mq',{net:'ctl',x:x+32,jump:1});e(id,'sto',{net:'tun',x:x+58,jump:1})});
  p('scrub',585,148,100,'glance-scrubber','ctl1 · daemon');
  N.mq={t:'bar',x1:65,x2:635,y:250,label:'MariaDB · RabbitMQ',net:'ctl',lx:204};
  p('db',580,286,90,'MariaDB','glance database',{h:36});
  e('scrub','mq',{net:'ctl',x:570});e('scrub','sto',{net:'tun',x:628,jump:1});e('db','mq',{net:'ctl'});
  p('nfsx',735,180,130,'NFS export','/srv/glance');e('nfsx','sto',{net:'tun'});
  p('ks',907,148,140,'Keystone','tokens · catalog');e('ks','api',{net:'ext'});
  e('cli','api',{net:'ext'});e('ops','api',{net:'ext'});e('web','api',{net:'ext',dash:true});
  N.sto={t:'bar',x1:10,x2:990,y:335,label:'Storage network · 10.30.0.0/24',net:'tun',lx:760};
  /* compute01 */
  p('ncomp',115,400,150,'nova-compute','images_type = '+(v==='ceph'?'rbd':'qcow2'));
  e('ncomp','api',{net:'ext',x:45,jump:1});e('ncomp','sto',{net:'tun',x:170});
  p('base',115,468,150,'_base image cache',v==='ceph'?'not used with rbd':'raw base files');
  N.vmA={t:'vm',x:470,y:400,w:150,h:40,label:'VM A · vm-a',sub:'root disk vda',net:'lan1',stop:1};
  p('disk',330,468,170,v==='ceph'?'QEMU · librbd':'QEMU · qcow2 overlay',v==='ceph'?'vms/<uuid>_disk':'backing file in _base');
  e('ncomp','base',{label:'fetch'});e('ncomp','vmA',{dash:true,label:'libvirt',pts:[[190,392],[395,392]]});e('disk','vmA',{net:'lan1',label:'virtio-blk'});
  if(v==='ceph')e('disk','sto',{net:'tun',x:300});else e('base','disk',{label:'backing'});
  /* Ceph */
  p('pimg',685,440,140,'pool images','Glance store · snap');p('pvms',840,440,130,'pool vms','Nova root disks');p('pvol',940,488,90,'pool volumes','Cinder',{h:34});
  e('pimg','sto',{net:'tun'});e('pvms','sto',{net:'tun'});e('pvol','sto',{net:'tun',x:970});
  e('pimg','pvms',{dash:true});
  return {w:1000,h:520,nodes:N,edges:E,groups:G,title:'Glance in the example cloud: '+GV[v].name,
    desc:'Clients call glance-api through HAProxy at api.example.com:9292. glance-api runs on ctl1, ctl2 and ctl3. Each node has a local staging directory. The nodes share the glance database. Two stores are enabled: a file store on the NFS export of nfs01 and a Ceph store in pool images. On compute01, nova-compute '+(v==='ceph'?'clones the image from pool images into pool vms with librbd.':'downloads the image through glance-api into the _base cache.')};
}
/* node focus sets for the architecture figure */
const GFOCUS={control:['cli','gapi1','gapi2','gapi3','db','scrub','ks','ncomp'],data:['gapi1','gapi2','gapi3','stg1','stg2','stg3','nfsx','pimg','pvms','ncomp','base','disk','vmA','web']};

/* ---------- request walks ---------- */
const GSTATE=[['status','Image status'],['vis','visibility'],['disk','disk_format'],['size','size'],['staged','Staged data'],['task','Import task'],['stores','stores'],['loc','Location'],['hash','os_hash_value'],['member','Member ops'],['cache','Compute cache'],['http','HTTP result']];
const GSC=[['direct','Create and import (glance-direct)'],['web','Import from a URL (web-download)'],['boot','Nova boots vm-a from the image'],['copy','Copy the image to the second store'],['share','Share the image with project ops'],['delete','Delete with delayed delete']];
function glanceFaults(v,sc){
  return {direct:[['proxy','worker_self_reference_url is not set'],['format','The data does not match disk_format']],
    web:[['blocked','The URL is blocked by the import filters'],['unreach','The web server does not answer']],
    boot:[['deact','The image is deactivated'],v==='ceph'?['store','compute01 cannot reach the Ceph cluster']:['store','The NFS mount is missing on ctl3']],
    copy:[['policy','alice sends the request (policy copy_image)'],['target','The target store is not available']],
    share:[['private','The image visibility is private'],['pending','ops does not accept the membership']],
    delete:v==='ceph'?[['protected','The image is protected'],['inuse','An RBD clone still uses the image']]:[['protected','The image is protected'],['noscrub','glance-scrubber does not run']]}[sc];
}
function glanceWalk(v,sc,f='none'){
  const B=GV[v],O=GV[B.other],H=[];
  const add=(n,net,place,title,desc,s={},o={})=>{H.push({n,net,place,title,desc,s,...o});return H[H.length-1]};
  const stop=(o)=>{Object.assign(H[H.length-1],o);return {hops:H,kind:GSC.find(x=>x[0]===sc)[1]}};
  const api=(n,title,desc,s,o={})=>add(n,'ext','API worker',title,desc,s,{obs:'glance-api logs the request ID (req-…) and the HTTP status.',check:'grep req-<id> /var/log/glance/glance-api.log',...o});
  const store=(node,title,desc,s,o={})=>add(node,'tun',node==='pimg'?'Ceph':'nfs01',title,desc,s,o);
  const writeStore=(node,s)=>node==='pimg'
    ?store('pimg','glance_store writes an RBD image','The RBD driver of glance_store writes images/&lt;id&gt; in chunks of <code>rbd_store_chunk_size</code> (8 MiB by default). It then creates the snapshot <code>snap</code> and protects it, so that Nova and Cinder can clone it.',s,{obs:'<code>rbd -p images ls</code> lists the image ID. <code>rbd snap ls images/&lt;id&gt;</code> lists snap.',fail:'A missing cephx capability for the Glance user or a full pool stops the write.',check:'rbd info images/<id> && rbd snap ls images/<id>'})
    :store('nfsx','glance_store writes a file','The file driver writes <code>/var/lib/glance/images/&lt;id&gt;</code>. On every controller this directory is a mount of 10.30.0.70:/srv/glance, so every glance-api node can read the file.',s,{obs:'<code>ls -l /var/lib/glance/images/&lt;id&gt;</code> shows the file on any controller.',fail:'A read-only or full share, or a missing mount, stops the write.',check:'findmnt /var/lib/glance/images'});
  if(sc==='direct'){
    add('cli','ext','Client','Create the image record','<code>POST /v2/images</code> with the name, <code>disk_format=qcow2</code> and <code>container_format=bare</code>. The call carries no image data. glanceclient runs the whole sequence: <code>glance image-create-via-import --import-method glance-direct --file ubuntu-24.04.qcow2</code>.',{disk:'qcow2'},{obs:'The response has the image ID and status queued.',fail:'HTTP 401: the token. HTTP 403: policy add_image. Both stop before any data moves.',check:'openstack image show ubuntu-24.04 -c status -c visibility'});
    api('gapi1','ctl1 creates the record','HAProxy sends the call to ctl1. glance-api checks the policy <code>add_image</code> and writes the row. A new image has visibility shared by default: it can have members, but nobody else sees it yet.',{status:'queued',vis:'shared'});
    add('db','ctl','Database','The image row exists','The row holds the ID, the owner (project demo), the formats and the status. No location exists yet.',{});
    add('cli','ext','Client','Upload the data to the staging area','<code>PUT /v2/images/&lt;id&gt;/stage</code> streams 596 MiB. HAProxy again chooses a worker.',{},{check:'glance image-stage --file ubuntu-24.04.qcow2 <id>'});
    api('gapi1','ctl1 receives the stage call','HAProxy sends this call to ctl1. glance-api writes the stream into its staging store. With multiple stores, that is <code>[os_glance_staging_store] filesystem_store_datadir</code>.',{status:'uploading'});
    add('stg1','none','Staging','The data waits in ctl1 staging','The file <code>/var/lib/glance/staging/&lt;id&gt;</code> exists on ctl1 only. glance-api records ctl1 as the worker that holds the data.',{staged:'ctl1 only'},{obs:'The file exists on ctl1. It does not exist on ctl2 or ctl3.',check:'ls -l /var/lib/glance/staging/   # on each controller'});
    add('cli','ext','Client','Start the import','<code>POST /v2/images/&lt;id&gt;/import</code> with <code>{"method":{"name":"glance-direct"}}</code>. The client gets HTTP 202 at once. The work runs in a task.',{},{check:'glance image-import --import-method glance-direct <id>'});
    if(f==='proxy'){api('gapi2','ctl2 receives the import call','HAProxy sends the call to ctl2. <code>worker_self_reference_url</code> is not set, so every worker reports the same public endpoint. ctl2 assumes that the staging directory is shared and does not forward the call.',{status:'importing',task:'processing'});
      add('stg2','none','Staging','ctl2 finds no staged data','The import task looks for the data in the local staging directory of ctl2. The file is on ctl1. The task fails and the image does not become active.',{task:'failure'},{obs:'The task message names the missing staging file. The image stays in a non-active status.',check:'glance task-list --filter type=api_image_import | head; ls /var/lib/glance/staging/'});return stop({drop:1})}
    api('gapi2','ctl2 receives the import call','HAProxy sends the call to ctl2. ctl2 reads the image record and sees that ctl1 staged the data. It forwards the call to <code>worker_self_reference_url</code> of ctl1.',{status:'importing'});
    api('gapi1','ctl1 runs the import task','ctl1 starts an <code>api_image_import</code> task with taskflow. The import plugins in <code>glance-image-import.conf</code> run in the listed order.',{task:'processing'},{obs:'ctl1 logs the forwarded request with the same request ID.'});
    add('stg1','none','Staging','The task inspects and converts the staged data',(v==='ceph'?'The image_conversion plugin runs <code>qemu-img convert</code> to raw, because Ceph clones need raw images. disk_format becomes raw.':'This deployment enables no conversion plugin. The data stays qcow2.')+' Format inspection compares the content with disk_format (<code>require_image_format_match = True</code>).',v==='ceph'?{disk:'raw'}:{},{obs:'The task log lists each plugin. With conversion, the staging directory briefly holds two files.',check:'grep -E "image_conversion|inspect" /var/log/glance/glance-api.log'});
    if(f==='format')return stop({drop:1,title:'The content does not match disk_format',desc:'The record says qcow2. The inspector finds a different format, for example a raw or vmdk file with a .qcow2 name. The import aborts. No location is written.',s:{task:'failure'},obs:'The task message reports the format mismatch.'});
    writeStore(B.store,{stores:B.storeName,loc:B.loc});
    add('db','ctl','Database','The image is active','glance-api records the location, the size, <code>checksum</code> and the multihash: <code>os_hash_algo = sha512</code> and <code>os_hash_value</code>. It deletes the staged file.',{status:'active',size:B.size,hash:'sha512 · 3f9c…e1a0',task:'success',staged:'deleted',stores:B.storeName},{obs:'<code>openstack image show</code> shows status active, the size and os_hash_value.',check:'openstack image show ubuntu-24.04 -c status -c size -c os_hash_value -c stores'});
    return {hops:H,kind:'glance-direct',meaning:'Two calls reached two different workers. The import worked because ctl2 knew which worker held the staged data. The hash was computed by Glance from the data it stored, not from what the client claims.'};
  }
  if(sc==='web'){
    add('cli','ext','Client','Create the record and request a web download','The client creates the record, then calls <code>POST /v2/images/&lt;id&gt;/import</code> with <code>{"method":{"name":"web-download","uri":"https://cloud-images.example.org/noble/ubuntu-24.04.qcow2"}}</code>. The client sends no image data.',{disk:'qcow2'},{check:'glance image-create-via-import --name ubuntu-24.04 --disk-format qcow2 --container-format bare --import-method web-download --uri https://cloud-images.example.org/noble/ubuntu-24.04.qcow2'});
    api('gapi1','ctl1 creates the record','The record gets status queued. The image has no data and no location.',{status:'queued',vis:'shared'});
    if(f==='blocked'){api('gapi2','ctl2 rejects the URL','The import filters check the scheme, then the host, then the port. Here the URI is <code>http://169.254.169.254/latest/</code>: link-local addresses are rejected unless the host is in <code>allowed_hosts</code>. The default allowed ports are 80 and 443 only.',{http:'4xx · import rejected'},{obs:'The import call fails at once. No task starts and no data moves.',check:'grep -A8 "\\[import_filtering_opts\\]" /etc/glance/glance-image-import.conf'});return stop({drop:1})}
    api('gapi2','ctl2 accepts the URL and starts a task','The URI passes the filters: scheme https, port 443, a host that is not loopback or link-local. The task starts on ctl2.',{status:'importing',task:'processing'},{obs:'HTTP 202. A task of type api_image_import exists.'});
    add('web','ext','Internet','ctl2 downloads the image','ctl2 resolves the host again, checks every address against the same filters and pins the connection to the checked address. Redirects are checked on each hop.',{},{obs:'The web server logs a GET from the egress address of ctl2.',fail:'A proxy, DNS or firewall problem shows as a task failure after a timeout.',check:'curl -sI https://cloud-images.example.org/noble/ubuntu-24.04.qcow2   # from ctl2'});
    if(f==='unreach')return stop({gap:1,title:'No answer from the web server',desc:'The download times out. The evidence does not show whether DNS, the egress route, a proxy or the server failed.',s:{task:'failure'}});
    add('stg2','none','Staging','The data lands in ctl2 staging','web-download also uses the staging store. The staged size counts against <code>image_stage_total</code> when unified limits are on.',{staged:'ctl2 only'});
    writeStore(B.store,{stores:B.storeName,loc:B.loc,disk:v==='ceph'?'raw':'qcow2'});
    add('db','ctl','Database','The image is active','The size and the hashes come from the data that Glance received.',{status:'active',size:B.size,hash:'sha512 · 3f9c…e1a0',task:'success',staged:'deleted'});
    return {hops:H,kind:'web-download',meaning:'Glance, not the client, made the outbound request. That is why the import filters exist: without them, a user could make the controllers fetch any address that the controllers can reach.'};
  }
  if(sc==='boot'){
    add('cli','ext','Client','Create vm-a from the image','<code>openstack server create --flavor m1.small --image ubuntu-24.04 --network lan1 vm-a</code>. nova-api checks that the image exists and is active, then the scheduler chooses compute01.',{status:'active',disk:B.disk,stores:B.storeName,cache:v==='ceph'?'not used':'miss'},{check:'openstack server show vm-a -c status -c OS-EXT-SRV-ATTR:host'});
    add('ncomp','ctl','compute01','nova-compute prepares the root disk',v==='ceph'?'<code>[libvirt] images_type = rbd</code>. nova-compute wants a clone in pool vms. It needs the image location and a raw image.':'<code>[libvirt] images_type = qcow2</code>. nova-compute looks for the base file in <code>/var/lib/nova/instances/_base</code>. The file is missing: this is the first instance from this image on compute01.',{},{check:v==='ceph'?'grep -E "images_type|images_rbd_pool" /etc/nova/nova.conf':'ls -l /var/lib/nova/instances/_base/'});
    api('gapi3','ctl3 serves the image record','HAProxy sends <code>GET /v2/images/&lt;id&gt;</code> from nova-compute to ctl3. Policy <code>get_image</code> allows a reader of the owner project.'+(v==='ceph'?' The response includes the RBD location for the service caller.':''),{},{obs:'ctl3 logs the request with the global request ID of the server create.'});
    if(f==='deact')return stop({drop:1,title:'The image is deactivated',desc:'An admin deactivated the image. Data access is denied to every non-admin user. Downloads and clones of the data fail. The record is still visible.',s:{status:'deactivated',http:'403 · download_image'},obs:'nova-compute.log shows HTTP 403 from Glance. The server goes to ERROR.',check:'openstack image show ubuntu-24.04 -c status'});
    if(v==='ceph'){
      add('ncomp','ext','compute01','nova-compute reads the location','The record says disk_format raw and the location <code>rbd://&lt;fsid&gt;/images/&lt;id&gt;/snap</code>. The fsid matches the cluster of <code>images_rbd_pool</code>, so a clone is possible.',{});
      if(f==='store'){add('pimg','tun','Ceph','No answer from the Ceph cluster','nova-compute cannot open a librados session. The evidence does not show whether the route, the MONs or the cephx key failed.',{},{gap:1,check:'ceph -s --id cinder   # rbd_user of compute01'});return {hops:H,kind:'Boot'}}
      add('pimg','tun','Ceph','nova-compute opens the parent snapshot','librbd in nova-compute opens <code>images/&lt;id&gt;@snap</code>. No image data crosses the network.',{},{check:'rbd children images/<id>@snap'});
      add('pvms','tun','Ceph','A copy-on-write clone becomes the root disk','The clone <code>vms/&lt;uuid&gt;_disk</code> refers to the parent snapshot. Ceph copies an object only when the guest first writes it.',{cache:'not used'},{obs:'<code>rbd info vms/&lt;uuid&gt;_disk</code> shows the parent.',check:'rbd info vms/<uuid>_disk | grep parent'});
      add('disk','tun','compute01','QEMU opens the clone with librbd','The disk XML names the RBD image and the libvirt secret. The guest I/O goes from QEMU to the OSDs.',{});
    }else{
      api('gapi3','ctl3 streams the image data','nova-compute calls <code>GET /v2/images/&lt;id&gt;/file</code>. Policy <code>download_image</code> needs the member role on the owner project, or membership, or public or community visibility.',{});
      if(f==='store')return stop({drop:1,title:'ctl3 cannot read the file',desc:'<code>/var/lib/glance/images</code> on ctl3 is not mounted. The file store finds no file at the location.',s:{http:'5xx or 404 · data not found'},obs:'Only requests that HAProxy sends to ctl3 fail. The same download through ctl1 works.',check:'findmnt /var/lib/glance/images   # on ctl3'});
      store('nfsx','ctl3 reads the file from nfs01','glance-api on ctl3 reads the file through its NFS mount of 10.30.0.70:/srv/glance.',{},{check:'nfsstat -m   # on ctl3'});
      api('gapi3','ctl3 streams the data over HTTPS','glance-api sends the bytes in the HTTP response. They pass through HAProxy. Glance computes no new hash here: the client can compare the data with os_hash_value.',{});
      add('ncomp','ext','compute01','nova-compute receives the stream','The 596 MiB crossed two links: nfs01 → ctl3 on the storage network, then ctl3 → HAProxy → compute01 over HTTPS.',{});
      add('base','none','compute01','The base file is written and converted','nova-compute writes the file into _base. With <code>force_raw_images = True</code> (the default), it converts qcow2 to raw there.',{cache:'_base · 3.5 GiB raw'},{check:'qemu-img info /var/lib/nova/instances/_base/<hash>'});
      add('disk','none','compute01','The root disk is a qcow2 overlay','The instance disk is a small qcow2 file. Its backing file is the raw base file. The next instance from this image skips the download.',{});
    }
    add('vmA','lan1','compute01','vm-a boots','The guest sees vda. It does not know whether the bytes came from a clone or from a base file.',{},{check:'virsh domblklist instance-<id>'});
    return {hops:H,kind:'Boot',meaning:v==='ceph'?'The image never left Ceph. Glance supplied only the record and the location. A qcow2 image in the same pool would break this path: Nova must then download and convert it.':'The image crossed the network twice: nfs01 → ctl3 → compute01. The _base cache keeps the next boot on compute01 local. Other compute hosts still download.'};
  }
  if(sc==='copy'){
    add('cli','ext','Client','Request a copy to the other store','<code>glance image-import --import-method copy-image --stores '+O.storeName+' &lt;id&gt;</code>. The image is active in the '+B.storeName+' store.',{status:'active',stores:B.storeName,loc:B.loc},{check:'glance image-import --import-method copy-image --stores '+O.storeName+' <id>'});
    if(f==='policy'){api('gapi1','Policy copy_image denies the call','The default rule of <code>copy_image</code> is <code>rule:context_is_admin</code>. alice has the member role on demo. She owns the image, but owning is not enough.',{http:'403 · copy_image'},{obs:'HTTP 403. No task and no staged data.',check:'oslopolicy-checker --policy /etc/glance/policy.yaml --access token.json --rule copy_image'});return stop({drop:1})}
    api('gapi1','ctl1 accepts the copy as admin','The admin token passes <code>copy_image</code>. The target store must be in <code>enabled_backends</code> and must not hold the image already. The image stays active during the copy.',{task:'processing'},{obs:'The reserved property <code>os_glance_importing_to_stores</code> lists '+O.storeName+'.'});
    store(B.store,'ctl1 reads the existing data','The task reads the image from its current location.',{});
    add('stg1','none','Staging','The data is copied to staging','copy-image also passes through the staging store. A 3.5 GiB raw image needs 3.5 GiB of free staging space on ctl1.',{staged:'ctl1 only'});
    writeStore(B.otherNode,{});
    if(f==='target')return stop({drop:1,title:'The write to the target store fails',desc:O.storeName==='ceph'?'The Ceph cluster rejects the write: a cephx error or a full pool.':'The NFS share is full or read-only.',s:{task:'failure',stores:B.storeName},obs:'<code>os_glance_failed_import</code> lists '+O.storeName+'. The image stays active in '+B.storeName+'.',check:'openstack image show <id> -c properties | grep os_glance'});
    add('db','ctl','Database','The image has two locations','The record lists both stores. Each location counts against <code>image_size_total</code>: one image in two stores counts twice.',{stores:'file, ceph',loc:'2 locations',task:'success',staged:'deleted'},{check:'openstack image show <id> -c stores'});
    return {hops:H,kind:'copy-image',meaning:'The copy did not change the ID or the status. It added a location. Check disk_format after a copy into Ceph: Nova clones only raw images. Nova can trigger the same copy when <code>[libvirt] images_rbd_glance_store_name</code> names the local RBD store.'};
  }
  if(sc==='share'){
    add('cli','ext','Client','alice adds project ops as a member','<code>openstack image add project ubuntu-24.04 ops</code> sends <code>POST /v2/images/&lt;id&gt;/members</code>.',{status:'active',vis:f==='private'?'private':'shared'},{check:'openstack image member list ubuntu-24.04'});
    if(f==='private'){api('gapi1','Glance refuses the member','Only images with visibility shared can have members. alice created this image with <code>--private</code>.',{http:'403 · not a shared image'},{obs:'The CLI prints a 403 error. The member list stays empty.',check:'openstack image show ubuntu-24.04 -c visibility'});return stop({drop:1})}
    api('gapi1','ctl1 creates the membership','Policy <code>add_member</code> allows a member of the owner project. The member row gets status pending. Only the member can change that status.',{member:'pending'});
    add('db','ctl','Database','The member row exists','The row links the image ID and the project ID of ops.',{});
    add('ops','ext','Project ops','ops lists images','<code>openstack image list</code> in project ops. By default, the list shows shared images only when the member status is accepted.',{},{obs:'The image is not in the list. <code>openstack image show &lt;id&gt;</code> by ID works.',check:'openstack image list --shared'});
    if(f==='pending')return stop({drop:1,title:'The image stays invisible to ops',desc:'Nobody in ops accepts the membership. alice cannot accept for them: the owner cannot change the status of a member.',obs:'The member list shows ops with status pending.'});
    add('ops','ext','Project ops','ops accepts the image','<code>openstack image set --accept &lt;id&gt;</code> sends <code>PUT /v2/images/&lt;id&gt;/members/&lt;ops-id&gt;</code>. Policy <code>modify_member</code> requires the project of the token to be the member.',{},{check:'openstack image set --accept <id>'});
    api('gapi2','ctl2 records the new status','The member status becomes accepted. The image now appears in the lists of ops.',{member:'accepted'});
    add('ops','ext','Project ops','ops sees and boots the image','A member of ops can download or boot the image. Sharing is not transitive: ops cannot add another project.',{},{check:'openstack image list --shared'});
    return {hops:H,kind:'Sharing',meaning:'Visibility decides who may be a member. The member status decides only whether the image appears in the member list. Access by ID follows the membership.'};
  }
  /* delete with delayed delete */
  add('cli','ext','Client','Delete the image','<code>openstack image delete ubuntu-24.04</code> sends <code>DELETE /v2/images/&lt;id&gt;</code>. The lab sets <code>delayed_delete = True</code> and <code>scrub_time = 43200</code>.',{status:'active',stores:B.storeName,loc:B.loc},{check:'grep -E "delayed_delete|scrub_time" /etc/glance/glance-api.conf'});
  if(f==='protected'){api('gapi1','Glance refuses to delete a protected image','The image has <code>protected = True</code>. Nobody can delete it, admin included, until somebody sets protected to False.',{http:'403 · protected'},{check:'openstack image show ubuntu-24.04 -c protected'});return stop({drop:1})}
  api('gapi1','ctl1 marks the image pending_delete','Policy <code>delete_image</code> allows a member of the owner project. With delayed delete, glance-api changes only the database. It returns 204 at once. The data stays in the store.',{status:'pending_delete',http:'204'},{obs:'<code>openstack image show &lt;id&gt;</code> now returns 404 to users. The data still exists.'});
  add('db','ctl','Database','The row waits for the scrubber','The status pending_delete is not visible to users. The image is not recoverable through the API.',{});
  if(f==='noscrub'){add('scrub','ctl','ctl1','No scrubber runs','glance-scrubber does not run as a daemon or from cron. Nothing deletes the data. The store fills up with the data of deleted images.',{},{drop:1,obs:'The store usage grows while the number of images falls.',check:'systemctl status glance-scrubber'});return {hops:H,kind:'Delayed delete'}}
  add('scrub','ctl','ctl1','glance-scrubber finds the image','The scrubber runs as a daemon and wakes up every <code>wakeup_time</code> seconds. It selects images in pending_delete for longer than <code>scrub_time</code>. It needs the same <code>[database]</code> and <code>[glance_store]</code> settings as glance-api.',{},{check:'grep -E "daemon|wakeup_time|scrub_time" /etc/glance/glance-scrubber.conf'});
  if(v==='ceph'){
    add('pimg','tun','Ceph','The scrubber deletes the RBD image','The RBD driver must unprotect and remove <code>snap</code>, then remove the image.',{});
    if(f==='inuse')return stop({drop:1,title:'The snapshot has a dependent clone',desc:'vm-a still boots from <code>vms/&lt;uuid&gt;_disk</code>, a clone of <code>images/&lt;id&gt;@snap</code>. Ceph refuses to remove a snapshot that has children. The data stays and the image stays pending_delete.',obs:'The scrubber log reports that the image is in use.',check:'rbd children images/<id>@snap'});
  }else store('nfsx','The scrubber deletes the file','The file driver removes <code>/var/lib/glance/images/&lt;id&gt;</code> through the NFS mount of ctl1.',{});
  add('db','ctl','Database','The image is deleted','The row now has status deleted. <code>glance-manage db purge</code> can remove old rows later. Upstream warns against purging the images table in production (OSSN-0075).',{status:'deleted',loc:'none'});
  return {hops:H,kind:'Delayed delete',meaning:'The API answered in milliseconds, but the data stayed until the scrubber ran. Without a scrubber, delayed delete leaks storage. With an RBD clone parent, the data cannot leave until the clone is flattened or deleted.'};
}

/* ---------- sequence diagrams ---------- */
const GSEQ={
  import:[
    {title:'glance-direct with local staging',lanes:['Client','HAProxy','glance-api ctl1','glance-api ctl2','Store'],msgs:[
      [0,2,'POST /v2/images → queued','api'],[0,2,'PUT /images/<id>/stage (data) → uploading','api'],[2,2,'write staging/<id> on ctl1','local'],
      [0,1,'POST /images/<id>/import {glance-direct}','api'],[1,3,'routed to ctl2','api'],[3,2,'forward to worker_self_reference_url of ctl1','api'],
      [2,2,'task: plugins, format inspection, hashes','local'],[2,4,'glance_store add() → location','pkt'],[2,2,'status active, staging file deleted','db']]},
    {title:'web-download',lanes:['Client','glance-api ctl2','Import filters','Web server','Store'],msgs:[
      [0,1,'POST /v2/images → queued','api'],[0,1,'POST /import {web-download, uri}','api'],[1,2,'check scheme, host, port; block loopback and link-local','local'],
      [2,1,'accepted → 202, task starts','local'],[1,3,'GET uri (address checked and pinned)','pkt'],[1,1,'write staging/<id> on ctl2','local'],[1,4,'glance_store add() → location','pkt'],[1,1,'status active','db']]},
    {title:'copy-image to a second store',lanes:['Admin','glance-api ctl1','Store file','Staging ctl1','Store ceph'],msgs:[
      [0,1,'POST /import {copy-image, stores:[ceph]}','api'],[1,1,'policy copy_image (admin by default)','local'],[1,2,'read data from the current location','pkt'],
      [1,3,'stage a full copy','local'],[1,4,'glance_store add() to ceph','pkt'],[1,1,'add location; image stays active','db']]},
    {title:'glance-download from another region',lanes:['Client','glance-api region B','Keystone','glance-api region A','Store B'],msgs:[
      [0,1,'POST /v2/images → queued','api'],[0,1,'POST /import {glance-download, glance_image_id, glance_region}','api'],[1,2,'find the image endpoint of region A','api'],
      [1,3,'GET image record and data with the user token','pkt'],[1,1,'copy extra_properties (hw_, trait:, os_distro …)','local'],[1,4,'glance_store add() → location','pkt'],[1,1,'status active','db']]}
  ],
  scrub:{title:'Delayed delete and the scrubber',lanes:['Client','glance-api','glance database','glance-scrubber','Store'],msgs:[
    [0,1,'DELETE /v2/images/<id>','api'],[1,2,'status pending_delete (data kept)','db'],[1,0,'204 No Content','api'],[3,3,'wake up every wakeup_time','local'],
    [3,2,'select pending_delete older than scrub_time','db'],[3,4,'delete data (RBD: unprotect snap, remove)','pkt'],[3,2,'status deleted','db']]}
};

/* 03.1 One image, how many copies? A containment picture: the record, its locations in two stores, and the copies
   outside Glance (the compute image cache and the RBD clones).
   o.focus: 'rec' | 'store' | 'copy' highlights one kind of object. o.on: keys that answer a request (others are muted).
   o.status / o.stores replace the record values. */
function glanceMapSVG(o={}){
  const id=o.id||'gm',INK='#1b2430',LINE='#8e97a0',HOST='#f3f6f8',MUT='#56606c',ACC='#a0186a',WASH='#f4e2ec',PAPER='#fbfcfd',DATA='#b06a00',on=o.on?new Set(o.on):null;
  const grp=k=>k==='rec'?'rec':/^(s-|l-)/.test(k)?'store':'copy';
  const dim=k=>on?(on.has(k)?'':' opacity="0.3"'):(o.focus&&grp(k)!==o.focus?' opacity="0.28"':'');
  const hl=k=>!!(on&&on.has(k)),stroke=k=>hl(k)?' stroke="'+ACC+'" stroke-width="2.5"':' stroke="'+LINE+'" stroke-width="1.2"';
  const TB=(x,y,t,sz,fill,anchor)=>'<text x="'+x+'" y="'+y+'"'+(anchor?' text-anchor="'+anchor+'"':'')+' style="fill:'+fill+';font-size:'+sz+'px;font-weight:600">'+t+'</text>';
  const TS=(x,y,t,sz,fill,anchor,mono)=>'<text x="'+x+'" y="'+y+'"'+(anchor?' text-anchor="'+anchor+'"':'')+' style="fill:'+fill+';font-size:'+sz+'px'+(mono?';font-family:var(--font-outlier,monospace)':'')+'">'+t+'</text>';
  /* pictograms: an RBD image (a block strip) and a file (a page with a folded corner) */
  const rbd=(x,y,w,label,k)=>{const c=hl(k)?ACC:LINE;let s='<rect x="'+x+'" y="'+y+'" width="'+w+'" height="30" fill="'+(hl(k)?WASH:PAPER)+'" stroke="'+c+'" stroke-width="'+(hl(k)?2.5:1.2)+'"/>';
    for(let i=0;i<3;i++)s+='<rect x="'+(x+8+i*9)+'" y="'+(y+8)+'" width="5" height="14" fill="'+MUT+'"/>';return s+TS(x+36,y+20,label,12,INK,null,true)};
  const file=(x,y,w,label,k)=>{const c=hl(k)?ACC:LINE;return '<path d="M'+x+' '+y+' h'+(w-12)+' l12 12 v18 h'+(-w)+' Z" fill="'+(hl(k)?WASH:PAPER)+'" stroke="'+c+'" stroke-width="'+(hl(k)?2.5:1.2)+'"/>'+TS(x+10,y+20,label,12,INK,null,true)};
  const line=(d,c,dash,k)=>'<path d="'+d+'" fill="none" stroke="'+(hl(k)?ACC:c)+'" stroke-width="2.5"'+(dash?' stroke-dasharray="7 5"':'')+'/>';
  let s='<svg xmlns="http://www.w3.org/2000/svg" class="topo glancemap" viewBox="0 0 1000 560" role="img" aria-labelledby="'+id+'-t '+id+'-d"><title id="'+id+'-t">One image, how many copies?</title><desc id="'+id+'-d">The record of ubuntu-24.04 in the glance database has two locations. One points to the RBD image images/ID with its protected snapshot snap in the Ceph pool images, the Glance store ceph. The other points to the file ID in the Glance store file, an NFS export of nfs01 mounted on every controller. Outside Glance, Ceph holds two clones of images/ID@snap: the root disk of vm-a in the pool vms and a bootable volume in the pool volumes. compute01 with local disks holds a downloaded copy in its image cache _base.</desc>';
  /* Ceph cluster: pool images (Glance store ceph), pool vms (Nova), pool volumes (Cinder) */
  s+='<rect x="20" y="20" width="960" height="190" fill="'+HOST+'" stroke="'+LINE+'" stroke-width="1.2"/>'+TB(34,46,'Ceph cluster',18,INK)+TS(966,44,'MON .61–.63',13,MUT,'end');
  s+='<g'+dim('s-ceph')+'><rect x="36" y="60" width="300" height="136" fill="none"'+stroke('s-ceph')+'/>'+TB(48,82,'pool images',15,INK)+TS(324,81,'Glance store ceph',12,MUT,'end')+rbd(48,96,276,'images/&lt;id&gt;','s-ceph')+'<rect x="48" y="140" width="190" height="28" fill="'+(hl('s-ceph')?WASH:'#e3e7ec')+'" stroke="'+(hl('s-ceph')?ACC:LINE)+'" stroke-width="1.25"/>'+TS(58,159,'@snap · protected',12,INK,null,true)+'</g>';
  s+='<g'+dim('vms')+'><rect x="352" y="60" width="300" height="136" fill="none"'+stroke('vms')+'/>'+TB(364,82,'pool vms',15,INK)+TS(640,81,'Nova, Ceph layout',12,MUT,'end')+rbd(364,96,276,'vms/&lt;vm-a uuid&gt;_disk','vms')+TS(364,150,'parent: images/&lt;id&gt;@snap',12,MUT,null,true)+TS(364,170,'root disk of vm-a',12,MUT)+'</g>';
  s+='<g'+dim('vol')+'><rect x="668" y="60" width="296" height="136" fill="none"'+stroke('vol')+'/>'+TB(680,82,'pool volumes',15,INK)+TS(952,81,'Cinder',12,MUT,'end')+rbd(680,96,272,'volumes/volume-&lt;id&gt;','vol')+TS(680,150,'parent: images/&lt;id&gt;@snap',12,MUT,null,true)+TS(680,170,'a bootable volume',12,MUT)+'</g>';
  /* clone lines from the snapshot */
  s+='<g'+dim('c-vms')+'>'+line('M238 154 H344 V203 H500 V196',DATA,false,'c-vms')+'</g><g'+dim('c-vol')+'>'+line('M500 203 H816 V196',DATA,false,'c-vol')+'</g>';
  /* the record */
  const rows=[['name','ubuntu-24.04'],['id','&lt;id&gt;'],['status',o.status||'active'],['disk_format','raw'],['os_hash_value','9f86d0…'],['stores',o.stores||'ceph,file']];
  s+='<g'+dim('rec')+'><rect x="340" y="250" width="320" height="226" fill="'+(hl('rec')?WASH:PAPER)+'"'+stroke('rec')+'/><line x1="340" y1="284" x2="660" y2="284" stroke="'+LINE+'" stroke-width="1.2"/>'+TB(500,273,'Image record · glance database',15,INK,'middle');
  rows.forEach(([k,v],i)=>{const y=310+i*27,ch=(k==='status'&&o.status)||(k==='stores'&&o.stores);s+=TS(356,y,k,13,MUT)+TS(644,y,v,13,ch?ACC:INK,'end',true)});
  s+=TS(500,466,'Read with glance-api over HTTPS :9292',12,MUT,'middle')+'</g>';
  /* locations */
  s+='<g'+dim('l-ceph')+'>'+line('M400 250 V228 H186 V196',INK,false,'l-ceph')+TS(410,243,'location rbd://…/images/&lt;id&gt;/snap',12,hl('l-ceph')?ACC:INK)+'</g>';
  s+='<g'+dim('l-file')+'>'+line('M340 380 H300',INK,false,'l-file')+'</g>';
  /* file store */
  s+='<g'+dim('s-file')+'><rect x="20" y="290" width="280" height="150" fill="none"'+stroke('s-file')+'/>'+TB(32,313,'Glance store file',15,INK)+TS(32,333,'/var/lib/glance/images',12,MUT,null,true)+TS(32,351,'NFS from nfs01:/srv/glance',12,MUT)+file(32,366,256,'&lt;id&gt;','s-file')+TS(32,424,'location file:///var/lib/…/&lt;id&gt;',12,hl('l-file')?ACC:INK)+'</g>';
  /* compute01 with local disks */
  s+='<g'+dim('cmp')+'><rect x="700" y="250" width="280" height="190" fill="none"'+stroke('cmp')+'/>';
  for(const dy of [0,8,16])s+='<rect x="714" y="'+(262+dy)+'" width="30" height="5" fill="'+MUT+'"/>';
  s+=TB(754,279,'compute01',17,INK)+TS(968,278,'local disks',12,MUT,'end')+TS(714,308,'/var/lib/nova/instances',12,MUT,null,true)+file(714,320,252,'_base/&lt;sha1 of id&gt;','cmp')+'<rect x="714" y="374" width="252" height="30" fill="'+PAPER+'" stroke="'+LINE+'" stroke-width="1.2"/><rect x="714" y="374" width="252" height="8" fill="'+MUT+'"/>'+TS(724,398,'vm-a disk: qcow2 overlay',12,INK)+TS(714,428,'the overlay points to the _base file',12,MUT)+'</g>';
  s+='<g'+dim('dl')+'>'+line('M660 340 H700',DATA,true,'dl')+TS(680,332,'GET',12,hl('dl')?ACC:DATA,'middle')+'</g>';
  /* legend */
  s+='<g>'+line('M20 520 H60',INK,false,'')+TS(68,525,'location in the record',14,INK)+line('M280 520 H320',DATA,false,'')+TS(328,525,'clone: shares data, copies nothing',14,INK)+line('M620 520 H660',DATA,true,'')+TS(668,525,'download through glance-api',14,INK)+'</g>';
  return s+'</svg>';
}

/* standalone SVG exports (tools/export-svg.mjs) */
const FIGURES=[
  {file:'glance-image-copies.svg',svg:()=>glanceMapSVG({id:'gmx'})},
  {file:'glance-architecture.svg',model:()=>glanceModel('file'),opts:{id:'ga'}},
  {file:'import-glance-direct.svg',model:()=>glanceModel('file'),opts:{id:'gd',route:glanceWalk('file','direct').hops,animate:false}},
  {file:'boot-from-file-store.svg',model:()=>glanceModel('file'),opts:{id:'bf',route:glanceWalk('file','boot').hops,animate:false}},
  {file:'boot-rbd-clone.svg',model:()=>glanceModel('ceph'),opts:{id:'br',route:glanceWalk('ceph','boot').hops,animate:false}},
  {file:'copy-image.svg',model:()=>glanceModel('file'),opts:{id:'gc',route:glanceWalk('file','copy').hops,animate:false}}
];
if(typeof module!=='undefined')module.exports={GV,glanceModel,GFOCUS,GSTATE,GSC,glanceFaults,glanceWalk,GSEQ,glanceMapSVG,FIGURES};
