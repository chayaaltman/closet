// If the phone opened an old saved copy of the shop, load the newest one.
(function freshCopy() {
  const mine = (document.querySelector('script[src*="shop.js"]')?.src.match(/v=([\w]+)/) || [])[1];
  if (!mine || sessionStorage.getItem("closetFresh") === mine) return;
  fetch(location.pathname + "?nocache=" + Date.now(), { cache: "no-store" })
    .then(r => r.ok ? r.text() : "")
    .then(html => {
      const live = (html.match(/shop\.js\?v=([\w]+)/) || [])[1];
      if (live && live !== mine && sessionStorage.getItem("closetFresh") !== live) {
        sessionStorage.setItem("closetFresh", live);
        location.replace(location.pathname + "?v=" + live + location.hash);
      }
    }).catch(() => {});
})();

(function () {
  const O = window.OPTIONS;
  const T = {
    he: {
      pickupFrom: "איסוף מ", pickupPlaces: "תל מונד או טלביה, ירושלים",
      search: "חיפוש", filters: "סינון", sortNew: "חדש ביותר", sortPriceAsc: "מהזול ליקר", sortPriceDesc: "מהיקר לזול",
      price: "מחיר", min: "מ-", max: "עד", hideSold: "הסתר פריטים שנמכרו", clear: "נקה הכל", all: "הכל",
      show: n => n === 1 ? "הצג פריט אחד" : `הצג ${n} פריטים`, count: n => n === 1 ? "פריט אחד" : `${n} פריטים`,
      empty: "אין פריטים שמתאימים לסינון. נסו להסיר חלק מהבחירות.", noItems: "הארון עוד ריק. פריטים חדשים יעלו בקרוב.",
      category: "סוג", color: "צבע", size: "מידה", condition: "מצב", style: "סגנון", length: "אורך", season: "עונה", store: "חנות", pickup: "איסוף",
      material: "בד", measurements: "מידות (שטוח)", flaws: "פגמים", noFlaws: "אין פגמים ידועים", notes: "עוד פרטים", was: "מחיר מקורי",
      sold: "נמכר", wa: "שאלה על הפריט בוואטסאפ", waMsg: (t, p, url) => `היי! אני מתעניינת ב"${t}" (${p}) שראיתי באתר: ${url}`,
      share: "שליחה לחברה בוואטסאפ",
      shareMsg: (t, p, sz, url) => `תראי מה מצאתי: "${t}", ${p}${sz ? `, מידה ${sz}` : ""} 👗\n${url}`,
      copy: "העתק קישור לפריט", copied: "הקישור הועתק", footer: "רוצה לשריין פריט או לשאול על מידה? שלחי הודעה בוואטסאפ מתוך הפריט.",
      noWa: "מספר הוואטסאפ עוד לא הוגדר", lang: "English", soldNote: "הפריט הזה כבר נמכר."
    },
    en: {
      pickupFrom: "Pickup from", pickupPlaces: "Tel Mond or Talbiya, Jerusalem",
      search: "Search", filters: "Filters", sortNew: "Newest", sortPriceAsc: "Price, low to high", sortPriceDesc: "Price, high to low",
      price: "Price", min: "Min", max: "Max", hideSold: "Hide sold items", clear: "Clear all", all: "All",
      show: n => n === 1 ? "Show 1 item" : `Show ${n} items`, count: n => n === 1 ? "1 item" : `${n} items`,
      empty: "Nothing matches these filters. Try removing a few.", noItems: "The closet is empty for now. New pieces go up soon.",
      category: "Type", color: "Color", size: "Size", condition: "Condition", style: "Style", length: "Length", season: "Season", store: "Store", pickup: "Pickup",
      material: "Fabric", measurements: "Measurements (flat)", flaws: "Flaws", noFlaws: "No known flaws", notes: "More details", was: "Original price",
      sold: "SOLD OUT", wa: "Ask about this on WhatsApp", waMsg: (t, p, url) => `Hi! I'm interested in "${t}" (${p}) from your site: ${url}`,
      share: "Send to a friend on WhatsApp",
      shareMsg: (t, p, sz, url) => `Look what I found: "${t}", ${p}${sz ? `, size ${sz}` : ""} 👗\n${url}`,
      copy: "Copy link to this item", copied: "Link copied", footer: "Want to reserve something or ask about fit? Message on WhatsApp from the item.",
      noWa: "WhatsApp number not set yet", lang: "עברית", soldNote: "This piece has sold."
    }
  };

  const FILTER_KEYS = ["category", "color", "size", "condition", "style", "length", "season", "pickup"];
  let lang = localStorage.getItem("shopLang") || "he";
  let items = [], settings = {}, firstRender = true;
  const state = { q: "", sort: "new", min: "", max: "", hideSold: false, sel: {} };
  FILTER_KEYS.forEach(k => state.sel[k] = new Set());

  const $ = s => document.querySelector(s);
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const t = k => T[lang][k];
  const label = (group, key) => (O[group] && O[group][key]) ? O[group][key][lang] : key;
  const money = p => `${settings.currency || "₪"}${Number(p).toLocaleString()}`;
  const asList = v => Array.isArray(v) ? v : (v ? [v] : []);
  const title = it => (lang === "en" && it.titleEn) ? it.titleEn : (it.title || it.titleEn || "");
  const normSize = s => String(s).trim().toUpperCase();

  // ---------- load ----------
  async function load() {
    const bust = "?v=" + Date.now();
    const [s, i] = await Promise.all([
      fetch("data/settings.json" + bust).then(r => r.json()).catch(() => ({})),
      fetch("data/items.json" + bust).then(r => r.json()).catch(() => [])
    ]);
    settings = s; items = i;
    startCounter();
    applyLang();
    openFromHash();
  }

  // ---------- visitor counter (GoatCounter: no cookies, no personal data) ----------
  // Turned on by the GoatCounter code in admin Settings. Counts shop visits,
  // and each opened item as its own page ("/item/<id>").
  let countQueue = [];
  function startCounter() {
    const code = String(settings.goatcounter || "").trim().toLowerCase()
      .replace(/^https?:\/\//, "").replace(/\.goatcounter\.com.*$/, "").replace(/[^a-z0-9-]/g, "");
    if (!code || document.querySelector("script[data-goatcounter]")) return;
    // count the page without "?v=..." version tags, so all visits land on one entry
    window.goatcounter = Object.assign(window.goatcounter || {}, { path: () => location.pathname });
    const sc = document.createElement("script");
    sc.async = true;
    sc.src = "https://gc.zgo.at/count.js";
    sc.dataset.goatcounter = `https://${code}.goatcounter.com/count`;
    sc.onload = () => { countQueue.forEach(f => f()); countQueue = []; };
    document.head.appendChild(sc);
  }
  function countItem(it) {
    const go = () => window.goatcounter && window.goatcounter.count &&
      window.goatcounter.count({ path: "/item/" + it.id, title: (it.titleEn || it.title || it.id), event: false });
    if (window.goatcounter && window.goatcounter.count) go(); else countQueue.push(go);
  }

  // ---------- language ----------
  function applyLang() {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === "he" ? "rtl" : "ltr";
    document.querySelectorAll("[data-t]").forEach(el => el.textContent = t(el.dataset.t));
    document.querySelectorAll("[data-tp]").forEach(el => el.placeholder = t(el.dataset.tp));
    $("#langBtn").textContent = t("lang");
    $("#shopName").textContent = settings.shopName || "The Closet";
    document.title = settings.shopName || "The Closet";
    $("#tagline").textContent = (lang === "he" ? settings.taglineHe : settings.tagline) || settings.tagline || settings.taglineHe || "";
    buildFilterGroups();
    render();
  }
  $("#langBtn").onclick = () => { lang = lang === "he" ? "en" : "he"; localStorage.setItem("shopLang", lang); applyLang(); };

  // ---------- filters ----------
  function valuesFor(key) {
    // offer only options that some shown item actually has
    const pool = items.filter(it => !(state.hideSold && it.sold));
    if (key === "size") {
      const sizes = [...new Set(pool.flatMap(it => asList(it.size).map(normSize)).filter(Boolean))];
      return sizes.sort((a, b) => sizeRank(a) - sizeRank(b) || a.localeCompare(b, undefined, { numeric: true })).map(v => [v, v]);
    }
    const used = new Set(pool.flatMap(it => asList(it[key])));
    return Object.keys(O[key]).filter(k => used.has(k)).map(k => [k, label(key, k)]);
  }
  function sizeRank(s) { const i = ["XXS", "XS", "S", "M", "L", "XL", "XXL", "XXXL"].indexOf(s); return i === -1 ? 100 : i; }

  function buildQuickTypes() {
    const nav = $("#quickTypes"), vals = valuesFor("category");
    nav.hidden = vals.length < 2;
    nav.innerHTML = "";
    const sel = state.sel.category;
    const mk = (text, on, fn) => { const b = document.createElement("button"); b.type = "button"; b.textContent = text; b.className = on ? "on" : ""; b.onclick = fn; nav.appendChild(b); };
    mk(t("all"), !sel.size, () => { sel.clear(); buildFilterGroups(); render(); });
    vals.forEach(([v, text]) => mk(text, sel.size === 1 && sel.has(v), () => { sel.clear(); sel.add(v); buildFilterGroups(); render(); }));
  }
  function buildFilterGroups() {
    buildQuickTypes();
    const box = $("#filterGroups"); box.innerHTML = "";
    FILTER_KEYS.forEach(key => {
      const vals = valuesFor(key);
      if (!vals.length) return;
      const g = document.createElement("div"); g.className = "filter-group";
      g.innerHTML = `<h3>${esc(t(key))}</h3><div class="chips"></div>`;
      const chips = g.querySelector(".chips");
      vals.forEach(([v, text]) => {
        const b = document.createElement("button");
        b.type = "button"; b.className = "chip" + (state.sel[key].has(v) ? " on" : ""); b.textContent = text;
        if (key === "color") { const dot = document.createElement("span"); dot.className = "swatch"; dot.style.background = O.color[v].hex; b.prepend(dot); }
        b.setAttribute("aria-pressed", state.sel[key].has(v));
        b.onclick = () => {
          state.sel[key].has(v) ? state.sel[key].delete(v) : state.sel[key].add(v);
          b.classList.toggle("on"); b.setAttribute("aria-pressed", state.sel[key].has(v));
          if (key === "category") buildQuickTypes();
          render();
        };
        chips.appendChild(b);
      });
      box.appendChild(g);
    });
  }
  function matches(it) {
    if (state.hideSold && it.sold) return false;
    for (const key of FILTER_KEYS) {
      const sel = state.sel[key]; if (!sel.size) continue;
      const vals = key === "size" ? asList(it.size).map(normSize) : asList(it[key]);
      if (!vals.some(v => sel.has(v))) return false;
    }
    const p = Number(it.price);
    if (state.min !== "" && p < Number(state.min)) return false;
    if (state.max !== "" && p > Number(state.max)) return false;
    if (state.q) {
      const hay = [it.title, it.titleEn, it.store, it.material, it.notes, ...asList(it.size),
        ...FILTER_KEYS.flatMap(k => asList(it[k]).map(v => O[k] && O[k][v] ? O[k][v].he + " " + O[k][v].en : v))].join(" ").toLowerCase();
      if (!state.q.toLowerCase().split(/\s+/).every(w => hay.includes(w))) return false;
    }
    return true;
  }
  const activeFilterCount = () => FILTER_KEYS.reduce((n, k) => n + state.sel[k].size, 0)
    + (state.min !== "" ? 1 : 0) + (state.max !== "" ? 1 : 0) + (state.hideSold ? 1 : 0);

  // ---------- pieces ----------
  const soldStamp = big => `<div class="sold-overlay${big ? " big" : ""}"><span>${esc(t("sold"))}</span></div>`;
  function hangTag(it, withSize = true) {
    const sz = asList(it.size).join(" / ");
    const was = Number(it.originalPrice) > Number(it.price) ? `<span class="was">${money(it.originalPrice)}</span>` : "";
    return `<div class="tag"><span class="p">${money(it.price)}</span>${was}${withSize && sz ? `<span class="s">${esc(t("size"))} <bdi>${esc(sz)}</bdi></span>` : ""}</div>`;
  }

  // ---------- grid ----------
  function render() {
    const list = items.filter(matches);
    // pieces still for sale first; sold ones stay visible at the end
    const by = state.sort === "priceAsc" ? (a, b) => a.price - b.price
      : state.sort === "priceDesc" ? (a, b) => b.price - a.price
      : (a, b) => String(b.created || "").localeCompare(String(a.created || ""));
    list.sort((a, b) => (!!a.sold - !!b.sold) || by(a, b));

    const n = activeFilterCount();
    $("#filterCount").hidden = !n; $("#filterCount").textContent = n;
    $("#applyFilters").textContent = t("show")(list.length);
    $("#resultCount").textContent = items.length ? t("count")(list.length) : "";
    $("#empty").hidden = !!list.length;
    $("#empty").textContent = items.length ? t("empty") : t("noItems");

    const grid = $("#grid"); grid.innerHTML = "";
    grid.classList.toggle("swing", firstRender); firstRender = false;
    list.forEach((it, i) => {
      const card = document.createElement("button");
      card.type = "button"; card.className = "card" + (it.sold ? " is-sold" : "");
      card.style.setProperty("--i", Math.min(i, 12));
      const img = (it.photos && it.photos[0]) ? `<img src="${esc(it.photos[0])}" alt="${esc(title(it))}" loading="lazy">` : "";
      const cond = it.condition && !it.sold ? `<span class="cond${it.condition === "new_with_tag" ? " new" : ""}">${esc(label("condition", it.condition))}</span>` : "";
      card.innerHTML = `<div class="ph">${img}${cond}<div class="tag-hang"><span class="string"></span>${hangTag(it)}</div>${it.sold ? soldStamp() : ""}</div>
        <p class="title">${esc(title(it))}</p>${it.store ? `<p class="sub"><bdi>${esc(it.store)}</bdi></p>` : ""}`;
      card.onclick = () => openItem(it);
      grid.appendChild(card);
    });
  }

  // ---------- item dialog ----------
  const dlg = $("#itemDialog");
  const itemUrl = it => location.origin + location.pathname + "#item=" + encodeURIComponent(it.id);
  function openItem(it) {
    if (!dlg.open || location.hash !== "#item=" + encodeURIComponent(it.id)) countItem(it);
    const photos = it.photos || [];
    const rows = [
      ["size", asList(it.size).join(" / ")],
      ["condition", it.condition && label("condition", it.condition)],
      ["color", asList(it.color).map(v => label("color", v)).join(", ")],
      ["store", it.store],
      ["material", it.material],
      ["category", asList(it.category).map(v => label("category", v)).join(", ")],
      ["style", asList(it.style).map(v => label("style", v)).join(", ")],
      ["length", asList(it.length).filter(v => v !== "na").map(v => label("length", v)).join(", ")],
      ["season", asList(it.season).map(v => label("season", v)).join(", ")],
      ["pickup", asList(it.pickup).map(v => label("pickup", v)).join(" / ")]
    ].filter(r => r[1]);
    const blocks = [
      ["measurements", it.measurements],
      ["flaws", it.flaws || (it.condition && it.condition !== "good" ? t("noFlaws") : "")],
      ["notes", it.notes]
    ].filter(b => b[1]);
    const num = String(settings.whatsapp || "").replace(/\D/g, "").replace(/^0/, "972");
    const msg = t("waMsg")(title(it), money(it.price), itemUrl(it));
    const action = it.sold ? `<p class="pickup-note">${esc(t("soldNote"))}</p>`
      : num ? `<a class="btn wa" href="https://wa.me/${num}?text=${encodeURIComponent(msg)}" target="_blank" rel="noopener">${esc(t("wa"))}</a>`
      : `<p class="pickup-note">${esc(t("noWa"))}</p>`;
    $("#itemBody").innerHTML = `
      ${photos.length ? `<div class="gallery-wrap"><div class="gallery">${photos.map(p => `<img src="${esc(p)}" alt="">`).join("")}</div>${it.sold ? soldStamp(true) : ""}</div>
        ${photos.length > 1 ? `<div class="dots">${photos.map((_, i) => `<span class="${i ? "" : "on"}"></span>`).join("")}</div>` : ""}` : ""}
      <div class="item-info">
        <div class="item-head"><h2 dir="auto">${esc(title(it))}</h2>${hangTag(it, false)}</div>
        <div class="item-actions">${action}
          ${it.sold ? "" : `<a class="btn ghost share-wa" href="https://wa.me/?text=${encodeURIComponent(t("shareMsg")(title(it), money(it.price), asList(it.size).join(" / "), itemUrl(it)))}" target="_blank" rel="noopener">${esc(t("share"))}</a>`}
          <div class="share-row"><button type="button" id="copyLink">${esc(t("copy"))}</button></div>
        </div>
        <dl class="details">${rows.map(([k, v]) => `<dt>${esc(t(k))}</dt><dd><bdi>${esc(v)}</bdi></dd>`).join("")}</dl>
        ${blocks.map(([k, v]) => `<div class="block"><h3>${esc(t(k))}</h3><p dir="auto">${esc(v)}</p></div>`).join("")}
      </div>`;
    const gal = dlg.querySelector(".gallery"), dots = dlg.querySelectorAll(".dots span");
    if (gal && dots.length) gal.addEventListener("scroll", () => {
      const i = Math.round(gal.scrollLeft / gal.clientWidth);
      dots.forEach((d, j) => d.classList.toggle("on", i === j));
    });
    $("#copyLink").onclick = async e => {
      try { await navigator.clipboard.writeText(itemUrl(it)); e.target.textContent = t("copied"); } catch { prompt("", itemUrl(it)); }
    };
    const hash = "#item=" + encodeURIComponent(it.id);
    // only add a history step when opened from the shop, so a shared link never "backs" out of the site
    if (location.hash !== hash) history.pushState({ item: 1 }, "", hash);
    if (!dlg.open) dlg.showModal();
    dlg.scrollTop = 0;
  }
  // phone back button / swipe back closes the item instead of leaving the shop
  dlg.addEventListener("close", () => {
    if (!location.hash.includes("item=")) return;
    if (history.state && history.state.item) history.back();
    else history.replaceState(null, "", location.pathname + location.search);
  });
  window.addEventListener("popstate", () => { if (dlg.open && !location.hash.includes("item=")) dlg.close(); });
  dlg.querySelector(".close-dialog").onclick = () => dlg.close();
  dlg.addEventListener("click", e => { if (e.target === dlg) dlg.close(); });
  function openFromHash() {
    const m = location.hash.match(/item=([^&]+)/);
    if (!m) return;
    const it = items.find(x => String(x.id) === decodeURIComponent(m[1]));
    if (it) openItem(it);
  }
  window.addEventListener("hashchange", openFromHash);

  // ---------- controls ----------
  $("#search").oninput = e => { state.q = e.target.value.trim(); render(); };
  $("#sort").onchange = e => { state.sort = e.target.value; render(); };
  $("#priceMin").oninput = e => { state.min = e.target.value; render(); };
  $("#priceMax").oninput = e => { state.max = e.target.value; render(); };
  $("#hideSold").onchange = e => { state.hideSold = e.target.checked; buildFilterGroups(); render(); };
  const drawer = $("#filters");
  $("#filterBtn").onclick = () => { drawer.hidden = false; };
  $("#closeFilters").onclick = $("#applyFilters").onclick = () => { drawer.hidden = true; };
  drawer.addEventListener("click", e => { if (e.target === drawer) drawer.hidden = true; });
  document.addEventListener("keydown", e => { if (e.key === "Escape" && !drawer.hidden) drawer.hidden = true; });
  $("#clearFilters").onclick = () => {
    FILTER_KEYS.forEach(k => state.sel[k].clear());
    state.min = state.max = ""; state.hideSold = false;
    $("#priceMin").value = $("#priceMax").value = ""; $("#hideSold").checked = false;
    buildFilterGroups(); render();
  };

  load();
})();
