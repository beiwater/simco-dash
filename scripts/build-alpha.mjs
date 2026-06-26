import { mkdir, readFile, writeFile } from "node:fs/promises";
import { build } from "esbuild";

const outfile = "dist/simcompanies-restaurant-tool-alpha.user.js";
const banner = `// ==UserScript==
// @name         SimCompanies Restaurant Tool Alpha
// @namespace    https://www.simcompanies.com/
// @version      2.0.0-alpha
// @description  SimCompanies 餐厅工具 Alpha 版。分析菜单、评分、历史记录。内嵌游戏数据快照。
// @match        https://www.simcompanies.com/*
// @run-at       document-start
// @grant        none
// ==/UserScript==
`;

await mkdir("dist", { recursive: true });
await build({
  entryPoints: ["src/main.js"],
  outfile,
  bundle: true,
  format: "iife",
  target: "es2017",
  minify: true,
  legalComments: "none",
});

const code = await readFile(outfile, "utf8");
// strip newlines from JS body (keep banner multi-line for userscript manager)
const oneline = code.replace(/[\r\n]+/g, "");
await writeFile(outfile, `${banner}\n${oneline}`);
