/* The moving messages of the Nova request explorer. Authoritative copy: this file. tools/build.mjs inlines it into <script id="walk">.
   The steps come from the walk of the guide. This file adds the place of each component, the host frames, and for each step
   the phase and the messages with their real sender. The format is explained at Flow.fromWalk in src/flow.js:
   "title prefix :: from>to+label ; ..."  kinds: + API, ~ database, RPC or management, * data, % LAN 1, & LAN 2, = work inside the component. */
const WALK={
  cells:{cli:[0,0],ks:[1,0],gl:[2,0],neu:[3,0],cin:[4,0],napi:[0,1],sc:[1,1],sch:[2,1],plc:[3,1],apidb:[0,2],c0:[1,2],c1db:[2,2],nc1:[0,3],vmA:[1,3],d1:[2,3],ovs1:[3,3],nc2:[0,4],vmT:[1,4],d2:[2,4],st:[4,3],data:[4,3]},
  frames:[['API level',['napi','sc','sch','plc']],['Nova databases',['apidb','c0','c1db']],['compute01',['nc1','vmA','d1','ovs1']],['compute02',['nc2','vmT','d2']],['Storage',['st','data']]],
  names:{vmA:'QEMU · vm-a',vmT:'QEMU · vm-a moved',data:'Storage network'},
  moves:{
create:`# Accept
Send POST :: =openstack server create
Keystone issued :: cli>ks+Password, project demo ; ks>cli+Token + catalog
nova-api accepts :: cli>napi+POST /servers
The request is stored :: napi>apidb~Store the request
# Schedule
The super conductor starts :: napi>sc~Build vm-a
nova-scheduler receives :: sc>sch~Select a host
Placement returns :: sch>plc+Which hosts fit?
No valid host: the server is written :: plc>sch+No candidates ; sch>sc~NoValidHost ; sc>c0~vm-a in ERROR
Filters and weighers :: plc>sch+compute01, compute02
The scheduler claims :: sch>plc+Claim compute01
The super conductor creates :: sch>sc~Use compute01 ; sc>c1db~vm-a in cell1
# Network
compute01 starts :: sc>nc1~Build vm-a
build_and_run_instance never :: sc>nc1~Build vm-a
Neutron binds :: nc1>neu+Bind to compute01
Neutron cannot bind :: nc1>neu+Bind to compute01
# Storage
Glance serves :: nc1>gl+Get ubuntu-24.04
The image download fails :: nc1>gl+Get ubuntu-24.04
The image lands :: gl>nc1*Image data ; nc1>d1*qcow2 over _base
Ceph clones :: gl>nc1+Location in Ceph ; nc1>st*Clone into vms
Cinder creates the root :: nc1>cin+Create vol-root
The backend writes :: cin>st*Write the image
The volume cannot be created :: cin>st*Write the image
os-brick connects :: cin>nc1+Connection details ; nc1>d1*Connect vol-root
# Start
libvirt defines :: nc1>ovs1~Plug the tap device ; nc1>vmA~Start vm-a, paused
libvirt cannot start :: nc1>ovs1~Plug the tap device ; nc1>vmA~Start vm-a, paused
Neutron reports :: ovs1>neu~The port is wired ; neu>napi+network-vif-plugged ; napi>nc1~Port event
The guest runs :: nc1>vmA~Resume vm-a`,
live:`# Accept
Request a live migration :: =Live migrate vm-a
nova-api accepts :: cli>napi+Live migrate vm-a
# Schedule
The super conductor starts :: napi>sc~Migrate vm-a
The super conductor moves :: sc>plc+compute01 to migration
nova-scheduler receives :: sc>sch~Select a host
Placement returns :: sch>plc+Which hosts fit?
No valid host: the server stays :: plc>sch+No other host
Claim compute02 :: sch>plc+Claim compute02
# Check
The destination check passes :: sc>nc2~Can vm-a move here?
The destination precheck fails :: sc>nc2~Can vm-a move here?
The destination check gets :: sc>nc2~Can vm-a move here?
The source check decides :: nc2>nc1~Check the source
# Prepare
Neutron creates :: sc>neu+Bind to compute02 too
pre_live_migration :: sc>nc1~Start the migration ; nc1>nc2~Prepare compute02
# Copy
compute01 starts the libvirt :: nc2>nc1~compute02 is ready
QEMU copies the memory :: nc1>vmA~Migrate ; vmA>vmT*Copy to compute02
Switchover :: vmA>vmT*Last pages, switch
# Finish
Neutron activates :: nc1>neu+Activate on compute02
compute01 cleans up :: =Remove the old guest
post_live_migration :: nc1>nc2~Finish on compute02`,
cold:`# Accept
Request a resize :: =Resize to m1.medium
nova-api accepts :: cli>napi+Resize to m1.medium
# Schedule
The super conductor starts :: napi>sc~Resize vm-a
The super conductor moves :: sc>plc+compute01 to migration
nova-scheduler receives :: sc>sch~Select a host
Placement returns :: sch>plc+Which hosts fit?
No valid host: the server stays :: plc>sch+No other host
Claim m1.medium :: sch>plc+Claim compute02
# Prepare
prep_resize :: sc>nc2~Prepare the resize
# Move
compute01 powers off :: nc2>nc1~Resize vm-a now
The disk moves :: nc1>d2*Copy the disk
The disk copy to compute02 fails :: nc1>d2*Copy the disk
The disk stays in Ceph :: =No disk copy
The volume attachment moves :: nc1>cin+Attach to compute02
# Finish
finish_resize :: nc1>nc2~Finish the resize
The port binding moves :: nc2>neu+Bind to compute02
The guest runs on compute02 :: nc2>vmT~Start vm-a`,
evac:`# Accept
Mark compute01 :: =compute01 is down
nova-api accepts :: cli>napi+Evacuate vm-a
nova-api rejects :: cli>napi+Evacuate vm-a
# Schedule
The super conductor starts :: napi>sc~Rebuild vm-a
nova-scheduler receives :: sc>sch~Select a host
Placement returns :: sch>plc+Which hosts fit?
No valid host: the server stays :: plc>sch+No other host
Claim compute02 :: sch>plc+Claim compute02
# Rebuild
compute02 rebuilds :: sc>nc2~Rebuild vm-a here
The port binding moves :: nc2>neu+Bind to compute02
The port cannot be bound :: nc2>neu+Bind to compute02
# Storage
The image is needed :: nc2>gl+Get ubuntu-24.04
A new root disk :: gl>nc2*Image data ; nc2>d2*New root disk
compute02 opens the same :: nc2>st*Find the disk of vm-a
librbd connects :: nc2>d2*Connect the disk
Cinder attaches :: nc2>cin+Attach to compute02
os-brick connects :: cin>nc2+Connection details ; nc2>d2*Connect vol-root
# Start
The guest runs on compute02 :: nc2>vmT~Start vm-a`,
attach:`# Accept
Request the attachment :: =Attach vol1
nova-api accepts :: cli>napi+Attach vol1
# Reserve
compute01 reserves :: napi>nc1~Reserve a device
reserve_block_device_name :: napi>nc1~Reserve a device
Cinder creates an attachment :: nc1>napi~/dev/vdb is free ; napi>cin+Create an attachment
# Connect
compute01 sends its connector :: napi>nc1~Attach vol1
Cinder exports :: nc1>cin+Connector of compute01
os-brick connects :: cin>nc1+Connection details ; nc1>data*Connect vol1
os-brick cannot connect :: cin>nc1+Connection details ; nc1>data*Connect vol1
QEMU will open :: cin>nc1+RBD image and MONs ; =No host device
# Use
libvirt hot-plugs :: nc1>vmA~Plug in vdb
libvirt cannot attach :: nc1>vmA~Plug in vdb
Cinder completes :: nc1>cin+Attachment complete`}};
