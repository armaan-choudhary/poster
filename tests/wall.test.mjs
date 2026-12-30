import test from "node:test";
import assert from "node:assert/strict";
import handler from "../api/wall.mjs";
function session() {
  const memory = new Map();
  const local = {
    read: (k) => structuredClone(memory.get(k)),
    write: (k, v) => memory.set(k, structuredClone(v)),
  };
  return async (action, fields = {}, expected = 200) => {
    const res = {
      statusCode: 200,
      setHeader() {},
      end(json) {
        this.body = JSON.parse(json);
      },
    };
    await handler(
      {
        local,
        method: "POST",
        headers: { "content-type": "application/json" },
        body: { handle: "a.b_1", action, ...fields },
      },
      res,
    );
    assert.equal(res.statusCode, expected);
    return res.body;
  };
}
const post = { type: "Note", author: "", text: "secret" };
test("guest responses never contain posts or owner keys", async () => {
  const call = session();
  const owner = await call("create");
  await call("create", {}, 409);
  assert.deepEqual(await call("post", { post }), { ok: true });
  for (const token of [undefined, "wrong"]) {
    assert.deepEqual(await call("read", { token }), {
      mine: false,
      locked: false,
    });
    for (const action of ["lock", "delete", "move"])
      await call(action, { token }, 403);
  }
  const { posts } = await call("read", owner);
  assert.equal(posts[0].text, post.text);
  const id = posts[0].id;
  await call("move", { ...owner, id, x: 21, y: -99 });
  assert.equal((await call("read", owner)).posts[0].y, -99);
  await call("lock", owner);
  await call("post", { post }, 423);
  await call("delete", { ...owner, id });
  assert.deepEqual((await call("read", owner)).posts, []);
});
test("handles and all four post types", async () => {
  const call = session();
  await call("create", { handle: "bad&handle" }, 400);
  const owner = await call("create");
  for (const [type, src] of [
    ["Photo", "data:image/jpeg;base64,/9j/"],
    ["Doodle", "data:image/png;base64,iVBORw=="],
    ["Voice", "data:audio/webm;codecs=opus;base64,YQ=="],
    ["Note", undefined],
  ]) {
    await call("post", { post: { ...post, type, seconds: 7, src } });
  }
  assert.equal((await call("read", owner)).posts.length, 4);
  await call(
    "post",
    {
      post: {
        ...post,
        type: "Voice",
        seconds: 13,
        src: "data:audio/webm;base64,YQ==",
      },
    },
    400,
  );
  await call("post", { post: { ...post, text: " " } }, 400);
});
test("public opt-in excludes hidden posts and layout, rotated links lose access", async () => {
  const call = session(),
    owner = await call("create");
  await call("post", { post });
  await call("post", { post: { ...post, text: "private" } });
  const id = (await call("read", owner)).posts[0].id;
  await call("layout", { layout: {} }, 403);
  await call("layout", { ...owner, layout: { lines: [] } });
  await call("publish", { ...owner, id, published: true });
  assert.equal((await call("read", { view: true })).posts, undefined);
  await call("visibility", { ...owner, visible: true });
  const view = await call("read", { view: true });
  assert.equal(view.posts.length, 1);
  assert.equal(view.layout, undefined);
  assert.equal((await call("read")).posts, undefined);
  const next = await call("rotate", owner);
  await call("lock", owner, 403);
  assert.equal((await call("read", next)).posts.length, 2);
});
test("owners can save styles and layouts without exposing them to guests", async () => {
  const call = session(),
    owner = await call("create");
  const style = {
    font: "Pixelify Sans",
    paper: "#ffeeaa",
    ink: "#102033",
    tape: "#aabbcc",
  };
  await call("post", { post: { ...post, style } });
  const theme = { name: "Garden", dim: 42, image: null };
  await call("theme", { theme }, 403);
  await call("theme", { ...owner, theme });
  const layout = {
    positions: {},
    threads: [],
    stickers: [],
    lines: [
      {
        points: [
          [1, 2],
          [3, 4],
        ],
        color: "#f17b45",
      },
    ],
  };
  await call("layout", { ...owner, layout });
  const read = await call("read", owner);
  assert.deepEqual(read.posts[0].style, style);
  assert.deepEqual(read.theme, theme);
  assert.deepEqual(read.layout, layout);
  assert.deepEqual(await call("read"), { mine: false, locked: false });
});
test("created timestamps, layout caps, favorites, theme meta, and delete cleanup", async () => {
  const call = session(),
    owner = await call("create");
  // Accepts charset parameter on Content-Type
  const res = {
    statusCode: 200,
    setHeader() {},
    end(json) {
      this.body = JSON.parse(json);
    },
  };
  await handler(
    {
      local: { read: () => null, write() {} },
      method: "POST",
      headers: { "content-type": "application/json; charset=utf-8" },
      body: { handle: "charset_user", action: "read" },
    },
    res,
  );
  assert.equal(res.statusCode, 404);

  await call("post", { post });
  await call("post", { post: { ...post, text: "second" } });
  const posts = (await call("read", owner)).posts;
  assert.equal(posts.length, 2);
  assert.ok(typeof posts[0].created === "string" && !Number.isNaN(Date.parse(posts[0].created)));

  // Reject oversized layout arrays and invalid base64 custom theme
  await call(
    "layout",
    { ...owner, layout: { stickers: Array.from({ length: 51 }, () => ({})) } },
    400,
  );
  await call(
    "theme",
    { ...owner, theme: { name: "Custom", dim: 20, image: "data:image/jpeg;base64,not_valid!" } },
    400,
  );

  // Optional title/prompt are exposed cleanly on guest read without leaking posts
  await call("theme", {
    ...owner,
    theme: { name: "Cafe", dim: 30, title: "Maya's 22nd", prompt: "Best trip memory?" },
  });
  assert.deepEqual(await call("read"), {
    mine: false,
    locked: false,
    meta: { title: "Maya's 22nd", prompt: "Best trip memory?" },
  });

  // Save layout with positions, threads, favorites; deleting a post prunes its references
  const [a, b] = posts.map((p) => p.id);
  await call("layout", {
    ...owner,
    layout: {
      positions: { [a]: { x: 1, y: 2, z: 1, angle: 0, scale: 1 }, [b]: { x: 3, y: 4, z: 2, angle: 0, scale: 1 } },
      threads: [{ a, b, color: "#f17b45" }],
      favorites: [a, b],
      stickers: [],
      lines: [],
    },
  });
  await call("delete", { ...owner, id: a });
  const after = await call("read", owner);
  assert.equal(a in after.layout.positions, false);
  assert.equal(b in after.layout.positions, true);
  assert.deepEqual(after.layout.threads, []);
  assert.deepEqual(after.layout.favorites, [b]);

  // Section labels: validate text length and max count
  await call(
    "layout",
    {
      ...owner,
      layout: {
        labels: [{ id: "l1", text: "Summer trip", x: 10, y: 20, z: 5, angle: 0, scale: 1, color: "#f17b45" }],
      },
    },
    200,
  );
  await call(
    "layout",
    {
      ...owner,
      layout: { labels: Array.from({ length: 31 }, (_, i) => ({ id: "l" + i, text: "x" })) },
    },
    400,
  );
  await call(
    "layout",
    { ...owner, layout: { labels: [{ id: "l1", text: "a".repeat(41) }] } },
    400,
  );
});

test("live checks only reveal IDs the caller may see, even after revocation", async () => {
  const call = session(), owner = await call("create");
  await call("post", { post });
  await call("post", { post: { ...post, text: "never public" } });
  const [first, hidden] = (await call("read", owner)).posts;
  const gallery = { view: true, probe: true };
  await call("publish", { ...owner, id: first.id, published: true });
  assert.equal((await call("read", gallery)).posts, undefined);
  await call("visibility", { ...owner, visible: true });
  assert.deepEqual((await call("read", gallery)).posts, [{ id: first.id }]);
  assert.deepEqual(await call("read", { probe: true }), { mine: false, locked: false });
  assert.deepEqual(await call("read", { ...owner, probe: true }), {
    mine: true, locked: false, visible: true,
    posts: [{ id: first.id, published: true }, { id: hidden.id, published: false }],
  });
  await call("publish", { ...owner, id: first.id, published: false });
  assert.deepEqual((await call("read", gallery)).posts, []);
  await call("rotate", owner);
  assert.equal((await call("read", { ...owner, probe: true })).posts, undefined);
});

test("new wall patterns round-trip without a custom image", async () => {
  const call = session();
  const owner = await call("create");
  for (const name of ["Arcade", "Frost", "Mesa", "Reef", "Orbit", "Coast", "Brick"]) {
    const theme = { name, dim: 18, image: null };
    await call("theme", { ...owner, theme });
    assert.deepEqual((await call("read", owner)).theme, theme);
  }
  await call("theme", { ...owner, theme: { name: "Unknown", dim: 20 } }, 400);
});

test("guest page customization meta, opt-in wallpaper, post rules, and card sticker", async () => {
  const call = session();
  const owner = await call("create");

  // Reject invalid accent, empty types, invalid type, oversized welcome/thanks
  await call("theme", { ...owner, theme: { name: "Cafe", dim: 20, accent: "orange" } }, 400);
  await call("theme", { ...owner, theme: { name: "Cafe", dim: 20, types: [] } }, 400);
  await call("theme", { ...owner, theme: { name: "Cafe", dim: 20, types: ["Video"] } }, 400);
  await call("theme", { ...owner, theme: { name: "Cafe", dim: 20, welcome: "x".repeat(161) } }, 400);
  await call("theme", { ...owner, theme: { name: "Cafe", dim: 20, thanks: "x".repeat(161) } }, 400);
  await call("theme", { ...owner, theme: { name: "Cafe", dim: 20, guestBg: "yes" } }, 400);
  await call("theme", { ...owner, theme: { name: "Cafe", dim: 20, requireName: 1 } }, 400);

  // Save full guest customization with guestBg enabled
  await call("theme", {
    ...owner,
    theme: {
      name: "Reef",
      dim: 35,
      guestBg: true,
      accent: "#2fc5c5",
      title: "Beach Weekend",
      welcome: "Drop a note before Monday!",
      prompt: "Funniest wave story?",
      thanks: "See you next summer!",
      types: ["Note", "Photo", "Note"],
      requireName: true,
    },
  });

  assert.deepEqual(await call("read"), {
    mine: false,
    locked: false,
    meta: {
      title: "Beach Weekend",
      welcome: "Drop a note before Monday!",
      prompt: "Funniest wave story?",
      thanks: "See you next summer!",
      accent: "#2fc5c5",
      types: ["Note", "Photo"],
      requireName: true,
      wallpaper: { name: "Reef", dim: 35 },
    },
  });

  // Disallowed type rejected
  await call(
    "post",
    {
      post: {
        type: "Doodle",
        text: "",
        author: "Sam",
        src: "data:image/png;base64,iVBORw==",
      },
    },
    400,
  );
  // Missing author rejected when requireName is true
  await call("post", { post: { type: "Note", text: "Hi!", author: "  " } }, 400);

  // Invalid sticker rejected
  const baseStyle = {
    font: "Pixelify Sans",
    paper: "#ffe9cb",
    ink: "#252033",
    tape: "#f1b459",
  };
  await call(
    "post",
    { post: { type: "Note", text: "Hi!", author: "Sam", style: { ...baseStyle, sticker: "Unicorn" } } },
    400,
  );

  // Valid post with sticker succeeds and round-trips
  await call("post", {
    post: { type: "Note", text: "Hi!", author: "Sam", style: { ...baseStyle, sticker: "Cat" } },
  });
  const saved = (await call("read", owner)).posts[0];
  assert.equal(saved.style.sticker, "Cat");
  assert.equal(saved.author, "Sam");

  // Disabling guestBg hides wallpaper again while keeping other guest meta
  await call("theme", { ...owner, theme: { name: "Reef", dim: 35, title: "Beach Weekend", guestBg: false } });
  assert.deepEqual(await call("read"), {
    mine: false,
    locked: false,
    meta: { title: "Beach Weekend" },
  });
});
