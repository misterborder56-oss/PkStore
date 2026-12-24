(() => {
  "use strict";

  const $ = (selector, root = document) => root.querySelector(selector);
  const esc = (value) => String(value).replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);
  const icon = (name) => {
    const paths = {
      explorer: '<path d="M3 5.5h7l2 2h9v11H3z"/><path d="M3 8h18"/>',
      search: '<circle cx="10.8" cy="10.8" r="6.4"/><path d="m16 16 4.3 4.3"/>',
      branch: '<circle cx="7" cy="5" r="2"/><circle cx="7" cy="19" r="2"/><circle cx="17" cy="7" r="2"/><path d="M7 7v10M17 9a6 6 0 0 1-6 6H9"/>',
      cube: '<path d="m12 3 8 4.5v9L12 21l-8-4.5v-9z"/><path d="m4 7.5 8 4.6 8-4.6M12 12v9"/>',
      settings: '<circle cx="12" cy="12" r="3"/><path d="m19.4 15 .1.1a1.8 1.8 0 0 1-2.5 2.5l-.1-.1a1.8 1.8 0 0 0-3 .9v.2a1.8 1.8 0 0 1-3.6 0v-.2a1.8 1.8 0 0 0-3-.9l-.1.1a1.8 1.8 0 0 1-2.5-2.5l.1-.1a1.8 1.8 0 0 0-.9-3h-.2a1.8 1.8 0 0 1 0-3.6h.2a1.8 1.8 0 0 0 .9-3l-.1-.1a1.8 1.8 0 0 1 2.5-2.5l.1.1a1.8 1.8 0 0 0 3-.9v-.2a1.8 1.8 0 0 1 3.6 0v.2a1.8 1.8 0 0 0 3 .9l.1-.1a1.8 1.8 0 0 1 2.5 2.5l-.1.1a1.8 1.8 0 0 0 .9 3h.2a1.8 1.8 0 0 1 0 3.6h-.2a1.8 1.8 0 0 0-.9 3z"/>',
      terminal: '<path d="m4 6 6 6-6 6M12 18h8"/>',
      bell: '<path d="M18 9a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4"/>',
      sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.9 4.9l1.4 1.4m11.4 11.4 1.4 1.4M2 12h2m16 0h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
      plus: '<path d="M12 5v14M5 12h14"/>',
      file: '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v5h5"/>',
      folder: '<path d="M3 5h7l2 2h9v12H3z"/>',
      code: '<path d="m8 8-4 4 4 4m8-8 4 4-4 4m-3-10-2 12"/>',
      close: '<path d="m6 6 12 12M18 6 6 18"/>',
      play: '<path d="m8 5 11 7-11 7z"/>',
    };
    return `<svg viewBox="0 0 24 24" aria-hidden="true">${paths[name] || paths.file}</svg>`;
  };

  const main = $("main");
  const header = document.querySelector("body > header");
  const center = $("#center");
  const inspector = $("aside", main);
  if (!main || !header || !center || !inspector) return;

  // The base editor detaches the inspector tabs into the document body.
  // Keep them inside the inspector so the responsive drawer stays together.
  const inspectorTabs = $("#tabs");
  const keepInspectorTabs = () => {
    if (inspectorTabs && inspectorTabs.parentElement !== inspector) inspector.append(inspectorTabs);
  };
  keepInspectorTabs();
  window.matchMedia("(max-width: 900px)").addEventListener("change", keepInspectorTabs);

  header.classList.add("pkstudio-topbar");
  const brand = $("#brand", header);
  const brandText = $("#brand b", header);
  if (brand) brand.classList.add("pkstudio-brand");
  if (brandText) brandText.innerHTML = `<span class="pkstudio-logo">pk</span><span class="pkstudio-wordmark">PK Studio <em>2.0</em></span>`;

  const searchButton = document.createElement("button");
  searchButton.type = "button";
  searchButton.className = "pkstudio-search";
  searchButton.setAttribute("aria-label", "Buscar archivos del proyecto");
  searchButton.innerHTML = `${icon("search")}<span>Buscar en PK Studio…</span><kbd>Ctrl K</kbd>`;
  brand?.insertAdjacentElement("afterend", searchButton);

  const actionGroup = document.createElement("div");
  actionGroup.className = "pkstudio-actions";
  for (const action of ["undo", "redo", "play", "save"]) {
    const button = $(`[data-do="${action}"]`, header);
    if (button) actionGroup.append(button);
  }
  const more = $('[data-tab="Página"]', header);
  if (more) actionGroup.append(more);
  header.append(actionGroup);

  const utility = document.createElement("div");
  utility.className = "pkstudio-utility";
  utility.innerHTML = `<button type="button" data-studio-top="notifications" aria-label="Notificaciones">${icon("bell")}</button><button type="button" data-studio-top="theme" aria-label="Cambiar tema">${icon("sun")}</button><button type="button" class="pkstudio-profile" data-studio-top="account" aria-label="Perfil de PK Studio"><span class="pkstudio-avatar">pk</span><span><strong>Workspace</strong><small>Guardado localmente</small></span></button>`;
  header.append(utility);
  const syncHeaderHeight = () => document.documentElement.style.setProperty("--pk-top-height", `${Math.ceil(header.getBoundingClientRect().height)}px`);
  syncHeaderHeight();
  new ResizeObserver(syncHeaderHeight).observe(header);

  main.classList.add("pkstudio-main");
  main.insertAdjacentHTML("afterbegin", `
    <nav id="pkstudioRail" aria-label="Navegación de PK Studio">
      <div class="pk-rail-mark">${icon("cube")}</div>
      <button class="active" type="button" data-studio-nav="explorer" aria-label="Explorador" title="Explorador">${icon("explorer")}</button>
      <button type="button" data-studio-nav="search" aria-label="Buscar" title="Buscar">${icon("search")}</button>
      <button type="button" data-studio-nav="scene" aria-label="Escena 3D" title="Escena 3D">${icon("cube")}</button>
      <button type="button" data-studio-nav="code" aria-label="Código" title="Código">${icon("code")}</button>
      <span class="pk-rail-spacer"></span>
      <button type="button" data-studio-nav="terminal" aria-label="Consola" title="Consola">${icon("terminal")}</button>
      <button type="button" data-studio-nav="inspector" aria-label="Inspector" title="Inspector">${icon("settings")}</button>
    </nav>
    <section id="pkstudioExplorer" aria-label="Explorador del proyecto">
      <div class="pk-explorer-title"><span>EXPLORADOR</span><button type="button" data-studio-new aria-label="Crear archivo" title="Crear archivo">${icon("plus")}</button></div>
      <div class="pk-project-head">${icon("folder")}<span data-studio-project>Mi proyecto</span><span class="pk-caret">⌄</span></div>
      <input class="pk-file-search" type="search" placeholder="Filtrar archivos" aria-label="Filtrar archivos del proyecto">
      <div class="pk-file-tree" role="tree"></div>
      <div class="pk-explorer-foot"><strong>PK Studio</strong><span class="pk-green-dot"></span>Guardado en este dispositivo</div>
    </section>`);

  if (window.parent !== window && typeof window.parent.InicioBtn === "function") {
    const backToStore = document.createElement("button");
    backToStore.type = "button";
    backToStore.dataset.studioHome = "";
    backToStore.title = "Volver a PkStore";
    backToStore.setAttribute("aria-label", "Volver a PkStore");
    backToStore.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5m7 7-7-7 7-7"/></svg>';
    backToStore.addEventListener("click", () => window.parent.InicioBtn());
    $("#pkstudioRail").insertBefore(backToStore, $("#pkstudioRail [data-studio-nav=explorer]"));
  }

  const studioTabs = document.createElement("div");
  studioTabs.id = "pkstudioTabs";
  studioTabs.innerHTML = `<button type="button" class="active pk-tab-html" data-studio-mode="design">${icon("file")}<span>Diseño visual</span></button><button type="button" data-studio-open-code>${icon("code")}<span>Código</span></button><button type="button" class="pk-tab-scene" data-studio-open3d>${icon("cube")}<span>Escena 3D</span></button>`;
  center.insertAdjacentElement("afterbegin", studioTabs);
  const stageBox = $("#stagebox", center);
  const canvas = $("#canvas", stageBox || center);
  const editorToolbar = $("#bar");
  if (editorToolbar && stageBox) stageBox.append(editorToolbar);
  // Place floating controls in the stage's coordinate space. The core editor
  // measures #zoomw from #stage, so keeping it under main makes it drift over
  // the explorer after the Studio shell is assembled.
  for (const control of [$("#zoomw"), $("#fab")]) {
    if (control && stageBox) stageBox.append(control);
  }
  const stage = $("#stage", stageBox || center);
  const zoomControls = $("#zoomw", stageBox || center);
  if (stage && zoomControls) zoomControls.style.top = `${stage.offsetTop + stage.offsetHeight - 44}px`;
  stageBox?.insertAdjacentHTML("afterbegin", `<div id="pkstudioViewportBadge">Vista del proyecto</div>`);
  stageBox?.insertAdjacentHTML("beforeend", `<section id="pkstudioWelcome" aria-label="Bienvenida a PK Studio">
    <div class="pk-welcome-copy"><span class="pk-welcome-kicker">PK STUDIO 2.0 · ESPACIO CREATIVO</span><h1>Diseña tu próximo mundo.</h1><p>Construye páginas y experiencias 3D desde un solo lugar.</p><div class="pk-welcome-actions"><button class="pk-welcome-primary" type="button" data-studio-open3d>${icon("cube")}Abrir escena 3D</button><button type="button" data-studio-open-code>${icon("code")}Editar código</button></div><div class="pk-welcome-tip"><span>Atajo</span><kbd>Ctrl K</kbd><span>para buscar archivos del proyecto</span></div></div>
    <div class="pk-welcome-art" aria-hidden="true"><svg viewBox="0 0 560 350" role="presentation"><defs><linearGradient id="pkSky" x2="0" y2="1"><stop stop-color="#178bff"/><stop offset="1" stop-color="#2039b9"/></linearGradient><linearGradient id="pkLand" x2="0" y2="1"><stop stop-color="#68e08b"/><stop offset="1" stop-color="#14834b"/></linearGradient><linearGradient id="pkRock" x2="0" y2="1"><stop stop-color="#ffab52"/><stop offset="1" stop-color="#bd4b2e"/></linearGradient></defs><rect x="8" y="8" width="544" height="334" rx="28" fill="url(#pkSky)"/><circle cx="428" cy="72" r="28" fill="#f7d67a" opacity=".9"/><path d="M35 158 120 89l77 68 68-86 86 88 64-54 98 81v119H35z" fill="#6cb6ff" opacity=".45"/><path d="M24 210 117 157l81 55 91-83 88 89 66-50 99 61v80H24z" fill="#194d9e" opacity=".72"/><path d="M48 205h167l-26 65H77z" fill="url(#pkRock)"/><path d="M48 193h167l-18 23H64z" fill="url(#pkLand)"/><path d="M246 243h206l-26 62H270z" fill="url(#pkRock)"/><path d="M246 229h206l-18 25H263z" fill="url(#pkLand)"/><path d="M346 172h122l-17 47H365z" fill="#a759ee"/><path d="M346 163h122l-12 17H356z" fill="#8b7bff"/><path d="M107 123h31v58h-31z" fill="#153c83"/><path d="M87 115h70v17H87z" fill="#33b8ff"/><path d="M309 192h25v36h-25z" fill="#ffd447"/><path d="M304 184h35v13h-35z" fill="#ff9e37"/><circle cx="229" cy="145" r="12" fill="#ffc938"/><circle cx="229" cy="145" r="7" fill="#ffeb89"/><circle cx="474" cy="123" r="11" fill="#ffc938"/><circle cx="474" cy="123" r="6" fill="#fff1a2"/><path d="m230 55 4 11 12 1-9 7 3 12-10-7-10 7 3-12-9-7 12-1z" fill="#d5f2ff"/><path d="M158 98q14-19 28 0M436 203q13-17 26 0" fill="none" stroke="#d9f1ff" stroke-width="8" stroke-linecap="round" opacity=".85"/></svg><span class="pk-art-chip">3D · FÍSICAS · PREVISUALIZACIÓN</span></div>
  </section>`);
  const updateWelcome = () => {
    const hasContent = !!canvas?.querySelector(".el");
    stageBox?.classList.toggle("pk-stage-has-content", hasContent);
  };
  updateWelcome();
  if (canvas) new MutationObserver(updateWelcome).observe(canvas, { childList: true, subtree: true });

  inspector.id = "pkstudioInspector";
  inspector.insertAdjacentHTML("afterbegin", `<section class="pk-profile-card"><div class="pk-profile-head"><span class="pk-profile-icon">pk</span><div><strong>PK Studio 2.0</strong><small>Espacio de desarrollo</small></div></div><div class="pk-profile-status"><span class="pk-green-dot"></span><span data-studio-save-state>Guardado localmente</span></div></section>`);

  const terminal = document.createElement("section");
  terminal.id = "pkstudioTerminal";
  terminal.innerHTML = `<div class="pk-terminal-tabs"><button class="active" type="button" data-terminal-tab="console">Consola</button><button type="button" data-terminal-tab="problems">Problemas <span data-studio-problem-count>0</span></button><button type="button" data-terminal-tab="terminal">Terminal</button><div class="pk-terminal-tools"><button type="button" data-studio-terminal-clear>Limpiar</button><button type="button" data-studio-terminal-toggle aria-label="Contraer consola">−</button></div></div><div class="pk-terminal-body"><div class="pk-terminal-empty">Aún no hay mensajes. Ejecuta la vista previa para ver la consola del proyecto.</div></div>`;
  const timeline = $("#tline", center);
  if (timeline) center.insertBefore(terminal, timeline); else center.append(terminal);

  const consoleLog = $("#log");
  if (consoleLog) {
    const consoleTools = consoleLog.previousElementSibling;
    const terminalBody = $(".pk-terminal-body", terminal);
    terminalBody?.replaceChildren();
    if (consoleTools) terminalBody?.append(consoleTools);
    terminalBody?.append(consoleLog);
  }

  const status = document.createElement("div");
  status.id = "pkstudioStatus";
  status.innerHTML = `<span>◉ Proyecto local</span><span class="pk-status-online"><i class="pk-green-dot"></i>Listo</span><span class="pk-status-extra">Web Studio · Vista interactiva</span><span class="pk-status-right"><span>HTML · CSS · JS · 3D</span><button type="button" data-studio-nav="terminal">Consola</button></span>`;
  main.insertAdjacentElement("afterend", status);

  const sceneModal = document.createElement("section");
  sceneModal.id = "pkstudio3DModal";
  sceneModal.setAttribute("role", "dialog");
  sceneModal.setAttribute("aria-modal", "true");
  sceneModal.setAttribute("aria-label", "Editor de escena 3D");
  sceneModal.innerHTML = `<div class="pk-3d-modal-head"><span class="pk-profile-icon">3D</span><div class="pk-3d-modal-title"><strong>Escena 3D</strong><small>PK Studio · Mundo y físicas</small></div><button type="button" data-studio-close3d>Volver al Studio</button></div><iframe id="pkstudio3DFrame" title="Editor de escena 3D" allow="fullscreen"></iframe>`;
  document.body.append(sceneModal);

  const sceneFrame = $("#pkstudio3DFrame", sceneModal);
  let sceneAssets = {};
  let sceneReady = false;
  const makeDemoScene = () => {
    const block = (id, name, position, scale, color) => ({ id, tipo: "malla", t: "box", n: name, p: position, r: [0, 0, 0], s: scale, c: color, v: true, b: false, fisica: { tipo: "static", forma: "box", masa: 1, friccion: .7, restitucion: .12, sensor: false } });
    const sphere = (id, name, position) => ({ id, tipo: "malla", t: "sphere", n: name, p: position, r: [0, 0, 0], s: [.32, .32, .32], c: "#fbbf24", e: "#ff9e18", ei: .8, v: true, b: false, fisica: { tipo: "dynamic", forma: "sphere", masa: .5, friccion: .2, restitucion: .6, sensor: false } });
    return {
      version: 5,
      objetos: [
        block("pk-ground", "Terreno", [0, -.65, 0], [10, .35, 8], "#28a75b"),
        block("pk-platform-a", "Plataforma azul", [-3.1, .12, -.6], [2.1, .34, 1.8], "#1297ff"),
        block("pk-platform-b", "Plataforma violeta", [0, .8, -1.1], [2, .34, 1.8], "#8253f6"),
        block("pk-platform-c", "Plataforma turquesa", [3, .35, -.3], [2, .34, 1.8], "#14c9bb"),
        block("pk-step-a", "Escalón 1", [-1.7, -.1, 2.1], [1.1, .35, 1], "#ff8c42"),
        block("pk-step-b", "Escalón 2", [-.3, .22, 2.1], [1.1, .35, 1], "#ffbd38"),
        sphere("pk-coin-a", "Moneda 1", [-3.1, 1.15, -.6]),
        sphere("pk-coin-b", "Moneda 2", [0, 1.8, -1.1]),
        sphere("pk-coin-c", "Moneda 3", [3, 1.35, -.3]),
      ],
      materiales: [],
      escena: { fondo: "#92c9ff", luz: 1.15, sombras: true, cuadricula: false, fisica: { activa: true, gravedad: [0, -9.81, 0] } },
    };
  };
  const readScene = () => {
    try { const saved = JSON.parse(localStorage.getItem("pkStudioScene.v1") || "null"); return saved && Array.isArray(saved.objetos) ? saved : makeDemoScene(); }
    catch (_) { return makeDemoScene(); }
  };
  const sendScene = () => {
    if (!sceneFrame.contentWindow) return;
    sceneFrame.contentWindow.postMessage({ canal: "estudio3d", t: "iniciar", escena: readScene(), recursos: sceneAssets }, "*");
    sceneReady = true;
  };
  const open3D = () => {
    sceneModal.classList.add("open");
    document.body.classList.add("pk3d-open");
    if (!sceneFrame.src) sceneFrame.src = new URL("3d/editor.html", document.baseURI).href;
    else if (sceneReady) sceneFrame.contentWindow.postMessage({ canal: "estudio3d", t: "iniciar", escena: readScene(), recursos: sceneAssets }, "*");
  };
  const close3D = () => { sceneModal.classList.remove("open"); document.body.classList.remove("pk3d-open"); };
  sceneModal.addEventListener("click", (event) => { if (event.target.closest("[data-studio-close3d]")) close3D(); });
  window.addEventListener("message", (event) => {
    if (event.source !== sceneFrame.contentWindow || event.data?.canal !== "estudio3d") return;
    const data = event.data;
    if (data.t === "listo") sendScene();
    if (data.t === "cambio" && data.escena) {
      try { localStorage.setItem("pkStudioScene.v1", JSON.stringify(data.escena)); } catch (_) {}
      const state = $("[data-studio-save-state]");
      if (state) state.textContent = "Escena guardada";
    }
    if (data.t === "recurso" && data.nombre && data.datos) sceneAssets[data.nombre] = data.datos;
    if (data.t === "cerrar") close3D();
    if (data.t === "descargar" && data.blob) {
      const url = URL.createObjectURL(data.blob);
      const link = document.createElement("a");
      link.href = url; link.download = data.nombre || "escena.glb"; link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1200);
    }
  });

  const projectName = () => {
    try { return typeof P !== "undefined" && P.name ? P.name : "Mi proyecto"; } catch (_) { return "Mi proyecto"; }
  };
  const projectFiles = () => {
    try { return typeof files === "function" ? [...new Set(files())].sort() : ["index.html"]; }
    catch (_) { return ["index.html"]; }
  };
  const fileIcon = (path) => {
    const ext = path.split(".").pop().toLowerCase();
    if (ext === "html") return "<span class=\"pk-file-html\">▣</span>";
    if (ext === "css") return "<span class=\"pk-file-css\">#</span>";
    if (ext === "js") return "<span class=\"pk-file-js\">JS</span>";
    if (ext === "json") return "<span class=\"pk-file-json\">{ }</span>";
    return icon("file");
  };
  const tree = $(".pk-file-tree");
  const filter = $(".pk-file-search");
  let selectedPath = "index.html";
  const renderFiles = () => {
    if (!tree) return;
    const name = projectName();
    const title = $(`[data-studio-project]`);
    if (title) title.textContent = name;
    const query = (filter?.value || "").trim().toLowerCase();
    const names = projectFiles().filter((path) => !query || path.toLowerCase().includes(query));
    const rootFiles = names.filter((path) => !path.includes("/"));
    const directories = new Map();
    names.filter((path) => path.includes("/")).forEach((path) => {
      const [folder, ...rest] = path.split("/");
      if (!directories.has(folder)) directories.set(folder, []);
      directories.get(folder).push({ path, name: rest.join("/") });
    });
    const row = (path, label = path) => `<button class="pk-file-row${path === selectedPath ? " active" : ""}" type="button" role="treeitem" data-open="${esc(path)}" data-ext="${esc(path.split(".").pop().toLowerCase())}">${fileIcon(path)}<span>${esc(label)}</span></button>`;
    const dirs = [...directories.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([folder, items]) => `<div class="pk-folder"><button class="pk-folder-label" type="button" data-folder-toggle><span class="pk-caret">⌄</span>${icon("folder")}<span>${esc(folder)}</span></button><div class="pk-folder-body">${items.map((item) => row(item.path, item.name)).join("")}</div></div>`).join("");
    tree.innerHTML = names.length ? `${dirs}${rootFiles.map((path) => row(path)).join("")}` : `<div class="pk-file-empty">Todavía no hay archivos de código en este proyecto. Crea un archivo para empezar.</div>`;
  };
  renderFiles();
  filter?.addEventListener("input", renderFiles);
  $("#pages")?.addEventListener("change", () => setTimeout(renderFiles, 0));
  $("#cFile") && new MutationObserver(() => setTimeout(renderFiles, 0)).observe($("#cFile"), { childList: true });

  const openCode = (path) => {
    const files = projectFiles();
    const target = path || files.find((file) => file.toLowerCase() === "index.html") || files[0] || "index.html";
    selectedPath = target;
    document.body.classList.add("pk-code-open");
    if (typeof show === "function") show(target);
    else $("#tabs [data-tab=\"Código\"]")?.click();
    renderFiles();
    studioTabs.querySelectorAll("button").forEach((button) => button.classList.toggle("active", button.hasAttribute("data-studio-open-code")));
  };
  const openDesign = () => {
    if (getComputedStyle($("#code")).display !== "none") $("#cBack")?.click();
    if (getComputedStyle($("#view")).display !== "none") $('[data-do="close"]', $("#view"))?.click();
    document.body.classList.remove("pk-code-open", "pk-preview-open");
    studioTabs.querySelectorAll("button").forEach((button) => button.classList.toggle("active", button.hasAttribute("data-studio-mode")));
  };
  const focusSearch = () => {
    if (window.matchMedia("(max-width: 900px)").matches) main.classList.add("pk-explorer-open");
    filter?.focus();
  };
  const toast = (message) => {
    const box = $("#msg");
    if (!box) return;
    box.textContent = message;
    clearTimeout(toast.timer);
    toast.timer = setTimeout(() => { box.textContent = ""; }, 1800);
  };

  document.addEventListener("click", (event) => {
    const nav = event.target.closest("[data-studio-nav]")?.dataset.studioNav;
    if (nav === "explorer") { main.classList.toggle("pk-explorer-open"); $("#pkstudioRail [data-studio-nav=\"explorer\"]")?.classList.toggle("active", main.classList.contains("pk-explorer-open") || !window.matchMedia("(max-width: 900px)").matches); }
    if (nav === "search") focusSearch();
    if (nav === "scene") open3D();
    if (nav === "code") openCode();
    if (nav === "terminal") { document.body.classList.toggle("pk-terminal-collapsed"); }
    if (nav === "inspector") document.body.classList.toggle("pk-inspector-open");
    if (event.target.closest("[data-studio-open3d]")) open3D();
    if (event.target.closest("[data-studio-open-code]")) openCode();
    if (event.target.closest("[data-studio-mode=design]")) openDesign();
    if (event.target.closest("[data-folder-toggle]")) event.target.closest(".pk-folder")?.classList.toggle("closed");
    if (event.target.closest("[data-studio-new]")) {
      main.classList.remove("pk-explorer-open");
      openCode(projectFiles()[0] || "index.html");
      setTimeout(() => { const input = $("#cName"); if (input) { input.value = "js/app.js"; $("#cNew")?.click(); } }, 30);
    }
    if (event.target.closest("[data-studio-top=search]")) focusSearch();
    if (event.target.closest("[data-studio-top=notifications]")) toast("No hay notificaciones nuevas.");
    if (event.target.closest("[data-studio-top=theme]")) {
      const next = document.documentElement.dataset.theme === "light" ? "dark" : "light";
      document.documentElement.dataset.theme = next;
      try { localStorage.setItem("pkStudioShellTheme", next); } catch (_) {}
    }
    if (event.target.closest("[data-studio-top=account]")) {
      if (window.matchMedia("(max-width: 900px)").matches) document.body.classList.toggle("pk-inspector-open");
      else toast("Proyecto guardado en este dispositivo.");
    }
    if (event.target.closest("[data-studio-terminal-toggle]")) document.body.classList.toggle("pk-terminal-collapsed");
    if (event.target.closest("[data-studio-terminal-clear]")) { if (consoleLog) consoleLog.textContent = ""; }
    if (event.target.closest("[data-terminal-tab=problems]")) {
      const pane = $(".pk-terminal-body");
      const errors = [...(consoleLog?.children || [])].filter((node) => node.classList.contains("error") || node.classList.contains("warn"));
      pane?.replaceChildren(...errors);
      if (!errors.length) pane.innerHTML = `<div class="pk-terminal-empty">No se detectaron problemas.</div>`;
      terminal.querySelectorAll("[data-terminal-tab]").forEach((button) => button.classList.toggle("active", button.dataset.terminalTab === "problems"));
    }
    if (event.target.closest("[data-terminal-tab=console]")) {
      const pane = $(".pk-terminal-body");
      if (consoleLog && pane && consoleLog.parentElement !== pane) pane.replaceChildren(consoleLog);
      terminal.querySelectorAll("[data-terminal-tab]").forEach((button) => button.classList.toggle("active", button.dataset.terminalTab === "console"));
    }
    if (event.target.closest("[data-terminal-tab=terminal]")) {
      const pane = $(".pk-terminal-body");
      pane.innerHTML = `<div class="pk-terminal-empty">El terminal de comandos se conectará desde la configuración del proyecto.</div>`;
      terminal.querySelectorAll("[data-terminal-tab]").forEach((button) => button.classList.toggle("active", button.dataset.terminalTab === "terminal"));
    }
  });

  document.addEventListener("click", (event) => {
    const fileButton = event.target.closest(".pk-file-row");
    if (!fileButton) return;
    selectedPath = fileButton.dataset.open;
    setTimeout(renderFiles, 0);
    if (window.matchMedia("(max-width: 900px)").matches) main.classList.remove("pk-explorer-open");
  });
  document.addEventListener("keydown", (event) => {
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") {
      event.preventDefault();
      focusSearch();
    }
    if (event.key === "Escape" && sceneModal.classList.contains("open")) close3D();
  });

  const code = $("#code"), preview = $("#view");
  const syncOverlays = () => {
    document.body.classList.toggle("pk-code-open", !!code && getComputedStyle(code).display !== "none");
    document.body.classList.toggle("pk-preview-open", !!preview && getComputedStyle(preview).display !== "none");
  };
  if (code) new MutationObserver(syncOverlays).observe(code, { attributes: true, attributeFilter: ["style"] });
  if (preview) new MutationObserver(syncOverlays).observe(preview, { attributes: true, attributeFilter: ["style"] });

  try {
    const theme = localStorage.getItem("pkStudioShellTheme");
    if (theme === "light" || theme === "dark") document.documentElement.dataset.theme = theme;
  } catch (_) {}

  document.title = "PK Studio 2.0";
  window.PkStudioShell = { open3D, close3D, openCode, renderFiles };
})();
