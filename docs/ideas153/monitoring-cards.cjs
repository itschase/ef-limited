// Read-only SSR fixture: checks R05 extraction against the pinned pre-extraction component.
const assert = require("node:assert/strict");
const { createElement } = require("react");
const { renderToStaticMarkup } = require("react-dom/server");
const { execFileSync } = require("node:child_process");
const Module = require("node:module");
const path = require("node:path");
const ts = require("typescript");
const { createDefaultPresentationConfig } = require("../../src/shared/presentation.ts");
const { MonitoringDisplay, ScheduledStoreCheckCard, StoreMonitoringStatusCard } = require("../../src/web/components/common/MonitoringDisplay.tsx");
const componentPath = "src/web/components/common/MonitoringDisplay.tsx";
const preExtraction = process.env.EF_R05_BASE || "f8c8081";
const source = execFileSync("git", ["show", preExtraction + ":" + componentPath], {encoding:"utf8"});
const original = new Module(path.resolve(componentPath), module);
original.filename = path.resolve(componentPath);
original.paths = Module._nodeModulePaths(path.dirname(original.filename));
original._compile(ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX }}).outputText, original.filename);
const render = (component, props) => renderToStaticMarkup(createElement(component, props));
const defaults = createDefaultPresentationConfig().pages.site.monitoring;
const time = 1796000000000;
let cases = 0;
for (const layout of ["cards", "inline"]) for (const state of ["loading","verification_successful","verification_blocked","data_stale","monitoring_pending","future_unknown"]) {
  for (const mode of ["both","status","cadence"]) for (const showScheduled of [false,true]) {
    for (const showStatus of [false,true]) for (const observed of [false,true]) {
      const props = {
        settings:{...defaults,layout,showStatus,showLastCheck:true,showLastVerified:true,showCadence:true,showPending:true,timeZone:"UTC",timeFormat:"24h"},
        state, mode, showScheduled, scheduledLabel:"Exact authored cadence",
        lastCheckedAt:observed ? time : null,lastSuccessAt:observed ? time-60000 : null,
        intervalMs:180000,pending:observed,refreshing:!observed,
      };
      assert.equal(render(MonitoringDisplay,props),render(original.exports.MonitoringDisplay,props),
        JSON.stringify({layout,state,mode,showScheduled,showStatus,observed}));
      cases++;
    }
  }
}
const props = {settings:{...defaults,showLastCheck:true,timeZone:"UTC"},snapshot:{state:"verification_successful",intervalMs:60000,lastCheckedAt:time}};
const cadence = render(ScheduledStoreCheckCard,{...props,scheduledLabel:"Instance cadence label"});
assert.match(cadence,/Instance cadence label/);
assert.match(cadence,/<time /);
assert.doesNotMatch(cadence,/role="status"/);
assert.doesNotMatch(render(StoreMonitoringStatusCard,props),/Instance cadence label/);
assert.match(render(StoreMonitoringStatusCard,props),/role="status"/);
console.log("PASS R05: " + cases + " exact baseline HTML cases plus independent cadence and status cards.");
