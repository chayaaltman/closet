(function () {
  // Where the shop lives on GitHub. Every save becomes one commit to this repo,
  // and GitHub Pages republishes the shop about a minute later.
  const OWNER = "chayaaltman", REPO = "closet", BRANCH = "main";
  const API = `https://api.github.com/repos/${OWNER}/${REPO}`;
  const RAW = `https://raw.githubusercontent.com/${OWNER}/${REPO}/${BRANCH}/`;
  const SHOP_URL = `https://${OWNER}.github.io/${REPO}/`;
  const O = window.OPTIONS;

  const $ = s => document.querySelector(s);
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const asList = v => Array.isArray(v) ? v : (v ? [v] : []);
  let token = localStorage.getItem("closetToken") || "";
  let items = [], settings = {};

  // ---------- GitHub helpers ----------
  async function gh(path, opts = {}) {
    const r = await fetch(path.startsWith("http") ? path : API + path, {
      ...opts,
      headers: { Authorization: `Bearer ${token}`, Accept: "application/vnd.github+json", ...(opts.headers || {}) },
      cache: "no-store"
    });
    if (!r.ok) {
      let msg = `${r.status}`;
      try { msg += " " + (await r.json()).message; } catch {}
      const e = new Error(msg); e.status = r.status; throw e;
    }
    return r.status === 204 ? null : r.json();
  }
  async function readJson(path, fallback) {
    try {
      const r = await gh(`/contents/${path}?ref=${BRANCH}`);
      const bytes = Uint8Array.from(atob(r.content.replace(/\n/g, "")), c => c.charCodeAt(0));
      return JSON.parse(new TextDecoder().decode(bytes));
    } catch (e) { if (e.status === 404) return fallback; throw e; }
  }
  const textToB64 = s => { const b = new TextEncoder().encode(s); let bin = ""; b.forEach(x => bin += String.fromCharCode(x)); return btoa(bin); };
  const blobToB64 = blob => new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => res(fr.result.split(",")[1]); fr.onerror = rej; fr.readAsDataURL(blob); });

  // One commit with several file changes. files: [{path, b64}] ; deletes: [path]
  async function commit(message, files, deletes = []) {
    const ref = await gh(`/git/ref/heads/${BRANCH}`);
    const parent = await gh(`/git/commits/${ref.object.sha}`);
    const tree = [];
    for (const f of files) {
      const blob = await gh(`/git/blobs`, { method: "POST", body: JSON.stringify({ content: f.b64, encoding: "base64" }) });
      tree.push({ path: f.path, mode: "100644", type: "blob", sha: blob.sha });
    }
    deletes.forEach(p => tree.push({ path: p, mode: "100644", type: "blob", sha: null }));
    const newTree = await gh(`/git/trees`, { method: "POST", body: JSON.stringify({ base_tree: parent.tree.sha, tree }) });
    const c = await gh(`/git/commits`, { method: "POST", body: JSON.stringify({ message, tree: newTree.sha, parents: [ref.object.sha] }) });
    await gh(`/git/refs/heads/${BRANCH}`, { method: "PATCH", body: JSON.stringify({ sha: c.sha }) });
  }
  const itemsFile = () => ({ path: "data/items.json", b64: textToB64(JSON.stringify(items, null, 2) + "\n") });

  // ---------- status ----------
  let statusTimer;
  function status(msg, kind = "") {
    const s = $("#status"); s.hidden = false; s.className = "status " + kind; s.textContent = msg;
    clearTimeout(statusTimer);
    if (kind === "ok") statusTimer = setTimeout(() => s.hidden = true, 8000);
  }

  // ---------- login ----------
  $("#repoName").textContent = `${OWNER}/${REPO}`;
  async function start() {
    if (!token) { $("#login").hidden = false; $("#app").hidden = true; return; }
    try {
      [items, settings] = await Promise.all([readJson("data/items.json", []), readJson("data/settings.json", {})]);
      const repo = await gh("");
      if (!repo.permissions || !repo.permissions.push) throw Object.assign(new Error("This key can't edit the shop (needs Contents: Read and write)."), { status: 403 });
      $("#login").hidden = true; $("#app").hidden = false;
      renderList();
    } catch (e) {
      if (e.status === 401 || e.status === 403 || e.status === 404) {
        localStorage.removeItem("closetToken"); token = "";
        $("#login").hidden = false; $("#app").hidden = true;
        $("#loginErr").textContent = e.status === 401 ? "That key didn't work. Check you copied all of it." : e.message;
      } else { $("#app").hidden = false; status("Couldn't load: " + e.message, "bad"); }
    }
  }
  $("#loginBtn").onclick = () => {
    token = $("#tokenInput").value.trim();
    if (!token) return;
    localStorage.setItem("closetToken", token); $("#tokenInput").value = ""; $("#loginErr").textContent = "";
    start();
  };
  $("#logoutBtn").onclick = () => { if (confirm("Sign out on this device?")) { localStorage.removeItem("closetToken"); token = ""; start(); } };
  $("#shareBtn").onclick = async () => {
    try { await navigator.clipboard.writeText(SHOP_URL); status("Shop link copied: " + SHOP_URL, "ok"); } catch { prompt("Shop link:", SHOP_URL); }
  };

  // ---------- list ----------
  const imgSrc = p => /^(blob:|https?:)/.test(p) ? p : RAW + p;
  function renderList() {
    const box = $("#list");
    if (!items.length) { box.innerHTML = `<p class="empty-admin">No items yet. Tap "Add an item" to put your first piece in the shop.</p>`; return; }
    const sorted = [...items].sort((a, b) => (a.sold - b.sold) || String(b.created).localeCompare(String(a.created)));
    box.innerHTML = "";
    sorted.forEach(it => {
      const row = document.createElement("div");
      row.className = "row" + (it.sold ? " sold" : "");
      const cond = it.condition && O.condition[it.condition] ? O.condition[it.condition].en : "";
      row.innerHTML = `${it.photos && it.photos[0] ? `<img src="${esc(imgSrc(it.photos[0]))}" alt="">` : `<div class="noimg"></div>`}
        <div class="txt"><b>${esc(it.title || it.titleEn)}</b>
          <small>₪${esc(it.price)} · ${esc(asList(it.size).join("/") || "no size")} · ${esc(cond)}${it.sold ? " · SOLD" : ""}</small></div>
        <div class="row-actions">
          <button class="btn ghost" data-a="edit">Edit</button>
          <button class="btn ghost" data-a="sold">${it.sold ? "Back on sale" : "Mark sold"}</button>
          <button class="btn ghost" data-a="del">Delete</button>
        </div>`;
      row.querySelector('[data-a=edit]').onclick = () => openForm(it);
      row.querySelector('[data-a=sold]').onclick = () => toggleSold(it);
      row.querySelector('[data-a=del]').onclick = () => removeItem(it);
      box.appendChild(row);
    });
  }

  async function guarded(label, fn) {
    status(label + "…");
    const backup = JSON.parse(JSON.stringify(items));
    try { await fn(); renderList(); status("Saved ✓  The shop updates in about a minute.", "ok"); return true; }
    catch (e) { items = backup; renderList(); status("Didn't save: " + e.message + ". Try again.", "bad"); return false; }
  }
  function toggleSold(it) {
    return guarded(it.sold ? "Putting back on sale" : "Marking sold", async () => {
      it.sold = !it.sold;
      await commit(`${it.sold ? "Sold" : "Back on sale"}: ${it.title}`, [itemsFile()]);
    });
  }
  function removeItem(it) {
    if (!confirm(`Delete "${it.title}" and its photos from the shop? This can't be undone here.`)) return;
    return guarded("Deleting", async () => {
      items = items.filter(x => x !== it);
      await commit(`Remove: ${it.title}`, [itemsFile()], (it.photos || []).filter(p => p.startsWith("images/")));
    });
  }

  // ---------- item form ----------
  const dlg = $("#itemForm"), form = $("#form");
  let editing = null, photos = []; // photos: [{path}] existing or [{blob, url}] new
  document.querySelectorAll("[data-close]").forEach(b => b.onclick = () => b.closest("dialog").close());

  document.querySelectorAll("#form .chips").forEach(box => {
    const group = box.dataset.group, single = box.hasAttribute("data-single");
    Object.entries(O[group]).forEach(([k, l]) => {
      const b = document.createElement("button");
      b.type = "button"; b.className = "chip"; b.dataset.v = k; b.textContent = `${l.en} · ${l.he}`;
      b.onclick = () => {
        if (single) box.querySelectorAll(".chip").forEach(c => c !== b && c.classList.remove("on"));
        b.classList.toggle("on");
      };
      box.appendChild(b);
    });
  });
  const getChips = g => [...document.querySelectorAll(`#form [data-group=${g}] .chip.on`)].map(c => c.dataset.v);
  const setChips = (g, vals) => document.querySelectorAll(`#form [data-group=${g}] .chip`).forEach(c => c.classList.toggle("on", asList(vals).includes(c.dataset.v)));

  function renderPhotos() {
    const box = $("#photoBox"); box.innerHTML = "";
    photos.forEach((p, i) => {
      const d = document.createElement("div");
      d.className = "ph-item" + (i === 0 ? " cover" : "");
      d.innerHTML = `<img src="${esc(p.url || imgSrc(p.path))}" alt=""><button type="button" class="rm" title="Remove">✕</button>${i ? `<button type="button" class="star" title="Make cover">★</button>` : ""}`;
      d.querySelector(".rm").onclick = () => { photos.splice(i, 1); renderPhotos(); };
      const star = d.querySelector(".star");
      if (star) star.onclick = () => { photos.unshift(photos.splice(i, 1)[0]); renderPhotos(); };
      box.appendChild(d);
    });
  }
  // Shrink photos on the device before upload: faster for buyers, small repo.
  function shrink(file, max = 1400) {
    return new Promise((res, rej) => {
      const img = new Image(), url = URL.createObjectURL(file);
      img.onload = () => {
        const s = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement("canvas");
        c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        c.toBlob(b => b ? res(b) : rej(new Error("Couldn't read photo")), "image/jpeg", 0.82);
      };
      img.onerror = () => rej(new Error("Couldn't read " + file.name));
      img.src = url;
    });
  }
  $("#photoInput").onchange = async e => {
    for (const f of e.target.files) {
      try { const blob = await shrink(f); photos.push({ blob, url: URL.createObjectURL(blob) }); renderPhotos(); }
      catch (err) { alert(err.message); }
    }
    e.target.value = "";
  };

  const stores = () => [...new Set(items.map(i => i.store).filter(Boolean))].sort();
  function openForm(it) {
    editing = it || null;
    form.reset();
    $("#formTitle").textContent = it ? "Edit item" : "New item";
    $("#storeList").innerHTML = stores().map(s => `<option value="${esc(s)}">`).join("");
    const f = form.elements;
    f.title.value = it?.title || ""; f.titleEn.value = it?.titleEn || "";
    f.price.value = it?.price ?? ""; f.size.value = asList(it?.size).join(", ");
    f.store.value = it?.store || ""; f.notes.value = it?.notes || ""; f.sold.checked = !!it?.sold;
    ["condition", "category", "style", "length", "season"].forEach(g => setChips(g, it?.[g]));
    setChips("pickup", it ? it.pickup : ["tel_mond", "talbiya"]);
    photos = (it?.photos || []).map(path => ({ path }));
    renderPhotos();
    dlg.showModal(); dlg.scrollTop = 0;
  }
  $("#addBtn").onclick = () => openForm(null);

  form.onsubmit = async e => {
    e.preventDefault();
    const f = form.elements;
    if (!photos.length && !confirm("No photos yet. Save anyway?")) return;
    const id = editing?.id || Date.now().toString(36);
    const data = {
      id,
      title: f.title.value.trim(),
      titleEn: f.titleEn.value.trim(),
      price: Number(f.price.value),
      size: f.size.value.split(",").map(s => s.trim()).filter(Boolean),
      store: f.store.value.trim(),
      condition: getChips("condition")[0] || "",
      category: getChips("category")[0] || "",
      style: getChips("style"),
      length: getChips("length")[0] || "",
      season: getChips("season"),
      pickup: getChips("pickup"),
      notes: f.notes.value.trim(),
      sold: f.sold.checked,
      created: editing?.created || new Date().toISOString()
    };
    const saveBtn = $("#saveBtn"); saveBtn.disabled = true; saveBtn.textContent = "Saving…";
    const files = [], finalPhotos = [];
    try {
      for (const p of photos) {
        if (p.path) { finalPhotos.push(p.path); continue; }
        const path = `images/${id}-${Math.random().toString(36).slice(2, 8)}.jpg`;
        files.push({ path, b64: await blobToB64(p.blob) });
        finalPhotos.push(path);
      }
    } catch (err) { status("Couldn't read a photo: " + err.message, "bad"); saveBtn.disabled = false; saveBtn.textContent = "Save"; return; }
    data.photos = finalPhotos;
    const removed = (editing?.photos || []).filter(p => !finalPhotos.includes(p) && p.startsWith("images/"));
    const wasEditing = editing;
    dlg.close();
    await guarded(wasEditing ? "Saving changes" : "Adding to the shop", async () => {
      if (wasEditing) items[items.indexOf(wasEditing)] = data; else items.push(data);
      await commit(`${wasEditing ? "Update" : "Add"}: ${data.title}`, [...files, itemsFile()], removed);
    });
    saveBtn.disabled = false; saveBtn.textContent = "Save";
  };

  // ---------- settings ----------
  const sdlg = $("#settingsForm"), sform = $("#sform");
  $("#settingsBtn").onclick = () => {
    ["shopName", "taglineHe", "tagline", "whatsapp"].forEach(k => sform.elements[k].value = settings[k] || "");
    sdlg.showModal();
  };
  sform.onsubmit = async e => {
    e.preventDefault();
    const next = { ...settings };
    ["shopName", "taglineHe", "tagline", "whatsapp"].forEach(k => next[k] = sform.elements[k].value.trim());
    sdlg.close();
    status("Saving settings…");
    try {
      await commit("Update shop settings", [{ path: "data/settings.json", b64: textToB64(JSON.stringify(next, null, 2) + "\n") }]);
      settings = next; status("Settings saved ✓  The shop updates in about a minute.", "ok");
    } catch (err) { status("Didn't save: " + err.message, "bad"); }
  };

  start();
})();
