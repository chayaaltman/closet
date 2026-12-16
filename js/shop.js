(function () {
  const O = window.OPTIONS;
  const T = {
    he: {
      pickupFrom: "איסוף מ:", pickupPlaces: "תל מונד או טלביה, ירושלים",
      search: "חיפוש...", filters: "סינון", sortNew: "חדש ביותר", sortPriceAsc: "מחיר: מהזול", sortPriceDesc: "מחיר: מהיקר",
      price: "מחיר", min: "מ-", max: "עד", hideSold: "הסתר פריטים שנמכרו", clear: "נקה הכל",
      show: n => n === 1 ? "הצג פריט אחד" : `הצג ${n} פריטים`, count: n => n === 1 ? "פריט אחד" : `${n} פריטים`,
      empty: "לא נמצאו פריטים. נסו לשנות את הסינון.", noItems: "עוד אין פריטים — בקרוב!",
      category: "סוג", size: "מידה", condition: "מצב", style: "סגנון", length: "אורך", season: "עונה", store: "חנות", pickup: "איסוף",
      sold: "נמכר", wa: "שלחו הודעה בוואטסאפ", waMsg: (t, p, url) => `היי! אני מתעניינת ב"${t}" (${p}) שראיתי באתר: ${url}`,
      copy: "העתק קישור לפריט", copied: "הקישור הועתק ✓", footer: "לשאלות ולשריון פריט — שלחו הודעה בוואטסאפ 💬", noWa: "מספר וואטסאפ עוד לא הוגדר",
      lang: "English"
    },
    en: {
      pickupFrom: "Pickup from:", pickupPlaces: "Tel Mond or Talbiya, Jerusalem",
      search: "Search...", filters: "Filters", sortNew: "Newest", sortPriceAsc: "Price: low to high", sortPriceDesc: "Price: high to low",
      price: "Price", min: "Min", max: "Max", hideSold: "Hide sold items", clear: "Clear all",
      show: n => n === 1 ? "Show 1 item" : `Show ${n} items`, count: n => n === 1 ? "1 item" : `${n} items`,
      empty: "No items match. Try changing the filters.", noItems: "No items yet — coming soon!",
      category: "Type", size: "Size", condition: "Condition", style: "Style", length: "Length", season: "Season", store: "Store", pickup: "Pickup",
      sold: "SOLD OUT", wa: "Message on WhatsApp", waMsg: (t, p, url) => `Hi! I'm interested in "${t}" (${p}) from your site: ${url}`,
      copy: "Copy link to this item", copied: "Link copied ✓", footer: "Questions or want to reserve something? Message on WhatsApp 💬", noWa: "WhatsApp number not set yet",
      lang: "עברית"
    }
  };

  const FILTER_KEYS = ["category", "size", "condition", "style", "length", "season", "pickup"];
  let lang = localStorage.getItem("shopLang") || "he";
  let items = [], settings = {};
  const state = { q: "", sort: "new", min: "", max: "", hideSold: false, sel: {} };
  FILTER_KEYS.forEach(k => state.sel[k] = new Set());

  const $ = s => document.querySelector(s);
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const t = k => T[lang][k];
  const label = (group, key) => (O[group] && O[group][key]) ? O[group][key][lang] : key;
  const money = p => `${settings.currency || "₪"}${Number(p).toLocaleString()}`;
  const asList = v => Array.isArray(v) ? v : (v ? [v] : []);
  const title = it => (lang === "en" && it.titleEn) ? it.titleEn : (it.title || it.titleEn || "");

  // ---------- load ----------
  async function load() {
    const bust = "?v=" + Date.now();
    const [s, i] = await Promise.all([
      fetch("data/settings.json" + bust).then(r => r.json()).catch(() => ({})),
      fetch("data/items.json" + bust).then(r => r.json()).catch(() => [])
    ]);
    settings = s; items = i;
    applyLang();
    openFromHash();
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
    $("#tagline").textContent = (lang === "he" ? settings.taglineHe : settings.tagline) || settings.tagline || "";
    buildFilterGroups();
    render();
  }
  $("#langBtn").onclick = () => { lang = lang === "he" ? "en" : "he"; localStorage.setItem("shopLang", lang); applyLang(); };

  // ---------- filters ----------
  function valuesFor(key) {
    // only offer options that actually appear in the items shown
    const pool = items.filter(it => !(state.hideSold && it.sold));
    if (key === "size") {
      const sizes = [...new Set(pool.flatMap(it => asList(it.size).map(s => String(s).trim().toUpperCase())).filter(Boolean))];
      return sizes.sort((a, b) => sizeRank(a) - sizeRank(b) || a.localeCompare(b, undefined, { numeric: true })).map(v => [v, v]);
    }
    const used = new Set(pool.flatMap(it => asList(it[key])));
    return Object.keys(O[key]).filter(k => used.has(k)).map(k => [k, label(key, k)]);
  }
  function sizeRank(s) {
    const order = ["XXS", "XS", "S", "M", "L", "XL", "XXL", "XXXL"];
    const i = order.indexOf(s); return i === -1 ? 100 : i;
  }
  function buildFilterGroups() {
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
        b.onclick = () => { state.sel[key].has(v) ? state.sel[key].delete(v) : state.sel[key].add(v); b.classList.toggle("on"); render(); };
        chips.appendChild(b);
      });
      box.appendChild(g);
    });
  }
  function matches(it) {
    if (state.hideSold && it.sold) return false;
    for (const key of FILTER_KEYS) {
      const sel = state.sel[key]; if (!sel.size) continue;
      const vals = key === "size" ? asList(it.size).map(s => String(s).trim().toUpperCase()) : asList(it[key]);
      if (!vals.some(v => sel.has(v))) return false;
    }
    const p = Number(it.price);
    if (state.min !== "" && p < Number(state.min)) return false;
    if (state.max !== "" && p > Number(state.max)) return false;
    if (state.q) {
      const hay = [it.title, it.titleEn, it.store, it.notes, ...asList(it.size), ...FILTER_KEYS.flatMap(k => asList(it[k]).map(v => O[k] && O[k][v] ? O[k][v].he + " " + O[k][v].en : v))].join(" ").toLowerCase();
      if (!state.q.toLowerCase().split(/\s+/).every(w => hay.includes(w))) return false;
    }
    return true;
  }
  function activeFilterCount() {
    return FILTER_KEYS.reduce((n, k) => n + state.sel[k].size, 0) + (state.min !== "" ? 1 : 0) + (state.max !== "" ? 1 : 0) + (state.hideSold ? 1 : 0);
  }

  const soldStamp = big => `<div class="sold-overlay${big ? " big" : ""}"><span>${esc(t("sold"))}</span></div>`;

  // ---------- render grid ----------
  function render() {
    let list = items.filter(matches);
    // items still for sale always come first; sold ones stay visible at the end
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
    list.forEach(it => {
      const card = document.createElement("button");
      card.type = "button"; card.className = "card";
      const img = (it.photos && it.photos[0]) ? `<img src="${esc(it.photos[0])}" alt="${esc(title(it))}" loading="lazy">` : "";
      const tag = it.condition === "new_with_tag" ? `<span class="tag new">${esc(label("condition", it.condition))}</span>`
        : it.condition ? `<span class="tag">${esc(label("condition", it.condition))}</span>` : "";
      const sz = asList(it.size).join(" / ");
      const meta = [sz && `${esc(t("size"))} <bdi>${esc(sz)}</bdi>`, it.store && `<bdi>${esc(it.store)}</bdi>`].filter(Boolean).join(" · ");
      card.innerHTML = `<div class="ph">${img}${tag}${it.sold ? soldStamp() : ""}</div>
        <div class="info"><p class="title">${esc(title(it))}</p><p class="meta">${meta}</p><div class="price">${money(it.price)}</div></div>`;
      card.onclick = () => openItem(it);
      grid.appendChild(card);
    });
  }

  // ---------- item dialog ----------
  const dlg = $("#itemDialog");
  function itemUrl(it) { return location.origin + location.pathname + "#item=" + encodeURIComponent(it.id); }
  function openItem(it) {
    const photos = it.photos || [];
    const rows = [
      ["category", asList(it.category).map(v => label("category", v)).join(", ")],
      ["size", asList(it.size).join(" / ")],
      ["condition", it.condition && label("condition", it.condition)],
      ["store", it.store],
      ["style", asList(it.style).map(v => label("style", v)).join(", ")],
      ["length", asList(it.length).filter(v => v !== "na").map(v => label("length", v)).join(", ")],
      ["season", asList(it.season).map(v => label("season", v)).join(", ")],
      ["pickup", asList(it.pickup).map(v => label("pickup", v)).join(" / ")]
    ].filter(r => r[1]);
    const num = String(settings.whatsapp || "").replace(/\D/g, "").replace(/^0/, "972");
    const msg = t("waMsg")(title(it), money(it.price), itemUrl(it));
    const wa = num ? `<a class="btn wa" href="https://wa.me/${num}?text=${encodeURIComponent(msg)}" target="_blank" rel="noopener">💬 ${esc(t("wa"))}</a>`
      : `<p class="pickup-note">${esc(t("noWa"))}</p>`;
    $("#itemBody").innerHTML = `
      ${photos.length ? `<div class="gallery-wrap"><div class="gallery">${photos.map(p => `<img src="${esc(p)}" alt="">`).join("")}</div>${it.sold ? soldStamp(true) : ""}</div>
        ${photos.length > 1 ? `<div class="dots">${photos.map((_, i) => `<span class="${i ? "" : "on"}"></span>`).join("")}</div>` : ""}` : ""}
      <div class="item-info">
        <h2>${esc(title(it))}</h2>
        <div class="price">${money(it.price)} ${it.sold ? `<span class="sold-pill">${esc(t("sold"))}</span>` : ""}</div>
        <dl class="details">${rows.map(([k, v]) => `<dt>${esc(t(k))}</dt><dd>${esc(v)}</dd>`).join("")}</dl>
        ${it.notes ? `<p class="notes" dir="auto">${esc(it.notes)}</p>` : ""}
        ${it.sold ? "" : wa}
        <div class="share-row"><button type="button" id="copyLink">${esc(t("copy"))}</button></div>
      </div>`;
    const gal = dlg.querySelector(".gallery"), dots = dlg.querySelectorAll(".dots span");
    if (gal && dots.length) gal.addEventListener("scroll", () => {
      const i = Math.round(gal.scrollLeft / gal.clientWidth);
      dots.forEach((d, j) => d.classList.toggle("on", i === j));
    });
    $("#copyLink").onclick = async e => {
      try { await navigator.clipboard.writeText(itemUrl(it)); e.target.textContent = t("copied"); } catch { prompt("", itemUrl(it)); }
    };
    history.replaceState(null, "", "#item=" + encodeURIComponent(it.id));
    if (!dlg.open) dlg.showModal();
    dlg.scrollTop = 0;
  }
  function closeItem() { dlg.close(); }
  dlg.addEventListener("close", () => history.replaceState(null, "", location.pathname + location.search));
  dlg.querySelector(".close-dialog").onclick = closeItem;
  dlg.addEventListener("click", e => { if (e.target === dlg) closeItem(); });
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
  $("#clearFilters").onclick = () => {
    FILTER_KEYS.forEach(k => state.sel[k].clear());
    state.min = state.max = ""; state.hideSold = false;
    $("#priceMin").value = $("#priceMax").value = ""; $("#hideSold").checked = false;
    buildFilterGroups(); render();
  };

  load();
})();
