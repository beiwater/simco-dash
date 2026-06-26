import { mkdir, readFile, writeFile } from "node:fs/promises";
import { build } from "esbuild";

const outfile = "dist/simcompanies-restaurant-tool.user.js";
const banner = `// ==UserScript==
// @name         SimCompanies Restaurant Tool
// @namespace    https://www.simcompanies.com/
// @version      2.0.0-alpha
// @description  Preview and download current SimCompanies restaurant API data.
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
  legalComments: "none",
});

const code = await readFile(outfile, "utf8");
await writeFile(outfile, `${banner}\n${code}`);
