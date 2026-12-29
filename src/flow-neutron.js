/* Data for the flow figures of the Neutron guide.
   Authoritative copy: this file. tools/build.mjs inlines it into <script id="flow-neutron">. */
const NFLOW=(()=>{
  /* what differs between two deployments for one connection, computed from the packet walks */
  function facts(dep,sc){
    const hops=trace(dep,sc).hops,host=h=>h.n.split('.')[0],routers=hops.filter(h=>/\.(rt|pipe)$/.test(h.n));
    const at=[...new Set(routers.map(host))];
    return {hops:hops.length,tunnels:hops.filter(h=>h.n==='und').length,at,routedOn:at.length?at.map(x=>routers.find(h=>host(h)===x).place).join(' and '):null,
      hosts:new Set(hops.map(host).filter(x=>['c1','c2','gw'].includes(x))).size};
  }
  const n=(k,one)=>k+' '+one+(k===1?'':'s'),the=s=>s.replace('Network node','the network node').replace('Gateway chassis','the gateway chassis');
  function diff(ovsDep,ovnDep,sc){
    const ovs=facts(ovsDep,sc),ovn=facts(ovnDep,sc),line=(name,f)=>name+': '+n(f.hops,'hop')+', '+n(f.tunnels,'tunnel leg')+', '+n(f.hosts,'host')+(f.routedOn?', routed on '+the(f.routedOn):', no router')+'.';
    const why=ovs.at.join()!==ovn.at.join()?'The router works in a different place, so the packet takes a different path.':ovs.tunnels!==ovn.tunnels?'The number of tunnel legs is different.':'Both packets cross the same hosts. Only the switch components differ.';
    return {ovs,ovn,text:line('OVS',ovs)+' '+line('OVN',ovn)+' '+why};
  }
  /* ---------- the tables inside a bridge ----------
     The main tables that one hop passes, for the request of A → B and A → C across hosts. Checked on 2026-12-29 against
     neutron stable/2026.1 (openvswitch_firewall.rst, br_int.py, br_tun.py), neutron-lib stable/2026.1 (ovs_constants.py)
     and OVN branch-26.03 (northd/northd.h, controller/lflow.h). */
  const LS_IN=8,LS_OUT=48;/* first OpenFlow table of the OVN ingress and egress pipelines in 26.03 */
  function tables(dep,sc,reply,fault,i){
    if(!['ovs','ovn'].includes(dep)||!['remote','route'].includes(sc)||reply||fault!=='none')return null;
    const hops=trace(dep,sc).hops,h=hops[i],prev=hops[i-1],next=hops[i+1];if(!h||!i)return null;
    const node=h.n.split('.')[1],vl=x=>(/Local (VLAN \d+)/.exec(x.h.enc||'')||[])[1],vni=x=>(/VNI \d+/.exec(x.h.key||'')||[])[0];
    const [src,dst]=h.h.eth.split(' → '),out=[];
    const row=(group,id,name,match,action,pkt,net='ctl',table=id)=>out.push({id,table,name,match,action,group,pkt,net,versioned:dep==='ovn'});
    const start=group=>{row(group,'0','LOCAL_SWITCHING','any port of br-int','Go to 58',pkt0,net0);row(group,'58','PACKET_RATE_LIMIT','no packet limit is set','Go to 59',pkt0,net0);row(group,'59','BANDWIDTH_RATE_LIMIT','no bandwidth limit is set','Go to 60',pkt0,net0)};
    let pkt0='TCP SYN',net0=h.net;
    if(dep==='ovs'){
      if(node==='int'&&i===1){
        start('Enter');
        row('Enter','60','TRANSIENT','in_port = tapA','Load the port and network registers, go to 71','TCP SYN',h.net);
        row('Egress rules','71','BASE_EGRESS','in_port, MAC A and 10.10.1.11 belong together','Anti-spoofing passed. Look up conntrack, go to 72','TCP SYN',h.net);
        row('Egress rules','72','RULES_EGRESS','ct_state = +new, an egress rule allows it','Go to 73','TCP SYN',h.net);
        row('Egress rules','73','ACCEPT_OR_INGRESS','+new, MAC '+dst+' is not a VM port on this host','Commit the connection to conntrack, go to 91','TCP SYN',h.net);
        row('Forward','91','ACCEPTED_EGRESS_TRAFFIC','accepted traffic','First packet of a connection: the logging point. Go to 94','TCP SYN',h.net);
        row('Forward','94','ACCEPTED_EGRESS_TRAFFIC_NORMAL','accepted traffic','NORMAL: add '+vl(h)+', use the learned MAC, to patch-tun',vl(h));
        return out}
      if(node==='int'){
        pkt0=vl(prev);net0='ctl';start('Enter');
        row('Enter','60','TRANSIENT',vl(prev)+', destination MAC '+dst,'Load the port and network registers, go to 81',vl(prev));
        row('Ingress rules','81','BASE_INGRESS','not tracked yet','Look up conntrack, go to 82',vl(prev));
        row('Ingress rules','82','RULES_INGRESS','ct_state = +new, a rule allows TCP 443','Commit, remove '+vl(prev)+', send to tap'+dst,'TCP SYN',h.net);
        return out}
      if(node==='tun'&&next.n==='und'){
        row('Enter','0','LOCAL_SWITCHING','in_port = patch-int','Go to 2',vl(prev));
        row('Select','2','PATCH_LV_TO_TUN','the destination MAC is unicast','Go to 20 (broadcast goes to 21 or 22)',vl(prev));
        row('Encapsulate','20','UCAST_TO_TUN',vl(prev)+', destination MAC '+dst,'Remove the VLAN, set '+vni(h)+', send to '+next.h.outer.split(' → ')[1].split(' · ')[0],vni(h),'tun');
        return out}
      if(node==='tun'){
        row('Enter','0','LOCAL_SWITCHING','in_port = the vxlan port','Go to 4',vni(prev),'tun');
        row('Map','4','VXLAN_TUN_TO_LV','tun_id = '+vni(prev),'Add local '+vl(h)+', go to 10',vl(h));
        row('Learn','10','LEARN_FROM_TUN','any packet','Learn the return path to MAC '+src+', send to patch-int',vl(h));
        return out}
      return null;
    }
    const stage=(group,first,n,name,match,action,pkt='TCP SYN',net=h.net)=>row(group,name,name,match,action,pkt,net,String(first+n)),gnv='Geneve '+vni(node==='gv'?h:prev);
    if(node==='int'&&i===1){
      row('Enter','0','physical to logical','in_port = tapA','Set the logical port A and the datapath LS1','TCP SYN',h.net);
      stage('Port security',LS_IN,0,'ls_in_check_port_sec','MAC A and 10.10.1.11 belong to port A','The source is valid, next stage');
      stage('ACL',LS_IN,9,'ls_in_acl_eval','from-lport ACL, ct.new','Allow. ls_in_stateful commits the connection');
      stage('Lookup',LS_IN,32,'ls_in_l2_lkup','destination MAC '+dst,sc==='route'?'Output port = the port to router R':'Output port = B');
      return out}
    if(node==='pipe'){
      stage('Router',LS_IN,0,'lr_in_admission','destination MAC R1, from LS1','The router accepts the frame','TCP SYN','lan1');
      stage('Router',LS_IN,16,'lr_in_ip_routing','destination 10.10.2.0/24','TTL 64 → 63, output port R2, source MAC R2','TTL 63','lan2');
      stage('Router',LS_IN,22,'lr_in_arp_resolve','next hop 10.10.2.33','Destination MAC = C, from the OVN databases','MAC R2 → C','lan2');
      stage('Router',LS_OUT,6,'lr_out_delivery','output port R2','Send the packet to LS2','TCP SYN','lan2');
      stage('LS2',LS_IN,32,'ls_in_l2_lkup','destination MAC C','Output port = C, on Compute 02','TCP SYN','lan2');
      return out}
    if(node==='gv'){row('Remote output','44','remote output','the output port is on Compute 02','Set '+h.h.key.replace(' · ',' (')+') and both port keys, send to the tunnel',gnv,'tun');return out}
    if(node==='int'){
      row('Enter','0','physical to logical','in_port = the Geneve port','Load the datapath and both port keys from the header',gnv,'tun');
      row('Enter','46','local output','the output port is on this host','Start the egress pipeline','TCP SYN',h.net);
      stage('ACL',LS_OUT,6,'ls_out_acl_eval','to-lport ACL allows TCP 443','Allow. ls_out_stateful commits the connection');
      stage('Port security',LS_OUT,14,'ls_out_check_port_sec','MAC '+dst+' belongs to port '+dst,'The destination is valid, next stage');
      row('Deliver','65','logical to physical','output port = '+dst,'Send to tap'+dst,'TCP SYN',h.net);
      return out}
    return null;
  }
  /* ---------- from port pA to installed flows ----------
     lanes: [id, name, note, column, row]; msgs: [from, to, label, kind, can overlap, short label for the moving message] */
  const bind=[
    {title:'ML2/OVS: port pA from binding to remote flows',
     lanes:[['nova','nova-compute','os-vif, libvirt',0,1],['server','neutron-server','API, ML2',0,0],['db','MariaDB','desired state',1,0],['ovs1','OVS c1','br-int, br-tun',1,1],['agent1','OVS agent c1','',2,1],['agent2','OVS agent c2','',3,1]],
     frames:[['Controller roles',0,1,0],['Compute 01',0,2,1],['Compute 02',3,3,1]],
     phases:[['Bind',0],['Plug',3],['Program',5],['Report',7],['Tell other hosts',10]],
     msgs:[
      [0,1,'PUT port pA binding:host_id=compute01 (REST)','api',0,'PUT port, host_id'],
      [1,2,'ML2 binds: openvswitch, VXLAN 5001, vif_type=ovs','db',0,'Bind: VXLAN 5001'],
      [1,0,'200 OK · status DOWN','api',0,'200 OK, port DOWN'],
      [0,3,'os-vif: tapA on br-int, iface-id=pA','local',1,'Plug tapA, iface-id=pA'],
      [3,4,'OVSDB monitor: new port','local',1,'New port tapA'],
      [4,1,'RPC get_devices_details_list(pA)','rpc',0,'Get details of pA'],
      [4,3,'OpenFlow: local VLAN 17, SG, tunnel flows','local',0,'VLAN 17, SG, tunnel'],
      [4,1,'RPC update_device_up(pA)','rpc',0,'pA is up'],
      [1,2,'status ACTIVE','db',0,'Status ACTIVE'],
      [1,0,'network-vif-plugged event (Nova API)','api',1,'network-vif-plugged'],
      [1,5,'l2pop fdb_add: MAC A → 192.0.2.11 (fanout)','rpc',1,'MAC A → 192.0.2.11'],
      [5,5,'br-tun unicast + ARP responder flows','local',1,'Add br-tun flows']]},
    {title:'ML2/OVN: port pA from binding to remote flows',
     lanes:[['nova','nova-compute','os-vif, libvirt',0,1],['server','neutron-server','API, ML2/OVN',0,0],['nb','OVN NB','what Neutron wants',1,0],['northd','ovn-northd','compiler',2,0],['sb','OVN SB','logical flows, bindings',3,0],['ctl1','ovn-controller c1','',2,1],['ovs1','OVS c1','br-int',1,1],['ctl2','ovn-controller c2','',3,1]],
     frames:[['Controller roles',0,3,0],['Compute 01',0,2,1],['Compute 02',3,3,1]],
     phases:[['Intent',0],['Compile',2],['Plug',4],['Claim',6],['Report',8],['Tell other hosts',11]],
     msgs:[
      [0,1,'PUT port pA binding:host_id=compute01','api',0,'PUT port, host_id'],
      [1,2,'LSP pA: addresses, port_security, requested-chassis','db',0,'Add LSP pA'],
      [2,3,'NB change','db',0,'NB change'],
      [3,4,'Port_Binding pA key 2, logical flows','db',0,'Port_Binding, flows'],
      [0,6,'os-vif: tapA on br-int, iface-id=pA','local',1,'Plug tapA, iface-id=pA'],
      [6,5,'new interface with iface-id pA','local',1,'New interface pA'],
      [5,4,'claim: Port_Binding.chassis = compute01','db',0,'chassis = compute01'],
      [5,6,'OpenFlow for LS1 and pA','local',0,'Flows for LS1, pA'],
      [5,4,'Port_Binding.up = true','db',0,'Port pA up'],
      [4,1,'SB event: pA up → status ACTIVE','db',0,'pA up → ACTIVE'],
      [1,0,'network-vif-plugged event','api',1,'network-vif-plugged'],
      [4,7,'Port_Binding update: tunnel to compute 01','db',1,'pA is on compute 01']]}];
  return {diff,tables,bind};
})();
