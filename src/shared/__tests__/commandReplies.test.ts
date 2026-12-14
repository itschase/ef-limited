import assert from "node:assert/strict";
import test from "node:test";
import { generateKeyPairSync, sign } from "node:crypto";
import { createSessionToken } from "../../admin";
import { handleApiRequest } from "../../api";
import { createLocalD1 } from "../../localD1";
import { handleInteraction } from "../../commands";
import { commandReply } from "../../commandReply";
import { replies, validateReply, renderReply, type ReplyId } from "../commandReplies";

test("every default renders within Discord limits and suppresses mentions", () => {
  for (const key of Object.keys(replies) as ReplyId[]) {
    const { template, variables } = replies[key];
    const data = renderReply(
      validateReply(key, template),
      Object.fromEntries(variables.map((v) => [v, "sample"])),
    );
    assert.deepEqual(data.allowed_mentions.parse, []);
    assert.ok(data.content || data.embeds.length, key);
    assert.doesNotMatch(JSON.stringify(data), /\{\w+\}/);
  }
  assert.throws(() => validateReply("checkFailed", { content: "{roles}", embed: null }));
  assert.throws(() => validateReply("help", { content: "", embed: null }));
  assert.throws(() =>
    validateReply("help", {
      content: "",
      embed: { ...replies.help.template.embed!, imageUrl: "javascript:bad" },
    }),
  );
});

test("admin changes reach signed help and config interactions while controls and access stay intact", async (t) => {
  const db = createLocalD1(":memory:");
  t.after(() => db.close());
  const { privateKey, publicKey } = generateKeyPairSync("ed25519");
  const secret = "test-only-command-replies";
  const admin = "571111111111111111";
  const env = {
    DB: db,
    DISCORD_CLIENT_SECRET: secret,
    DISCORD_PRIMARY_ADMINISTRATOR: admin,
    DISCORD_PUBLIC_KEY: publicKey.export({ format: "der", type: "spki" }).subarray(-32).toString("hex"),
  };
  const request = async (key: string, body?: unknown, user = admin) => {
    const url = new URL("/api/admin/command-replies/" + key, "https://watcher.example.test");
    const cookie = "everfall_session=" + (await createSessionToken(user, "fixture", "", secret));
    const response = await handleApiRequest(
      new Request(url, {
        method: body ? "PUT" : "GET",
        headers: { cookie, "content-type": "application/json" },
        body: JSON.stringify(body),
      }),
      env,
      url,
    );
    assert.ok(response);
    return response;
  };
  const interact = async (type: number, data: object) => {
    const stamp = String(Math.floor(Date.now() / 1000));
    const raw = JSON.stringify({ type, data, member: { permissions: "32" }, guild_id: "572222222222222222" });
    const result = await handleInteraction(
      new Request("https://watcher.example.test", {
        method: "POST",
        body: raw,
        headers: {
          "x-signature-timestamp": stamp,
          "x-signature-ed25519": sign(null, Buffer.from(stamp + raw), privateKey).toString("hex"),
        },
      }),
      env,
    );
    return (await result.json()) as any;
  };
  const override = {
    content: "@everyone",
    embed: { ...replies.help.template.embed!, title: "Alerts · {roles}", color: "#123456" },
  };
  assert.equal((await request("help", { override }, "577777777777777777")).status, 403);
  assert.equal((await request("constructor")).status, 404);
  assert.equal((await request("help", { override })).status, 200);
  assert.equal((await request("help", { override: { content: "x".repeat(2001), embed: null } })).status, 400);
  assert.deepEqual(await (await request("help")).json(), { override });
  for (const result of [
    await interact(2, { name: "help" }),
    await interact(3, { custom_id: "action_config" }),
  ]) {
    assert.equal(result.data.flags, 64);
    assert.equal(result.data.embeds[0].title, "Alerts · None");
    assert.equal(result.data.embeds[0].color, 0x123456);
    assert.equal(result.data.components[1].components[0].custom_id, "select_channel");
    assert.deepEqual(result.data.allowed_mentions.parse, []);
  }
  assert.equal((await request("preview", { override })).status, 400);
  await request("preview", { override: { content: "Preview {channel}", embed: null } });
  const board = [{ title: "Live widget" }];
  const preview = await commandReply(env, "preview", { channel: "#stock" }, board);
  assert.equal(preview.content, "Preview #stock");
  assert.deepEqual(preview.embeds, board);
  await request("help", { override: null });
  const restored = await interact(2, { name: "help" });
  assert.equal(restored.data.embeds[0].title, "Everfall Limited Watcher");
  assert.ok(restored.data.components[2].components.some((b: any) => b.custom_id === "setup_dm_request"));
});
