import assert from "node:assert/strict";
import test from "node:test";
import { generateKeyPairSync, sign } from "node:crypto";
import { createLocalD1 } from "../../localD1";
import { setMonitorStateValue } from "../../d1";
import { setGuildConfig } from "../../kv";
import { authorizationEvent, cancelInviteMessages, onboardingApi, processSetupMessages, requestInviteMessages } from "../../onboarding";
import { defaultAutomation, defaultMessage } from "../onboarding";

test("invite consent schedules immediate welcome and an independent delayed reminder only when needed", async (t) => {
  const db = createLocalD1();
  const { privateKey, publicKey } = generateKeyPairSync("ed25519");
  const guild = "100000000000000010", configured = "100000000000000011",
    unconsented = "100000000000000012", otherInstaller = "100000000000000013", recover = "100000000000000014",
    app = "100000000000000001", recipient = "100000000000000002", channel = "100000000000000003";
  const env = { DB: db, DISCORD_APPLICATION_ID: app, DISCORD_PRIMARY_ADMINISTRATOR: recipient, DISCORD_BOT_TOKEN: "test", PUBLIC_ORIGIN: "https://fixture.test",
    DISCORD_PUBLIC_KEY: publicKey.export({format:"der",type:"spki"}).subarray(-32).toString("hex") };
  const prior = globalThis.fetch, realNow = Date.now;
  let now = Date.now();
  Date.now = () => now;
  const joins = new Map<string, number>();
  const messages: string[] = [];
  t.after(()=>{ globalThis.fetch=prior; Date.now=realNow; db.close(); });
  globalThis.fetch = async (input, init) => {
    const path=new URL(String(input)).pathname;
    if (path.endsWith("/users/@me/channels")) return Response.json({id:channel});
    if (path.endsWith("/channels/"+channel+"/messages")) {
      const body=JSON.parse(String(init?.body));
      messages.push(body.embeds[0].title);
      assert.deepEqual(body.allowed_mentions.parse,[]);
      return Response.json({id:channel});
    }
    const m=path.match(/\/guilds\/(\d+)(?:\/members\/(\d+))?$/);
    if (m) {
      const [,id,member]=m;
      if (!member) return Response.json({id,owner_id:recipient,name:"Fixture "+id.slice(-2),roles:[]});
      if (member===app) return Response.json({user:{id:app},joined_at:new Date(joins.get(id)!).toISOString()});
      return Response.json({user:{id:member,username:"Installer"},roles:[]});
    }
    throw Error("Unexpected test request: "+path);
  };
  const accept = async (id: string, actor = recipient) => {
    const body=JSON.stringify({type:1,application_id:app,event:{type:"APPLICATION_AUTHORIZED",timestamp:new Date(now).toISOString(),data:{integration_type:0,scopes:["bot"],guild:{id},user:{id:actor,username:"Installer"}}}});
    const stamp=String(Math.floor(now/1000));
    const sig=sign(null,Buffer.from(stamp+body),privateKey).toString("hex");
    assert.equal((await authorizationEvent(new Request("https://fixture.test/discord/events",{method:"POST",body,headers:{"x-signature-timestamp":stamp,"x-signature-ed25519":sig}}),env)).status,204);
  };
  await setMonitorStateValue(db,"onboarding:settings",{enabled:true,message:defaultMessage,automation:{
    ...defaultAutomation,delayMinutes:5,
    welcome:{...defaultAutomation.welcome,enabled:true},reminder:{...defaultAutomation.reminder,enabled:true},
  }},now);
  for (const id of [guild,configured,unconsented,otherInstaller]) assert.equal(await requestInviteMessages(db,id,recipient,["welcome","reminder"]),true);
  await cancelInviteMessages(db,unconsented,recipient);
  assert.equal(await requestInviteMessages(db,recover,recipient,["reminder"]),true);
  const admin = (body: object) => onboardingApi(
    new Request("https://fixture.test/api/admin/onboarding", {method:"POST",body:JSON.stringify(body)}),
    env,{id:recipient,username:"Operator"},env.PUBLIC_ORIGIN,async()=>[],async()=>[],
  );
  now+=5000;
  [guild,configured,unconsented,otherInstaller,recover].forEach(id=>joins.set(id,now));
  await setGuildConfig(env,configured,{channelId:channel,roleIds:[]});
  await accept(guild); await accept(guild);
  await accept(unconsented);
  await accept(otherInstaller,"100000000000000004");
  await accept(configured);
  await accept(recover);
  const before = await (await admin({action:"review", guild:recover})).json() as any;
  assert.equal(before.grants[recipient],undefined,"An administrator cannot send ahead of the disclosed delay.");
  assert.deepEqual(messages,["Welcome to Everfall Limited Watcher, Fixture 10!","Welcome to Everfall Limited Watcher, Fixture 11!"]);
  now+=299999;
  await processSetupMessages(env);
  assert.equal(messages.length,2);
  now+=2;
  const permitted = await (await admin({action:"review",guild:recover})).json() as any;
  assert.match(permitted.grants[recipient],/^invite:reminder:/);
  const send = {action:"send",guild:recover,target:"installer",
    review:{id:recipient,token:permitted.grants[recipient],name:permitted.name},
    message:defaultAutomation.reminder.message,template:"reminder"};
  assert.equal((await admin({...send,template:"welcome"})).status,400,"A reminder grant cannot authorize another template.");
  const result = await (await admin(send)).json() as any;
  assert.equal(result.status,"Accepted");
  assert.equal((await admin(send)).status,409,"A consumed reminder grant cannot be reused.");
  await processSetupMessages(env); await processSetupMessages(env);
  assert.deepEqual(messages,[
    "Welcome to Everfall Limited Watcher, Fixture 10!",
    "Welcome to Everfall Limited Watcher, Fixture 11!",
    "Finish setting up alerts for Fixture 14",
    "Finish setting up alerts for Fixture 10",
  ]);

  const legacy="100000000000000015", legacy2="100000000000000016";
  joins.set(legacy,now); joins.set(legacy2,now);
  await accept(legacy); await accept(legacy2);
  const allowed = await (await admin({action:"review",guild:legacy})).json() as any;
  assert.equal(allowed.directPermissionAvailable,true);
  assert.deepEqual(allowed.grants,{});
  const single = (guild:string,name:string) => ({
    action:"send", guild, target:"owner", review:{id:recipient,name},
    template:"reminder", message:defaultAutomation.reminder.message,
  });
  assert.equal((await admin(single(legacy,allowed.name))).status,409);
  assert.equal((await admin({...single(legacy,allowed.name),directPermission:false})).status,400);
  assert.equal((await admin({...single(legacy,allowed.name),directPermission:true,template:"welcome"})).status,400);
  const other = await (await admin({action:"review",guild:legacy2})).json() as any;
  const results = await Promise.all([
    admin({...single(legacy,allowed.name),directPermission:true}),
    admin({...single(legacy2,other.name),directPermission:true}),
  ]);
  assert.deepEqual(results.map(result=>result.status).sort(),[200,409],"Concurrent submissions can only create one recovery DM.");
  assert.equal(messages.length,5);
  const spent = await (await admin({action:"review",guild:legacy})).json() as any;
  assert.equal(spent.directPermissionAvailable,false);
  assert.equal((await admin({...single(legacy,allowed.name),directPermission:true})).status,409);
});
