#!/usr/bin/env node
/* a11y-button-scan (v40): find JSX <button> elements with no
 * accessible name in apps/web (app/ + components/).
 *
 * A button counts as NAMED when any of these hold:
 *   - aria-label / aria-labelledby attribute (string or {expression})
 *   - title attribute (accname fallback)
 *   - visible child text containing a letter/digit (emoji-only or
 *     symbol-only children do NOT count — screen readers may read
 *     them inconsistently or not at all)
 *   - a string literal with letters inside a child {expression}
 *     (e.g. {busy ? "Working…" : "Save"})
 *   - an <img alt="…"> / svg <title> child with letters
 *
 * ALLOWLIST (reported separately, not violations — false positives
 * a static scan cannot resolve):
 *   - children are only dynamic expression(s) with no string literal
 *     (e.g. <button>{label}</button>, <button>{item.name}</button>):
 *     the name comes from data at runtime.
 *   - spread props on the button ({...props}) may carry aria-label.
 *   - aria-label={expression} counts as named above, even if the
 *     expression could be empty at runtime (reviewed by eye).
 *
 * Usage: node scripts/a11y-button-scan.mjs [--json]
 * Exit code 1 when violations are found, 0 when clean.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const scanDirs = [join(root, "apps/web/app"), join(root, "apps/web/components")];

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p, out);
    else if (/\.tsx$/.test(name)) out.push(p);
  }
  return out;
}

/* Find the end of an opening tag starting at src[start] === "<",
 * respecting quotes and {…} nesting (JSX attrs contain ">" inside
 * arrow functions / comparisons). Returns index just past ">". */
function openingTagEnd(src, start) {
  let i = start, depth = 0, quote = null;
  while (i < src.length) {
    const c = src[i];
    if (quote) {
      if (c === "\\") i++;
      else if (c === quote) quote = null;
    } else if (c === '"' || c === "'" || c === "`") quote = c;
    else if (c === "{") depth++;
    else if (c === "}") depth = Math.max(0, depth - 1);
    else if (c === ">" && depth === 0) return i + 1;
    i++;
  }
  return src.length;
}

const hasLetters = (s) => /[\p{L}\p{N}]/u.test(s ?? "");

/* Analyse button children JSX: returns { named, dynamicOnly }. */
function analyseChildren(children) {
  // img alt / svg title
  for (const m of children.matchAll(/alt\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) {
    if (hasLetters(m[1] ?? m[2])) return { named: true };
  }
  for (const m of children.matchAll(/<title[^>]*>([^<]*)<\/title>/g)) {
    if (hasLetters(m[1])) return { named: true };
  }
  // String literals inside {expressions} (ternaries, template text).
  let sawExpression = false;
  let sawStringLiteral = false;
  let renderedDynamic = false;
  let rest = "";
  let i = 0;
  while (i < children.length) {
    if (children[i] === "{") {
      sawExpression = true;
      let depth = 0, quote = null, expr = "";
      while (i < children.length) {
        const c = children[i];
        expr += c;
        if (quote) {
          if (c === "\\") { expr += children[++i] ?? ""; }
          else if (c === quote) quote = null;
        } else if (c === '"' || c === "'" || c === "`") quote = c;
        else if (c === "{") depth++;
        else if (c === "}") { depth--; if (depth === 0) { i++; break; } }
        i++;
      }
      // A pure rendered value ({item.title}, {label}, {name.split(..)[0]})
      // means the accessible name comes from data. Count/icon members
      // ({p.likes_count}, {q.icon}) do not name the action by themselves.
      const pure = expr.match(/^\{\s*([\w$]+(?:\.[\w$]+|\[[^\]]*\]|\([^)]*\))*)(?:\s*\?\?[^}]*)?\s*\}$/);
      if (pure && !/(count|icon|emoji|likes|comments)$/i.test(pure[1])) {
        renderedDynamic = true;
      }
      for (const m of expr.matchAll(/"([^"\n]*)"|'([^'\n]*)'|`([^`\n]*)`/g)) {
        sawStringLiteral = true;
        const lit = (m[1] ?? m[2] ?? m[3] ?? "").replace(/\$\{[^}]*\}/g, " ");
        if (hasLetters(lit)) return { named: true };
      }
      rest += " ";
    } else {
      rest += children[i++];
    }
  }
  // Visible text outside expressions and nested tags.
  const text = rest.replace(/<[^>]*>/g, " ");
  if (hasLetters(text)) return { named: true };
  // Emoji/symbol string literals ({"⭐"}) are a known unnamed label,
  // not dynamic data — only literal-free expressions are allowlisted.
  return { named: false,
           dynamicOnly: renderedDynamic ||
             (sawExpression && !sawStringLiteral) };
}

const violations = [];
const allowlisted = [];
let total = 0;

for (const file of scanDirs.flatMap((d) => walk(d))) {
  const src = readFileSync(file, "utf8");
  const rel = relative(root, file);
  let idx = 0;
  while (true) {
    const start = src.indexOf("<button", idx);
    if (start === -1) break;
    const after = src[start + 7];
    if (!/[\s>/]/.test(after ?? "")) { idx = start + 7; continue; }
    const tagEnd = openingTagEnd(src, start);
    const openTag = src.slice(start, tagEnd);
    const selfClosing = /\/\s*>$/.test(openTag);
    let children = "";
    let end = tagEnd;
    if (!selfClosing) {
      const close = src.indexOf("</button>", tagEnd);
      if (close === -1) { idx = tagEnd; continue; }
      children = src.slice(tagEnd, close);
      end = close + "</button>".length;
    }
    idx = end;
    total++;
    const line = src.slice(0, start).split("\n").length;
    const snippet = (openTag + children + "</button>")
      .replace(/\s+/g, " ").slice(0, 140);
    const entry = { file: rel, line, snippet };

    if (/\baria-label\s*=/.test(openTag) ||
        /\baria-labelledby\s*=/.test(openTag) ||
        /\btitle\s*=/.test(openTag)) continue;
    if (/(?:^|\s)\{\s*\.\.\.[\w$.]+\s*\}/.test(openTag)) {
      allowlisted.push({ ...entry, reason: "spread props may carry aria-label" });
      continue;
    }
    const { named, dynamicOnly } = analyseChildren(children);
    if (named) continue;
    if (dynamicOnly) {
      allowlisted.push({ ...entry, reason: "dynamic-only children (name from data)" });
    } else {
      violations.push(entry);
    }
  }
}

if (process.argv.includes("--json")) {
  console.log(JSON.stringify({ total, violations, allowlisted }, null, 2));
} else {
  console.log(`a11y-button-scan: ${total} <button> elements scanned in apps/web/{app,components}`);
  console.log(`  violations (no accessible name): ${violations.length}`);
  for (const v of violations) console.log(`  ✗ ${v.file}:${v.line}  ${v.snippet}`);
  console.log(`  allowlisted false positives: ${allowlisted.length}`);
  for (const a of allowlisted) {
    console.log(`  ~ ${a.file}:${a.line}  [${a.reason}]  ${a.snippet}`);
  }
}
process.exit(violations.length ? 1 : 0);
