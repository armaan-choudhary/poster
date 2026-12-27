import { build } from "esbuild";
import { writeFileSync } from "node:fs";
const result = await build({
  entryPoints: ["src/main.jsx"],
  bundle: true,
  minify: true,
  write: false,
  loader: { ".webp": "dataurl", ".mp3": "dataurl" },
  outfile: "public/app.js",
});
const css = result.outputFiles.find((f) => f.path.endsWith(".css"))?.text || "";
const js = result.outputFiles.find((f) => f.path.endsWith(".js")).text;
writeFileSync(
  "public/app.js",
  '{const s=document.createElement("style");s.textContent=' +
    JSON.stringify(css) +
    ";document.head.append(s)}\n" +
    js,
);
