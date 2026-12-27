import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { storage } from "../server/local-store.mjs";
import handler from "../api/wall.mjs";
import { acceptInstagram } from "../server/protection.mjs";
import { createHmac } from "node:crypto";
import { score } from "../src/lib/soundscape.mjs";

function setup(t) {
  const dir = mkdtempSync(tmpdir() + "/poster-test-");
  const file = dir + "/test.db";
  let local = storage(file);
  t.after(() => {
    local.close();
    rmSync(dir, { recursive: true, force: true });
  });
  return {
    local,
    reopen() {
      local.close();
      local = storage(file);
    },
    async call(action, fields = {}, expected = 200) {
      const res = {
        setHeader() {},
        statusCode: 200,
        end(data) {
          this.data = JSON.parse(data);
        },
      };
      await handler(
        {
          socket: { remoteAddress: "127.0.0.1" },
          method: "POST",
          headers: { "content-type": "application/json" },
          local,
          body: { action, handle: "testuser", ...fields },
        },
        res,
      );
      assert.equal(res.statusCode, expected);
      return res.data;
    },
  };
}
test("SQLite restores layout and wallpaper after reopening the database", async (t) => {
  const { call, reopen } = setup(t);
  const owner = await call("create");
  await call("post", { post: { type: "Note", author: "", text: "first" } });
  const id = (await call("read", owner)).posts[0].id;
  const layout = {
    positions: { [id]: { x: 10, y: 14, scale: 1, z: 1, angle: -3 } },
    threads: [],
    lines: [],
    stickers: [
      { id: "s1", symbol: "Camera", x: 5, y: -20, scale: 1, angle: 5, z: 2 },
      { id: "s2", symbol: "Vinyl", x: 140, y: 60, scale: 2, angle: -8, z: 3 },
    ],
  };
  await call("layout", { ...owner, layout });
  await call("theme", { ...owner, theme: { name: "Garden", dim: 27 } });
  reopen();
  const wall = await call("read", owner);
  assert.deepEqual(wall.layout, layout);
  assert.equal(wall.theme.dim, 27);
  assert.equal(wall.theme.name, "Garden");
});
test("recovery replaces owner link and consumes single-use code", async (t) => {
  const { call } = setup(t);
  const owner = await call("create");
  await call("backup", {}, 403);
  const backup = await call("backup", owner);
  const newOwner = await call("recover", backup);
  await call("lock", owner, 403);
  await call("recover", backup, 403);
  assert.equal((await call("read", newOwner)).mine, true);
});
test("submission limit persists across requests", async (t) => {
  const { call } = setup(t);
  await call("create");
  for (let i = 0; i < 13; i++)
    await call(
      "post",
      { post: { type: "Note", text: "hello " + i, author: "" } },
      i === 12 ? 429 : 200,
    );
});
test("signed Instagram message verifies the matching handle only", async (t) => {
  const config = {
    IG_ACCOUNT_ID: "44",
    IG_USERNAME: "poster",
    IG_ACCESS_TOKEN: "test",
    IG_APP_SECRET: "test",
    IG_WEBHOOK_TOKEN: "test",
    IG_GRAPH_VERSION: "test",
  };
  const old = process.env;
  process.env = { ...old, ...config };
  t.after(() => {
    process.env = old;
  });
  const { call, local } = setup(t);
  const owner = await call("create");
  const { code } = await call("challenge", owner);
  const data = JSON.stringify({
    object: "instagram",
    entry: [
      {
        messaging: [
          {
            sender: { id: "15" },
            recipient: { id: "44" },
            message: { text: code },
          },
        ],
      },
    ],
  });
  const headers = {
    "x-hub-signature-256":
      "sha256=" +
      createHmac("sha256", config.IG_APP_SECRET).update(data).digest("hex"),
  };
  const req = {
    url: "/api/instagram",
    local,
    method: "POST",
    headers,
    async *[Symbol.asyncIterator]() {
      yield data;
    },
  };
  const profile = t.mock.method(globalThis, "fetch", async () => ({
    ok: true,
    json: async () => ({ username: "different" }),
  }));
  await acceptInstagram(req, { end() {} });
  assert.equal((await call("read")).verified, undefined);
  profile.mock.mockImplementation(async () => ({
    ok: true,
    json: async () => ({ username: "testuser" }),
  }));
  await acceptInstagram(req, { end() {} });
  assert.equal((await call("read")).verified, true);
});
test("local soundtracks produce playable PCM WAV headers and non-silent samples", async () => {
  for (const name of ["Lo-fi", "Chiptune", "Rain"]) {
    const wav = await score(name, [
      { type: "Photo", text: "hello" },
    ]).arrayBuffer();
    assert.equal(new TextDecoder().decode(wav.slice(0, 4)), "RIFF");
    assert.equal(new DataView(wav).getUint32(40, true), wav.byteLength - 44);
    assert.ok(new Int16Array(wav, 44).some((n) => n > 300));
  }
});
