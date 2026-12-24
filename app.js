//////////////////////////////
//ABRIR Y CERRAR REUTILIZABLES
//////////////////////////////

/* ABRIR */
function abrir(id) {
    document.getElementById(id).style.display = "block";
}

/* CERRAR */
function cerrar(id) {
    document.getElementById(id).style.display = "none";
}

/* pantallas que viven dentro del panel lateral */
const PANTALLAS_TIENDA = [
    "DvInicio",
    "DvApk",
    "DvMinijuegos",
    "DvDetalle",
    "DvFile",
    "DvCuenta",
    "DvActualizaciones",
    "DvAjustes",
    "DvSeguridad",
    "DvSoporte",
    "DvDescargas",
    "DvEditor",
    "DvEditarPub",
    "DvDev",
    "DvDevs",
    "DvEnlace",
    "DvVisor",
    "DvPkStudio"
];

/* CERRAR TODO */
function ocultarPantallas() {
    ["DvRegister", "DvLogin", "DvRecuperar", "Shell"].concat(PANTALLAS_TIENDA).forEach(id => cerrar(id));
}

let pantallaActual = "DvInicio";
let pantallaMostrada = "DvInicio";
let vistaAnterior = "DvInicio";
let filtroTipo = "todo";

/* IR A UNA PANTALLA (cierra las demás) */
function ir(id) {
    ocultarPantallas();
    pantallaMostrada = id;

    if (PANTALLAS_TIENDA.includes(id)) {
        abrir("Shell");
        abrir(id);
        marcarMenu(id);

        /* el detalle y el visor recuerdan desde dónde se abrieron */
        if (id !== "DvDetalle" && id !== "DvVisor" && id !== "DvEditor" && id !== "DvEditarPub" && id !== "DvEnlace") {
            pantallaActual = id;
            vistaAnterior = id;
        }
    } else {
        abrir(id);
    }

    /* el CSS sabe qué pantalla se ve (por ejemplo, en el editor se esconde la barra inferior) */
    document.body.dataset.pantalla = id;
    document.body.classList.add("listo");

    /* al salir de la lista de resultados, el buscador se cierra */
    if (id !== "DvApk" && id !== "DvDetalle") salirDelBuscador();

    CerrarMenu();
    window.scrollTo(0, 0);
}

/* resalta la opción del panel lateral, de la barra inferior y de la cabecera */
function marcarMenu(id) {
    if (id === "DvDetalle" || id === "DvVisor" || id === "DvEditor" || id === "DvEditarPub" || id === "DvEnlace") return;

    let botones = Array.from(document.querySelectorAll(".menu-item, .nav-item, .barra-acciones [data-pantalla]"));

    /* si la pantalla no tiene botón propio, se resalta la de la que depende */
    let destino = botones.some(item => item.dataset.pantalla === id)
        ? id
        : (id === "DvSeguridad" ? "DvAjustes" : (id === "DvDev" ? "DvSoporte" : id));

    botones.forEach(item => {
        /* data-tambien: otras pantallas que forman parte de esa sección (Devs: publicar y la guía) */
        let tambien = (item.dataset.tambien || "").split(" ").includes(id);
        let activo = tambien || (item.dataset.pantalla === destino &&
            (!item.dataset.filtro || item.dataset.filtro === filtroTipo));

        item.classList.toggle("activo", activo);
        if (activo) item.setAttribute("aria-current", "page");
        else item.removeAttribute("aria-current");
    });

    if (window.IconosCanvas) IconosCanvas.actualizar();
}

function AbrirMenu() {
    document.getElementById("Menu").classList.add("abierto");
    document.getElementById("Fondo").classList.add("abierto");
    document.body.classList.add("menu-abierto");

    /* el foco pasa al menú (útil con teclado y lectores de pantalla) */
    let cerrarBtn = document.querySelector(".menu-cerrar");
    if (cerrarBtn) cerrarBtn.focus({ preventScroll: true });
}

function CerrarMenu() {
    let menu = document.getElementById("Menu");
    let estabaAbierto = menu.classList.contains("abierto");

    menu.classList.remove("abierto");
    document.getElementById("Fondo").classList.remove("abierto");
    document.body.classList.remove("menu-abierto");

    /* el foco vuelve al botón que abrió el menú */
    if (estabaAbierto && menu.contains(document.activeElement)) {
        let boton = document.querySelector(".menu-btn");
        if (boton && boton.offsetParent) boton.focus({ preventScroll: true });
    }
}

/* Esc cierra el menú lateral */
document.addEventListener("keydown", evento => {
    if (evento.key === "Escape" && document.getElementById("Menu").classList.contains("abierto")) CerrarMenu();
});

document.addEventListener("keydown", evento => {
    if ((evento.ctrlKey || evento.metaKey) && evento.key.toLowerCase() === "k") {
        evento.preventDefault();
        AbrirBuscador();
    }
});


//////////////////////////////
//Navegar entre div
//////////////////////////////

/* inicio */
function InicioBtn() {
    ir("DvInicio");
    mostrarApks();
}

/* aplicaciones */
function ApkBtn() {
    filtroTipo = "archivo";
    ir("DvApk");
    mostrarApks();
}

/* páginas web y html */
function PaginasBtn() {
    filtroTipo = "web";
    ir("DvApk");
    mostrarApks();
}

/* mini juegos */
function MinijuegosBtn() {
    ir("DvMinijuegos");
    mostrarApks();
}

/* chips de la lista: todo, apps o páginas */
function Filtrar(filtro) {
    filtroTipo = filtro;
    ir("DvApk");
    pintarApks();
}

/* escribir en el buscador abre los resultados */
function BuscarInput() {
    if (pantallaActual !== "DvApk") {
        filtroTipo = "todo";
        ir("DvApk");
    }
    pintarApks();
}

/* en el teléfono el buscador se abre con la lupa y ocupa la barra superior */
function AbrirBuscador() {
    document.querySelector(".barra-sup").classList.add("buscando");
    document.getElementById("BuscarApk").focus();
}

/* cierra el buscador y borra lo escrito */
function CerrarBuscador() {
    let caja = document.getElementById("BuscarApk");
    let habiaTexto = caja.value !== "";

    salirDelBuscador();
    if (habiaTexto && pantallaMostrada === "DvApk") pintarApks();
}

function salirDelBuscador() {
    let barra = document.querySelector(".barra-sup");

    document.getElementById("BuscarApk").value = "";
    if (barra) barra.classList.remove("buscando");
}

/* Esc dentro del buscador también lo cierra */
document.getElementById("BuscarApk").addEventListener("keydown", evento => {
    if (evento.key === "Escape") CerrarBuscador();
});

/* descargas guardadas en el dispositivo (funcionan sin internet) */
function DescargasBtn() {
    ir("DvDescargas");
    mostrarDescargas();
}

/* Devs: el botón de publicar, la guía y tus publicaciones (DvDev es solo la guía) */
function DevsBtn() {
    ir("DvDevs");
    mostrarDevs();
}

/* ajuste */
function OpcBtn() {
    ir("DvAjustes");
    aplicarAjustes();
    mostrarCarpeta();
    mostrarAlmacenamiento();
}

/* publicar */
function AbrirDow() {
    ir("DvFile");
}

/* volver desde el detalle */
function CerrarDetalle() {
    ir(vistaAnterior);
    repintar(vistaAnterior);
}

/* login y registro */
function AbrirLogin() {
    ir("DvLogin");
}

function AbrirRegistro() {
    ir("DvRegister");
}

function AbrirRecuperar() {
    document.getElementById("RecEmail").value = document.getElementById("Inpemail").value;
    ["RecCodigo", "RecClave", "RecClave2"].forEach(id => { document.getElementById(id).value = ""; });
    document.getElementById("RecPaso1").hidden = false;
    document.getElementById("RecPaso2").hidden = true;
    ir("DvRecuperar");
}

/* cuenta */
function AbrirCuenta() {
    ir("DvCuenta");
    mostrarCuenta();
}

/* PK Studio pesa cerca de 850 KB, así que su documento se pide solo al abrirlo. */
function AbrirPkStudio() {
    ir("DvPkStudio");
    const marco = document.getElementById("PkStudioMarco");
    const cargando = document.getElementById("PkStudioCargando");

    if (!marco.dataset.cargado) {
        marco.addEventListener("load", () => {
            marco.dataset.cargado = "true";
            cargando.hidden = true;
        }, { once: true });
        marco.src = new URL("pkstudio/index.html", document.baseURI).href;
    }
}

/* actualizaciones */
function AbrirActualizaciones() {
    ir("DvActualizaciones");
    mostrarActualizaciones();
}

/* vuelve a dibujar la pantalla a la que se regresa */
function repintar(id) {
    if (id === "DvInicio") pintarInicio();
    else if (id === "DvApk") pintarApks();
    else if (id === "DvMinijuegos") pintarMinijuegos();
    else if (id === "DvCuenta") mostrarCuenta();
    else if (id === "DvDescargas") mostrarDescargas();
    else if (id === "DvDevs") mostrarDevs();
}


//////////////////////////////
//Temas
//////////////////////////////

/* cada tema es una clase del css (tema-oceano, tema-bosque...); "claro" usa la clase Bdc */
/* colores: fondo, tarjeta y acento (el primero también pinta la barra del navegador) */
const TEMAS = [
    { id: "oscuro", nombre: "Oscuro", colores: ["#0c0d11", "#1e2128", "#2979ff"] },
    { id: "claro", nombre: "Claro", colores: ["#f2f4f8", "#ffffff", "#1f6bff"] },
    { id: "medianoche", nombre: "Medianoche", colores: ["#000000", "#18191d", "#6ea8ff"] },
    { id: "oceano", nombre: "Océano", colores: ["#061219", "#12303e", "#22b8cf"] },
    { id: "bosque", nombre: "Bosque", colores: ["#0a120d", "#193022", "#3fb56b"] },
    { id: "atardecer", nombre: "Atardecer", colores: ["#140d0b", "#2e1f1b", "#ff7a45"] },
    { id: "violeta", nombre: "Violeta", colores: ["#0f0b18", "#241c38", "#9b6bff"] },
    { id: "rosa", nombre: "Rosa", colores: ["#150b12", "#301a29", "#ff5fa2"] },
    { id: "arena", nombre: "Arena", colores: ["#f3ede0", "#fffdf8", "#c0762b"] }
];

/* aplica el tema guardado (si no existe, usa el oscuro) */
function aplicarTema(tema) {
    const cuerpo = document.getElementById("body");
    const elegido = TEMAS.find(t => t.id === tema) || TEMAS[0];

    TEMAS.forEach(t => cuerpo.classList.remove("tema-" + t.id));
    cuerpo.classList.toggle("Bdc", elegido.id === "claro");
    if (elegido.id !== "oscuro" && elegido.id !== "claro") cuerpo.classList.add("tema-" + elegido.id);

    /* la barra del navegador toma el color de fondo del tema */
    document.querySelector('meta[name="theme-color"]').setAttribute("content", elegido.colores[0]);
    pintarTemas(elegido.id);
}

/* botones de tema en ajustes: una vista en miniatura con sus colores (fondo, tarjeta y acento) */
function pintarTemas(activo) {
    const lista = document.getElementById("ListaTemas");

    lista.replaceChildren(...TEMAS.map(tema => {
        const elegido = tema.id === activo;
        const boton = crear("button", "tema-opcion" + (elegido ? " activo" : ""));
        const muestra = crear("span", "tema-muestra");

        boton.type = "button";
        boton.setAttribute("aria-pressed", String(elegido));
        tema.colores.forEach(color => {
            const franja = document.createElement("span");
            franja.style.background = color;
            muestra.append(franja);
        });

        boton.append(muestra, crear("span", "tema-nombre", tema.nombre));
        if (elegido) boton.append(crearIconoUI("confirmar", 20, "tema-check"));
        boton.addEventListener("click", () => ElegirTema(tema.id));
        return boton;
    }));
}

/* cambiar y guardar tema */
function ElegirTema(id) {
    aplicarTema(id);
    localStorage.setItem("temas", id);
}


//////////////////////////////
//Ayudas
//////////////////////////////

const MAX_ARCHIVO = 50 * 1024 * 1024;
const MAX_VIDEO = 40 * 1024 * 1024;
const MAX_HTML = 2 * 1024 * 1024;
const MAX_IMAGEN = 3 * 1024 * 1024;
const MAX_CAPTURAS = 8;

let usuario = null;

/* crea un elemento con clase y texto */
function crear(etiqueta, clase, texto) {
    let elemento = document.createElement(etiqueta);
    elemento.className = clase;
    if (texto) elemento.textContent = texto;
    return elemento;
}

/* crea un botón con texto y acción; "icono" (opcional) es el nombre de un icono de iconos.js */
function crearBoton(texto, clase, accion, icono) {
    let boton = crear("button", clase, icono ? "" : texto);
    boton.type = "button";

    if (icono) {
        boton.append(crearIconoUI(icono, 18));
        if (texto) boton.append(crear("span", "", texto));
        else boton.classList.add("solo-icono");
    }

    boton.addEventListener("click", accion);
    return boton;
}

/* icono de la interfaz dibujado con canvas (iconos.js); "clase" se suma a la del icono */
function crearIconoUI(nombre, tamano, clase, color) {
    let icono = typeof crearIconoCanvas === "function"
        ? crearIconoCanvas(nombre, tamano || 20, color)
        : crear("span", "ico");

    if (clase) icono.classList.add(...clase.split(" ").filter(Boolean));
    return icono;
}

/* ejecuta algo cuando el navegador ya pintó lo último que cambió
   (un marco recién mostrado que se carga al mismo tiempo a veces queda en blanco) */
function despuesDePintar(accion) {
    requestAnimationFrame(() => requestAnimationFrame(accion));
}

/* cambia el icono (y el texto, si hay) de un botón que ya existe */
function ponerBoton(boton, icono, texto) {
    if (texto) boton.replaceChildren(crearIconoUI(icono, 18), crear("span", "", texto));
    else boton.replaceChildren(crearIconoUI(icono, 20));
}

/* etiqueta pequeña con icono (enlace externo, con código, logros...) */
function crearInsignia(icono, texto) {
    let insignia = crear("span", "insignia");
    insignia.append(crearIconoUI(icono, 13), document.createTextNode(texto));
    return insignia;
}

/* título de una sección con su icono */
function crearTituloSeccion(texto, icono) {
    let titulo = crear("h2", "seccion");
    if (icono) titulo.append(crearIconoUI(icono, 20));
    titulo.append(crear("span", "", texto));
    return titulo;
}

/* fila de una lista de acciones: icono, título, explicación y flecha */
function crearFilaAccion(icono, titulo, detalle, accion, peligro) {
    let fila = crear("button", "accion-fila" + (peligro ? " peligro" : ""));
    let marco = crear("span", "accion-icono");
    let texto = crear("span", "accion-texto");

    fila.type = "button";
    marco.append(crearIconoUI(icono, 20));
    texto.append(crear("strong", "", titulo), crear("small", "", detalle));
    fila.append(marco, texto, crearIconoUI("flecha", 18, "accion-flecha"));
    fila.addEventListener("click", accion);
    return fila;
}

/* texto sin mayúsculas ni acentos, para el buscador */
function normalizar(texto) {
    return texto.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}

function formatoFecha(fecha) {
    return new Date(fecha).toLocaleDateString("es");
}

function formatoPromedio(apk) {
    return apk.votos ? "★ " + apk.promedio.toFixed(1) : "★ sin votos";
}

/* las apks se descargan; las páginas y los html se visitan */
function formatoContador(apk) {
    let n = apk.descargas;

    if (apk.tipo === "archivo") return n + (n === 1 ? " descarga" : " descargas");
    if (esMinijuego(apk)) return n + (n === 1 ? " partida" : " partidas");
    return n + (n === 1 ? " visita" : " visitas");
}

/* solo el nombre del contador: descargas, partidas o visitas */
function nombreContador(apk) {
    return formatoContador({ tipo: apk.tipo, categoria: apk.categoria, descargas: 2 }).replace(/^\d+ /, "");
}

/* un archivo html marcado como mini juego */
function esMinijuego(apk) {
    return apk.tipo === "html" && apk.categoria === "minijuego";
}

function nombreTipo(apk) {
    if (apk.tipo === "pagina") return "Página web";
    if (esMinijuego(apk)) return "Mini juego";
    if (apk.tipo === "html") return "Archivo HTML";
    return "App";
}

/* (se conserva por compatibilidad; la interfaz ahora usa iconoTipo, dibujado con canvas) */
function emojiTipo(apk) {
    if (apk.tipo === "pagina") return "🌐";
    if (esMinijuego(apk)) return "🎮";
    if (apk.tipo === "html") return "📄";
    return "📦";
}

/* icono (iconos.js) de cada tipo de publicación */
function iconoTipo(apk) {
    if (apk.tipo === "pagina") return "web";
    if (esMinijuego(apk)) return "juegos";
    if (apk.tipo === "html") return "navegador";
    return "paquete";
}

/* nombre corto del tipo, para las tarjetas */
function nombreTipoCorto(apk) {
    if (apk.tipo === "pagina") return "Web";
    if (esMinijuego(apk)) return "Juego";
    if (apk.tipo === "html") return "HTML";
    return "App";
}

/* icono del contador: descargas, partidas o visitas */
function iconoContador(apk) {
    if (apk.tipo === "archivo") return "descargas";
    if (esMinijuego(apk)) return "reproducir";
    return "ojo";
}

/* calificación con estrella dibujada (en lugar del texto "★") */
function crearCalificacion(apk, clase, tamano) {
    let calif = crear("span", clase);
    calif.append(
        crearIconoUI("estrella", tamano || 14, "", "--estrella"),
        document.createTextNode(apk.votos ? apk.promedio.toFixed(1) : "sin votos")
    );
    return calif;
}

/* círculo con la foto o la inicial del nombre */
function ponerAvatar(elemento, nombre, foto) {
    if (foto) {
        let imagen = document.createElement("img");
        imagen.src = foto;
        imagen.alt = "Foto de " + nombre;
        elemento.replaceChildren(imagen);
    } else {
        elemento.replaceChildren(document.createTextNode(nombre.charAt(0).toUpperCase()));
    }
}

function crearAvatar(nombre, foto) {
    let avatar = crear("span", "avatar chico");
    ponerAvatar(avatar, nombre, foto);
    return avatar;
}

/* icono de la aplicación, o el icono de su tipo (dibujado con canvas) si no tiene */
function crearIcono(apk, clase) {
    if (apk.fotoUrl) {
        let imagen = crear("img", clase);
        imagen.src = apk.fotoUrl;
        imagen.alt = "Icono de " + apk.nombre;
        imagen.decoding = "async";
        return imagen;
    }

    let vacia = crear("div", clase + " vacia");
    let tamano = clase.includes("det-icono") ? 48 : (clase.includes("mini-icono") ? 22 : 44);

    vacia.setAttribute("role", "img");
    vacia.setAttribute("aria-label", nombreTipo(apk));
    vacia.append(crearIconoUI(iconoTipo(apk), tamano));
    return vacia;
}

/* copia al portapapeles (con plan B para navegadores sin permiso) */
async function copiarTexto(texto) {
    try {
        await navigator.clipboard.writeText(texto);
        return true;
    } catch (error) {
        let caja = document.createElement("textarea");
        let copiado = false;

        caja.value = texto;
        caja.style.position = "fixed";
        caja.style.opacity = "0";
        document.body.append(caja);
        caja.select();

        try {
            copiado = document.execCommand("copy");
        } catch (error2) {
            copiado = false;
        }

        caja.remove();
        return copiado;
    }
}


//////////////////////////////
//Registro y login
//////////////////////////////

/* entra a la app con la cuenta ya validada */
function iniciarSesion(perfil) {
    usuario = perfil;
    localStorage.setItem("ultimoUsuario", perfil.id);
    cargarPendiente();
    sincronizarLogros(perfil);
    actualizarMenuUsuario();
    InicioBtn();
}

/* foto, nombre y estado de la sesión arriba del panel lateral */
function actualizarMenuUsuario() {
    let estado = document.getElementById("MenuEstado");
    let avatarTop = document.getElementById("CuentaTopAvatar");
    let nombreTop = document.getElementById("CuentaTopNombre");
    let correoTop = document.getElementById("CuentaTopCorreo");

    if (!usuario) {
        ponerAvatar(document.getElementById("MenuAvatar"), "?", null);
        document.getElementById("MenuNombre").textContent = "sin conexión";
        estado.textContent = navigator.onLine ? "sin sesión" : "sin internet: solo tus descargas";
        estado.dataset.estado = "fuera";
        ponerAvatar(avatarTop, "?", null);
        nombreTop.textContent = "Mi cuenta";
        correoTop.textContent = navigator.onLine ? "Inicia sesión" : "Sin conexión";
        actualizarPanelInicio();
        return;
    }

    ponerAvatar(document.getElementById("MenuAvatar"), usuario.nombre, usuario.foto);
    document.getElementById("MenuNombre").textContent = usuario.nombre;

    if (!navigator.onLine) estado.textContent = "sesión iniciada · sin internet";
    else estado.textContent = Datos.modo === "nube" ? "sesión iniciada" : "sesión iniciada · en este dispositivo";
    estado.dataset.estado = navigator.onLine ? "activa" : "fuera";
    ponerAvatar(avatarTop, usuario.nombre, usuario.foto);
    nombreTop.textContent = usuario.nombre;
    correoTop.textContent = usuario.email;
    actualizarPanelInicio();
}

async function RegistrarBtn() {
    let nombre = document.getElementById("InpName").value.trim();
    let correo = document.getElementById("InpEmail").value.trim();
    let Contrasena = document.getElementById("InpPassword").value;

    if (!nombre || !correo || !Contrasena) {
        alert("Completa todos los campos");
        return;
    }

    if (nombre.length > 20) {
        alert("El nombre es demasiado largo");
        return;
    }

    if (nombre.length < 4) {
        alert("El nombre es demasiado corto");
        return;
    }

    if (Contrasena.length < 8) {
        alert("La contraseña debe tener al menos 8 caracteres");
        return;
    }

    if (!document.getElementById("AceptoTerminos").checked) {
        alert("Debes aceptar los términos y condiciones para registrarte");
        return;
    }

    try {
        let perfil = await Datos.registrar(correo, nombre, Contrasena);

        /* sin perfil: hay que confirmar el correo antes de entrar */
        if (!perfil) {
            alert("Cuenta creada. Revisa tu correo para confirmarla y luego entra.");
            AbrirLogin();
            return;
        }

        iniciarSesion(perfil);
    } catch (error) {
        alert(error.message);
    }
}


async function LoginBtn() {
    let correo = document.getElementById("Inpemail").value.trim();
    let password = document.getElementById("Inppassword").value;

    if (!correo || !password) {
        alert("Completa todos los campos");
        return;
    }

    try {
        iniciarSesion(await Datos.entrar(correo, password));
    } catch (error) {
        alert(error.message);
    }
}

/* Google OAuth: el consentimiento se exige desde ambas pantallas de acceso. */
async function EntrarGoogleBtn(idAceptacion) {
    const aceptacion = document.getElementById(idAceptacion);

    if (!aceptacion || !aceptacion.checked) {
        alert("Debes aceptar los términos y condiciones para continuar con Google.");
        return;
    }

    const botones = Array.from(document.querySelectorAll(".btn-google"));
    botones.forEach(boton => {
        boton.disabled = true;
        boton.setAttribute("aria-busy", "true");
    });

    try {
        await Datos.entrarGoogle();
    } catch (error) {
        alert(error.message || "No se pudo iniciar sesión con Google.");
        botones.forEach(boton => {
            boton.disabled = false;
            boton.removeAttribute("aria-busy");
        });
    }
}

function GoogleRegistroBtn() {
    return EntrarGoogleBtn("AceptoTerminos");
}

function GoogleLoginBtn() {
    return EntrarGoogleBtn("AceptoTerminosGoogleLogin");
}


async function SalirBtn() {
    await enviarTiempo();
    await Datos.salir();
    usuario = null;
    localStorage.removeItem("ultimoUsuario");
    ir("DvLogin");
}


//////////////////////////////
//Mi cuenta
//////////////////////////////

let fotoNueva = null;

/* foto, nombre, números y publicaciones propias */
async function mostrarCuenta() {
    fotoNueva = null;

    document.getElementById("InpCuentaNombre").value = usuario.nombre;
    document.getElementById("CuentaCorreo").textContent = usuario.email;
    ponerAvatar(document.getElementById("AvatarCuenta"), usuario.nombre, usuario.foto);

    try {
        apksCache = await Datos.listarApks();
        let mias = apksCache.filter(a => a.autorId === usuario.id);

        /* descargas (apks) y visitas (páginas y html) por separado */
        let descargas = mias.filter(a => a.tipo === "archivo").reduce((total, a) => total + a.descargas, 0);
        let visitas = mias.filter(a => a.tipo !== "archivo" && !esMinijuego(a)).reduce((total, a) => total + a.descargas, 0);
        let partidas = mias.filter(esMinijuego).reduce((total, a) => total + a.descargas, 0);
        let votos = mias.reduce((total, a) => total + a.votos, 0);
        let suma = mias.reduce((total, a) => total + a.promedio * a.votos, 0);

        document.getElementById("DatoPublicadas").textContent = mias.length;
        document.getElementById("DatoDescargas").textContent = descargas;
        document.getElementById("DatoVisitas").textContent = visitas;
        document.getElementById("DatoPartidas").textContent = partidas;
        Datos.contarMisLogros(usuario)
            .then(total => { document.getElementById("DatoLogros").textContent = total; })
            .catch(() => { document.getElementById("DatoLogros").textContent = "0"; });
        mostrarTiempos();
        document.getElementById("DatoCalificacion").textContent =
            votos ? (suma / votos).toFixed(1) + " / 10" : "—";

        let lista = document.getElementById("MisApks");
        lista.replaceChildren(...(mias.length
            ? mias.map(crearTarjetaApp)
            : [crear("p", "vacio", "Aún no publicaste nada.")]));
    } catch (error) {
        console.log("no se pudieron cargar los números", error);
    }
}

/* vista previa de la foto elegida */
document.getElementById("SubirFoto").addEventListener("change", function () {
    let archivo = this.files[0];
    if (!archivo) return;

    if (archivo.size > MAX_IMAGEN) {
        alert("La foto pesa más de 3 MB");
        this.value = "";
        return;
    }

    fotoNueva = archivo;
    ponerAvatar(document.getElementById("AvatarCuenta"), usuario.nombre, URL.createObjectURL(archivo));
});

async function GuardarCuentaBtn() {
    let nombre = document.getElementById("InpCuentaNombre").value.trim();
    let boton = document.getElementById("BtnGuardarCuenta");

    if (nombre.length < 4 || nombre.length > 20) {
        alert("El nombre debe tener entre 4 y 20 caracteres");
        return;
    }

    boton.disabled = true;

    try {
        usuario = await Datos.actualizarPerfil(usuario.id, { nombre: nombre, foto: fotoNueva });
        fotoNueva = null;
        actualizarMenuUsuario();
        mostrarCuenta();
    } catch (error) {
        alert(error.message);
    }

    boton.disabled = false;
}


//////////////////////////////
//Devs (publicar y lo que publicaste)
//////////////////////////////

/* números y tarjetas de tus publicaciones */
async function mostrarDevs() {
    let lista = document.getElementById("DevsLista");

    if (!usuario) return;

    try {
        apksCache = await Datos.listarApks();
    } catch (error) {
        console.log("no se pudo leer la lista", error);
    }

    let mias = apksCache.filter(a => a.autorId === usuario.id);
    let sumar = filtro => mias.filter(filtro).reduce((total, a) => total + a.descargas, 0);

    document.getElementById("DevsPublicadas").textContent = mias.length;
    document.getElementById("DevsDescargas").textContent = sumar(a => a.tipo === "archivo");
    document.getElementById("DevsVisitas").textContent = sumar(a => a.tipo !== "archivo" && !esMinijuego(a));
    document.getElementById("DevsPartidas").textContent = sumar(esMinijuego);

    lista.replaceChildren(...(mias.length
        ? mias.map(crearTarjetaApp)
        : [crear("p", "vacio", "Todavía no publicaste nada. Toca Publicar para subir tu primera app, página o mini juego.")]));
}


//////////////////////////////
//Publicar
//////////////////////////////

let tipoPublicacion = "archivo";
let accesoPublicacion = "libre";
let categoriaPublicacion = "general";
let origenPublicacion = "subir";
let urlsPrevias = [];

let inpArchivo = document.getElementById("SubirFile");
let inpImagen = document.getElementById("SubirImagen");
let inpCapturas = document.getElementById("SubirCapturas");
let inpVideo = document.getElementById("SubirVideo");

/* apk, página web o html: cambia los campos que se ven */
function ElegirTipo(tipo) {
    tipoPublicacion = tipo;

    document.getElementById("TipoArchivo").classList.toggle("activo", tipo === "archivo");
    document.getElementById("TipoPagina").classList.toggle("activo", tipo === "pagina");
    document.getElementById("TipoHtml").classList.toggle("activo", tipo === "html");

    document.getElementById("InpApkUrl").hidden = tipo !== "pagina";
    document.getElementById("LabelArchivo").hidden = tipo === "pagina";
    document.getElementById("CampoAcceso").hidden = tipo !== "archivo";
    document.getElementById("CampoCategoria").hidden = tipo !== "html";
    document.getElementById("TituloArchivo").textContent = tipo === "html" ? "Archivo HTML" : "Archivo de la apk";

    inpArchivo.accept = tipo === "html" ? ".html,.htm,text/html" : "";
    inpArchivo.value = "";

    actualizarOrigen();
    actualizarSeleccion();
}

/* una apk se puede subir a PkStore o publicar con un enlace (Mega, MediaFire, Drive...) */
function actualizarOrigen() {
    let esArchivo = tipoPublicacion === "archivo";
    let conEnlace = esArchivo && origenPublicacion === "enlace";

    document.getElementById("CampoOrigen").hidden = !esArchivo;
    document.getElementById("OrigenSubir").classList.toggle("activo", !conEnlace);
    document.getElementById("OrigenEnlace").classList.toggle("activo", conEnlace);
    document.getElementById("NotaOrigen").hidden = !conEnlace;

    document.getElementById("InpApkUrl").hidden = !(tipoPublicacion === "pagina" || conEnlace);
    document.getElementById("InpApkUrl").placeholder = conEnlace ? "https://www.mediafire.com/file/..." : "https://mi-pagina.com";
    document.getElementById("InpApkUrl").setAttribute("aria-label", conEnlace ? "enlace de descarga del archivo" : "enlace de la página");
    document.getElementById("LabelArchivo").hidden = tipoPublicacion === "pagina" || conEnlace;

    /* los códigos de un solo uso solo protegen archivos que están en PkStore */
    document.getElementById("CampoAcceso").hidden = !esArchivo || conEnlace;
}

function ElegirOrigen(origen) {
    origenPublicacion = origen;

    if (origen === "enlace") ElegirAcceso("libre");

    actualizarOrigen();
    actualizarSeleccion();
}

/* un archivo html puede ser una página normal o un mini juego */
function ElegirCategoria(categoria) {
    categoriaPublicacion = categoria;

    document.getElementById("CatGeneral").classList.toggle("activo", categoria === "general");
    document.getElementById("CatMinijuego").classList.toggle("activo", categoria === "minijuego");
}

/* descarga libre o con código de un solo uso */
function ElegirAcceso(acceso) {
    accesoPublicacion = acceso;

    document.getElementById("AccesoLibre").classList.toggle("activo", acceso === "libre");
    document.getElementById("AccesoCodigo").classList.toggle("activo", acceso === "codigo");

    document.getElementById("NotaAcceso").hidden = acceso !== "codigo";
    document.getElementById("NotaAcceso").textContent =
        "Se crean " + TOTAL_CODIGOS + " códigos que solo tú puedes ver y copiar. " +
        "Cada código desbloquea la descarga para una persona.";
}

/* muestra lo que se eligió antes de publicar */
function actualizarSeleccion() {
    let archivo = inpArchivo.files[0];
    let imagen = inpImagen.files[0];
    let capturas = Array.from(inpCapturas.files);
    let video = inpVideo.files[0];
    let fila = document.getElementById("PrevCapturas");

    urlsPrevias.forEach(url => URL.revokeObjectURL(url));
    urlsPrevias = [];

    document.getElementById("PrevArchivo").textContent = archivo ? archivo.name : "ningún archivo elegido";
    document.getElementById("PrevIcono").textContent = imagen ? imagen.name : "ningún icono elegido";
    document.getElementById("PrevVideo").textContent = video ? video.name : "un solo video (opcional)";
    document.getElementById("PrevCapturasTexto").textContent =
        capturas.length ? capturas.length + " de " + MAX_CAPTURAS + " imágenes" : "hasta " + MAX_CAPTURAS + " imágenes";

    fila.replaceChildren(...capturas.map(captura => {
        let url = URL.createObjectURL(captura);
        let miniatura = crear("img", "prev-mini");

        urlsPrevias.push(url);
        miniatura.src = url;
        miniatura.alt = captura.name;
        return miniatura;
    }));
}

[inpArchivo, inpImagen, inpVideo].forEach(input => input.addEventListener("change", actualizarSeleccion));

inpCapturas.addEventListener("change", function () {
    if (inpCapturas.files.length > MAX_CAPTURAS) {
        alert("Puedes subir hasta " + MAX_CAPTURAS + " capturas");
        inpCapturas.value = "";
    }
    actualizarSeleccion();
});

async function PublicarBtn() {
    let archivo = inpArchivo.files[0];
    let imagen = inpImagen.files[0];
    let capturas = Array.from(inpCapturas.files);
    let video = inpVideo.files[0];
    let nombre = document.getElementById("InpApkNombre").value.trim();
    let descripcion = document.getElementById("InpApkDescripcion").value.trim();
    let enlace = null;
    let boton = document.getElementById("BtnPublicar");
    let conEnlace = tipoPublicacion === "archivo" && origenPublicacion === "enlace";

    if (tipoPublicacion === "pagina" || conEnlace) {
        enlace = urlSegura(document.getElementById("InpApkUrl").value.trim());
        if (!enlace) {
            alert("Escribe un enlace que empiece por https://");
            return;
        }
        if (!nombre) {
            alert("Escribe un nombre");
            return;
        }
        archivo = null;
    } else {
        if (!archivo) {
            alert("Elige un archivo para publicar");
            return;
        }

        if (tipoPublicacion === "html") {
            if (!/\.html?$/i.test(archivo.name)) {
                alert("El archivo debe terminar en .html");
                return;
            }
            if (archivo.size > MAX_HTML) {
                alert("El archivo html pesa más de 2 MB");
                return;
            }
        } else if (archivo.size > MAX_ARCHIVO) {
            alert("El archivo pesa más de 50 MB");
            return;
        }

        if (!nombre) nombre = archivo.name;
    }

    if (imagen && imagen.size > MAX_IMAGEN) {
        alert("El icono pesa más de 3 MB");
        return;
    }

    if (capturas.some(captura => captura.size > MAX_IMAGEN)) {
        alert("Cada captura debe pesar menos de 3 MB");
        return;
    }

    if (video && video.size > MAX_VIDEO) {
        alert("El video pesa más de 40 MB");
        return;
    }

    boton.disabled = true;

    try {
        await Datos.publicar(usuario, {
            nombre: nombre,
            descripcion: descripcion,
            tipo: tipoPublicacion,
            categoria: tipoPublicacion === "html" ? categoriaPublicacion : "general",
            version: valorDe("InpApkVersion").trim() || "1.0",
            acceso: conEnlace ? "libre" : accesoPublicacion,
            url: enlace,
            archivo: archivo,
            imagen: imagen || null,
            capturas: capturas,
            video: video || null
        });
    } catch (error) {
        alert("No se pudo publicar: " + error.message);
        boton.disabled = false;
        return;
    }

    boton.disabled = false;

    /* limpiar formulario */
    ["InpApkNombre", "InpApkDescripcion", "InpApkUrl", "InpApkVersion"].forEach(id => { document.getElementById(id).value = ""; });
    [inpArchivo, inpImagen, inpCapturas, inpVideo].forEach(input => { input.value = ""; });
    ElegirAcceso("libre");
    ElegirCategoria("general");
    origenPublicacion = "subir";
    ElegirTipo("archivo");

    /* abre lo que acabas de publicar (si tiene códigos, ahí los ves) */
    vistaAnterior = "DvInicio";
    await mostrarApks();
    let nueva = apksCache.find(a => a.autorId === usuario.id);

    if (nueva) abrirDetalle(nueva.id);
    else InicioBtn();
}


//////////////////////////////
//Inicio y lista de aplicaciones
//////////////////////////////

let apksCache = [];

/* tarjeta: icono, tipo, nombre, autor, calificación, contador e insignias */
function crearTarjetaApp(apk) {
    let tarjeta = crear("article", "tarjeta-app");
    let meta = crear("div", "tarjeta-meta");
    let insignias = crear("div", "tarjeta-insignias");
    let contador = crear("span", "tarjeta-contador");

    tarjeta.tabIndex = 0;
    tarjeta.setAttribute("role", "button");
    tarjeta.setAttribute("aria-label", apk.nombre + ", " + nombreTipo(apk) + ", de " + apk.autor);
    tarjeta.dataset.tipo = esMinijuego(apk) ? "juego" : apk.tipo;

    contador.append(crearIconoUI(iconoContador(apk), 14), document.createTextNode(formatoContador(apk)));
    meta.append(crearCalificacion(apk, "tarjeta-calif apk-estrella"), contador);

    /* el tipo (App, Web, HTML o Juego) va en su propia etiqueta; aquí, lo demás */
    if (apk.externa) insignias.append(crearInsignia("enlace", infoEnlace(apk.url).nombre));
    else if (apk.tipo === "archivo" && apk.acceso === "codigo") insignias.append(crearInsignia("candado", "con código"));

    if (esMinijuego(apk) && apk.logrosTotal) {
        insignias.append(crearInsignia("trofeo", apk.logrosTotal + (apk.logrosTotal === 1 ? " logro" : " logros")));
    }

    tarjeta.append(
        crearIcono(apk, "tarjeta-icono"),
        crear("span", "tarjeta-tipo", nombreTipoCorto(apk)),
        crear("strong", "tarjeta-nombre", apk.nombre),
        crear("span", "tarjeta-autor", apk.autor),
        meta,
        insignias
    );

    tarjeta.addEventListener("click", () => abrirDetalle(apk.id));
    tarjeta.addEventListener("keydown", evento => {
        if (evento.key === "Enter") abrirDetalle(apk.id);
    });

    return tarjeta;
}

/* una fila de tarjetas que se mueve hacia los lados ("verTodo" e "icono" son opcionales) */
function crearFila(titulo, lista, verTodo, icono) {
    let bloque = crear("section", "bloque");
    let cabecera = crear("div", "bloque-cab");
    let fila = crear("div", "fila");
    let encabezado = crear("h2", "bloque-titulo");
    let ver = crearBoton("ver todo", "enlace", verTodo || (() => Filtrar("todo")));

    if (icono) encabezado.append(crearIconoUI(icono, 20));
    encabezado.append(crear("span", "", titulo));
    ver.append(crearIconoUI("flecha", 16));

    cabecera.append(encabezado, ver);
    fila.append(...lista.slice(0, 12).map(crearTarjetaApp));
    bloque.append(cabecera, fila);

    return bloque;
}

let heroActual = null;
let heroIndice = 0;

/* Carrusel construido solo con publicaciones reales; si está vacío, muestra una invitación neutra. */
function pintarHero() {
    const imagen = document.getElementById("HeroImagen");
    const etiqueta = document.getElementById("HeroEtiqueta");
    const titulo = document.getElementById("HeroTitulo");
    const descripcion = document.getElementById("HeroDescripcion");
    const accion = document.getElementById("HeroAccion");
    const puntos = document.getElementById("HeroPuntos");
    const candidatas = apksCache.slice().sort((a, b) => (b.descargas || 0) - (a.descargas || 0));
    const slides = candidatas.slice(0, 4);

    if (!slides.length) {
        heroActual = null;
        const arte = crear("div", "hero-arte");
        arte.append(crearIconoUI("juegos", 190));
        imagen.replaceChildren(arte);
        etiqueta.textContent = "PkStore";
        titulo.textContent = "Descubre y comparte";
        descripcion.textContent = "Apps, páginas web y mini juegos en un solo lugar.";
        accion.querySelector("span").textContent = "Explorar ahora";
        puntos.replaceChildren();
        return;
    }

    heroIndice = heroIndice % slides.length;
    heroActual = slides[heroIndice];
    etiqueta.textContent = nombreTipo(heroActual);
    titulo.textContent = heroActual.nombre;
    descripcion.textContent = heroActual.descripcion || ("Publicado por " + heroActual.autor);
    accion.querySelector("span").textContent = "Ver publicación";
    imagen.replaceChildren();

    if (heroActual.fotoUrl) {
        const foto = crear("img", "hero-foto");
        foto.src = heroActual.fotoUrl;
        foto.alt = "";
        foto.decoding = "async";
        imagen.append(foto);
    }

    puntos.replaceChildren(...slides.map((apk, indice) => {
        const boton = crear("button", "hero-punto" + (indice === heroIndice ? " activo" : ""));
        boton.type = "button";
        boton.setAttribute("aria-label", "Mostrar " + apk.nombre);
        boton.setAttribute("aria-pressed", String(indice === heroIndice));
        boton.addEventListener("click", () => { heroIndice = indice; pintarHero(); });
        return boton;
    }));
}

function HeroAbrir() {
    if (heroActual) abrirDetalle(heroActual.id);
    else Filtrar("todo");
}

/* pantalla de inicio: contenido ordenado a partir de datos reales de PkStore */
function pintarInicio() {
    const contenedor = document.getElementById("InicioFilas");
    pintarHero();
    pintarNovedadesInicio();

    if (!apksCache.length) {
        const bloque = crear("section", "inicio-vacio");
        bloque.append(crear("h2", "bloque-titulo", "Publicaciones"), crear("p", "vacio",
            "Aún no hay publicaciones. Cuando se publique una, aparecerá aquí."));
        contenedor.replaceChildren(bloque);
        return;
    }

    const populares = (a, b) => (b.descargas || 0) - (a.descargas || 0);
    const recientes = apksCache.slice().sort((a, b) =>
        Math.max(b.actualizado || 0, b.fecha || 0) - Math.max(a.actualizado || 0, a.fecha || 0));
    const apps = apksCache.filter(a => a.tipo === "archivo").sort(populares);
    const juegos = apksCache.filter(esMinijuego).sort(populares);
    const paginas = apksCache.filter(a => a.tipo !== "archivo" && !esMinijuego(a)).sort(populares);
    const secciones = [
        ["Aplicaciones destacadas", apps, () => Filtrar("archivo"), "apps"],
        ["Juegos populares", juegos, () => MinijuegosBtn(), "juegos"],
        ["Páginas web populares", paginas, () => Filtrar("web"), "web"],
        ["Novedades", recientes, () => Filtrar("todo"), "actualizaciones"]
    ];

    contenedor.replaceChildren(...secciones
        .filter(([, lista]) => lista.length)
        .map(([nombre, lista, verTodo, icono]) => crearFila(nombre, lista, verTodo, icono)));
}

function pintarNovedadesInicio() {
    const lista = document.getElementById("InicioNovedades");
    const actual = ACTUALIZACIONES[0];

    if (!actual) {
        lista.replaceChildren(crear("p", "nota", "No hay novedades para mostrar."));
        return;
    }

    lista.replaceChildren(...actual.cambios.slice(0, 3).map((cambio, indice) => {
        const fila = crear("div", "inicio-novedad");
        const icono = crear("span", "inicio-novedad-icono");
        icono.append(crearIconoUI(indice === 0 ? "actualizaciones" : "estrella", 18));
        fila.append(icono, crear("span", "", cambio));
        return fila;
    }));
}

async function actualizarPanelInicio() {
    const perfil = document.getElementById("InicioAvatar");
    const resumen = document.getElementById("InicioResumen");
    if (!perfil || !resumen) return;

    if (!usuario) {
        ponerAvatar(perfil, "?", null);
        document.getElementById("InicioNombre").textContent = "Inicia sesión";
        document.getElementById("InicioCorreo").textContent = "para ver tu perfil";
        document.getElementById("InicioCuentaAccion").textContent = "Abrir mi cuenta";
        document.getElementById("InicioTiempo").textContent = "—";
        document.getElementById("InicioTiempoDetalle").textContent = "El tiempo aparecerá con tu cuenta activa.";
        resumen.hidden = true;
        return;
    }

    const id = usuario.id;
    ponerAvatar(perfil, usuario.nombre, usuario.foto);
    document.getElementById("InicioNombre").textContent = usuario.nombre;
    document.getElementById("InicioCorreo").textContent = usuario.email;
    document.getElementById("InicioCuentaAccion").textContent = "Gestionar cuenta";
    resumen.hidden = false;
    const mias = apksCache.filter(a => a.autorId === id);
    document.getElementById("InicioPublicadas").textContent = mias.length;
    document.getElementById("InicioLogros").textContent = "…";

    try {
        const [logros, tiempos] = await Promise.all([Datos.contarMisLogros(usuario), tiemposActuales()]);
        if (!usuario || usuario.id !== id) return;
        document.getElementById("InicioLogros").textContent = logros;
        const total = tiempos.apks + tiempos.paginas + tiempos.minijuegos;
        document.getElementById("InicioTiempo").textContent = formatoTiempo(total);
        document.getElementById("InicioTiempoDetalle").textContent =
            formatoTiempo(tiempos.apks) + " en apps · " + formatoTiempo(tiempos.paginas) + " en páginas · " + formatoTiempo(tiempos.minijuegos) + " en juegos";
    } catch (error) {
        document.getElementById("InicioLogros").textContent = "—";
        document.getElementById("InicioTiempo").textContent = "—";
        document.getElementById("InicioTiempoDetalle").textContent = "No se pudieron cargar tus estadísticas.";
    }
}

/* dibuja la lista aplicando el filtro y el buscador */
function pintarApks() {
    let lista = document.getElementById("ListaApks");
    let texto = normalizar(document.getElementById("BuscarApk").value.trim());

    let titulos = { todo: "Todo", archivo: "Apps", web: "Páginas y HTML" };
    document.getElementById("TituloLista").textContent = texto ? "Resultados" : titulos[filtroTipo];

    document.getElementById("FiltroTodo").classList.toggle("activo", filtroTipo === "todo");
    document.getElementById("FiltroArchivo").classList.toggle("activo", filtroTipo === "archivo");
    document.getElementById("FiltroWeb").classList.toggle("activo", filtroTipo === "web");

    let filtradas = apksCache.filter(apk => {
        let delTipo = filtroTipo === "todo" ||
            (filtroTipo === "archivo" && apk.tipo === "archivo") ||
            (filtroTipo === "web" && apk.tipo !== "archivo" && !esMinijuego(apk));

        return delTipo && normalizar(apk.nombre + " " + apk.descripcion + " " + apk.autor).includes(texto);
    });

    if (!filtradas.length) {
        lista.replaceChildren(crear("p", "vacio", apksCache.length
            ? "No hay resultados."
            : "Aún no hay aplicaciones. Entra a Devs y toca Publicar para subir la primera."));
        return;
    }

    lista.replaceChildren(...filtradas.map(crearTarjetaApp));
}

/* lee todo de nuevo y dibuja inicio y lista */
async function mostrarApks() {
    try {
        apksCache = await Datos.listarApks();
    } catch (error) {
        console.log("no se pudo leer la lista", error);
        apksCache = [];
    }

    pintarInicio();
    actualizarPanelInicio();
    pintarApks();
    pintarMinijuegos();
}

/* sección de mini juegos */
async function pintarMinijuegos() {
    let lista = document.getElementById("ListaMinijuegos");
    let juegos = apksCache.filter(esMinijuego);

    lista.replaceChildren(...(juegos.length
        ? juegos.map(crearTarjetaApp)
        : [crear("p", "vacio", "Todavía no hay mini juegos. Publica un archivo HTML y elige la categoría “mini juego”.")]));

    /* cuánto llevas jugando */
    if (usuario && pantallaMostrada === "DvMinijuegos") {
        let total = await tiemposActuales();
        document.getElementById("TiempoMinijuegos").textContent = "Llevas " + formatoTiempo(total.minijuegos) + " jugando.";
    }
}


//////////////////////////////
//Detalle: descripción, capturas, calificación y comentarios
//////////////////////////////

/* abre el detalle de una aplicación */
async function abrirDetalle(id) {
    ir("DvDetalle");
    document.getElementById("ContenidoDetalle").replaceChildren(crear("p", "nota", "cargando..."));
    await refrescarDetalle(id);
}

/* vuelve a leer los datos y dibuja el detalle */
async function refrescarDetalle(id) {
    try {
        apksCache = await Datos.listarApks();

        let apk = apksCache.find(a => a.id === id);
        if (!apk) {
            CerrarDetalle();
            return;
        }

        apkDetalleActual = apk;

        let propia = apk.autorId === usuario.id;
        let conCodigo = apk.tipo === "archivo" && apk.acceso === "codigo";

        let [miVoto, comentarios, descargada, desbloqueo, codigos, guardada, logros, misLogros] = await Promise.all([
            Datos.miVoto(usuario, id),
            Datos.comentarios(id),
            Datos.yaDescargue(usuario, id),
            conCodigo && !propia ? Datos.estadoDesbloqueo(usuario, id) : null,
            conCodigo && propia ? Datos.codigos(id) : null,
            apk.tipo === "html" ? leerOfflineUno(claveOffline(apk)) : null,
            esMinijuego(apk) ? Datos.listarLogros(id).catch(() => []) : [],
            esMinijuego(apk) ? logrosDelUsuario(usuario, id) : {}
        ]);

        pintarDetalle(apk, { miVoto, comentarios, descargada, desbloqueo, codigos, guardada: Boolean(guardada), logros, misLogros });
    } catch (error) {
        alert(error.message);
        CerrarDetalle();
    }
}

function pintarDetalle(apk, datos) {
    let contenido = document.getElementById("ContenidoDetalle");
    let propia = apk.autorId === usuario.id;

    let grid = crear("div", "det-grid");
    let principal = crear("div", "det-principal");
    let lado = crear("aside", "panel-lado");

    /* icono, nombre y autor */
    let cabecera = crear("div", "det-cabecera");
    let info = crear("div", "det-info");
    let autor = crear("div", "det-autor");
    let insignias = crear("div", "det-badges");

    autor.append(crearAvatar(apk.autor, apk.autorFoto), crear("span", "", apk.autor));
    insignias.append(crearInsignia(iconoTipo(apk), nombreTipo(apk)), crear("span", "insignia", "v" + apk.version));
    if (apk.tipo === "archivo" && apk.acceso === "codigo") insignias.append(crearInsignia("candado", "descarga con código"));
    if (apk.externa) insignias.append(crearInsignia("enlace", "enlace de " + infoEnlace(apk.url).nombre));

    info.append(crear("h1", "det-titulo", apk.nombre), autor, insignias);
    cabecera.append(crearIcono(apk, "det-icono"), info);
    principal.append(cabecera);

    /* números: calificación, contador y tipo */
    let stats = crear("div", "det-stats");
    [
        ["estrella", apk.votos ? apk.promedio.toFixed(1) : "—", apk.votos + (apk.votos === 1 ? " voto" : " votos")],
        [iconoContador(apk), String(apk.descargas), nombreContador(apk)],
        [iconoTipo(apk), nombreTipoCorto(apk), "tipo"]
    ].forEach(([icono, valor, nombre]) => {
        let stat = crear("div", "det-stat");
        let numero = crear("strong", "");

        numero.append(crearIconoUI(icono, 18, "", icono === "estrella" ? "--estrella" : null), crear("span", "det-stat-valor", valor));
        stat.append(numero, crear("span", "", nombre));
        stats.append(stat);
    });
    principal.append(stats);

    /* descargar, desbloquear o abrir */
    principal.append(crearAcciones(apk, datos));

    /* herramientas de quien publicó */
    if (propia) {
        let herramientas = crear("div", "guardado-botones det-herramientas");

        herramientas.append(crearBoton("Editar publicación", "btn azul chico", () => AbrirEditarPub(apk), "editar"));
        if (esMinijuego(apk)) herramientas.append(crearBoton("Guía para desarrolladores", "btn chico", () => AbrirDev(), "desarrollador"));

        principal.append(herramientas);
    }

    /* video y capturas */
    if (apk.videoUrl || apk.capturas.length) {
        let carrusel = crear("div", "carrusel");

        if (apk.videoUrl) {
            let video = crear("video", "car-video");
            video.src = apk.videoUrl;
            video.controls = true;
            video.preload = "metadata";
            video.setAttribute("playsinline", "");
            carrusel.append(video);
        }

        apk.capturas.forEach((url, i) => {
            let captura = crear("img", "car-img");
            captura.src = url;
            captura.alt = "Captura " + (i + 1) + " de " + apk.nombre;
            captura.loading = "lazy";
            captura.addEventListener("click", () => AbrirLightbox(url));
            carrusel.append(captura);
        });

        principal.append(crearTituloSeccion("Vista previa", "imagenes"), carrusel);
    }

    /* descripción */
    if (apk.descripcion) {
        principal.append(crearTituloSeccion("Acerca de", "info"), crear("p", "det-texto", apk.descripcion));
    }

    /* novedades de la versión */
    if (apk.notasVersion) {
        principal.append(crearTituloSeccion("Novedades de la versión " + apk.version, "actualizaciones"), crear("p", "det-texto", apk.notasVersion));
    }

    /* logros del mini juego */
    if (esMinijuego(apk)) principal.append(...crearSeccionLogros(apk, datos, propia));

    /* calificar del 1 al 10 */
    let calif = crear("div", "calif");
    let numeroCalif = crear("div", "calif-numero");

    numeroCalif.append(crearIconoUI("estrella", 30, "", "--estrella"), document.createTextNode(apk.votos ? apk.promedio.toFixed(1) : "—"));
    calif.append(numeroCalif);

    if (propia) {
        calif.append(crear("p", "nota", "No puedes calificar tu propia publicación."));
    } else {
        let puntos = crear("div", "puntos");

        for (let i = 1; i <= 10; i++) {
            let punto = crear("button", "chip punto" + (i === datos.miVoto ? " activo" : ""), String(i));
            punto.type = "button";
            punto.setAttribute("aria-label", "calificar con " + i);
            punto.addEventListener("click", () => CalificarBtn(apk.id, i));
            puntos.append(punto);
        }
        calif.append(puntos);
    }
    principal.append(crearTituloSeccion("Calificación", "estrella"), calif);

    /* códigos de descarga: solo para quien publicó */
    if (propia && datos.codigos) principal.append(crearTituloSeccion("Códigos de descarga", "candado"), crearPanelCodigos(datos.codigos, apk.id));

    /* comentarios */
    principal.append(crearTituloSeccion("Comentarios (" + datos.comentarios.length + ")", "soporte"));

    if (!datos.comentarios.length) principal.append(crear("p", "nota", "Sé el primero en comentar."));
    datos.comentarios.forEach(c => principal.append(crearComentario(apk.id, c)));

    let formulario = crear("div", "form-comentario");
    let caja = crear("input", "input");
    let enviar = crearBoton("", "btn azul circular", () => ComentarBtn(apk.id), "mensaje");

    caja.id = "InpComentario";
    caja.type = "text";
    caja.maxLength = 300;
    caja.placeholder = "escribe un comentario";
    caja.setAttribute("aria-label", "escribe un comentario");
    caja.addEventListener("keydown", evento => {
        if (evento.key === "Enter") ComentarBtn(apk.id);
    });

    enviar.setAttribute("aria-label", "comentar");
    formulario.append(caja, enviar);
    principal.append(formulario);

    /* eliminar (solo quien la publicó) */
    if (propia) {
        let eliminar = crearBoton("Eliminar publicación", "btn peligro ancho", () => EliminarBtn(apk.id), "eliminar");
        eliminar.style.marginTop = "28px";
        principal.append(eliminar);
    }

    /* panel derecho: información y más del autor */
    let informacion = crear("div", "panel");
    informacion.append(crear("h3", "panel-titulo", "Información"));
    informacion.firstChild.prepend(crearIconoUI("info", 20));
    [
        ["Publicado por", apk.autor],
        ["Fecha", formatoFecha(apk.fecha)],
        ["Tipo", nombreTipo(apk)],
        ["Versión", apk.version],
        ...(apk.actualizado ? [["Actualizada", formatoFecha(apk.actualizado)]] : []),
        [nombreContador(apk).charAt(0).toUpperCase() + nombreContador(apk).slice(1), String(apk.descargas)],
        ["Calificación", apk.votos ? apk.promedio.toFixed(1) + " / 10" : "sin votos"]
    ].forEach(([nombre, valor]) => {
        let fila = crear("div", "info-fila");
        fila.append(crear("span", "", nombre), crear("strong", "", valor));
        informacion.append(fila);
    });
    if (apk.tipo === "archivo") {
        let fila = crear("div", "info-fila");
        fila.append(crear("span", "", "Descarga"), crear("strong", "", apk.externa ? "enlace de " + infoEnlace(apk.url).nombre : (apk.acceso === "codigo" ? "con código" : "libre")));
        informacion.append(fila);
    }
    lado.append(informacion);

    /* cualquiera puede avisar si algo está mal (menos quien lo publicó) */
    if (!propia) {
        let aviso = crear("div", "panel panel-form");
        let tituloAviso = crear("h3", "panel-titulo");

        tituloAviso.append(crearIconoUI("alerta", 20), crear("span", "", "¿Algo está mal?"));
        aviso.append(
            tituloAviso,
            crear("p", "nota", "Avísanos si esta publicación es peligrosa, engañosa o rompe las reglas."),
            crearBoton("Reportar publicación", "btn chico", () => ReportarBtn(apk), "alerta")
        );
        lado.append(aviso);
    }

    let masDelAutor = apksCache.filter(a => a.autorId === apk.autorId && a.id !== apk.id).slice(0, 5);
    if (masDelAutor.length) {
        let mas = crear("div", "panel");
        let tituloMas = crear("h3", "panel-titulo");

        tituloMas.append(crearIconoUI("usuario", 20), crear("span", "", "Más de " + apk.autor));
        mas.append(tituloMas, ...masDelAutor.map(crearMiniFila));
        lado.append(mas);
    }

    grid.append(principal, lado);
    contenido.replaceChildren(grid);
}

/* fila pequeña: icono, nombre y calificación */
function crearMiniFila(apk) {
    let fila = crear("div", "mini-fila");
    let texto = crear("div", "mini-texto");

    fila.tabIndex = 0;
    fila.setAttribute("role", "button");

    texto.append(crear("span", "", apk.nombre), crearCalificacion(apk, "mini-calif", 12));
    fila.append(crearIcono(apk, "mini-icono"), texto);

    fila.addEventListener("click", () => abrirDetalle(apk.id));
    fila.addEventListener("keydown", evento => {
        if (evento.key === "Enter") abrirDetalle(apk.id);
    });
    return fila;
}

/* el botón principal cambia según el tipo y el estado de la descarga */
function crearAcciones(apk, datos) {
    let caja = crear("div", "acciones");

    if (apk.tipo === "pagina") {
        caja.append(crearBoton("Abrir página", "btn azul ancho", () => AbrirPagina(apk), "web"));

        if (urlSegura(apk.url)) caja.append(crear("p", "nota", "abre " + new URL(apk.url).hostname));
        return caja;
    }

    if (apk.tipo === "html") {
        let lista = crear("div", "acciones-lista");

        caja.append(crearBoton(esMinijuego(apk) ? "Jugar" : "Abrir en pantalla completa", "btn azul ancho", () => AbrirVisor(apk),
            esMinijuego(apk) ? "juego-seguir" : "expandir"));

        /* el editor solo lo ve quien publicó el archivo */
        if (apk.autorId === usuario.id) {
            lista.append(crearFilaAccion("editar", "Editar archivo", "Solo tú puedes editar este archivo.", () => AbrirEditor(apk)));
        }

        lista.append(crearFilaAccion("instalar", "Agregar a la pantalla principal",
            "Agrégalo a tu pantalla principal para abrirlo directo, sin entrar a PkStore.", () => AgregarInicioBtn(apk)));

        if (datos.guardada) {
            lista.append(crearFilaAccion("eliminar", "Quitar del dispositivo",
                "Guardada en este dispositivo: se abre también sin internet.", () => QuitarOfflineBtn(apk), true));
        } else {
            lista.append(crearFilaAccion("descargas", "Descargar para usar sin internet",
                "Descárgala para abrirla sin internet.", () => GuardarOfflineBtn(apk)));
        }

        caja.append(lista);
        return caja;
    }

    /* el archivo está en un enlace externo (Mega, MediaFire, Drive...) */
    if (apk.externa) {
        let sitio = infoEnlace(apk.url);

        if (datos.descargada) {
            caja.append(
                crearBoton("Abrir enlace", "btn azul ancho", () => abrirArchivoBtn(apk), "enlace"),
                crear("p", "nota", "Ya la descargaste. Toca Abrir enlace para volver a abrir " + sitio.nombre + ".")
            );
        } else {
            caja.append(
                crearBoton("Descargar", "btn azul ancho", () => AbrirEnlaceExterno(apk), "descargas"),
                crear("p", "nota", "El archivo está en " + sitio.nombre + ", un sitio externo.")
            );
        }

        return caja;
    }

    /* ya la descargó: solo puede abrirla */
    if (datos.descargada) {
        caja.append(
            crearBoton("Abrir", "btn azul ancho", () => abrirArchivoBtn(apk), "paquete"),
            crear("p", "nota", "Ya la descargaste. Toca Abrir para abrirla.")
        );
        return caja;
    }

    /* con código y todavía bloqueada */
    if (datos.desbloqueo && !datos.desbloqueo.desbloqueada) {
        let candado = crear("div", "candado");
        let fila = crear("div", "form-comentario");
        let campo = crear("input", "input");
        let tituloCandado = crear("strong", "candado-titulo");

        campo.id = "InpCodigo";
        campo.type = "text";
        campo.maxLength = 20;
        campo.placeholder = "XXXX-XXXX-XXXX";
        campo.autocomplete = "off";
        campo.setAttribute("aria-label", "código de descarga");
        campo.addEventListener("keydown", evento => {
            if (evento.key === "Enter") DesbloquearBtn(apk.id);
        });

        tituloCandado.append(crearIconoUI("candado", 18), crear("span", "", "Descarga con código"));
        fila.append(campo, crearBoton("Desbloquear", "btn azul", () => DesbloquearBtn(apk.id), "candado"));
        candado.append(
            tituloCandado,
            crear("p", "nota", "Pídele un código de un solo uso a quien la publicó."),
            fila
        );
        caja.append(candado);
        return caja;
    }

    caja.append(crearBoton("Descargar", "btn azul ancho", () => DescargarBtn(apk), "descargas"));

    /* desbloqueada con código: durante la primera hora se puede desactivar */
    if (datos.desbloqueo && datos.desbloqueo.desbloqueada) {
        let minutos = 60 - Math.floor((Date.now() - datos.desbloqueo.canjeadoEn) / 60000);

        if (minutos > 0) {
            caja.append(
                crear("p", "nota", "Enlace activo. Durante " + minutos + " min más puedes desactivarlo y el código se restablece."),
                crearBoton("Desactivar enlace", "btn peligro chico", () => DesactivarBtn(apk.id), "cerrar")
            );
        } else {
            caja.append(crear("p", "nota", "Enlace activo."));
        }
    }

    return caja;
}

function crearComentario(apkId, comentario) {
    let fila = crear("div", "comentario");
    let cuerpo = crear("div", "comentario-cuerpo");
    let autor = crear("div", "comentario-autor", comentario.autor);

    autor.append(crear("span", "comentario-fecha", formatoFecha(comentario.fecha)));
    cuerpo.append(autor, crear("p", "comentario-texto", comentario.texto));
    fila.append(crearAvatar(comentario.autor, comentario.foto), cuerpo);

    /* cada quien puede borrar sus comentarios */
    if (comentario.autorId === usuario.id) {
        let borrar = crear("button", "apk-borrar");
        borrar.type = "button";
        borrar.append(crearIconoUI("eliminar", 18));
        borrar.setAttribute("aria-label", "borrar comentario");
        borrar.addEventListener("click", async () => {
            if (!confirm("¿Borrar este comentario?")) return;
            try {
                await Datos.borrarComentario(comentario.id);
                await refrescarDetalle(apkId);
            } catch (error) {
                alert(error.message);
            }
        });
        fila.append(borrar);
    }

    return fila;
}

/* abrir una página: cuenta una visita */
async function AbrirPagina(apk) {
    let enlace = urlSegura(apk.url);

    if (!enlace) {
        alert("El enlace no es válido");
        return;
    }

    window.open(enlace, "_blank", "noopener");

    /* mientras estás en la otra pestaña se cuenta como tiempo en páginas (aproximado) */
    salidaExterna = Date.now();

    try {
        await Datos.contar(usuario, apk);
        await refrescarDetalle(apk.id);
    } catch (error) {
        alert(error.message);
    }
}

/* descargar una apk: cuenta una sola vez por persona */
async function DescargarBtn(apk) {
    try {
        /* si elegiste una carpeta, el permiso se pide ya (con el toque del botón) */
        let carpeta = await carpetaConPermiso();
        let enlace = await Datos.archivoUrl(usuario, apk, true);
        let enCarpeta = false;

        if (carpeta) {
            try {
                await escribirEnCarpeta(carpeta, enlace, apk.nombreArchivo || apk.nombre);
                enCarpeta = true;
            } catch (error) {
                console.log("no se pudo usar la carpeta, se descarga normal", error);
            }
        }

        if (!enCarpeta) {
            let a = document.createElement("a");

            a.href = enlace;
            a.download = apk.nombreArchivo;
            document.body.append(a);
            a.click();
            a.remove();
        }

        await Datos.contar(usuario, apk);
        await guardarRegistroApk(apk, Date.now());

        if (enCarpeta) alert("Guardada en la carpeta «" + carpeta.name + "»");
        await refrescarDetalle(apk.id);
    } catch (error) {
        alert(error.message);
        refrescarDetalle(apk.id);
    }
}

async function abrirArchivoBtn(apk) {
    try {
        await abrirArchivo(apk);
    } catch (error) {
        alert(error.message);
    }
}

/* abre el archivo ya descargado en una pestaña nueva (no cuenta otra descarga) */
async function abrirArchivo(apk) {
    /* un enlace externo se abre directo */
    if (apk.externa) {
        let enlace = urlSegura(apk.url);

        if (!enlace) throw new Error("El enlace no es válido");

        window.open(enlace, "_blank", "noopener");
        return;
    }

    /* se abre la pestaña ya, para que el navegador no la bloquee */
    let ventana = window.open("", "_blank");

    try {
        let enlace = await Datos.archivoUrl(usuario, apk, false);

        if (ventana) ventana.location.href = enlace;
        else window.location.href = enlace;
    } catch (error) {
        if (ventana) ventana.close();
        throw error;
    }
}

async function CalificarBtn(apkId, puntos) {
    try {
        await Datos.calificar(usuario, apkId, puntos);
        await refrescarDetalle(apkId);
    } catch (error) {
        alert(error.message);
    }
}

async function ComentarBtn(apkId) {
    let texto = document.getElementById("InpComentario").value.trim();
    if (!texto) return;

    try {
        await Datos.comentar(usuario, apkId, texto);
        await refrescarDetalle(apkId);
    } catch (error) {
        alert(error.message);
    }
}

async function EliminarBtn(apkId) {
    if (!confirm("¿Eliminar esta publicación? No se puede deshacer.")) return;

    try {
        await Datos.eliminar(apkId);
        await mostrarApks();
        CerrarDetalle();
    } catch (error) {
        alert(error.message);
    }
}


//////////////////////////////
//Códigos de descarga
//////////////////////////////

/* quien descarga: usa un código para desbloquear el enlace */
async function DesbloquearBtn(apkId) {
    let codigo = document.getElementById("InpCodigo").value.trim();

    if (!codigo) {
        alert("Escribe el código");
        return;
    }

    try {
        await Datos.canjear(usuario, apkId, codigo);
        await refrescarDetalle(apkId);
    } catch (error) {
        alert(error.message);
    }
}

/* durante la primera hora: el código vuelve a estar disponible */
async function DesactivarBtn(apkId) {
    if (!confirm("¿Desactivar el enlace? El código se restablece y tendrás que usar uno nuevo para descargar.")) return;

    try {
        await Datos.desactivarEnlace(usuario, apkId);
        await refrescarDetalle(apkId);
    } catch (error) {
        alert(error.message);
        refrescarDetalle(apkId);
    }
}

/* quien publicó: ve y copia sus códigos */
function crearPanelCodigos(codigos, apkId) {
    let panel = crear("div", "codigos");
    let cabecera = crear("div", "codigos-cab");
    let rejilla = crear("div", "codigos-grid");
    let libres = codigos.filter(c => !c.usado);

    /* si por algún error no se crearon, se pueden generar desde aquí */
    if (!codigos.length) {
        panel.append(
            crear("p", "nota", "Aún no se generaron los códigos de esta publicación."),
            crearBoton("Generar " + TOTAL_CODIGOS + " códigos", "btn azul chico", async () => {
                try {
                    await Datos.generarCodigos(apkId);
                    await refrescarDetalle(apkId);
                } catch (error) {
                    alert(error.message);
                }
            })
        );
        return panel;
    }

    cabecera.append(
        crear("span", "nota", "Solo tú los ves. " + libres.length + " de " + codigos.length + " disponibles."),
        crearBoton("copiar disponibles", "chip", async function () {
            let copiado = await copiarTexto(libres.map(c => c.codigo).join("\n"));
            this.textContent = copiado ? "¡copiados!" : "no se pudo copiar";
            setTimeout(() => { this.textContent = "copiar disponibles"; }, 1800);
        })
    );

    codigos.forEach(c => {
        let fila = crear("div", "codigo-fila" + (c.usado ? " usado" : ""));

        fila.append(
            crear("code", "", c.codigo),
            c.usado
                ? crear("span", "nota", "usado")
                : crearBoton("copiar", "chip", async function () {
                    let copiado = await copiarTexto(c.codigo);
                    this.textContent = copiado ? "¡copiado!" : "error";
                    setTimeout(() => { this.textContent = "copiar"; }, 1500);
                })
        );
        rejilla.append(fila);
    });

    panel.append(cabecera, rejilla);
    return panel;
}


//////////////////////////////
//Capturas en grande
//////////////////////////////
function AbrirLightbox(url) {
    document.getElementById("LightboxImg").src = url;
    document.getElementById("Lightbox").hidden = false;
}

function CerrarLightbox() {
    document.getElementById("Lightbox").hidden = true;
}

document.addEventListener("keydown", evento => {
    if (evento.key !== "Escape") return;

    /* si los términos están abiertos, Esc solo los cierra */
    if (document.getElementById("Terminos").style.display === "block") {
        cerrarTerminos();
        return;
    }

    CerrarLightbox();

    /* con un juego abierto, Esc pausa o sigue; con un archivo HTML, Esc cierra el visor */
    if (pantallaMostrada === "DvVisor") {
        if (visorEsJuego()) AlternarPausa();
        else CerrarVisor();
    }
});


//////////////////////////////
//Guardar para usar sin internet
//////////////////////////////

/* descarga el html y lo deja en el dispositivo */
/* guarda en el dispositivo el html, su icono y sus datos (para abrirlo sin internet) */
async function guardarCopiaOffline(apk) {
    let html = await Datos.htmlTexto(apk);
    let icono = await crearIconoPng(apk.fotoUrl, apk.nombre, 192);
    let logros = [];

    if (esMinijuego(apk)) {
        try {
            logros = await Datos.listarLogros(apk.id);
        } catch (error) {
            logros = [];
        }
    }

    await guardarOffline({
        clave: claveOffline(apk),
        apkId: apk.id,
        nombre: apk.nombre,
        autor: apk.autor,
        categoria: apk.categoria,
        icono: icono,
        logros: logros,
        html: html,
        guardadoEn: Date.now()
    });

    /* pide al navegador no borrar lo guardado cuando falte espacio */
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist();
}

async function GuardarOfflineBtn(apk) {
    try {
        await guardarCopiaOffline(apk);
        await refrescarDetalle(apk.id);
    } catch (error) {
        alert("No se pudo descargar: " + error.message);
    }
}

/* abre la página del juego lista para agregarla a la pantalla principal (sin pasar por la tienda) */
async function AgregarInicioBtn(apk) {
    try {
        /* se guarda también en el dispositivo para que abra sin internet */
        if (!(await leerOfflineUno(claveOffline(apk)))) {
            if (!navigator.onLine) throw new Error("Necesitas internet para preparar el acceso directo");
            await guardarCopiaOffline(apk);
        }

        irAlJuego(urlJugar(apk.id, true));
    } catch (error) {
        alert(error.message);
    }
}

function AgregarInicioGuardado(item) {
    irAlJuego(urlJugar(item.apkId || idDeClave(item.clave), true));
}

function irAlJuego(url) {
    /* con PkStore instalada, el navegador no deja crear accesos directos desde dentro de la app */
    if (esAppInstalada()) {
        copiarTexto(url);
        alert("Estás usando PkStore como app y desde aquí el navegador no deja crear accesos directos. " +
            "Copié el enlace del juego: pégalo en tu navegador (Chrome o Safari) y agrégalo desde ahí.");
        return;
    }

    location.href = url;
}

async function QuitarOfflineBtn(apk) {
    if (!confirm("¿Quitar esta página del dispositivo? Ya no se abrirá sin internet.")) return;

    await borrarOffline(claveOffline(apk));
    await refrescarDetalle(apk.id);
}

/* las apks no se guardan aquí (el archivo queda en las descargas del teléfono): solo se anota que las descargaste */
async function guardarRegistroApk(apk, fecha) {
    await guardarOffline({
        clave: claveOffline(apk),
        tipo: "archivo",
        apkId: apk.id,
        nombre: apk.nombre,
        autor: apk.autor,
        usuarioId: usuario.id,
        guardadoEn: fecha
    });
}

/* con internet: agrega a la lista las apks que descargaste antes de esta función */
async function sincronizarApksDescargadas() {
    try {
        let [ids, apks, guardados] = await Promise.all([
            Datos.misDescargas(usuario),
            Datos.listarApks(),
            leerOffline()
        ]);

        apksCache = apks;

        for (let id of ids) {
            let apk = apks.find(a => a.id === id && a.tipo === "archivo");

            if (apk && !guardados.some(g => g.clave === claveOffline(apk))) {
                await guardarRegistroApk(apk, null);
            }
        }
    } catch (error) {
        console.log("no se pudieron revisar las descargas", error);
    }
}

/* fila de una página html guardada: se abre sin internet */
function crearFilaGuardada(item) {
    let fila = crear("div", "guardado");
    let texto = crear("div", "guardado-texto");
    let botones = crear("div", "guardado-botones");

    texto.append(
        crear("strong", "", item.nombre),
        crear("small", "", "de " + item.autor + ", guardada el " + formatoFecha(item.guardadoEn))
    );

    botones.append(
        crearBoton("Abrir", "btn azul chico", () => AbrirVisorGuardado(item), item.categoria === "minijuego" ? "juego-seguir" : "expandir"),
        crearBoton("Acceso directo", "btn chico", () => AgregarInicioGuardado(item), "instalar"),
        crearBoton("Quitar", "btn peligro chico", async () => {
            if (!confirm("¿Quitar esta página del dispositivo?")) return;
            await borrarOffline(item.clave);
            mostrarDescargas();
        }, "eliminar")
    );

    let icono = crear("div", "guardado-icono");
    icono.append(crearIconoUI(item.categoria === "minijuego" ? "juegos" : "navegador", 24));

    fila.append(icono, texto, botones);
    return fila;
}

/* fila de una apk descargada: necesita internet para abrirse */
function crearFilaApk(item) {
    let fila = crear("div", "guardado");
    let texto = crear("div", "guardado-texto");
    let botones = crear("div", "guardado-botones");
    let sinRed = !navigator.onLine;
    let abrirBtn = crearBoton(sinRed ? "Sin internet" : "Abrir", "btn azul chico", () => abrirApkGuardada(item), sinRed ? "sin-red" : "paquete");

    abrirBtn.disabled = sinRed;

    texto.append(
        crear("strong", "", item.nombre),
        crear("small", "", "de " + item.autor + (item.guardadoEn ? ", descargada el " + formatoFecha(item.guardadoEn) : ", descargada")),
        crear("small", "", "necesita internet para abrirse")
    );

    botones.append(
        abrirBtn,
        crearBoton("Quitar de la lista", "btn chico", async () => {
            /* queda marcada como oculta para que no vuelva a aparecer sola */
            item.oculto = true;
            await guardarOffline(item);
            mostrarDescargas();
        }, "cerrar")
    );

    let icono = crear("div", "guardado-icono");
    icono.append(crearIconoUI("paquete", 24));

    fila.append(icono, texto, botones);
    return fila;
}

/* abre el archivo de una apk descargada (hace falta internet) */
async function abrirApkGuardada(item) {
    let apk = apksCache.find(a => a.id === item.apkId);

    try {
        if (!apk) {
            apksCache = await Datos.listarApks();
            apk = apksCache.find(a => a.id === item.apkId);
        }

        if (!apk) {
            alert("Esta aplicación ya no está disponible");
            return;
        }

        await abrirArchivo(apk);
    } catch (error) {
        alert(error.message);
    }
}

/* lista de lo guardado: páginas html (sin internet) y apks descargadas (con internet) */
async function mostrarDescargas() {
    let lista = document.getElementById("ListaDescargas");
    let guardados = [];

    if (navigator.onLine && usuario) await sincronizarApksDescargadas();

    try {
        guardados = await leerOffline();
    } catch (error) {
        console.log("no se pudo leer lo guardado", error);
    }

    let dueno = usuario ? usuario.id : localStorage.getItem("ultimoUsuario");
    let paginas = guardados.filter(i => i.tipo !== "archivo").sort((a, b) => b.guardadoEn - a.guardadoEn);
    let apks = guardados.filter(i => i.tipo === "archivo" && i.usuarioId === dueno && !i.oculto)
        .sort((a, b) => (b.guardadoEn || 0) - (a.guardadoEn || 0));

    lista.replaceChildren(
        crearTituloSeccion("Páginas HTML (sin internet)", "navegador"),
        ...(paginas.length
            ? paginas.map(crearFilaGuardada)
            : [crear("p", "nota", "Todavía no guardaste ninguna. Abre un archivo HTML y toca “Descargar para usar sin internet”.")]),
        crearTituloSeccion("Apps descargadas", "paquete"),
        ...(apks.length
            ? apks.map(crearFilaApk)
            : [crear("p", "nota", "Cuando descargues una apk aparecerá aquí.")])
    );
}


//////////////////////////////
//Visualizador de archivos html (pantalla completa, con pausa)
//////////////////////////////
let apkVisor = null;
let origenVisor = "detalle";
let visorPausado = false;
let segundosPartida = 0;
let htmlVisor = "";
let progresoVisor = {};
let ignorarProgresoHasta = 0;
let logrosVisor = { definiciones: [], desbloqueados: [] };

/* pantalla completa del dispositivo (algunos navegadores no la permiten: igual se ve a todo el ancho) */
function pedirPantallaCompleta(forzar) {
    let raiz = document.documentElement;

    /* el ajuste "abrir en pantalla completa" solo cuenta cuando se abre solo, no cuando tocas el botón */
    if (!forzar && !ajustes.pantallaCompleta) return;

    if (!document.fullscreenElement && raiz.requestFullscreen) {
        raiz.requestFullscreen().catch(() => console.log("sin pantalla completa"));
    }
}

function AlternarPantallaCompleta() {
    if (document.fullscreenElement) document.exitFullscreen();
    else pedirPantallaCompleta(true);
}

/* reloj de la partida (no avanza en pausa) */
function actualizarRelojPartida() {
    let minutos = Math.floor(segundosPartida / 60);
    let segundos = String(segundosPartida % 60).padStart(2, "0");

    document.getElementById("VisorTiempo").textContent = minutos + ":" + segundos;
}

/* manda la orden de pausa o de seguir al juego */
function mandarPausa(valor) {
    let ventana = document.getElementById("VisorMarco").contentWindow;

    if (ventana) ventana.postMessage({ pkPausa: valor }, "*");
}

/* pide al juego que mande ya su progreso (localStorage) */
function mandarGuardarYa() {
    let ventana = document.getElementById("VisorMarco").contentWindow;

    if (ventana) ventana.postMessage({ pkGuardarYa: true }, "*");
}

/* ¿lo que está abierto es un mini juego? (si no, es un archivo HTML: solo se puede cerrar) */
function visorEsJuego() {
    return Boolean(apkVisor) && esMinijuego(apkVisor);
}

/* mini juego: reloj, pausa, pantalla completa y menú de pausa; archivo HTML: solo el botón de cerrar */
function prepararModoVisor() {
    let juego = visorEsJuego();
    let insignia = document.querySelector("#VisorInsignia canvas");

    document.getElementById("DvVisor").classList.toggle("modo-juego", juego);
    document.getElementById("DvVisor").classList.toggle("modo-html", !juego);
    document.getElementById("VisorSubtitulo").textContent = juego ? "Mini juego" : "Archivo HTML";
    document.getElementById("VisorCerrar").setAttribute("aria-label", juego ? "salir del juego" : "cerrar el visor");
    if (insignia) insignia.dataset.icono = juego ? "juegos" : "navegador";
    document.getElementById("VisorPkPausa").hidden = !juego;
    document.querySelectorAll(".visor-pk-solo-juego").forEach(elemento => { elemento.hidden = !juego; });
}

function pintarTemasVisor() {
    const colores = document.getElementById("VisorTemas");
    if (!colores) return;

    colores.replaceChildren(...TEMAS.map(tema => {
        const boton = crear("button", "visor-pk-color");
        boton.type = "button";
        boton.title = tema.nombre;
        boton.setAttribute("aria-label", "Cambiar al tema " + tema.nombre);
        boton.style.setProperty("--tema-color", tema.colores[2]);
        boton.setAttribute("aria-pressed", String((localStorage.getItem("temas") || "oscuro") === tema.id));
        boton.addEventListener("click", () => {
            ElegirTema(tema.id);
            colores.querySelectorAll(".visor-pk-color").forEach(x => x.setAttribute("aria-pressed", String(x === boton)));
        });
        return boton;
    }));
}

function AlternarMenuVisor(abrir) {
    const menu = document.getElementById("VisorPkMenu");
    const fab = document.getElementById("VisorPkFab");
    const visible = typeof abrir === "boolean" ? abrir : menu.hidden;
    menu.hidden = !visible;
    fab.setAttribute("aria-expanded", String(visible));
    if (visible) pintarTemasVisor();
}

function inicializarVisorFlotante() {
    const contenedor = document.getElementById("VisorPk");
    const fab = document.getElementById("VisorPkFab");
    if (!contenedor || !fab) return;

    try {
        const guardada = JSON.parse(localStorage.getItem("pkstore-visor-fab") || "null");
        if (guardada && Number.isFinite(guardada.x) && Number.isFinite(guardada.y)) {
            contenedor.style.left = guardada.x + "px";
            contenedor.style.top = guardada.y + "px";
            contenedor.style.right = "auto";
            contenedor.style.bottom = "auto";
        }
    } catch (error) {}

    let inicio = null;
    let movido = false;
    let ignorarClick = false;

    fab.addEventListener("pointerdown", evento => {
        if (evento.button !== 0) return;
        const caja = contenedor.getBoundingClientRect();
        inicio = { id: evento.pointerId, x: evento.clientX, y: evento.clientY, left: caja.left, top: caja.top };
        movido = false;
        fab.setPointerCapture(evento.pointerId);
    });
    fab.addEventListener("pointermove", evento => {
        if (!inicio || inicio.id !== evento.pointerId) return;
        const dx = evento.clientX - inicio.x;
        const dy = evento.clientY - inicio.y;
        if (!movido && Math.hypot(dx, dy) < 7) return;
        movido = true;
        evento.preventDefault();
        const x = Math.max(8, Math.min(window.innerWidth - contenedor.offsetWidth - 8, inicio.left + dx));
        const y = Math.max(8, Math.min(window.innerHeight - contenedor.offsetHeight - 8, inicio.top + dy));
        contenedor.style.left = x + "px";
        contenedor.style.top = y + "px";
        contenedor.style.right = "auto";
        contenedor.style.bottom = "auto";
    });
    const terminar = evento => {
        if (!inicio || inicio.id !== evento.pointerId) return;
        if (movido) {
            localStorage.setItem("pkstore-visor-fab", JSON.stringify({
                x: contenedor.offsetLeft,
                y: contenedor.offsetTop
            }));
            ignorarClick = true;
            setTimeout(() => { ignorarClick = false; }, 0);
        }
        inicio = null;
    };
    fab.addEventListener("pointerup", terminar);
    fab.addEventListener("pointercancel", terminar);
    fab.addEventListener("click", () => {
        if (ignorarClick) return;
        AlternarMenuVisor();
    });
}

inicializarVisorFlotante();

function pausarVisor() {
    /* los archivos HTML no tienen pausa */
    if (visorPausado || !visorEsJuego()) return;

    visorPausado = true;
    mandarPausa(true);

    /* el menú de pausa muestra el tiempo de la partida y los logros conseguidos */
    let total = logrosVisor.definiciones.length;
    let tengo = logrosVisor.definiciones.filter(d => logrosVisor.desbloqueados.includes(d.clave)).length;

    document.getElementById("VisorPausaTiempo").textContent = document.getElementById("VisorTiempo").textContent;
    document.getElementById("VisorPausaLogros").hidden = !total;
    document.getElementById("VisorPausaLogrosTexto").textContent = tengo + " de " + total + (total === 1 ? " logro" : " logros");

    document.getElementById("VisorPausa").hidden = false;
    ponerBoton(document.getElementById("BtnPausa"), "juego-seguir");
    document.getElementById("BtnPausa").setAttribute("aria-label", "seguir");
    document.getElementById("VisorPkPausa").querySelector("span").textContent = "Continuar";
    ponerBoton(document.getElementById("VisorPkPausa"), "juego-seguir");
    document.getElementById("VisorPkPausa").setAttribute("aria-label", "continuar");
}

function seguirVisor() {
    visorPausado = false;
    mandarPausa(false);
    document.getElementById("VisorPausa").hidden = true;
    ponerBoton(document.getElementById("BtnPausa"), "juego-pausa");
    document.getElementById("BtnPausa").setAttribute("aria-label", "pausa");
    document.getElementById("VisorPkPausa").querySelector("span").textContent = "Pausar / continuar";
    ponerBoton(document.getElementById("VisorPkPausa"), "juego-pausa");
    document.getElementById("VisorPkPausa").setAttribute("aria-label", "pausa");
}

function AlternarPausa() {
    if (visorPausado) seguirVisor();
    else pausarVisor();
}

/* recarga el juego con su progreso guardado (o sin él, si se acaba de borrar) */
function recargarVisor(guardarAntes) {
    segundosPartida = 0;
    actualizarRelojPartida();
    seguirVisor();

    if (guardarAntes) mandarGuardarYa();

    /* se espera un instante para recibir el último progreso antes de recargar */
    setTimeout(() => {
        document.getElementById("VisorMarco").srcdoc = "";
        setTimeout(() => { document.getElementById("VisorMarco").srcdoc = prepararHtml(htmlVisor, progresoVisor, logrosVisor); }, 50);
    }, guardarAntes ? 80 : 0);
}

/* empieza de nuevo: vuelve a cargar la página y el reloj en cero (el progreso guardado se queda) */
function ReiniciarVisor() {
    recargarVisor(true);
}

/* borra lo que el juego guardó en este dispositivo y lo vuelve a empezar */
async function BorrarProgresoBtn() {
    if (!apkVisor || !confirm("¿Borrar el progreso guardado de este juego? No se puede deshacer.")) return;

    /* el juego viejo todavía puede mandar su progreso al cerrarse: se ignora un momento */
    ignorarProgresoHasta = Date.now() + 800;

    await borrarProgreso(apkVisor.id);
    progresoVisor = {};
    recargarVisor(false);
}

/* cuántas veces se pidió mostrar algo en el visor (solo cuenta el último pedido) */
let cargaVisor = 0;

function mostrarVisor(titulo, html) {
    htmlVisor = html;
    segundosPartida = 0;
    actualizarRelojPartida();
    seguirVisor();

    document.getElementById("VisorTitulo").textContent = titulo;
    document.getElementById("VisorPausaNombre").textContent = titulo;

    /* el marco se carga cuando el visor ya está en pantalla */
    let turno = ++cargaVisor;
    despuesDePintar(() => {
        if (turno !== cargaVisor) return;
        document.getElementById("VisorMarco").srcdoc = prepararHtml(htmlVisor, progresoVisor, logrosVisor);
    });
}

/* el juego manda su "localStorage" y aquí se guarda en este dispositivo */
window.addEventListener("message", evento => {
    let marco = document.getElementById("VisorMarco");

    if (!apkVisor || evento.source !== marco.contentWindow || !evento.data) return;

    /* el juego avisa que la persona logró algo */
    if (typeof evento.data.pkLogro === "string") {
        manejarLogro(evento.data.pkLogro);
        return;
    }

    if (!evento.data.pkAlmacen) return;
    if (Date.now() < ignorarProgresoHasta) return;

    progresoVisor = limpiarProgreso(evento.data.pkAlmacen);
    guardarProgreso(apkVisor.id, progresoVisor).catch(error => console.log("no se pudo guardar el progreso", error));
});

/* desde el detalle: usa la copia guardada si existe; si no, la descarga ahora */
async function AbrirVisor(apk) {
    /* debe ir antes de cualquier espera para que el navegador lo permita */
    pedirPantallaCompleta();

    apkVisor = apk;
    origenVisor = "detalle";
    progresoVisor = {};
    logrosVisor = { definiciones: [], desbloqueados: [] };
    prepararModoVisor();
    ir("DvVisor");
    document.body.style.overflow = "hidden";
    mostrarVisor(apk.nombre, "<p style='font-family:sans-serif'>cargando...</p>");

    try {
        let guardada = await leerOfflineUno(claveOffline(apk));
        let html;

        /* con internet se muestra la versión más nueva (y se actualiza la copia guardada) */
        if (navigator.onLine) {
            try {
                html = await Datos.htmlTexto(apk);

                if (guardada) {
                    guardada.html = html;
                    await guardarOffline(guardada);
                }
            } catch (error) {
                console.log("se usa la copia guardada", error);
            }
        }

        if (html === undefined && guardada) html = guardada.html;
        if (html === undefined) throw new Error("No se pudo cargar el archivo");

        progresoVisor = await leerProgreso(apk.id);

        /* los logros del juego (y la copia guardada se actualiza con ellos) */
        let definiciones = await cargarLogrosVisor(apk, guardada);

        if (guardada && navigator.onLine && definiciones.length) {
            guardada.logros = definiciones;
            await guardarOffline(guardada);
        }

        mostrarVisor(apk.nombre, html);

        /* cuenta la visita (o la partida) solo si hay internet */
        try {
            await Datos.contar(usuario, apk);
        } catch (error) {
            console.log("no se contó la visita", error);
        }
    } catch (error) {
        alert(error.message);
        terminarVisor();
    }
}

/* desde Descargas: no necesita internet ni cuenta */
async function AbrirVisorGuardado(item) {
    pedirPantallaCompleta();

    let id = item.apkId || idDeClave(item.clave);

    apkVisor = { id: id, tipo: "html", categoria: item.categoria || "general" };
    origenVisor = "descargas";
    prepararModoVisor();
    progresoVisor = await leerProgreso(id);
    await cargarLogrosVisor(apkVisor, item);
    ir("DvVisor");
    document.body.style.overflow = "hidden";
    mostrarVisor(item.nombre, item.html);
}

function CerrarVisor() {
    /* se pide el último progreso y se espera un instante a recibirlo antes de cerrar */
    mandarGuardarYa();
    setTimeout(terminarVisor, 80);
}

function terminarVisor() {
    cargaVisor++;
    seguirVisor();
    document.getElementById("VisorMarco").srcdoc = "";
    AlternarMenuVisor(false);
    document.body.style.overflow = "";

    if (document.fullscreenElement) document.exitFullscreen();

    if (origenVisor === "descargas") {
        ir("DvDescargas");
        mostrarDescargas();
    } else {
        abrirDetalle(apkVisor.id);
    }
}


//////////////////////////////
//Tiempo de uso (apks, páginas y mini juegos)
//////////////////////////////
const CATEGORIAS_TIEMPO = ["apks", "paginas", "minijuegos"];

let tiempoPendiente = { apks: 0, paginas: 0, minijuegos: 0 };
let apkDetalleActual = null;
let salidaExterna = null;

/* segundos 1 a 1 de cada sección; los que no se pudieron enviar quedan guardados en el dispositivo */
function categoriaDe(apk) {
    if (!apk) return null;
    if (apk.tipo === "archivo") return "apks";
    return esMinijuego(apk) ? "minijuegos" : "paginas";
}

/* en qué sección estás ahora (null = no cuenta) */
function categoriaDeUso() {
    switch (pantallaMostrada) {
        case "DvApk": return filtroTipo === "archivo" ? "apks" : (filtroTipo === "web" ? "paginas" : null);
        case "DvMinijuegos": return "minijuegos";
        case "DvDetalle": return categoriaDe(apkDetalleActual);
        case "DvVisor": return visorPausado ? null : categoriaDe(apkVisor);
        default: return null;
    }
}

function duenoTiempo() {
    return usuario ? usuario.id : localStorage.getItem("ultimoUsuario");
}

function formatoTiempo(segundos) {
    if (segundos < 60) return segundos + " s";

    let minutos = Math.floor(segundos / 60);
    if (minutos < 60) return minutos + " min";

    return Math.floor(minutos / 60) + " h " + (minutos % 60) + " min";
}

function guardarPendiente() {
    let dueno = duenoTiempo();
    if (dueno) localStorage.setItem("tiempoPendiente:" + dueno, JSON.stringify(tiempoPendiente));
}

/* recupera lo que quedó sin enviar la última vez */
function cargarPendiente() {
    let dueno = duenoTiempo();
    if (!dueno) return;

    let guardado = JSON.parse(localStorage.getItem("tiempoPendiente:" + dueno) || "{}");
    CATEGORIAS_TIEMPO.forEach(c => { tiempoPendiente[c] = Math.max(tiempoPendiente[c], guardado[c] || 0); });

    recogerTiempoJugador();
}

/* el tiempo jugado desde un acceso directo (jugar.html) se suma aquí la próxima vez que abres PkStore */
function recogerTiempoJugador() {
    let dueno = duenoTiempo();
    if (!dueno) return;

    let clave = "tiempoJugador:" + dueno;
    let jugado = JSON.parse(localStorage.getItem(clave) || "{}");

    CATEGORIAS_TIEMPO.forEach(c => { tiempoPendiente[c] += jugado[c] || 0; });
    localStorage.removeItem(clave);
    guardarPendiente();
}

/* envía los segundos acumulados (de a 10 minutos como máximo por vez) */
async function enviarTiempo() {
    if (!usuario || !navigator.onLine) return;

    for (let categoria of CATEGORIAS_TIEMPO) {
        while (tiempoPendiente[categoria] > 0) {
            let segundos = Math.min(tiempoPendiente[categoria], 600);

            tiempoPendiente[categoria] -= segundos;

            try {
                await Datos.sumarTiempo(usuario, categoria, segundos);
            } catch (error) {
                tiempoPendiente[categoria] += segundos;
                guardarPendiente();
                return;
            }
        }
    }

    guardarPendiente();
}

/* lo guardado + lo que todavía no se envió */
async function tiemposActuales() {
    let total = { apks: 0, paginas: 0, minijuegos: 0 };

    try {
        total = await Datos.misTiempos(usuario);
    } catch (error) {
        console.log("no se pudo leer el tiempo", error);
    }

    CATEGORIAS_TIEMPO.forEach(c => { total[c] += tiempoPendiente[c]; });
    return total;
}

async function mostrarTiempos() {
    let total = await tiemposActuales();

    document.getElementById("TiempoApks").textContent = formatoTiempo(total.apks);
    document.getElementById("TiempoPaginas").textContent = formatoTiempo(total.paginas);
    document.getElementById("TiempoJuegos").textContent = formatoTiempo(total.minijuegos);
}

let segundosSinEnviar = 0;

setInterval(() => {
    if (document.hidden) return;

    /* el reloj de la partida solo avanza si el juego no está en pausa */
    if (pantallaMostrada === "DvVisor" && !visorPausado) {
        segundosPartida++;
        actualizarRelojPartida();
    }

    let categoria = categoriaDeUso();
    if (!categoria || !duenoTiempo()) return;

    tiempoPendiente[categoria]++;
    segundosSinEnviar++;

    if (segundosSinEnviar >= 30) {
        segundosSinEnviar = 0;
        guardarPendiente();
        enviarTiempo();
    }
}, 1000);

document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
        /* si sales de la pestaña con un juego abierto, se pausa solo */
        if (pantallaMostrada === "DvVisor" && ajustes.pausaAutomatica) pausarVisor();

        guardarPendiente();
        enviarTiempo();
        return;
    }

    recogerTiempoJugador();

    /* volviste de una página externa: ese rato cuenta como tiempo en páginas */
    if (salidaExterna) {
        let segundos = Math.min(Math.round((Date.now() - salidaExterna) / 1000), 7200);

        salidaExterna = null;
        if (duenoTiempo() && segundos > 0) tiempoPendiente.paginas += segundos;
    }
});

window.addEventListener("pagehide", guardarPendiente);


//////////////////////////////
//Carpeta de descargas (ajustes)
//////////////////////////////

/* solo algunos navegadores (Chrome y Edge de computadora) dejan elegir una carpeta */
const soportaCarpeta = typeof window.showDirectoryPicker === "function";

const guardarCarpeta = manija => operacionOffline("readwrite", tienda => tienda.put({ clave: "carpeta", manija: manija }), "ajustes");
const borrarCarpeta = () => operacionOffline("readwrite", tienda => tienda.delete("carpeta"), "ajustes");

async function leerCarpeta() {
    if (!soportaCarpeta) return null;

    try {
        let registro = await operacionOffline("readonly", tienda => tienda.get("carpeta"), "ajustes");
        return registro ? registro.manija : null;
    } catch (error) {
        return null;
    }
}

/* devuelve la carpeta elegida si el navegador da permiso para escribir en ella */
async function carpetaConPermiso() {
    let carpeta = await leerCarpeta();
    if (!carpeta) return null;

    try {
        let opciones = { mode: "readwrite" };

        if (await carpeta.queryPermission(opciones) === "granted") return carpeta;
        if (await carpeta.requestPermission(opciones) === "granted") return carpeta;
    } catch (error) {
        console.log("sin permiso para la carpeta", error);
    }
    return null;
}

/* baja el archivo y lo escribe dentro de la carpeta elegida */
async function escribirEnCarpeta(carpeta, enlace, nombre) {
    let respuesta = await fetch(enlace);
    if (!respuesta.ok) throw new Error("No se pudo descargar el archivo");

    let archivo = await carpeta.getFileHandle(nombre.replace(/[\\/:*?"<>|]/g, "_"), { create: true });
    let escritor = await archivo.createWritable();

    await escritor.write(await respuesta.blob());
    await escritor.close();
}

async function mostrarCarpeta() {
    let carpeta = await leerCarpeta();

    document.getElementById("CarpetaNombre").textContent = !soportaCarpeta
        ? "carpeta del navegador"
        : (carpeta ? carpeta.name : "ninguna elegida (carpeta del navegador)");

    document.getElementById("BtnCarpeta").disabled = !soportaCarpeta;
    document.getElementById("BtnCarpeta").textContent = carpeta ? "cambiar" : "elegir";
    document.getElementById("BtnQuitarCarpeta").hidden = !carpeta;

    document.getElementById("NotaCarpeta").textContent = soportaCarpeta
        ? "Las apks se guardarán en la carpeta que elijas. El navegador te pedirá permiso."
        : "Este navegador no deja elegir carpeta. Las descargas van a la carpeta que tenga configurada el navegador " +
          "(en Chrome para Android: Ajustes, Descargas, Ubicación de descarga, si tu versión lo trae).";
}

async function ElegirCarpetaBtn() {
    try {
        let carpeta = await window.showDirectoryPicker({ mode: "readwrite" });

        await guardarCarpeta(carpeta);
        mostrarCarpeta();
    } catch (error) {
        /* si cerraste el selector no pasa nada */
        if (error.name !== "AbortError") alert("No se pudo elegir la carpeta: " + error.message);
    }
}

async function QuitarCarpetaBtn() {
    await borrarCarpeta();
    mostrarCarpeta();
}


//////////////////////////////
//Editor de archivos html (solo quien publicó)
//////////////////////////////
let apkEditor = null;
let textoGuardado = "";
let temporizadorVista = null;

let cajaEditor = document.getElementById("EditorCodigo");

function editorSinGuardar() {
    return cajaEditor.value !== textoGuardado;
}

function actualizarEstadoEditor() {
    let bytes = new Blob([cajaEditor.value]).size;

    document.getElementById("EditorEstado").textContent =
        (editorSinGuardar() ? "sin guardar" : "guardado") + ", " + Math.ceil(bytes / 1024) + " KB";
}

/* logros del juego que se está editando (en la vista previa solo muestran un aviso de prueba) */
let logrosEditor = { definiciones: [], desbloqueados: [] };

function dibujarVistaEditor() {
    document.getElementById("EditorVista").srcdoc = prepararHtml(cajaEditor.value, null, logrosEditor);
}

window.addEventListener("message", evento => {
    let vista = document.getElementById("EditorVista");

    if (evento.source !== vista.contentWindow || !evento.data || typeof evento.data.pkLogro !== "string") return;

    let logro = logrosEditor.definiciones.find(d => d.clave === evento.data.pkLogro);
    if (logro) mostrarToast("Prueba: logro desbloqueado", logro.icono + " " + logro.nombre, "desarrollador");
});

/* en pantallas chicas: cambia entre código y vista previa */
function EditorPestana(pestana) {
    let vista = pestana === "vista";

    document.getElementById("EditorZona").classList.toggle("ver-vista", vista);
    document.getElementById("PestCodigo").classList.toggle("activo", !vista);
    document.getElementById("PestVista").classList.toggle("activo", vista);

    /* la vista previa se carga cuando ya se ve (si no, el navegador puede dejarla en blanco) */
    if (vista) despuesDePintar(dibujarVistaEditor);
}

/* solo se abre si eres quien publicó el archivo */
async function AbrirEditor(apk) {
    if (apk.autorId !== usuario.id) {
        alert("Solo quien publicó puede editar este archivo");
        return;
    }

    apkEditor = apk;
    ir("DvEditor");
    document.getElementById("EditorTitulo").textContent = apk.nombre;
    cajaEditor.value = "cargando...";
    cajaEditor.disabled = true;

    logrosEditor = { definiciones: [], desbloqueados: [] };

    try {
        textoGuardado = await Datos.htmlTexto(apk);

        if (esMinijuego(apk)) logrosEditor.definiciones = await Datos.listarLogros(apk.id).catch(() => []);
    } catch (error) {
        alert(error.message);
        cajaEditor.disabled = false;
        abrirDetalle(apk.id);
        return;
    }

    cajaEditor.disabled = false;
    cajaEditor.value = textoGuardado;
    EditorPestana("codigo");
    despuesDePintar(dibujarVistaEditor);
    actualizarEstadoEditor();
}

cajaEditor.addEventListener("input", () => {
    actualizarEstadoEditor();

    /* la vista previa se actualiza sola, sin saltos mientras escribes */
    clearTimeout(temporizadorVista);
    temporizadorVista = setTimeout(dibujarVistaEditor, 500);
});

cajaEditor.addEventListener("keydown", evento => {
    /* Tab escribe dos espacios en vez de saltar a otro botón */
    if (evento.key === "Tab" && !evento.shiftKey) {
        evento.preventDefault();
        cajaEditor.setRangeText("  ", cajaEditor.selectionStart, cajaEditor.selectionEnd, "end");
        cajaEditor.dispatchEvent(new Event("input"));
    }

    if ((evento.ctrlKey || evento.metaKey) && evento.key.toLowerCase() === "s") {
        evento.preventDefault();
        EditorGuardarBtn();
    }
});

/* cargar el contenido de un archivo de tu dispositivo dentro del editor */
document.getElementById("EditorArchivo").addEventListener("change", async function () {
    let archivo = this.files[0];
    this.value = "";

    if (!archivo) return;

    if (archivo.size > MAX_HTML) {
        alert("El archivo html pesa más de 2 MB");
        return;
    }

    cajaEditor.value = await archivo.text();
    actualizarEstadoEditor();
    dibujarVistaEditor();
});

async function EditorGuardarBtn() {
    let boton = document.getElementById("BtnEditorGuardar");
    let texto = cajaEditor.value;

    if (!texto.trim()) {
        alert("El archivo no puede quedar vacío");
        return;
    }

    if (new Blob([texto]).size > MAX_HTML) {
        alert("El archivo html pesa más de 2 MB");
        return;
    }

    boton.disabled = true;

    try {
        await Datos.actualizarHtml(usuario, apkEditor, texto);
        textoGuardado = texto;

        /* si lo tienes guardado para usar sin internet, esa copia también se actualiza */
        let copia = await leerOfflineUno(claveOffline(apkEditor));
        if (copia) await guardarOffline(Object.assign({}, copia, { html: texto }));

        actualizarEstadoEditor();
    } catch (error) {
        alert("No se pudo guardar: " + error.message);
    }

    boton.disabled = false;
}

function CerrarEditor() {
    if (editorSinGuardar() && !confirm("Tienes cambios sin guardar. ¿Salir sin guardarlos?")) return;

    textoGuardado = cajaEditor.value;
    document.getElementById("EditorVista").srcdoc = "";
    abrirDetalle(apkEditor.id);
}

/* avisa si cierras la pestaña con cambios sin guardar */
window.addEventListener("beforeunload", evento => {
    if (document.getElementById("DvEditor").style.display === "block" && editorSinGuardar()) {
        evento.preventDefault();
        evento.returnValue = "";
    }
});


//////////////////////////////
//Seguridad de la cuenta
//////////////////////////////

/* devuelve el problema de la contraseña nueva, o null si está bien */
function problemaClaveNueva(nueva, repetida) {
    if (nueva.length < 8) return "La contraseña nueva debe tener al menos 8 caracteres";
    if (nueva !== repetida) return "Las contraseñas nuevas no coinciden";
    return null;
}

/* en modo local no hay correo: el código aparece en pantalla (solo para probar) */
function avisarCodigoLocal(respuesta) {
    if (respuesta && respuesta.demo) alert("Modo sin correo: tu código es " + respuesta.demo);
}

function valorDe(id) {
    return document.getElementById(id).value;
}

/* ---------- recuperar desde el login ---------- */
async function RecuperarEnviarBtn() {
    let correo = valorDe("RecEmail").trim();

    if (!correo) {
        alert("Escribe tu correo");
        return;
    }

    try {
        avisarCodigoLocal(await Datos.pedirCodigoRecuperacion(correo));

        document.getElementById("RecAviso").textContent =
            "Si el correo está registrado, te enviamos un código. Revisa también la carpeta de spam.";
        document.getElementById("RecPaso1").hidden = true;
        document.getElementById("RecPaso2").hidden = false;
    } catch (error) {
        alert(error.message);
    }
}

async function RecuperarCambiarBtn() {
    let correo = valorDe("RecEmail").trim();
    let codigo = valorDe("RecCodigo").trim();
    let clave = valorDe("RecClave");
    let problema = problemaClaveNueva(clave, valorDe("RecClave2"));
    let boton = document.getElementById("BtnRecCambiar");

    if (!codigo) {
        alert("Escribe el código que te llegó al correo");
        return;
    }

    if (problema) {
        alert(problema);
        return;
    }

    boton.disabled = true;

    try {
        let perfil = await Datos.recuperarConCodigo(correo, codigo, clave);

        alert("Contraseña cambiada. Ya entraste a tu cuenta.");
        iniciarSesion(perfil);
    } catch (error) {
        alert(error.message);
    }

    boton.disabled = false;
}

/* ---------- cambiar la contraseña desde Mi cuenta ---------- */
let modoClave = "actual";
let correoPendiente = null;

/* con la contraseña actual o con un código enviado al correo */
function ElegirModoClave(modo) {
    modoClave = modo;

    document.getElementById("ClaveModoActual").classList.toggle("activo", modo === "actual");
    document.getElementById("ClaveModoCodigo").classList.toggle("activo", modo === "codigo");
    document.getElementById("CampoClaveActual").hidden = modo !== "actual";
    document.getElementById("CampoClaveCodigo").hidden = modo !== "codigo";
}

/* deja los campos de seguridad vacíos cada vez que abres Mi cuenta */
function reiniciarSeguridad() {
    ["ClaveActual", "ClaveCodigo", "ClaveNueva", "ClaveNueva2", "CorreoNuevo", "ClaveParaCorreo", "CodigoCorreo"]
        .forEach(id => { document.getElementById(id).value = ""; });

    ElegirModoClave("actual");
    CancelarCorreoBtn();
}

async function EnviarCodigoClaveBtn() {
    try {
        avisarCodigoLocal(await Datos.pedirCodigoRecuperacion(usuario.email));
        alert("Te enviamos un código a " + usuario.email);
    } catch (error) {
        alert(error.message);
    }
}

async function CambiarClaveBtn() {
    let nueva = valorDe("ClaveNueva");
    let problema = problemaClaveNueva(nueva, valorDe("ClaveNueva2"));
    let boton = document.getElementById("BtnCambiarClave");

    if (modoClave === "actual" && !valorDe("ClaveActual")) {
        alert("Escribe tu contraseña actual");
        return;
    }

    if (modoClave === "codigo" && !valorDe("ClaveCodigo").trim()) {
        alert("Escribe el código que te llegó al correo");
        return;
    }

    if (problema) {
        alert(problema);
        return;
    }

    boton.disabled = true;

    try {
        if (modoClave === "actual") {
            await Datos.cambiarClave(usuario, valorDe("ClaveActual"), nueva);
        } else {
            usuario = await Datos.recuperarConCodigo(usuario.email, valorDe("ClaveCodigo"), nueva);
        }

        alert("Contraseña cambiada");
        reiniciarSeguridad();
    } catch (error) {
        alert(error.message);
    }

    boton.disabled = false;
}

/* ---------- cambiar el correo ---------- */
async function EnviarCodigoCorreoBtn() {
    let nuevo = valorDe("CorreoNuevo").trim();
    let clave = valorDe("ClaveParaCorreo");
    let boton = document.getElementById("BtnEnviarCorreo");

    if (!nuevo || !clave) {
        alert("Escribe el correo nuevo y tu contraseña actual");
        return;
    }

    if (nuevo.toLowerCase() === usuario.email.toLowerCase()) {
        alert("Ese ya es tu correo");
        return;
    }

    boton.disabled = true;

    try {
        avisarCodigoLocal(await Datos.cambiarCorreo(usuario, clave, nuevo));

        correoPendiente = nuevo;
        document.getElementById("CorreoAviso").textContent = "Te enviamos un código a " + nuevo + ". Escríbelo para confirmar.";
        document.getElementById("CorreoPaso1").hidden = true;
        document.getElementById("CorreoPaso2").hidden = false;
        document.getElementById("ClaveParaCorreo").value = "";
    } catch (error) {
        alert(error.message);
    }

    boton.disabled = false;
}

async function ConfirmarCorreoBtn() {
    let codigo = valorDe("CodigoCorreo").trim();

    if (!codigo) {
        alert("Escribe el código que te llegó al correo nuevo");
        return;
    }

    try {
        usuario = await Datos.confirmarCorreo(usuario, correoPendiente, codigo);

        actualizarMenuUsuario();
        alert("Correo cambiado. Ahora entras con " + usuario.email);
        reiniciarSeguridad();
        mostrarSegCorreo();
    } catch (error) {
        alert(error.message);
    }
}

function CancelarCorreoBtn() {
    correoPendiente = null;
    document.getElementById("CodigoCorreo").value = "";
    document.getElementById("CorreoPaso1").hidden = false;
    document.getElementById("CorreoPaso2").hidden = true;
}


//////////////////////////////
//Términos y condiciones
//////////////////////////////
function abrirTerminos() {
    document.getElementById("TerminosContenido").scrollTop = 0;
    abrir("TerminosFondo");
    abrir("Terminos");
}

function cerrarTerminos() {
    cerrar("Terminos");
    cerrar("TerminosFondo");
}


//////////////////////////////
//Ajustes
//////////////////////////////
const AJUSTES_BASE = { texto: "normal", sinAnimaciones: false, pausaAutomatica: true, pantallaCompleta: true };

let ajustes = Object.assign({}, AJUSTES_BASE, JSON.parse(localStorage.getItem("ajustes") || "{}"));

function guardarAjustes() {
    localStorage.setItem("ajustes", JSON.stringify(ajustes));
}

/* pone en pantalla lo que dicen los ajustes */
function aplicarAjustes() {
    let cuerpo = document.getElementById("body");
    let zoom = { pequeno: "0.9", normal: "1", grande: "1.15" }[ajustes.texto] || "1";

    cuerpo.style.zoom = zoom;
    cuerpo.classList.toggle("sin-animaciones", ajustes.sinAnimaciones);

    [["SwSinAnimaciones", "sinAnimaciones"], ["SwPausaAuto", "pausaAutomatica"], ["SwPantallaCompleta", "pantallaCompleta"]]
        .forEach(([id, clave]) => document.getElementById(id).setAttribute("aria-checked", String(ajustes[clave])));

    ["pequeno", "normal", "grande"].forEach(tamano => {
        let id = "Texto" + tamano.charAt(0).toUpperCase() + tamano.slice(1);
        document.getElementById(id).classList.toggle("activo", ajustes.texto === tamano);
    });
}

function AlternarAjuste(clave) {
    ajustes[clave] = !ajustes[clave];
    guardarAjustes();
    aplicarAjustes();
}

function ElegirTexto(tamano) {
    ajustes.texto = tamano;
    guardarAjustes();
    aplicarAjustes();
}

/* cuánto espacio usa PkStore en este dispositivo */
async function mostrarAlmacenamiento() {
    let texto = document.getElementById("AlmacenUso");

    if (!(navigator.storage && navigator.storage.estimate)) {
        texto.textContent = "tu navegador no lo informa";
        return;
    }

    let { usage, quota } = await navigator.storage.estimate();
    let mb = numero => (numero / 1048576).toFixed(1) + " MB";

    texto.textContent = mb(usage || 0) + " usados de " + mb(quota || 0);
}

/* borra las páginas html guardadas para usar sin internet (la lista de apks se queda) */
async function BorrarCopiasBtn() {
    if (!confirm("¿Borrar las páginas guardadas para usar sin internet? Podrás descargarlas otra vez.")) return;

    let guardados = await leerOffline();

    for (let item of guardados.filter(i => i.tipo !== "archivo")) {
        await borrarOffline(item.clave);
    }

    mostrarAlmacenamiento();
    alert("Listo, copias borradas");
}

/* vacía la copia guardada de la app y la vuelve a cargar con lo más nuevo */
async function BuscarActualizacionBtn() {
    if (!navigator.onLine) {
        alert("Necesitas internet para buscar actualizaciones");
        return;
    }

    if (!confirm("Se recargará la app con la versión más nueva. Tu cuenta y tus descargas no se borran. ¿Continuar?")) return;

    try {
        if ("serviceWorker" in navigator) {
            let registros = await navigator.serviceWorker.getRegistrations();
            await Promise.all(registros.map(registro => registro.update()));
        }

        let claves = await caches.keys();
        await Promise.all(claves.map(clave => caches.delete(clave)));
    } catch (error) {
        console.log("no se pudo limpiar la copia guardada", error);
    }

    location.reload();
}

/* tus datos en un archivo, para que los tengas */
async function DescargarDatosBtn() {
    try {
        let apks = await Datos.listarApks();
        let mias = apks.filter(a => a.autorId === usuario.id);
        let tiempos = await tiemposActuales();

        let datos = {
            generado: new Date().toISOString(),
            cuenta: { nombre: usuario.nombre, correo: usuario.email },
            tiempo_en_segundos: tiempos,
            publicaciones: mias.map(a => ({
                nombre: a.nombre,
                tipo: a.tipo,
                categoria: a.categoria,
                descripcion: a.descripcion,
                publicada: new Date(a.fecha).toISOString(),
                descargas_o_visitas: a.descargas,
                calificacion: a.promedio,
                votos: a.votos
            })),
            ajustes: ajustes
        };

        let enlace = document.createElement("a");
        let url = URL.createObjectURL(new Blob([JSON.stringify(datos, null, 2)], { type: "application/json" }));

        enlace.href = url;
        enlace.download = "pkstore-mis-datos.json";
        document.body.append(enlace);
        enlace.click();
        enlace.remove();
        setTimeout(() => URL.revokeObjectURL(url), 5000);
    } catch (error) {
        alert("No se pudieron descargar tus datos: " + error.message);
    }
}


//////////////////////////////
//Seguridad (pantalla dentro de Ajustes)
//////////////////////////////
function mostrarSegCorreo() {
    document.getElementById("SegCorreo").textContent = "Cuenta: " + usuario.email;
}

function AbrirSeguridad() {
    ir("DvSeguridad");
    reiniciarSeguridad();
    mostrarSegCorreo();
}


//////////////////////////////
//Soporte
//////////////////////////////
const TIPOS_SOPORTE = {
    problema: "SoporteProblema",
    sugerencia: "SoporteSugerencia",
    reporte: "SoporteReporte",
    cuenta: "SoporteCuenta"
};

const NOMBRES_SOPORTE = { problema: "Problema", sugerencia: "Sugerencia", reporte: "Reporte", cuenta: "Mi cuenta" };
const ESTADOS_SOPORTE = { abierto: "en revisión", respondido: "respondido", cerrado: "cerrado" };

let tipoSoporte = "problema";

function ElegirTipoSoporte(tipo) {
    tipoSoporte = tipo;

    Object.entries(TIPOS_SOPORTE).forEach(([nombre, id]) => {
        document.getElementById(id).classList.toggle("activo", nombre === tipo);
    });
}

/* "previo" permite abrirlo ya con el tipo, el asunto y el mensaje escritos (por ejemplo al reportar) */
function AbrirSoporte(previo) {
    ir("DvSoporte");

    ElegirTipoSoporte(previo && previo.tipo ? previo.tipo : "problema");
    document.getElementById("SoporteAsunto").value = previo && previo.asunto ? previo.asunto : "";
    document.getElementById("SoporteMensaje").value = previo && previo.mensaje ? previo.mensaje : "";

    mostrarSoportes();
}

function ReportarBtn(apk) {
    AbrirSoporte({
        tipo: "reporte",
        asunto: "Reporte: " + apk.nombre,
        mensaje: "Publicación: " + apk.nombre + " (número " + apk.id + "), de " + apk.autor + ".\nMotivo: "
    });
}

async function EnviarSoporteBtn() {
    let asunto = valorDe("SoporteAsunto").trim();
    let mensaje = valorDe("SoporteMensaje").trim();
    let boton = document.getElementById("BtnSoporte");

    if (asunto.length < 3) {
        alert("Escribe un asunto (mínimo 3 letras)");
        return;
    }

    if (mensaje.length < 10) {
        alert("Cuéntanos un poco más (mínimo 10 letras)");
        return;
    }

    boton.disabled = true;

    try {
        await Datos.enviarSoporte(usuario, { tipo: tipoSoporte, asunto: asunto, mensaje: mensaje });

        document.getElementById("SoporteAsunto").value = "";
        document.getElementById("SoporteMensaje").value = "";

        alert(Datos.modo === "local"
            ? "Mensaje guardado en este dispositivo. Sin Supabase conectado no le llega a nadie."
            : "Mensaje enviado. Aquí abajo verás la respuesta cuando la tengamos.");

        mostrarSoportes();
    } catch (error) {
        alert("No se pudo enviar: " + error.message);
    }

    boton.disabled = false;
}

/* tus mensajes y las respuestas */
async function mostrarSoportes() {
    let lista = document.getElementById("ListaSoporte");
    let mensajes = [];

    try {
        mensajes = await Datos.misSoportes(usuario);
    } catch (error) {
        console.log("no se pudieron leer los mensajes", error);
    }

    if (!mensajes.length) {
        lista.replaceChildren(crear("p", "nota", "Todavía no has enviado mensajes."));
        return;
    }

    lista.replaceChildren(...mensajes.map(m => {
        let ticket = crear("article", "ticket");
        let cabecera = crear("div", "ticket-cab");

        cabecera.append(
            crear("strong", "", m.asunto),
            crear("span", "insignia", ESTADOS_SOPORTE[m.estado] || m.estado)
        );

        ticket.append(
            cabecera,
            crear("small", "nota", NOMBRES_SOPORTE[m.tipo] + ", " + formatoFecha(m.creado)),
            crear("p", "det-texto", m.mensaje)
        );

        if (m.respuesta) {
            let respuesta = crear("div", "ticket-resp");
            respuesta.append(crear("strong", "", "Respuesta"), crear("p", "det-texto", m.respuesta));
            ticket.append(respuesta);
        }

        return ticket;
    }));
}


//////////////////////////////
//Logros de los mini juegos
//////////////////////////////

/* sección "Logros" del detalle: bloqueados hasta que la persona los consigue */
function crearSeccionLogros(apk, datos, propia) {
    let logros = datos.logros || [];
    let mios = datos.misLogros || {};
    let nodos = [];
    let tengo = logros.filter(l => mios[l.clave]).length;

    nodos.push(crearTituloSeccion("Logros" + (logros.length ? " (" + tengo + " de " + logros.length + ")" : ""), "trofeo"));

    if (!logros.length) {
        nodos.push(crear("p", "nota", propia
            ? "Todavía no hay logros. Agrégalos en Editar publicación."
            : "Este mini juego todavía no tiene logros."));
        return nodos;
    }

    let barra = crear("div", "progreso");
    let relleno = crear("div", "progreso-relleno");
    let rejilla = crear("div", "logros-grid");

    relleno.style.width = Math.round(tengo / logros.length * 100) + "%";
    barra.append(relleno);
    nodos.push(barra);

    logros.forEach(logro => {
        let ganado = mios[logro.clave];
        let oculto = logro.secreto && !ganado && !propia;
        let tarjeta = crear("div", "logro " + (ganado ? "ganado" : "bloqueado"));
        let texto = crear("div", "logro-texto");

        texto.append(
            crear("strong", "", oculto ? "Logro secreto" : logro.nombre),
            crear("small", "", oculto ? "Se muestra cuando lo desbloquees" : logro.descripcion)
        );

        if (ganado) texto.append(crear("small", "logro-fecha", "Desbloqueado el " + formatoFecha(ganado)));
        if (logro.jugadores) texto.append(crear("small", "logro-jugadores", logro.jugadores + (logro.jugadores === 1 ? " jugador" : " jugadores")));

        /* el emoji del logro lo elige quien publica; el candado de bloqueado es un icono de la interfaz */
        let icono = crear("div", "logro-icono", ganado ? logro.icono : "");
        if (!ganado) icono.append(crearIconoUI("candado", 20));

        tarjeta.append(icono, texto);
        rejilla.append(tarjeta);
    });

    nodos.push(rejilla);
    return nodos;
}

/* qué logros tiene el juego y cuáles ya tiene la persona (se le pasa al juego al abrirlo) */
async function cargarLogrosVisor(apk, guardada) {
    logrosVisor = { definiciones: [], desbloqueados: [] };

    if (!esMinijuego(apk)) return [];

    let definiciones = [];

    if (navigator.onLine) {
        try {
            definiciones = await Datos.listarLogros(apk.id);
        } catch (error) {
            definiciones = [];
        }
    }

    if (!definiciones.length && guardada && guardada.logros) definiciones = guardada.logros;

    logrosVisor.definiciones = definiciones;
    logrosVisor.desbloqueados = Object.keys(await logrosDelUsuario(usuario, apk.id));

    return definiciones;
}

/* el juego pidió desbloquear un logro */
async function manejarLogro(clave) {
    let logro = logrosVisor.definiciones.find(d => d.clave === clave);

    if (!logro || logrosVisor.desbloqueados.includes(clave)) return;

    logrosVisor.desbloqueados.push(clave);
    mostrarToast("Logro desbloqueado", logro.icono + " " + logro.nombre, "trofeo");

    try {
        await registrarLogro(usuario, apkVisor.id, clave);
    } catch (error) {
        console.log("no se pudo guardar el logro", error);
    }
}


//////////////////////////////
//Guía para desarrolladores
//////////////////////////////
function AbrirDev() {
    ir("DvDev");
}

async function CopiarEjemploBtn(id, boton) {
    let copiado = await copiarTexto(document.getElementById(id).textContent);

    boton.textContent = copiado ? "¡copiado!" : "no se pudo";
    setTimeout(() => { boton.textContent = "copiar"; }, 1500);
}


//////////////////////////////
//Editar una publicación (solo quien la publicó)
//////////////////////////////
let edicion = null;

/* "mi juego" -> "mi_juego" */
function crearClave(texto) {
    return texto.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
        .replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 40);
}

function miniatura(src, alt) {
    let imagen = crear("img", "ed-mini");

    imagen.src = src;
    imagen.alt = alt;
    return imagen;
}

async function AbrirEditarPub(apk) {
    if (apk.autorId !== usuario.id) {
        alert("Solo quien publicó puede editar esto");
        return;
    }

    let logros = [];

    if (esMinijuego(apk)) {
        try {
            logros = await Datos.listarLogros(apk.id);
        } catch (error) {
            logros = [];
        }
    }

    edicion = {
        apk: apk,
        categoria: apk.categoria,
        quitarIcono: false,
        quitarVideo: false,
        capturasQuitar: new Set(),
        previas: [],
        sucio: false,
        logros: logros.map(l => ({
            clave: l.clave, nombre: l.nombre, descripcion: l.descripcion, icono: l.icono, secreto: l.secreto, claveFija: true
        }))
    };

    ir("DvEditarPub");

    ["EdIconoNuevo", "EdCapturasNuevas", "EdVideoNuevo", "EdArchivoNuevo"].forEach(id => { document.getElementById(id).value = ""; });

    document.getElementById("EdNombre").value = apk.nombre;
    document.getElementById("EdDescripcion").value = apk.descripcion;
    document.getElementById("EdVersion").value = apk.version;
    document.getElementById("EdNotas").value = apk.notasVersion;
    document.getElementById("EdNotaVersion").textContent =
        "Versión actual: " + apk.version + ". Cambia el número cuando publiques una versión nueva.";

    document.getElementById("EdUrl").hidden = !(apk.tipo === "pagina" || apk.externa);
    document.getElementById("EdUrl").value = apk.url || "";

    document.getElementById("EdCampoCategoria").hidden = apk.tipo !== "html";
    EdElegirCategoria(apk.categoria);
    edicion.sucio = false;

    /* archivo: las apks se pueden reemplazar; los html se editan con el editor */
    let panelArchivo = document.getElementById("EdPanelArchivo");

    panelArchivo.hidden = apk.tipo === "pagina" || apk.externa;
    document.getElementById("EdLabelArchivo").hidden = apk.tipo !== "archivo";
    document.getElementById("EdBtnEditarHtml").hidden = apk.tipo !== "html";
    document.getElementById("EdNotaArchivo").textContent = apk.tipo === "archivo"
        ? "Si subes un archivo nuevo, todas las personas podrán descargar la versión nueva. Acuérdate de subir también el número de versión."
        : "El contenido del archivo HTML se cambia en el editor.";

    pintarEdicion();
    pintarLogrosEdicion();
}

/* dibuja lo que hay ahora: icono, capturas, video y archivo (con los cambios pendientes) */
function pintarEdicion() {
    let apk = edicion.apk;
    let iconoNuevo = document.getElementById("EdIconoNuevo").files[0];
    let capturasNuevas = Array.from(document.getElementById("EdCapturasNuevas").files);
    let videoNuevo = document.getElementById("EdVideoNuevo").files[0];
    let archivoNuevo = document.getElementById("EdArchivoNuevo").files[0];

    edicion.previas.forEach(url => URL.revokeObjectURL(url));
    edicion.previas = [];

    let previa = archivo => {
        let url = URL.createObjectURL(archivo);
        edicion.previas.push(url);
        return url;
    };

    let limpiarCampo = id => () => { document.getElementById(id).value = ""; pintarEdicion(); };

    /* icono */
    let fila = document.getElementById("EdIcono");
    fila.replaceChildren();

    if (iconoNuevo) {
        fila.append(miniatura(previa(iconoNuevo), "Icono nuevo"), crear("span", "nota", "nuevo: " + iconoNuevo.name),
            crearBoton("quitar selección", "chip", limpiarCampo("EdIconoNuevo")));
    } else if (apk.fotoUrl && !edicion.quitarIcono) {
        fila.append(miniatura(apk.fotoUrl, "Icono actual"), crear("span", "nota", "icono actual"),
            crearBoton("quitar icono", "chip", () => { edicion.quitarIcono = true; edicion.sucio = true; pintarEdicion(); }));
    } else if (edicion.quitarIcono) {
        fila.append(crear("span", "nota", "Se quitará el icono al guardar."),
            crearBoton("deshacer", "chip", () => { edicion.quitarIcono = false; pintarEdicion(); }));
    } else {
        fila.append(crear("span", "nota", "Sin icono."));
    }

    /* capturas */
    let capturas = document.getElementById("EdCapturas");
    let actuales = apk.capturas || [];
    let total = actuales.length - edicion.capturasQuitar.size + capturasNuevas.length;

    capturas.replaceChildren();

    actuales.forEach((url, i) => {
        let quitada = edicion.capturasQuitar.has(i);
        let item = crear("div", "ed-captura" + (quitada ? " quitada" : ""));
        let boton = crearBoton("", "ed-captura-boton", () => {
            if (quitada) edicion.capturasQuitar.delete(i);
            else edicion.capturasQuitar.add(i);
            edicion.sucio = true;
            pintarEdicion();
        }, quitada ? "deshacer" : "cerrar");

        boton.setAttribute("aria-label", quitada ? "no quitar la captura " + (i + 1) : "quitar la captura " + (i + 1));
        item.append(miniatura(url, "Captura " + (i + 1)), boton);
        capturas.append(item);
    });

    capturasNuevas.forEach(archivo => {
        let item = crear("div", "ed-captura nueva");
        item.append(miniatura(previa(archivo), archivo.name), crear("small", "", "nueva"));
        capturas.append(item);
    });

    if (!actuales.length && !capturasNuevas.length) capturas.append(crear("p", "nota", "Sin capturas."));
    capturas.append(crear("p", "nota ed-total", total + " de " + MAX_CAPTURAS + " capturas"));

    /* video */
    let video = document.getElementById("EdVideo");
    video.replaceChildren();

    if (videoNuevo) {
        video.append(crear("span", "nota", "nuevo: " + videoNuevo.name), crearBoton("quitar selección", "chip", limpiarCampo("EdVideoNuevo")));
    } else if (apk.videoUrl && !edicion.quitarVideo) {
        video.append(crear("span", "nota", "video actual"),
            crearBoton("quitar video", "chip", () => { edicion.quitarVideo = true; edicion.sucio = true; pintarEdicion(); }));
    } else if (edicion.quitarVideo) {
        video.append(crear("span", "nota", "Se quitará el video al guardar."),
            crearBoton("deshacer", "chip", () => { edicion.quitarVideo = false; pintarEdicion(); }));
    } else {
        video.append(crear("span", "nota", "Sin video."));
    }

    /* archivo de la apk */
    let archivo = document.getElementById("EdArchivoNombre");
    archivo.replaceChildren();

    if (apk.tipo === "archivo") {
        if (archivoNuevo) {
            archivo.append(crear("span", "nota", "nuevo: " + archivoNuevo.name), crearBoton("quitar selección", "chip", limpiarCampo("EdArchivoNuevo")));
        } else {
            archivo.append(crear("span", "nota", "archivo actual: " + (apk.nombreArchivo || "sin nombre")));
        }
    }
}

["EdIconoNuevo", "EdVideoNuevo", "EdArchivoNuevo"].forEach(id => {
    document.getElementById(id).addEventListener("change", () => {
        if (!edicion) return;
        edicion.sucio = true;
        pintarEdicion();
    });
});

document.getElementById("EdCapturasNuevas").addEventListener("change", function () {
    if (!edicion) return;

    let total = (edicion.apk.capturas || []).length - edicion.capturasQuitar.size + this.files.length;

    if (total > MAX_CAPTURAS) {
        alert("Puedes tener hasta " + MAX_CAPTURAS + " capturas. Quita algunas o elige menos.");
        this.value = "";
    }

    edicion.sucio = true;
    pintarEdicion();
});

/* cualquier cambio de texto cuenta como "hay cambios sin guardar" */
document.getElementById("DvEditarPub").addEventListener("input", () => { if (edicion) edicion.sucio = true; });

function EdElegirCategoria(categoria) {
    edicion.categoria = categoria;
    edicion.sucio = true;

    document.getElementById("EdCatGeneral").classList.toggle("activo", categoria === "general");
    document.getElementById("EdCatMinijuego").classList.toggle("activo", categoria === "minijuego");
    document.getElementById("EdPanelLogros").hidden = !(edicion.apk.tipo === "html" && categoria === "minijuego");
}

/* ---------- editor de logros ---------- */
function AgregarLogroBtn() {
    if (edicion.logros.length >= MAX_LOGROS) {
        alert("Puedes tener hasta " + MAX_LOGROS + " logros");
        return;
    }

    edicion.logros.push({ clave: "", nombre: "", descripcion: "", icono: "🏆", secreto: false, claveFija: false, claveManual: false });
    edicion.sucio = true;
    pintarLogrosEdicion();
}

function crearFilaLogro(logro, indice) {
    let fila = crear("div", "logro-fila");
    let codigo = crear("code", "logro-codigo");

    let campo = (clase, valor, ayuda, maximo, alCambiar) => {
        let caja = crear("input", "input " + clase);

        caja.type = "text";
        caja.value = valor;
        caja.placeholder = ayuda;
        caja.maxLength = maximo;
        caja.setAttribute("aria-label", ayuda);
        caja.addEventListener("input", () => alCambiar(caja));
        return caja;
    };

    let actualizarCodigo = () => {
        codigo.textContent = logro.clave ? 'PkStore.desbloquearLogro("' + logro.clave + '");' : "(la clave aparece aquí)";
    };

    let cajaClave = campo("logro-clave", logro.clave, "clave (por ejemplo primera_victoria)", 40, caja => {
        caja.value = caja.value.toLowerCase().replace(/[^a-z0-9_]/g, "");
        logro.clave = caja.value;
        logro.claveManual = true;
        actualizarCodigo();
    });

    cajaClave.readOnly = logro.claveFija;
    if (logro.claveFija) cajaClave.title = "La clave de un logro ya guardado no se cambia. Si necesitas otra, borra el logro y crea uno nuevo.";

    let cajaNombre = campo("logro-nombre", logro.nombre, "nombre del logro", 40, caja => {
        logro.nombre = caja.value;

        /* mientras no escribas la clave a mano, se arma sola con el nombre */
        if (!logro.claveFija && !logro.claveManual) {
            logro.clave = crearClave(caja.value);
            cajaClave.value = logro.clave;
            actualizarCodigo();
        }
    });

    let cajaIcono = campo("logro-emoji", logro.icono, "🏆", 8, caja => { logro.icono = caja.value; });
    let cajaDescripcion = campo("logro-descripcion", logro.descripcion, "descripción (qué hay que hacer)", 120, caja => { logro.descripcion = caja.value; });

    let secreto = crear("label", "logro-secreto");
    let casilla = document.createElement("input");

    casilla.type = "checkbox";
    casilla.checked = logro.secreto;
    casilla.addEventListener("change", () => { logro.secreto = casilla.checked; edicion.sucio = true; });
    secreto.append(casilla, document.createTextNode(" secreto"));

    let copiar = crearBoton("copiar código", "chip", async function () {
        if (!logro.clave) return;

        let copiado = await copiarTexto('PkStore.desbloquearLogro("' + logro.clave + '");');
        this.textContent = copiado ? "¡copiado!" : "no se pudo";
        setTimeout(() => { this.textContent = "copiar código"; }, 1500);
    });

    let quitar = crearBoton("", "apk-borrar logro-quitar", () => {
        edicion.logros.splice(indice, 1);
        edicion.sucio = true;
        pintarLogrosEdicion();
    }, "eliminar");

    quitar.setAttribute("aria-label", "quitar este logro");
    actualizarCodigo();

    let cabecera = crear("div", "logro-cabecera");
    cabecera.append(cajaIcono, cajaNombre);

    fila.append(cabecera, cajaDescripcion, cajaClave, codigo, crear("div", "logro-opciones"), quitar);
    fila.querySelector(".logro-opciones").append(secreto, copiar);
    return fila;
}

function pintarLogrosEdicion() {
    let lista = document.getElementById("EdLogros");

    if (!edicion.logros.length) {
        lista.replaceChildren(crear("p", "nota", "Todavía no agregaste logros."));
        return;
    }

    lista.replaceChildren(...edicion.logros.map(crearFilaLogro));
}

/* revisa los logros y devuelve la lista limpia, o el problema */
function validarLogros() {
    let lista = [];
    let vistos = new Set();

    for (let logro of edicion.logros) {
        let clave = logro.clave.trim();
        let nombre = logro.nombre.trim();

        /* las filas vacías se ignoran */
        if (!clave && !nombre) continue;

        if (!nombre) return { error: "Falta el nombre de un logro" };
        if (!/^[a-z0-9_]{1,40}$/.test(clave)) return { error: "La clave del logro «" + nombre + "» solo puede tener letras minúsculas, números y guion bajo" };
        if (vistos.has(clave)) return { error: "Hay dos logros con la clave «" + clave + "»" };

        vistos.add(clave);
        lista.push({
            clave: clave,
            nombre: nombre,
            descripcion: logro.descripcion.trim().slice(0, 120),
            icono: logro.icono.trim() || "🏆",
            secreto: Boolean(logro.secreto)
        });
    }

    if (lista.length > MAX_LOGROS) return { error: "Puedes tener hasta " + MAX_LOGROS + " logros" };

    return { lista: lista };
}

async function GuardarEdicionBtn() {
    if (!edicion) return;

    let apk = edicion.apk;
    let nombre = valorDe("EdNombre").trim();
    let version = valorDe("EdVersion").trim();
    let notas = valorDe("EdNotas").trim();
    let boton = document.getElementById("BtnGuardarEdicion");

    let iconoNuevo = document.getElementById("EdIconoNuevo").files[0] || null;
    let capturasNuevas = Array.from(document.getElementById("EdCapturasNuevas").files);
    let videoNuevo = document.getElementById("EdVideoNuevo").files[0] || null;
    let archivoNuevo = document.getElementById("EdArchivoNuevo").files[0] || null;
    let url = null;

    if (!nombre) {
        alert("Escribe un nombre");
        return;
    }

    if (!version) {
        alert("Escribe la versión (por ejemplo 1.1)");
        return;
    }

    if (apk.tipo === "pagina" || apk.externa) {
        url = urlSegura(valorDe("EdUrl").trim());

        if (!url) {
            alert("Escribe un enlace que empiece por https://");
            return;
        }
    }

    if (iconoNuevo && iconoNuevo.size > MAX_IMAGEN) {
        alert("El icono pesa más de 3 MB");
        return;
    }

    if (capturasNuevas.some(c => c.size > MAX_IMAGEN)) {
        alert("Cada captura debe pesar menos de 3 MB");
        return;
    }

    if (videoNuevo && videoNuevo.size > MAX_VIDEO) {
        alert("El video pesa más de 40 MB");
        return;
    }

    if (archivoNuevo && archivoNuevo.size > MAX_ARCHIVO) {
        alert("El archivo pesa más de 50 MB");
        return;
    }

    let logros = null;

    if (apk.tipo === "html" && edicion.categoria === "minijuego") {
        let revision = validarLogros();

        if (revision.error) {
            alert(revision.error);
            return;
        }

        logros = revision.lista;
    }

    boton.disabled = true;

    try {
        await Datos.editarPublicacion(usuario, apk, {
            nombre: nombre,
            descripcion: valorDe("EdDescripcion").trim(),
            url: url,
            categoria: edicion.categoria,
            version: version,
            notas: notas,
            quitarIcono: edicion.quitarIcono,
            iconoNuevo: iconoNuevo,
            capturasQuitar: Array.from(edicion.capturasQuitar),
            capturasNuevas: capturasNuevas,
            quitarVideo: edicion.quitarVideo,
            videoNuevo: videoNuevo,
            archivoNuevo: archivoNuevo
        });

        /* los logros se guardan después, porque el juego tiene que ser ya un mini juego */
        if (logros) await Datos.guardarLogros(usuario, apk.id, logros);

        edicion.previas.forEach(u => URL.revokeObjectURL(u));
        edicion = null;

        alert("Cambios guardados");
        await mostrarApks();
        abrirDetalle(apk.id);
    } catch (error) {
        alert("No se pudo guardar: " + error.message);
    }

    boton.disabled = false;
}

function CancelarEdicionBtn() {
    if (!edicion) return;

    if (edicion.sucio && !confirm("Tienes cambios sin guardar. ¿Salir sin guardarlos?")) return;

    edicion.previas.forEach(u => URL.revokeObjectURL(u));

    let id = edicion.apk.id;
    edicion = null;
    abrirDetalle(id);
}

/* abre el editor del contenido del HTML */
function EditarContenidoBtn() {
    if (edicion.sucio && !confirm("Tienes cambios sin guardar en esta pantalla. ¿Continuar?")) return;

    let apk = edicion.apk;

    edicion = null;
    AbrirEditor(apk);
}


//////////////////////////////
//Descarga desde un enlace externo (Mega, MediaFire, Drive...)
//////////////////////////////
let apkEnlace = null;

/* en qué sitio está el archivo: nombre para mostrar, dirección y si es un servicio conocido */
function infoEnlace(enlace) {
    let host = "";

    try {
        host = new URL(enlace).hostname.replace(/^www\./, "").toLowerCase();
    } catch (error) {
        return { nombre: "un sitio externo", host: "", conocido: false };
    }

    let conocidos = [
        ["mega.nz", "Mega"], ["mega.io", "Mega"], ["mediafire.com", "MediaFire"],
        ["drive.google.com", "Google Drive"], ["docs.google.com", "Google Drive"],
        ["dropbox.com", "Dropbox"], ["1drv.ms", "OneDrive"], ["onedrive.live.com", "OneDrive"],
        ["gofile.io", "GoFile"], ["github.com", "GitHub"]
    ];
    let encontrado = conocidos.find(([dominio]) => host === dominio || host.endsWith("." + dominio));

    return { nombre: encontrado ? encontrado[1] : host, host: host, conocido: Boolean(encontrado) };
}

/* la pantalla de descarga: lleva al enlace que puso quien publicó */
function AbrirEnlaceExterno(apk) {
    let enlace = urlSegura(apk.url);

    if (!enlace) {
        alert("El enlace de esta publicación no es válido");
        return;
    }

    let sitio = infoEnlace(enlace);
    let icono = document.getElementById("EnlaceIcono");

    apkEnlace = apk;
    ir("DvEnlace");

    if (apk.fotoUrl) {
        let imagen = document.createElement("img");

        imagen.src = apk.fotoUrl;
        imagen.alt = "Icono de " + apk.nombre;
        icono.replaceChildren(imagen);
    } else {
        icono.replaceChildren(crearIconoUI("paquete", 40, "", "#ffffff"));
    }

    document.getElementById("EnlaceNombre").textContent = apk.nombre;
    document.getElementById("EnlaceDescripcion").textContent =
        "Pulsa el botón para descargar el archivo directamente desde " + sitio.nombre + ".";
    document.getElementById("EnlaceBoton").href = enlace;
    document.getElementById("EnlaceInfo").textContent = sitio.conocido
        ? "Archivo alojado en " + sitio.nombre + ", un servicio externo. La descarga depende del acceso al archivo."
        : "El archivo está en " + sitio.host + ", un sitio externo que PkStore no controla. Descárgalo solo si confías en quien lo publicó.";
    document.getElementById("EnlacePie").textContent = "ARCHIVO EXTERNO · " + sitio.nombre.toUpperCase();
}

/* al tocar Descargar el enlace se abre en otra pestaña, y la descarga se cuenta una vez por persona */
async function EnlaceBtnClick() {
    if (!apkEnlace) return;

    try {
        await Datos.contar(usuario, apkEnlace);
        await guardarRegistroApk(apkEnlace, Date.now());
    } catch (error) {
        console.log("no se pudo contar la descarga", error);
    }
}

function VolverDeEnlace() {
    let id = apkEnlace ? apkEnlace.id : null;

    apkEnlace = null;

    if (id) abrirDetalle(id);
    else InicioBtn();
}


//////////////////////////////
//Compartir una publicación
//////////////////////////////

/* enlace que abre el detalle de la publicación en PkStore (?publicacion=número) */
function enlacePublicacion(apk) {
    let url = new URL("./", location.href);

    url.search = "";
    url.hash = "";
    url.searchParams.set("publicacion", apk.id);
    return url.href;
}

/* usa el menú de compartir del teléfono; si no existe, copia el enlace */
async function CompartirBtn(apk) {
    let enlace = enlacePublicacion(apk);

    if (navigator.share) {
        try {
            await navigator.share({ title: apk.nombre, text: apk.nombre + " en PkStore", url: enlace });
            return;
        } catch (error) {
            if (error.name === "AbortError") return;
        }
    }

    let copiado = await copiarTexto(enlace);

    mostrarToast(copiado ? "Enlace copiado" : "No se pudo copiar el enlace",
        copiado ? "Pégalo donde quieras compartir «" + apk.nombre + "»." : enlace,
        copiado ? "confirmar" : "alerta");
}

/* botón de compartir de la pantalla de detalle */
function CompartirDetalleBtn() {
    if (apkDetalleActual) CompartirBtn(apkDetalleActual);
}


//////////////////////////////
//Mostrar u ocultar contraseñas
//////////////////////////////
function AlternarClave(boton) {
    let campo = boton.parentElement.querySelector("input");
    let mostrar = campo.type === "password";
    let icono = boton.querySelector("canvas");

    campo.type = mostrar ? "text" : "password";
    boton.setAttribute("aria-label", mostrar ? "ocultar contraseña" : "mostrar contraseña");
    boton.setAttribute("aria-pressed", String(mostrar));
    if (icono) icono.dataset.icono = mostrar ? "ojo-tachado" : "ojo";
}


//////////////////////////////
//Actualizaciones de la página
//////////////////////////////

/* agrega una versión nueva arriba cada vez que cambies la página */
const ACTUALIZACIONES = [
    {
        version: "3.1",
        fecha: "2026-12-02",
        cambios: [
            "Nueva sección Devs en la barra inferior: ahí está el botón para publicar, la guía y tus publicaciones",
            "El visor de mini juegos tiene iconos nuevos, reloj de la partida y un menú de pausa con tus logros",
            "Los archivos HTML se abren en un visor más simple, con un solo botón para cerrar"
        ]
    },
    {
        version: "3.0",
        fecha: "2026-12-02",
        cambios: [
            "Nuevo diseño oscuro y minimalista, pensado primero para teléfonos Android",
            "Barra inferior con Inicio, Juegos y Páginas web, y un botón redondo para publicar",
            "Menú lateral por grupos, con tu foto, tu nombre y el estado de la sesión",
            "Todos los iconos se dibujan con Canvas y se ven nítidos en cualquier pantalla",
            "Tarjetas nuevas con icono, autor, calificación, contador y tipo de publicación",
            "Botón para compartir una publicación y avisos con el estilo de PkStore",
            "Los temas tienen una vista previa y se aplican a toda la app"
        ]
    },
    {
        version: "2.9",
        fecha: "2026-11-23",
        cambios: [
            "Publica una apk con un enlace de Mega, MediaFire, Google Drive u otro sitio, sin subir el archivo a PkStore",
            "Nueva pantalla de descarga para esos enlaces",
            "Subir el archivo a PkStore sigue funcionando igual, incluidos los códigos de descarga"
        ]
    },
    {
        version: "2.8",
        fecha: "2026-11-20",
        cambios: [
            "Editar tus publicaciones: nombre, descripción, icono, capturas, video y archivo",
            "Versión de cada publicación, con novedades y fecha de actualización",
            "Logros en los mini juegos: nacen bloqueados y se desbloquean desde el juego",
            "Guía para desarrolladores con la API PkStore.desbloquearLogro()"
        ]
    },
    {
        version: "2.7",
        fecha: "2026-11-19",
        cambios: [
            "Agrega un juego o archivo HTML a la pantalla principal y ábrelo directo, sin entrar a PkStore",
            "Los archivos HTML ahora guardan su progreso (localStorage) en tu dispositivo, juego por juego",
            "Opción Borrar progreso en el menú de pausa",
            "El tiempo jugado desde un acceso directo también cuenta en tu cuenta"
        ]
    },
    {
        version: "2.6",
        fecha: "2026-11-07",
        cambios: [
            "Seguridad (contraseña y correo) ahora está en Ajustes",
            "Nuevo apartado Soporte: preguntas frecuentes, mensajes al equipo y botón para reportar publicaciones",
            "Más funciones en Ajustes: tamaño del texto, menos animaciones, opciones de juegos, descargar mis datos, espacio usado y buscar actualización",
            "Accesos directos al mantener pulsado el icono de la app"
        ]
    },
    {
        version: "2.5",
        fecha: "2026-11-06",
        cambios: [
            "Términos y condiciones: casilla al registrarte y acceso desde Ajustes",
            "En Mi cuenta puedes cambiar tu contraseña (con la actual o con un código al correo) y tu correo",
            "En el login: olvidé mi contraseña, con un código enviado al correo"
        ]
    },
    {
        version: "2.4",
        fecha: "2026-11-06",
        cambios: [
            "Nueva sección Mini juegos y la categoría “mini juego” al publicar un archivo HTML",
            "El visor tiene pausa: Seguir, Reiniciar, Pantalla completa y Salir (también con la tecla Esc)",
            "En Mi cuenta ves tu tiempo en apks, páginas y mini juegos",
            "8 temas nuevos en Ajustes: Medianoche, Océano, Bosque, Atardecer, Violeta, Rosa y Arena"
        ]
    },
    {
        version: "2.3",
        fecha: "2026-11-05",
        cambios: [
            "Editor de archivos HTML con vista previa: solo quien publicó puede verlo y usarlo",
            "Al guardar se actualiza el archivo publicado y tu copia sin internet",
            "En Ajustes puedes elegir la carpeta de descargas (en los navegadores que lo permiten)"
        ]
    },
    {
        version: "2.2",
        fecha: "2026-11-05",
        cambios: [
            "En Descargas también aparecen las apks que descargaste",
            "Las apks necesitan internet para abrirse; las páginas HTML guardadas funcionan sin conexión"
        ]
    },
    {
        version: "2.1",
        fecha: "2026-11-04",
        cambios: [
            "Los archivos HTML se abren en pantalla completa, como una página publicada",
            "Puedes descargar un HTML al dispositivo y abrirlo sin internet desde Descargas",
            "La app abre sin conexión y te lleva a tus descargas"
        ]
    },
    {
        version: "2.0",
        fecha: "2026-11-04",
        cambios: [
            "Nuevo diseño con panel lateral, inicio con filas y detalle como en una tienda",
            "Apks con descarga libre o con código de un solo uso (50 códigos que solo ve quien publica)",
            "Puedes desactivar un enlace durante la primera hora y el código se restablece",
            "Capturas y un video en cada publicación",
            "Publicar archivos HTML que se ven dentro de la página, además de webs por url"
        ]
    },
    {
        version: "1.3",
        fecha: "2026-11-03",
        cambios: [
            "Las páginas cuentan visitas y las apks cuentan descargas, por separado",
            "Cada apk se descarga una sola vez por persona; después el botón cambia a Abrir",
            "Tu cuenta muestra tus descargas y tus visitas por separado"
        ]
    },
    {
        version: "1.2",
        fecha: "2026-11-02",
        cambios: [
            "Comentarios, descripción y calificación del 1 al 10 en cada publicación",
            "Contador de descargas",
            "Publicar páginas web con su enlace",
            "Cuenta con foto de perfil, nombre y tus números",
            "Buscador de aplicaciones",
            "Ya se puede instalar como app"
        ]
    },
    {
        version: "1.1",
        fecha: "2026-11-02",
        cambios: [
            "Publicar archivos con una imagen",
            "Lista de aplicaciones con foto, autor y descarga"
        ]
    },
    {
        version: "1.0",
        fecha: "2026-10-01",
        cambios: [
            "Registro y login",
            "Tema claro y oscuro"
        ]
    }
];

function mostrarActualizaciones() {
    let lista = document.getElementById("ListaActualizaciones");

    lista.replaceChildren(...ACTUALIZACIONES.map((version, i) => {
        let actual = i === 0;
        let tarjeta = crear("article", "version" + (actual ? " actual" : ""));
        let cabecera = crear("div", "version-cab");
        let icono = crear("span", "version-icono");
        let cambios = crear("ul", "");

        version.cambios.forEach(cambio => cambios.append(crear("li", "", cambio)));
        icono.append(crearIconoUI(actual ? "actualizaciones" : "confirmar", 18));

        cabecera.append(
            icono,
            crear("h2", "version-titulo", "Versión " + version.version),
            crear("span", "apk-fecha", formatoFecha(version.fecha))
        );
        if (actual) cabecera.append(crear("span", "insignia version-actual", "actual"));

        tarjeta.append(cabecera, cambios);
        return tarjeta;
    }));
}


//////////////////////////////
//Instalar como app (PWA)
//////////////////////////////
let instalador = null;

window.addEventListener("beforeinstallprompt", evento => {
    evento.preventDefault();
    instalador = evento;
    document.getElementById("FilaInstalar").hidden = false;
});

async function InstalarBtn() {
    if (!instalador) return;

    instalador.prompt();
    await instalador.userChoice;

    instalador = null;
    document.getElementById("FilaInstalar").hidden = true;
}

/* el service worker se registra en index.html, antes que este archivo */


//////////////////////////////
//Sin conexión
//////////////////////////////

/* esconde lo que necesita internet y avisa */
function actualizarRed() {
    let sinRed = !navigator.onLine;

    document.getElementById("body").classList.toggle("sin-red", sinRed);
    document.getElementById("AvisoRed").hidden = !sinRed;

    /* el estado de la sesión del menú lateral también dice si hay internet */
    actualizarMenuUsuario();

    /* los botones de las apks dependen de la conexión */
    if (pantallaActual === "DvDescargas") mostrarDescargas();
}

window.addEventListener("offline", actualizarRed);
window.addEventListener("online", () => {
    actualizarRed();

    /* si se abrió sin internet y sin cuenta, ahora sí se puede entrar */
    if (!usuario) cargar();
    else sincronizarLogros(usuario);
});

//////////////////////////////
//cargar
//////////////////////////////
aplicarTema(localStorage.getItem("temas"));
aplicarAjustes();
ElegirAcceso("libre");

/* los accesos directos del manifest abren la app con ?atajo=nombre;
   un enlace compartido abre una publicación con ?publicacion=número */
function abrirAtajo() {
    let parametros = new URLSearchParams(location.search);
    let atajo = parametros.get("atajo");
    let publicacion = Number(parametros.get("publicacion"));
    let destinos = {
        minijuegos: MinijuegosBtn,
        publicar: AbrirDow,
        devs: DevsBtn,
        descargas: DescargasBtn,
        soporte: AbrirSoporte,
        cuenta: AbrirCuenta
    };

    if (publicacion) {
        vistaAnterior = "DvInicio";
        abrirDetalle(publicacion);
        return true;
    }

    if (!atajo || !destinos[atajo]) return false;

    destinos[atajo]();
    return true;
}

async function cargar() {
    document.getElementById("VersionApp").textContent = "Versión " + ACTUALIZACIONES[0].version;
    document.getElementById("ModoDatos").textContent = Datos.modo === "nube"
        ? "datos guardados en la nube (Supabase)"
        : "datos guardados solo en este dispositivo";

    actualizarRed();

    /* sin internet: directo a lo que guardaste en el dispositivo */
    if (!navigator.onLine) {
        actualizarMenuUsuario();
        DescargasBtn();
        return;
    }

    try {
        usuario = await Datos.sesion();
    } catch (error) {
        console.error("No se pudo restaurar la sesión de Supabase:", error);
        usuario = null;
        ir("DvLogin");
        alert("No se pudo completar el inicio de sesión. " + (error.message || "Inténtalo otra vez."));
        return;
    }

    if (usuario) {
        if (typeof Datos.confirmarTerminosGoogle === "function") {
            try {
                await Datos.confirmarTerminosGoogle();
            } catch (error) {
                console.warn("No se pudo guardar la aceptación de términos de Google", error);
            }
        }
        cargarPendiente();
        sincronizarLogros(usuario);
        actualizarMenuUsuario();
        if (!abrirAtajo()) InicioBtn();
        console.log("datos cargados");
    } else {
        ir("DvRegister");
        console.log("registrate");
    }
}

window.addEventListener("load", cargar);
