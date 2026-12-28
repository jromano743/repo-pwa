(() => {
  "use strict";
  const DB_NAME = "contadores-db", STORE = "counters", DB_VERSION = 1;
  const $ = id => document.getElementById(id);
  const state = { counters: [], editingId: null, pressTimer: null, longPressed: false };
  const uid = () => crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  const escapeHTML = value => String(value).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  let db;

  function openDB() {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => { if (!request.result.objectStoreNames.contains(STORE)) request.result.createObjectStore(STORE, { keyPath: "id" }); };
      request.onsuccess = () => { db = request.result; resolve(db); };
      request.onerror = () => reject(request.error);
    });
  }
  function transaction(mode, action) {
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, mode), store = tx.objectStore(STORE);
      let result;
      try { result = action(store); } catch (error) { reject(error); return; }
      tx.oncomplete = () => resolve(result);
      tx.onerror = tx.onabort = () => reject(tx.error);
    });
  }
  const saveAll = () => transaction("readwrite", store => { store.clear(); state.counters.forEach(item => store.put(item)); });
  const saveOne = item => transaction("readwrite", store => store.put(item));
  const deleteOne = id => transaction("readwrite", store => store.delete(id));
  async function load() {
    return new Promise((resolve, reject) => {
      const req = db.transaction(STORE, "readonly").objectStore(STORE).getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => reject(req.error);
    });
  }
  function formatDate(iso) {
    const date = new Date(iso);
    return new Intl.DateTimeFormat("es-AR", { dateStyle: "short", timeStyle: "short" }).format(date);
  }
  function render() {
    $("counterCount").textContent = `${state.counters.length} ${state.counters.length === 1 ? "contador" : "contadores"}`;
    $("emptyState").classList.toggle("hidden", state.counters.length > 0);
    $("counterList").innerHTML = state.counters.map(item => `
      <article class="counter-item" data-id="${escapeHTML(item.id)}" style="--counter-bg:${escapeHTML(item.color || "#ffffff")}">
        <button class="step-btn minus" type="button" data-delta="-1" aria-label="Restar uno">−</button>
        <div class="counter-center" data-center>
          <span class="counter-name">${escapeHTML(item.name)}</span>
          <span class="counter-value" data-value>${Number(item.value)}</span>
          ${item.showCreated ? `<small class="created-date">${escapeHTML(formatDate(item.createdAt))}</small>` : ""}
        </div>
        <button class="step-btn plus" type="button" data-delta="1" aria-label="Sumar uno">+</button>
      </article>`).join("");
  }
  async function changeValue(id, delta) {
    const item = state.counters.find(c => c.id === id); if (!item) return;
    item.value = (Number(item.value) || 0) + delta;
    render(); await saveOne(item);
  }
  async function addCounter() {
    const now = new Date().toISOString();
    const item = { id: uid(), name: `Contador ${state.counters.length + 1}`, value: 0, color: "#ffffff", createdAt: now, showCreated: false };
    state.counters.push(item); await saveOne(item); render(); openSettings(item.id);
  }
  function openSettings(id) {
    const item = state.counters.find(c => c.id === id); if (!item) return;
    state.editingId = id;
    $("settingsTitle").textContent = "Editar contador";
    $("counterName").value = item.name;
    $("counterColor").value = item.color || "#ffffff";
    $("colorValue").textContent = ($("counterColor").value).toUpperCase();
    $("showCreated").checked = !!item.showCreated;
    $("settingsDialog").showModal();
  }
  async function commitSettings(event) {
    event.preventDefault();
    const item = state.counters.find(c => c.id === state.editingId); if (!item) return;
    const name = $("counterName").value.trim(); if (!name) return;
    item.name = name; item.color = $("counterColor").value; item.showCreated = $("showCreated").checked;
    await saveOne(item); $("settingsDialog").close(); render();
  }
  async function removeCounter() {
    const id = state.editingId, item = state.counters.find(c => c.id === id); if (!item) return;
    if (!confirm(`¿Eliminar "${item.name}"? Esta acción no se puede deshacer.`)) return;
    state.counters = state.counters.filter(c => c.id !== id); await deleteOne(id);
    $("settingsDialog").close(); render();
  }
  function startEditingValue(center, item) {
    if (center.querySelector("input")) return;
    const value = center.querySelector("[data-value]");
    const input = document.createElement("input");
    input.className = "value-input"; input.type = "number"; input.step = "1"; input.inputMode = "numeric"; input.value = item.value;
    input.setAttribute("aria-label", `Valor de ${item.name}`);
    value.replaceWith(input); input.focus(); input.select();
    let finished = false;
    const finish = async save => {
      if (finished) return; finished = true;
      const parsed = Number(input.value);
      if (save && input.value.trim() !== "" && Number.isFinite(parsed)) { item.value = Math.trunc(parsed); await saveOne(item); }
      render();
    };
    input.addEventListener("keydown", e => { if (e.key === "Enter") finish(true); if (e.key === "Escape") finish(false); });
    input.addEventListener("blur", () => finish(true));
    input.addEventListener("click", e => e.stopPropagation());
  }
  function exportJSON() {
    const data = { app: "contadores", version: 1, exportedAt: new Date().toISOString(), counters: state.counters };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob), a = document.createElement("a");
    a.href = url; a.download = `contadores-${new Date().toISOString().slice(0,10)}.json`;
    document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
    $("dataStatus").textContent = "Exportación generada correctamente.";
  }
  async function importJSON() {
    const file = $("importFile").files[0]; if (!file) { $("dataStatus").textContent = "Seleccioná un archivo JSON."; return; }
    let data;
    try { data = JSON.parse(await file.text()); } catch { $("dataStatus").textContent = "El archivo no contiene JSON válido."; return; }
    if (!data || !Array.isArray(data.counters)) { $("dataStatus").textContent = "Formato inválido: no se encontró la lista de contadores."; return; }
    const valid = data.counters.every(c => c && typeof c.name === "string" && Number.isFinite(Number(c.value)) && typeof (c.color || "#ffffff") === "string");
    if (!valid) { $("dataStatus").textContent = "El JSON contiene contadores con datos inválidos."; return; }
    if (!confirm("La importación reemplazará todos los contadores actuales. ¿Continuar?")) return;
    state.counters = data.counters.map(c => ({
      id: String(c.id || uid()), name: c.name.slice(0,60), value: Math.trunc(Number(c.value)),
      color: /^#[0-9a-f]{6}$/i.test(c.color || "") ? c.color : "#ffffff",
      createdAt: c.createdAt && !Number.isNaN(Date.parse(c.createdAt)) ? c.createdAt : new Date().toISOString(),
      showCreated: !!c.showCreated
    }));
    await saveAll(); render(); $("importFile").value = "";
    $("dataStatus").textContent = `Importación completada: ${state.counters.length} contadores.`;
  }
  function bindEvents() {
    $("addBtn").addEventListener("click", addCounter);
    $("menuBtn").addEventListener("click", () => { $("dataStatus").textContent = ""; $("dataDialog").showModal(); });
    $("settingsForm").addEventListener("submit", commitSettings);
    $("deleteBtn").addEventListener("click", removeCounter);
    $("counterColor").addEventListener("input", () => $("colorValue").textContent = $("counterColor").value.toUpperCase());
    $("exportBtn").addEventListener("click", exportJSON);
    $("importBtn").addEventListener("click", importJSON);
    document.querySelectorAll("[data-close]").forEach(btn => btn.addEventListener("click", () => btn.closest("dialog").close()));

    $("counterList").addEventListener("click", async event => {
      const row = event.target.closest(".counter-item"); if (!row) return;
      const item = state.counters.find(c => c.id === row.dataset.id); if (!item) return;
      const delta = event.target.closest("[data-delta]");
      if (delta) { await changeValue(item.id, Number(delta.dataset.delta)); return; }
      if (event.target.closest("[data-center]")) startEditingValue(event.target.closest("[data-center]"), item);
    });
    const list = $("counterList");
    list.addEventListener("pointerdown", event => {
      const row = event.target.closest(".counter-item"); if (!row || event.target.closest("button,input")) return;
      state.longPressed = false;
      state.pressTimer = setTimeout(() => { state.longPressed = true; openSettings(row.dataset.id); }, 650);
    });
    ["pointerup","pointerleave","pointercancel","pointermove"].forEach(type => list.addEventListener(type, () => clearTimeout(state.pressTimer)));
    list.addEventListener("contextmenu", event => { const row = event.target.closest(".counter-item"); if (row) { event.preventDefault(); openSettings(row.dataset.id); } });
  }

  (async () => {
    try { await openDB(); state.counters = await load(); render(); bindEvents(); }
    catch (error) { console.error(error); alert("No se pudo iniciar el almacenamiento local. Verificá que el navegador permita IndexedDB."); }
  })();
})();