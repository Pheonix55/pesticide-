// popup.js

let overflowCount = 0;
let activeBp = null;

async function getTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  return tab;
}

async function send(payload) {
  const tab = await getTab();
  if (!tab?.id) return null;
  try {
    return await chrome.tabs.sendMessage(tab.id, payload);
  } catch (e) {
    console.warn("Content script not reachable:", e.message);
    return null;
  }
}

function setStatus(html) {
  document.getElementById("status").innerHTML = html;
}

// ─── Restore state ────────────────────────────────────────────────────────────

chrome.storage.local.get(
  ["borders", "overflow", "breakpoint"],
  ({ borders, overflow, breakpoint }) => {
    document.getElementById("toggle-borders").checked = !!borders;
    document.getElementById("toggle-overflow").checked = !!overflow;
    if (breakpoint) {
      activeBp = breakpoint;
      document.querySelectorAll(".bp-btn").forEach((b) => {
        if (parseInt(b.dataset.w) === breakpoint) b.classList.add("active");
      });
    }
  },
);

// ─── Toggles ──────────────────────────────────────────────────────────────────

document
  .getElementById("toggle-borders")
  .addEventListener("change", async (e) => {
    const enabled = e.target.checked;
    chrome.storage.local.set({ borders: enabled });
    await send({ action: "toggleBorders", enabled });
    setStatus(
      enabled ? '<span class="ok">Borders active</span>' : "Borders off",
    );
  });

document
  .getElementById("toggle-overflow")
  .addEventListener("change", async (e) => {
    const enabled = e.target.checked;
    chrome.storage.local.set({ overflow: enabled });
    const res = await send({ action: "toggleOverflow", enabled });
    if (enabled && res?.count != null) {
      overflowCount = res.count;
      updateOverflowUI();
    } else {
      overflowCount = 0;
      updateOverflowUI();
    }
  });

// ─── Overflow tools ───────────────────────────────────────────────────────────

document.getElementById("scan-btn").addEventListener("click", async () => {
  setStatus("Scanning...");
  const count = await send({ action: "scanOverflow" });
  document.getElementById("toggle-overflow").checked = true;
  chrome.storage.local.set({ overflow: true });
  overflowCount = count ?? 0;
  updateOverflowUI();
});

document.getElementById("next-btn").addEventListener("click", async () => {
  const idx = await send({ action: "scrollToNext" });
  if (idx != null && idx >= 0) {
    setStatus(
      `<span class="idx">Overflow ${idx + 1} of ${overflowCount}</span>`,
    );
  }
});

document.getElementById("export-btn").addEventListener("click", async () => {
  await send({ action: "exportReport" });
  setStatus('<span class="ok">Report downloaded ↓</span>');
});

function updateOverflowUI() {
  const nextBtn = document.getElementById("next-btn");
  const exportBtn = document.getElementById("export-btn");
  if (overflowCount > 0) {
    setStatus(
      `Found <span class="hi">${overflowCount}</span> overflowing element${overflowCount === 1 ? "" : "s"}`,
    );
    nextBtn.disabled = false;
    exportBtn.disabled = false;
  } else {
    setStatus('<span class="ok">✓ No overflow found</span>');
    nextBtn.disabled = true;
    exportBtn.disabled = true;
  }
}

// ─── Breakpoints ──────────────────────────────────────────────────────────────

document.querySelectorAll(".bp-btn").forEach((btn) => {
  btn.addEventListener("click", async () => {
    const w = parseInt(btn.dataset.w);

    document
      .querySelectorAll(".bp-btn")
      .forEach((b) => b.classList.remove("active"));

    if (w === 0) {
      // Reset
      activeBp = null;
      chrome.storage.local.set({ breakpoint: null });
      await send({ action: "setBreakpoint", width: 0 });
      setStatus('<span class="ok">Viewport reset</span>');
    } else {
      activeBp = w;
      btn.classList.add("active");
      chrome.storage.local.set({ breakpoint: w });
      await send({ action: "setBreakpoint", width: w });
      setStatus(`Viewport → <span class="idx">${w}px</span>`);
    }
  });
});

// ─── Clear all ────────────────────────────────────────────────────────────────

document.getElementById("clear-btn").addEventListener("click", async () => {
  chrome.storage.local.set({
    borders: false,
    overflow: false,
    breakpoint: null,
  });
  document.getElementById("toggle-borders").checked = false;
  document.getElementById("toggle-overflow").checked = false;
  document
    .querySelectorAll(".bp-btn")
    .forEach((b) => b.classList.remove("active"));
  overflowCount = 0;
  document.getElementById("next-btn").disabled = true;
  document.getElementById("export-btn").disabled = true;
  await send({ action: "clearAll" });
  setStatus("Cleared");
});
