import { test } from "node:test";
import assert from "node:assert/strict";
import { createLocalD1 } from "../../localD1";
import { getGuildConfig, resetGuildSetupBefore, setGuildConfig, getWidgetsForGuild } from "../../kv";
import { checkBotMembership, getBotGuilds } from "../../admin";

const guild = "123456789012345678";
const app = "123456789012345679";
const now = Date.now();
const join = now - 60_000;

test("verified reinstall clears old settings and widgets but not newer saves or delivery history", async (t) => {
  const db = createLocalD1();
  t.after(() => db.close());
  const env = { DB: db };
  await setGuildConfig(env, guild, { channelId: "old", roleIds: ["role"], environment: "test", widgetTemplateId: "old-template" });
  await db.prepare("UPDATE guilds SET updated_at=? WHERE guild_id=?").bind(join - 1, guild).run();
  const widget = (id: string, date: number) => db.prepare(
    "INSERT INTO widgets(id,guild_id,channel_id,message_id,deployed_at,data_json) VALUES(?,?,?,?,?,?)"
  ).bind(id,guild,"channel","message",date,JSON.stringify({ id, guildId:guild, channelId:"channel",messageId:"message",deployedAt:date })).run();
  await widget("old-widget", join - 1); await widget("new-widget", join + 1);
  await db.prepare("INSERT INTO delivery_logs VALUES (?,?,?,?,?)").bind("history","listing",guild,join-2,"{}").run();

  await resetGuildSetupBefore(env, guild, join);
  assert.deepEqual(await getGuildConfig(env,guild), { channelId:"", roleIds:[], environment:"test", notificationRole:{enabled:false} });
  assert.deepEqual((await getWidgetsForGuild(env,guild)).map(w=>w.id), ["new-widget"]);
  assert.ok(await db.prepare("SELECT id FROM delivery_logs WHERE id='history'").first());
  await setGuildConfig(env,guild,{channelId:"fresh",roleIds:[],environment:"test"});
  await resetGuildSetupBefore(env,guild,join);
  assert.equal((await getGuildConfig(env,guild))?.channelId,"fresh");
});

test("outage never clears setup; a successful roster plus nonmembership does", async (t) => {
  const db = createLocalD1();
  const env = { DB: db, DISCORD_APPLICATION_ID: app, DISCORD_BOT_TOKEN: "reinstall-mock" };
  const savedFetch=globalThis.fetch;
  t.after(()=>{globalThis.fetch=savedFetch;db.close()});
  let state: "present" | "error" | "absent" = "present";
  globalThis.fetch = async input => {
    const url=String(input);
    if (state==="error") return Response.json({message:"unavailable"}, {status:503});
    if (url.includes("/users/@me/guilds")) return Response.json(state==="present" ? [{id:guild,name:"Fixture"}] : []);
    assert.ok(url.endsWith("/members/"+app));
    return state==="present"
      ? Response.json({user:{id:app},joined_at:new Date(join).toISOString()})
      : Response.json({code:50001},{status:403});
  };
  await setGuildConfig(env,guild,{channelId:"old",roleIds:["role"]});
  await getBotGuilds(env,true);
  assert.equal(await checkBotMembership(env,guild),join);
  state="error";
  await getBotGuilds(env,true);
  assert.equal((await getGuildConfig(env,guild))?.channelId,"old");
  state="absent";
  await db.prepare("UPDATE guilds SET updated_at=? WHERE guild_id=?").bind(join-1,guild).run();
  await getBotGuilds(env,true);
  assert.equal((await getGuildConfig(env,guild))?.channelId,"");
});
