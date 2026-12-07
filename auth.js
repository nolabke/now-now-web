"use strict";

/* ============ Konfiguracja Supabase ============
   Anon key jest jawny z założenia — dane chroni RLS (auth.uid = user_key)
   oraz szyfrowanie E2E. Nigdy nie wklejaj tu klucza service_role/secret. */
const SUPABASE_URL = "https://ckhqpnuedblhbdquhyaj.supabase.co";
const SUPABASE_ANON_KEY = "sb_publishable_2t-ZcxZX2UQkicpF_Ig7Sw_HgUV0p5j";

/* ============ Kryptografia (WebCrypto) ============ */

const enc = new TextEncoder(), dec = new TextDecoder();
const NN_ITER = 310000;

async function deriveKey(password, salt) {
  const base = await crypto.subtle.importKey("raw", enc.encode(password), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", salt, iterations: NN_ITER, hash: "SHA-256" },
    base, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]
  );
}
async function deriveKeyFor(uid, secret, purpose) {
  const salt = new Uint8Array(await crypto.subtle.digest(
    "SHA-256", enc.encode("notnow-v1:" + purpose + ":" + uid)
  ));
  return deriveKey(secret, salt);
}
async function aesEnc(key, plaintext) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, plaintext);
  const out = new Uint8Array(iv.length + ct.byteLength);
  out.set(iv); out.set(new Uint8Array(ct), iv.length);
  return out;
}
async function aesDec(key, packed) {
  const iv = packed.slice(0, 12), ct = packed.slice(12);
  return new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv }, key, ct));
}
const b64 = {
  e: u8 => btoa(String.fromCharCode(...u8)),
  d: s => Uint8Array.from(atob(s), c => c.charCodeAt(0))
};

/* DEK = losowy klucz danych. Szyfruje wszystko; na serwer trafia tylko
   w dwóch „kopertach": z hasła (wrapped_pw) i klucza naprawczego (wrapped_rec). */
async function newDek() {
  return crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, true, ["encrypt", "decrypt"]);
}
async function wrapDek(dek, kek) {
  const raw = await crypto.subtle.exportKey("raw", dek);
  return b64.e(await aesEnc(kek, new Uint8Array(raw)));
}
async function unwrapDek(wrapped, kek) {
  const raw = await aesDec(kek, b64.d(wrapped));
  return crypto.subtle.importKey("raw", raw, "AES-GCM", true, ["encrypt", "decrypt"]);
}

const B32 = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
function newRecoveryKey() {
  const raw = crypto.getRandomValues(new Uint8Array(20));
  let bits = 0, val = 0, out = "";
  for (const b of raw) { val = (val << 8) | b; bits += 8;
    while (bits >= 5) { out += B32[(val >>> (bits - 5)) & 31]; bits -= 5; } }
  return out.match(/.{1,5}/g).join("-");
}
function normalizeRecKey(s) {
  const clean = (s || "").toUpperCase().replace(/[^A-Z2-9]/g, "");
  if (clean.length !== 32) throw new Error("Klucz naprawczy ma 32 znaki (6 grup po 5 znaków + 2).");
  return clean.match(/.{1,5}/g).join("-");
}

/* ============ Magazyn lokalny (IndexedDB) ============ */

const idb = (() => {
  let dbp;
  const open = () => dbp ||= new Promise((ok, err) => {
    const rq = indexedDB.open("notnow", 1);
    rq.onupgradeneeded = () => rq.result.createObjectStore("kv");
    rq.onsuccess = () => ok(rq.result);
    rq.onerror = () => err(rq.error);
  });
  async function tx(mode, fn) {
    const db = await open();
    return new Promise((ok, err) => {
      const t = db.transaction("kv", mode);
      const rq = fn(t.objectStore("kv"));
      t.oncomplete = () => ok(rq.result);
      t.onerror = () => err(t.error);
    });
  }
  return {
    get: k => tx("readonly", s => s.get(k)),
    set: (k, v) => tx("readwrite", s => s.put(v, k)),
    del: k => tx("readwrite", s => s.delete(k))
  };
})();

/* ============ Auth (Supabase REST) ============ */

async function authReq(path, body) {
  const res = await fetch(SUPABASE_URL + "/auth/v1" + path, {
    method: "POST",
    headers: { "apikey": SUPABASE_ANON_KEY, "Content-Type": "application/json" },
    body: JSON.stringify(body)
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.msg || data.error_description || data.error || "Błąd " + res.status);
  return data;
}
const signUp = (email, password) => authReq("/signup", { email, password });
const signIn = (email, password) => authReq("/token?grant_type=password", { email, password });

const uidFromToken = t => JSON.parse(atob(t.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))).sub;

let session = null; // { access_token, refresh_token, expires_at, uid, email }
let key = null;     // DEK
let authMode = "login";
let pendingRec = null, pendingNewPass = null;

async function setSession(data) {
  session = {
    access_token: data.access_token,
    refresh_token: data.refresh_token,
    expires_at: Date.now() + data.expires_in * 1000,
    uid: data.user.id,
    email: data.user.email || ""
  };
  await idb.set("session", session);
}
async function forgetSession() {
  try { await authReq("/logout", {}); } catch {}
  session = null; key = null;
  await idb.del("session");
}

async function ensureSession() {
  if (!session) return false;
  if (Date.now() < session.expires_at - 60000) return true;
  try {
    const d = await authReq("/token?grant_type=refresh_token", { refresh_token: session.refresh_token });
    await setSession(d);
    return true;
  } catch {
    session = null; key = null;
    await idb.del("session");
    return false;
  }
}

/* ============ Koperty klucza (tabela keys) ============ */

function hdrs() {
  return {
    "apikey": SUPABASE_ANON_KEY,
    "Authorization": "Bearer " + session.access_token,
    "Content-Type": "application/json",
    "Prefer": "resolution=merge-duplicates"
  };
}
async function fetchKeysRow() {
  const res = await fetch(SUPABASE_URL + "/rest/v1/keys?user_key=eq." + encodeURIComponent(session.uid), { headers: hdrs() });
  if (!res.ok) throw new Error("Błąd " + res.status);
  const rows = await res.json();
  if (!rows.length) {
    const err = new Error("Brak danych klucza na serwerze — zarejestruj konto.");
    err.noKeys = true;
    throw err;
  }
  return rows[0];
}
async function saveWrappedPw(wrappedPw) {
  const res = await fetch(SUPABASE_URL + "/rest/v1/keys?user_key=eq." + encodeURIComponent(session.uid), {
    method: "PATCH", headers: hdrs(),
    body: JSON.stringify({ wrapped_pw: wrappedPw, updated_at: new Date().toISOString() })
  });
  if (!res.ok) throw new Error("Błąd " + res.status);
}

/* ============ Vault (cały store + prefs jako jeden zaszyfrowany blob) ============ */

async function vaultRead() {
  const raw = await idb.get("notnow:" + session.uid);
  if (!raw) return null;
  try { return JSON.parse(dec.decode(await aesDec(key, b64.d(raw)))); }
  catch { return null; }
}
async function vaultWrite(obj) {
  const packed = await aesEnc(key, enc.encode(JSON.stringify(obj)));
  await idb.set("notnow:" + session.uid, b64.e(packed));
}

let saveChain = Promise.resolve();
let pushTimer = null;

/* Wołane z app.js przy każdej zmianie danych (save()). */
function queueVaultSave() {
  if (!key || !session) return;
  saveChain = saveChain.then(() => vaultWrite({ store, prefs })).catch(() => {});
  schedulePush();
}
function schedulePush() {
  if (!session || !key) return;
  clearTimeout(pushTimer);
  pushTimer = setTimeout(() => pushState().catch(() => {}), 2000);
}

/* Sync: jeden wiersz stanu na użytkownika (tabela notnow_state), last-write-wins. */
async function pushState() {
  if (!session || !key) return;
  if (!await ensureSession()) return;
  const payload = await aesEnc(key, enc.encode(JSON.stringify({ store, prefs })));
  const res = await fetch(SUPABASE_URL + "/rest/v1/notnow_state", {
    method: "POST", headers: hdrs(),
    body: JSON.stringify([{ user_key: session.uid, payload: b64.e(payload), updated_at: new Date().toISOString() }])
  });
  if (!res.ok) throw new Error("HTTP " + res.status);
}
async function pullState() {
  if (!session || !key) return false;
  if (!await ensureSession()) return false;
  const res = await fetch(SUPABASE_URL + "/rest/v1/notnow_state?user_key=eq." + encodeURIComponent(session.uid), { headers: hdrs() });
  if (!res.ok) return false;
  const rows = await res.json();
  if (!rows.length) return false;
  const plain = JSON.parse(dec.decode(await aesDec(key, b64.d(rows[0].payload))));
  if (plain.store) Object.assign(store, plain.store);
  if (plain.prefs) Object.assign(prefs, plain.prefs);
  if (!Array.isArray(store.attachments)) store.attachments = [];
  return true;
}

/* ============ Klucz urządzenia (auto-odblokowanie bez hasła) ============ */

async function enableDeviceUnlock() {
  if (!session || !key) throw new Error("Najpierw odblokuj apkę.");
  const dk = await crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
  await idb.set("deviceKey:" + session.uid, dk);
  await idb.set("wrapped_device:" + session.uid, await wrapDek(key, dk));
}

async function forgetDeviceUnlock() {
  if (!session) return;
  await idb.del("deviceKey:" + session.uid);
  await idb.del("wrapped_device:" + session.uid);
}

async function deviceUnlockEnabled() {
  if (!session) return false;
  return !!(await idb.get("deviceKey:" + session.uid)) && !!(await idb.get("wrapped_device:" + session.uid));
}

async function tryDeviceUnlock() {
  const dk = await idb.get("deviceKey:" + session.uid);
  const wrapped = await idb.get("wrapped_device:" + session.uid);
  if (!dk || !wrapped) return false;
  try {
    key = await unwrapDek(wrapped, dk);
    await afterUnlock();
    return true;
  } catch {
    await forgetDeviceUnlock();
    return false;
  }
}

async function refreshTrustChip() {
  const btn = $id("nnTrustBtn");
  if (!btn) return;
  btn.style.display = "";
  btn.textContent = (await deviceUnlockEnabled())
    ? "\u2713 Nie pytaj o hasło — wyłącz"
    : "Nie pytaj o hasło na tym urządzeniu";
}

/* ============ Scenariusze logowania ============ */

async function registerKeys(p) {
  const dek = await newDek();
  const rec = newRecoveryKey();
  const wrappedPw = await wrapDek(dek, await deriveKeyFor(session.uid, p, "pw"));
  const wrappedRec = await wrapDek(dek, await deriveKeyFor(session.uid, rec, "rec"));
  const res = await fetch(SUPABASE_URL + "/rest/v1/keys", {
    method: "POST", headers: hdrs(),
    body: JSON.stringify([{ user_key: session.uid, wrapped_pw: wrappedPw, wrapped_rec: wrappedRec }])
  });
  if (!res.ok) throw new Error("Nie udało się zapisać kluczy (HTTP " + res.status + ").");
  await idb.set("wrapped_pw:" + session.uid, wrappedPw);
  key = dek;
  pendingRec = rec;
  setMode("recshow");
}

/* Odpakuj DEK z lokalnej koperty; gdy jej brak lub jest nieaktualna — z serwera. */
async function openWithPassword(p) {
  const kekPw = await deriveKeyFor(session.uid, p, "pw");
  const wrapped = await idb.get("wrapped_pw:" + session.uid);
  try {
    key = await unwrapDek(wrapped, kekPw);
  } catch {
    let row;
    try { row = await fetchKeysRow(); }
    catch (err) { err.noKeys = true; throw err; }
    try { key = await unwrapDek(row.wrapped_pw, kekPw); }
    catch { throw new Error("Złe hasło."); }
    await idb.set("wrapped_pw:" + session.uid, row.wrapped_pw);
  }
}

/* Wejście do apki: vault lokalny -> stan z serwera -> seed przy świeżym koncie. */
async function afterUnlock() {
  $id("authOverlay").classList.add("hidden");
  const local = await vaultRead();
  if (local && local.store) {
    Object.assign(store, local.store);
    if (local.prefs) Object.assign(prefs, local.prefs);
    if (!Array.isArray(store.attachments)) store.attachments = [];
  }
  await pullState().catch(() => false);
  if (!store.categories.length) seed();
  await vaultWrite({ store, prefs });
  applyTheme();
  rebuild();
  refreshAccountRow();
}

/* ============ Ekran logowania (wstrzykiwany, styl z zmiennych motywu) ============ */

const $id = id => document.getElementById(id);

function injectAuthUi() {
  const style = document.createElement("style");
  style.textContent = `
    #authOverlay {
      position: fixed; inset: 0; z-index: 100; overflow-y: auto;
      display: flex; justify-content: center; padding: 1rem;
      background: var(--bg); color: var(--text);
    }
    #authOverlay.hidden { display: none; }
    .nn-auth-card {
      width: min(92vw, 24rem); margin-top: 9vh; height: fit-content;
      background: var(--block); border: 1px solid var(--border-light);
      border-radius: 14px; padding: 1.4rem; box-shadow: var(--shadow);
      box-sizing: border-box;
    }
    .nn-auth-logo { font-weight: 700; font-size: 1.05rem; margin-bottom: .9rem; }
    .nn-auth-card h3 { margin: 0 0 .7rem; font-size: 1rem; }
    .nn-auth-card input {
      width: 100%; box-sizing: border-box; background: var(--bg);
      border: 1px solid var(--border); border-radius: 8px;
      padding: .55rem .7rem; font-size: .92rem; color: var(--text);
      font-family: inherit; margin-top: .5rem;
    }
    .nn-auth-card input:focus { outline: none; border-color: var(--accent); box-shadow: 0 0 0 3px var(--accent-soft); }
    .nn-row { display: flex; flex-wrap: wrap; gap: .45rem; margin-top: .8rem; }
    .nn-primary {
      background: var(--accent); border: 1px solid var(--accent); color: var(--on-accent);
      border-radius: 8px; padding: .55rem 1rem; font-size: .9rem; font-weight: 600; cursor: pointer;
    }
    .nn-primary:hover { background: var(--accent-dark); }
    .nn-ghost {
      background: none; border: none; color: var(--text-dim);
      font-size: .8rem; cursor: pointer; padding: .35rem .5rem;
    }
    .nn-ghost:hover { color: var(--text); }
    .nn-err { color: var(--danger); font-size: .8rem; margin-top: .5rem; min-height: 1.1em; }
    .nn-hint { color: var(--text-dim); font-size: .74rem; line-height: 1.5; margin: .8rem 0 0; }
    .nn-who { color: var(--text-dim); font-size: .8rem; margin: 0 0 .6rem; }
    .nn-rec input { font-weight: 600; letter-spacing: .04em; }
    .nn-rec p { color: var(--text-dim); font-size: .78rem; line-height: 1.5; margin: .7rem 0 0; }
    .hidden { display: none !important; }
  `;
  document.head.appendChild(style);

  const wrap = document.createElement("div");
  wrap.id = "authOverlay";
  wrap.innerHTML = `
    <div class="nn-auth-card">
      <div class="nn-auth-logo">NotNow</div>
      <h3 id="nnAuthTitle">Zaloguj się</h3>
      <p class="nn-who hidden" id="nnAuthWho"></p>
      <input id="nnEmail" type="email" placeholder="E-mail" autocomplete="email">
      <input id="nnPass" type="password" placeholder="Hasło (min. 10 znaków)" autocomplete="current-password">
      <input id="nnPass2" type="password" placeholder="Powtórz hasło" autocomplete="new-password" class="hidden">
      <input id="nnRecIn" type="text" placeholder="Klucz naprawczy (XXXXX-XXXXX-...)" class="hidden">

      <div id="nnRecBox" class="nn-rec hidden">
        <p>To Twój <b>klucz naprawczy</b>. Zapisz go w bezpiecznym miejscu (menedżer haseł, papier).
        Bez hasła i bez tego klucza nikt — łącznie z serwerem — nie odszyfruje Twoich danych.</p>
        <input id="nnRecKey" readonly>
      </div>

      <div class="nn-row">
        <button id="nnAuthBtn" class="nn-primary">Zaloguj</button>
        <button id="nnToggle" class="nn-ghost" style="align-self:center">Nie mam konta</button>
        <button id="nnForgot" class="nn-ghost" style="align-self:center">Nie pamiętam hasła</button>
      </div>
      <div id="nnAuthErr" class="nn-err"></div>
      <p class="nn-hint">Wpisy, kategorie i załączniki są szyfrowane w przeglądarce losowym kluczem
      chronionym Twoim hasłem. Zmiana hasła nie przelicza danych, a po zgubieniu hasła dane
      odzyskasz kluczem naprawczym.</p>
    </div>`;
  document.body.appendChild(wrap);
}

const NN_TITLES = { login: "Zaloguj się", register: "Utwórz konto", unlock: "Odblokuj", reset: "Ustaw nowe hasło", recover: "Odzyskiwanie danych", recshow: "Klucz naprawczy" };
const NN_BUTTONS = { login: "Zaloguj", register: "Zarejestruj", unlock: "Odblokuj", reset: "Ustaw hasło", recover: "Odzyskaj", recshow: "Zapisałem — dalej" };

function setMode(m) {
  authMode = m;
  const vis = (id, on) => $id(id).classList.toggle("hidden", !on);
  vis("nnEmail", m === "login" || m === "register");
  vis("nnPass", m === "login" || m === "register" || m === "unlock" || m === "reset");
  vis("nnPass2", m === "register" || m === "reset");
  vis("nnRecIn", m === "recover");
  vis("nnRecBox", m === "recshow");
  vis("nnToggle", m === "login" || m === "register" || m === "unlock");
  vis("nnForgot", m === "login");
  vis("nnAuthWho", m === "unlock");
  $id("nnAuthErr").style.color = "";
  $id("nnAuthErr").textContent = "";
  $id("nnAuthTitle").textContent = NN_TITLES[m];
  $id("nnAuthBtn").textContent = NN_BUTTONS[m];
  $id("nnToggle").textContent = m === "register" ? "Mam już konto" : m === "unlock" ? "To nie ja — wyloguj" : "Nie mam konta";
  $id("nnPass").placeholder = m === "reset" ? "Nowe hasło (min. 10 znaków)" : m === "unlock" ? "Hasło" : "Hasło (min. 10 znaków)";
  if (m === "unlock") $id("nnAuthWho").textContent = "Zalogowany jako: " + (session.email || session.uid);
  if (m === "recshow") $id("nnRecKey").value = pendingRec;
}

function wireAuthHandlers() {
  $id("nnToggle").onclick = () => {
    if (authMode === "unlock") forgetSession().then(() => setMode("login"));
    else setMode(authMode === "login" ? "register" : "login");
  };
  $id("nnForgot").onclick = async () => {
    const email = $id("nnEmail").value.trim();
    if (!email) { $id("nnAuthErr").textContent = "Najpierw wpisz adres e-mail."; return; }
    try {
      await authReq("/recover", { email });
      $id("nnAuthErr").style.color = "var(--ok)";
      $id("nnAuthErr").textContent = "Wysłaliśmy link do ustawienia nowego hasła. Sprawdź maila.";
    } catch (err) { $id("nnAuthErr").textContent = err.message; }
  };

  $id("nnAuthBtn").onclick = async () => {
    $id("nnAuthErr").style.color = "";
    $id("nnAuthErr").textContent = "";
    try {
      if (authMode === "login") {
        const email = $id("nnEmail").value.trim(), p = $id("nnPass").value;
        if (!email) throw new Error("Podaj adres e-mail.");
        if (p.length < 10) throw new Error("Hasło musi mieć min. 10 znaków.");
        await setSession(await signIn(email, p));
        try {
          await openWithPassword(p);
          await afterUnlock();
        } catch (err) {
          if (!err.noKeys) throw err;
          /* Konto istnieje, ale koperty kluczy nie zostały zapisane — tak dzieje się,
             gdy rejestracja wymagała potwierdzenia e-maila (brak sesji w chwili signUp).
             Samonaprawa: mamy w ręku sesję i hasło, więc tworzymy koperty teraz. */
          await registerKeys(p);
        }
      } else if (authMode === "register") {
        const email = $id("nnEmail").value.trim(), p = $id("nnPass").value;
        if (!email) throw new Error("Podaj adres e-mail.");
        if (p.length < 10) throw new Error("Hasło musi mieć min. 10 znaków.");
        if (p !== $id("nnPass2").value) throw new Error("Hasła nie są identyczne.");
        const data = await signUp(email, p);
        if (!data.access_token) {
          $id("nnAuthErr").textContent = "Sprawdź maila i kliknij link potwierdzający, potem się zaloguj.";
          return;
        }
        await setSession(data);
        await registerKeys(p);
      } else if (authMode === "unlock") {
        const p = $id("nnPass").value;
        if (p.length < 10) throw new Error("Hasło musi mieć min. 10 znaków.");
        try {
          await openWithPassword(p);
        } catch (err) {
          /* Sesja z linku weryfikacyjnego omija ekran logowania — tu również
             samonaprawa, gdy koperty kluczy nie zostały nigdy zapisane. */
          if (!err.noKeys) throw err;
          await registerKeys(p);
          return;
        }
        await afterUnlock();
      } else if (authMode === "reset") {
        const p = $id("nnPass").value;
        if (p.length < 10) throw new Error("Hasło musi mieć min. 10 znaków.");
        if (p !== $id("nnPass2").value) throw new Error("Hasła nie są identyczne.");
        const res = await fetch(SUPABASE_URL + "/auth/v1/user", {
          method: "PUT",
          headers: { "apikey": SUPABASE_ANON_KEY, "Authorization": "Bearer " + session.access_token, "Content-Type": "application/json" },
          body: JSON.stringify({ password: p })
        });
        if (!res.ok) throw new Error("Nie udało się ustawić hasła (HTTP " + res.status + ").");
        pendingNewPass = p;
        setMode("recover");
      } else if (authMode === "recover") {
        const rec = normalizeRecKey($id("nnRecIn").value);
        const row = await fetchKeysRow();
        key = await unwrapDek(row.wrapped_rec, await deriveKeyFor(session.uid, rec, "rec"));
        const wrappedPw = await wrapDek(key, await deriveKeyFor(session.uid, pendingNewPass, "pw"));
        await saveWrappedPw(wrappedPw);
        await idb.set("wrapped_pw:" + session.uid, wrappedPw);
        await afterUnlock();
      } else if (authMode === "recshow") {
        await afterUnlock();
      }
    } catch (err) {
      key = null;
      $id("nnAuthErr").textContent = err.message;
    }
  };
  $id("nnPass").addEventListener("keydown", e => { if (e.key === "Enter") $id("nnAuthBtn").click(); });
  $id("nnRecIn").addEventListener("keydown", e => { if (e.key === "Enter") $id("nnAuthBtn").click(); });
}

/* ============ Konto w ustawieniach ============ */

function injectAccountSettings() {
  const dl = document.querySelector("#settingsDialog dl");
  if (!dl || $id("nnAcctEmail")) return;
  const dt = document.createElement("dt");
  dt.textContent = "Konto";
  const dd = document.createElement("dd");
  dd.innerHTML = `
    <span id="nnAcctEmail" style="font-size:.84rem;word-break:break-all"></span>
    <div class="rowflex" style="margin-top:.5rem">
      <button class="chip" id="nnSyncNow">Synchronizuj teraz</button>
      <button class="chip" id="nnChPassBtn">Zmień hasło</button>
      <button class="chip" id="nnTrustBtn" style="display:none"></button>
      <button class="chip" id="nnSignOut">Wyloguj</button>
    </div>
    <div id="nnSyncMsg" class="error"></div>`;
  dl.appendChild(dt); dl.appendChild(dd);

  $id("nnSyncNow").onclick = async () => {
    const msg = $id("nnSyncMsg");
    msg.style.color = "";
    msg.textContent = "";
    try {
      const found = await pullState();
      if (found) { applyTheme(); rebuild(); }
      await pushState();
      msg.style.color = "var(--ok)";
      msg.textContent = found ? "✓ zsynchronizowano" : "✓ wysłano (na serwerze nie było wcześniejszego stanu)";
    } catch (err) { msg.textContent = "Sync nieudany: " + err.message; }
  };
    $id("nnSignOut").onclick = async () => {
    await forgetDeviceUnlock();
    await forgetSession();
    location.reload();
  };
  $id("nnTrustBtn").onclick = async () => {
    const msg = $id("nnSyncMsg");
    msg.style.color = "";
    msg.textContent = "";
    try {
      if (await deviceUnlockEnabled()) {
        await forgetDeviceUnlock();
        msg.textContent = "Hasło będzie wymagane przy każdym wejściu na tym urządzeniu.";
      } else {
        await enableDeviceUnlock();
        msg.style.color = "var(--ok)";
        msg.textContent = "\u2713 To urządzenie nie będzie pytać o hasło.";
      }
    } catch (err) { msg.textContent = "Nie udało się: " + err.message; }
    refreshTrustChip();
  };
  $id("nnChPassBtn").onclick = () => {
    $id("nnChPass1").value = ""; $id("nnChPass2").value = "";
    $id("nnChPassErr").textContent = "";
    $id("nnChPassDlg").showModal();
  };
}

function injectChPassDialog() {
  if ($id("nnChPassDlg")) return;
  const dlg = document.createElement("dialog");
  dlg.id = "nnChPassDlg";
  dlg.innerHTML = `
    <h2>Zmień hasło</h2>
    <input type="password" id="nnChPass1" placeholder="Nowe hasło (min. 10 znaków)" autocomplete="new-password">
    <input type="password" id="nnChPass2" placeholder="Powtórz nowe hasło" autocomplete="new-password" style="margin-top:.5rem">
    <p style="color:var(--text-dim);font-size:.78rem">Wpisy nie są przy tym przeliczane — zmienia się tylko „koperta” chroniąca klucz.</p>
    <div class="error" id="nnChPassErr"></div>
    <div class="btnrow">
      <button id="nnChPassCancel">Anuluj</button>
      <button class="primary" id="nnChPassOk">Zmień</button>
    </div>`;
  document.body.appendChild(dlg);
  $id("nnChPassCancel").onclick = () => dlg.close();
  $id("nnChPassOk").onclick = async () => {
    const p1 = $id("nnChPass1").value, p2 = $id("nnChPass2").value;
    const err = $id("nnChPassErr");
    err.style.color = "";
    err.textContent = "";
    try {
      if (p1.length < 10) throw new Error("Hasło musi mieć min. 10 znaków.");
      if (p1 !== p2) throw new Error("Hasła nie są identyczne.");
      const wrappedPw = await wrapDek(key, await deriveKeyFor(session.uid, p1, "pw"));
      await saveWrappedPw(wrappedPw);
      await idb.set("wrapped_pw:" + session.uid, wrappedPw);
      if (typeof showSnackbar === "function") showSnackbar("✓ Hasło zmienione");
      dlg.close();
    } catch (e) { err.textContent = e.message; }
  };
}

function refreshAccountRow() {
  if ($id("nnAcctEmail")) $id("nnAcctEmail").textContent = session ? (session.email || session.uid) : "";
  refreshTrustChip();
}

/* ============ Start ============ */

async function boot() {
  injectAuthUi();
  injectAccountSettings();
  injectChPassDialog();
  wireAuthHandlers();

  const hash = new URLSearchParams(location.hash.slice(1));
  if (hash.get("access_token")) {
    const type = hash.get("type");
    const access_token = hash.get("access_token");
    const data = {
      access_token,
      refresh_token: hash.get("refresh_token"),
      expires_in: +(hash.get("expires_in") || 3600),
      user: { id: uidFromToken(access_token), email: "" }
    };
    try {
      const u = await fetch(SUPABASE_URL + "/auth/v1/user", {
        headers: { "apikey": SUPABASE_ANON_KEY, "Authorization": "Bearer " + access_token }
      });
      if (u.ok) data.user.email = (await u.json()).email || "";
    } catch {}
    await setSession(data);
    history.replaceState(null, "", location.pathname + location.search);
    setMode(type === "recovery" ? "reset" : "unlock");
    return;
  }

    session = await idb.get("session");
  if (session && await ensureSession()) {
    if (await tryDeviceUnlock()) return;
    setMode("unlock");
  } else {
    setMode("login");
  }
}

if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
else boot();
