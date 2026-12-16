import assert from "node:assert/strict";
import { test } from "node:test";
import { projectStudioEditorialCreator } from "../../web/features/admin/StudioEditorialReference";
import { EMPTY_DISCORD_PROFILE_APPEARANCE } from "../discordProfile";

test("Editorial Preview retains public creator labels and admits only validated media", () => {
  const creator = {
    id: "123456789012345678",
    username: "fixture",
    avatarUrl: "https://cdn.discordapp.com/avatars/1234567890/avatar.png",
    profileUrl: "https://discord.com/users/123456789012345678",
    profile: {
      ...EMPTY_DISCORD_PROFILE_APPEARANCE,
      globalName: "Fixture creator",
      accentColor: "#aabbcc",
      bannerUrl: "https://site.example/assets/approved.webp",
      avatarDecorationUrl: "https://media.discordapp.net/avatar-decoration-presets/demo.png",
      primaryGuild: { tag: "TEST", badgeUrl: "/assets/approved.png" },
    },
  };
  const local = projectStudioEditorialCreator(creator, "https://site.example")!;
  assert.equal(local.username, creator.username);
  assert.equal(local.profile?.globalName, creator.profile.globalName);
  assert.equal(local.profile?.accentColor, creator.profile.accentColor);
  assert.equal(local.profile?.primaryGuild?.tag, creator.profile.primaryGuild.tag);
  assert.equal(local.profileUrl, creator.profileUrl);
  assert.equal(local.avatarUrl, creator.avatarUrl);
  assert.equal(local.profile?.bannerUrl, "/assets/approved.webp");
  assert.equal(local.profile?.avatarDecorationUrl, null);
  assert.equal(local.profile?.primaryGuild?.badgeUrl, "/assets/approved.png");
  assert.equal(projectStudioEditorialCreator(undefined), undefined);
});

test("Editorial Discord CDN allowance rejects arbitrary assets, credentials and tracking parameters", () => {
  const source = {
    id: "123456789012345678",
    username: "fixture",
    profileUrl: "",
    avatarUrl: "https://cdn.discordapp.com/avatars/123456789012345678/a_abc123.webp?size=256&animated=true",
    profile: {
      ...EMPTY_DISCORD_PROFILE_APPEARANCE,
      bannerUrl: "https://cdn.discordapp.com/banners/123456789012345678/abc123.png?size=1024",
      avatarDecorationUrl: "https://cdn.discordapp.com/avatar-decoration-presets/a_abc123.png?size=128",
      primaryGuild: { tag: "GUILD", badgeUrl: "https://cdn.discordapp.com/guild-tag-badges/123456789012345678/abc123.png?size=32" },
    },
  };
  assert.deepEqual(projectStudioEditorialCreator(source),source);
  for (const avatarUrl of [
    "http://cdn.discordapp.com/embed/avatars/0.png",
    "https://cdn.discordapp.com.evil.example/embed/avatars/0.png",
    "https://cdn.discordapp.com@evil.example/embed/avatars/0.png",
    "https://user@cdn.discordapp.com/embed/avatars/0.png",
    "https://cdn.discordapp.com/embed/avatars/0.png?size=32&size=64",
    "https://cdn.discordapp.com/embed/avatars/0.png?pixel=track",
    "https://cdn.discordapp.com/embed/avatars/0.png#track",
    "https://cdn.discordapp.com/%2e/embed/avatars/0.png",
    "https://cdn.discordapp.com/attachments/123/456/known.png",
    "https://cdn.discordapp.com/avatar-decoration-presets/a_abc123.png",
  ]) assert.equal(projectStudioEditorialCreator({...source,avatarUrl})?.avatarUrl, "");
});
