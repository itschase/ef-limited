import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderToStaticMarkup } from "react-dom/server";
import { NativeCustomPageView, NativeLegacyCustomContent, resolveNativeCustomPage } from "../../web/features/pages/EditorialPage";
import { projectStudioCustomRecords } from "../../web/features/admin/StudioCustomPageReference";
import { migratePresentationToGraph } from "../graphMigration";
import { createDefaultPresentationConfig } from "../presentation";
import type { EditorialPage } from "../website";

const legacy: EditorialPage = {
  id:"example", slug:"public-example", enabled:true, title:"Original title", description:"Original description", sections:[],
};
const bundle = createDefaultPresentationConfig();
bundle.pages!.site.customPages = [legacy];
const routeId = "route-custom-example";

test("native custom resolution respects canonical graph ownership and protects absent, disabled and restricted routes", () => {
  const graph = migratePresentationToGraph(bundle);
  const route = graph.routes[routeId];
  const render = (args?: Partial<Parameters<typeof resolveNativeCustomPage>[0]>) => resolveNativeCustomPage({
    graph, pages:[legacy], path:"/PAGES/PUBLIC-EXAMPLE/", audience:"anonymous", ...args,
  });
  assert.equal(render().kind,"graph");
  assert.equal(render({requestedRouteId:"route-other"}).kind,"missing");
  assert.equal(render({path:"/pages/unknown"}).kind,"missing");
  assert.equal(render({graph:undefined}).kind,"legacy");
  assert.equal(render({legacySnapshot:true,requestedRouteId:routeId}).kind,"legacy");
  assert.equal(render({legacyCustomRouteIds:[routeId]}).kind,"legacy");
  assert.equal(render({legacyCustomRouteIds:[routeId], pages:[{ ...legacy, id:"unrelated" }]}).kind,"missing");
  assert.equal(render({graph:undefined,requestedRouteId:"route-custom-other"}).kind,"missing");
  route.enabled = false;
  assert.equal(render().kind,"missing");
  assert.equal(render({legacySnapshot:true}).kind,"missing");
  route.enabled = true;
  route.minAudience = "member";
  assert.equal(render().kind,"missing");
  assert.equal(render({audience:"member"}).kind,"graph");
  assert.equal(render({legacyCustomRouteIds:[routeId]}).kind,"missing");
  graph.documents[route.documentId].routeId = "route-other";
  assert.equal(render({audience:"member"}).kind,"missing");
});

test("custom native blank shell omits public chrome and uses the graph copy", () => {
  const graph = migratePresentationToGraph(bundle);
  const route = graph.routes[routeId];
  const doc = graph.documents[route.documentId];
  route.shellId = "shell-minimal";
  doc.nodes[`custom-${legacy.id}-title`].props.text = "Current graph title";
  const target = resolveNativeCustomPage({ graph,pages:[legacy],path:route.path,audience:"anonymous" });
  assert.equal(target.kind,"graph");
  const html = renderToStaticMarkup(createElement(NativeCustomPageView,{
    target, graph, audience:"anonymous", source:"published", previewMode:true, breakpoint:"mobile",
  }));
  assert.match(html,/Current graph title/);
  assert.match(html,/<main id="public-content">/);
  assert.doesNotMatch(html,/Original title|<footer|<header/);
});

test("custom Studio records keep public editorial release data and scoped media, never member price", () => {
  const projected = projectStudioCustomRecords([
    {
      id:"123", name:"Base name", description:"Base description", price:"secret", priceAmount:399, authToken:"secret",
      images:["https://source.test/media/listings/123/2","https://other.test/media/listings/123/3","/api/admin/image"],
      coverUrl:"/media/listings/123/2/cover/11",
      presentation:{ effective:{ name:"Edited public name",shortDescription:"Edited summary",fullDescription:"Full public text", privateComment:"SECRET" }},
    },
    {id:"456",guildId:"protected",name:"wrong dataset"},
    {id:"rubbish",name:"not a real release"},
  ],"https://source.test");
  assert.deepEqual(projected,[{
    name:"Base name", description:"Base description",id:"123", images:["/media/listings/123/2"],
    coverUrl:"/media/listings/123/2/cover/11",
    presentation:{effective:{ name:"Edited public name",shortDescription:"Edited summary",fullDescription:"Full public text" }},
  }]);
});

test("legacy custom module renders supplied native monitor and statistics without borrowing a live query", () => {
  const client = new QueryClient({ defaultOptions:{ queries:{ enabled:false,retry:false } } });
  const page: EditorialPage = {...legacy,sections:[{
    id:"fixture-statistics",kind:"statistics",title:"Verified archive count: {total_count}", body:"",
    icon:"archive",enabled:true,buttonLabel:"",buttonUrl:"",alignment:"left",style:"bordered",spacing:"standard",
  }]};
  const state = {
    listings:{ isError:false },
    heartbeat:{ isError:false,data:{ totalCount:42,availableCount:3,soldOutCount:39,
      monitorHealth:{ state:"verification_successful" as const,label:"Fixture verified" } } },
  };
  const render = (isError: boolean) => renderToStaticMarkup(createElement(QueryClientProvider,{client},
    createElement(NativeLegacyCustomContent,{page,previewMode:true,readState:{...state,heartbeat:{...state.heartbeat,isError}}})));
  const ready = render(false);
  assert.match(ready,/Verified archive count: 42/);
  assert.match(ready,/>3<\/dd>/);
  const stale = render(true);
  assert.match(stale,/Verified archive count: 42/);
  assert.doesNotMatch(stale,/>3<\/dd>/);
  assert.match(stale,/>39<\/dd>/);
  assert.equal(client.getQueryState(["public-status"])?.fetchStatus,"idle");
  client.clear();
});
