/**
 * Overflow Inspector — content.js
 *
 * Features:
 *  1. Color-coded outlines by element type (block / inline / flex+grid)
 *  2. Hover lift effect while borders are active
 *  3. Hover tooltip: tag, id, classes, dimensions, overflow warning
 *  4. DOM breadcrumb trail on hover
 *  5. Click-to-pin inspect panel — computed styles, box model, DOM path
 *  6. Overflow detection + scroll-to-next navigation
 *  7. Keyboard shortcut: Alt+Shift+O toggles borders; Escape closes panel
 *  8. SVG/path/script nodes skipped (ignore list)
 *  9. Responsive breakpoint switcher (driven from popup)
 * 10. Export overflow report as JSON download
 * 11. Persistent state via chrome.storage
 * 12. Full teardown — zero residue on disable
 */

const STYLE_ID = "__oi_styles__";
const TOOLTIP_ID = "__oi_tooltip__";
const PANEL_ID = "__oi_panel__";
const BREADCRUMB_ID = "__oi_breadcrumb__";

// ─── CSS ──────────────────────────────────────────────────────────────────────

const CSS = `
  .__oi_block__    { outline: 1px solid #4fc3f7 !important; }
  .__oi_inline__   { outline: 1px solid #a5d6a7 !important; }
  .__oi_flex__     { outline: 1px solid #ffb74d !important; }
  .__oi_overflow__ { outline: 2px solid #ff5252 !important; background: rgba(255,82,82,0.07) !important; }
  .__oi_pinned__   { outline: 2px solid #ce93d8 !important; background: rgba(206,147,216,0.08) !important; }

  .__oi_block__:hover,
  .__oi_inline__:hover,
  .__oi_flex__:hover {
    box-shadow: 0 4px 24px rgba(0,0,0,0.22), 0 1px 6px rgba(0,0,0,0.14) !important;
    outline-width: 2px !important;
    position: relative !important;
    z-index: 9999 !important;
    transition: box-shadow 0.1s ease, outline-width 0.1s ease !important;
  }

  #${TOOLTIP_ID} {
    position: fixed; z-index: 2147483645; pointer-events: none;
    background: rgba(10,10,10,0.93); color: #e0e0e0;
    font: 11px/1.6 'Courier New', monospace;
    padding: 6px 10px; border-radius: 4px; border: 1px solid #2a2a2a;
    max-width: 300px; white-space: nowrap; display: none;
  }
  #${TOOLTIP_ID} .oi-tag  { color: #4fc3f7; }
  #${TOOLTIP_ID} .oi-id   { color: #ffb74d; }
  #${TOOLTIP_ID} .oi-cls  { color: #a5d6a7; }
  #${TOOLTIP_ID} .oi-dim  { color: #888; font-size: 10px; }
  #${TOOLTIP_ID} .oi-warn { color: #ff5252; }
  #${TOOLTIP_ID} .oi-hint { color: #444; font-size: 10px; }

  #${BREADCRUMB_ID} {
    position: fixed; bottom: 0; left: 0; right: 0; z-index: 2147483644;
    background: rgba(10,10,10,0.9); color: #888;
    font: 10px/1 'Courier New', monospace;
    padding: 5px 10px; white-space: nowrap; overflow: hidden;
    text-overflow: ellipsis; pointer-events: none; display: none;
    border-top: 1px solid #1e1e1e;
  }
  #${BREADCRUMB_ID} .bc-tag { color: #4fc3f7; }
  #${BREADCRUMB_ID} .bc-id  { color: #ffb74d; }
  #${BREADCRUMB_ID} .bc-cls { color: #a5d6a7; }
  #${BREADCRUMB_ID} .bc-sep { color: #333; margin: 0 4px; }

  #${PANEL_ID} {
    position: fixed; top: 12px; right: 12px; z-index: 2147483646;
    width: 280px; max-height: 80vh; overflow-y: auto;
    background: #0d0d0d; color: #e0e0e0;
    font: 11px/1.6 'Courier New', monospace;
    border: 1px solid #2a2a2a; border-radius: 6px;
    box-shadow: 0 8px 32px rgba(0,0,0,0.5); display: none;
  }
  #${PANEL_ID} .ph {
    display: flex; align-items: center; justify-content: space-between;
    padding: 8px 12px; border-bottom: 1px solid #1e1e1e;
    background: #111; border-radius: 6px 6px 0 0;
    position: sticky; top: 0;
  }
  #${PANEL_ID} .ph-title { color: #ce93d8; font-size: 11px; letter-spacing: 0.08em; }
  #${PANEL_ID} .ph-close {
    cursor: pointer; color: #555; font-size: 14px; line-height: 1;
    background: none; border: none; padding: 0; font-family: monospace; color: #555;
  }
  #${PANEL_ID} .ph-close:hover { color: #fff; }
  #${PANEL_ID} .pb { padding: 10px 12px; }
  #${PANEL_ID} .ps {
    color: #444; font-size: 9px; text-transform: uppercase;
    letter-spacing: 0.1em; margin: 10px 0 4px;
  }
  #${PANEL_ID} .ps:first-child { margin-top: 0; }
  #${PANEL_ID} .pr { display: flex; justify-content: space-between; margin: 2px 0; }
  #${PANEL_ID} .pk { color: #666; }
  #${PANEL_ID} .pv { color: #e0e0e0; text-align: right; max-width: 155px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  #${PANEL_ID} .pv.warn { color: #ff5252; }
  #${PANEL_ID} .ppath { color: #4fc3f7; font-size: 9px; word-break: break-all; white-space: normal; line-height: 1.5; margin-top: 4px; }
  #${PANEL_ID} .bm {
    background: #1a1a1a; border: 1px solid #222; border-radius: 3px;
    padding: 8px; text-align: center; font-size: 10px; margin: 4px 0; line-height: 2;
  }
  #${PANEL_ID} .bm-m { color: #ffb74d; }
  #${PANEL_ID} .bm-b { color: #4fc3f7; }
  #${PANEL_ID} .bm-p { color: #a5d6a7; }
  #${PANEL_ID} .bm-c { color: #ce93d8; }
`;

// ─── State ────────────────────────────────────────────────────────────────────

let bordersEnabled = false;
let overflowEnabled = false;
let pinnedEl = null;
let overflowEls = [];
let overflowIdx = -1;

// ─── Ignore list ──────────────────────────────────────────────────────────────

const SKIP_TAGS = new Set([
  "script",
  "style",
  "noscript",
  "head",
  "meta",
  "link",
  "title",
  "svg",
  "path",
  "circle",
  "rect",
  "polygon",
  "polyline",
  "line",
  "ellipse",
  "defs",
  "g",
  "use",
  "symbol",
  "clippath",
  "mask",
]);

// ─── Helpers ──────────────────────────────────────────────────────────────────

function injectStyles() {
  if (document.getElementById(STYLE_ID)) return;
  const s = document.createElement("style");
  s.id = STYLE_ID;
  s.textContent = CSS;
  document.head.appendChild(s);
}

function removeStyles() {
  document.getElementById(STYLE_ID)?.remove();
}

function getOrCreate(id) {
  let el = document.getElementById(id);
  if (!el) {
    el = document.createElement("div");
    el.id = id;
    document.body.appendChild(el);
  }
  return el;
}

function cleanClasses(el) {
  if (!el.className || typeof el.className !== "string") return "";
  return el.className
    .trim()
    .split(/\s+/)
    .filter((c) => !c.startsWith("__oi_"))
    .slice(0, 3)
    .join(".");
}

function getDOMPath(el) {
  const path = [];
  let cur = el;
  while (cur && cur.tagName && path.length < 7) {
    const t = cur.tagName.toLowerCase();
    const id = cur.id || "";
    const cls =
      cur.className && typeof cur.className === "string"
        ? cur.className
            .trim()
            .split(/\s+/)
            .filter((c) => !c.startsWith("__oi_"))[0] || ""
        : "";
    path.unshift({ t, id, cls });
    cur = cur.parentElement;
  }
  return path;
}

function getSelector(el) {
  return getDOMPath(el)
    .map(({ t, id, cls }) => t + (id ? `#${id}` : "") + (cls ? `.${cls}` : ""))
    .join(" › ");
}

// ─── Tooltip + Breadcrumb ─────────────────────────────────────────────────────

function onMouseOver(e) {
  const el = e.target;
  if (
    el.id === TOOLTIP_ID ||
    el.id === BREADCRUMB_ID ||
    el.closest?.(`#${PANEL_ID}`)
  )
    return;

  const rect = el.getBoundingClientRect();
  const tag = el.tagName?.toLowerCase() || "?";
  const id = el.id ? `#${el.id}` : "";
  const cls = cleanClasses(el);
  const w = Math.round(rect.width);
  const h = Math.round(rect.height);
  const over = rect.right > window.innerWidth + 1 || rect.left < -1;

  const tip = getOrCreate(TOOLTIP_ID);
  tip.innerHTML =
    `<span class="oi-tag">&lt;${tag}&gt;</span>` +
    (id ? ` <span class="oi-id">${id}</span>` : "") +
    (cls ? ` <span class="oi-cls">.${cls}</span>` : "") +
    `<br><span class="oi-dim">${w} × ${h}px</span>` +
    (over ? `<br><span class="oi-warn">⚠ overflowing viewport</span>` : "") +
    (bordersEnabled ? `<br><span class="oi-hint">click to inspect</span>` : "");
  tip.style.display = "block";

  const path = getDOMPath(el);
  const bc = getOrCreate(BREADCRUMB_ID);
  bc.innerHTML = path
    .map(
      ({ t, id: i, cls: c }, idx) =>
        (idx > 0 ? `<span class="bc-sep">›</span>` : "") +
        `<span class="bc-tag">${t}</span>` +
        (i ? `<span class="bc-id">#${i}</span>` : "") +
        (c ? `<span class="bc-cls">.${c}</span>` : ""),
    )
    .join("");
  bc.style.display = "block";
}

function onMouseMove(e) {
  const tip = document.getElementById(TOOLTIP_ID);
  if (!tip || tip.style.display === "none") return;
  tip.style.left = Math.min(e.clientX + 14, window.innerWidth - 310) + "px";
  tip.style.top = Math.min(e.clientY + 14, window.innerHeight - 100) + "px";
}

function onMouseOut() {
  const tip = document.getElementById(TOOLTIP_ID);
  if (tip) tip.style.display = "none";
  const bc = document.getElementById(BREADCRUMB_ID);
  if (bc) bc.style.display = "none";
}

// ─── Click-to-inspect panel ───────────────────────────────────────────────────

function onClickInspect(e) {
  if (!bordersEnabled) return;
  const el = e.target;
  if (el.closest?.(`#${PANEL_ID}`) || el.id === PANEL_ID) return;

  e.preventDefault();
  e.stopPropagation();

  if (pinnedEl) pinnedEl.classList.remove("__oi_pinned__");
  pinnedEl = el;
  el.classList.add("__oi_pinned__");
  showPanel(el);
}

function row(k, v, warn = false) {
  return `<div class="pr"><span class="pk">${k}</span><span class="pv${warn ? " warn" : ""}">${v}</span></div>`;
}

function showPanel(el) {
  const panel = getOrCreate(PANEL_ID);
  panel.style.display = "block";

  const cs = getComputedStyle(el);
  const rect = el.getBoundingClientRect();
  const vw = window.innerWidth;
  const over = rect.right > vw + 1 || rect.left < -1;
  const tag = el.tagName?.toLowerCase() || "?";
  const id = el.id || "—";
  const cls = cleanClasses(el) || "—";

  panel.innerHTML = `
    <div class="ph">
      <span class="ph-title">◈ INSPECT</span>
      <button class="ph-close" id="__oi_cls__">✕</button>
    </div>
    <div class="pb">
      <div class="ps">Element</div>
      ${row("tag", `&lt;${tag}&gt;`)}
      ${row("id", id)}
      ${row("class", cls)}

      <div class="ps">Box Model</div>
      <div class="bm">
        <div class="bm-m">margin: ${cs.marginTop} ${cs.marginRight} ${cs.marginBottom} ${cs.marginLeft}</div>
        <div class="bm-b">border: ${cs.borderTopWidth} ${cs.borderRightWidth} ${cs.borderBottomWidth} ${cs.borderLeftWidth}</div>
        <div class="bm-p">padding: ${cs.paddingTop} ${cs.paddingRight} ${cs.paddingBottom} ${cs.paddingLeft}</div>
        <div class="bm-c">${Math.round(rect.width)} × ${Math.round(rect.height)}px</div>
      </div>

      <div class="ps">Layout</div>
      ${row("display", cs.display)}
      ${row("position", cs.position)}
      ${row("box-sizing", cs.boxSizing)}
      ${row("width", cs.width)}
      ${row("max-width", cs.maxWidth)}
      ${row("overflow-x", cs.overflowX, cs.overflowX === "visible" && over)}
      ${over ? row("⚠ overflows viewport", "YES", true) : ""}

      <div class="ps">Typography</div>
      ${row("font-size", cs.fontSize)}
      ${row("white-space", cs.whiteSpace, cs.whiteSpace === "nowrap")}
      ${row("word-break", cs.wordBreak)}

      <div class="ps">DOM Path</div>
      <div class="ppath">${getSelector(el)}</div>
    </div>
  `;

  document.getElementById("__oi_cls__").addEventListener("click", (ev) => {
    ev.stopPropagation();
    closePanel();
  });
}

function closePanel() {
  const p = document.getElementById(PANEL_ID);
  if (p) p.style.display = "none";
  if (pinnedEl) {
    pinnedEl.classList.remove("__oi_pinned__");
    pinnedEl = null;
  }
}

// ─── Listeners ────────────────────────────────────────────────────────────────

function attachListeners() {
  document.addEventListener("mouseover", onMouseOver, true);
  document.addEventListener("mousemove", onMouseMove, true);
  document.addEventListener("mouseout", onMouseOut, true);
  document.addEventListener("click", onClickInspect, true);
}

function detachListeners() {
  document.removeEventListener("mouseover", onMouseOver, true);
  document.removeEventListener("mousemove", onMouseMove, true);
  document.removeEventListener("mouseout", onMouseOut, true);
  document.removeEventListener("click", onClickInspect, true);
}

// ─── Element classification ───────────────────────────────────────────────────

function classifyElement(el) {
  const tag = el.tagName?.toLowerCase();
  if (!tag || SKIP_TAGS.has(tag)) return null;
  const d = getComputedStyle(el).display;
  if (d === "none" || d === "contents") return null;
  if (d.includes("flex") || d.includes("grid")) return "__oi_flex__";
  if (d === "inline" || d === "inline-block") return "__oi_inline__";
  return "__oi_block__";
}

// ─── Border toggling ──────────────────────────────────────────────────────────

const BORDER_CLASSES = ["__oi_block__", "__oi_inline__", "__oi_flex__"];

function applyBorders() {
  injectStyles();
  document.querySelectorAll("*").forEach((el) => {
    const cls = classifyElement(el);
    if (cls) el.classList.add(cls);
  });
  attachListeners();
}

function removeBorders() {
  document
    .querySelectorAll("*")
    .forEach((el) => el.classList.remove(...BORDER_CLASSES));
  detachListeners();
  document.getElementById(TOOLTIP_ID)?.remove();
  document.getElementById(BREADCRUMB_ID)?.remove();
  closePanel();
  if (!overflowEnabled) removeStyles();
}

// ─── Overflow ─────────────────────────────────────────────────────────────────

function isOverflowing(el) {
  const rect = el.getBoundingClientRect();
  const vw = document.documentElement.clientWidth;
  if (rect.right > vw + 1 || rect.left < -1) return true;
  const p = el.parentElement;
  if (p && rect.right > p.getBoundingClientRect().right + 1) return true;
  return false;
}

function applyOverflowHighlights() {
  injectStyles();
  overflowEls = [];
  overflowIdx = -1;
  document.querySelectorAll("*").forEach((el) => {
    if (SKIP_TAGS.has(el.tagName?.toLowerCase())) return;
    if (isOverflowing(el)) {
      el.classList.add("__oi_overflow__");
      overflowEls.push(el);
    }
  });
  return overflowEls.length;
}

function removeOverflowHighlights() {
  document
    .querySelectorAll(".__oi_overflow__")
    .forEach((el) => el.classList.remove("__oi_overflow__"));
  overflowEls = [];
  overflowIdx = -1;
  if (!bordersEnabled) removeStyles();
}

// ─── Scroll to next overflow ──────────────────────────────────────────────────

function scrollToNext() {
  if (!overflowEls.length) return -1;
  overflowIdx = (overflowIdx + 1) % overflowEls.length;
  const el = overflowEls[overflowIdx];
  el.scrollIntoView({ behavior: "smooth", block: "center" });
  el.style.outlineWidth = "4px";
  setTimeout(() => {
    el.style.outlineWidth = "";
  }, 700);
  return overflowIdx;
}

// ─── Export JSON report ───────────────────────────────────────────────────────

function exportReport() {
  const items = overflowEls.map((el, i) => {
    const rect = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    return {
      index: i + 1,
      tag: el.tagName?.toLowerCase(),
      id: el.id || null,
      classes: cleanClasses(el).split(".").filter(Boolean),
      selector: getSelector(el),
      rect: {
        top: Math.round(rect.top),
        left: Math.round(rect.left),
        width: Math.round(rect.width),
        height: Math.round(rect.height),
        right: Math.round(rect.right),
      },
      overflowBy: Math.round(rect.right - window.innerWidth),
      viewportWidth: window.innerWidth,
      computedWidth: cs.width,
      maxWidth: cs.maxWidth,
      display: cs.display,
      whiteSpace: cs.whiteSpace,
      boxSizing: cs.boxSizing,
    };
  });

  const blob = new Blob(
    [
      JSON.stringify(
        {
          url: location.href,
          scannedAt: new Date().toISOString(),
          viewportWidth: window.innerWidth,
          count: items.length,
          items,
        },
        null,
        2,
      ),
    ],
    { type: "application/json" },
  );
  const a = Object.assign(document.createElement("a"), {
    href: URL.createObjectURL(blob),
    download: `overflow-report-${Date.now()}.json`,
  });
  a.click();
  URL.revokeObjectURL(a.href);
}

// ─── Keyboard shortcut ────────────────────────────────────────────────────────

document.addEventListener(
  "keydown",
  (e) => {
    if (e.altKey && e.shiftKey && e.key === "O") {
      bordersEnabled = !bordersEnabled;
      chrome.storage.local.set({ borders: bordersEnabled });
      bordersEnabled ? applyBorders() : removeBorders();
    }
    if (e.key === "Escape") closePanel();
  },
  true,
);

// ─── Message handler ──────────────────────────────────────────────────────────

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  switch (msg.action) {
    case "toggleBorders":
      bordersEnabled = msg.enabled;
      bordersEnabled ? applyBorders() : removeBorders();
      sendResponse({ ok: true });
      break;

    case "toggleOverflow":
      overflowEnabled = msg.enabled;
      overflowEnabled
        ? sendResponse({ ok: true, count: applyOverflowHighlights() })
        : (removeOverflowHighlights(), sendResponse({ ok: true }));
      break;

    case "scanOverflow":
      removeOverflowHighlights();
      overflowEnabled = true;
      sendResponse(applyOverflowHighlights());
      break;

    case "scrollToNext":
      sendResponse(scrollToNext());
      break;

    case "exportReport":
      exportReport();
      sendResponse({ ok: true });
      break;

    case "setBreakpoint":
      document.documentElement.style.width = msg.width ? msg.width + "px" : "";
      document.documentElement.style.overflowX = msg.width ? "auto" : "";
      sendResponse({ ok: true });
      break;

    case "clearAll":
      bordersEnabled = false;
      overflowEnabled = false;
      removeBorders();
      removeOverflowHighlights();
      removeStyles();
      [TOOLTIP_ID, BREADCRUMB_ID, PANEL_ID].forEach((id) =>
        document.getElementById(id)?.remove(),
      );
      document.documentElement.style.width = "";
      document.documentElement.style.overflowX = "";
      sendResponse({ ok: true });
      break;
  }
  return true;
});

// ─── Restore state on page load ───────────────────────────────────────────────

chrome.storage.local.get(["borders", "overflow"], ({ borders, overflow }) => {
  if (borders) {
    bordersEnabled = true;
    applyBorders();
  }
  if (overflow) {
    overflowEnabled = true;
    applyOverflowHighlights();
  }
});
