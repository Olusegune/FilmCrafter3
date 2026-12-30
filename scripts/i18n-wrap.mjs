// Wraps the screens' English text in t()/tr() (src/i18n.ts). `node scripts/i18n-wrap.mjs` lists what it would wrap; `--write` rewrites the files. Safe to run again: wrapped text is skipped.
import ts from "typescript";
import { readFileSync, writeFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

const write = process.argv.includes("--write");
const SKIP = /(^|\/)(__tests__|docshots|devmock|locales|i18n\.ts)/;
const ATTRS = new Set(["title", "placeholder", "aria-label", "alt", "label", "ok", "cancel", "hint", "text", "sub", "heading", "name-label", "empty", "why", "note"]);
const PROPS = new Set(["label", "title", "blurb", "hint", "text", "tip", "help", "why", "plain", "detail", "sub", "heading", "ok", "cancel", "empty", "note", "say"]);
const CALLS = new Set(["setErr", "setError", "setBusy", "setMsg", "setSaid", "setToast", "setHint", "say", "ask", "notify", "setNote", "setDone", "setStatus"]);
const files = (d) => readdirSync(d).flatMap((f) => { const p = join(d, f).replaceAll("\\", "/"); return statSync(p).isDirectory() ? files(p) : /\.tsx?$/.test(f) ? [p] : []; });
const words = (s) => /[A-Za-z]{2,}/.test(s);
const sentence = (s) => words(s) && (/^[A-Z“"(]/.test(s) || /\s/.test(s.trim())) && !/^[\w./:-]+$/.test(s.replace(/^[A-Z][a-z]+$/, "")) ;
const found = new Set(); let changed = 0;
const decode = (s) => s.replace(/&apos;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&nbsp;/g, "\u00a0");

for (const f of files("src")) {
  if (SKIP.test(f)) continue;
  const src = readFileSync(f, "utf8");
  const sf = ts.createSourceFile(f, src, ts.ScriptTarget.Latest, true, f.endsWith("x") ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
  const taken = new Set();
  const look = (n) => { if ((ts.isParameter(n) || ts.isVariableDeclaration(n) || ts.isBindingElement(n)) && ts.isIdentifier(n.name) && /^(t|tr)$/.test(n.name.text)) taken.add(n.name.text); ts.forEachChild(n, look); };
  look(sf);
  const had = /import \{[^}]*\bt(?: as (tr|tx))?\b[^}]*\} from "(?:\.\/|\.\.\/)+i18n"/.exec(src);
  const fn = had && !taken.has(had[1] ?? "t") ? had[1] ?? "t" : ["t", "tr", "tx"].find((n) => !taken.has(n));
  const edits = [];
  const key = (s) => { found.add(s); return JSON.stringify(s); };
  const call = (s, vars) => `${fn}(${key(s)}${vars?.length ? `, { ${vars.join(", ")} }` : ""})`;
  const wrapped = (n) => ts.isCallExpression(n.parent) && ts.isIdentifier(n.parent.expression) && /^(t|tr|tx)$/.test(n.parent.expression.text);
  const named = (e, used) => {
    let base = ts.isIdentifier(e) ? e.text : ts.isPropertyAccessExpression(e) ? e.name.text : "n";
    if (base === "length") base = "n";
    let k = base, i = 2; while (used.has(k)) k = base + i++; used.add(k); return k;
  };
  const template = (node) => {                                  // `Saved ${n} files` -> t("Saved {n} files", { n })
    const used = new Set(), vars = []; let s = node.head.text;
    for (const sp of node.templateSpans) { const k = named(sp.expression, used); vars.push(`${k}: ${sp.expression.getText(sf)}`); s += `{${k}}` + sp.literal.text; }
    return { s, vars, nested: node.templateSpans.some((sp) => /[`"][^`"]*[A-Za-z]{3,} /.test(sp.expression.getText(sf))) };
  };
  // a value shown to the person: a literal, a template, or either side of ?: && || ??
  const value = (e, loose) => {
    if (!e) return;
    if ((ts.isStringLiteral(e) || ts.isNoSubstitutionTemplateLiteral(e))) { if (loose ? words(e.text) : sentence(e.text)) edits.push([e.getStart(sf), e.end, call(e.text)]); return; }
    if (ts.isTemplateExpression(e)) { const { s, vars, nested } = template(e); if (!nested && words(s.replace(/\{\w+\}/g, "")) && /[A-Za-z]{2,} |^[A-Z]|\} [a-z]{2,}/.test(s)) edits.push([e.getStart(sf), e.end, call(s, vars)]); return; }
    if (ts.isConditionalExpression(e)) { value(e.whenTrue, loose); value(e.whenFalse, loose); return; }
    if (ts.isParenthesizedExpression(e)) return value(e.expression, loose);
    if (ts.isBinaryExpression(e) && ["&&", "||", "??"].includes(e.operatorToken.getText(sf))) { value(e.right, loose); if (e.operatorToken.getText(sf) !== "&&") value(e.left, loose); }
  };
  const simple = (e) => ts.isIdentifier(e) || (ts.isPropertyAccessExpression(e) && simple(e.expression)) || (ts.isCallExpression(e) && /toFixed|toLocaleString|Math\.round/.test(e.expression.getText(sf)));
  const children = (el) => {
    const kids = [...el.children];
    // text and simple values only: one sentence with places, so other languages can order it their way
    const joinable = kids.length > 1 && kids.some((k) => ts.isJsxText(k) && words(k.text)) && kids.every((k) => ts.isJsxText(k) || (ts.isJsxExpression(k) && k.expression && (simple(k.expression) || (ts.isStringLiteral(k.expression) && k.expression.text === " "))));
    if (joinable) {
      const used = new Set(), vars = []; let s = "";
      for (const k of kids) {
        if (ts.isJsxText(k)) s += decode(k.getFullText(sf)).replace(/\s*\n\s*/g, "\u0001");
        else if (ts.isStringLiteral(k.expression)) s += " ";
        else { const n = named(k.expression, used); vars.push(`${n}: ${k.expression.getText(sf)}`); s += `{${n}}`; }
      }
      s = s.replace(/^\u0001+|\u0001+$/g, "").replace(/\u0001+/g, " ");
      edits.push([kids[0].pos, kids[kids.length - 1].end, `{${call(s, vars)}}`]);
      return true;
    }
    return false;
  };
  const visit = (n) => {
    if ((ts.isJsxElement(n) || ts.isJsxFragment(n))) {
      const tag = ts.isJsxElement(n) ? n.openingElement.tagName.getText(sf) : "";
      if (!/^(style|code|pre|kbd)$/.test(tag)) {
        if (!children(n)) for (const k of n.children) {
          if (ts.isJsxText(k)) {
            const raw = k.getFullText(sf);
            const core = raw.replace(/^\s+|\s+$/g, "");
            if (!words(core)) continue;
            const lead = raw.slice(0, raw.indexOf(core)), tail = raw.slice(raw.indexOf(core) + core.length);
            const s = decode(core).replace(/\s*\n\s*/g, " ");
            if (tag === "option" && !n.openingElement.attributes.properties.some((a) => a.name?.getText(sf) === "value")) edits.push([n.openingElement.end - 1, n.openingElement.end - 1, ` value=${JSON.stringify(s)}`]);
            const space = (w) => (!w ? "" : w.includes("\n") ? w : `{" "}`);
            edits.push([k.pos, k.end, `${space(lead)}{${call(s)}}${space(tail)}`]);
          } else if (ts.isJsxExpression(k) && k.expression) value(k.expression, true);
        }
      }
    }
    if (ts.isJsxAttribute(n) && ATTRS.has(n.name.getText(sf)) && n.initializer) {
      const init = n.initializer;
      if (ts.isStringLiteral(init)) { const s = decode(init.text); if (words(s) && !/^[a-z0-9_-]+$/.test(s)) edits.push([init.getStart(sf), init.end, `{${call(s)}}`]); }
      else if (ts.isJsxExpression(init)) value(init.expression, false);
    }
    if (ts.isPropertyAssignment(n) && PROPS.has(n.name.getText(sf)) && (ts.isStringLiteral(n.initializer) || ts.isTemplateExpression(n.initializer) || ts.isConditionalExpression(n.initializer))) value(n.initializer, false);
    if (ts.isCallExpression(n) && ts.isIdentifier(n.expression) && CALLS.has(n.expression.text) && n.arguments[0]) value(n.arguments[0], false);
    ts.forEachChild(n, visit);
  };
  visit(sf);
  // a shown value that is also compared with (busy === "Testing…") must be wrapped on both sides
  const shown = new Set(edits.map((e) => /^\{?(?:t|tr|tx)\(("(?:[^"\\]|\\.)*")/.exec(e[2])?.[1]).filter(Boolean));
  const same = (n) => { if (ts.isStringLiteral(n) && ts.isBinaryExpression(n.parent) && /^[!=]==?$/.test(n.parent.operatorToken.getText(sf)) && shown.has(JSON.stringify(n.text)) && !wrapped(n)) edits.push([n.getStart(sf), n.end, call(n.text)]); ts.forEachChild(n, same); };
  same(sf);
  // inner edits of a replaced range are dropped
  edits.sort((a, b) => a[0] - b[0] || b[1] - a[1]);
  const keep = []; let end = -1;
  for (const e of edits) if (e[0] >= end) { keep.push(e); end = e[1]; }
  if (!keep.length) continue;
  changed++;
  if (!write) continue;
  let out = src;
  for (const [a, b, s] of keep.reverse()) out = out.slice(0, a) + s + out.slice(b);
  const imp = fn === "t" ? "t" : `t as ${fn}`;
  if (!new RegExp(`import \\{[^}]*\\b${imp}\\b[^}]*\\} from "(\\./|\\.\\./)+i18n"`).test(out)) {
    const rel = "../".repeat(f.split("/").length - 2) || "./";
    const nl = out.includes("\r\n") ? "\r\n" : "\n";
    const first = out.search(/^import /m);
    out = first < 0 ? `import { ${imp} } from "${rel}i18n";${nl}${out}` : out.slice(0, first) + `import { ${imp} } from "${rel}i18n";${nl}` + out.slice(first);
  }
  writeFileSync(f, out);
}
const known = readFileSync("src/locales/ko.ts", "utf8");
const todo = [...found].filter((s) => !known.includes(`  ${JSON.stringify(s)}: `));
writeFileSync(process.env.TEMP + "/i18n-todo.json", JSON.stringify(todo));
console.log(`${changed} files, ${found.size} pieces of text, ${todo.length} without a translation, ${todo.join("").length} characters`);
