import { dirname } from "node:path";
import { build } from "esbuild";
import { mkdirSync, writeFileSync } from "node:fs";
await build({
  entryPoints: ["src/lib/scoreWorker.js"],
  bundle: true,
  minify: true,
  outfile: "public/score-worker.js",
});
const result = await build({
  entryPoints: ["src/main.jsx"],
  bundle: true,
  minify: true,
  write: false,
  loader: { ".webp": "file", ".mp3": "dataurl" },
  publicPath: "/",
  outbase: "assets",
  // Scene URLs are stored in local drafts and must survive rebuilds.
  assetNames: "media/[dir]/[name]",
  outfile: "public/app.js",
});
for (const file of result.outputFiles) {
  if (!file.path.endsWith(".webp")) continue;
  mkdirSync(dirname(file.path), { recursive: true });
  writeFileSync(file.path, file.contents);
}
const css = result.outputFiles.find((f) => f.path.endsWith(".css"))?.text || "";
const js = result.outputFiles.find((f) => f.path.endsWith(".js")).text;
writeFileSync(
  "public/app.js",
  '{const s=document.createElement("style");s.textContent=' +
    JSON.stringify(css) +
    ";document.head.append(s)}\n" +
    js,
);
