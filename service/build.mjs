import { build } from "esbuild";
import { cpSync, readFileSync, readdirSync, mkdirSync } from "node:fs";
const assets = {};
function add(name, path) {
  const type = {
    js: "text/javascript",
    css: "text/css",
    html: "text/html; charset=utf-8",
    woff2: "font/woff2",
    webp: "image/webp",
    svg: "image/svg+xml",
    jpg: "image/jpeg",
    png: "image/png",
  }[name.split(".").pop()];
  assets["/" + name] = [type, readFileSync(path).toString("base64")];
}
mkdirSync(".local", { recursive: true });
await build({
  entryPoints: ["src/app.tsx"],
  outfile: ".local/app.js",
  bundle: true,
  minify: true,
  jsx: "automatic",
  target: "es2022",
});
add("app.js", ".local/app.js");
add("app.css", "src/style.css");
for (const f of readdirSync("public")) add(f, "public/" + f);
add(
  "serif.woff2",
  "node_modules/@fontsource-variable/source-serif-4/files/source-serif-4-latin-standard-normal.woff2",
);
add(
  "sans.woff2",
  "node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2",
);
add(
  "arabic.woff2",
  "node_modules/@fontsource/amiri/files/amiri-arabic-400-normal.woff2",
);
await build({
  entryPoints: ["server/worker.mjs"],
  bundle: true,
  format: "esm",
  outfile: "dist/server/index.js",
  target: "es2022",
  plugins: [
    {
      name: "files",
      setup(b) {
        b.onResolve({ filter: /^inline-assets$/ }, () => ({
          path: "assets",
          namespace: "inline",
        }));
        b.onLoad({ filter: /.*/, namespace: "inline" }, () => ({
          contents: JSON.stringify(assets),
          loader: "json",
        }));
      },
    },
  ],
});
cpSync(".openai", "dist/.openai", { recursive: true });
cpSync("drizzle", "dist/drizzle", { recursive: true });
