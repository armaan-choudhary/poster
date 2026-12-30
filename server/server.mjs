import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import instagram from "../api/instagram.mjs";
import handler from "../api/wall.mjs";
import { storage } from "./local-store.mjs";
const local = storage("local.db");
createServer(async (req, res) => {
  const url = new URL(req.url, "http://localhost");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  if (url.pathname === "/api/instagram") {
    req.local = local;
    return instagram(req, res);
  }
  if (url.pathname === "/api/wall") {
    let s = "";
    req.setEncoding("utf8");
    for await (const chunk of req) {
      s += chunk;
      if (s.length > 2500000) return res.writeHead(413).end();
    }
    try {
      req.body = JSON.parse(s);
    } catch {}
    req.local = local;
    return handler(req, res);
  }
  const file = url.pathname.slice(1);
  const type = /^media\/(?:[\w-]+\/)*[\w-]+\.webp$/.test(file) ? "image/webp" : {
    "score-worker.js": "text/javascript",
    "app.js": "text/javascript",
    "post-textures.webp": "image/webp",
    "style.css": "text/css",
    "icon.svg": "image/svg+xml",
    "favicon-32.png": "image/png",
    "apple-touch-icon.png": "image/png",
    "icon-192.png": "image/png",
    "icon-512.png": "image/png",
    "mark.png": "image/png",
    "manifest.webmanifest": "application/manifest+json",
  }[file];
  res.setHeader(
    "Content-Type",
    (typeof type === "string" ? type : "text/html") +
      (type?.startsWith("image/") ? "" : "; charset=utf-8"),
  );
  res.setHeader("Cache-Control", "no-store");
  res.end(
    readFileSync("public/" + (typeof type === "string" ? file : "index.html")),
  );
}).listen(3000, "127.0.0.1");
