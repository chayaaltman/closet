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
  let token = localStorage.getItem("closetToken") || sessionStorage.getItem("closetToken") || "";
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

  const READ_ONLY_MSG = "Your GitHub key can read the shop but isn't allowed to save. On GitHub open Settings → Developer settings → Fine-grained tokens → your key → Edit, set Repository permissions → Contents to “Read and write”, and tap Update. Then sign in again.";
  const why = e => /not accessible by personal access token|^403|^404/.test(e.message) ? READ_ONLY_MSG
    : /^401/.test(e.message) ? "Your sign-in on this device has expired. Tap Sign out, sign in with your password, and save again."
    : /Failed to fetch|NetworkError|Load failed/i.test(e.message) ? "No internet connection right now. Check your connection and tap Save again."
    : e.message + ". Try again.";

  // ---------- status ----------
  let statusTimer;
  function status(msg, kind = "") {
    const s = $("#status"); s.hidden = false; s.className = "status " + kind; s.textContent = msg;
    s.scrollIntoView({ block: "nearest", behavior: "smooth" });
    clearTimeout(statusTimer);
    if (kind === "ok") statusTimer = setTimeout(() => s.hidden = true, 8000);
  }

  // ---------- password lock ----------
  // The GitHub key is stored in the repo (data/admin-lock.json) only in encrypted form,
  // locked with the owner's password (PBKDF2 + AES-GCM). Without the password it is useless.
  const LOCK_PATH = "data/admin-lock.json", ITER = 600000;
  const b64 = buf => btoa(String.fromCharCode(...new Uint8Array(buf)));
  const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  async function keyFrom(pw, salt, iter) {
    const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(pw), "PBKDF2", false, ["deriveKey"]);
    return crypto.subtle.deriveKey({ name: "PBKDF2", salt, iterations: iter, hash: "SHA-256" }, base, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
  }
  async function lockToken(tok, pw) {
    const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
    const data = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, await keyFrom(pw, salt, ITER), new TextEncoder().encode(tok));
    return { v: 1, iterations: ITER, salt: b64(salt), iv: b64(iv), data: b64(data) };
  }
  async function unlockToken(lock, pw) {
    const k = await keyFrom(pw, unb64(lock.salt), lock.iterations);
    const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: unb64(lock.iv) }, k, unb64(lock.data));
    return new TextDecoder().decode(plain);
  }
  async function fetchLock() {
    // GitHub's raw copy updates quicker than the published site, so try it first.
    for (const url of [RAW + LOCK_PATH + "?v=" + Date.now(), LOCK_PATH + "?v=" + Date.now()]) {
      try { const r = await fetch(url, { cache: "no-store" }); if (r.ok) return await r.json(); } catch {}
    }
    return null;
  }
  async function checkToken(tok) {
    if (!/^(github_pat_|ghp_|gho_)/.test(tok))
      throw new Error("That doesn't look like a GitHub key. It should start with “github_pat_”. Copy it again from GitHub (tap the copy icon next to it).");
    const h = { Authorization: `Bearer ${tok}`, Accept: "application/vnd.github+json" };
    let r;
    try { r = await fetch(API, { headers: h, cache: "no-store" }); }
    catch { throw new Error("Couldn't reach GitHub. Check your internet connection and try again."); }
    if (r.status === 401) throw new Error("GitHub says this key isn't valid. It may have been copied only partly, or deleted/expired. Make a new one and copy it with the copy icon.");
    if (!r.ok) throw new Error(`This key isn't allowed to see ${OWNER}/${REPO}. On GitHub, edit the key → Repository access → “Only select repositories” → pick ${REPO}.`);
    // The repo info shows YOUR rights, not the key's. So try a real (harmless) write:
    // an unreferenced blob doesn't change anything in the shop.
    const w = await fetch(API + "/git/blobs", { method: "POST", headers: h, body: JSON.stringify({ content: "check", encoding: "utf-8" }) });
    if (w.status === 403 || w.status === 404)
      throw new Error("This key can only read, not save. On GitHub, edit the key → Repository permissions → Contents → “Read and write”, then tap Update and try again (the same key keeps working).");
    if (!w.ok) throw new Error("GitHub refused a test save (" + w.status + "). Try again in a minute.");
  }
  const show = id => ["login", "setup", "app"].forEach(s => $("#" + s).hidden = s !== id);
  let lock = null;

  document.querySelectorAll(".show-pw").forEach(cb => cb.onchange = () =>
    cb.dataset.for.split(" ").forEach(id => $("#" + id).type = cb.checked ? "text" : "password"));

  // ---------- sign in ----------
  $("#repoName").textContent = `${OWNER}/${REPO}`;
  // A harmless write (an unreferenced blob changes nothing in the shop) shows whether the key may save.
  async function canSave() {
    if (sessionStorage.getItem("closetCanSave") === token.slice(-8)) return;
    try { await gh("/git/blobs", { method: "POST", body: JSON.stringify({ content: "check", encoding: "utf-8" }) }); }
    catch (e) { if (e.status === 403 || e.status === 404) throw Object.assign(new Error(READ_ONLY_MSG), { readOnly: true }); throw e; }
    sessionStorage.setItem("closetCanSave", token.slice(-8));
  }
  async function start() {
    if (!token) {
      lock = await fetchLock();
      show(lock ? "login" : "setup");
      $("#backToLogin").hidden = !lock;
      setTimeout(() => (lock ? $("#pwInput") : $("#tokenInput")).focus(), 50);
      return;
    }
    try {
      [items, settings] = await Promise.all([readJson("data/items.json", []), readJson("data/settings.json", {})]);
      await canSave();
      show("app");
      renderList();
    } catch (e) {
      if (e.readOnly) {
        localStorage.removeItem("closetToken"); sessionStorage.removeItem("closetToken"); token = "";
        lock = await fetchLock();
        show("setup"); $("#backToLogin").hidden = !lock;
        $("#setupErr").textContent = READ_ONLY_MSG;
        return;
      }
      if (e.status === 401 || e.status === 403 || e.status === 404) {
        localStorage.removeItem("closetToken"); sessionStorage.removeItem("closetToken"); token = "";
        await start();
        $("#loginErr").textContent = "Your saved GitHub key stopped working (maybe it expired). Tap “Forgot password? Set up again” and make a new key.";
      } else { show("app"); status("Couldn't load: " + e.message, "bad"); }
    }
  }
  function keep(tok) {
    token = tok;
    if ($("#remember").checked) localStorage.setItem("closetToken", tok); else sessionStorage.setItem("closetToken", tok);
  }
  async function doLogin() {
    const pw = $("#pwInput").value;
    if (!pw) return;
    const btn = $("#loginBtn"); btn.disabled = true; btn.textContent = "Checking…"; $("#loginErr").textContent = "";
    try {
      const tok = await unlockToken(lock, pw);
      $("#pwInput").value = ""; keep(tok); await start();
    } catch { $("#loginErr").textContent = "Wrong password. Try again."; }
    btn.disabled = false; btn.textContent = "Sign in";
  }
  $("#loginBtn").onclick = doLogin;
  $("#pwInput").onkeydown = e => { if (e.key === "Enter") doLogin(); };
  $("#resetLink").onclick = e => { e.preventDefault(); show("setup"); $("#backToLogin").hidden = false; };
  $("#backToLogin").onclick = e => { e.preventDefault(); show("login"); };

  $("#setupBtn").onclick = async () => {
    const tok = $("#tokenInput").value.replace(/\s+/g, ""), pw = $("#newPw").value, pw2 = $("#newPw2").value, err = $("#setupErr");
    err.textContent = "";
    if (!tok) return err.textContent = "Paste the GitHub key first.";
    if (pw.length < 10) return err.textContent = "Choose a password with at least 10 characters.";
    if (pw !== pw2) return err.textContent = "The two passwords don't match.";
    const btn = $("#setupBtn"); btn.disabled = true; btn.textContent = "Saving…";
    try {
      await checkToken(tok);
      token = tok;
      const newLock = await lockToken(tok, pw);
      await commit("Set admin password", [{ path: LOCK_PATH, b64: textToB64(JSON.stringify(newLock, null, 2) + "\n") }]);
      lock = newLock;
      ["tokenInput", "newPw", "newPw2"].forEach(id => $("#" + id).value = "");
      localStorage.setItem("closetToken", tok);
      await start();
      status("Password saved ✓  From now on just sign in with your password.", "ok");
    } catch (e) { token = ""; err.textContent = e.message; }
    btn.disabled = false; btn.textContent = "Save and sign in";
  };
  $("#logoutBtn").onclick = () => {
    if (!confirm("Sign out on this device?")) return;
    localStorage.removeItem("closetToken"); sessionStorage.removeItem("closetToken"); token = ""; start();
  };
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
    catch (e) { items = backup; renderList(); status("Didn't save. " + why(e), "bad"); return false; }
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
      if (l.hex) { const dot = document.createElement("span"); dot.className = "swatch"; dot.style.background = l.hex; b.prepend(dot); }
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
  function shrink(file, max = 1600) {
    return new Promise((res, rej) => {
      const img = new Image(), url = URL.createObjectURL(file);
      img.onload = () => {
        const s = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement("canvas");
        c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
        const ctx = c.getContext("2d");
        ctx.drawImage(img, 0, 0, c.width, c.height);
        // quick quality check: small source, or very dark overall
        const notes = [];
        if (Math.max(img.width, img.height) < 900) notes.push("is small, so details may look blurry");
        const probe = document.createElement("canvas"); probe.width = probe.height = 32;
        probe.getContext("2d").drawImage(c, 0, 0, 32, 32);
        const px = probe.getContext("2d").getImageData(0, 0, 32, 32).data;
        let sum = 0; for (let i = 0; i < px.length; i += 4) sum += .2126 * px[i] + .7152 * px[i + 1] + .0722 * px[i + 2];
        if (sum / (px.length / 4) < 70) notes.push("looks dark; daylight near a window shows the true colour");
        file._notes = notes;
        URL.revokeObjectURL(url);
        c.toBlob(b => b ? res(b) : rej(new Error("Couldn't read photo")), "image/jpeg", 0.82);
      };
      img.onerror = () => rej(new Error("Couldn't read " + file.name));
      img.src = url;
    });
  }
  $("#photoInput").onchange = async e => {
    for (const f of e.target.files) {
      try {
        const blob = await shrink(f); photos.push({ blob, url: URL.createObjectURL(blob) }); renderPhotos();
        if (f._notes && f._notes.length) { const w = $("#photoWarn"); w.hidden = false; w.textContent = `Photo ${photos.length} ${f._notes.join(" and ")}. You can keep it, or retake it.`; }
      }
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
    f.originalPrice.value = it?.originalPrice ?? ""; f.material.value = it?.material || "";
    f.measurements.value = it?.measurements || ""; f.flaws.value = it?.flaws || "";
    $("#photoWarn").hidden = true; formError(""); resetSaveButtons();
    ["condition", "category", "color", "style", "length", "season"].forEach(g => setChips(g, it?.[g]));
    setChips("pickup", it ? it.pickup : ["tel_mond", "talbiya"]);
    photos = (it?.photos || []).map(path => ({ path }));
    renderPhotos();
    dlg.showModal(); dlg.scrollTop = 0;
  }
  $("#addBtn").onclick = () => openForm(null);

  // show a problem inside the form, right above the Save bar, and point at the field
  function formError(msg, field) {
    const box = $("#formErr"); box.textContent = msg; box.hidden = !msg;
    if (field) { field.scrollIntoView({ block: "center", behavior: "smooth" }); field.classList.add("bad"); setTimeout(() => field.focus({ preventScroll: true }), 300); }
  }
  form.addEventListener("input", e => e.target.classList && e.target.classList.remove("bad"));
  const toNumber = v => { const n = Number(String(v).replace(/[₪\s]/g, "").replace(",", ".")); return String(v).trim() === "" ? NaN : n; };

  form.onsubmit = e => { e.preventDefault(); saveItem().catch(err => { formError("Something went wrong: " + err.message + ". Nothing was saved. Try again."); resetSaveButtons(); }); };
  function resetSaveButtons() { form.querySelectorAll("button[type=submit]").forEach(b => { b.disabled = false; b.textContent = "Save"; }); }
  async function saveItem() {
    const f = form.elements;
    formError("");
    if (!f.title.value.trim() && !f.titleEn.value.trim()) return formError("Give the item a name (Hebrew or English).", f.title);
    const price = toNumber(f.price.value);
    if (!(price >= 0)) return formError("Add a price, numbers only (for example 50 or 49.90).", f.price);
    const orig = f.originalPrice.value.trim() ? toNumber(f.originalPrice.value) : "";
    if (orig !== "" && !(orig >= 0)) return formError("“Paid new” should be a number, or leave it empty.", f.originalPrice);
    if (!photos.length && !confirm("No photos yet. Save anyway?")) return;
    const id = editing?.id || Date.now().toString(36);
    const data = {
      id,
      title: f.title.value.trim() || f.titleEn.value.trim(),
      titleEn: f.titleEn.value.trim(),
      price,
      size: f.size.value.split(",").map(s => s.trim()).filter(Boolean),
      store: f.store.value.trim(),
      originalPrice: orig,
      material: f.material.value.trim(),
      measurements: f.measurements.value.trim(),
      flaws: f.flaws.value.trim(),
      condition: getChips("condition")[0] || "",
      category: getChips("category")[0] || "",
      color: getChips("color"),
      style: getChips("style"),
      length: getChips("length")[0] || "",
      season: getChips("season"),
      pickup: getChips("pickup"),
      notes: f.notes.value.trim(),
      sold: f.sold.checked,
      created: editing?.created || new Date().toISOString()
    };
    // two Save buttons (top and bottom): lock both while saving
    const saveBtns = [...form.querySelectorAll('button[type=submit]')];
    if (saveBtns.some(b => b.disabled)) return;
    const setSaving = on => saveBtns.forEach(b => { b.disabled = on; b.textContent = on ? "Saving…" : "Save"; });
    setSaving(true);
    const files = [], finalPhotos = [];
    try {
      for (const p of photos) {
        if (p.path) { finalPhotos.push(p.path); continue; }
        const path = `images/${id}-${Math.random().toString(36).slice(2, 8)}.jpg`;
        files.push({ path, b64: await blobToB64(p.blob) });
        finalPhotos.push(path);
      }
    } catch (err) { setSaving(false); return formError("Couldn't read one of the photos (" + err.message + "). Remove it and add it again."); }
    data.photos = finalPhotos;
    const removed = (editing?.photos || []).filter(p => !finalPhotos.includes(p) && p.startsWith("images/"));
    const wasEditing = editing;
    // keep the form open until GitHub confirms, so nothing typed is lost if it fails
    const backup = items.slice();
    try {
      if (wasEditing) items[items.indexOf(wasEditing)] = data; else items.push(data);
      await commit(`${wasEditing ? "Update" : "Add"}: ${data.title}`, [...files, itemsFile()], removed);
    } catch (err) {
      items = backup; setSaving(false);
      return formError("Didn't save. " + why(err));
    }
    setSaving(false);
    dlg.close();
    renderList();
    status(wasEditing ? "Changes saved ✓  The shop updates in about a minute." : "Added to the shop ✓  It shows up in about a minute.", "ok");
  }

  // ---------- settings ----------
  const sdlg = $("#settingsForm"), sform = $("#sform");
  $("#settingsBtn").onclick = () => {
    ["shopName", "taglineHe", "tagline", "whatsapp", "goatcounter"].forEach(k => sform.elements[k].value = settings[k] || "");
    sdlg.showModal();
  };
  sform.onsubmit = async e => {
    e.preventDefault();
    const next = { ...settings };
    ["shopName", "taglineHe", "tagline", "whatsapp", "goatcounter"].forEach(k => next[k] = sform.elements[k].value.trim());
    const pw = sform.elements.newPassword.value;
    if (pw && pw.length < 10) return alert("The new password needs at least 10 characters.");
    sdlg.close();
    status("Saving settings…");
    try {
      const files = [{ path: "data/settings.json", b64: textToB64(JSON.stringify(next, null, 2) + "\n") }];
      if (pw) files.push({ path: LOCK_PATH, b64: textToB64(JSON.stringify(await lockToken(token, pw), null, 2) + "\n") });
      await commit(pw ? "Update shop settings and admin password" : "Update shop settings", files);
      sform.elements.newPassword.value = "";
      settings = next; status((pw ? "Settings and new password saved ✓" : "Settings saved ✓") + "  The shop updates in about a minute.", "ok");
    } catch (err) { status("Didn't save. " + why(err), "bad"); }
  };

  start();
})();
