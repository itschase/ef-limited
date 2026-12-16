import assert from "node:assert/strict";
import test from "node:test";
import worker from "../../index";
import { createSessionToken, getRequestOrigin, getSessionSecret, verifySessionCookie } from "../../admin";

const stable = "https://preview-ef-fixture.example.test";
const unique = "https://random-preview-fixture.example.test";
const account = "123456789012345678";
const discord = "fixture-discord-credential-0000001";
const secret = "fixture-preview-only-hmac-key-00000001";

test("preview has a separate verification key and missing or reused keys never fall back", async () => {
  const production = { DISCORD_CLIENT_SECRET: discord };
  const preview = { ...production, EF_OWNER_PREVIEW: "true", EF_PREVIEW_SESSION_SECRET: secret };
  assert.equal(getSessionSecret(production),discord);
  const sign = (value: string) => createSessionToken(account,"Owner fixture","",value);
  const prodToken = await sign(getSessionSecret(production));
  const previewToken = await sign(getSessionSecret(preview));
  const verify = (token: string, key: string) => verifySessionCookie("everfall_session=" + token,key,account);
  assert.ok(await verify(previewToken,getSessionSecret(preview)));
  assert.ok(await verify(prodToken,getSessionSecret(production)));
  assert.equal(await verify(prodToken,getSessionSecret(preview)),null);
  assert.equal(await verify(previewToken,getSessionSecret(production)),null);
  for (const invalid of [undefined,"",discord,"short"," " + secret]) {
    const rejected = getSessionSecret({ ...preview, EF_PREVIEW_SESSION_SECRET: invalid });
    assert.equal(rejected,"");
    assert.equal(await verify(prodToken,rejected),null);
  }
});

test("owner-preview Worker rejects nonmatching origins before assets and storage", async () => {
  const seen: string[] = [];
  const env = {
    EF_OWNER_PREVIEW: "true",
    PUBLIC_ORIGIN: stable,
    ASSETS: { async fetch(request: Request) {
      seen.push(new URL(request.url).origin);
      return new Response("fixture asset",{ headers:{ "Content-Type":"text/javascript" } });
    } },
    get DB() { return assert.fail("D1 must not be read"); },
    get MEDIA_BUCKET() { return assert.fail("R2 must not be read"); },
  };
  const ctx = { waitUntil() { assert.fail("No background work."); } } as unknown as Parameters<typeof worker.fetch>[2];
  for (const target of [unique + "/assets/fixture.js", unique + "/api/public/presentation", unique + "/callback", stable.replace("https:","http:") + "/assets/fixture.js"]) {
    const response = await worker.fetch(new Request(target,{ headers:{ Host:new URL(stable).host, "X-Forwarded-Host":new URL(stable).host } }),env,ctx);
    assert.equal(response.status,404);
    assert.match(response.headers.get("Cache-Control") ?? "",/no-store/);
  }
  assert.equal(seen.length,0);
  const validAsset = new Request(stable + "/assets/fixture.js");
  const forwarded = new Request(stable + "/login", { headers: { "X-Forwarded-Host": new URL(unique).host } });
  assert.equal(getRequestOrigin(forwarded, env), stable);
  const missing = { EF_OWNER_PREVIEW: true, ASSETS: env.ASSETS };
  assert.equal((await worker.fetch(validAsset,missing,ctx)).status,404);
  assert.equal((await worker.fetch(validAsset,{...missing,PUBLIC_ORIGIN:stable + "/assets"},ctx)).status,404);
  assert.equal((await worker.fetch(validAsset,env,ctx)).status,200);
  assert.deepEqual(seen,[stable]);
  assert.equal((await worker.fetch(new Request(unique + "/assets/fixture.js"),{ ASSETS:env.ASSETS },ctx)).status,200);
  assert.deepEqual(seen,[stable,unique]);
});
