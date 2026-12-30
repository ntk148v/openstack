/* The moving messages of the Glance request explorer. Authoritative copy: this file. tools/build.mjs inlines it into <script id="walk">.
   The steps come from the walk of the guide. This file adds the place of each component, the host frames, and for each step
   the phase and the messages with their real sender. The format is explained at Flow.fromWalk in src/flow.js:
   "title prefix :: from>to+label ; ..."  kinds: + API, ~ database, RPC or management, * data, % LAN 1, & LAN 2, = work inside the component. */
const WALK={
  cells:{cli:[0,0],ops:[1,0],web:[2,0],gapi1:[0,1],gapi2:[1,1],gapi3:[2,1],scrub:[3,1],stg1:[0,2],stg2:[1,2],db:[3,2],ncomp:[0,3],base:[1,3],disk:[2,3],vmA:[3,3],nfsx:[4,1],pimg:[4,2],pvms:[4,3]},
  frames:[['Controllers',['gapi1','gapi2','gapi3','scrub','stg1','stg2','db']],['nfs01',['nfsx']],['Ceph cluster',['pimg','pvms']],['compute01',['ncomp','base','disk','vmA']]],
  names:{cli:'openstack CLI',ops:'Project ops · CLI',web:'Web server'},
  moves:{
direct:`# Create
Create the image record :: =New image record
ctl1 creates :: cli>gapi1+POST /images
The image row exists :: gapi1>db~Status queued
# Stage
Upload the data :: =Upload the data
ctl1 receives :: cli>gapi1*Image data
The data waits :: gapi1>stg1*Image data
# Import
Start the import :: =Start the import
ctl2 receives :: cli>gapi2+Import the image
ctl2 finds no staged :: gapi2>stg2*Find the data
ctl1 runs :: gapi2>gapi1+Import, you have data
# Store
The task inspects :: gapi1>stg1*Check the format
The content does not match :: gapi1>stg1*Check the format
glance_store writes :: stg1>gapi1*Checked data ; gapi1>*Write the image
The image is active :: gapi1>db~Status active`,
web:`# Create
Create the record :: =Import from a URL
ctl1 creates :: cli>gapi1+POST /images
# Download
ctl2 accepts :: cli>gapi2+Import this URL
ctl2 rejects :: cli>gapi2+Import this URL
ctl2 downloads :: gapi2>web+GET the image
No answer from the web :: gapi2>web+GET the image
The data lands :: web>gapi2*Image data ; gapi2>stg2*Image data
# Store
glance_store writes :: stg2>gapi2*Checked data ; gapi2>*Write the image
The image is active :: gapi2>db~Status active`,
boot:`# Start
Create vm-a :: =Create vm-a
nova-compute prepares :: =Build vm-a, from Nova
# Locate
ctl3 serves the image record :: ncomp>gapi3+Image record?
The image is deactivated :: ncomp>gapi3+GET the data
nova-compute reads the location :: gapi3>ncomp+Location in Ceph
# Data
ctl3 streams the image data :: gapi3>ncomp+Image record ; ncomp>gapi3+GET the data
ctl3 cannot read :: gapi3>ncomp+Image record ; ncomp>gapi3+GET the data
ctl3 reads the file :: gapi3>nfsx*Read the file
ctl3 streams the data over :: nfsx>gapi3*Image data
nova-compute receives :: gapi3>ncomp*Image data
The base file :: ncomp>base*Write the base file
The root disk :: ncomp>disk*qcow2 over the base
nova-compute opens :: ncomp>pimg*Open the snapshot
No answer from the Ceph :: ncomp>pimg*Open the snapshot
A copy-on-write clone :: ncomp>pvms*Clone the snapshot
QEMU opens the clone :: ncomp>disk*Start QEMU ; disk>pvms*Open the clone
# Boot
vm-a boots :: disk>vmA%Root disk vda`,
copy:`# Accept
Request a copy :: =Copy to the other store
ctl1 accepts :: cli>gapi1+Copy to the store
Policy copy_image :: cli>gapi1+Copy to the store
# Copy
ctl1 reads :: gapi1>*Read the data
The data is copied :: @>gapi1*Image data ; gapi1>stg1*Image data
# Store
glance_store writes :: stg1>gapi1*Image data ; gapi1>*Write the image
The write to the target :: stg1>gapi1*Image data ; gapi1>*Write the image
The image has two :: gapi1>db~Second location`,
share:`# Share
alice adds :: =Add member ops
ctl1 creates :: cli>gapi1+Add member ops
Glance refuses :: cli>gapi1+Add member ops
The member row exists :: gapi1>db~Status pending
# Accept
ops lists images :: =List images
The image stays invisible :: =List images
ops accepts :: =Accept the image
ctl2 records :: ops>gapi2+Status accepted
# Use
ops sees :: gapi2>ops+Image is visible`,
delete:`# Delete
Delete the image :: =Delete the image
ctl1 marks :: cli>gapi1+DELETE the image
Glance refuses :: cli>gapi1+DELETE the image
The row waits :: gapi1>db~pending_delete
# Scrub
glance-scrubber finds :: scrub>db~What must go? ; db>scrub~This image
No scrubber runs :: =Not running
The scrubber deletes :: scrub>*Delete the data
The snapshot has :: scrub>*Delete the data
The image is deleted :: scrub>db~Status deleted`}};
