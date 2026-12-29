// npm run single  →  single/planner.html, one file that opens in any browser
import { readFileSync, writeFileSync } from "node:fs";
import * as esbuild from "esbuild";
import postcss from "postcss";
import tailwind from "@tailwindcss/postcss";

const css = readFileSync("src/app/globals.css", "utf8") + readFileSync("src/app/planner.css", "utf8");
const out = await postcss([tailwind()]).process(css, { from: "src/app/globals.css" });
const font = (family, file, style = "normal", weight = "400") =>
  `@font-face{font-family:"${family}";font-style:${style};font-weight:${weight};font-display:swap;src:url(data:font/woff2;base64,${readFileSync("node_modules/" + file).toString("base64")}) format("woff2")}`;
const fonts =
  font("Geist", "@fontsource-variable/geist/files/geist-latin-wght-normal.woff2", "normal", "100 900") +
  font("Instrument Serif", "@fontsource/instrument-serif/files/instrument-serif-latin-400-normal.woff2") +
  font("Instrument Serif", "@fontsource/instrument-serif/files/instrument-serif-latin-400-italic.woff2", "italic") +
  `.dl{--font-dl:"Geist";--font-dl-display:"Instrument Serif"}`;
const js = (await esbuild.build({ entryPoints: ["single/entry.tsx"], bundle: true, minify: true, write: false, jsx: "automatic", define: { "process.env.NODE_ENV": '"production"' } })).outputFiles[0].text;

writeFileSync("single/planner.html", `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>My Day Planner</title>
<meta name="claude:search" content="A personal day planner with a Today timeline, a calendar and a goals page. Add tasks, press Plan my day, and each task gets a free time slot. Light and dark.">
<meta name="viewport" content="width=device-width,initial-scale=1">
<style>html,body{height:100%;margin:0}#root{height:100%}${fonts}${out.css}</style></head>
<body class="dl"><div id="root"></div><script>${js.replaceAll("</script", "<\\/script")}</script></body></html>`);
