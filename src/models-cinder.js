/* Cinder guide models (/cinder/). Plain data for topoSVG and seqSVG in src/diagram-lib.js,
   plus the request walks of the explorer. Authoritative copy: this file.
   tools/build.mjs inlines it into <script id="models"> in cinder/index.html.
   Colour roles: ext = public API (HTTPS), ctl = database and RPC, tun = data path, lan1 = guest NIC. */

/* ---------- the lab: one layout for every back end ---------- */
const CV={
  lvm:{type:'fast-lvm',host:'storage01@lvm-1#lvm',store:'vg',name:'LVM + iSCSI (LIO)',
    dev:['iscsid · /dev/sdb','iSCSI session to .50:3260'],qemu:['QEMU','host block device'],
    conn:'iscsi · iqn.2010-10.org.openstack:volume-<id> · 10.30.0.50:3260',hdev:'/dev/sdb (by-path …iscsi…-lun-0)'},
  ceph:{type:'standard',host:'storage01@ceph#ceph',store:'pvol',name:'Ceph RBD',
    dev:['libvirt secret','client.cinder key'],qemu:['QEMU · librbd','network disk'],
    conn:'rbd · volumes/volume-<id> · MON .61–.63 · client.cinder',hdev:'none: QEMU opens RBD with librbd'},
  nfs:{type:'nfs',host:'storage01@nfs-1#nfs',store:'nfsx',name:'NFS',
    dev:['NFS mount','10.30.0.70:/srv/cinder'],qemu:['QEMU','file volume-<id>'],
    conn:'nfs · 10.30.0.70:/srv/cinder · volume-<id>',hdev:'file on the NFS mount of compute01'}
};
function cinderModel(v='ceph'){
  const B=CV[v],N={},E=[],p=(i,x,y,w,label,sub,o={})=>{N[i]={t:'proc',x,y,w,h:42,label,sub,...o}},e=(a,b,o={})=>E.push([a,b,o]);
  const G=[{x:10,y:122,w:550,h:140,label:'Controller roles'},{x:580,y:122,w:410,h:140,label:'storage01 · .50',sub:'cinder-volume host'},
    {x:10,y:330,w:440,h:170,label:'compute01 · .11'},{x:470,y:330,w:140,h:170,label:'nfs01 · .70'},{x:630,y:330,w:360,h:170,label:'Ceph cluster',sub:'MON .61–.63'}];
  p('cli',110,28,200,'Client · openstack CLI','REST over HTTPS',{h:36,stop:1});
  N.api={t:'bar',x1:10,x2:990,y:66,label:'API endpoints · HTTPS · Keystone token on every call',net:'ext',lx:226};
  N.mq={t:'bar',x1:10,x2:990,y:100,label:'MariaDB (cinder database) · RabbitMQ (RPC)',net:'ctl',lx:226};
  p('capi',85,162,130,'cinder-api','token · policy · quota');p('csch',225,162,130,'cinder-scheduler','filters · weighers');
  p('napi',365,162,130,'nova-api','nova-conductor');p('glance',495,162,110,'Glance','image API');
  p('cvol',660,162,140,'cinder-volume','lvm-1 · ceph · nfs-1');p('cbak',900,162,140,'cinder-backup','Ceph backup driver');
  p('lio',635,236,90,'LIO target','iSCSI :3260');p('vg',738,236,90,'VG','cinder-volumes');
  p('rbd',835,236,84,'RBD driver','librados');p('mnt',935,236,84,'NFS mount','storage01');
  N.sto={t:'bar',x1:10,x2:990,y:300,label:'Storage network · 10.30.0.0/24',net:'tun',lx:470};
  p('ncomp',105,375,150,'nova-compute','os-brick connector');N.vmA={t:'vm',x:350,y:375,w:120,h:42,label:'VM A',sub:'/dev/vdb = vol-a',net:'lan1',stop:1};
  p('dev',105,455,170,B.dev[0],B.dev[1]);p('qemu',350,455,150,B.qemu[0],B.qemu[1]);
  p('nfsx',540,415,110,'NFS export','/srv/cinder');
  p('pvol',695,415,100,'pool volumes','ceph back end');p('pimg',810,415,100,'pool images','Glance store');p('pbak',925,415,96,'pool backups','cinder-backup');
  /* API and RPC */
  e('cli','api',{net:'ext'});
  e('capi','api',{net:'ext',x:60});e('capi','mq',{net:'ctl',x:110});e('csch','mq',{net:'ctl'});
  e('napi','api',{net:'ext',x:340});e('napi','mq',{net:'ctl',x:390});e('glance','api',{net:'ext'});
  e('cvol','api',{net:'ext',x:612,dash:true});e('cvol','mq',{net:'ctl',x:700});e('cbak','mq',{net:'ctl',x:930});
  e('ncomp','api',{net:'ext',x:155,jump:1});
  e('napi','ncomp',{net:'ctl',dash:'5 4',label:'RPC (Nova)',jump:1,pts:[[365,183],[365,318],[135,318],[135,354]]});
  /* storage01 */
  e('cvol','lio',{my:198});e('cvol','vg',{my:198});e('vg','lio');e('cvol','rbd',{my:198});e('cvol','mnt',{my:198});
  e('lio','sto',{net:'tun'});e('rbd','sto',{net:'tun'});e('mnt','sto',{net:'tun'});e('cbak','sto',{net:'tun',x:885});
  e('glance','sto',{net:'tun'});
  /* back ends */
  e('nfsx','sto',{net:'tun'});e('pvol','sto',{net:'tun'});e('pimg','sto',{net:'tun'});e('pbak','sto',{net:'tun'});
  /* compute01 */
  e('ncomp','dev',{label:'os-brick'});e('ncomp','vmA',{dash:true,label:'libvirt'});e('qemu','vmA',{net:'lan1',label:'virtio-blk'});
  if(v==='ceph'){e('dev','qemu',{dash:true,label:'secret'});e('qemu','sto',{net:'tun',x:418})}
  else{e('dev','qemu',{net:'tun',label:v==='lvm'?'/dev/sdb':'file'});e('dev','sto',{net:'tun',x:185})}
  return {w:1000,h:510,nodes:N,edges:E,groups:G,title:'Cinder in the example cloud: '+B.name+' attachment on compute01',
    desc:'Clients call cinder-api. cinder-api, cinder-scheduler, cinder-volume and cinder-backup share the cinder database and RabbitMQ. cinder-volume on storage01 serves three back ends: LVM exported by LIO over iSCSI, Ceph RBD through librados and NFS. On compute01, nova-compute uses os-brick to attach the volume. '+(v==='ceph'?'QEMU opens the RBD image with librbd and talks to the Ceph cluster directly.':'QEMU opens a '+(v==='lvm'?'host block device from an iSCSI session':'file on an NFS mount')+'.')+' No Cinder service is on the guest I/O path.'};
}
/* node focus sets for the architecture figure */
const CFOCUS={control:['cli','capi','csch','napi','cvol','cbak','ncomp','glance','lio','vg','rbd','mnt'],data:['vmA','qemu','dev','lio','vg','pvol','nfsx','pimg','pbak','glance']};

/* ---------- request walks ---------- */
const CSTATE=[['status','Volume status'],['type','Volume type'],['host','host@backend#pool'],['att','Attachment'],['attach','attach_status'],['conn','connection_info'],['dev','Host device'],['snap','Snapshot'],['bak','Backup'],['mig','migstat'],['nameid','name_id']];
const CSC=[['create','Create an empty volume'],['image','Create a volume from an image'],['attach','Attach vol-a to VM A'],['snapshot','Snapshot vol-a'],['backup','Back up vol-a'],['retype','Retype vol-a to another back end']];
function cinderFaults(v,sc){
  const f={create:[['novalid','No valid back end (capacity or extra specs)'],['driver','Driver error on the back end']],
    image:[['novalid','No valid back end (capacity or extra specs)'],v==='ceph'?['driver','client.cinder cannot read pool images']:['glance','Image download from Glance fails']],
    attach:[['rpc','cinder-volume does not answer the connection request'],v==='lvm'?['iscsi','iSCSI login from compute01 fails']:v==='ceph'?['secret','libvirt secret missing on compute01']:['mount','NFS mount on compute01 is denied']],
    snapshot:[['driver','Driver error on the back end'],['rpc','cinder-volume service is down']],
    backup:[['source','cinder-backup cannot read the source volume'],['dest','Write to pool backups is rejected']],
    retype:[['novalid','No valid back end for the new type'],['copy','Generic data copy fails']]};
  return f[sc];
}
function cinderWalk(v,sc,f='none'){
  const B=CV[v],H=[],S=B.store;
  const add=(n,net,place,title,desc,s={},o={})=>{H.push({n,net,place,title,desc,s,...o});return H[H.length-1]};
  const halt=o=>{Object.assign(H[H.length-1],o);return {hops:H,kind:CSC.find(x=>x[0]===sc)[1]}};
  const client=(title,cmd,s)=>add('cli','ext','Client',title,'The client sends <code>'+cmd+'</code> with a Keystone token. The request names a volume type, a size or a resource ID. It does not name a host.',s,{obs:'The CLI prints the new resource with its first status. The response arrives before the work is done.',fail:'An HTTP 401 means the token failed validation. An HTTP 403 means policy rejected the action. Neither reaches a back end.',check:'openstack volume show vol-a -c status -c os-vol-host-attr:host'});
  const api=(title,desc,s)=>add('capi','ext','Controller · API',title,desc,s,{obs:'cinder-api logs the request ID (req-…) and the result code. The database row exists with the first status.',fail:'Quota, policy or validation errors return HTTP 4xx. The volume row is then not created.',check:'grep req-<id> /var/log/cinder/cinder-api.log'});
  const sched=(title,desc,s)=>add('csch','ctl','Controller · scheduler',title,desc,s,{obs:'The scheduler log lists the back ends that each filter removed, then the weighed result.',fail:'If every pool is filtered out, the scheduler sets status error. A user message records “No valid backend was found”.',check:'openstack volume message list   # or grep "No valid backend" cinder-scheduler.log'});
  const volsvc=(title,desc,s,o={})=>add('cvol','ctl','storage01 · cinder-volume',title,desc,s,{obs:'cinder-volume logs the request ID of the original API call. Its service record must be up.',fail:'A stopped or disconnected service leaves the request unanswered. The status stays at its transitional value.',check:'openstack volume service list --service cinder-volume',...o});
  const store={vg:()=>[add('vg','none','storage01 · LVM','LVM creates the logical volume','The LVM driver creates <code>volume-&lt;id&gt;</code> in the volume group cinder-volumes. With <code>lvm_type = auto</code> it is a thin volume when thin provisioning is available.',{},{obs:'<code>lvs cinder-volumes</code> shows the new volume.',fail:'The volume group has no free space, or the thin pool is full.',check:'lvs -o lv_name,lv_size,data_percent cinder-volumes'})],
    pvol:()=>[add('rbd','ctl','storage01 · RBD driver','The RBD driver connects as client.cinder','cinder-volume opens a librados connection to the MONs with the key of <code>rbd_user</code>. The volume data never passes through cinder-api.',{},{obs:'A client session for client.cinder from 10.30.0.50.',fail:'A wrong key or missing caps return a permission error here.',check:'ceph auth get client.cinder'}),
        add('pvol','tun','Ceph · pool volumes','Ceph stores the RBD image','The driver creates the image <code>volume-&lt;id&gt;</code> in <code>rbd_pool = volumes</code>. RBD images are thin: Ceph allocates objects on the first write.',{},{obs:'<code>rbd info volumes/volume-&lt;id&gt;</code> shows the size and features.',fail:'A full cluster or a full pool quota rejects writes.',check:'rbd -p volumes ls | grep volume-'})],
    nfsx:()=>[add('mnt','ctl','storage01 · NFS driver','The NFS driver uses its mount of the share','cinder-volume mounts each share from <code>nfs_shares_config</code> under <code>nfs_mount_point_base</code>. It then works with files on that mount.',{},{obs:'<code>mount -t nfs,nfs4</code> on storage01 lists 10.30.0.70:/srv/cinder.',fail:'If the share is not mounted, the driver cannot create the file.',check:'mount -t nfs,nfs4 | grep 10.30.0.70'}),
        add('nfsx','tun','nfs01 · export','The volume is a file on the share','The driver creates <code>volume-&lt;id&gt;</code> as a sparse file, because <code>nfs_sparsed_volumes = True</code> by default. The NFS server stores it.',{},{obs:'<code>ls -ls</code> on the share shows the file with a small allocated size.',fail:'An export permission or a full file system stops the create.',check:'ls -ls /srv/cinder/volume-*'})]};
  const back=(st,title,desc,s)=>{if(st==='pvol')add('rbd','ctl','storage01 · RBD driver','The RBD driver returns','The driver call returns to cinder-volume. Only the database update remains.',{});
    if(st==='nfsx')add('mnt','ctl','storage01 · NFS driver','The NFS driver returns','The driver call returns to cinder-volume. Only the database update remains.',{});
    return volsvc(title,desc,s)};
  if(sc==='create'){
    client('Request a 10 GB volume','openstack volume create --size 10 --type '+B.type+' vol-a',{type:B.type});
    api('cinder-api accepts the request','cinder-api validates the token, checks the policy and reserves quota. It writes the volume row with status creating, then casts the request to the scheduler.',{status:'creating'});
    if(f==='novalid')return halt(sched('No pool passes the filters','The scheduler removes every back end. The capabilities filter compares the extra specs of '+B.type+' with each pool. The capacity filter compares the size with the free capacity.',{status:'error'})&&{drop:1});
    sched('The scheduler chooses a pool','The filters keep the pools that match the extra specs of '+B.type+' and that have room for 10 GB. The weigher ranks the rest. The result is written as the host of the volume.',{host:B.host});
    volsvc('cinder-volume receives create_volume','The scheduler casts the request to the queue of '+B.host.split('#')[0]+'. Only this service owns volumes on that back end.',{});
    const st=store[S]();if(f==='driver'){Object.assign(st[st.length-1],{s:{status:'error'},title:v==='lvm'?'LVM has no free space':v==='ceph'?'Ceph rejects the key of client.cinder':'The share is not mounted on storage01'});if(v==='nfs'){H.pop();return halt({drop:1,title:'The share is not mounted on storage01',desc:'cinder-volume cannot use 10.30.0.70:/srv/cinder. The driver has no mounted share for the file, so the create stops on storage01.',s:{status:'error'}})}return halt({drop:1})}
    back(S,'The volume is available','cinder-volume records the provider location and sets status available. No host has connected to the volume yet.',{status:'available'});
    return {hops:H,kind:'Create',meaning:'The request named a type and a size. The scheduler turned the type into a pool, and only the cinder-volume of that pool touched the back end. No compute host is involved until an attachment exists.'};
  }
  if(sc==='image'){
    client('Request a bootable volume from an image','openstack volume create --size 10 --image cirros-raw --type '+B.type+' boot-a',{type:B.type});
    api('cinder-api accepts the request','cinder-api checks the image with Glance, checks that the size is large enough and writes the row with status creating.',{status:'creating'});
    if(f==='novalid')return halt(sched('No pool passes the filters','No pool matches the extra specs of '+B.type+' with room for 10 GB.',{status:'error'})&&{drop:1});
    sched('The scheduler chooses a pool','The filters and weighers choose a pool for '+B.type+'.',{host:B.host});
    volsvc('cinder-volume starts the image copy','cinder-volume first tries a fast path: a clone from the image-volume cache or from the image location. If the back end cannot clone, it uses the generic copy.',{status:'downloading'});
    if(v==='ceph'){
      add('rbd','ctl','storage01 · RBD driver','The RBD driver reads the image location','Glance stores the image in the Ceph pool images. The image is raw, so the driver can clone it instead of copying the data.',{});
      if(f==='driver'){Object.assign(add('pimg','tun','Ceph · pool images','Read access to pool images is denied','client.cinder needs read access to the images pool to clone from it.',{status:'error'}),{drop:1,obs:'A permission error in cinder-volume.log for the clone.',check:'ceph auth get client.cinder | grep images'});return {hops:H,kind:'Create from image'}}
      add('pimg','tun','Ceph · pool images','The image snapshot is the clone parent','The parent is the protected snapshot of the image in pool images. No image data is downloaded.',{},{check:'rbd children images/<image-id>@snap'});
      add('pvol','tun','Ceph · pool volumes','A copy-on-write clone is created','The new image in pool volumes refers to the parent. Ceph copies an object only when the guest first writes it.',{},{check:'rbd info volumes/volume-<id> | grep parent'});
      back('pvol','The volume is available and bootable','cinder-volume copies the image metadata to the volume and sets bootable to true.',{status:'available'});
    }else{
      add('glance','ext','Controller · Glance','cinder-volume downloads the image','The generic path asks the Glance API for the image data. The copy runs inside cinder-volume, not inside cinder-api.',{},{check:'openstack image show cirros-raw -c disk_format -c size'});
      if(f==='glance'){Object.assign(H[H.length-1],{title:'The image download fails',drop:1,s:{status:'error'},obs:'cinder-volume.log shows the HTTP error from Glance for the image ID.'});return {hops:H,kind:'Create from image'}}
      add('pimg','tun','Ceph · pool images','Glance reads the image from its store','Glance stores images in the Ceph pool images in this lab. Glance streams the bytes back over HTTPS.',{});
      add('glance','ext','Controller · Glance','Glance streams the image to cinder-volume','cinder-volume writes the data to a file in <code>image_conversion_dir</code>. <code>qemu-img</code> converts it when the image format is not raw.',{});
      volsvc('cinder-volume converts and writes the image','cinder-volume attaches the new volume locally and writes the converted data to it. <code>volume_copy_bps_limit</code> can limit this copy.',{});
      store[S]();
      back(S,'The volume is available and bootable','cinder-volume sets bootable to true and status available. With the image-volume cache enabled, it also keeps a cached image-volume for the next request.',{status:'available'});
    }
    return {hops:H,kind:'Create from image',meaning:v==='ceph'?'The image and the volume live in the same Ceph cluster. The RBD driver cloned the image snapshot, so no image data crossed the network.':'The image data crossed the network twice: from Ceph to Glance, and from Glance to cinder-volume. The image-volume cache can make the next request a back-end clone.'};
  }
  if(sc==='attach'){
    add('cli','ext','Client','Ask Nova to attach the volume','The client calls Nova, not Cinder: <code>openstack server add volume VM-A vol-a</code>. Nova owns the server. Cinder owns the volume.',{status:'available',attach:'detached',type:B.type,host:B.host},{obs:'The command returns when Nova accepted the request.',fail:'HTTP 409 means the volume or the server is in a conflicting state.',check:'openstack server show VM-A -c status -c volumes_attached'});
    add('capi','ext','Controller · API','Nova reserves the volume','nova-api creates an attachment without a connector: <code>POST /v3/{project_id}/attachments</code>. The attachment reserves the volume for VM A.',{status:'reserved',att:'att-1 · reserved'},{check:'openstack volume attachment list --os-volume-api-version 3.27'});
    add('ncomp','ctl','compute01 · nova-compute','nova-compute collects the connector','Nova sends the request to the compute host of VM A. os-brick reports the connector: host name, IP 10.30.0.11, iSCSI initiator name, multipath flag.',{},{obs:'nova-compute.log shows the attach request with the same request ID chain.',check:'cat /etc/iscsi/initiatorname.iscsi'});
    add('capi','ext','Controller · API','nova-compute updates the attachment with the connector','<code>PUT /v3/{project_id}/attachments/att-1</code> carries the connector. cinder-api sends it to the cinder-volume that owns '+B.host+'.',{});
    if(f==='rpc'){Object.assign(volsvc('No answer from cinder-volume','The RPC call waits for a reply that does not come. Nova fails the attach after the RPC timeout.',{}),{gap:1});return {hops:H,kind:'Attach'}}
    volsvc('cinder-volume creates the connection','The driver creates the export and returns connection_info. '+(v==='lvm'?'LIO creates a target and an ACL for the initiator of compute01.':v==='ceph'?'RBD needs no export: the connection_info names the pool, the image and the MONs.':'NFS needs no export per volume: the connection_info names the share and the file.'),{att:'att-1 · attaching',conn:B.conn});
    add('ncomp','ctl','compute01 · nova-compute','connection_info reaches nova-compute','nova-compute receives connection_info in the response. From here, Cinder services wait. Only compute01 acts.',{});
    if(v==='lvm'){
      add('dev','tun','compute01 · os-brick','os-brick logs in to the iSCSI target','os-brick runs iscsiadm against 10.30.0.50:3260 and waits for the SCSI disk. With multipath enabled, it also builds a multipath device.',{},{obs:'<code>iscsiadm -m session</code> lists the target IQN.',fail:'No session: check the route to 10.30.0.50, TCP 3260 and the ACL.',check:'iscsiadm -m session -P 3 | grep -E "Target|Attached scsi disk"'});
      if(f==='iscsi'){Object.assign(add('lio','tun','storage01 · LIO','No iSCSI session is established','The login times out. The evidence does not show whether the packet, the portal or the ACL failed.',{}),{gap:1});return {hops:H,kind:'Attach'}}
      add('lio','tun','storage01 · LIO','LIO accepts the login','The ACL matches the initiator name of compute01. The LUN maps to the logical volume.',{dev:B.hdev},{check:'targetcli ls /iscsi'});
    }else if(v==='ceph'){
      if(f==='secret'){Object.assign(add('dev','none','compute01 · libvirt','libvirt has no secret for the RBD key','The disk XML refers to the secret UUID from connection_info. libvirt cannot find it, so QEMU cannot authenticate.',{}),{drop:1,obs:'nova-compute.log shows a libvirt error about the secret.',check:'virsh secret-list'});return {hops:H,kind:'Attach'}}
      add('dev','none','compute01 · libvirt','libvirt provides the cephx key','os-brick does not create a host device for RBD in this deployment. libvirt stores the key of client.cinder in a secret with the UUID from <code>rbd_secret_uuid</code>.',{dev:B.hdev},{check:'virsh secret-list'});
    }else{
      add('dev','tun','compute01 · os-brick','os-brick mounts the share','os-brick mounts 10.30.0.70:/srv/cinder under the Nova mount point base on compute01.',{},{check:'mount -t nfs,nfs4 | grep 10.30.0.70'});
      if(f==='mount'){Object.assign(add('nfsx','tun','nfs01 · export','The NFS server denies the mount','The export does not allow 10.30.0.11. The mount fails before QEMU can open the file.',{}),{drop:1,obs:'mount.nfs: access denied by server.',check:'showmount -e 10.30.0.70'});return {hops:H,kind:'Attach'}}
      add('nfsx','tun','nfs01 · export','The NFS server accepts the mount','The export allows compute01. The file volume-&lt;id&gt; is now visible on compute01.',{dev:B.hdev});
    }
    add('qemu','tun','compute01 · QEMU','libvirt attaches the disk to the running guest','nova-compute builds the disk XML from connection_info. '+(v==='ceph'?'QEMU opens volumes/volume-&lt;id&gt; with librbd.':v==='lvm'?'QEMU opens /dev/sdb.':'QEMU opens the file on the mount.'),{},{check:'virsh domblklist instance-<id>'});
    if(v==='ceph')add('pvol','tun','Ceph · pool volumes','QEMU talks to the MONs and OSDs','The guest I/O goes from QEMU to the OSDs that hold the objects. No host block device and no Cinder service is on this path.',{});
    add('vmA','lan1','compute01 · guest','VM A sees /dev/vdb','The guest receives a virtio-blk disk. It does not see iSCSI, RBD or NFS.',{},{check:'lsblk   # inside VM A'});
    add('capi','ext','Controller · API','nova-compute completes the attachment','<code>POST /v3/{project_id}/attachments/att-1/action</code> with <code>os-complete</code>. Cinder marks the volume in-use.',{status:'in-use',attach:'attached',att:'att-1 · attached'});
    return {hops:H,kind:'Attach',meaning:'Three services wrote state: Nova (block device mapping), Cinder (attachment and connection_info) and the host (session, mount or secret). After the attachment completes, guest writes use only compute01 and the back end.'};
  }
  if(sc==='snapshot'){
    client('Request a snapshot','openstack volume snapshot create --volume vol-a snap-a',{status:'available',host:B.host,type:B.type});
    api('cinder-api writes the snapshot row','The volume must be available. An in-use volume needs <code>--force</code>. The snapshot gets status creating. The scheduler is not involved: the snapshot belongs to the host of the volume.',{snap:'snap-a · creating'});
    if(f==='rpc'){Object.assign(volsvc('No cinder-volume consumes the request','The request waits in the queue of '+B.host.split('#')[0]+'. The snapshot stays in creating.',{}),{gap:1});return {hops:H,kind:'Snapshot'}}
    volsvc('cinder-volume receives create_snapshot','cinder-api casts the request directly to the service that owns '+B.host+'.',{});
    if(v==='lvm')add('vg','none','storage01 · LVM','LVM creates a snapshot volume','The LVM driver creates a snapshot of volume-&lt;id&gt; in the same volume group. It shares unchanged extents with its origin.',{},{check:'lvs -o lv_name,origin cinder-volumes'});
    else if(v==='ceph'){add('rbd','ctl','storage01 · RBD driver','The RBD driver takes the snapshot','The driver asks Ceph for an RBD snapshot of volume-&lt;id&gt;.',{});add('pvol','tun','Ceph · pool volumes','Ceph records snapshot-&lt;id&gt;','The snapshot is metadata on the image. Ceph keeps old object versions after new writes.',{},{check:'rbd snap ls volumes/volume-<id>'})}
    else{add('mnt','ctl','storage01 · NFS driver','The NFS driver takes the snapshot','With <code>nfs_snapshot_support = True</code>, the driver freezes the current file and starts a qcow2 overlay file for new writes.',{});add('nfsx','tun','nfs01 · export','A new active file appears on the share','The old file becomes the snapshot. The new overlay file becomes the active image of the volume.',{},{check:'ls -l /srv/cinder/ | grep volume-'})}
    if(f==='driver'){if(v==='nfs')H.pop();Object.assign(H[H.length-1],{drop:1,s:{snap:'snap-a · error'}},v==='nfs'?{title:'The driver refuses: snapshots are disabled',desc:'<code>nfs_snapshot_support</code> is False, the default. The driver raises an error and does not touch the share.',check:'grep nfs_snapshot_support /etc/cinder/cinder.conf'}:{title:'The back end rejects the snapshot'});return {hops:H,kind:'Snapshot'}}
    back(S,'The snapshot is available','cinder-volume sets the snapshot status available. The volume status did not change.',{snap:'snap-a · available'});
    return {hops:H,kind:'Snapshot',meaning:'A snapshot never leaves its back end. It needs the cinder-volume that owns the volume, not the scheduler. Delete the snapshots before you migrate the volume.'};
  }
  if(sc==='backup'){
    client('Request a backup','openstack volume backup create --name bak-a vol-a',{status:'available',host:B.host,type:B.type});
    api('cinder-api writes the backup row','cinder-api sets the volume to backing-up and the backup to creating. Without <code>--force</code>, the volume must be available.',{status:'backing-up',bak:'bak-a · creating'});
    sched('The scheduler chooses a backup host','cinder-api casts the request to the scheduler. The scheduler chooses a cinder-backup service that is up, records its host in the backup row and casts the request to it.',{});
    Object.assign(H[H.length-1],{obs:'The backup row has a host.',fail:'If no cinder-backup service is up, the backup goes to error with the message “Service not found for creating backup”.',check:'openstack volume service list --service cinder-backup'});
    add('cbak','ctl','storage01 · cinder-backup','cinder-backup receives the request','The request reaches the chosen cinder-backup service over RPC. The backup service reads the source and writes the backup repository.',{},{check:'openstack volume service list --service cinder-backup'});
    const src=v==='lvm'?'lio':v==='ceph'?'pvol':'nfsx';
    add(src,'tun',v==='lvm'?'storage01 · LIO':v==='ceph'?'Ceph · pool volumes':'nfs01 · export','cinder-backup reads the volume',v==='lvm'?'cinder-backup attaches the volume with os-brick over iSCSI, like a compute host does.':v==='ceph'?'The Ceph backup driver reads the RBD image. From RBD to RBD it can send only the changes since the last backup.':'cinder-backup mounts the share and reads the file of the volume.',{});
    if(f==='source'){Object.assign(H[H.length-1],{drop:1,title:'cinder-backup cannot read the source',s:{bak:'bak-a · error',status:'available'}});return {hops:H,kind:'Backup'}}
    add('pbak','tun','Ceph · pool backups','The backup data is written to pool backups','<code>backup_driver = cinder.backup.drivers.ceph.CephBackupDriver</code> with <code>backup_ceph_pool = backups</code>. Only the cinder database knows which objects form bak-a.',{},{check:'rbd -p backups ls'});
    if(f==='dest'){Object.assign(H[H.length-1],{drop:1,title:'Ceph rejects the write to pool backups',s:{bak:'bak-a · error',status:'available'}});return {hops:H,kind:'Backup'}}
    add('cbak','ctl','storage01 · cinder-backup','The backup is available','cinder-backup sets the backup available and returns the volume to its previous status.',{status:'available',bak:'bak-a · available'});
    return {hops:H,kind:'Backup',meaning:'A backup copies data to a different store. It survives the loss of the back end. It does not survive the loss of the cinder database unless you export the backup metadata.'};
  }
  /* retype with migration */
  const T=v==='ceph'?'lvm':'ceph',TB=CV[T];
  client('Request a retype to another back end','openstack volume set --type '+TB.type+' --retype-policy on-demand vol-a',{status:'available',host:B.host,type:B.type,mig:'None',nameid:'vol-a ID'});
  api('cinder-api accepts the retype','The new type points to a different volume_backend_name. The policy on-demand allows a migration. The volume must not have snapshots.',{status:'retyping'});
  if(f==='novalid')return halt(sched('No pool passes the filters for '+TB.type,'The scheduler cannot place the volume. The retype fails and the volume keeps its type and host.',{status:'available'})&&{drop:1});
  sched('The scheduler chooses a pool for the new type','The new type selects '+TB.host+'. The source driver cannot retype across back ends, so a migration starts.',{mig:'migrating'});
  volsvc('The destination cinder-volume creates the new volume','A new volume row and a new back-end volume are created on '+TB.host+'.',{});
  store[TB.store]();
  back(TB.store,'cinder-volume copies the data','The generic, host-assisted copy attaches the source and the destination with os-brick on storage01 and copies the blocks. <code>volume_copy_bps_limit</code> applies.',{});
  if(f==='copy'){Object.assign(H[H.length-1],{drop:1,title:'The data copy fails',s:{mig:'None',host:B.host,status:'available'},obs:'On error, migstat returns to None and the host stays the original host.'});return {hops:H,kind:'Retype'}}
  volsvc('cinder-volume swaps the identities','The volume keeps its ID. name_id now refers to the new back-end volume. The old back-end volume is deleted.',{mig:'None',host:TB.host,type:TB.type,nameid:'ID of the new volume',status:'available'});
  return {hops:H,kind:'Retype',meaning:'Retype changed the type, the host and name_id, but not the volume ID. An attached volume would take a different path: Cinder asks Nova to copy the data inside the hypervisor.'};
}

/* ---------- sequence diagrams: the attachment API per back end ---------- */
const CSEQ={
  attach:{
    lvm:{title:'Attach on LVM + iSCSI',lanes:['nova-compute','os-brick (compute01)','cinder-api','cinder-volume','LIO (storage01)'],msgs:[
      [2,2,'POST attachments (no connector): volume reserved','api'],[0,1,'get_connector_properties()','local'],[0,2,'PUT attachments/att-1 {connector}','api'],[2,3,'attachment_update (RPC call)','rpc'],
      [3,4,'create target + ACL for compute01 IQN','local'],[3,2,'connection_info (iscsi)','rpc'],[2,0,'200 OK: connection_info','api'],[0,1,'connect_volume(connection_info)','local'],
      [1,4,'iSCSI login 10.30.0.50:3260','pkt'],[1,0,'/dev/sdb (or /dev/dm-N)','local'],[0,0,'libvirt: attach /dev/sdb as vdb','local'],[0,2,'POST attachments/att-1/action os-complete','api'],[2,2,'volume in-use, attached','db']]},
    ceph:{title:'Attach on Ceph RBD',lanes:['nova-compute','libvirt / QEMU','cinder-api','cinder-volume','Ceph MON + OSD'],msgs:[
      [2,2,'POST attachments (no connector): volume reserved','api'],[0,2,'PUT attachments/att-1 {connector}','api'],[2,3,'attachment_update (RPC call)','rpc'],
      [3,2,'connection_info (rbd: pool, image, MONs, user, secret UUID)','rpc'],[2,0,'200 OK: connection_info','api'],[0,1,'disk XML: network rbd + secret UUID','local'],
      [1,4,'librbd: cephx auth, open volumes/volume-<id>','pkt'],[1,0,'guest sees vdb','local'],[0,2,'POST attachments/att-1/action os-complete','api'],[2,2,'volume in-use, attached','db']]},
    nfs:{title:'Attach on NFS',lanes:['nova-compute','os-brick (compute01)','cinder-api','cinder-volume','NFS server (nfs01)'],msgs:[
      [2,2,'POST attachments (no connector): volume reserved','api'],[0,2,'PUT attachments/att-1 {connector}','api'],[2,3,'attachment_update (RPC call)','rpc'],
      [3,2,'connection_info (nfs: share, file name)','rpc'],[2,0,'200 OK: connection_info','api'],[0,1,'connect_volume: mount share','local'],
      [1,4,'NFS mount 10.30.0.70:/srv/cinder','pkt'],[0,0,'libvirt: attach file as vdb','local'],[0,2,'POST attachments/att-1/action os-complete','api'],[2,2,'volume in-use, attached','db']]}
  },
  migrate:[
    {title:'Driver-assisted migration',lanes:['cinder-api','cinder-scheduler','source cinder-volume','destination back end'],msgs:[[0,1,'migrate_volume_to_host','rpc'],[1,2,'migrate_volume (RPC)','rpc'],[2,3,'driver.migrate_volume(): back end moves the data','pkt'],[2,2,'driver returns True: update host','db'],[2,0,'migstat None, new host','rpc']]},
    {title:'Host-assisted copy, volume available',lanes:['cinder-api','source cinder-volume','destination cinder-volume','storage01 os-brick'],msgs:[[0,1,'migrate_volume (RPC)','rpc'],[1,1,'driver returns False: generic flow','local'],[1,2,'create_volume on destination','rpc'],[1,3,'attach source and destination locally','local'],[3,3,'copy blocks (volume_copy_bps_limit)','pkt'],[1,1,'swap name_id, delete source','db'],[1,0,'migstat None, new host','rpc']]},
    {title:'Attached volume: Nova copies the data',lanes:['cinder-api','source cinder-volume','destination cinder-volume','nova-compute (compute01)'],msgs:[[0,1,'migrate_volume (RPC)','rpc'],[1,2,'create_volume on destination','rpc'],[1,3,'Nova API: swap volume','api'],[3,3,'libvirt copies the disk while VM A runs','pkt'],[3,1,'migrate_volume_completion','api'],[1,1,'swap name_id, delete source','db']]}
  ]
};
/* 02.1 Where does a volume live? A containment picture: volume types select back ends, back ends hold pools,
   pools hold the volume records, and the back-end systems hold the bytes.
   o.focus: 'type' | 'be' | 'data' highlights one kind of object. o.on: keys that answer a request (others are muted).
   o.add: 'new' (vol-d in the ceph pool) | 'retype' (vol-a moved to the lvm pool) | 'snap' (a snapshot of vol-a) */
function cinderMapSVG(o={}){
  const id=o.id||'cm',INK='#1b2430',LINE='#8e97a0',HOST='#f3f6f8',MUT='#56606c',ACC='#a0186a',WASH='#f4e2ec',PAPER='#fbfcfd',DATA='#b06a00',on=o.on?new Set(o.on):null;
  const grp=k=>k.startsWith('t-')?'type':k.startsWith('d-')?'data':'be';
  const dim=k=>on?(on.has(k)?'':' opacity="0.3"'):(o.focus&&grp(k)!==o.focus?' opacity="0.28"':'');
  const hl=k=>!!(on&&on.has(k));
  const TB=(x,y,t,sz,fill,anchor)=>'<text x="'+x+'" y="'+y+'"'+(anchor?' text-anchor="'+anchor+'"':'')+' style="fill:'+fill+';font-size:'+sz+'px;font-weight:600">'+t+'</text>';
  const TS=(x,y,t,sz,fill,anchor,mono)=>'<text x="'+x+'" y="'+y+'"'+(anchor?' text-anchor="'+anchor+'"':'')+' style="fill:'+fill+';font-size:'+sz+'px'+(mono?';font-family:var(--font-outlier,monospace)':'')+'">'+t+'</text>';
  const cyl=(x,y,label,st)=>{const w=70,h=54,f=st==='on'?WASH:st==='ghost'?'none':PAPER,c=st==='on'?ACC:LINE,sw=st==='on'?2.5:1.2,da=st==='ghost'?' stroke-dasharray="5 4"':'';
    return '<path d="M'+x+' '+(y+7)+' v'+(h-14)+' a'+(w/2)+' 7 0 0 0 '+w+' 0 v'+(-(h-14))+'" fill="'+f+'" stroke="'+c+'" stroke-width="'+sw+'"'+da+'/><ellipse cx="'+(x+w/2)+'" cy="'+(y+7)+'" rx="'+(w/2)+'" ry="7" fill="'+f+'" stroke="'+c+'" stroke-width="'+sw+'"'+da+'/>'+TB(x+w/2,y+38,label,13,st==='ghost'?MUT:INK,'middle')};
  const obj=(x,y,w,label,st,sub)=>{const c=st==='on'?ACC:LINE,f=st==='on'?WASH:st==='ghost'?'none':PAPER,da=st==='ghost'?' stroke-dasharray="5 4"':'';
    let s='<rect x="'+x+'" y="'+y+'" width="'+w+'" height="30" fill="'+f+'" stroke="'+c+'" stroke-width="'+(st==='on'?2.5:1.2)+'"'+da+'/>';
    for(let i=0;i<3;i++)s+='<rect x="'+(x+8+i*9)+'" y="'+(y+8)+'" width="5" height="14" fill="'+(st==='ghost'?'#b9c0c8':MUT)+'"/>';
    s+=TS(x+36,y+20,label,12,st==='ghost'?MUT:INK,null,true);if(sub)s+=TS(x,y+48,sub,12,st==='on'?ACC:MUT);return s};
  const arrow=(x1,y,x2,c,dash)=>'<line x1="'+x1+'" y1="'+y+'" x2="'+(x2-9)+'" y2="'+y+'" stroke="'+c+'" stroke-width="2"'+(dash?' stroke-dasharray="6 4"':'')+'/><path d="M'+(x2-10)+' '+(y-6)+' L'+x2+' '+y+' L'+(x2-10)+' '+(y+6)+' Z" fill="'+c+'"/>';
  const R=[160,315,470],BE=[
    {k:'lvm',name:'lvm-1',drv:'LVMVolumeDriver',pool:'storage01@lvm-1#lvm',vols:['vol-c'],more:'+ 11 more',type:['fast-lvm','volume_backend_name=lvm']},
    {k:'ceph',name:'ceph',drv:'RBDDriver',pool:'storage01@ceph#ceph',vols:['vol-a'],more:'+ 339 more',type:['standard · default','volume_backend_name=ceph']},
    {k:'nfs',name:'nfs-1',drv:'NfsDriver',pool:'storage01@nfs-1#nfs',vols:[],more:'25 volumes',type:['nfs','volume_backend_name=nfs']}];
  let s='<svg xmlns="http://www.w3.org/2000/svg" class="topo cindermap" viewBox="0 0 1000 750" role="img" aria-labelledby="'+id+'-t '+id+'-d"><title id="'+id+'-t">Where does a volume live?</title><desc id="'+id+'-d">Four volume types on the left. fast-lvm selects the back end lvm-1, standard (the default) selects ceph, nfs selects nfs-1, and fast-ssd selects nothing because no back end reports volume_backend_name ssd. The host storage01 runs cinder-volume with three back ends. Each back end has one pool: storage01@lvm-1#lvm holds vol-c and 11 more volumes, storage01@ceph#ceph holds vol-a and 339 more, storage01@nfs-1#nfs holds 25 volumes. The bytes are elsewhere: LVM logical volumes in the volume group cinder-volumes on the local disks of storage01, RBD images in the Ceph pool volumes, and files in the export /srv/cinder on nfs01.</desc>';
  /* column heads */
  s+=TB(20,62,'Volume types',16,INK)+TB(730,62,'Where the bytes are',16,INK);
  /* host */
  s+='<g'+dim('host')+'><rect x="230" y="78" width="470" height="545" fill="'+HOST+'" stroke="'+LINE+'" stroke-width="1.2"/>';
  for(const dy of [0,8,16])s+='<rect x="246" y="'+(90+dy)+'" width="30" height="5" fill="'+MUT+'"/>';
  s+=TB(286,107,'storage01',20,INK)+TS(686,106,'10.30.0.50 · cinder-volume host',13,MUT,'end')+'<rect x="245" y="120" width="440" height="30" fill="#fbfcfd" stroke="'+LINE+'" stroke-width="1.2"/>'+TB(465,141,'cinder-volume · enabled_backends = lvm-1,ceph,nfs-1',14,INK,'middle')+'</g>';
  BE.forEach((b,i)=>{const r=R[i],bk='be-'+b.k,tk='t-'+b.k;
    /* type tag and its arrow */
    s+='<g'+dim(tk)+'><rect x="20" y="'+(r+46)+'" width="185" height="48" fill="'+(hl(tk)?WASH:'#e3e7ec')+'" stroke="'+(hl(tk)?ACC:LINE)+'" stroke-width="'+(hl(tk)?2.5:1.2)+'"/>'+TB(30,r+66,b.type[0],15,INK)+TS(30,r+84,b.type[1],12,MUT)+arrow(205,r+70,245,hl(tk)?ACC:INK)+'</g>';
    /* back end, pool and volume records */
    s+='<g'+dim(bk)+'><rect x="245" y="'+r+'" width="260" height="140" fill="none" stroke="'+(hl(bk)?ACC:LINE)+'" stroke-width="'+(hl(bk)?2.5:1.2)+'"/>'+TB(257,r+22,b.name,16,INK)+TS(495,r+21,b.drv,12,MUT,'end');
    s+='<rect x="257" y="'+(r+32)+'" width="236" height="98" fill="'+HOST+'" stroke="'+LINE+'" stroke-width="1.2"/>'+TS(267,r+50,'pool '+b.pool,13,INK,null,true);
    let vx=269;const vs=b.vols.slice();
    if(b.k==='ceph'&&o.add==='new')vs.push('vol-d');
    if(b.k==='lvm'&&o.add==='retype')vs.push('vol-a');
    vs.forEach(v=>{const st=b.k==='ceph'&&v==='vol-a'&&o.add==='retype'?'ghost':hl('v-'+v)?'on':'';s+=cyl(vx,r+62,v,st);vx+=80});
    if(!vs.length)s+=cyl(vx,r+62,'',''),vx+=80;
    s+=TS(vx+4,r+96,b.more,12,MUT)+'</g>';
  });
  /* the data: VG on storage01, the Ceph pool, the NFS export */
  const D=[{k:'lvm',x:522,w:172,head:'VG cinder-volumes',sub:'local disks of storage01',line:null},
    {k:'ceph',x:730,w:250,head:'Ceph · pool volumes',sub:'MON .61–.63',line:'RBD · librados'},
    {k:'nfs',x:730,w:250,head:'nfs01 · /srv/cinder',sub:'10.30.0.70 · NFS export',line:'NFS mount'}];
  D.forEach((d,i)=>{const r=R[i],dk='d-'+d.k;
    s+='<g'+dim(dk)+'><line x1="505" y1="'+(r+70)+'" x2="'+d.x+'" y2="'+(r+70)+'" stroke="'+DATA+'" stroke-width="2.5"/>'+(d.line?TS(612,r+62,d.line,12,DATA,'middle'):'');
    s+='<rect x="'+d.x+'" y="'+r+'" width="'+d.w+'" height="140" fill="none" stroke="'+(hl(dk)?ACC:LINE)+'" stroke-width="'+(hl(dk)?2.5:1.2)+'"/>'+TB(d.x+10,r+22,d.head,15,INK)+TS(d.x+10,r+40,d.sub,12,MUT);
    const w=d.w-20;
    if(d.k==='lvm'){const st=o.add==='retype'?'on':'';s+=obj(d.x+10,r+56,w,o.add==='retype'?'volume-&lt;name_id&gt;':'volume-&lt;id&gt;',st,o.add==='retype'?'vol-a after the retype':'vol-c')}
    if(d.k==='ceph'){const st=o.add==='retype'?'ghost':(hl('v-vol-a')||hl('v-vol-d'))?'on':'';
      s+=obj(d.x+10,r+56,w,o.add==='new'?'volume-&lt;vol-d id&gt;':'volume-&lt;vol-a id&gt;',st,o.add==='retype'?'deleted after the copy':o.add==='snap'?'@snapshot-&lt;id&gt; · same pool':o.add==='new'?'a new RBD image':'vol-a')}
    if(d.k==='nfs')s+=obj(d.x+10,r+56,w,'volume-&lt;id&gt;','','a file on the share');
    s+='</g>';
  });
  /* a type that matches no back end */
  s+='<g'+dim('t-ssd')+'><rect x="20" y="640" width="185" height="48" fill="'+(hl('t-ssd')?WASH:'#e3e7ec')+'" stroke="'+(hl('t-ssd')?ACC:LINE)+'" stroke-width="'+(hl('t-ssd')?2.5:1.2)+'" stroke-dasharray="6 4"/>'+TB(30,660,'fast-ssd',15,INK)+TS(30,678,'volume_backend_name=ssd',12,MUT)+arrow(205,664,262,hl('t-ssd')?ACC:MUT,true)+TB(270,669,'×',20,hl('t-ssd')?ACC:MUT)+TS(290,669,'no pool reports volume_backend_name=ssd',14,hl('t-ssd')?ACC:MUT)+'</g>';
  /* legend */
  s+='<g><rect x="20" y="718" width="30" height="18" fill="'+HOST+'" stroke="'+LINE+'" stroke-width="1.2"/>'+TS(58,732,'contains',14,INK)+arrow(200,727,240,INK)+TS(248,732,'the type selects a back end',14,INK)+'<line x1="520" y1="727" x2="560" y2="727" stroke="'+DATA+'" stroke-width="2.5"/>'+TS(568,732,'where the pool keeps the bytes',14,INK)+'</g>';
  return s+'</svg>';
}

/* standalone SVG exports (tools/export-svg.mjs) */
const FIGURES=[
  {file:'cinder-volume-map.svg',svg:()=>cinderMapSVG({id:'cmx'})},
  {file:'cinder-architecture.svg',model:()=>cinderModel('ceph'),opts:{id:'ca'}},
  {file:'attach-lvm-iscsi.svg',model:()=>cinderModel('lvm'),opts:{id:'al',route:cinderWalk('lvm','attach').hops,animate:false}},
  {file:'attach-ceph-rbd.svg',model:()=>cinderModel('ceph'),opts:{id:'ar',route:cinderWalk('ceph','attach').hops,animate:false}},
  {file:'attach-nfs.svg',model:()=>cinderModel('nfs'),opts:{id:'an',route:cinderWalk('nfs','attach').hops,animate:false}},
  {file:'create-from-image-ceph.svg',model:()=>cinderModel('ceph'),opts:{id:'ci',route:cinderWalk('ceph','image').hops,animate:false}}
];
if(typeof module!=='undefined')module.exports={CV,cinderModel,CFOCUS,CSTATE,CSC,cinderFaults,cinderWalk,CSEQ,cinderMapSVG,FIGURES};
