"use strict";

/* ============ Modele (odpowiednik klas z de.kenolab.notnow.models) ============ */

const BUILT_IN = [
  { id: 0, name: "READ", label: "Czytaj" },
  { id: 1, name: "WATCH", label: "Oglądaj" },
  { id: 2, name: "LISTEN_TO", label: "Słuchaj" },
  { id: 3, name: "EAT", label: "Jedz" },
  { id: 4, name: "TO_DO", label: "Zrób" },
];

/* ============ TextRules (port klasy TextRules.java) ============ */

const TextRules = {
  MAX_CONTENT: 4000, MAX_LINK: 2048, MAX_NOTE: 4000,
  MAX_SUBTASK: 200, MAX_SUBTITLE: 120, MAX_INPUT: 16000, MAX_BATCH: 50,

  URL_RE: /https?:\/\/[^\s"<>]+/gi,
  BULLET_RE: /^(?:[-*\u2022\u2013\u2014]|\d{1,3}[.)]|\[[ xX]?\])\s+/,
  TRACKING: ["fbclid", "gclid", "igshid", "mc_cid", "mc_eid"],

  clean(input) {
    if (!input) return "";
    let out = "";
    for (const c of String(input)) {
      if (out.length >= this.MAX_CONTENT) break;
      if (c === "\n" || c === "\r" || c === "\t") out += " ";
      else if (c.charCodeAt(0) >= 32 && !this.isBidi(c)) out += c;
    }
    return out.trim().slice(0, this.MAX_CONTENT);
  },

  cleanNote(input) {
    if (!input) return "";
    let out = "";
    for (const c of String(input)) {
      if (out.length >= this.MAX_NOTE) break;
      if (c === "\r") continue;
      if (c === "\n" || c === "\t" || (c.charCodeAt(0) >= 32 && !this.isBidi(c))) out += c;
    }
    return out.trim().slice(0, this.MAX_NOTE);
  },

  cleanSubtitle(input) { return this.clean(input).slice(0, this.MAX_SUBTITLE); },
  cleanSubtask(input) { return this.clean(input).slice(0, this.MAX_SUBTASK); },

  splitList(input) {
    const result = [];
    if (!input) return result;
    for (const line of String(input).split(/\r\n|\r|\n/)) {
      const text = this.cleanSubtask(line.trim().replace(this.BULLET_RE, ""));
      if (text) result.push(text);
      if (result.length >= this.MAX_BATCH) break;
    }
    return result;
  },

  parse(text, subject) {
    const raw = String(text || "").slice(0, this.MAX_INPUT);
    let link = "", rest = raw;
    this.URL_RE.lastIndex = 0;
    let m;
    while ((m = this.URL_RE.exec(raw)) !== null) {
      const candidate = this.safeLink(m[0].replace(/[.,;:!'"”’]+$/, ""));
      if (candidate) {
        link = candidate;
        rest = raw.slice(0, m.index) + raw.slice(m.index + m[0].length);
        break;
      }
    }
    let title = this.unquote(this.clean(rest));
    if (!title && subject) title = this.clean(subject);
    if (!title) title = link.slice(0, this.MAX_CONTENT);
    return { title, link };
  },

  safeLink(link) {
    if (!link) return "";
    const value = String(link).trim();
    if (!value || value.length > this.MAX_LINK) return "";
    if (/\s/.test(value) || value.includes("\\")) return "";
    const schemeEnd = value.indexOf("://");
    if (schemeEnd < 0) return "";
    const scheme = value.slice(0, schemeEnd).toLowerCase();
    if (scheme !== "http" && scheme !== "https") return "";
    const start = schemeEnd + 3;
    let end = start;
    while (end < value.length && !"/?#".includes(value[end])) end++;
    const authority = value.slice(start, end);
    if (!authority || authority.includes("@") || authority.startsWith(":")) return "";
    let tail = value.slice(end), fragment = "";
    const hash = tail.indexOf("#");
    if (hash >= 0) { fragment = tail.slice(hash); tail = tail.slice(0, hash); }
    const q = tail.indexOf("?");
    if (q >= 0) {
      const host = hostOf(scheme + "://" + authority);
      const kept = tail.slice(q + 1).split("&").filter(p => p && !this.isTracking(p, host));
      tail = tail.slice(0, q) + (kept.length ? "?" + kept.join("&") : "");
    }
    return scheme + "://" + authority + tail + fragment;
  },

  isTracking(part, host) {
    const eq = part.indexOf("=");
    const key = (eq < 0 ? part : part.slice(0, eq)).toLowerCase();
    if (key.startsWith("utm_") || this.TRACKING.includes(key)) return true;
    return key === "si" && (host === "youtu.be" || host.endsWith("youtube.com") || host === "open.spotify.com");
  },

  unquote(s) {
    if (s.length >= 2 && '"\u201c\u201e'.includes(s[0]) && '"\u201d\u201c'.includes(s[s.length - 1])) {
      return s.slice(1, -1).trim();
    }
    return s;
  },

  isBidi(c) {
    const n = c.charCodeAt(0);
    return (n >= 0x202a && n <= 0x202e) || (n >= 0x2066 && n <= 0x2069);
  },
};

function hostOf(link) {
  try {
    const host = new URL(link).hostname.toLowerCase();
    return host.startsWith("www.") ? host.slice(4) : host;
  } catch (e) { return ""; }
}

/* ============ CategoryColors (port klasy CategoryColors.java) ============ */

const CategoryColors = {
  CHOICES: [0xFFB8C7F5, 0xFFD6C2F0, 0xFFB5E3D3, 0xFFB3E0EA,
            0xFFF6BDB8, 0xFFEFB8DA, 0xFFDCCBC4, 0xFFD3D7DC,
            0xFFFFEDAD, 0xFFFFD9A8, 0xFFFFD3DA, 0xFFD2F5C4],
  DARK_TEXT: 0xFF1D2433,

  hex(color) { return "#" + (color & 0xffffff).toString(16).padStart(6, "0"); },

  paletteIndex(category) {
    const i = BUILT_IN.findIndex(t => t.id === category.id);
    if (i >= 0) return i;
    return Math.abs(category.id) % BUILT_IN.length;
  },

  background(category) {
    const custom = store.colors[category.id];
    if (custom !== undefined) return custom;
    return this.CHOICES[this.paletteIndex(category)];
  },

  textOn(background) {
    const lum = c => {
      const p = [(c >> 16) & 255, (c >> 8) & 255, c & 255].map(v => {
        v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
      });
      return 0.2126 * p[0] + 0.7152 * p[1] + 0.0722 * p[2];
    };
    const contrast = (a, b) => (Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05);
    return contrast(0xffffff, background) >= contrast(this.DARK_TEXT, background)
      ? "#ffffff" : this.hex(this.DARK_TEXT);
  },
};

/* ============ Repozytorium (NotNowRepository + ListDatabaseHelper) ============ */

const store = { categories: [], items: [], subtasks: [], attachments: [], colors: {}, order: [], otherId: null, seq: 1 };
const prefs = { collapsed: [], doneOpen: false, theme: "system", font: "normal" };

/* Zapis przechodzi przez warstwę auth.js: vault (IndexedDB, zaszyfrowany) + sync. */
function save() {
  queueVaultSave();
}

function nextId() { return store.seq++; }

function seed() {
  store.categories = BUILT_IN.map(t => ({ id: t.id, name: t.name, label: t.label }));
  store.seq = 100;
}



function label(category) {
  const builtIn = BUILT_IN.find(t => t.id === category.id);
  return builtIn ? builtIn.label : category.label;
}
function isCustom(category) { return !BUILT_IN.some(t => t.id === category.id); }

function categoriesSorted() {
  const order = store.order;
  return [...store.categories].sort((a, b) => {
    let fa = order.indexOf(a.id), fb = order.indexOf(b.id);
    if (fa < 0) fa = Number.MAX_SAFE_INTEGER;
    if (fb < 0) fb = Number.MAX_SAFE_INTEGER;
    return fa !== fb ? fa - fb : a.id - b.id;
  });
}

function itemsOf(categoryId, all) { return all.filter(i => i.categoryId === categoryId); }

function find(id) { return store.items.find(i => i.id === id); }

function existingOrOther(categoryId) {
  return store.categories.some(c => c.id === categoryId) ? categoryId : findOrCreateOther(-1);
}

function findOrCreateOther(excludedId) {
  if (store.otherId !== null && store.otherId !== excludedId &&
      store.categories.some(c => c.id === store.otherId && isCustom(c))) {
    return store.otherId;
  }
  let found = store.categories.find(c => c.id !== excludedId && isCustom(c) && label(c).toLowerCase() === "inne");
  if (!found) found = repo.addCategory("Inne");
  store.otherId = found ? found.id : null;
  save();
  return store.otherId;
}

const repo = {
  add(content, categoryId, link, urgent, effort, impact) {
    store.items.push({
      id: nextId(), content: TextRules.clean(content), categoryId: existingOrOther(categoryId),
      link: TextRules.safeLink(link), done: false,
      urgent: !!urgent, effort: !!effort, impact: !!impact,
      slot: 0, note: "", subtitle: "",
    });
    save();
  },

  restore(item) {
    const copy = Object.assign({}, item);
    copy.categoryId = existingOrOther(item.categoryId);
    store.items.push(copy);
    save();
  },

  setContent(id, content) {
    const clean = TextRules.clean(content);
    if (!clean) return;
    const item = find(id);
    if (item) { item.content = clean; save(); }
  },
  setSubtitle(id, v) { const it = find(id); if (it) { it.subtitle = TextRules.cleanSubtitle(v); save(); } },
  setNote(id, v) { const it = find(id); if (it) { it.note = TextRules.cleanNote(v); save(); } },
  setLink(id, v) { const it = find(id); if (it) { it.link = TextRules.safeLink(v); save(); } },
  setCategory(id, categoryId) { const it = find(id); if (it) { it.categoryId = categoryId; save(); } },
  setPriorities(id, urgent, effort, impact) {
    const it = find(id);
    if (it) { it.urgent = urgent; it.effort = effort; it.impact = impact; save(); }
  },
  setSlot(id, slot) { const it = find(id); if (it) { it.slot = slot; save(); } },
  setDone(id, done) { const it = find(id); if (it) { it.done = done; save(); } },

  delete(id) {
    const idx = store.items.findIndex(i => i.id === id);
    if (idx < 0) return null;
    const item = store.items.splice(idx, 1)[0];
    store.subtasks = store.subtasks.filter(s => s.itemId !== id);
    store.attachments = store.attachments.filter(a => a.itemId !== id);
    save();
    return item;
  },

  attachmentsOf(itemId) { return store.attachments.filter(a => a.itemId === itemId); },

  addAttachment(itemId, name, type, dataUrl, size) {
    if (!find(itemId)) return false;
    const attachment = {
      id: nextId(), itemId,
      name: String(name || "plik").slice(0, 120), type: type || "",
      size: size || 0, data: dataUrl,
    };
    store.attachments.push(attachment);
    try { save(); } catch (e) {
      store.attachments = store.attachments.filter(a => a !== attachment);
      try { save(); } catch (e2) { /* dane i tak przekraczaja limit */ }
      return false;
    }
    return true;
  },

  deleteAttachment(id) {
    store.attachments = store.attachments.filter(a => a.id !== id);
    save();
  },

  addSubtasks(itemId, text) {
    const lines = TextRules.splitList(text);
    if (!lines.length) return lines;
    let order = store.subtasks.reduce((max, s) => Math.max(max, s.order || 0), 0);
    for (const line of lines) store.subtasks.push({ id: nextId(), itemId, text: line, done: false, order: ++order });
    save();
    return lines;
  },
  renameSubtask(id, text) {
    const clean = TextRules.cleanSubtask(text);
    const sub = store.subtasks.find(s => s.id === id);
    if (sub && clean) { sub.text = clean; save(); }
  },
  setSubtaskDone(id, done) {
    const sub = store.subtasks.find(s => s.id === id);
    if (sub) { sub.done = done; save(); }
  },
  deleteSubtask(id) {
    store.subtasks = store.subtasks.filter(s => s.id !== id);
    save();
  },

  addCategory(name) {
    const clean = TextRules.clean(name).slice(0, 40);
    if (!clean) return null;
    const existing = store.categories.find(c => label(c).toLowerCase() === clean.toLowerCase());
    if (existing) return existing;
    const category = { id: nextId(), name: clean, label: clean };
    store.categories.push(category);
    save();
    return category;
  },

  renameCategory(category, name) {
    if (!isCustom(category)) return false;
    const clean = TextRules.clean(name).slice(0, 40);
    if (!clean) return false;
    const clash = store.categories.some(c => c.id !== category.id && label(c).toLowerCase() === clean.toLowerCase());
    if (clash) return false;
    category.label = clean; category.name = clean;
    save();
    return true;
  },

  deleteCategory(category) {
    const count = itemsOf(category.id, store.items).length;
    const wasOther = store.otherId === category.id;
    if (count > 0 && wasOther) return false;
    if (count > 0) {
      const otherId = findOrCreateOther(category.id);
      for (const item of store.items) if (item.categoryId === category.id) item.categoryId = otherId;
    }
    store.categories = store.categories.filter(c => c.id !== category.id);
    store.order = store.order.filter(id => id !== category.id);
    delete store.colors[category.id];
    if (wasOther) store.otherId = null;
    save();
    return true;
  },

    importFromPocket(entries, categoryId) {
    const existing = new Set();
    for (const item of store.items) {
      if (item.link) existing.add(item.link);
    }
    let added = 0;
    for (const entry of entries) {
      const link = TextRules.safeLink(entry.url);
      if (link) {
        if (existing.has(link)) continue;
        existing.add(link);
      }
      store.items.push({
        id: nextId(), content: TextRules.clean(entry.title) || link || "Bez tytułu",
        categoryId: existingOrOther(categoryId), link,
        done: entry.done === true, urgent: false, effort: false, impact: false,
        slot: 0, note: "", subtitle: "",
      });
      added++;
      if (added >= 10000) break;
    }
    if (added) save();
    return added;
  },

  reorder(visibleIds) {
    const order = [];
    let next = 0;
    for (const category of categoriesSorted()) {
      const visible = visibleIds.includes(category.id);
      order.push(visible && next < visibleIds.length ? visibleIds[next++] : category.id);
    }
    store.order = order;
    save();
  },
};

/* ============ Widok listy (MainViewModel + ItemAdapter) ============ */

const listEl = document.getElementById("list");
let openItemId = null;

function rebuild() {
  const rows = [];
  const doneItems = [];
  const showDone = prefs.doneOpen;
  for (const category of categoriesSorted()) {
    const all = itemsOf(category.id, store.items);
    const open = all.filter(i => !i.done);
    for (const item of all) if (item.done) doneItems.push({ item, category });
    if (!open.length && !isCustom(category)) continue;
    const expanded = !prefs.collapsed.includes(category.id);
    rows.push({ type: "header", category, count: open.length, expanded });
    if (expanded) for (const item of open) rows.push({ type: "entry", item, category });
  }
  if (doneItems.length) {
    const preview = doneItems.slice(0, 3).map(d => d.item.content).join(", ");
    rows.push({ type: "doneBar", count: doneItems.length, expanded: showDone, preview });
    if (showDone) for (const d of doneItems) rows.push({ type: "entry", item: d.item, category: d.category, completed: true });
  }
  render(rows);
}

function render(rows) {
  listEl.textContent = "";
  if (!rows.length) {
    const empty = document.createElement("div");
    empty.className = "empty";
    empty.innerHTML = '<div class="big">&#9749;</div>Nic tu nie ma.<br>Dotknij <b>+</b>, żeby coś zapamiętać.';
    listEl.appendChild(empty);
    return;
  }
  let block = null;
  const blockOf = row => row.type === "doneBar" ? "done" : row.category.id;
  for (const row of rows) {
    if (!block || block.dataset.cat !== String(blockOf(row))) {
      block = document.createElement("div");
      block.className = "block";
      block.dataset.cat = String(blockOf(row));
      listEl.appendChild(block);
    }
    if (row.type === "header") block.appendChild(headerEl(row));
    else if (row.type === "doneBar") block.appendChild(doneBarEl(row));
    else block.appendChild(entryEl(row));
  }
}

function headerEl(row) {
  const el = document.createElement("div");
  el.className = "header";
  el.draggable = true;

  const name = document.createElement("span");
  name.className = "name";
  name.textContent = label(row.category);

  const count = document.createElement("span");
  count.className = "count";
  count.textContent = row.count;

  const more = document.createElement("button");
  more.className = "iconbtn";
  more.textContent = "\u22ee";
  more.title = "Menu kategorii";
  more.addEventListener("click", e => { e.stopPropagation(); categoryMenu(row, more); });

  el.appendChild(name); el.appendChild(count); el.appendChild(more);
  el.addEventListener("click", () => toggleCollapsed(row.category.id));
  el.addEventListener("dragstart", e => {
    e.dataTransfer.setData("text/plain", String(row.category.id));
    e.dataTransfer.effectAllowed = "move";
    el.classList.add("dragging");
  });
  el.addEventListener("dragend", () => el.classList.remove("dragging"));
  el.addEventListener("dragover", e => e.preventDefault());
  el.addEventListener("drop", e => {
    e.preventDefault();
    const from = Number(e.dataTransfer.getData("text/plain"));
    const to = row.category.id;
    if (from === to) return;
    const ids = categoriesSorted().map(c => c.id).filter(id => !prefs.collapsed.includes(id));
    const a = ids.indexOf(from), b = ids.indexOf(to);
    if (a < 0 || b < 0) return;
    ids.splice(b, 0, ids.splice(a, 1)[0]);
    repo.reorder(ids);
    rebuild();
  });
  return el;
}

function doneBarEl(row) {
  const el = document.createElement("div");
  el.className = "donebar" + (row.expanded ? " open" : "");
  const arrow = document.createElement("span");
  arrow.className = "arrow";
  arrow.textContent = "\u25be";
  const title = document.createElement("b");
  title.textContent = "Ukończone (" + row.count + ")";
  el.appendChild(arrow); el.appendChild(title);
  if (!row.expanded) {
    const preview = document.createElement("span");
    preview.className = "preview";
    preview.textContent = row.preview;
    el.appendChild(preview);
  }
  el.addEventListener("click", () => { prefs.doneOpen = !prefs.doneOpen; save(); rebuild(); });
  return el;
}

function entryEl(row) {
  const item = row.item;
  const el = document.createElement("div");
  el.className = "entry" + (item.done ? " done" : "");

  const done = document.createElement("button");
  done.className = "donebtn" + (item.done ? " on" : "");
  done.textContent = item.done ? "\u2714" : "";
  done.title = item.done ? "Oznacz jako otwarte" : "Oznacz jako ukończone";
  done.addEventListener("click", e => { e.stopPropagation(); repo.setDone(item.id, !item.done); rebuild(); });

  const body = document.createElement("div");
  body.className = "body";

  const content = document.createElement("div");
  content.className = "content";
  content.textContent = item.content + (item.subtitle ? " — " + item.subtitle : "");

  const tags = document.createElement("div");
  tags.className = "tags";
  if (item.urgent) tags.appendChild(tagEl("\u26a1 Pilne"));
  if (item.effort) tags.appendChild(tagEl("\ud83d\udcaa Wysiłek"));
  if (item.impact) tags.appendChild(tagEl("\ud83c\udfaf Wpływ"));
  if (item.link) {
    const host = hostOf(item.link);
    const link = tagEl(host || "Otwórz link", "link");
    link.addEventListener("click", e => { e.stopPropagation(); openLink(item); });
    tags.appendChild(link);
  }
  if (item.note) tags.appendChild(tagEl("\ud83d\udcdd Notatka"));
  const counts = subtaskCounts(item.id);
  const atts = repo.attachmentsOf(item.id).length;
  if (atts) tags.appendChild(tagEl("\ud83d\udcce " + atts));
  if (counts.total) tags.appendChild(tagEl("\u2611 " + counts.done + "/" + counts.total));
  if (item.slot) {
    const names = { 1: "\u2600 Rano", 2: "\u2600 Po południu", 3: "\u263e Wieczorem" };
    tags.appendChild(tagEl(names[item.slot]));
  }
  if (tags.children.length) { body.appendChild(content); body.appendChild(tags); }
  else body.appendChild(content);

  el.appendChild(done); el.appendChild(body);
  el.addEventListener("click", () => openDetails(item.id));
  el.addEventListener("contextmenu", e => { e.preventDefault(); copyItem(item); });
  attachLongPress(el, () => copyItem(item));
  return el;
}

function tagEl(text, cls) {
  const t = document.createElement("span");
  t.className = "tag" + (cls ? " " + cls : "");
  t.textContent = text;
  return t;
}

function subtaskCounts(itemId) {
  let total = 0, done = 0;
  for (const s of store.subtasks) {
    if (s.itemId === itemId) { total++; if (s.done) done++; }
  }
  return { total, done };
}

function attachLongPress(el, fn) {
  let timer = null;
  el.addEventListener("touchstart", () => { timer = setTimeout(fn, 600); }, { passive: true });
  ["touchend", "touchmove", "touchcancel"].forEach(ev =>
    el.addEventListener(ev, () => { if (timer) clearTimeout(timer); }, { passive: true }));
}

function toggleCollapsed(categoryId) {
  const idx = prefs.collapsed.indexOf(categoryId);
  if (idx >= 0) prefs.collapsed.splice(idx, 1);
  else prefs.collapsed.push(categoryId);
  save();
  rebuild();
}

/* ============ Menu, dialogi, snackbar ============ */

function showSnackbar(text, actionLabel, action) {
  const bar = document.getElementById("snackbar");
  document.getElementById("snackText").textContent = text;
  const btn = document.getElementById("snackAction");
  btn.textContent = actionLabel || "";
  btn.style.display = actionLabel ? "" : "none";
  btn.onclick = () => { bar.classList.remove("show"); if (action) action(); };
  bar.classList.add("show");
  clearTimeout(showSnackbar._t);
  showSnackbar._t = setTimeout(() => bar.classList.remove("show"), 5000);
}

function categoryMenu(row, anchor) {
  const choices = ["Udostępnij", "Zmień kolor"];
  if (isCustom(row.category)) choices.push("Zmień nazwę");
  choices.push("Usuń kategorię");
  const menu = floatingMenu(choices, anchor);
  menu.addEventListener("click", e => {
    const choice = e.target.dataset.choice;
    if (!choice) return;
    menu.remove();
    if (choice === "Udostępnij") shareCategory(row.category);
    else if (choice === "Zmień kolor") colorDialog(row.category);
    else if (choice === "Zmień nazwę") renameCategoryDialog(row.category);
    else if (choice === "Usuń kategorię") {
      if (row.count > 0 && store.otherId === row.category.id) {
        showSnackbar("Kategorii Inne nie można usunąć, dopóki ma wpisy.");
        return;
      }
      confirmDialog("Usunąć kategorię „" + label(row.category) + "”?",
        "Jej wpisy trafią do kategorii Inne.", () => repo.deleteCategory(row.category));
    }
  });
}

function floatingMenu(choices, anchor) {
  const menu = document.createElement("div");
  menu.style.cssText = "position:fixed;z-index:40;background:var(--block);border:1px solid var(--border);" +
    "border-radius:.6rem;box-shadow:0 4px 14px var(--shadow);min-width:11rem;overflow:hidden";
  for (const choice of choices) {
    const itemEl = document.createElement("button");
    itemEl.textContent = choice;
    itemEl.dataset.choice = choice;
    itemEl.style.cssText = "display:block;width:100%;text-align:left;padding:.55rem .9rem;border:none;" +
      "background:transparent;cursor:pointer" + (choice.indexOf("Usuń") === 0 ? ";color:var(--danger)" : "");
    itemEl.addEventListener("mouseenter", () => { itemEl.style.background = "var(--chip)"; });
    itemEl.addEventListener("mouseleave", () => { itemEl.style.background = "transparent"; });
    menu.appendChild(itemEl);
  }
  document.body.appendChild(menu);
  const r = anchor.getBoundingClientRect();
  menu.style.top = Math.min(r.bottom + 4, window.innerHeight - menu.offsetHeight - 8) + "px";
  menu.style.left = Math.min(r.left, window.innerWidth - menu.offsetWidth - 8) + "px";
  setTimeout(() => document.addEventListener("click", function close() {
    menu.remove(); document.removeEventListener("click", close);
  }), 0);
  return menu;
}

function colorDialog(category) {
  const dlg = document.createElement("dialog");
  const h = document.createElement("h2");
  h.textContent = label(category);
  const grid = document.createElement("div");
  grid.className = "colorgrid";
  const current = CategoryColors.background(category);
  CategoryColors.CHOICES.forEach(color => {
    const sw = document.createElement("button");
    sw.style.background = CategoryColors.hex(color);
    sw.style.color = CategoryColors.textOn(color);
    sw.textContent = color === current ? "\u2713" : "";
    sw.addEventListener("click", () => {
      store.colors[category.id] = color;
      save(); dlg.close(); dlg.remove(); rebuild();
      if (openItemId !== null) showDetails();
    });
    grid.appendChild(sw);
  });
  dlg.appendChild(h); dlg.appendChild(grid);
  dlg.addEventListener("close", () => setTimeout(() => dlg.remove(), 0));
  document.body.appendChild(dlg);
  dlg.showModal();
}

function renameCategoryDialog(category) {
  promptDialog("Zmień nazwę kategorii", label(category), 40, name => {
    if (!repo.renameCategory(category, name)) {
      showSnackbar("Kategoria o tej nazwie już istnieje.");
      return false;
    }
    rebuild();
  });
}

function confirmDialog(title, message, onOk) {
  document.getElementById("confirmTitle").textContent = title;
  document.getElementById("confirmMessage").textContent = message;
  const dlg = document.getElementById("confirmDialog");
  const ok = document.getElementById("confirmOk");
  const handler = () => { ok.removeEventListener("click", handler); dlg.close(); onOk(); rebuild(); };
  ok.addEventListener("click", handler, { once: true });
  dlg.addEventListener("close", () => ok.removeEventListener("click", handler), { once: true });
  dlg.showModal();
}

document.getElementById("confirmCancel").addEventListener("click", () =>
  document.getElementById("confirmDialog").close());

function promptDialog(title, initial, maxLength, onOk, useArea) {
  document.getElementById("promptTitle").textContent = title;
  const input = document.getElementById("promptInput");
  const area = document.getElementById("promptArea");
  const err = document.getElementById("promptError");
  err.style.display = "none";
  input.style.display = useArea ? "none" : "";
  area.style.display = useArea ? "" : "none";
  (useArea ? area : input).value = initial || "";
  if (maxLength) (useArea ? area : input).maxLength = maxLength;
  const dlg = document.getElementById("promptDialog");
  const ok = document.getElementById("promptOk");
  const handler = () => {
    const value = (useArea ? area : input).value;
    if (onOk(value) === false) { err.style.display = ""; return; }
    ok.removeEventListener("click", handler);
    dlg.close();
  };
  ok.addEventListener("click", handler, { once: true });
  dlg.addEventListener("close", () => ok.removeEventListener("click", handler), { once: true });
  dlg.showModal();
  (useArea ? area : input).focus();
   
    document.getElementById("promptCancel").addEventListener("click", () =>
  document.getElementById("promptDialog").close());
}

/* ============ Udostępnianie / kalendarz / schowek (ItemText.java) ============ */

function itemText(item, withTitle) {
  let text = withTitle ? item.content : "";
  if (withTitle && item.subtitle) text += " — " + item.subtitle;
  if (withTitle && item.link && item.link !== item.content) text += " " + item.link;
  const lines = [];
  if (!withTitle && item.subtitle) lines.push(item.subtitle);
  if (!withTitle && item.link && item.link !== item.content) lines.push(item.link);
  if (item.note) for (const line of item.note.split("\n")) lines.push("  " + line);
  for (const s of store.subtasks) {
    if (s.itemId === item.id) lines.push("  " + (s.done ? "[x] " : "[ ] ") + s.text);
  }
  const details = lines.join("\n");
  if (withTitle) return details ? text + "\n" + details : text;
  return details;
}

async function shareText(text) {
  if (navigator.share) {
    try { await navigator.share({ text: text }); return; } catch (e) { /* anulowano */ }
  }
  await copyToClipboard(text);
  showSnackbar("Skopiowano do schowka.");
}

async function copyToClipboard(text) {
  try { await navigator.clipboard.writeText(text); }
  catch (e) {
    const ta = document.createElement("textarea");
    ta.value = text; document.body.appendChild(ta); ta.select();
    document.execCommand("copy"); ta.remove();
  }
}

function shareCategory(category) {
  const parts = [];
  for (const item of itemsOf(category.id, store.items)) {
    if (item.done) continue;
    parts.push(itemText(item, true));
  }
  shareText(parts.join("\n"));
}

function shareItem(item) { shareText(itemText(item, true)); }

function copyItem(item) {
  copyToClipboard(item.content);
  showSnackbar("Skopiowano.");
}

function addToCalendar(item) {
  const url = new URL("https://calendar.google.com/calendar/render");
  url.searchParams.set("action", "TEMPLATE");
  url.searchParams.set("text", item.content);
  const description = itemText(item, false);
  if (description) url.searchParams.set("details", description);
  window.open(url.toString(), "_blank", "noopener");
}

function openLink(item) {
  const link = TextRules.safeLink(item.link);
  if (!link) { showSnackbar("Nieprawidłowy link."); return; }
  window.open(link, "_blank", "noopener");
}

/* ============ Arkusz szczegółów (ItemDetailsSheet) ============ */

const sheet = document.getElementById("sheet");
const overlay = document.getElementById("overlay");

function openDetails(id) {
  openItemId = id;
  const item = find(id);
  if (item) {
    document.getElementById("fTitle").value = item.content;
    document.getElementById("fSubtitle").value = item.subtitle;
    document.getElementById("fNote").value = item.note;
  }
  showDetails();
}

function currentItem() { return find(openItemId); }

function showDetails() {
  const item = currentItem();
  if (!item) { closeDetails(); return; }
  sheet.classList.add("show");
  overlay.classList.add("show");

  const title = document.getElementById("fTitle");
  if (document.activeElement !== title) title.value = item.content;
  const subtitle = document.getElementById("fSubtitle");
  if (document.activeElement !== subtitle) subtitle.value = item.subtitle;
  const note = document.getElementById("fNote");
  if (document.activeElement !== note) note.value = item.note;

  const hasLink = !!item.link;
  document.getElementById("linkHost").textContent = hasLink ? (hostOf(item.link) || item.link) : "Dodaj link";
  document.getElementById("linkEdit").style.display = hasLink ? "" : "none";

  const picker = document.getElementById("catPicker");
  picker.textContent = "";
  for (const category of categoriesSorted()) {
    const chip = document.createElement("span");
    chip.className = "chip cat";
    chip.textContent = label(category);
    if (category.id === item.categoryId) {
      chip.style.background = CategoryColors.hex(CategoryColors.background(category));
      chip.style.color = CategoryColors.textOn(CategoryColors.background(category));
      chip.style.fontWeight = "600";
    } else {
      chip.style.background = ""; chip.style.color = ""; chip.style.fontWeight = "";
    }
    chip.addEventListener("click", () => { repo.setCategory(item.id, category.id); rebuild(); showDetails(); });
    picker.appendChild(chip);
  }

  const todo = item.categoryId === 4;
  document.getElementById("priorityBox").style.display = todo ? "" : "none";
  document.getElementById("slotBox").style.display = todo ? "" : "none";
  if (todo) {
    document.querySelectorAll("#priorityBox .switch").forEach(sw => {
      sw.classList.toggle("on", !!item[sw.dataset.prio]);
      sw.onclick = () => {
        repo.setPriorities(item.id,
          sw.dataset.prio === "urgent" ? !item.urgent : item.urgent,
          sw.dataset.prio === "effort" ? !item.effort : item.effort,
          sw.dataset.prio === "impact" ? !item.impact : item.impact);
        rebuild(); showDetails();
      };
    });
    document.querySelectorAll("#slotBox .chip").forEach(chip => {
      chip.classList.toggle("on", Number(chip.dataset.slot) === item.slot);
      chip.onclick = () => {
        const value = Number(chip.dataset.slot) === item.slot ? 0 : Number(chip.dataset.slot);
        repo.setSlot(item.id, value);
        rebuild(); showDetails();
      };
    });
  }

  renderSubtasks(item);
  renderAttachments(item);
}

function renderSubtasks(item) {
  const ul = document.getElementById("subList");
  ul.textContent = "";
  for (const sub of store.subtasks.filter(s => s.itemId === item.id)) {
    const li = document.createElement("li");
    li.className = sub.done ? "done" : "";
    const done = document.createElement("button");
    done.className = "donebtn" + (sub.done ? " on" : "");
    done.textContent = sub.done ? "\u2714" : "";
    done.addEventListener("click", () => { repo.setSubtaskDone(sub.id, !sub.done); rebuild(); showDetails(); });
    const txt = document.createElement("span");
    txt.className = "txt";
    txt.textContent = sub.text;
    txt.title = "Dotknij, aby edytować";
    txt.addEventListener("click", () => promptDialog("Edytuj podzadanie", sub.text, TextRules.MAX_SUBTASK,
      value => { repo.renameSubtask(sub.id, value); rebuild(); showDetails(); }));
    const rm = document.createElement("button");
    rm.className = "rm";
    rm.textContent = "\u2715";
    rm.title = "Usuń podzadanie";
    rm.addEventListener("click", () => { repo.deleteSubtask(sub.id); rebuild(); showDetails(); });
    li.appendChild(done); li.appendChild(txt); li.appendChild(rm);
    ul.appendChild(li);
  }
}

function renderAttachments(item) {
  const ul = document.getElementById("attList");
  ul.textContent = "";
  for (const att of repo.attachmentsOf(item.id)) {
    const li = document.createElement("li");
    const icon = document.createElement("span");
    icon.textContent = "\ud83d\udcce";
    const txt = document.createElement("span");
    txt.className = "txt att";
    txt.textContent = att.name + " (" + fmtSize(att.size) + ")";
    txt.title = "Kliknij, aby pobrać";
    txt.addEventListener("click", () => downloadAttachment(att));
    const rm = document.createElement("button");
    rm.className = "rm";
    rm.textContent = "\u2715";
    rm.title = "Usuń plik";
    rm.addEventListener("click", () => { repo.deleteAttachment(att.id); rebuild(); showDetails(); });
    li.appendChild(icon); li.appendChild(txt); li.appendChild(rm);
    ul.appendChild(li);
  }
}

function fmtSize(bytes) {
  if (!bytes) return "?";
  if (bytes < 1024) return bytes + " B";
  if (bytes < 1024 * 1024) return Math.round(bytes / 1024) + " kB";
  return (bytes / (1024 * 1024)).toFixed(1) + " MB";
}

function downloadAttachment(att) {
  const a = document.createElement("a");
  a.href = att.data;
  a.download = att.name || "plik";
  document.body.appendChild(a);
  a.click();
  a.remove();
}

function closeDetails() {
  savePendingFields();
  openItemId = null;
  sheet.classList.remove("show");
  overlay.classList.remove("show");
  rebuild();
}

function savePendingFields() {
  const item = currentItem();
  if (!item) return;
  const clean = TextRules.clean(document.getElementById("fTitle").value);
  if (clean && clean !== item.content) repo.setContent(item.id, clean);
  const subtitle = TextRules.cleanSubtitle(document.getElementById("fSubtitle").value);
  if (subtitle !== item.subtitle) repo.setSubtitle(item.id, subtitle);
  const note = TextRules.cleanNote(document.getElementById("fNote").value);
  if (note !== item.note) repo.setNote(item.id, note);
}

overlay.addEventListener("click", closeDetails);

document.getElementById("linkRow").addEventListener("click", e => {
  const item = currentItem();
  if (!item) return;
  if (item.link && e.target.id !== "linkEdit") openLink(item);
  else editLink(item);
});

function editLink(item) {
  promptDialog(item.link ? "Edytuj link" : "Dodaj link", item.link, TextRules.MAX_LINK, value => {
    const typed = value.trim();
    if (!typed) { repo.setLink(item.id, ""); rebuild(); showDetails(); return; }
    const withScheme = typed.includes("://") ? typed : "https://" + typed;
    const safe = TextRules.safeLink(withScheme);
    if (!safe) { showSnackbar("Nieprawidłowy link."); return false; }
    repo.setLink(item.id, safe);
    rebuild(); showDetails();
  });
}

document.getElementById("subInput").addEventListener("keydown", e => {
  if (e.key !== "Enter") return;
  e.preventDefault();
  const input = e.target;
  const item = currentItem();
  if (!item || !input.value.trim()) return;
  const added = repo.addSubtasks(item.id, input.value);
  input.value = "";
  if (added && added.length) { rebuild(); showDetails(); }
});

document.getElementById("subAddMany").addEventListener("click", () => {
  const item = currentItem();
  if (!item) return;
  promptDialog("Dodaj wiele podzadań", "", TextRules.MAX_INPUT, value => {
    repo.addSubtasks(item.id, value);
    rebuild(); showDetails();
  }, true);
});

const MAX_FILE = 2 * 1024 * 1024;
document.getElementById("attAdd").addEventListener("click", () => document.getElementById("attFile").click());
document.getElementById("attFile").addEventListener("change", e => {
  const input = e.currentTarget;
  const item = currentItem();
  const files = Array.from(input.files || []);
  input.value = "";
  if (!item || !files.length) return;
  let failed = 0, pending = 0;
  const finish = () => {
    rebuild();
    if (openItemId === item.id) showDetails();
    if (failed) showSnackbar("Nie dodano " + (failed === 1 ? "pliku" : failed + " plików") +
      " (limit 2 MB, brak miejsca lub błąd odczytu).");
  };
  for (const file of files) {
    if (file.size > MAX_FILE) { failed++; continue; }
    pending++;
    const reader = new FileReader();
    reader.onload = () => {
      if (!repo.addAttachment(item.id, file.name, file.type, String(reader.result), file.size)) failed++;
      if (--pending === 0) finish();
    };
    reader.onerror = () => { failed++; if (--pending === 0) finish(); };
    reader.readAsDataURL(file);
  }
  if (!pending && failed) finish();
});

document.getElementById("aCalendar").addEventListener("click", () => {
  const item = currentItem();
  if (item) addToCalendar(item);
  closeDetails();
});
document.getElementById("aShare").addEventListener("click", () => {
  const item = currentItem();
  if (item) shareItem(item);
});
document.getElementById("aCopy").addEventListener("click", () => {
  const item = currentItem();
  if (item) copyItem(item);
});
document.getElementById("aDelete").addEventListener("click", () => {
  const item = currentItem();
  if (!item) return;
  closeDetails();
  repo.delete(item.id);
  showSnackbar("Usunięto.", "Cofnij", () => { repo.restore(item); rebuild(); });
});

/* ============ Dodawanie wpisu (BrowserShareActivity) ============ */

const addDialog = document.getElementById("addDialog");
let addSelected = 0;
let addLink = "";
let addTypedLink = "";

function openAdd() {
  const first = categoriesSorted()[0];
  addSelected = first ? first.id : 0;
  addLink = "";
  addTypedLink = "";
  document.getElementById("addInput").value = "";
  document.getElementById("addError").style.display = "none";
  renderAddCats();
  addDialog.showModal();
  document.getElementById("addInput").focus();
}

function renderAddCats() {
  const todo = addSelected === 4;
  document.getElementById("addSwitches").style.display = todo ? "" : "none";
  document.querySelectorAll("#addSwitches .switch").forEach(sw => sw.classList.remove("on"));

  const chips = document.getElementById("addCats");
  chips.textContent = "";
  for (const category of categoriesSorted()) {
    const chip = document.createElement("span");
    chip.className = "chip" + (category.id === addSelected ? " on" : "");
    chip.textContent = label(category);
    if (isCustom(category)) {
      chip.title = "Prawy przycisk myszy: usuń kategorię";
      chip.addEventListener("contextmenu", e => {
        e.preventDefault();
        confirmDialog("Usunąć kategorię „" + label(category) + "”?",
          "Jej wpisy trafią do kategorii Inne.",
          () => { repo.deleteCategory(category); renderAddCats(); rebuild(); });
      });
    }
    chip.addEventListener("click", () => { addSelected = category.id; renderAddCats(); });
    chips.appendChild(chip);
  }

  const link = addLink || addTypedLink;
  const sw = document.getElementById("saveLinkSwitch");
  sw.style.display = link ? "" : "none";
  sw.classList.remove("on");
  document.getElementById("addLinkInfo").textContent = link ? "Wykryto link: " + link : "";
}

document.querySelectorAll("#addSwitches .switch").forEach(sw =>
  sw.addEventListener("click", () => sw.classList.toggle("on")));

document.getElementById("saveLinkSwitch").addEventListener("click", e =>
  e.currentTarget.classList.toggle("on"));

document.getElementById("addInput").addEventListener("input", e => {
  if (addLink) return;
  addTypedLink = TextRules.parse(e.target.value, null).link;
  renderAddCats();
});

document.getElementById("addSave").addEventListener("click", saveAdd);
document.getElementById("addInput").addEventListener("keydown", e => {
  if (e.key === "Enter") { e.preventDefault(); saveAdd(); }
});

function saveAdd() {
  const text = TextRules.clean(document.getElementById("addInput").value);
  if (!text) { document.getElementById("addError").style.display = ""; return; }
  let savedText = text, savedLink = "";
  const wantLink = document.getElementById("saveLinkSwitch").classList.contains("on");
  const link = addLink || addTypedLink;
  if (link && wantLink) {
    savedLink = link;
    if (!addLink) {
      const parsed = TextRules.parse(text, null);
      if (parsed.title) savedText = parsed.title;
    }
  }
  const todo = addSelected === 4;
  const checked = sel =>
    document.querySelector('#addSwitches .switch[data-prio="' + sel + '"]').classList.contains("on");
  repo.add(savedText, addSelected, savedLink,
    todo && checked("urgent"), todo && checked("effort"), todo && checked("impact"));
  addDialog.close();
  rebuild();
}

document.getElementById("addCancel").addEventListener("click", () => addDialog.close());

document.getElementById("newCat").addEventListener("click", () => {
  promptDialog("Nowa kategoria", "", 40, name => {
    const category = repo.addCategory(name);
    if (!category) { showSnackbar("Podaj nazwę kategorii."); return false; }
    addSelected = category.id;
    renderAddCats();
  });
});

/* ============ Import eksportu Pocketa ============ */

function parseCsvRows(text) {
  const rows = [];
  let row = [], field = "", inQ = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQ) {
      if (c === "\"") {
        if (text[i + 1] === "\"") { field += "\""; i++; } else inQ = false;
      } else field += c;
    } else if (c === "\"") inQ = true;
    else if (c === ",") { row.push(field); field = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(field); field = "";
      if (row.length > 1 || row[0] !== "") rows.push(row);
      row = [];
    } else field += c;
  }
  if (field !== "" || row.length) { row.push(field); rows.push(row); }
  return rows;
}

function pocketEntriesFromCsv(text) {
  const rows = parseCsvRows(text);
  if (!rows.length) return [];
  const header = rows[0].map(h => h.trim().toLowerCase());
  const col = name => header.indexOf(name);
  const iT = col("title"), iU = col("url"), iS = col("status");
  if (iU < 0) return [];
  const entries = [];
  for (const row of rows.slice(1)) {
    const url = (row[iU] || "").trim();
    if (!url) continue;
    entries.push({
      title: (iT >= 0 ? row[iT] : "") || "",
      url,
      done: (iS >= 0 ? (row[iS] || "").trim().toLowerCase() : "") === "archived",
    });
  }
  return entries;
}

function pocketEntriesFromHtml(text) {
  const doc = new DOMParser().parseFromString(text, "text/html");
  const entries = [];
  for (const a of doc.querySelectorAll("a[href]")) {
    const url = a.getAttribute("href") || "";
    if (!/^https?:\/\//i.test(url)) continue;
    entries.push({ title: (a.textContent || "").trim(), url, done: false });
  }
  return entries;
}

function importPocketFile(file) {
  const reader = new FileReader();
  reader.onload = () => {
    const text = String(reader.result);
    const isHtml = /\.html?$/i.test(file.name || "") || /^\s*</.test(text);
    const entries = isHtml ? pocketEntriesFromHtml(text) : pocketEntriesFromCsv(text);
    if (!entries.length) { showSnackbar("Nie znaleziono linków w tym pliku."); return; }
    const added = repo.importFromPocket(entries, 0);
    rebuild();
    showSnackbar(added
      ? "Zaimportowano " + added + " " + (added === 1 ? "wpis" : "wpisów") + " do Czytaj."
      : "Wszystkie linki już były na liście.");
  };
  reader.onerror = () => showSnackbar("Nie udało się przeczytać pliku.");
  reader.readAsText(file);
}

document.getElementById("pocketImport").addEventListener("click", () =>
  document.getElementById("pocketFile").click());
document.getElementById("pocketFile").addEventListener("change", e => {
  const input = e.currentTarget;
  const file = input.files && input.files[0];
  input.value = "";
  if (file) importPocketFile(file);
});

/* ============ Ustawienia (SettingsActivity + NotNowApp) ============ */

const settingsDialog = document.getElementById("settingsDialog");

function applyTheme() {
  const dark = prefs.theme === "dark" ||
    (prefs.theme === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.dataset.theme = prefs.theme === "system" ? (dark ? "dark" : "light") : prefs.theme;
  document.documentElement.dataset.font = prefs.font;
  document.querySelectorAll("#themeSeg button").forEach(b =>
    b.classList.toggle("on", b.dataset.theme === prefs.theme));
  document.querySelectorAll("#fontSeg button").forEach(b =>
    b.classList.toggle("on", b.dataset.font === prefs.font));
}

document.getElementById("settingsBtn").addEventListener("click", () => {
  applyTheme();
  settingsDialog.showModal();
});
document.getElementById("settingsClose").addEventListener("click", () => settingsDialog.close());
document.querySelectorAll("#themeSeg button").forEach(b => b.addEventListener("click", () => {
  prefs.theme = b.dataset.theme; save(); applyTheme();
}));
document.querySelectorAll("#fontSeg button").forEach(b => b.addEventListener("click", () => {
  prefs.font = b.dataset.font; save(); applyTheme();
}));
window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", applyTheme);

/* ============ Start ============ */

document.getElementById("addBtn").addEventListener("click", openAdd);
document.getElementById("fTitle").addEventListener("change", () => { savePendingFields(); rebuild(); });
document.getElementById("fSubtitle").addEventListener("change", savePendingFields);
document.getElementById("fNote").addEventListener("change", () => { savePendingFields(); rebuild(); });

document.getElementById("date").textContent = new Date().toLocaleDateString("pl-PL",
  { weekday: "long", day: "numeric", month: "long" });

/* Start zarządza warstwa auth.js (boot): odblokowanie -> wczytanie vaultu -> sync. */

if ("serviceWorker" in navigator &&
    (location.protocol === "https:" || location.hostname === "localhost")) {
  addEventListener("load", () =>
    navigator.serviceWorker.register("sw.js").catch(() => { /* np. file:// */ }));
}

/* ============ Instalacja PWA (auto-otwiera apke po instalacji) ============ */
(function () {
  let deferred = null;
  const standalone = matchMedia("(display-mode: standalone)").matches;

  const btn = document.createElement("button");
  btn.className = "chip";
  btn.id = "installBtn";
  btn.textContent = "\u2b07 Zainstaluj aplik\u0119";
  btn.style.display = "none";
  btn.style.marginLeft = "auto";
  const topbar = document.querySelector(".topbar");
  if (topbar) topbar.appendChild(btn);

  window.addEventListener("beforeinstallprompt", e => {
    e.preventDefault();
    deferred = e;
    if (!standalone) btn.style.display = "";
  });

  btn.addEventListener("click", async () => {
    if (!deferred) return;
    deferred.prompt();
    const { outcome } = await deferred.userChoice;
    deferred = null;
    btn.style.display = "none";
    if (outcome === "accepted" && typeof showSnackbar === "function") {
      showSnackbar("\u2713 Zainstalowano \u2014 NotNow otwiera si\u0119 sam");
    }
  });

  window.addEventListener("appinstalled", () => { btn.style.display = "none"; });
})();

/* DEBUG: tymczasowe pomiary viewportu */
setTimeout(() => {
  const d = document.getElementById("date");
  if (d) d.textContent = "w=" + window.innerWidth
    + " dpr=" + window.devicePixelRatio
    + " coarse=" + matchMedia("(pointer: coarse)").matches
    + " mm600=" + matchMedia("(max-width: 600px)").matches;
}, 1500);