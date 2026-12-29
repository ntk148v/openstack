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
  return {diff};
})();
