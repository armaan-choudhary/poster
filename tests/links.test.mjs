import test from "node:test";
import assert from "node:assert/strict";
import { inviteLink, wallAccess } from "../src/lib/links.mjs";

test("guest invites preserve host and port and ignore saved owner access", () => {
  const url = inviteLink("http://localhost:3000/w/armaan#private");
  assert.equal(url, "http://localhost:3000/w/armaan?guest=1");
  const storage = { getItem: () => assert.fail("Guest read owner storage") };
  assert.equal(wallAccess(new URL(url), "armaan", storage).token, null);
});

test("owner URLs retain access on refresh and accept existing secret links", () => {
  const url = new URL("https://poster.example/w/armaan");
  const storage = { getItem: (k) => (k === "owner:armaan" ? "saved" : null) };
  assert.equal(wallAccess(url, "armaan", storage).token, "saved");
  url.hash = "private";
  assert.equal(wallAccess(url, "armaan", storage).token, "private");
});
test("public previews never send owner credentials", () => {
  const access = wallAccess(
    new URL("https://example.com/w/a?view=1#secret"),
    "a",
    { getItem: () => assert.fail() },
  );
  assert.equal(access.token, null);
});
