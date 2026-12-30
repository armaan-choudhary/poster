import { randomUUID, timingSafeEqual } from "node:crypto";
import {
  digest,
  challenge,
  instagram,
  throttle,
  backupCode,
} from "../server/protection.mjs";
import { stickers } from "../src/lib/stickerNames.mjs";
const MEMORY_TYPES = ["Note", "Photo", "Voice", "Doodle"];
const STICKER_SET = new Set(stickers);
const HEX_COLOR = /^#[a-f0-9]{6}$/i;
const ACTIONS = new Set([
  "create",
  "recover",
  "post",
  "read",
  "backup",
  "challenge",
  "layout",
  "theme",
  "visibility",
  "rotate",
  "lock",
  "publish",
  "move",
  "delete",
]);
function safeEqualHex(a, b) {
  if (
    typeof a !== "string" ||
    typeof b !== "string" ||
    a.length !== b.length ||
    !/^[a-f0-9]+$/i.test(a) ||
    !/^[a-f0-9]+$/i.test(b)
  )
    return false;
  return timingSafeEqual(Buffer.from(a, "hex"), Buffer.from(b, "hex"));
}
function check(ok, status = 400) {
  if (!ok) throw status;
}
function supabaseUrl() {
  const raw = process.env.SUPABASE_URL?.trim();
  return raw ? raw.replace(/\/+$/, "") : "";
}
export async function remote(
  path,
  method = "GET",
  body,
  type = "application/json",
  rows = false,
) {
  const url = supabaseUrl(),
    key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  check(url && key, 503);
  const r = await fetch(url + path, {
    method,
    headers: {
      ...(rows ? { Prefer: "return=representation" } : {}),
      apikey: key,
      // New opaque sb_secret_* keys are not JWTs; only send Bearer for legacy JWT keys.
      ...(key.startsWith("sb_") ? {} : { Authorization: "Bearer " + key }),
      "Content-Type": type,
    },
    body: body && (Buffer.isBuffer(body) ? body : JSON.stringify(body)),
  });
  const raw = await r.text();
  if (!r.ok) {
    if (r.status === 409) throw 409;
    if (/Wall closed or full/i.test(raw)) throw 422;
    throw 502;
  }
  return raw ? JSON.parse(raw) : null;
}
function validBase64(src) {
  const comma = src.indexOf(",");
  if (comma < 0) return false;
  const payload = src.slice(comma + 1);
  return (
    payload.length > 0 &&
    payload.length % 4 === 0 &&
    !/[^A-Za-z0-9+/=]/.test(payload)
  );
}
function validate({ type, text, author, src, seconds, style }) {
  check(typeof text === "string" && text.split("\n").length <= 10);
  check(
    typeof author === "string" &&
      author.length <= 32 &&
      typeof text === "string" &&
      text.length <= 200,
  );
  check(["Note", "Photo", "Voice", "Doodle"].includes(type));
  if (type === "Note") check(text.trim() && !src);
  else {
    check(typeof src === "string" && src.length < 2000000);
    check(validBase64(src));
    if (type === "Voice")
      check(
        /^data:audio\/(webm|mp4|ogg|mpeg|wav|x-m4a|aac)(;codecs=[\w.-]+)?;base64,/.test(
          src,
        ) &&
          Number.isFinite(seconds) &&
          seconds > 0 &&
          seconds <= 12,
      );
    else check(/^data:image\/(jpeg;base64,\/9j\/|png;base64,iVBOR)/.test(src));
  }
  if (style) {
    check(
      ["Pixelify Sans", "Georgia", "monospace", "cursive"].includes(style.font),
    );
    for (const field of ["ink", "paper", "tape"])
      check(
        typeof style[field] === "string" && HEX_COLOR.test(style[field]),
      );
    const cleanStyle = {
      font: style.font,
      ink: style.ink,
      paper: style.paper,
      tape: style.tape,
    };
    if (style.sticker !== undefined && style.sticker !== null && style.sticker !== "") {
      check(typeof style.sticker === "string" && STICKER_SET.has(style.sticker));
      cleanStyle.sticker = style.sticker;
    }
    style = cleanStyle;
  }
  return {
    type,
    text,
    author,
    style,
    seconds: type === "Voice" ? seconds : null,
  };
}
export default async function handler(req, res) {
  res.setHeader("Cache-Control", "private, no-store");
  res.setHeader("Content-Type", "application/json");
  const send = (o) => res.end(JSON.stringify(o));
  try {
    const contentType = String(req.headers["content-type"] || "")
      .split(";")[0]
      .trim()
      .toLowerCase();
    check(req.method === "POST" && contentType === "application/json");
    const { handle, action, token, post, id, x, y } = req.body || {};
    check(
      typeof handle === "string" &&
        /^[a-z0-9_][a-z0-9_.]{0,29}$/.test(handle) &&
        !handle.endsWith(".") &&
        !handle.includes(".."),
    );
    check(typeof action === "string" && ACTIONS.has(action));
    check(JSON.stringify(req.body).length <= 2500000, 413);
    await throttle(req, action, handle, remote);
    const local = req.local,
      url = supabaseUrl(),
      walls = "/rest/v1/walls",
      posts = "/rest/v1/posts",
      filter = "?handle=eq." + handle,
      storage = "/storage/v1/object/",
      bucket = "memories/";
    // Frequent foreground checks only need access flags and post identities.
    // Leave media, layout and custom wallpaper out of this query.
    const probe = action === "read" && req.body.probe === true;
    const fields = probe ? "&select=digest,locked,visible,posts(id,published)" : "";
    const wall = local ? local.read(handle) : (await remote(walls + filter + fields))[0];

    if (action === "create") {
      check(!wall, 409);
      const secret = randomUUID(),
        row = { handle, digest: digest(secret), locked: false };
      if (local) local.write(handle, { ...row, posts: [] });
      else await remote(walls, "POST", row);
      return send({ token: secret });
    }
    if (action === "recover") {
      const code = req.body.code;
      check(
        wall?.backup &&
          typeof code === "string" &&
          safeEqualHex(digest(code.trim().toLowerCase()), wall.backup),
        403,
      );
      const secret = randomUUID(),
        patch = {
          digest: digest(secret),
          backup: null,
          proof: null,
          proof_until: null,
        };
      if (local) local.write(handle, { ...wall, ...patch });
      else {
        const rows = await remote(
          walls + filter + "&backup=eq." + wall.backup + "&select=handle",
          "PATCH",
          patch,
          "application/json",
          true,
        );
        check(rows?.length === 1, 403);
      }
      return send({ token: secret });
    }
    check(wall, 404);
    const mine = typeof token === "string" && safeEqualHex(digest(token), wall.digest);
    if (action === "post") {
      check(!wall.locked, 423);
      check(post && typeof post === "object");
      const data = validate(post),
        uid = randomUUID(),
        row = { id: uid, handle, data };
      if (Array.isArray(wall.theme?.types) && wall.theme.types.length)
        check(wall.theme.types.includes(data.type), 400);
      if (wall.theme?.requireName) check(data.author.trim().length > 0, 400);
      const count = local
        ? wall.posts.length
        : (await remote(posts + filter + "&select=id&limit=100")).length;
      check(count < 100, 422);
      if (local) {
        data.src = post.src;
        row.created = new Date().toISOString();
        wall.posts.push(row);
        local.write(handle, wall);
      } else {
        if (post.src)
          await remote(
            storage + bucket + uid,
            "POST",
            Buffer.from(post.src.split(",")[1], "base64"),
            post.src.slice(5).split(";")[0],
          );
        try {
          await remote(posts, "POST", row);
        } catch (e) {
          if (post.src) await remote(storage + bucket + uid, "DELETE");
          throw e;
        }
      }
      return send({ ok: true });
    }
    if (action === "read") {
      const result = { mine, locked: wall.locked };
      const viewing = !mine && wall.visible && req.body.view === true;
      if (probe) {
        if (mine) result.visible = !!wall.visible;
        if (mine || viewing)
          result.posts = wall.posts
            .filter((p) => mine || p.published)
            .map((p) => mine ? { id: p.id, published: !!p.published } : { id: p.id });
        return send(result);
      }
      if (wall.verified_at && wall.verified_at > Date.now() - 30 * 86400000)
        result.verified = true;
      if (mine)
        Object.assign(result, {
          hasRecovery: !!wall.backup,
          instagram: instagram(),
          layout: wall.layout || {},
          theme: wall.theme || {},
          visible: !!wall.visible,
        });
      else {
        const meta = {};
        if (wall.theme?.title) meta.title = wall.theme.title;
        if (wall.theme?.prompt) meta.prompt = wall.theme.prompt;
        if (wall.theme?.welcome) meta.welcome = wall.theme.welcome;
        if (wall.theme?.thanks) meta.thanks = wall.theme.thanks;
        if (wall.theme?.accent) meta.accent = wall.theme.accent;
        if (Array.isArray(wall.theme?.types) && wall.theme.types.length)
          meta.types = wall.theme.types;
        if (wall.theme?.requireName) meta.requireName = true;
        if (wall.theme?.guestBg) {
          meta.wallpaper = {
            name: wall.theme.name,
            dim: wall.theme.dim,
            ...(wall.theme.name === "Custom" && wall.theme.image
              ? { image: wall.theme.image }
              : {}),
          };
        }
        if (Object.keys(meta).length) result.meta = meta;
      }
      if (viewing && wall.theme && Object.keys(wall.theme).length)
        result.theme = wall.theme;
      if (mine || viewing) {
        const rows = local
          ? wall.posts.filter((r) => mine || r.published)
          : await remote(
              posts +
                filter +
                (mine ? "" : "&published=eq.true") +
                "&order=created.asc",
            );
        const signedMap = new Map();
        if (!local) {
          const mediaIds = rows
            .filter((r) => r.data.type !== "Note")
            .map((r) => r.id);
          if (mediaIds.length) {
            try {
              const batch = await remote(
                storage + "sign/" + bucket.slice(0, -1),
                "POST",
                { paths: mediaIds, expiresIn: 3600 },
              );
              if (Array.isArray(batch))
                for (const item of batch)
                  if (item?.path && item?.signedURL)
                    signedMap.set(
                      item.path,
                      url + "/storage/v1" + item.signedURL,
                    );
            } catch {}
          }
        }
        result.posts = [];
        for (let i = 0; i < rows.length; i += 8)
          result.posts.push(
            ...(await Promise.all(
              rows.slice(i, i + 8).map(async (r) => {
                const data = {
                  ...r.data,
                  id: r.id,
                  ...(r.created ? { created: r.created } : {}),
                  ...(mine ? { x: r.x, y: r.y, published: !!r.published } : {}),
                };
                if (!local && data.type !== "Note")
                  data.src =
                    signedMap.get(r.id) ||
                    url +
                      "/storage/v1" +
                      (
                        await remote(
                          storage + "sign/" + bucket + r.id,
                          "POST",
                          {
                            expiresIn: 3600,
                          },
                        )
                      ).signedURL;
                return data;
              }),
            )),
          );
      }
      return send(result);
    }
    check(mine, 403);
    if (action === "backup" || action === "challenge") {
      let patch, code;
      if (action === "backup") {
        code = backupCode();
        patch = { backup: digest(code) };
      } else {
        check(instagram(), 503);
        const result = challenge(handle);
        code = result.code;
        patch = { proof: result.proof, proof_until: result.proof_until };
      }
      if (local) local.write(handle, { ...wall, ...patch });
      else
        check(
          (
            await remote(
              walls + filter + "&digest=eq." + wall.digest + "&select=handle",
              "PATCH",
              patch,
              "application/json",
              true,
            )
          ).length === 1,
          403,
        );
      return send({ code });
    }
    if (["layout", "theme", "visibility", "rotate"].includes(action)) {
      const { layout, theme, visible } = req.body;
      let patch, secret;
      if (action === "layout") {
        check(
          layout &&
            !Array.isArray(layout) &&
            typeof layout === "object" &&
            JSON.stringify(layout).length < 600000,
        );
        for (const [name, max] of [
          ["stickers", 50],
          ["threads", 100],
          ["lines", 80],
          ["labels", 30],
        ])
          if (name in layout)
            check(
              Array.isArray(layout[name]) &&
                layout[name].length <= max &&
                layout[name].every((v) => v && typeof v === "object"),
            );
        if (layout.labels)
          check(
            layout.labels.every(
              (l) => typeof l.text === "string" && l.text.length <= 40,
            ),
          );
        if ("favorites" in layout)
          check(
            Array.isArray(layout.favorites) &&
              layout.favorites.length <= 100 &&
              layout.favorites.every(
                (v) => typeof v === "string" && /^[a-f0-9-]{36}$/.test(v),
              ),
          );
        if ("positions" in layout)
          check(
            layout.positions &&
              typeof layout.positions === "object" &&
              !Array.isArray(layout.positions),
          );
        if ("threads" in layout)
          check(
            layout.threads.every(
              (t) =>
                typeof t.a === "string" &&
                /^[a-f0-9-]{36}$/.test(t.a) &&
                typeof t.b === "string" &&
                /^[a-f0-9-]{36}$/.test(t.b),
            ),
          );
        if (layout.lines)
          check(
            layout.lines.every(
              (l) =>
                Array.isArray(l.points) &&
                l.points.length >= 1 &&
                l.points.length <= 300 &&
                l.points.every(
                  (p) =>
                    Array.isArray(p) &&
                    p.length === 2 &&
                    p.every(Number.isFinite),
                ),
            ),
          );
        patch = { layout };
      } else if (action === "theme") {
        check(
          theme &&
            [
              "Rooftops", "Garden", "Cafe", "Studio", "Arcade", "Frost",
              "Mesa", "Reef", "Orbit", "Coast", "Brick", "Custom",
            ].includes(theme.name) &&
            Number.isInteger(theme.dim) &&
            theme.dim >= 0 &&
            theme.dim <= 100,
        );
        if (theme.name === "Custom")
          check(
            typeof theme.image === "string" &&
              theme.image.length < 800000 &&
              theme.image.startsWith("data:image/jpeg;base64,/9j/") &&
              validBase64(theme.image),
          );
        const nextTheme = {
          name: theme.name,
          dim: theme.dim,
          image: theme.name === "Custom" ? theme.image : null,
        };
        if ("title" in theme && theme.title !== undefined) {
          check(typeof theme.title === "string" && theme.title.length <= 60);
          if (theme.title.trim()) nextTheme.title = theme.title.trim();
        }
        if ("prompt" in theme && theme.prompt !== undefined) {
          check(typeof theme.prompt === "string" && theme.prompt.length <= 140);
          if (theme.prompt.trim()) nextTheme.prompt = theme.prompt.trim();
        }
        if ("welcome" in theme && theme.welcome !== undefined) {
          check(typeof theme.welcome === "string" && theme.welcome.length <= 160);
          if (theme.welcome.trim()) nextTheme.welcome = theme.welcome.trim();
        }
        if ("thanks" in theme && theme.thanks !== undefined) {
          check(typeof theme.thanks === "string" && theme.thanks.length <= 160);
          if (theme.thanks.trim()) nextTheme.thanks = theme.thanks.trim();
        }
        if ("accent" in theme && theme.accent !== undefined && theme.accent !== "") {
          check(typeof theme.accent === "string" && HEX_COLOR.test(theme.accent));
          nextTheme.accent = theme.accent;
        }
        if ("types" in theme && theme.types !== undefined) {
          check(
            Array.isArray(theme.types) &&
              theme.types.length >= 1 &&
              theme.types.every((t) => MEMORY_TYPES.includes(t)),
          );
          const unique = MEMORY_TYPES.filter((t) => theme.types.includes(t));
          if (unique.length < MEMORY_TYPES.length) nextTheme.types = unique;
        }
        if ("guestBg" in theme && theme.guestBg !== undefined) {
          check(typeof theme.guestBg === "boolean");
          if (theme.guestBg) nextTheme.guestBg = true;
        }
        if ("requireName" in theme && theme.requireName !== undefined) {
          check(typeof theme.requireName === "boolean");
          if (theme.requireName) nextTheme.requireName = true;
        }
        patch = { theme: nextTheme };
      } else if (action === "visibility") {
        check(typeof visible === "boolean");
        patch = { visible };
      } else {
        secret = randomUUID();
        patch = { digest: digest(secret), proof: null, proof_until: null };
      }
      if (local) local.write(handle, { ...wall, ...patch });
      else await remote(walls + filter, "PATCH", patch);
      return send({ ok: true, token: secret });
    }
    if (action === "lock") {
      wall.locked = !wall.locked;
      if (!local)
        await remote(walls + filter, "PATCH", { locked: wall.locked });
    } else {
      check(typeof id === "string" && /^[a-f0-9-]{36}$/.test(id));
      const path = posts + filter + "&id=eq." + id;
      const row = local
        ? wall.posts.find((p) => p.id === id)
        : (await remote(path))[0];
      check(row, 404);
      if (action === "publish") {
        check(typeof req.body.published === "boolean");
        row.published = req.body.published;
        if (!local) await remote(path, "PATCH", { published: row.published });
      } else if (action === "move") {
        check(
          [x, y].every((v) => Number.isInteger(v) && Math.abs(v) <= 100000),
        );
        if (local) Object.assign(row, { x, y });
        else await remote(path, "PATCH", { x, y });
      } else {
        check(action === "delete");
        let nextLayout;
        if (wall.layout && typeof wall.layout === "object") {
          const l = { ...wall.layout };
          let changed = false;
          if (l.positions && id in l.positions) {
            l.positions = { ...l.positions };
            delete l.positions[id];
            changed = true;
          }
          if (Array.isArray(l.threads)) {
            const kept = l.threads.filter((t) => t.a !== id && t.b !== id);
            if (kept.length !== l.threads.length) {
              l.threads = kept;
              changed = true;
            }
          }
          if (Array.isArray(l.favorites) && l.favorites.includes(id)) {
            l.favorites = l.favorites.filter((fid) => fid !== id);
            changed = true;
          }
          if (changed) nextLayout = l;
        }
        if (local) {
          wall.posts.splice(wall.posts.indexOf(row), 1);
          if (nextLayout) wall.layout = nextLayout;
        } else {
          await remote(path, "DELETE");
          try {
            if (nextLayout)
              await remote(walls + filter, "PATCH", { layout: nextLayout });
          } finally {
            if (row.data.type !== "Note")
              await remote(storage + bucket + id, "DELETE").catch(() => {});
          }
        }
      }
    }
    if (local) local.write(handle, wall);
    send({ ok: true });
  } catch (e) {
    res.statusCode = typeof e === "number" ? e : 500;
    if (res.statusCode === 429)
      res.setHeader("Retry-After", actionRetry(req.body?.action));
    send({ error: true, code: res.statusCode });
  }
}

function actionRetry(action) {
  return String(
    { create: 3600, post: 600, recover: 900, challenge: 900 }[action] || 60,
  );
}
