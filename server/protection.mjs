import {
  createHash,
  createHmac,
  randomBytes,
  timingSafeEqual,
} from "node:crypto";

export const digest = (value) =>
  createHash("sha256").update(value).digest("hex");
export const backupCode = () =>
  randomBytes(16).toString("hex").match(/.{4}/g).join("-");
export const instagram = () => {
  const env = process.env;
  if (
    ![
      "IG_ACCOUNT_ID",
      "IG_USERNAME",
      "IG_ACCESS_TOKEN",
      "IG_APP_SECRET",
      "IG_WEBHOOK_TOKEN",
      "IG_GRAPH_VERSION",
    ].every((k) => env[k])
  )
    return null;
  return env.IG_USERNAME;
};
export function challenge(handle) {
  const code = "Poster " + handle + " " + randomBytes(12).toString("hex");
  return { code, proof: digest(code), proof_until: Date.now() + 600000 };
}

// Limit writes before fetching large media or touching storage.
export async function throttle(req, action, handle, remote) {
  const forwarded = String(req.headers?.["x-forwarded-for"] || "")
    .split(",")[0]
    .trim();
  const ip = req.local
    ? req.socket?.remoteAddress
    : req.headers?.["x-real-ip"] || forwarded || req.socket?.remoteAddress;
  if (!ip) return;
  const rule = {
    create: [6, 3600],
    post: [12, 600],
    recover: [6, 900],
    challenge: [6, 900],
    read: [120, 60],
  }[action];
  if (!Array.isArray(rule)) return;
  const [limit, seconds] = rule;
  const subject = digest(
    [action, ip, action === "post" ? handle : ""].join("/"),
  );
  let count;
  if (req.local) {
    const key = "rate:" + subject;
    const previous = req.local.read(key);
    const now = Date.now();
    const entry =
      previous?.until > now
        ? previous
        : { count: 0, until: now + seconds * 1000 };
    count = ++entry.count;
    req.local.write(key, entry);
  } else
    count = await remote("/rest/v1/rpc/poster_count", "POST", {
      subject,
      seconds,
    });
  if (count > limit) throw 429;
}

export async function acceptInstagram(req, res, remote) {
  const env = process.env;
  const finish = (code, body = "") => {
    res.statusCode = code;
    res.end(body);
  };
  if (!instagram()) return finish(404);
  const params = new URL(req.url, "https://localhost").searchParams;
  if (req.method === "GET") {
    if (
      params.get("hub.mode") !== "subscribe" ||
      params.get("hub.verify_token") !== env.IG_WEBHOOK_TOKEN
    )
      return finish(403);
    return finish(200, params.get("hub.challenge"));
  }
  if (req.method !== "POST") return finish(405);
  try {
    const chunks = [];
    let size = 0;
    for await (const chunk of req) {
      size += chunk.length;
      if (size > 1000000) return finish(413);
      chunks.push(Buffer.from(chunk));
    }
    const raw = Buffer.concat(chunks);
    const signature = req.headers["x-hub-signature-256"] || "";
    if (
      !/^sha256=[a-f0-9]{64}$/.test(signature) ||
      !timingSafeEqual(
        Buffer.from(signature.slice(7), "hex"),
        createHmac("sha256", env.IG_APP_SECRET).update(raw).digest(),
      )
    )
      return finish(403);
    const payload = JSON.parse(raw);
    if (payload.object !== "instagram") return finish(400);
    for (const entry of payload.entry || [])
      for (const event of entry.messaging || []) {
        const sender = event.sender?.id;
        if (
          event.recipient?.id !== env.IG_ACCOUNT_ID ||
          event.message?.is_echo ||
          !/^\d+$/.test(sender)
        )
          continue;
        const message = event.message?.text?.trim();
        const match = /^Poster ([a-z0-9_.]{1,30}) [a-f0-9]{24}$/.exec(message);
        if (!match) continue;
        const handle = match[1],
          proof = digest(message),
          path = "/rest/v1/walls?handle=eq." + handle + "&proof=eq." + proof;
        const fetchWall = async () =>
          req.local
            ? req.local.read(handle)
            : (await remote(path + "&select=proof,proof_until"))[0];
        let wall = await fetchWall();
        if (wall?.proof !== proof || wall.proof_until <= Date.now()) continue;
        const response = await fetch(
          "https://graph.instagram.com/" +
            env.IG_GRAPH_VERSION +
            "/" +
            sender +
            "?fields=username",
          { headers: { Authorization: "Bearer " + env.IG_ACCESS_TOKEN } },
        );
        if (!response.ok) return finish(502);
        const profile = await response.json();
        if (profile.username?.toLowerCase() !== handle) continue;
        const patch = {
          verified_at: Date.now(),
          proof: null,
          proof_until: null,
        };
        if (req.local) {
          wall = req.local.read(handle);
          if (wall?.proof === proof && wall.proof_until > Date.now())
            req.local.write(handle, { ...wall, ...patch });
        } else
          await remote(path + "&proof_until=gt." + Date.now(), "PATCH", patch);
      }
    return finish(200, "OK");
  } catch {
    return finish(500);
  }
}
