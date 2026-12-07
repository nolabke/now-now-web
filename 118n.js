/* i18n.js — jezyki PL/EN/DE dla NotNow www (port ustawienia jezyka z Androida) */
"use strict";
(() => {
  const DICT = {
    en: {
      "J\u0119zyk": "Language",
      "Czytaj": "Read", "Ogl\u0105daj": "Watch", "S\u0142uchaj": "Listen", "Jedz": "Eat", "Zr\u00f3b": "Do", "Inne": "Other",
      "Tytul": "Title", "Podtytul": "Subtitle", "Dodaj link": "Add link", "Notatka": "Note",
      "Kategoria": "Category", "Priorytet": "Priority",
      "\u26a1 Pilne": "\u26a1 Urgent", "\ud83d\udcaa Wysilek": "\ud83d\udcaa Effort", "\ud83c\udfaf Wplyw": "\ud83c\udfaf Impact",
      "Pora dnia": "Time of day",
      "\u2600 Rano": "\u2600 Morning", "\u2600 Po poludniu": "\u2600 Afternoon", "\u263d Wieczorem": "\u263d Evening",
      "Podzadania": "Subtasks", "Pliki": "Files", "\ud83d\udcce Dodaj plik": "\ud83d\udcce Add file", "Dodaj wiele": "Add many",
      "\ud83d\udcc5 Kalendarz": "\ud83d\udcc5 Calendar", "\ud83d\udce4 Udostepnij": "\ud83d\udce4 Share",
      "\ud83d\udccb Kopiuj": "\ud83d\udccb Copy", "\ud83d\uddd1 Usun": "\ud83d\uddd1 Delete", "Usun": "Delete",
      "Nowy wpis": "New entry", "Wpisz cos.": "Type something.", "+ Nowa kategoria": "+ New category",
      "Nowa kategoria": "New category", "Edytuj link": "Edit link",
      "\ud83d\udd17 Zapisz link": "\ud83d\udd17 Save link",
      "Anuluj": "Cancel", "Zapisz": "Save", "OK": "OK", "Zamknij": "Close",
      "Ustawienia": "Settings", "Motyw": "Theme", "Jasny": "Light", "Ciemny": "Dark", "Systemowy": "System",
      "Rozmiar czcionki": "Font size", "Maly": "Small", "Zwykly": "Normal", "Duzy": "Large", "Bardzo duzy": "Very large",
      "Migracja z Pocketa": "Migrate from Pocket", "Wybierz eksport Pocketa": "Choose Pocket export",
      "Jak wyeksportowa\u0107 dane z Pocketa?": "How to export data from Pocket?",
      "Nie udalo sie zapisac.": "Could not save.",
      "Zaloguj si\u0119": "Sign in", "Utw\u00f3rz konto": "Create account", "Odblokuj": "Unlock",
      "Ustaw nowe has\u0142o": "Set new password", "Odzyskiwanie danych": "Data recovery", "Klucz naprawczy": "Recovery key",
      "Zaloguj": "Log in", "Zarejestruj": "Register", "Ustaw has\u0142o": "Set password", "Odzyskaj": "Recover",
      "Zapisa\u0142em \u2014 dalej": "Saved \u2014 continue",
      "Nie mam konta": "No account yet", "Mam ju\u017c konto": "I have an account",
      "To nie ja \u2014 wyloguj": "Not me \u2014 sign out", "Nie pami\u0119tam has\u0142a": "Forgot password",
      "Konto": "Account", "Synchronizuj teraz": "Sync now", "Zmie\u0144 has\u0142o": "Change password", "Wyloguj": "Sign out",
      "\u2713 zsynchronizowano": "\u2713 synced", "\u2713 Has\u0142o zmienione": "\u2713 Password changed",
      "Podaj adres e-mail.": "Enter your e-mail address.",
      "Has\u0142o musi mie\u0107 min. 10 znak\u00f3w.": "Password must be at least 10 characters.",
      "Has\u0142a nie s\u0105 identyczne.": "Passwords do not match.", "Z\u0142e has\u0142o.": "Wrong password."
    },
    de: {
      "J\u0119zyk": "Sprache",
      "Czytaj": "Lesen", "Ogl\u0105daj": "Ansehen", "S\u0142uchaj": "Anh\u00f6ren", "Jedz": "Essen", "Zr\u00f3b": "Erledigen", "Inne": "Sonstiges",
      "Tytul": "Titel", "Podtytul": "Untertitel", "Dodaj link": "Link hinzuf\u00fcgen", "Notatka": "Notiz",
      "Kategoria": "Kategorie", "Priorytet": "Priorit\u00e4t",
      "\u26a1 Pilne": "\u26a1 Dringend", "\ud83d\udcaa Wysilek": "\ud83d\udcaa Aufwand", "\ud83c\udfaf Wplyw": "\ud83c\udfaf Wirkung",
      "Pora dnia": "Tageszeit",
      "\u2600 Rano": "\u2600 Morgen", "\u2600 Po poludniu": "\u2600 Nachmittag", "\u263d Wieczorem": "\u263d Abend",
      "Podzadania": "Unteraufgaben", "Pliki": "Dateien", "\ud83d\udcce Dodaj plik": "\ud83d\udcce Datei hinzuf\u00fcgen", "Dodaj wiele": "Mehrere hinzuf\u00fcgen",
      "\ud83d\udcc5 Kalendarz": "\ud83d\udcc5 Kalender", "\ud83d\udce4 Udostepnij": "\ud83d\udce4 Teilen",
      "\ud83d\udccb Kopiuj": "\ud83d\udccb Kopieren", "\ud83d\uddd1 Usun": "\ud83d\uddd1 L\u00f6schen", "Usun": "L\u00f6schen",
      "Nowy wpis": "Neuer Eintrag", "Wpisz cos.": "Bitte etwas eingeben.", "+ Nowa kategoria": "+ Neue Kategorie",
      "Nowa kategoria": "Neue Kategorie", "Edytuj link": "Link bearbeiten",
      "\ud83d\udd17 Zapisz link": "\ud83d\udd17 Link merken",
      "Anuluj": "Abbrechen", "Zapisz": "Speichern", "OK": "OK", "Zamknij": "Schlie\u00dfen",
      "Ustawienia": "Einstellungen", "Motyw": "Design", "Jasny": "Hell", "Ciemny": "Dunkel", "Systemowy": "System",
      "Rozmiar czcionki": "Schriftgr\u00f6\u00dfe", "Maly": "Klein", "Zwykly": "Normal", "Duzy": "Gro\u00df", "Bardzo duzy": "Sehr gro\u00df",
      "Migracja z Pocketa": "Migration von Pocket", "Wybierz eksport Pocketa": "Pocket-Export ausw\u00e4hlen",
      "Jak wyeksportowa\u0107 dane z Pocketa?": "Wie exportiere ich Daten aus Pocket?",
      "Nie udalo sie zapisac.": "Speichern fehlgeschlagen.",
      "Zaloguj si\u0119": "Anmelden", "Utw\u00f3rz konto": "Konto erstellen", "Odblokuj": "Entsperren",
      "Ustaw nowe has\u0142o": "Neues Passwort festlegen", "Odzyskiwanie danych": "Datenwiederherstellung", "Klucz naprawczy": "Wiederherstellungsschl\u00fcssel",
      "Zaloguj": "Anmelden", "Zarejestruj": "Registrieren", "Ustaw has\u0142o": "Passwort festlegen", "Odzyskaj": "Wiederherstellen",
      "Zapisa\u0142em \u2014 dalej": "Gespeichert \u2014 weiter",
      "Nie mam konta": "Noch kein Konto", "Mam ju\u017c konto": "Ich habe ein Konto",
      "To nie ja \u2014 wyloguj": "Nicht ich \u2014 abmelden", "Nie pami\u0119tam has\u0142a": "Passwort vergessen",
      "Konto": "Konto", "Synchronizuj teraz": "Jetzt synchronisieren", "Zmie\u0144 has\u0142o": "Passwort \u00e4ndern", "Wyloguj": "Abmelden",
      "\u2713 zsynchronizowano": "\u2713 synchronisiert", "\u2713 Has\u0142o zmienione": "\u2713 Passwort ge\u00e4ndert",
      "Podaj adres e-mail.": "E-Mail-Adresse eingeben.",
      "Has\u0142o musi mie\u0107 min. 10 znak\u00f3w.": "Das Passwort muss mindestens 10 Zeichen haben.",
      "Has\u0142a nie s\u0105 identyczne.": "Passw\u00f6rter stimmen nicht \u00fcberein.", "Z\u0142e has\u0142o.": "Falsches Passwort."
    }
  };
  const PREFIX = {
    en: { "Zalogowany jako: ": "Signed in as: " },
    de: { "Zalogowany jako: ": "Angemeldet als: " }
  };
  const REV = { pl: {} };
  for (const lg of ["en", "de"]) {
    REV[lg] = {};
    for (const [k, v] of Object.entries(DICT[lg])) if (!(v in REV[lg])) REV[lg][v] = k;
    for (const [k, v] of Object.entries(PREFIX[lg])) REV[lg][v] = k;
  }

  const norm = s => s.replace(/\s+/g, " ").trim();
  let lang = "pl";
  const eff = () => {
    const saved = localStorage.getItem("nnLang") || "system";
    if (saved !== "system") return saved;
    const nav = (navigator.language || "pl").slice(0, 2).toLowerCase();
    return ["pl", "en", "de"].includes(nav) ? nav : "pl";
  };
  const dict = () => lang === "pl" ? REV.pl : DICT[lang];
  const pref = () => lang === "pl" ? {} : PREFIX[lang];

  function one(node) {
    if (node.nodeType !== 3) return;
    const raw = node.nodeValue;
    if (!raw || !raw.trim()) return;
    const p = node.parentElement;
    if (!p || p.closest("script,style,.content,.txt,.preview")) return;
    const key = norm(raw);
    const D = dict();
    if (D[key] !== undefined && D[key] !== key) {
      const out = raw.replace(key, D[key]);
      if (out !== raw) node.nodeValue = out;
      return;
    }
    for (const pk in pref()) {
      if (key.startsWith(pk)) { node.nodeValue = raw.replace(pk, pref()[pk]); return; }
    }
  }
  function tree(root) {
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    const list = [];
    while (w.nextNode()) list.push(w.currentNode);
    list.forEach(one);
    root.querySelectorAll && root.querySelectorAll("input[placeholder],textarea[placeholder]")
      .forEach(el => {
        const k = norm(el.placeholder), D = dict();
        if (D[k] !== undefined && D[k] !== k) el.placeholder = D[k];
      });
  }
  function fixDate() {
    const d = document.getElementById("date");
    if (!d) return;
    const loc = { pl: "pl-PL", en: "en-GB", de: "de-DE" }[lang] || "pl-PL";
    d.textContent = new Date().toLocaleDateString(loc, { weekday: "long", day: "numeric", month: "long" });
  }
  function refreshSeg() {
    document.querySelectorAll("#nnLangSeg button").forEach(b =>
      b.classList.toggle("on", b.dataset.lang === (localStorage.getItem("nnLang") || "system")));
  }
  function injectLangRow() {
    const dl = document.querySelector("#settingsDialog dl");
    if (!dl || document.getElementById("nnLangSeg")) return;
    const dt = document.createElement("dt"); dt.textContent = "J\u0119zyk";
    const dd = document.createElement("dd");
    const seg = document.createElement("div"); seg.className = "seg"; seg.id = "nnLangSeg";
    [["system", "System"], ["pl", "Polski"], ["en", "English"], ["de", "Deutsch"]].forEach(([v, label]) => {
      const b = document.createElement("button");
      b.dataset.lang = v; b.textContent = label;
      b.onclick = () => { localStorage.setItem("nnLang", v); apply(); };
      seg.appendChild(b);
    });
    dd.appendChild(seg); dl.appendChild(dt); dl.appendChild(dd);
    refreshSeg();
  }
  function apply() {
    lang = eff();
    tree(document.body);
    fixDate();
    refreshSeg();
    document.documentElement.lang = lang;
  }

  new MutationObserver(muts => {
    for (const m of muts) {
      if (m.type === "characterData") one(m.target);
      else for (const n of m.addedNodes) n.nodeType === 1 ? tree(n) : one(n);
    }
  }).observe(document.body, { childList: true, subtree: true, characterData: true });
// TODO:    
  const start = () => { injectLangRow(); apply(); setTimeout(fixDate, 300); };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
  else start();
})();