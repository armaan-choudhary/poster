import test from "node:test";
import assert from "node:assert/strict";
import { parseOwnerRoute, buildOwnerUrl, ownerPageTitle } from "../src/lib/nav.mjs";

test("parseOwnerRoute defaults to wall with default sections", () => {
  assert.deepEqual(parseOwnerRoute(""), {
    page: "wall",
    shareSection: "invite",
    settingsSection: "access",
    memoriesFilter: null,
  });
  assert.deepEqual(parseOwnerRoute("?tab=unknown&section=bad"), {
    page: "wall",
    shareSection: "invite",
    settingsSection: "access",
    memoriesFilter: null,
  });
});

test("parseOwnerRoute parses valid tabs, sections, and memories filter", () => {
  assert.equal(parseOwnerRoute("?tab=memories").page, "memories");
  assert.equal(parseOwnerRoute("?tab=memories&filter=public").memoriesFilter, "public");
  assert.equal(parseOwnerRoute("?tab=memories&filter=notes").memoriesFilter, null);
  assert.equal(parseOwnerRoute("?tab=studio").page, "studio");
  assert.equal(parseOwnerRoute("?tab=replay").page, "replay");
  assert.equal(parseOwnerRoute("?tab=appearance").page, "appearance");
  assert.equal(parseOwnerRoute("?tab=audio").page, "audio");

  const share = parseOwnerRoute("?tab=share&section=guest");
  assert.equal(share.page, "share");
  assert.equal(share.shareSection, "guest");
  assert.equal(parseOwnerRoute("?tab=share&section=public").shareSection, "public");
  assert.equal(parseOwnerRoute("?tab=share&section=invalid").shareSection, "invite");

  const settings = parseOwnerRoute("?tab=settings&section=instagram");
  assert.equal(settings.page, "settings");
  assert.equal(settings.settingsSection, "instagram");
  assert.equal(parseOwnerRoute("?tab=settings&section=nope").settingsSection, "access");
});

test("buildOwnerUrl produces clean URLs and preserves unrelated params", () => {
  assert.equal(buildOwnerUrl("/w/demo", { page: "wall" }), "/w/demo");
  assert.equal(
    buildOwnerUrl("/w/demo", { page: "wall" }, "?tab=memories&filter=public"),
    "/w/demo",
  );
  assert.equal(
    buildOwnerUrl("/w/demo", { page: "memories" }),
    "/w/demo?tab=memories",
  );
  assert.equal(
    buildOwnerUrl("/w/demo", { page: "memories", memoriesFilter: "public" }),
    "/w/demo?tab=memories&filter=public",
  );
  assert.equal(
    buildOwnerUrl("/w/demo", { page: "share", shareSection: "invite" }),
    "/w/demo?tab=share",
  );
  assert.equal(
    buildOwnerUrl("/w/demo", { page: "share", shareSection: "guest" }),
    "/w/demo?tab=share&section=guest",
  );
  assert.equal(
    buildOwnerUrl("/w/demo", { page: "settings", settingsSection: "instagram" }),
    "/w/demo?tab=settings&section=instagram",
  );
  assert.equal(
    buildOwnerUrl("/w/demo", { page: "appearance" }, "?foo=1&tab=share&section=public"),
    "/w/demo?foo=1&tab=appearance",
  );
});

test("ownerPageTitle maps pages to readable titles", () => {
  assert.equal(ownerPageTitle("memories"), "Memories");
  assert.equal(ownerPageTitle("share"), "Share & invite");
  assert.equal(ownerPageTitle("appearance"), "Appearance");
  assert.equal(ownerPageTitle("unknown"), "Wall");
});
