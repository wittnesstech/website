#!/usr/bin/env node
/**
 * Inline the compiled Tailwind stylesheet into every public HTML page.
 *
 * The CSS file is small (~57 KB minified / ~10 KB compressed) and lives on the
 * same origin as the document, so the extra request sits directly on the
 * critical path. Inlining it removes that round-trip and the "render-blocking
 * requests" warning from Lighthouse. Run through tools/tailwind/build.sh after
 * every CSS change so the inline copy never goes stale.
 */
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const publicDir = join(dirname(fileURLToPath(import.meta.url)), "../../public");
const cssPath = join(publicDir, "css/tailwind.css");

const START = "<style data-tailwind>";
const END = "</style>";

let css = readFileSync(cssPath, "utf8").trim();

// The stylesheet normally lives in /css/, where `../fonts/` resolves to
// /fonts/. Inlined at the site root it has to be `./fonts/`.
css = css.replaceAll("url(../fonts/", "url(./fonts/");

const linkPattern = /[ \t]*<link[^>]*href="\.\/css\/tailwind\.css"[^>]*>\s*/;
const inlinePattern = /[ \t]*<style data-tailwind>[\s\S]*?<\/style>\s*/;

let updated = 0;
for (const file of readdirSync(publicDir)) {
  if (!file.endsWith(".html")) continue;

  const path = join(publicDir, file);
  const html = readFileSync(path, "utf8");
  // Keep the page's existing line endings so the generated block does not
  // introduce mixed EOL characters (index.html and periodic-table.html are CRLF).
  const nl = html.includes("\r\n") ? "\r\n" : "\n";
  const block = `${START}${nl}${css}${nl}${END}${nl}`;

  let next;
  if (inlinePattern.test(html)) next = html.replace(inlinePattern, block);
  else if (linkPattern.test(html)) next = html.replace(linkPattern, block);
  else continue;

  if (next !== html) {
    writeFileSync(path, next);
    updated += 1;
    console.log(`inlined tailwind.css -> public/${file}`);
  }
}

console.log(`done (${updated} page${updated === 1 ? "" : "s"} updated)`);
