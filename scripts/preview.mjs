import { build } from "esbuild";
import { readFileSync, writeFileSync } from "node:fs";
const read = (p) => readFileSync(p, "utf8");
const handler = read("api/wall.mjs")
  .slice(read("api/wall.mjs").indexOf("function check("))
  .replace("export async function remote", "async function remote")
  .replace("export default async function handler", "async function handler");
const source = read("src/main.jsx")
  .replace(
    'location.pathname.split("/")[2]',
    'new URLSearchParams(location.search).get("wall")',
  )
  .replace(
    'location.origin + "/w/" + handle',
    'location.href.split("?")[0]+"?wall="+handle',
  )
  .replace('null, "", location.pathname', 'null, "", publicLink')
  .replace('location.assign("/w/"', 'location.assign("?wall="')
  .replaceAll('href="/"', 'href={location.href.split("?")[0]}')
  .replace("await fetch(", "await previewRequest(");
const js = await build({
  stdin: {
    contents:
      source +
      "\n" +
      handler +
      `
function randomUUID(){return crypto.randomUUID()}
const digest=value=>value,instagram=()=>null,backupCode=randomUUID,throttle=async()=>{};
async function previewRequest(_,req){
 const local={read:k=>JSON.parse(localStorage.getItem('preview:'+k)||'null'),write:(k,v)=>localStorage.setItem('preview:'+k,JSON.stringify(v))}
 const res={statusCode:200,setHeader(){},end(s){this.json=()=>JSON.parse(s)}}
 await handler({...req,body:JSON.parse(req.body),local},res)
 return {...res,status:res.statusCode,ok:res.statusCode===200}
}`,
    loader: "jsx",
    resolveDir: process.cwd() + "/src",
  },
  outfile: "public/app.js",
  loader: { ".webp": "dataurl" },
  write: false,
  bundle: true,
  minify: true,
});
writeFileSync(
  "Poster-preview.html",
  read("public/index.html")
    .replace(
      /<link[^>]+>/,
      "<style>" +
        read("public/style.css") +
        js.outputFiles.find((f) => f.path.endsWith(".css")).text +
        "</style>",
    )
    .replace(
      /<script.*<\/script>/,
      () =>
        "<script>" +
        js.outputFiles
          .find((f) => f.path.endsWith(".js"))
          .text.replace(/<\/script/gi, "<\\/script") +
        "</script>",
    ),
);
const seed = `<script>
if(!location.search && !sessionStorage.getItem("guest-demo-opened")){
 sessionStorage.setItem("guest-demo-opened","1");
 location.replace("?wall=poster_guest_demo")
}
if(location.search==="?wall=poster_guest_demo" && !localStorage.getItem("preview:poster_guest_demo")){
 localStorage.setItem("preview:poster_guest_demo",JSON.stringify({handle:"poster_guest_demo",digest:crypto.randomUUID(),locked:false,posts:[]}))
}
</script>`;
writeFileSync(
  "Guest-preview.html",
  read("Poster-preview.html").replace("<script>", () => seed + "<script>"),
);
