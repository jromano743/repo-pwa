(() => {
  "use strict";
  const STORAGE_KEY = "points_counter_v3";
  const LEGACY_KEY = "points_counter_v2";
  const $ = id => document.getElementById(id);
  const state = {
    tables: [], playersRegistry: [], stats: {},
    game: null, activeTableId: null, players: [],
    teams: { nosotros: 0, ellos: 0 }, teamNames: { nosotros: [], ellos: [] },
    pendingTrucoNames: [], pendingTableId: null, pendingTableName: "",
    rankingMode: "general", gameRecorded: false
  };
  const views = ["homeView", "tablesView", "gameView", "rankingView", "dataView"];
  function uid() { return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`; }
  function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
  }
  function normalizedName(name) { return String(name || "").trim().toLocaleLowerCase("es"); }
  function registerNames(names) {
    for (const raw of names || []) {
      const name = String(raw || "").trim();
      if (!name) continue;
      const key = normalizedName(name);
      if (!state.playersRegistry.some(p => normalizedName(p) === key)) state.playersRegistry.push(name);
      if (!state.stats[key]) state.stats[key] = { name, games: { loba: 0, truco: 0 }, wins: { loba: 0, truco: 0 } };
      else state.stats[key].name = state.stats[key].name || name;
    }
    state.playersRegistry.sort((a, b) => a.localeCompare(b, "es"));
    updatePlayerSuggestions();
  }
  function updatePlayerSuggestions() {
    const list = $("playerSuggestions");
    if (list) list.innerHTML = state.playersRegistry.map(name => `<option value="${escapeHTML(name)}"></option>`).join("");
  }
  function persist() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      version: 3, tables: state.tables, playersRegistry: state.playersRegistry, stats: state.stats
    }));
  }
  function load() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || localStorage.getItem(LEGACY_KEY) || "{}");
      state.tables = Array.isArray(saved.tables) ? saved.tables.filter(t => t && typeof t.name === "string" && Array.isArray(t.names)) : [];
      state.playersRegistry = Array.isArray(saved.playersRegistry) ? saved.playersRegistry.filter(n => typeof n === "string") : [];
      state.stats = saved.stats && typeof saved.stats === "object" && !Array.isArray(saved.stats) ? saved.stats : {};
      state.tables.forEach(t => { t.id = t.id || uid(); t.game = t.game === "truco" ? "truco" : "loba"; t.names = t.names.map(String); });
      state.tables.forEach(t => registerNames(t.names));
      Object.values(state.stats).forEach(s => {
        if (!s.games) s.games = { loba: 0, truco: 0 };
        if (!s.wins) s.wins = { loba: 0, truco: 0 };
        for (const g of ["loba", "truco"]) { s.games[g] = Number(s.games[g]) || 0; s.wins[g] = Number(s.wins[g]) || 0; }
      });
      persist();
    } catch (_) { state.tables = []; state.playersRegistry = []; state.stats = {}; }
  }
  function showView(id) {
    views.forEach(view => $(view).classList.toggle("hidden", view !== id));
    $("homeBtn").classList.toggle("hidden", id === "homeView");
    if (id === "homeView") renderHomeTables();
    if (id === "tablesView") { renderTables(); renderRegistry(); }
    if (id === "rankingView") renderRanking();
  }
  function allowedCounts(game) { return game === "loba" ? [2, 3, 4, 5, 6] : [2, 4, 6]; }
  function fillCountSelect(select, game, selected) {
    select.innerHTML = allowedCounts(game).map(n => `<option value="${n}" ${n === selected ? "selected" : ""}>${n} jugadores</option>`).join("");
  }
  function gameLabel(game) { return game === "truco" ? "Truco" : "Loba"; }
  function renderNameFields(container, count, names = []) {
    container.innerHTML = Array.from({ length: count }, (_, i) => `
      <label class="player-name-field"><span>Jugador ${i + 1}</span>
      <input data-player-name="${i}" list="playerSuggestions" maxlength="32" autocomplete="off" placeholder="Nombre del jugador ${i + 1}" value="${escapeHTML(names[i] || "")}"></label>
    `).join("");
  }
  function readNames(container, count, requireNames = true) {
    const names = [...container.querySelectorAll("[data-player-name]")].slice(0, count).map(input => input.value.trim());
    if (requireNames && names.some(name => !name)) { alert("Completá el nombre de todos los jugadores."); return null; }
    if (new Set(names.map(normalizedName)).size !== names.length) { alert("Cada jugador debe aparecer una sola vez en la partida."); return null; }
    return names;
  }
  function tableCard(table, actions = true) {
    const players = table.names.map(escapeHTML).join(" · ");
    return `<article class="saved-table"><div class="saved-table-info"><strong>${escapeHTML(table.name)}</strong><span>${gameLabel(table.game)} · ${table.names.length} jugadores</span><small>${players}</small></div>
      <div class="table-actions">${actions ? `<button class="btn small" data-play-table="${table.id}" type="button">Jugar</button><button class="btn ghost small" data-edit-table="${table.id}" type="button">Editar</button><button class="btn danger small" data-delete-table="${table.id}" type="button" aria-label="Eliminar ${escapeHTML(table.name)}">×</button>` : ""}</div></article>`;
  }
  function renderHomeTables() {
    $("homeTables").innerHTML = state.tables.length ? state.tables.map(t => tableCard(t)).join("") : '<p class="empty-state">Todavía no hay mesas guardadas. Creá una para tener los nombres listos para la próxima partida.</p>';
  }
  function renderTables() {
    $("tablesList").innerHTML = state.tables.length ? state.tables.map(t => tableCard(t)).join("") : '<p class="empty-state">No hay mesas guardadas.</p>';
  }
  function renderRegistry() {
    $("globalPlayersList").innerHTML = state.playersRegistry.length
      ? state.playersRegistry.map(name => `<span class="player-chip">${escapeHTML(name)}</span>`).join("")
      : '<p class="empty-state">Todavía no hay jugadores registrados.</p>';
  }
  function renderTableForm(table = null) {
    $("tableGame").value = table?.game || "loba";
    $("tableName").value = table?.name || "";
    fillCountSelect($("tableCount"), $("tableGame").value, table?.names.length || 4);
    renderNameFields($("playerNameFields"), Number($("tableCount").value), table?.names || []);
    $("tableForm").dataset.editId = table?.id || "";
    $("tableForm").querySelector('button[type="submit"]').textContent = table ? "Guardar cambios" : "Guardar mesa";
  }
  function renderGameChoices(game) {
    const matches = state.tables.filter(t => t.game === game);
    $("gameTableChoices").innerHTML = matches.length ? matches.map(t => `
      <article class="saved-table selectable-table"><div class="saved-table-info"><strong>${escapeHTML(t.name)}</strong><span>${gameLabel(t.game)} · ${t.names.length} jugadores</span><small>${t.names.map(escapeHTML).join(" · ")}</small></div>
      <button class="btn small" data-use-table="${t.id}" type="button">Usar mesa</button></article>
    `).join("") : `<p class="empty-state">No hay mesas de ${gameLabel(game)} guardadas todavía.</p>`;
  }
  function openGame(game) {
    state.game = game; state.activeTableId = null; state.gameRecorded = false;
    $("gameTitle").textContent = gameLabel(game);
    $("setupTitle").textContent = game === "loba" ? "Elegí una mesa de Loba" : "Elegí una mesa de Truco";
    $("manualCountLabel").textContent = "Cantidad de jugadores";
    fillCountSelect($("manualCount"), game, 4);
    renderNameFields($("manualNameFields"), Number($("manualCount").value));
    $("defaultTrucoBtn").classList.toggle("hidden", game !== "truco");
    $("teamSetup").classList.add("hidden");
    $("manualGameForm").classList.remove("hidden"); $("gameTableChoices").classList.remove("hidden");
    $("gameSetup").classList.remove("hidden"); $("scoreboard").classList.add("hidden");
    renderGameChoices(game); showView("gameView");
  }
  function startLoba(names, tableId = null, tableName = "Partida manual") {
    registerNames(names); persist();
    state.activeTableId = tableId; state.gameRecorded = false;
    state.players = names.map(name => ({ id: uid(), name, points: 0, eliminated: false }));
    $("scoreboardName").textContent = tableName;
    $("scoreboardHint").textContent = "Al llegar a 100 puntos, el jugador queda eliminado. Puede recuperarse pagando puntos.";
    $("lobaScores").classList.remove("hidden"); $("trucoScores").classList.add("hidden");
    $("gameSetup").classList.add("hidden"); $("scoreboard").classList.remove("hidden");
    $("reorganizeTeamsBtn").classList.add("hidden"); renderScores();
  }
  function prepareTruco(names = [], tableId = null, tableName = "Truco por defecto") {
    if (!names.length) names = ["Nosotros", "Ellos"];
    registerNames(names); persist();
    state.pendingTrucoNames = names.slice(); state.pendingTableId = tableId; state.pendingTableName = tableName;
    $("teamAssignmentFields").innerHTML = names.map((name, i) => `
      <label class="team-assignment-row"><span>${escapeHTML(name)}</span><select data-team-player="${i}" aria-label="Equipo de ${escapeHTML(name)}"><option value="nosotros" ${i % 2 === 0 ? "selected" : ""}>Nosotros</option><option value="ellos" ${i % 2 === 1 ? "selected" : ""}>Ellos</option></select></label>
    `).join("");
    $("teamSetup").classList.remove("hidden");
    $("manualGameForm").classList.add("hidden"); $("gameTableChoices").classList.add("hidden");
    $("defaultTrucoBtn").classList.add("hidden");
  }
  function confirmTrucoTeams() {
    const names = state.pendingTrucoNames;
    const assignments = [...$("teamAssignmentFields").querySelectorAll("[data-team-player]")].map(el => el.value);
    const nosotros = names.filter((_, i) => assignments[i] === "nosotros");
    const ellos = names.filter((_, i) => assignments[i] === "ellos");
    if (!nosotros.length || !ellos.length) return alert("Cada equipo debe tener al menos un jugador.");
    state.activeTableId = state.pendingTableId; state.gameRecorded = false;
    state.teamNames = { nosotros, ellos }; state.teams = { nosotros: 0, ellos: 0 };
    $("scoreboardName").textContent = state.pendingTableName;
    $("scoreboardHint").textContent = "Marcador de la partida. Los equipos pueden variar sin alterar la mesa guardada.";
    $("nosotrosNames").textContent = nosotros.join(" · "); $("ellosNames").textContent = ellos.join(" · ");
    $("nosotrosPoints").textContent = "0"; $("ellosPoints").textContent = "0";
    $("lobaScores").classList.add("hidden"); $("trucoScores").classList.remove("hidden");
    $("gameSetup").classList.add("hidden"); $("scoreboard").classList.remove("hidden");
    $("reorganizeTeamsBtn").classList.remove("hidden");
  }
  function renderScores() {
    $("lobaScores").innerHTML = state.players.map(p => {
      const eliminated = p.points >= 100; p.eliminated = eliminated;
      const nearest = state.players.filter(other => other.id !== p.id && other.points < 100).sort((a, b) => b.points - a.points)[0];
      return `<article class="score-card ${eliminated ? "eliminated" : ""}"><div class="score-person"><strong>${escapeHTML(p.name)}</strong><span class="score-value">${p.points} pts</span>${eliminated ? '<span class="eliminated-label">ELIMINADO</span>' : ""}</div>
      <div class="score-controls loba-controls">${[-10, -5, -3, -1, 1, 3, 5, 10].map(d => `<button type="button" data-player="${p.id}" data-delta="${d}" ${eliminated ? "disabled" : ""} aria-label="${d > 0 ? "Sumar" : "Restar"} ${Math.abs(d)} puntos">${d > 0 ? "+" : "−"}${Math.abs(d)}</button>`).join("")}
      ${eliminated && nearest ? `<button class="recover-btn" type="button" data-recover="${p.id}" title="Recuperarse pagando ${nearest.points} puntos">Recuperar (${nearest.points})</button>` : ""}</div></article>`;
    }).join("");
  }
  function changeTruco(team, delta) { state.teams[team] = Math.max(0, state.teams[team] + delta); $(`${team}Points`).textContent = state.teams[team]; }
  function resetScores() {
    if (!confirm("¿Reiniciar el puntaje de esta partida?")) return;
    if (state.game === "loba") { state.players.forEach(p => { p.points = 0; p.eliminated = false; }); renderScores(); }
    else { state.teams = { nosotros: 0, ellos: 0 }; $("nosotrosPoints").textContent = "0"; $("ellosPoints").textContent = "0"; }
  }
  function rankingRows(mode) {
    const rows = Object.values(state.stats).map(s => {
      const lobaGames = Number(s.games?.loba) || 0, trucoGames = Number(s.games?.truco) || 0;
      const lobaWins = Number(s.wins?.loba) || 0, trucoWins = Number(s.wins?.truco) || 0;
      return {
        name: s.name, games: mode === "loba" ? lobaGames : mode === "truco" ? trucoGames : lobaGames + trucoGames,
        wins: mode === "loba" ? lobaWins : mode === "truco" ? trucoWins : lobaWins + trucoWins,
        lobaGames, trucoGames, lobaWins, trucoWins
      };
    }).filter(r => r.games > 0).sort((a, b) => b.wins - a.wins || b.games - a.games || a.name.localeCompare(b.name, "es"));
    return rows;
  }
  function renderRanking() {
    document.querySelectorAll("[data-ranking]").forEach(b => b.classList.toggle("active", b.dataset.ranking === state.rankingMode));
    const rows = rankingRows(state.rankingMode);
    if (!rows.length) { $("rankingContent").innerHTML = '<p class="empty-state">Todavía no hay partidas finalizadas y registradas.</p>'; return; }
    $("rankingContent").innerHTML = `<div class="table-scroll"><table class="ranking-table"><thead><tr><th>#</th><th>Jugador</th><th>Partidas</th><th>Victorias</th><th>% victorias</th></tr></thead><tbody>${rows.map((r, i) => `<tr><td>${i + 1}</td><td>${escapeHTML(r.name)}</td><td>${r.games}</td><td><strong>${r.wins}</strong></td><td>${r.games ? Math.round(r.wins / r.games * 100) : 0}%</td></tr>`).join("")}</tbody></table></div>`;
  }
  function finishGame() {
    if (state.gameRecorded) return alert("Esta partida ya fue registrada.");
    let winnerNames = [];
    if (state.game === "loba") {
      const names = state.players.map(p => p.name);
      const raw = prompt(`Ingresá el nombre exacto del ganador de Loba:\n${names.join(", ")}`);
      if (raw === null) return;
      const winner = state.players.find(p => normalizedName(p.name) === normalizedName(raw));
      if (!winner) return alert("Ese nombre no coincide con ningún jugador de la partida.");
      winnerNames = [winner.name];
      registerNames(names);
      names.forEach(name => { const s = state.stats[normalizedName(name)]; s.games.loba++; });
      state.stats[normalizedName(winner.name)].wins.loba++;
    } else {
      const raw = prompt(`Ingresá el equipo ganador: "nosotros" o "ellos".\nMarcador: Nosotros ${state.teams.nosotros} - ${state.teams.ellos} Ellos`);
      if (raw === null) return;
      const team = normalizedName(raw);
      if (!["nosotros", "ellos"].includes(team)) return alert('Ingresá "nosotros" o "ellos".');
      const allNames = [...state.teamNames.nosotros, ...state.teamNames.ellos];
      registerNames(allNames);
      allNames.forEach(name => { state.stats[normalizedName(name)].games.truco++; });
      winnerNames = state.teamNames[team];
      winnerNames.forEach(name => { state.stats[normalizedName(name)].wins.truco++; });
    }
    state.gameRecorded = true; persist(); renderRanking();
    alert(`Resultado registrado. Ganador${winnerNames.length > 1 ? "es" : ""}: ${winnerNames.join(" y ")}.`);
    showView("rankingView");
  }
  function exportData() {
    const data = { app: "pointscounter", version: 3, exportedAt: new Date().toISOString(), tables: state.tables, playersRegistry: state.playersRegistry, stats: state.stats };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob); const a = document.createElement("a");
    a.href = url; a.download = `pointscounter-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
    $("dataStatus").textContent = "Exportación generada.";
  }
  async function importData() {
    const file = $("importFile").files[0];
    if (!file) return alert("Seleccioná un archivo JSON primero.");
    let data;
    try { data = JSON.parse(await file.text()); } catch (_) { return alert("El archivo no contiene JSON válido."); }
    if (!data || !Array.isArray(data.tables) || !Array.isArray(data.playersRegistry) || !data.stats || typeof data.stats !== "object" || Array.isArray(data.stats)) {
      return alert("El JSON no tiene el formato esperado de Pointscounter (mesas, playersRegistry y stats).");
    }
    const tablesValid = data.tables.every(t => t && typeof t.name === "string" && ["loba", "truco"].includes(t.game) && Array.isArray(t.names) && t.names.every(n => typeof n === "string"));
    if (!tablesValid || !data.playersRegistry.every(n => typeof n === "string")) return alert("El JSON contiene mesas o jugadores con formato inválido.");
    if (!confirm("Importar reemplazará las mesas, jugadores y rankings locales actuales. ¿Continuar?")) return;
    state.tables = data.tables.map(t => ({ id: String(t.id || uid()), game: t.game, name: t.name, names: t.names.slice() }));
    state.playersRegistry = data.playersRegistry.slice();
    state.stats = Object.fromEntries(Object.entries(data.stats).filter(([, value]) => value && typeof value === "object" && !Array.isArray(value)));
    Object.values(state.stats).forEach(s => {
      s.name = typeof s.name === "string" ? s.name : "";
      s.games = s.games && typeof s.games === "object" ? s.games : { loba: 0, truco: 0 };
      s.wins = s.wins && typeof s.wins === "object" ? s.wins : { loba: 0, truco: 0 };
      for (const g of ["loba", "truco"]) { s.games[g] = Math.max(0, Number(s.games[g]) || 0); s.wins[g] = Math.max(0, Number(s.wins[g]) || 0); }
    });
    state.tables.forEach(t => registerNames(t.names));
    Object.values(state.stats).forEach(s => {
      s.games = s.games || { loba: 0, truco: 0 }; s.wins = s.wins || { loba: 0, truco: 0 };
      for (const g of ["loba", "truco"]) { s.games[g] = Math.max(0, Number(s.games[g]) || 0); s.wins[g] = Math.max(0, Number(s.wins[g]) || 0); }
    });
    persist(); renderHomeTables(); renderTables(); renderRegistry(); renderRanking();
    $("dataStatus").textContent = `Importación completada: ${state.tables.length} mesas y ${state.playersRegistry.length} jugadores.`;
    $("importFile").value = "";
    alert("Datos importados correctamente.");
  }

  document.querySelectorAll("[data-game]").forEach(button => button.addEventListener("click", () => openGame(button.dataset.game)));
  $("homeBtn").addEventListener("click", () => showView("homeView"));
  $("manageTablesBtn").addEventListener("click", () => { renderTableForm(); showView("tablesView"); });
  $("rankingBtn").addEventListener("click", () => { state.rankingMode = "general"; showView("rankingView"); });
  $("dataBtn").addEventListener("click", () => showView("dataView"));
  $("exportDataBtn").addEventListener("click", exportData);
  $("importDataBtn").addEventListener("click", importData);
  $("tableGame").addEventListener("change", () => { fillCountSelect($("tableCount"), $("tableGame").value, allowedCounts($("tableGame").value)[0]); renderNameFields($("playerNameFields"), Number($("tableCount").value)); });
  $("tableCount").addEventListener("change", () => renderNameFields($("playerNameFields"), Number($("tableCount").value)));
  $("manualCount").addEventListener("change", () => renderNameFields($("manualNameFields"), Number($("manualCount").value)));
  $("tableForm").addEventListener("submit", event => {
    event.preventDefault();
    const game = $("tableGame").value, count = Number($("tableCount").value);
    const names = readNames($("playerNameFields"), count); if (!names) return;
    const name = $("tableName").value.trim(); if (!name) return alert("Ingresá un nombre para la mesa.");
    const editId = $("tableForm").dataset.editId;
    if (editId) { const table = state.tables.find(t => t.id === editId); if (table) Object.assign(table, { game, name, names }); }
    else state.tables.push({ id: uid(), game, name, names });
    registerNames(names); persist(); renderTableForm(); renderTables(); renderHomeTables(); renderRegistry();
    alert("Mesa guardada.");
  });
  document.addEventListener("click", event => {
    const play = event.target.closest("[data-play-table]"), use = event.target.closest("[data-use-table]");
    const edit = event.target.closest("[data-edit-table]"), remove = event.target.closest("[data-delete-table]");
    if (play || use) {
      const id = (play || use).dataset[play ? "playTable" : "useTable"], table = state.tables.find(t => t.id === id);
      if (!table) return;
      openGame(table.game);
      if (table.game === "loba") startLoba(table.names, table.id, table.name);
      else prepareTruco(table.names, table.id, table.name);
    } else if (edit) {
      const table = state.tables.find(t => t.id === edit.dataset.editTable);
      if (table) { renderTableForm(table); showView("tablesView"); }
    } else if (remove) {
      const table = state.tables.find(t => t.id === remove.dataset.deleteTable);
      if (table && confirm(`¿Eliminar la mesa "${table.name}"?`)) {
        state.tables = state.tables.filter(t => t.id !== table.id); persist(); renderTables(); renderHomeTables();
      }
    }
  });
  $("manualGameForm").addEventListener("submit", event => {
    event.preventDefault();
    const count = Number($("manualCount").value), names = readNames($("manualNameFields"), count);
    if (!names) return;
    if (state.game === "loba") startLoba(names);
    else prepareTruco(names, null, "Partida manual de Truco");
  });
  $("defaultTrucoBtn").addEventListener("click", () => prepareTruco(["Nosotros", "Ellos"], null, "Truco por defecto"));
  $("confirmTeamsBtn").addEventListener("click", confirmTrucoTeams);
  $("cancelTeamsBtn").addEventListener("click", () => {
    $("teamSetup").classList.add("hidden"); $("manualGameForm").classList.remove("hidden"); $("gameTableChoices").classList.remove("hidden");
    $("defaultTrucoBtn").classList.toggle("hidden", state.game !== "truco");
  });
  $("newGameBtn").addEventListener("click", () => openGame(state.game));
  $("changePlayersBtn").addEventListener("click", () => openGame(state.game));
  $("reorganizeTeamsBtn").addEventListener("click", () => {
    if (state.gameRecorded) return alert("Esta partida ya fue registrada. Iniciá una nueva para cambiar los equipos.");
    const allNames = [...state.teamNames.nosotros, ...state.teamNames.ellos];
    prepareTruco(allNames, state.activeTableId, $("scoreboardName").textContent);
    [...$("teamAssignmentFields").querySelectorAll("[data-team-player]")].forEach((el, i) => {
      const name = allNames[i]; el.value = state.teamNames.nosotros.includes(name) ? "nosotros" : "ellos";
    });
    $("scoreboard").classList.add("hidden"); $("gameSetup").classList.remove("hidden");
  });
  $("resetScoreBtn").addEventListener("click", resetScores);
  $("finishGameBtn").addEventListener("click", finishGame);
  document.querySelectorAll("[data-ranking]").forEach(button => button.addEventListener("click", () => { state.rankingMode = button.dataset.ranking; renderRanking(); }));
  $("lobaScores").addEventListener("click", event => {
    const button = event.target.closest("button"); if (!button || state.gameRecorded) return;
    const player = state.players.find(p => p.id === button.dataset.player || p.id === button.dataset.recover); if (!player) return;
    if (button.dataset.recover) {
      const nearest = state.players.filter(p => p.id !== player.id && p.points < 100).sort((a, b) => b.points - a.points)[0];
      if (!nearest) return alert("No hay otro jugador activo para tomar como referencia.");
      if (!confirm(`${player.name} volverá a la partida con ${nearest.points} puntos, igual que ${nearest.name}, que es quien está más cerca de 100. ¿Continuar?`)) return;
      player.points = nearest.points;
    } else player.points = Math.max(0, player.points + Number(button.dataset.delta));
    renderScores();
  });
  $("trucoScores").addEventListener("click", event => {
    const button = event.target.closest("[data-team]"); if (button && !state.gameRecorded) changeTruco(button.dataset.team, Number(button.dataset.delta));
  });
  load(); renderHomeTables(); showView("homeView");
})();