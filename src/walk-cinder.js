/* The moving messages of the Cinder request explorer. Authoritative copy: this file. tools/build.mjs inlines it into <script id="walk">.
   The steps come from the walk of the guide. This file adds the place of each component, the host frames, and for each step
   the phase and the messages with their real sender. The format is explained at Flow.fromWalk in src/flow.js:
   "title prefix :: from>to+label ; ..."  kinds: + API, ~ database, RPC or management, * data, % LAN 1, & LAN 2, = work inside the component. */
const WALK={
  cells:{cli:[0,0],capi:[1,0],csch:[2,0],napi:[2,0],glance:[3,0],cvol:[0,1],cbak:[1,1],rbd:[2,1],vg:[3,1],mnt:[3,1],lio:[4,1],pimg:[1,2],pvol:[2,2],pbak:[3,2],nfsx:[4,2],ncomp:[0,3],dev:[1,3],qemu:[2,3],vmA:[3,3]},
  frames:[['Controller roles',['capi','csch','napi','glance']],['storage01',['cvol','cbak','lio','vg','rbd','mnt']],['Ceph cluster',['pvol','pimg','pbak']],['nfs01',['nfsx']],['compute01',['ncomp','dev','qemu','vmA']]],
  names:{cli:'openstack CLI',vg:'LVM volume group',dev:'Host connection'},
  moves:{
create:`# Accept
Request a 10 GB :: =Create a volume
cinder-api accepts :: cli>capi+POST /volumes
# Schedule
The scheduler chooses :: capi>csch~Create a volume
No pool passes :: capi>csch~Create a volume
# Create
cinder-volume receives :: csch>cvol~Create in this pool
LVM creates :: cvol>vg*Create 10 GB
LVM has no free space :: cvol>vg*Create 10 GB
The RBD driver connects :: cvol>rbd~Create the volume
Ceph stores :: rbd>pvol*Create 10 GB
Ceph rejects :: rbd>pvol*Create 10 GB
The RBD driver returns :: pvol>rbd*Created
The NFS driver uses :: cvol>mnt~Create the volume
The volume is a file :: mnt>nfsx*Create 10 GB
The share is not mounted :: cvol>mnt~Create the volume
The NFS driver returns :: nfsx>mnt*Created
# Report
The volume is available :: @>cvol~Volume is ready`,
image:`# Accept
Request a bootable :: =Create a boot volume
cinder-api accepts :: cli>capi+POST /volumes
# Schedule
The scheduler chooses :: capi>csch~Create a volume
No pool passes :: capi>csch~Create a volume
# Copy
cinder-volume starts :: csch>cvol~Create from the image
cinder-volume downloads :: cvol>glance+GET the image
The image download fails :: cvol>glance+GET the image
Glance reads :: glance>pimg*Read the image
Glance streams :: pimg>glance*Image data
cinder-volume converts :: glance>cvol*Image data
The RBD driver reads :: cvol>rbd~Clone the image
The image snapshot :: rbd>pimg*Open the snapshot
Read access to pool :: rbd>pimg*Open the snapshot
A copy-on-write clone :: rbd>pvol*Clone the snapshot
LVM creates :: cvol>vg*Write the image
The NFS driver uses :: cvol>mnt~Write the image
The volume is a file :: mnt>nfsx*Write the image
The RBD driver returns :: pvol>rbd*Created
The NFS driver returns :: nfsx>mnt*Written
# Report
The volume is available :: @>cvol~Volume is ready`,
attach:`# Reserve
Ask Nova :: =Attach vol-a
Nova reserves :: cli>napi+Attach vol-a ; napi>capi+Reserve the volume
# Connect
nova-compute collects :: napi>ncomp~Attach vol-a
nova-compute updates :: ncomp>capi+Connector
cinder-volume creates :: capi>cvol~Connector
No answer from cinder-volume :: capi>cvol~Connector
connection_info :: cvol>capi~Connection details ; capi>ncomp+Connection details
os-brick logs in :: ncomp>dev~Log in to the target
LIO accepts :: dev>lio*iSCSI login
No iSCSI session :: dev>lio*iSCSI login
libvirt provides :: ncomp>dev~Key of client.cinder
libvirt has no secret :: ncomp>dev~Key of client.cinder
os-brick mounts :: ncomp>dev~Mount the share
The NFS server accepts :: dev>nfsx*Mount
The NFS server denies :: dev>nfsx*Mount
# Use
libvirt attaches :: ncomp>qemu~Attach the disk
QEMU talks :: qemu>pvol*Open the volume
VM A sees :: qemu>vmA%New disk /dev/vdb
nova-compute completes :: ncomp>capi+Attachment complete`,
snapshot:`# Accept
Request a snapshot :: =Take a snapshot
cinder-api writes :: cli>capi+POST /snapshots
# Snapshot
cinder-volume receives :: capi>cvol~Take a snapshot
No cinder-volume consumes :: capi>cvol~Take a snapshot
LVM creates :: cvol>vg*Snapshot
The back end rejects :: @>*Snapshot
The RBD driver takes :: cvol>rbd~Take a snapshot
Ceph records :: rbd>pvol*Snapshot
The RBD driver returns :: pvol>rbd*Created
The NFS driver takes :: cvol>mnt~Take a snapshot
A new active file :: mnt>nfsx*New active file
The driver refuses :: cvol>mnt~Take a snapshot
The NFS driver returns :: nfsx>mnt*Created
# Report
The snapshot is available :: @>cvol~Snapshot is ready`,
backup:`# Accept
Request a backup :: =Back up the volume
cinder-api writes :: cli>capi+POST /backups
# Schedule
The scheduler chooses a backup :: capi>csch~Create a backup
# Copy
cinder-backup receives :: csch>cbak~Create a backup
cinder-backup reads :: cbak>*Read the volume
cinder-backup cannot read :: cbak>*Read the volume
The backup data :: @>cbak*Volume data ; cbak>pbak*Backup data
Ceph rejects :: @>cbak*Volume data ; cbak>pbak*Backup data
# Report
The backup is available :: pbak>cbak*Written`,
retype:`# Accept
Request a retype :: =Change the volume type
cinder-api accepts :: cli>capi+Change the type
# Schedule
The scheduler chooses :: capi>csch~Find a new pool
No pool passes :: capi>csch~Find a new pool
# Create
The destination cinder-volume :: csch>cvol~Retype the volume
The RBD driver connects :: cvol>rbd~Create the volume
Ceph stores :: rbd>pvol*Create 10 GB
The RBD driver returns :: pvol>rbd*Created
LVM creates :: cvol>vg*Create 10 GB
# Copy
cinder-volume copies :: @>cvol*New volume is ready ; =Copy all blocks
The data copy fails :: @>cvol*New volume is ready ; =Copy all blocks
# Swap
cinder-volume swaps :: =Swap the two IDs`}};
