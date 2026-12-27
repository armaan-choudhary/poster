import test from "node:test";
import assert from "node:assert/strict";
import handler from "../api/wall.mjs";
import { digest } from "../server/protection.mjs";

function invoke(body, headers = {}) {
  return new Promise((resolve) => {
    const res = {
      statusCode: 200,
      headers: {},
      setHeader(k, v) {
        this.headers[k] = v;
      },
      end(json) {
        resolve({ status: this.statusCode, headers: this.headers, body: JSON.parse(json) });
      },
    };
    handler(
      {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "x-forwarded-for": "203.0.113.10, 10.0.0.1",
          ...headers,
        },
        body,
      },
      res,
    );
  });
}

function withEnv(vars, fn) {
  const saved = {};
  for (const k of Object.keys(vars)) {
    saved[k] = process.env[k];
    process.env[k] = vars[k];
  }
  const origFetch = globalThis.fetch;
  return Promise.resolve()
    .then(fn)
    .finally(() => {
      globalThis.fetch = origFetch;
      for (const k of Object.keys(vars)) {
        if (saved[k] === undefined) delete process.env[k];
        else process.env[k] = saved[k];
      }
    });
}

test("remote() normalizes trailing slashes, maps capacity trigger to 422, and cleans up storage on layout error", async () => {
  await withEnv(
    {
      SUPABASE_URL: "https://example.supabase.co///",
      SUPABASE_SERVICE_ROLE_KEY: "service-role-test",
    },
    async () => {
      const secret = "owner-secret-token";
      const postId = "11111111-1111-4111-8111-111111111111";
      const calls = [];

      globalThis.fetch = async (url, init = {}) => {
        const method = init.method || "GET";
        calls.push({ url: String(url), method });

        if (String(url).includes("/rest/v1/rpc/poster_count")) {
          return new Response("1", { status: 200 });
        }
        if (String(url).endsWith("/rest/v1/walls?handle=eq.demo") && method === "GET") {
          return new Response(
            JSON.stringify([
              {
                handle: "demo",
                digest: digest(secret),
                locked: false,
                layout: { favorites: [postId] },
              },
            ]),
            { status: 200 },
          );
        }
        // Simulate concurrent capacity trigger failure during post insert
        if (String(url).includes("/rest/v1/posts?handle=eq.demo&select=id&limit=100")) {
          return new Response("[]", { status: 200 });
        }
        if (String(url).includes("/storage/v1/object/memories/") && method === "POST") {
          return new Response("{}", { status: 200 });
        }
        if (String(url).endsWith("/rest/v1/posts") && method === "POST") {
          return new Response(
            JSON.stringify({ message: "Wall closed or full" }),
            { status: 400 },
          );
        }
        // Delete test: post DELETE succeeds, PATCH layout fails, storage DELETE must still fire!
        if (String(url).includes("/rest/v1/posts?handle=eq.demo&id=eq." + postId) && method === "GET") {
          return new Response(
            JSON.stringify([{ id: postId, data: { type: "Photo", text: "pic", author: "" } }]),
            { status: 200 },
          );
        }
        if (String(url).includes("/rest/v1/posts?handle=eq.demo&id=eq." + postId) && method === "DELETE") {
          return new Response(null, { status: 204 });
        }
        if (String(url).endsWith("/rest/v1/walls?handle=eq.demo") && method === "PATCH") {
          return new Response("transient error", { status: 500 });
        }
        if (String(url).includes("/storage/v1/object/memories/") && method === "DELETE") {
          return new Response("", { status: 200 });
        }
        throw new Error("Unexpected fetch: " + method + " " + url);
      };

      // 1. Trigger failure -> 422 AND uploaded object rolled back
      const fullRes = await invoke({
        handle: "demo",
        action: "post",
        post: {
          type: "Photo",
          text: "pic",
          author: "",
          src: "data:image/jpeg;base64,/9j/",
        },
      });
      assert.equal(fullRes.status, 422);
      assert.ok(calls.every((c) => !c.url.includes("///")));
      assert.ok(calls.some((c) => c.method === "DELETE" && c.url.includes("/storage/v1/object/memories/")));

      // 2. Unknown action rejected BEFORE touching Supabase
      calls.length = 0;
      const badAction = await invoke({ handle: "demo", action: "unknown_op" });
      assert.equal(badAction.status, 400);
      assert.equal(calls.length, 0);

      // 3. Delete still removes storage file even if layout PATCH throws 502
      calls.length = 0;
      const delRes = await invoke({ handle: "demo", action: "delete", token: secret, id: postId });
      assert.equal(delRes.status, 502);
      assert.ok(
        calls.some(
          (c) =>
            c.method === "DELETE" &&
            c.url === "https://example.supabase.co/storage/v1/object/memories/" + postId,
        ),
      );
    },
  );
});

test("remote() batches signed URLs on owner read and rejects malformed layout fields", async () => {
  await withEnv(
    {
      SUPABASE_URL: "https://example.supabase.co",
      SUPABASE_SERVICE_ROLE_KEY: "service-role-test",
    },
    async () => {
      const secret = "owner-secret-token";
      const id1 = "22222222-2222-4222-8222-222222222222";
      let signCalls = 0;

      globalThis.fetch = async (url, init = {}) => {
        const s = String(url);
        if (s.includes("/rest/v1/rpc/poster_count")) return new Response("1", { status: 200 });
        if (s.endsWith("/rest/v1/walls?handle=eq.demo") && (init.method || "GET") === "GET") {
          return new Response(
            JSON.stringify([{ handle: "demo", digest: digest(secret), locked: false, layout: {} }]),
            { status: 200 },
          );
        }
        if (s.includes("/rest/v1/posts?handle=eq.demo&order=created.asc")) {
          return new Response(
            JSON.stringify([{ id: id1, data: { type: "Photo", text: "hi", author: "a" }, created: "2026-01-01T00:00:00Z" }]),
            { status: 200 },
          );
        }
        if (s.endsWith("/storage/v1/object/sign/memories") && init.method === "POST") {
          signCalls++;
          return new Response(
            JSON.stringify([{ path: id1, signedURL: "/object/sign/memories/" + id1 + "?token=abc" }]),
            { status: 200 },
          );
        }
        throw new Error("Unexpected fetch: " + (init.method || "GET") + " " + s);
      };

      const readRes = await invoke({ handle: "demo", action: "read", token: secret });
      assert.equal(readRes.status, 200);
      assert.equal(signCalls, 1);
      assert.equal(
        readRes.body.posts[0].src,
        "https://example.supabase.co/storage/v1/object/sign/memories/" + id1 + "?token=abc",
      );

      // Reject array for positions and invalid thread endpoints
      const badPos = await invoke({ handle: "demo", action: "layout", token: secret, layout: { positions: [] } });
      assert.equal(badPos.status, 400);
      const badThread = await invoke({
        handle: "demo",
        action: "layout",
        token: secret,
        layout: { threads: [{ a: "not-a-uuid", b: id1 }] },
      });
      assert.equal(badThread.status, 400);
    },
  );
});

test("remote() omits Authorization Bearer header for opaque sb_secret_* keys", async () => {
  await withEnv(
    {
      SUPABASE_URL: "https://example.supabase.co",
      SUPABASE_SERVICE_ROLE_KEY: "sb_secret_test_opaque_key\n",
    },
    async () => {
      const seenHeaders = [];
      globalThis.fetch = async (url, init = {}) => {
        seenHeaders.push(init.headers);
        if (String(url).includes("/rest/v1/rpc/poster_count")) return new Response("1", { status: 200 });
        return new Response("[]", { status: 200 });
      };
      const res = await invoke({ handle: "demo", action: "read" });
      assert.equal(res.status, 404);
      assert.equal(seenHeaders[0].apikey, "sb_secret_test_opaque_key");
      assert.equal(seenHeaders[0].Authorization, undefined);
    },
  );
});

test("Supabase live checks skip media signing and wallpaper downloads", async () => {
  await withEnv(
    { SUPABASE_URL: "https://example.supabase.co", SUPABASE_SERVICE_ROLE_KEY: "test" },
    async () => {
      const requests = [];
      globalThis.fetch = async (url) => {
        if (url.includes("/rpc/poster_count")) return new Response("1");
        requests.push(url);
        return Response.json([{
          digest: digest("owner"), visible: true, locked: false,
          posts: [{ id: "hidden", published: false }, { id: "shared", published: true }],
        }]);
      };
      const result = await invoke({handle: "demo", action: "read", view: true, probe: true});
      assert.deepEqual(result.body.posts, [{id: "shared"}]);
      assert.deepEqual(requests, [
        "https://example.supabase.co/rest/v1/walls?handle=eq.demo&select=digest,locked,visible,posts(id,published)"
      ]);
    },
  );
});
