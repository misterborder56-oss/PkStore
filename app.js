(() => {
  "use strict";

  const byId = (id) => document.getElementById(id);
  const authPanel = byId("authPanel");
  const accountPanel = byId("accountPanel");
  const status = byId("authStatus");
  const authTitle = byId("authTitle");
  const authSubtitle = byId("authSubtitle");
  const oauthDivider = byId("oauthDivider");
  const googleOAuthButton = byId("googleOAuthButton");
  const rememberSession = byId("rememberSession");
  const storageKey = "icegloo-auth-session";
  const forms = {
    login: byId("loginForm"),
    register: byId("registerForm"),
    recover: byId("recoverForm"),
    updatePassword: byId("updatePasswordForm")
  };

  byId("year").textContent = String(new Date().getFullYear());

  const safeStorage = {
    read(store, key) {
      try { return store.getItem(key); } catch { return null; }
    },
    write(store, key, value) {
      try { store.setItem(key, value); return true; } catch { return false; }
    },
    remove(store, key) {
      try { store.removeItem(key); } catch {}
    }
  };
  const browserStores = {
    local: (() => { try { return window.localStorage; } catch { return null; } })(),
    session: (() => { try { return window.sessionStorage; } catch { return null; } })()
  };

  rememberSession.checked = Boolean(safeStorage.read(browserStores.local, storageKey));

  const sessionStorageAdapter = {
    getItem(key) {
      return safeStorage.read(browserStores.local, key) ?? safeStorage.read(browserStores.session, key);
    },
    setItem(key, value) {
      const primary = rememberSession.checked ? browserStores.local : browserStores.session;
      const secondary = rememberSession.checked ? browserStores.session : browserStores.local;
      safeStorage.remove(secondary, key);
      if (!safeStorage.write(primary, key, value)) safeStorage.write(secondary, key, value);
    },
    removeItem(key) {
      safeStorage.remove(browserStores.local, key);
      safeStorage.remove(browserStores.session, key);
    }
  };

  let supabase = null;
  let recoveryMode = false;
  let currentSession = null;

  function setStatus(message = "", tone = "info") {
    status.textContent = message;
    if (message) status.dataset.tone = tone;
    else delete status.dataset.tone;
  }

  function setAccountStatus(message = "", tone = "info") {
    const accountStatus = byId("accountStatus");
    accountStatus.textContent = message;
    if (message) accountStatus.dataset.tone = tone;
    else delete accountStatus.dataset.tone;
  }

  function setMode(mode, { focus = true, message = "", tone = "info" } = {}) {
    const visibleForm = forms[mode];
    if (!visibleForm) return;

    for (const [name, form] of Object.entries(forms)) form.hidden = name !== mode;
    const tabs = document.querySelector(".auth-tabs");
    tabs.hidden = mode === "recover" || mode === "updatePassword";
    for (const tab of document.querySelectorAll(".auth-tab")) {
      const active = tab.dataset.mode === mode;
      tab.classList.toggle("is-active", active);
      tab.setAttribute("aria-pressed", String(active));
    }
    const showOAuth = mode === "login" || mode === "register";
    oauthDivider.hidden = !showOAuth;
    googleOAuthButton.hidden = !showOAuth;

    const headings = {
      login: ["Qué bueno verte.", "Entra a tu cuenta y vuelve a tu espacio."],
      register: ["Empieza por aquí.", "Crea tu cuenta IceGloo con tu correo electrónico."],
      recover: ["Recupera tu acceso.", "Te enviaremos un enlace si la cuenta puede recibirlo."],
      updatePassword: ["Elige una clave nueva.", "Guarda una contraseña segura para volver a entrar."]
    };
    authTitle.textContent = headings[mode][0];
    authSubtitle.textContent = headings[mode][1];
    setStatus(message, tone);

    if (focus) window.requestAnimationFrame(() => visibleForm.querySelector("input")?.focus({ preventScroll: true }));
  }

  function redirectToCurrentPage() {
    const url = new URL(window.location.href);
    url.search = "";
    url.hash = "";
    return url.toString();
  }

  function renderSession(session) {
    currentSession = session;
    if (recoveryMode) {
      authPanel.hidden = false;
      accountPanel.hidden = true;
      setMode("updatePassword", { focus: false, message: "Enlace válido. Elige una contraseña nueva.", tone: "success" });
      return;
    }

    const user = session?.user;
    authPanel.hidden = Boolean(user);
    accountPanel.hidden = !user;
    if (user) {
      byId("accountEmail").textContent = user.email || "Tu cuenta IceGloo";
      setStatus("");
      setAccountStatus("");
      window.IceCode?.mount(supabase, user);
    } else {
      window.IceCode?.unmount();
      setMode("login", { focus: false });
    }
  }

  function userFacingError(error, action) {
    const message = String(error?.message || "").toLowerCase();
    const statusCode = Number(error?.status || 0);
    if (statusCode === 429 || /rate limit|too many requests|over_email_send_rate_limit/.test(message)) {
      return "Has hecho varios intentos. Espera un momento y vuelve a probar.";
    }
    if (/password should be at least|weak password|password is too short/.test(message)) {
      return "La contraseña debe tener al menos 12 caracteres.";
    }
    if (action === "login" && (/invalid login credentials|invalid credentials|user not found/.test(message) || statusCode === 400)) {
      return "No se pudo iniciar sesión. Revisa el correo y la contraseña.";
    }
    if (/email not confirmed/.test(message)) return "Confirma tu correo desde el enlace que te enviamos y vuelve a entrar.";
    if (action === "oauth" && /unsupported provider|provider.*(disabled|not enabled)|google.*(disabled|not enabled)/.test(message)) {
      return "El acceso con Google aún no está activado en Supabase.";
    }
    if (/network|fetch|failed to fetch/.test(message)) return "No hay conexión con el servicio. Revisa internet e inténtalo otra vez.";
    return "No se pudo completar la solicitud. Inténtalo de nuevo en unos minutos.";
  }

  function setBusy(form, busy) {
    const button = form.querySelector("button[type=submit]");
    if (!button) return;
    if (busy) {
      button.dataset.previousText = button.querySelector("span")?.textContent || button.textContent.trim();
      button.disabled = true;
      button.setAttribute("aria-busy", "true");
      if (button.querySelector("span")) button.querySelector("span").textContent = "Un momento…";
    } else {
      button.disabled = false;
      button.removeAttribute("aria-busy");
      const label = button.querySelector("span");
      if (label && button.dataset.previousText) label.textContent = button.dataset.previousText;
      delete button.dataset.previousText;
    }
  }

  function disableAuth(message) {
    for (const form of Object.values(forms)) {
      for (const button of form.querySelectorAll("button[type=submit]")) button.disabled = true;
    }
    googleOAuthButton.disabled = true;
    setStatus(message, "error");
  }

  async function handleGoogleOAuth() {
    if (!supabase) return;
    googleOAuthButton.disabled = true;
    googleOAuthButton.setAttribute("aria-busy", "true");
    setStatus("Conectando con Google…", "info");
    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo: redirectToCurrentPage(),
          queryParams: { prompt: "select_account" }
        }
      });
      if (error) throw error;
    } catch (error) {
      setStatus(userFacingError(error, "oauth"), "error");
      googleOAuthButton.disabled = false;
      googleOAuthButton.removeAttribute("aria-busy");
    }
  }

  async function handleLogin(event) {
    event.preventDefault();
    const form = forms.login;
    if (!form.reportValidity()) return;
    const email = byId("loginEmail").value.trim();
    const password = byId("loginPassword").value;
    setBusy(form, true);
    setStatus("Comprobando tu acceso…", "info");
    try {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw error;
      byId("loginPassword").value = "";
      setStatus("Acceso confirmado.", "success");
    } catch (error) {
      setStatus(userFacingError(error, "login"), "error");
    } finally {
      setBusy(form, false);
    }
  }

  async function handleRegister(event) {
    event.preventDefault();
    const form = forms.register;
    if (!form.reportValidity()) return;
    const email = byId("registerEmail").value.trim();
    const password = byId("registerPassword").value;
    setBusy(form, true);
    setStatus("Creando tu cuenta…", "info");
    try {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: { emailRedirectTo: redirectToCurrentPage() }
      });
      if (error) throw error;
      byId("registerPassword").value = "";
      if (data.session) {
        setStatus("Tu cuenta está lista.", "success");
      } else {
        setMode("login", { focus: false, message: "Si el correo puede registrarse, te enviaremos un enlace de verificación. Revisa tu bandeja de entrada.", tone: "success" });
      }
    } catch (error) {
      setStatus(userFacingError(error, "register"), "error");
    } finally {
      setBusy(form, false);
    }
  }

  async function handleRecovery(event) {
    event.preventDefault();
    const form = forms.recover;
    if (!form.reportValidity()) return;
    const email = byId("recoverEmail").value.trim();
    setBusy(form, true);
    setStatus("Solicitando el enlace…", "info");
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: redirectToCurrentPage() });
      if (error) throw error;
      setMode("recover", { focus: false, message: "Si el correo corresponde a una cuenta, enviaremos instrucciones para recuperar el acceso.", tone: "success" });
    } catch (error) {
      setStatus(userFacingError(error, "recover"), "error");
    } finally {
      setBusy(form, false);
    }
  }

  async function handlePasswordUpdate(event) {
    event.preventDefault();
    const form = forms.updatePassword;
    if (!form.reportValidity()) return;
    if (!currentSession) {
      recoveryMode = false;
      setMode("login", { message: "Ese enlace ya no es válido. Solicita otro enlace de recuperación.", tone: "error" });
      return;
    }
    const password = byId("newPassword").value;
    setBusy(form, true);
    setStatus("Guardando la contraseña nueva…", "info");
    try {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;
      byId("newPassword").value = "";
      recoveryMode = false;
      setStatus("");
      renderSession(currentSession);
      setAccountStatus("Contraseña actualizada. Ya puedes continuar.", "success");
    } catch (error) {
      setStatus(userFacingError(error, "update-password"), "error");
    } finally {
      setBusy(form, false);
    }
  }

  async function handleSignOut() {
    const button = byId("signOutButton");
    button.disabled = true;
    try {
      await window.IceCode?.flushSave();
      const { error } = await supabase.auth.signOut({ scope: "local" });
      if (error) throw error;
    } catch {
      setAccountStatus("No se pudo cerrar la sesión. Comprueba la conexión e inténtalo de nuevo.", "error");
    } finally {
      button.disabled = false;
    }
  }

  for (const button of document.querySelectorAll("[data-mode]")) {
    button.addEventListener("click", () => {
      const mode = button.dataset.mode;
      recoveryMode = mode === "updatePassword";
      setMode(mode);
    });
  }
  for (const button of document.querySelectorAll("[data-password-target]")) {
    button.addEventListener("click", () => {
      const input = byId(button.dataset.passwordTarget);
      const reveal = input.type === "password";
      input.type = reveal ? "text" : "password";
      button.textContent = reveal ? "Ocultar" : "Mostrar";
      button.setAttribute("aria-label", reveal ? "Ocultar contraseña" : "Mostrar contraseña");
      button.setAttribute("aria-pressed", String(reveal));
    });
  }

  forms.login.addEventListener("submit", handleLogin);
  forms.register.addEventListener("submit", handleRegister);
  forms.recover.addEventListener("submit", handleRecovery);
  forms.updatePassword.addEventListener("submit", handlePasswordUpdate);
  googleOAuthButton.addEventListener("click", handleGoogleOAuth);
  byId("signOutButton").addEventListener("click", handleSignOut);

  const config = window.ICEGLOO_CONFIG;
  if (!window.supabase?.createClient || !config?.supabaseUrl || !config?.supabasePublishableKey) {
    disableAuth("No se pudo iniciar el servicio de acceso. Comprueba la conexión y la configuración de IceGloo.");
    return;
  }

  supabase = window.supabase.createClient(config.supabaseUrl, config.supabasePublishableKey, {
    auth: {
      storage: sessionStorageAdapter,
      storageKey,
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true
    }
  });

  supabase.auth.onAuthStateChange((event, session) => {
    if (event === "PASSWORD_RECOVERY") {
      recoveryMode = true;
      renderSession(session);
      return;
    }
    if (event === "SIGNED_OUT") recoveryMode = false;
    renderSession(session);
  });

  supabase.auth.getSession().then(({ data, error }) => {
    if (error) {
      renderSession(null);
      setStatus("No se pudo comprobar la sesión. Puedes volver a iniciar sesión.", "error");
      return;
    }
    const params = new URLSearchParams(window.location.search);
    if (params.get("type") === "recovery" && !data.session) {
      recoveryMode = false;
      renderSession(null);
      setStatus("El enlace de recuperación ya no es válido. Solicita uno nuevo.", "error");
      return;
    }
    if (params.get("type") === "recovery") recoveryMode = true;
    renderSession(data.session);
  }).catch(() => {
    renderSession(null);
    setStatus("No se pudo comprobar la sesión. Puedes volver a iniciar sesión.", "error");
  });

  if ("serviceWorker" in navigator && window.isSecureContext) {
    window.addEventListener("load", () => navigator.serviceWorker.register("./sw.js").catch(() => {}), { once: true });
  }
})();

