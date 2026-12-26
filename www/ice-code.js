(() => {
  "use strict";

  const byId = (id) => document.getElementById(id);
  const DEFAULT_FILES = {
    "index.html": `<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Mi sitio</title>
  <link rel="stylesheet" href="styles.css">
</head>
<body>
  <main class="hero">
    <p class="eyebrow">ICE CODE · PROYECTO NUEVO</p>
    <h1>Tu idea empieza aquí.</h1>
    <p>Edita este proyecto y mira los cambios en la vista previa.</p>
    <button id="helloButton" type="button">Probar mi página</button>
    <p id="message" aria-live="polite"></p>
  </main>
  <script src="app.js"></script>
</body>
</html>`,
    "styles.css": `:root {
  color-scheme: dark;
  font-family: Inter, system-ui, sans-serif;
  background: #090b12;
  color: #f6f4ff;
}

* { box-sizing: border-box; }
body { min-height: 100vh; margin: 0; display: grid; place-items: center; padding: 32px; }
.hero { width: min(640px, 100%); padding: 48px; border: 1px solid #282238; border-radius: 24px; background: linear-gradient(145deg, #171321, #0f111a); box-shadow: 0 28px 90px #0008; }
.eyebrow { color: #c895ff; font-size: 12px; font-weight: 700; letter-spacing: .16em; }
h1 { margin: 18px 0 12px; font-size: clamp(34px, 7vw, 64px); letter-spacing: -.06em; }
p { color: #b9b3c5; line-height: 1.65; }
button { margin-top: 18px; padding: 13px 18px; border: 0; border-radius: 12px; background: #9b4be0; color: white; font: inherit; font-weight: 700; cursor: pointer; }
button:hover { background: #b466f2; }
`,
    "app.js": `const button = document.querySelector("#helloButton");
const message = document.querySelector("#message");

button?.addEventListener("click", () => {
  message.textContent = "¡Tu página ya responde! Sigue editando en Ice Code.";
});
`
  };

  let supabase = null;
  let userId = null;
  let projects = [];
  let activeProject = null;
  let activeFile = null;
  let openFiles = [];
  let editor = null;
  let saveTimer = null;
  let savePromise = null;
  let editVersion = 0;
  let savedVersion = 0;
  let mountPromise = null;
  let previewUrls = [];
  let suppressEditorChange = false;

  function setEditorMessage(message, tone = "info") {
    const editorMessage = byId("editorMessage");
    editorMessage.textContent = message;
    editorMessage.dataset.tone = tone;
  }

  function setSaveState(message, tone = "info") {
    const cloudState = byId("cloudSaveState");
    cloudState.textContent = message;
    cloudState.dataset.tone = tone;
    setEditorMessage(message, tone);
  }

  function setWorkspaceView(viewName) {
    const views = {
      dashboard: ["Dashboard", "Inicio", "Dashboard"],
      spaces: ["Mis espacios", "Proyectos", "Mis espacios"],
      code: ["Sección Código", "APKs", "Sección Código / APKs"],
      apks: ["APKs y aplicaciones", "Android", "APKs y aplicaciones"],
      repositories: ["Repositorios", "GitHub", "Repositorios"],
      settings: ["Configuración", "Cuenta", "Configuración"]
    };
    const [section, detail, title] = views[viewName] || views.code;
    for (const page of document.querySelectorAll(".app-page")) page.hidden = page.id !== `${viewName}Page`;
    for (const button of document.querySelectorAll("[data-app-view]")) {
      const selected = button.dataset.appView === viewName;
      button.classList.toggle("is-active", selected);
      if (selected) button.setAttribute("aria-current", "page");
      else button.removeAttribute("aria-current");
    }
    byId("breadcrumbSection").textContent = section;
    byId("breadcrumbDetail").textContent = detail;
    byId("pageHeading").textContent = title;
    if (viewName === "code") requestAnimationFrame(() => editor?.refresh());
  }

  function renderSpaceList() {
    const list = byId("workspaceProjectsList");
    list.replaceChildren();
    if (!projects.length) {
      const empty = document.createElement("p");
      empty.className = "empty-spaces-copy";
      empty.textContent = "Tus proyectos aparecerán aquí cuando crees uno en Ice Code.";
      list.append(empty);
      return;
    }
    for (const project of projects) {
      const row = document.createElement("article");
      row.className = "space-project-item";
      const icon = document.createElement("span");
      icon.textContent = "⌘";
      const details = document.createElement("div");
      const name = document.createElement("strong");
      name.textContent = project.name || "Proyecto sin nombre";
      const description = document.createElement("small");
      description.textContent = `${Object.keys(project.files || {}).length} archivos · IceGloo Cloud`;
      details.append(name, description);
      const open = document.createElement("button");
      open.type = "button";
      open.textContent = "Abrir →";
      open.addEventListener("click", async () => {
        await openProject(project);
        setWorkspaceView("code");
      });
      row.append(icon, details, open);
      list.append(row);
    }
  }

  async function searchWorkspace() {
    const query = byId("workspaceSearch").value.trim().toLocaleLowerCase();
    const status = byId("workspaceSearchStatus");
    if (!query) {
      status.textContent = "Escribe el nombre de un proyecto, archivo o palabra del código.";
      byId("workspaceSearch").focus();
      return;
    }
    for (const project of projects) {
      if ((project.name || "").toLocaleLowerCase().includes(query)) {
        await openProject(project);
        setWorkspaceView("code");
        status.textContent = `Proyecto abierto: ${project.name}`;
        return;
      }
      for (const [fileName, content] of Object.entries(project.files || {})) {
        const index = String(content).toLocaleLowerCase().indexOf(query);
        if (fileName.toLocaleLowerCase().includes(query) || index >= 0) {
          await openProject(project);
          setWorkspaceView("code");
          selectFile(fileName);
          if (index >= 0 && editor) {
            const before = String(content).slice(0, index).split("\n");
            editor.setCursor({ line: before.length - 1, ch: before.at(-1).length });
            editor.scrollIntoView(null, 100);
          }
          status.textContent = `Resultado en ${fileName} · ${project.name}`;
          return;
        }
      }
    }
    status.textContent = `No se encontraron resultados para “${query}”.`;
  }

  async function copyActiveCode() {
    if (!activeProject || !activeFile) return;
    try {
      await navigator.clipboard.writeText(editor?.getValue() ?? activeProject.files[activeFile] ?? "");
      setEditorMessage("Código copiado", "success");
      byId("copyCodeButton").querySelector("span").textContent = "Copiado";
      setTimeout(() => { byId("copyCodeButton").querySelector("span").textContent = "Copiar código"; }, 1400);
    } catch (error) {
      setEditorMessage("No se pudo copiar el código", "error");
      console.warn("Ice Code clipboard unavailable", error);
    }
  }

  function fileMode(fileName) {
    const extension = fileName.split(".").pop().toLowerCase();
    if (extension === "html" || extension === "htm") return { mode: "htmlmixed", label: "HTML" };
    if (extension === "css") return { mode: "css", label: "CSS" };
    if (extension === "js" || extension === "mjs") return { mode: "javascript", label: "JavaScript" };
    if (extension === "json") return { mode: { name: "javascript", json: true }, label: "JSON" };
    if (extension === "xml" || extension === "svg") return { mode: "xml", label: "XML" };
    return { mode: "text/plain", label: "Texto" };
  }

  function renderProjectOptions() {
    const select = byId("projectSelect");
    select.replaceChildren();
    for (const project of projects) {
      const option = new Option(project.name || "Proyecto", project.id, false, project.id === activeProject?.id);
      select.add(option);
    }
    if (activeProject) {
      select.value = activeProject.id;
      const name = activeProject.name || "MI SITIO";
      byId("explorerProjectName").textContent = name.toLocaleUpperCase();
      byId("heroProjectName").textContent = name;
      byId("dashboardProjectName").textContent = name;
    }
    renderSpaceList();
  }

  function renderFileTree() {
    const tree = byId("fileTree");
    tree.replaceChildren();
    const files = Object.keys(activeProject?.files || {}).sort((a, b) => {
      if (a === "index.html") return -1;
      if (b === "index.html") return 1;
      return a.localeCompare(b);
    });
    for (const fileName of files) {
      const row = document.createElement("div");
      row.className = "ide-file-row" + (fileName === activeFile ? " is-active" : "");
      const openButton = document.createElement("button");
      openButton.className = "ide-file-button";
      openButton.type = "button";
      openButton.setAttribute("aria-current", fileName === activeFile ? "page" : "false");
      const icon = document.createElement("span");
      icon.className = "ide-file-icon ide-file-icon--" + fileName.split(".").pop().toLowerCase();
      icon.textContent = fileName.endsWith(".html") ? "◇" : fileName.endsWith(".css") ? "#" : fileName.endsWith(".js") ? "JS" : "·";
      const label = document.createElement("span");
      label.className = "ide-file-name";
      label.textContent = fileName;
      openButton.append(icon, label);
      openButton.addEventListener("click", () => selectFile(fileName));
      row.append(openButton);
      if (fileName !== "index.html") {
        const remove = document.createElement("button");
        remove.className = "ide-file-remove";
        remove.type = "button";
        remove.title = `Eliminar ${fileName}`;
        remove.setAttribute("aria-label", `Eliminar ${fileName}`);
        remove.textContent = "×";
        remove.addEventListener("click", () => deleteFile(fileName));
        row.append(remove);
      }
      tree.append(row);
    }
  }

  function renderTabs() {
    const tabs = byId("editorTabs");
    tabs.replaceChildren();
    for (const fileName of openFiles) {
      const tab = document.createElement("div");
      tab.className = "ide-tab" + (fileName === activeFile ? " is-active" : "");
      tab.setAttribute("role", "tab");
      tab.setAttribute("aria-selected", String(fileName === activeFile));
      tab.tabIndex = fileName === activeFile ? 0 : -1;
      const icon = document.createElement("span");
      icon.className = "ide-file-icon ide-file-icon--" + fileName.split(".").pop().toLowerCase();
      icon.textContent = fileName.endsWith(".html") ? "◇" : fileName.endsWith(".css") ? "#" : fileName.endsWith(".js") ? "JS" : "·";
      const label = document.createElement("span");
      label.textContent = fileName;
      const close = document.createElement("button");
      close.className = "ide-tab-close";
      close.type = "button";
      close.textContent = "×";
      close.setAttribute("aria-label", `Cerrar ${fileName}`);
      tab.append(icon, label, close);
      tab.addEventListener("click", () => selectFile(fileName));
      tab.addEventListener("keydown", (event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          selectFile(fileName);
        }
      });
      close.addEventListener("click", (event) => {
        event.stopPropagation();
        closeFile(fileName);
      });
      tabs.append(tab);
    }
  }

  function closeFile(fileName) {
    if (openFiles.length <= 1) return;
    openFiles = openFiles.filter((name) => name !== fileName);
    if (activeFile === fileName) {
      activeFile = openFiles[openFiles.length - 1];
      setEditorFile(activeFile);
      byId("activeLanguage").textContent = fileMode(activeFile).label;
      byId("editorModeLabel").textContent = fileMode(activeFile).label;
    }
    renderTabs();
    renderFileTree();
  }

  function selectFile(fileName) {
    if (!activeProject || !Object.hasOwn(activeProject.files, fileName)) return;
    activeFile = fileName;
    if (!openFiles.includes(fileName)) openFiles.push(fileName);
    renderFileTree();
    renderTabs();
    const language = fileMode(fileName);
    byId("activeLanguage").textContent = language.label;
    byId("editorModeLabel").textContent = language.label;
    if (editor) {
      setEditorFile(fileName);
      editor.focus();
      requestAnimationFrame(() => editor.refresh());
    }
  }

  function setEditorFile(fileName) {
    if (!editor) return;
    suppressEditorChange = true;
    editor.setOption("mode", fileMode(fileName).mode);
    editor.setValue(activeProject?.files?.[fileName] || "");
    suppressEditorChange = false;
  }

  function updateCursorStatus() {
    if (!editor) return;
    const cursor = editor.getCursor();
    byId("cursorPosition").textContent = `Ln ${cursor.line + 1}, Col ${cursor.ch + 1}`;
  }

  function initializeEditor() {
    if (editor || !window.CodeMirror) return;
    editor = window.CodeMirror(byId("codeEditor"), {
      value: activeProject?.files?.[activeFile] || "",
      mode: fileMode(activeFile || "index.html").mode,
      theme: "material-darker",
      lineNumbers: true,
      indentUnit: 2,
      tabSize: 2,
      indentWithTabs: false,
      lineWrapping: false,
      matchBrackets: true,
      autoCloseBrackets: true,
      styleActiveLine: true,
      foldGutter: true,
      gutters: ["CodeMirror-linenumbers", "CodeMirror-foldgutter"],
      extraKeys: {
        "Ctrl-S": saveProject,
        "Cmd-S": saveProject,
        "Ctrl-Enter": refreshPreview
      }
    });
    editor.on("change", () => {
      if (suppressEditorChange || !activeProject || !activeFile) return;
      activeProject.files[activeFile] = editor.getValue();
      markDirty();
      renderFileTree();
    });
    editor.on("cursorActivity", updateCursorStatus);
    updateCursorStatus();
    requestAnimationFrame(() => editor.refresh());
  }

  function markDirty() {
    editVersion += 1;
    setSaveState("Cambios pendientes", "pending");
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => { saveProject(); }, 850);
  }

  async function saveProject() {
    clearTimeout(saveTimer);
    if (!supabase || !activeProject || !userId || savedVersion >= editVersion) return true;
    if (savePromise) {
      await savePromise;
      if (savedVersion < editVersion) return saveProject();
      return true;
    }
    const project = activeProject;
    const version = editVersion;
    const projectName = project.name.trim();
    if (!projectName) {
      setSaveState("Escribe un nombre para guardar", "error");
      byId("projectNameInput").focus();
      return false;
    }
    project.name = projectName;
    setSaveState("Guardando en IceGloo…", "pending");
    savePromise = supabase.from("ice_code_projects")
      .update({ name: projectName, files: project.files, updated_at: new Date().toISOString() })
      .eq("id", project.id)
      .eq("owner_id", userId)
      .select("id")
      .single();
    try {
      const { error } = await savePromise;
      if (error) throw error;
      savedVersion = version;
      byId("projectNameInput").value = projectName;
      renderProjectOptions();
      setSaveState("Guardado en IceGloo", "success");
      if (savedVersion < editVersion) {
        clearTimeout(saveTimer);
        saveTimer = setTimeout(() => { saveProject(); }, 250);
      }
      return true;
    } catch (error) {
      setSaveState("No se pudo guardar", "error");
      byId("accountStatus").textContent = "Revisa tu conexión y pulsa Guardar para volver a intentarlo.";
      byId("accountStatus").dataset.tone = "error";
      console.error("Ice Code save failed", error);
      return false;
    } finally {
      savePromise = null;
    }
  }

  function flushSave() {
    clearTimeout(saveTimer);
    return saveProject();
  }

  function normalizedProject(row) {
    const files = row.files && typeof row.files === "object" && !Array.isArray(row.files) ? row.files : {};
    return { ...row, name: row.name || "Mi sitio", files: { ...files } };
  }

  async function insertProject(name = "Mi sitio") {
    const { data, error } = await supabase.from("ice_code_projects")
      .insert({ owner_id: userId, name, files: { ...DEFAULT_FILES } })
      .select("id, name, files, created_at, updated_at")
      .single();
    if (error) throw error;
    const project = normalizedProject(data);
    projects.unshift(project);
    return project;
  }

  async function openProject(project, { skipSave = false } = {}) {
    if (!project) return;
    if (!skipSave && activeProject && activeProject.id !== project.id) await flushSave();
    activeProject = project;
    const available = Object.keys(project.files || {});
    if (!available.length) project.files = { ...DEFAULT_FILES };
    activeFile = Object.hasOwn(project.files, "index.html") ? "index.html" : Object.keys(project.files)[0];
    openFiles = [activeFile];
    byId("projectNameInput").value = project.name;
    byId("accountStatus").textContent = "";
    renderProjectOptions();
    renderFileTree();
    renderTabs();
    byId("activeLanguage").textContent = fileMode(activeFile).label;
    byId("editorModeLabel").textContent = fileMode(activeFile).label;
    initializeEditor();
    if (editor) {
      setEditorFile(activeFile);
      editor.refresh();
    }
    savedVersion = editVersion;
    setSaveState("Proyecto en IceGloo", "success");
  }

  async function loadProjects() {
    setSaveState("Cargando proyectos…", "pending");
    const { data, error } = await supabase.from("ice_code_projects")
      .select("id, name, files, created_at, updated_at")
      .eq("owner_id", userId)
      .order("updated_at", { ascending: false });
    if (error) throw error;
    projects = (data || []).map(normalizedProject);
    if (!projects.length) projects = [await insertProject("Mi primer sitio")];
    await openProject(projects[0], { skipSave: true });
  }

  async function createProject() {
    const name = window.prompt("Nombre del nuevo proyecto", "Mi sitio nuevo");
    if (name === null) return;
    const cleanName = name.trim().slice(0, 80);
    if (!cleanName) {
      setSaveState("Escribe un nombre para el proyecto", "error");
      return;
    }
    try {
      const project = await insertProject(cleanName);
      await openProject(project, { skipSave: true });
    } catch (error) {
      setSaveState("No se pudo crear el proyecto", "error");
      byId("accountStatus").textContent = "Comprueba la conexión e inténtalo otra vez.";
      byId("accountStatus").dataset.tone = "error";
      console.error("Ice Code project creation failed", error);
    }
  }

  function showNewFileDialog() {
    const dialog = byId("newFileDialog");
    dialog.hidden = false;
    byId("newFileName").value = "";
    byId("newFileName").focus();
  }

  function hideNewFileDialog() {
    byId("newFileDialog").hidden = true;
    byId("newFileButton").focus();
  }

  function addFile(name) {
    const cleanName = name.trim().replaceAll("\\", "/");
    const pieces = cleanName.split("/");
    if (!cleanName || cleanName.length > 80 || pieces.some((part) => !part || part === "." || part === "..") || !/^[\w./-]+$/.test(cleanName)) {
      setSaveState("Usa un nombre de archivo válido", "error");
      return false;
    }
    if (Object.hasOwn(activeProject.files, cleanName)) {
      setSaveState("Ese archivo ya existe", "error");
      return false;
    }
    activeProject.files[cleanName] = "";
    activeFile = cleanName;
    openFiles.push(cleanName);
    renderFileTree();
    renderTabs();
    setEditorFile(cleanName);
    editor.focus();
    byId("activeLanguage").textContent = fileMode(cleanName).label;
    byId("editorModeLabel").textContent = fileMode(cleanName).label;
    markDirty();
    return true;
  }

  function deleteFile(fileName) {
    if (fileName === "index.html" || !activeProject) return;
    if (!window.confirm(`¿Eliminar ${fileName} de este proyecto?`)) return;
    delete activeProject.files[fileName];
    openFiles = openFiles.filter((name) => name !== fileName);
    if (activeFile === fileName) activeFile = openFiles[openFiles.length - 1] || "index.html";
    if (!openFiles.includes(activeFile)) openFiles.push(activeFile);
    renderFileTree();
    renderTabs();
    setEditorFile(activeFile);
    byId("activeLanguage").textContent = fileMode(activeFile).label;
    byId("editorModeLabel").textContent = fileMode(activeFile).label;
    markDirty();
  }

  function makeBlobUrl(content, type) {
    const url = URL.createObjectURL(new Blob([content], { type }));
    previewUrls.push(url);
    return url;
  }

  function refreshPreview() {
    if (!activeProject) return;
    const oldUrls = previewUrls;
    previewUrls = [];
    const files = activeProject.files;
    const source = files["index.html"] || "<!doctype html><html><head><meta charset='utf-8'></head><body><h1>Agrega tu página en index.html</h1></body></html>";
    const documentPreview = new DOMParser().parseFromString(source, "text/html");
    const localUrls = new Map();
    for (const [fileName, content] of Object.entries(files)) {
      if (fileName === "index.html") continue;
      const extension = fileName.split(".").pop().toLowerCase();
      const type = extension === "css" ? "text/css" : extension === "json" ? "application/json" : extension === "svg" ? "image/svg+xml" : "text/javascript";
      localUrls.set(fileName, makeBlobUrl(content, type));
    }
    const filenameFor = (value) => {
      try {
        const url = new URL(value, "https://ice-code.local/");
        if (url.origin !== "https://ice-code.local") return null;
        return decodeURIComponent(url.pathname.replace(/^\/+/, ""));
      } catch { return null; }
    };
    for (const element of documentPreview.querySelectorAll("link[href],script[src],img[src],source[src]")) {
      const attribute = element.hasAttribute("href") ? "href" : "src";
      const target = filenameFor(element.getAttribute(attribute) || "");
      if (target && localUrls.has(target)) element.setAttribute(attribute, localUrls.get(target));
    }
    for (const styleTag of [...documentPreview.querySelectorAll("style")]) {
      const link = documentPreview.createElement("link");
      link.rel = "stylesheet";
      link.href = makeBlobUrl(styleTag.textContent || "", "text/css");
      styleTag.replaceWith(link);
    }
    for (const script of [...documentPreview.querySelectorAll("script:not([src])")]) {
      const sourceCode = script.textContent || "";
      const scriptUrl = makeBlobUrl(sourceCode, "text/javascript");
      script.src = scriptUrl;
      script.textContent = "";
    }
    if (files["styles.css"] && !documentPreview.querySelector('link[rel="stylesheet"]')) {
      const link = documentPreview.createElement("link");
      link.rel = "stylesheet";
      link.href = localUrls.get("styles.css") || makeBlobUrl(files["styles.css"], "text/css");
      documentPreview.head.append(link);
    }
    if (files["app.js"] && !documentPreview.querySelector("script")) {
      const script = documentPreview.createElement("script");
      script.src = localUrls.get("app.js") || makeBlobUrl(files["app.js"], "text/javascript");
      documentPreview.body.append(script);
    }
    const previewHtml = `<!doctype html>\n${documentPreview.documentElement.outerHTML}`;
    const previewUrl = makeBlobUrl(previewHtml, "text/html");
    const frame = byId("livePreview");
    frame.onload = () => {
      for (const url of oldUrls) URL.revokeObjectURL(url);
      frame.onload = null;
    };
    frame.src = previewUrl;
    setEditorMessage("Vista previa actualizada", "success");
  }

  function togglePreview(force) {
    const show = typeof force === "boolean" ? force : byId("previewPane").hidden;
    byId("previewPane").hidden = !show;
    byId("ideWorkspace").classList.toggle("is-preview-active", show);
    byId("previewToggleButton").setAttribute("aria-pressed", String(show));
    if (show) refreshPreview();
    requestAnimationFrame(() => editor?.refresh());
  }

  async function mount(client, user) {
    if (!client || !user?.id) return;
    if (userId === user.id && mountPromise) return mountPromise;
    unmount();
    supabase = client;
    userId = user.id;
    document.body.classList.add("workspace-active");
    byId("accountEmail").textContent = user.email || "Cuenta IceGloo";
    byId("settingsAccountEmail").textContent = user.email || "Cuenta IceGloo";
    const initials = (user.email || "IG").split("@")[0].replace(/[^a-z0-9]/gi, "").slice(0, 2).toLocaleUpperCase() || "IG";
    for (const id of ["sidebarAvatar", "headerAvatar", "settingsAvatar"]) byId(id).textContent = initials;
    setWorkspaceView("code");
    mountPromise = loadProjects().catch((error) => {
      setSaveState("No se pudieron cargar tus proyectos", "error");
      byId("accountStatus").textContent = "Comprueba la conexión de IceGloo e inténtalo de nuevo.";
      byId("accountStatus").dataset.tone = "error";
      console.error("Ice Code project loading failed", error);
    });
    await mountPromise;
  }

  function unmount() {
    clearTimeout(saveTimer);
    if (editor) {
      editor.getWrapperElement().remove();
      editor = null;
    }
    for (const url of previewUrls) URL.revokeObjectURL(url);
    previewUrls = [];
    supabase = null;
    userId = null;
    projects = [];
    activeProject = null;
    activeFile = null;
    openFiles = [];
    mountPromise = null;
    editVersion = 0;
    savedVersion = 0;
    byId("fileTree").replaceChildren();
    byId("editorTabs").replaceChildren();
    byId("projectSelect").replaceChildren();
    byId("previewPane").hidden = true;
    byId("ideWorkspace").classList.remove("is-preview-active");
    document.body.classList.remove("workspace-active");
  }

  byId("projectSelect").addEventListener("change", () => {
    const project = projects.find((candidate) => candidate.id === byId("projectSelect").value);
    openProject(project).catch((error) => console.error("Ice Code project switch failed", error));
  });
  byId("newProjectButton").addEventListener("click", createProject);
  byId("saveProjectButton").addEventListener("click", saveProject);
  byId("copyCodeButton").addEventListener("click", copyActiveCode);
  for (const button of document.querySelectorAll("[data-app-view]")) {
    button.addEventListener("click", () => setWorkspaceView(button.dataset.appView));
  }
  for (const button of document.querySelectorAll("[data-open-view]")) {
    button.addEventListener("click", () => setWorkspaceView(button.dataset.openView));
  }
  byId("workspaceSearch").addEventListener("keydown", (event) => {
    if (event.key === "Enter") {
      event.preventDefault();
      searchWorkspace().catch((error) => console.error("IceGloo workspace search failed", error));
    }
  });
  byId("previewToggleButton").addEventListener("click", () => togglePreview());
  byId("activityPreviewButton").addEventListener("click", () => togglePreview());
  byId("refreshPreviewButton").addEventListener("click", refreshPreview);
  byId("newFileButton").addEventListener("click", showNewFileDialog);
  byId("cancelNewFileButton").addEventListener("click", hideNewFileDialog);
  byId("newFileDialog").addEventListener("click", (event) => {
    if (event.target === byId("newFileDialog")) hideNewFileDialog();
  });
  byId("newFileForm").addEventListener("submit", (event) => {
    event.preventDefault();
    if (addFile(byId("newFileName").value)) hideNewFileDialog();
  });
  byId("projectNameInput").addEventListener("input", () => {
    if (!activeProject) return;
    activeProject.name = byId("projectNameInput").value;
    byId("explorerProjectName").textContent = activeProject.name.trim().toLocaleUpperCase() || "MI SITIO";
    byId("heroProjectName").textContent = activeProject.name.trim() || "Proyecto sin nombre";
    byId("dashboardProjectName").textContent = activeProject.name.trim() || "Proyecto sin nombre";
    const option = byId("projectSelect").selectedOptions[0];
    if (option) option.textContent = activeProject.name.trim() || "Proyecto sin nombre";
    markDirty();
  });

  window.IceCode = { mount, unmount, flushSave };
})();

