/* The moving messages of the Placement request explorer. Authoritative copy: this file. tools/build.mjs inlines it into <script id="walk">.
   The steps come from the walk of the guide. This file adds the place of each component, the host frames, and for each step
   the phase and the messages with their real sender. The format is explained at Flow.fromWalk in src/flow.js:
   "title prefix :: from>to+label ; ..."  kinds: + API, ~ database, RPC or management, * data, % LAN 1, & LAN 2, = work inside the component. */
const WALK={
  cells:{cli:[0,0],ks:[3,0],napi:[0,1],sc:[1,1],sch:[2,1],plc:[3,1],cn1:[0,2],cn2:[1,2],con:[2,2],gpu:[3,2],ss:[3,2],nc1:[0,3],vmA:[1,3],hw1:[2,3],nc2:[0,4],vmT:[1,4],hw2:[2,4],pgpu:[3,4]},
  frames:[['Controllers',['napi','sc','sch','plc']],['Records in the Placement database',['cn1','cn2','con','gpu','ss']],['compute01',['nc1','vmA','hw1']],['compute02',['nc2','vmT','hw2','pgpu']]],
  names:{cli:'Operator · CLI',cn1:'Provider compute01',cn2:'Provider compute02',con:'Consumer vm-a',gpu:'Provider pGPU',ss:'Provider ceph-vms',vmA:'QEMU · vm-a',vmT:'QEMU · vm-a moved'},
  moves:{
register:`# Read the host
nova-compute reads :: =CPUs, memory, disk
The driver finds :: =VGPU 4
The resource tracker builds :: @>~Host resources
# Authenticate
nova-compute uses a token :: nc>ks+Password of nova ; ks>nc+Token
# Compare
Read the provider tree :: nc>plc+Read the tree
Keystone refuses the password :: nc>ks+Password of nova
placement-api does not support :: nc>plc+Read the tree
Creating the provider fails :: nc>plc+Create the provider
compute01 has generation :: plc>~Read the provider
compute02 has generation :: plc>~Read the provider
# Update
PUT the inventory :: cn>plc~Generation 41 ; plc>nc+Tree, generation 41 ; nc>plc+Inventory and traits
The inventory update loses :: cn>plc~Generation 41 ; plc>nc+Tree, generation 41 ; nc>plc+Inventory, gen. 41
The new inventory :: plc>~Store the inventory
The GPU child has :: plc>gpu~VGPU 4
ceph-vms stays :: =No change`,
cands:`# Ask
nova-api accepted :: =Create vm-a
The super conductor asks :: napi>sc~Build vm-a
nova-scheduler builds :: sc>sch~Select a host
# Search
placement-api runs :: sch>plc+Which hosts fit?
compute01 fits :: plc>~Free capacity?
compute02 fits :: plc>~Free capacity?
compute01 has no VGPU :: plc>~Free capacity?
compute02 serves :: plc>~Free capacity?
The GPU child serves :: plc>~Free VGPU?
ceph-vms adds :: plc>~Free DISK_GB?
No provider has the free :: plc>~Free capacity?
No provider has the required :: plc>~Trait CUSTOM_GOLD?
No provider is in :: plc>~In the aggregate?
# Answer
The scheduler receives :: plc>sch+Candidates`,
claim:`# Choose
The scheduler chooses :: =First host of the list
# Claim
PUT /allocations :: sch>plc+Claim for vm-a
The claim is not authorized :: sch>plc+Claim for vm-a
Placement checks :: plc>~Check and write
The capacity is gone :: plc>~Check and write
The GPU child gets :: plc>~VGPU 1
ceph-vms gets :: plc>~DISK_GB 20
vm-a is a consumer :: plc>~Allocations of vm-a
vm-a already has :: plc>~Allocations of vm-a
# Build
The scheduler returns :: plc>sch+204, claim is stored ; sch>sc~Selected host
nova-compute starts :: sc>~Build vm-a
nova-compute creates the mediated :: nc>~Create an mdev
The guest runs :: nc>~Start vm-a`,
live:`# Accept
Request a live migration :: =Live migrate vm-a
nova-api creates :: cli>napi+Live migrate vm-a
# Swap
The super conductor starts :: napi>sc~Migrate vm-a
Move the source :: sc>plc+compute01 to migration
vm-a holds nothing :: plc>con~Swap the consumer
# Claim
The scheduler claims :: sc>sch~Select a host ; sch>plc+Claim compute02
No destination has :: sc>sch~Select a host ; sch>plc+Which hosts fit? ; plc>sch+No other host
compute02 counts :: plc>~Add vm-a
# Move
compute02 prepares :: sc>nc2~Can vm-a move here?
The destination check fails :: sc>nc2~Can vm-a move here?
libvirt copies :: sc>nc1~Start the migration ; nc1>vmT*Memory of vm-a
# Release
compute01 cleans up :: nc1>plc+Release compute01
The cleanup on compute01 :: =Cleanup stops
The migration allocation :: plc>~Remove the migration`,
delete:`# Accept
Delete vm-a :: =Delete vm-a
nova-api accepts :: cli>napi+Delete vm-a
# Destroy
nova-compute destroys :: napi>~Delete vm-a
The mediated device :: nc>~Remove the mdev
# Release
Remove the allocations :: nc>plc+Release vm-a
placement-api does not answer :: nc>plc+Release vm-a
The allocation delete :: nc>plc+Release vm-a
The consumer vm-a is gone :: plc>~Remove vm-a
compute01 usage drops :: plc>~Free the capacity
compute02 usage drops :: plc>~Free the capacity
The GPU child is free :: plc>~Free VGPU 1
ceph-vms DISK_GB :: plc>~Free DISK_GB 20`}};
