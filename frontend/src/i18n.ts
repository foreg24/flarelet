// Interface language. The UI is written in English; other languages are applied to the rendered page
// (text, placeholders, labels and tooltips) from a dictionary, so every screen is covered without
// threading a translate call through each component. User data (place names, codes, numbers) has no
// dictionary entry and is left as is.
import type { Lang } from "./state";

type Dict = { exact: Record<string, string>; patterns: [RegExp, string | ((...m: string[]) => string)][] };

export const LANGS: { id: Lang; label: string }[] = [
  { id: "en", label: "English" },
  { id: "es", label: "Español" },
];

export const LANG_EVENT = "flarelet:lang";
const ATTRS = ["placeholder", "aria-label", "title"] as const;
const original = new WeakMap<Node, string>();          // text node -> English source
const originalAttr = new WeakMap<Element, Record<string, string>>();
let dict: Dict | null = null;
let observer: MutationObserver | null = null;
let lang: Lang = "en";

function translate(src: string): string | null {
  if (!dict) return null;
  const key = src.replace(/\s+/g, " ").trim();
  if (!key) return null;
  const hit = dict.exact[key];
  if (hit !== undefined) return src.replace(key, hit);
  for (const [re, to] of dict.patterns) {
    const m = key.match(re);
    if (m) return src.replace(key, typeof to === "string" ? key.replace(re, to) : to(...m));
  }
  return null;
}

const skip = (el: Element | null) => !!el?.closest("[translate='no'], .notranslate, script, style, code, textarea, .maplibregl-canvas-container");

function doText(n: Text) {
  if (skip(n.parentElement)) return;
  const shown = n.data;
  let src = original.get(n);
  // React (or the page) wrote new text: that becomes the new source.
  if (src === undefined || (shown !== src && shown !== translate(src))) { src = shown; original.set(n, src); }
  const out = lang === "en" ? src : translate(src) ?? src;
  if (out !== shown) n.data = out;
}

function doAttrs(el: Element) {
  if (skip(el)) return;
  let src = originalAttr.get(el);
  if (!src) { src = {}; originalAttr.set(el, src); }
  for (const a of ATTRS) {
    const v = el.getAttribute(a);
    if (v == null) continue;
    if (src[a] === undefined || (v !== src[a] && v !== translate(src[a]))) src[a] = v;
    const out = lang === "en" ? src[a] : translate(src[a]) ?? src[a];
    if (out !== v) el.setAttribute(a, out);
  }
}

function walk(root: Node) {
  if (root.nodeType === Node.TEXT_NODE) { doText(root as Text); return; }
  if (root.nodeType !== Node.ELEMENT_NODE) return;
  doAttrs(root as Element);
  const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
  for (let n = w.nextNode(); n; n = w.nextNode()) {
    if (n.nodeType === Node.TEXT_NODE) doText(n as Text); else doAttrs(n as Element);
  }
}

export async function setLanguage(next: Lang) {
  lang = next;
  document.documentElement.lang = next;
  if (next !== "en" && !dict) dict = (await import("./i18n-es")).default;
  window.dispatchEvent(new Event(LANG_EVENT));
  observer?.disconnect();
  walk(document.body);
  if (next === "en") { observer = null; return; }
  observer = new MutationObserver((list) => {
    for (const m of list) {
      if (m.type === "characterData") doText(m.target as Text);
      else if (m.type === "attributes") doAttrs(m.target as Element);
      else m.addedNodes.forEach(walk);
    }
  });
  observer.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: [...ATTRS] });
}

/** For text that never reaches the page (document title, confirm dialogs built from strings). */
export const tr = (s: string) => (lang === "en" ? s : translate(s) ?? s);
