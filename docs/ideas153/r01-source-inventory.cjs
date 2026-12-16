/* R01 source inventory: emits only synthetic source identities, not page values or data. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { createDefaultPresentationConfig } = require('../../src/shared/presentation.ts');
const { migratePresentationToGraph } = require('../../src/shared/graphMigration.ts');
const { resolveDocumentHttpPolicy } = require('../../src/shared/routePolicy.ts');
const bundle = createDefaultPresentationConfig();
const graph = migratePresentationToGraph(bundle);
const audiences = ['anonymous', 'member', 'manager', 'admin'];
const gaps=[];
const sorted = entries => [...entries].sort((a,b)=>a[0].localeCompare(b[0]));
const nodeEntry = ([id, node]) => {
  if (node.id!==id) gaps.push({kind:"node-key-identity",key:id,nodeId:node.id});
  return {id,kind:node.kind,slot:node.slotName,parentId:node.parentId,disposition:node.disposition,
    origin:node.originTag,declaresNeitherBindingNorAction:!node.binding&&!node.action,
    declaredPropNames:Object.keys(node.props??{}).sort(),declaredStyleNames:Object.keys(node.styles??{}).sort(),
    access:node.visibleAudiences,provider:node.binding?.providerId,hasAction:Boolean(node.action)};
};
const routes = sorted(Object.entries(graph.routes)).map(([id,route])=>{
  assert.equal(route.id,id);
  const doc = graph.documents[route.documentId];
  assert.ok(doc && doc.routeId===id);
  const shell = graph.shells[route.shellId];
  assert.ok(shell);
  const path = route.path.replace(':packageId','8100001').replace(':serverId','123456789012345678');
  const inventory = sorted(Object.entries(doc.nodes)).map(nodeEntry);
  return {id,path:route.path,enabled:route.enabled,minimumAudience:route.minAudience,
    dynamic:route.dynamicKey??null,documentId:doc.id,shellId:shell.id,
    roots:doc.rootNodeIds,states:Object.keys(doc.stateBranches??{}).sort(),synthetic:route.isSyntheticFixture===true,
    httpFixture:Object.fromEntries(audiences.map(role=>[role,resolveDocumentHttpPolicy(path,{graph,pages:bundle.pages},role).status])),
    inventory};
});
const shells = sorted(Object.entries(graph.shells)).map(([id,shell])=>{
  for(const root of [...shell.headerNodeIds,...shell.footerNodeIds]){
    if(!Object.hasOwn(shell.nodes,root)) gaps.push({kind:"missing-shell-root",shellId:id,root});
  }
  return ({
  id,kind:shell.kind,header:shell.headerNodeIds,footer:shell.footerNodeIds,
  inventory:sorted(Object.entries(shell.nodes)).map(nodeEntry),
  });
});
const receipt = {
  scope:'Synthetic migrated source inventory. Does not prove an instance is rendered or editable.',
  routes,shells,gaps,
  counts:{routes:routes.length,documentAtoms:routes.reduce((n,route)=>n+route.inventory.length,0),
    shellAtoms:shells.reduce((n,shell)=>n+shell.inventory.length,0)},
};
if(process.env.EF_R01_INVENTORY) fs.writeFileSync(process.env.EF_R01_INVENTORY,JSON.stringify(receipt,null,2)+'\n');
console.log(JSON.stringify({...receipt.counts,gaps}));
