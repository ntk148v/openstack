/* Data for the home page figure "What happens when you create a VM?": one server create request.
   Authoritative copy: this file. tools/build.mjs inlines it into <script id="flow-create">.
   CREATE(boot, fault) returns the input of Flow.fromMsgs, plus a text for each message and a guide link for each phase.
   boot: 'image' | 'volume'. fault: 'none' | 'novalid' (no host has capacity).
   The order was checked on 2026-12-30 against nova stable/2026.1: compute/api.py, conductor/manager.py, scheduler/manager.py,
   compute/manager.py, network/neutron.py and virt/libvirt/driver.py. */
const CREATE=(()=>{
  /* a message: [from, to, full label, kind, can overlap the message before it, short label, text] */
  const ask=(bad,vol)=>[
    ['Authenticate',[
      ['cli','ks','POST /v3/auth/tokens: password, project demo','api',0,'Password, project demo','You run <code>openstack server create</code>. The CLI has no token yet, so it first sends your name, password and project to Keystone.'],
      ['ks','cli','201 Created: token and service catalog','api',0,'Token + catalog','Keystone checks the password and your roles in project demo. It returns a token and the service catalog. The catalog tells the CLI where nova-api is.']]],
    ['Accept',[
      ['cli','api','POST /servers with the token','api',0,'POST /servers','The CLI asks Nova for vm-a: flavor, image and network. The services do the rest of the work between them.'],
      ['api','ks','GET /v3/auth/tokens: is this token valid?','api',0,'Is the token valid?','nova-api does not know you. It asks Keystone about the token. It keeps the answer in a cache, so it does not ask for each request.'],
      ['ks','api','valid: project demo, role member','api',0,'Valid: demo, member','With the project and the roles, nova-api checks the policy and the quota. It also checks the flavor, the image and the network.'],
      ['api','db','BuildRequest and RequestSpec in the nova_api database','db',0,'Store the request','nova-api stores what you want. No host is selected and nothing runs yet. This record is the desired state.'],
      ['api','cli','202 Accepted: server ID','api',1,'202 Accepted','The answer is 202 Accepted, not “done”. You get a server ID. If you look at the server now, its status is BUILD. The rest of the work continues in the background.']]],
    ['Schedule',[
      ['api','cond','schedule_and_build_instances (cast)','rpc',1,'Build vm-a','At almost the same time, nova-api sends the work to the super conductor through RabbitMQ. It is a cast: nova-api does not wait for a reply.'],
      ['cond','sched','select_destinations (call)','rpc',0,'Select a host','The super conductor needs a host. It asks nova-scheduler and waits for the reply.'],
      ['sched','plc','GET /allocation_candidates: '+(bad?'64 VCPU':'1 VCPU, 2048 MB'+(vol?'':', 20 GB')),'api',0,bad?'Who has 64 VCPU?':vol?'1 VCPU, 2 GB RAM?':'1 VCPU, 2 GB, 20 GB?',bad?'This flavor needs 64 VCPU. The scheduler asks Placement which hosts can hold it.':'The scheduler asks Placement which hosts can hold the flavor. Placement counts the resources of every host.'+(vol?' The root disk is a volume, so the request does not include disk space on the host.':'')]]]];
  const none=[
    ['plc','sched','no allocation candidates','api',0,'No candidates','No host has 64 VCPU to give. The list is empty, so the scheduler has nothing to filter.'],
    ['sched','cond','NoValidHost','rpc',0,'NoValidHost','The scheduler answers with the error NoValidHost.'],
    ['cond','db','server record in cell0: vm_state error','db',0,'ERROR in cell0','The server never got a host, so it belongs to no real cell. The super conductor stores it in cell0, a database for servers that failed to schedule.'],
    ['cli','api','GET /servers/{id}: how is vm-a?','api',0,'Show vm-a','You ask for the state of vm-a. The CLI got 202 before, so it could not know about the failure.'],
    ['api','cli','status ERROR, fault: No valid host was found','api',0,'Status ERROR','You see ERROR with the text “No valid host was found”. No host, no port and no disk was touched. Start the search in Placement, not on a compute host.']];
  const place=[
    ['plc','sched','candidates: compute01 and compute02','api',0,'compute01, compute02','Both compute hosts have enough free capacity.'],
    ['sched','sched','filters, then weighers: compute01 is first','local',0,'Filter and weigh','Filters remove the hosts that do not fit, for example a disabled host. Weighers sort the others. compute01 is first.'],
    ['sched','plc','PUT /allocations/{server}: claim on compute01','api',0,'Claim compute01','The scheduler claims the resources in Placement before the VM exists. Another request cannot take them now.'],
    ['sched','cond','selected host: compute01, alternate: compute02','rpc',0,'Use compute01','The reply names compute01. It also names compute02 as the alternate, in case the build fails on compute01.'],
    ['cond','db','server record in cell1','db',0,'Server record in cell1','The super conductor creates the server record in the database of cell1, the cell of the selected host.'],
    ['cond','nc','build_and_run_instance (cast)','rpc',0,'Build vm-a here','The work goes to nova-compute on the selected host, through the message queue. The controllers decided. Now one host does the work.']];
  const net=[
    ['nc','neu','POST /ports, then PUT binding:host_id = compute01','api',0,'Create and bind port','nova-compute asks Neutron for a port on LAN 1 and tells it the host. Neutron gives the port the address 10.10.1.11 and binds it to compute01.'],
    ['neu','nc','port bound: vif_type ovs, status DOWN','api',0,'Bound, port DOWN','The reply tells nova-compute how to connect the VM: Open vSwitch. The port is still DOWN, because nothing is plugged.']];
  const store={
    image:[
      ['nc','img','GET /v2/images/{id}/file','api',0,'Get ubuntu-24.04','The root disk is on the host. If the image is not in the cache of compute01, nova-compute asks Glance for it.'],
      ['img','nc','image data into the _base cache','data',0,'Image data','Glance sends the image. compute01 keeps it in the _base directory. The next VM from this image does not need a download.'],
      ['nc','disk','qcow2 overlay over the base file','local',0,'Create the root disk','The root disk is a qcow2 file over the base file. It holds only the blocks that vm-a changes.']],
    volume:[
      ['nc','img','POST /volumes: 20 GB from ubuntu-24.04','api',0,'Create a 20 GB volume','The root disk is a volume. nova-compute asks Cinder to create it from the image, then waits until it is available.'],
      ['img','disk','write the image into the volume','data',0,'Write the image','cinder-volume makes the volume on the storage backend and puts the image from Glance into it. compute01 does not download the image.'],
      ['nc','img','attachment for compute01','api',0,'Attach to compute01','nova-compute tells Cinder which host will use the volume.'],
      ['img','nc','connection details','api',0,'Connection details','Cinder answers with the details that the host needs to reach the volume.'],
      ['nc','disk','connect the volume to compute01','data',0,'Connect the volume','compute01 connects to the storage backend directly. Cinder is not on this path.']]};
  const start=[
    ['nc','ovs','os-vif: plug the tap device into br-int','local',1,'Plug the tap device','nova-compute uses os-vif to plug the tap device of vm-a into the bridge br-int.'],
    ['nc','qemu','libvirt: define and start vm-a, paused','local',1,'Start vm-a, paused','libvirt starts the QEMU process of vm-a, but the guest is paused. It must not boot before its network works.'],
    ['ovs','neu','the port is wired (agent RPC, or the OVN databases)','rpc',1,'The port is wired','The flows for the port are in place. The OVS agent, or OVN, reports this to Neutron.'],
    ['neu','api','network-vif-plugged event, port ACTIVE','api',1,'network-vif-plugged','Neutron sets the port to ACTIVE. It sends the event to nova-api, because it does not talk to compute hosts of Nova.'],
    ['api','nc','external_instance_event (cast)','rpc',1,'Port event','nova-api sends the event to nova-compute on compute01, which waits for it.'],
    ['nc','qemu','resume the guest','local',0,'Resume vm-a','Now the network works, and the guest starts to boot.'],
    ['nc','db','vm_state active, through the cell conductor','db',0,'vm_state active','nova-compute reports the result. The conductor of cell1 writes it to the database. Real state and desired state now agree.'],
    ['cli','api','GET /servers/{id}: how is vm-a?','api',0,'Show vm-a','Nobody calls the client back. The CLI must ask for the state again.'],
    ['api','cli','status ACTIVE','api',0,'Status ACTIVE','The server is ACTIVE. This means that the guest runs. It does not mean that its operating system has finished to boot.']];
  const run=boot=>[
    ['qemu','ovs','packets of 10.10.1.11','data',1,'Packets of 10.10.1.11','The controllers have no more work for this VM. Its packets go from QEMU to Open vSwitch on the same host.'],
    ['qemu','disk','disk reads and writes','data',1,'Disk reads and writes',(boot==='image'?'Its disk blocks go to the file on compute01.':'Its disk blocks go directly to the storage backend.')+' If all controllers stop now, vm-a continues to run.']];
  return (boot,fault)=>{
    const vol=boot==='volume',bad=fault==='novalid',P=ask(bad,vol);P[2][1].push(...(bad?none:place));
    if(!bad)P.push(['Network',net],['Storage',store[boot]],['Start',start],['Run',run(boot)]);
    const lanes=[
      ['cli','openstack CLI','you',0,0],['ks','Keystone','identity',1,0],['plc','Placement','free and used resources',2,0],['neu','Neutron','networks and ports',3,0],['img',vol?'Cinder':'Glance',vol?'volumes':'images',4,0],
      ['api','nova-api','REST API of Nova',0,1],['cond','super conductor','controls the build',1,1],['sched','nova-scheduler','selects the host',2,1],['db','MariaDB','desired and actual state',3,1],
      ['nc','nova-compute','agent on the host',0,2],['qemu','QEMU · vm-a','the guest',1,2],['ovs','Open vSwitch','br-int',2,2],vol?['disk','Storage backend','Ceph or LVM',4,2]:['disk','Root disk','file on compute01',3,2]];
    const ix=k=>lanes.findIndex(l=>l[0]===k),msgs=P.flatMap(p=>p[1]);let first=0;
    const phases=P.map(([name,m])=>{const p=[name,first];first+=m.length;return p}).concat(bad?['Network','Storage','Start','Run'].map(n=>[n,null]):[]);
    return {lanes,phases,work:.7,fail:bad?'drop':null,run:bad?null:{phase:6,keep:['qemu','ovs','disk']},
      frames:[['API services',1,4,0],['Nova',0,3,1],...(vol?[['compute01',0,2,2],['Storage',4,4,2]]:[['compute01',0,3,2]])],
      msgs:msgs.map(([a,z,...m])=>[ix(a),ix(z),...m.slice(0,4)]),text:msgs.map(m=>m[6]),
      guide:{Authenticate:['Tokens in the Keystone guide','keystone/#tokens'],Accept:['The Nova architecture','nova/#arch'],Schedule:['Candidates in the Placement guide','placement/#candidates'],Network:['Port binding in the Neutron guide','neutron/#binding'],
        Storage:vol?['Bootable volumes in the Cinder guide','cinder/#images']:['The image cache in the Glance guide','glance/#cache'],Start:['Server states in the Nova guide','nova/#states'],Run:['The first packet in the Neutron guide','neutron/#firstpacket']}};
  };
})();
