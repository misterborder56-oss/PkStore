//////////////////////////////
//ICONOS DE LA INTERFAZ (dibujados con Canvas)
//////////////////////////////

/* Todos los iconos de PkStore se dibujan aquí con instrucciones de Canvas
   (beginPath, moveTo, lineTo, arc, roundRect, stroke, fill...).

   Uso:
   - En el HTML: <canvas class="ico" data-icono="inicio" data-tamano="24"></canvas>
     (opcional: data-color="#fff" o data-color="--estrella" para un color fijo o una variable del CSS)
   - Desde JavaScript: crearIconoCanvas("inicio", 24) devuelve el <canvas> listo.

   Sin data-color, el icono toma el color del texto de su botón (la propiedad "color" del CSS),
   así cambia solo cuando el botón está seleccionado, pulsado o cuando cambia el tema.
   Cada icono se dibuja sobre una rejilla de 24 x 24 y se escala con devicePixelRatio,
   para que se vea nítido en pantallas de alta densidad. */

(function () {
    "use strict";

    const REJILLA = 24;
    const GROSOR = 2;
    const PI = Math.PI;

    /* cuánto se rellenan las figuras (estilo de dos tonos: contorno + relleno suave) */
    let rellenoActual = 0.2;


    //////////////////////////////
    //Herramientas de dibujo
    //////////////////////////////

    /* rectángulo con esquinas redondeadas (usa roundRect si el navegador lo tiene) */
    function caja(c, x, y, ancho, alto, radio) {
        const r = Math.min(radio, ancho / 2, alto / 2);

        if (typeof c.roundRect === "function") {
            c.roundRect(x, y, ancho, alto, r);
            return;
        }

        c.moveTo(x + r, y);
        c.arcTo(x + ancho, y, x + ancho, y + alto, r);
        c.arcTo(x + ancho, y + alto, x, y + alto, r);
        c.arcTo(x, y + alto, x, y, r);
        c.arcTo(x, y, x + ancho, y, r);
        c.closePath();
    }

    function circulo(c, x, y, r) {
        c.moveTo(x + r, y);
        c.arc(x, y, r, 0, PI * 2);
    }

    /* línea suelta (o varios puntos seguidos) */
    function linea(c, ...puntos) {
        c.beginPath();
        c.moveTo(puntos[0], puntos[1]);
        for (let i = 2; i < puntos.length; i += 2) c.lineTo(puntos[i], puntos[i + 1]);
        c.stroke();
    }

    /* relleno suave del color del icono */
    function suave(c, regla) {
        c.save();
        c.globalAlpha *= rellenoActual;
        c.fill(regla || "nonzero");
        c.restore();
    }

    /* contorno + relleno suave: el estilo principal de los iconos */
    function duo(c, regla) {
        suave(c, regla);
        c.stroke();
    }

    /* punto relleno */
    function punto(c, x, y, r) {
        c.beginPath();
        circulo(c, x, y, r);
        c.fill();
    }

    /* borra una zona (para que una figura tape a otra con un pequeño hueco) */
    function recortar(c, figura, hueco) {
        c.save();
        c.globalCompositeOperation = "destination-out";
        c.beginPath();
        figura();
        c.fill();
        c.lineWidth = GROSOR + (hueco || 1.4) * 2;
        c.stroke();
        c.restore();
    }

    /* arco con punta de flecha al final (sentido de las agujas del reloj) */
    function arcoConFlecha(c, cx, cy, r, desde, hasta) {
        c.beginPath();
        c.arc(cx, cy, r, desde, hasta);
        c.stroke();

        const x = cx + r * Math.cos(hasta);
        const y = cy + r * Math.sin(hasta);
        const tx = -Math.sin(hasta);
        const ty = Math.cos(hasta);
        const largo = 3.3;
        const abre = 0.68;

        const punta = angulo => ({
            x: x + largo * (-tx * Math.cos(angulo) + ty * Math.sin(angulo)),
            y: y + largo * (-ty * Math.cos(angulo) - tx * Math.sin(angulo))
        });

        const a = punta(abre);
        const b = punta(-abre);
        linea(c, a.x, a.y, x, y, b.x, b.y);
    }

    /* contorno de una hoja con la esquina doblada */
    function hoja(c) {
        c.beginPath();
        c.moveTo(6.4, 2.8);
        c.lineTo(12.8, 2.8);
        c.lineTo(17.6, 7.6);
        c.lineTo(17.6, 18.8);
        c.quadraticCurveTo(17.6, 20.8, 15.6, 20.8);
        c.lineTo(6.4, 20.8);
        c.quadraticCurveTo(4.4, 20.8, 4.4, 18.8);
        c.lineTo(4.4, 4.8);
        c.quadraticCurveTo(4.4, 2.8, 6.4, 2.8);
        c.closePath();
        duo(c);

        c.beginPath();
        c.moveTo(12.8, 2.8);
        c.lineTo(12.8, 6.2);
        c.quadraticCurveTo(12.8, 7.6, 14.2, 7.6);
        c.lineTo(17.6, 7.6);
        c.stroke();
    }

    /* contorno de un ojo */
    function ojo(c) {
        c.beginPath();
        c.moveTo(2.6, 12);
        c.bezierCurveTo(5, 7.4, 8.4, 5.4, 12, 5.4);
        c.bezierCurveTo(15.6, 5.4, 19, 7.4, 21.4, 12);
        c.bezierCurveTo(19, 16.6, 15.6, 18.6, 12, 18.6);
        c.bezierCurveTo(8.4, 18.6, 5, 16.6, 2.6, 12);
        c.closePath();
        duo(c);
        punto(c, 12, 12, 2.9);
    }

    /* tacha un icono con una diagonal (deja un hueco alrededor) */
    function tachar(c) {
        c.save();
        c.globalCompositeOperation = "destination-out";
        c.lineWidth = GROSOR + 3;
        linea(c, 4, 4, 20, 20);
        c.restore();
        linea(c, 4, 4, 20, 20);
    }


    //////////////////////////////
    //Los iconos (rejilla de 24 x 24)
    //////////////////////////////
    const ICONOS = {

        /* ---------- navegación ---------- */
        inicio(c) {
            c.beginPath();
            c.moveTo(12, 3.4);
            c.lineTo(20.2, 10.1);
            c.lineTo(20.2, 18.6);
            c.quadraticCurveTo(20.2, 20.6, 18.2, 20.6);
            c.lineTo(5.8, 20.6);
            c.quadraticCurveTo(3.8, 20.6, 3.8, 18.6);
            c.lineTo(3.8, 10.1);
            c.closePath();
            duo(c);

            c.beginPath();
            c.moveTo(9.6, 20.6);
            c.lineTo(9.6, 15.6);
            c.quadraticCurveTo(9.6, 14, 11.2, 14);
            c.lineTo(12.8, 14);
            c.quadraticCurveTo(14.4, 14, 14.4, 15.6);
            c.lineTo(14.4, 20.6);
            c.stroke();
        },

        juegos(c) {
            c.beginPath();
            c.moveTo(7.4, 6.6);
            c.lineTo(16.6, 6.6);
            c.bezierCurveTo(19.2, 6.6, 20.7, 8.5, 21, 11.3);
            c.lineTo(21.4, 14.9);
            c.bezierCurveTo(21.7, 17.4, 20.4, 18.9, 18.8, 18.9);
            c.bezierCurveTo(17.6, 18.9, 16.9, 18.2, 16.1, 17.1);
            c.lineTo(15.4, 16.1);
            c.lineTo(8.6, 16.1);
            c.lineTo(7.9, 17.1);
            c.bezierCurveTo(7.1, 18.2, 6.4, 18.9, 5.2, 18.9);
            c.bezierCurveTo(3.6, 18.9, 2.3, 17.4, 2.6, 14.9);
            c.lineTo(3, 11.3);
            c.bezierCurveTo(3.3, 8.5, 4.8, 6.6, 7.4, 6.6);
            c.closePath();
            duo(c);

            linea(c, 6.1, 11.3, 9.7, 11.3);
            linea(c, 7.9, 9.5, 7.9, 13.1);
            punto(c, 15.9, 10.2, 1.15);
            punto(c, 18, 12.4, 1.15);
        },

        web(c) {
            c.beginPath();
            circulo(c, 12, 12, 8.8);
            duo(c);

            c.beginPath();
            c.ellipse(12, 12, 3.9, 8.8, 0, 0, PI * 2);
            c.stroke();
            linea(c, 3.4, 12, 20.6, 12);
        },

        apps(c) {
            c.beginPath();
            caja(c, 3.8, 3.8, 6.8, 6.8, 2.2);
            duo(c);
            c.beginPath();
            caja(c, 13.4, 3.8, 6.8, 6.8, 2.2);
            duo(c);
            c.beginPath();
            caja(c, 3.8, 13.4, 6.8, 6.8, 2.2);
            duo(c);
            c.beginPath();
            circulo(c, 16.8, 16.8, 3.5);
            duo(c);
        },

        descargas(c) {
            c.beginPath();
            c.moveTo(4, 14.8);
            c.lineTo(4, 17.6);
            c.quadraticCurveTo(4, 20.2, 6.6, 20.2);
            c.lineTo(17.4, 20.2);
            c.quadraticCurveTo(20, 20.2, 20, 17.6);
            c.lineTo(20, 14.8);
            suave(c);
            c.stroke();

            linea(c, 12, 3.8, 12, 14.2);
            linea(c, 7.8, 10.2, 12, 14.4, 16.2, 10.2);
        },

        menu(c) {
            linea(c, 4, 7, 20, 7);
            linea(c, 4, 12, 20, 12);
            linea(c, 4, 17, 14, 17);
        },

        buscar(c) {
            c.beginPath();
            circulo(c, 10.6, 10.6, 6.4);
            duo(c);

            c.save();
            c.lineWidth = GROSOR * 1.2;
            linea(c, 15.4, 15.4, 20.2, 20.2);
            c.restore();
        },

        ajustes(c) {
            const dientes = 8;
            const paso = PI * 2 / dientes;
            const exterior = 9.5;
            const interior = 7.2;
            const xy = (angulo, r) => [12 + r * Math.cos(angulo), 12 + r * Math.sin(angulo)];

            c.beginPath();
            for (let i = 0; i < dientes; i++) {
                const a = i * paso;
                const base1 = xy(a - paso * 0.27, interior);
                const punta1 = xy(a - paso * 0.15, exterior);
                const punta2 = xy(a + paso * 0.15, exterior);

                if (i === 0) c.moveTo(base1[0], base1[1]);
                else c.lineTo(base1[0], base1[1]);

                c.lineTo(punta1[0], punta1[1]);
                c.lineTo(punta2[0], punta2[1]);
                c.arc(12, 12, interior, a + paso * 0.27, a + paso * 0.73);
            }
            c.closePath();
            circulo(c, 12, 12, 3);
            suave(c, "evenodd");
            c.stroke();
        },

        usuario(c) {
            c.beginPath();
            circulo(c, 12, 8.2, 3.9);
            duo(c);

            c.beginPath();
            c.moveTo(4.6, 19.6);
            c.bezierCurveTo(4.6, 15.9, 7.9, 13.9, 12, 13.9);
            c.bezierCurveTo(16.1, 13.9, 19.4, 15.9, 19.4, 19.6);
            c.quadraticCurveTo(19.4, 20.6, 18.4, 20.6);
            c.lineTo(5.6, 20.6);
            c.quadraticCurveTo(4.6, 20.6, 4.6, 19.6);
            c.closePath();
            duo(c);
        },

        publicar(c) {
            c.beginPath();
            caja(c, 3.6, 3.6, 16.8, 16.8, 5.2);
            duo(c);
            linea(c, 12, 8.2, 12, 15.8);
            linea(c, 8.2, 12, 15.8, 12);
        },

        mas(c) {
            linea(c, 12, 5, 12, 19);
            linea(c, 5, 12, 19, 12);
        },

        /* ---------- acciones ---------- */
        editar(c) {
            c.beginPath();
            c.moveTo(15.2, 4.9);
            c.quadraticCurveTo(16.4, 3.7, 17.6, 4.9);
            c.lineTo(19.1, 6.4);
            c.quadraticCurveTo(20.3, 7.6, 19.1, 8.8);
            c.lineTo(9.2, 18.7);
            c.lineTo(4.2, 19.8);
            c.lineTo(5.3, 14.8);
            c.closePath();
            duo(c);
            linea(c, 13.4, 6.7, 17.3, 10.6);
        },

        eliminar(c) {
            c.beginPath();
            c.moveTo(6, 6.6);
            c.lineTo(6.9, 18.6);
            c.quadraticCurveTo(7.05, 20.4, 8.9, 20.4);
            c.lineTo(15.1, 20.4);
            c.quadraticCurveTo(16.95, 20.4, 17.1, 18.6);
            c.lineTo(18, 6.6);
            c.closePath();
            duo(c);

            linea(c, 4.2, 6.6, 19.8, 6.6);
            c.beginPath();
            c.moveTo(9.2, 6.6);
            c.lineTo(9.2, 5.2);
            c.quadraticCurveTo(9.2, 3.8, 10.6, 3.8);
            c.lineTo(13.4, 3.8);
            c.quadraticCurveTo(14.8, 3.8, 14.8, 5.2);
            c.lineTo(14.8, 6.6);
            c.stroke();
            linea(c, 10.1, 10.4, 10.1, 16.4);
            linea(c, 13.9, 10.4, 13.9, 16.4);
        },

        cerrar(c) {
            linea(c, 6.5, 6.5, 17.5, 17.5);
            linea(c, 17.5, 6.5, 6.5, 17.5);
        },

        volver(c) {
            linea(c, 19.5, 12, 5.2, 12);
            linea(c, 10.6, 6.2, 4.8, 12, 10.6, 17.8);
        },

        flecha(c) {
            linea(c, 9.5, 5.8, 15.7, 12, 9.5, 18.2);
        },

        "flecha-abajo"(c) {
            linea(c, 5.8, 9.5, 12, 15.7, 18.2, 9.5);
        },

        compartir(c) {
            c.beginPath();
            circulo(c, 17.4, 5.6, 2.7);
            duo(c);
            c.beginPath();
            circulo(c, 6.6, 12, 2.7);
            duo(c);
            c.beginPath();
            circulo(c, 17.4, 18.4, 2.7);
            duo(c);
            linea(c, 9.7, 10.2, 14.3, 7.4);
            linea(c, 9.7, 13.8, 14.3, 16.6);
        },

        copiar(c) {
            c.beginPath();
            caja(c, 3.6, 3.6, 11.4, 11.4, 2.8);
            c.stroke();
            recortar(c, () => caja(c, 9, 9, 11.4, 11.4, 2.8), 1.2);
            c.beginPath();
            caja(c, 9, 9, 11.4, 11.4, 2.8);
            duo(c);
        },

        mensaje(c) {
            c.beginPath();
            c.moveTo(20.6, 3.6);
            c.lineTo(3.6, 10.4);
            c.lineTo(10.6, 13.4);
            c.lineTo(13.6, 20.4);
            c.closePath();
            duo(c);
            linea(c, 10.6, 13.4, 20.4, 3.8);
        },

        deshacer(c) {
            linea(c, 8.8, 6.4, 4.6, 10.6, 8.8, 14.8);
            c.beginPath();
            c.moveTo(4.8, 10.6);
            c.lineTo(14.2, 10.6);
            c.bezierCurveTo(17.6, 10.6, 19.6, 12.8, 19.6, 15.2);
            c.bezierCurveTo(19.6, 17.6, 17.6, 19.6, 14.6, 19.6);
            c.lineTo(11.6, 19.6);
            c.stroke();
        },

        salir(c) {
            c.beginPath();
            c.moveTo(10.2, 4);
            c.lineTo(6.6, 4);
            c.quadraticCurveTo(4.4, 4, 4.4, 6.2);
            c.lineTo(4.4, 17.8);
            c.quadraticCurveTo(4.4, 20, 6.6, 20);
            c.lineTo(10.2, 20);
            c.stroke();
            linea(c, 9.8, 12, 19.8, 12);
            linea(c, 16.2, 8.2, 20, 12, 16.2, 15.8);
        },

        instalar(c) {
            c.beginPath();
            caja(c, 6.4, 2.6, 11.2, 18.8, 3);
            duo(c);
            linea(c, 12, 7, 12, 13.4);
            linea(c, 9.4, 11, 12, 13.6, 14.6, 11);
            linea(c, 10.6, 18, 13.4, 18);
        },

        /* ---------- reproducción (visor y juegos) ---------- */
        pausa(c) {
            c.beginPath();
            caja(c, 6.2, 4.8, 3.9, 14.4, 1.6);
            duo(c);
            c.beginPath();
            caja(c, 13.9, 4.8, 3.9, 14.4, 1.6);
            duo(c);
        },

        reproducir(c) {
            c.beginPath();
            c.moveTo(8, 5.2);
            c.lineTo(18.8, 12);
            c.lineTo(8, 18.8);
            c.closePath();
            duo(c);
        },

        reiniciar(c) {
            arcoConFlecha(c, 12, 12.4, 7.4, PI * 1.62, PI * 3.22);
        },

        pantalla(c) {
            c.beginPath();
            c.moveTo(4, 9.2);
            c.lineTo(4, 6);
            c.quadraticCurveTo(4, 4, 6, 4);
            c.lineTo(9.2, 4);
            c.moveTo(14.8, 4);
            c.lineTo(18, 4);
            c.quadraticCurveTo(20, 4, 20, 6);
            c.lineTo(20, 9.2);
            c.moveTo(20, 14.8);
            c.lineTo(20, 18);
            c.quadraticCurveTo(20, 20, 18, 20);
            c.lineTo(14.8, 20);
            c.moveTo(9.2, 20);
            c.lineTo(6, 20);
            c.quadraticCurveTo(4, 20, 4, 18);
            c.lineTo(4, 14.8);
            c.stroke();
        },

        reloj(c) {
            c.beginPath();
            circulo(c, 12, 12, 8.8);
            duo(c);
            linea(c, 12, 7.4, 12, 12, 15.2, 14);
        },

        /* ---------- controles del visor de mini juegos (macizos: se leen mejor encima del juego) ---------- */
        "juego-pausa"(c) {
            c.beginPath();
            caja(c, 6, 4.6, 4.4, 14.8, 1.8);
            caja(c, 13.6, 4.6, 4.4, 14.8, 1.8);
            c.fill();
        },

        "juego-seguir"(c) {
            c.beginPath();
            c.moveTo(8.6, 5.8);
            c.lineTo(18.2, 12);
            c.lineTo(8.6, 18.2);
            c.closePath();
            c.lineWidth = GROSOR * 1.4;
            c.fill();
            c.stroke();
        },

        "juego-reiniciar"(c) {
            const cx = 12;
            const cy = 12.4;
            const r = 7.2;
            const fin = PI * 3.14;

            c.save();
            c.lineWidth = GROSOR * 1.15;
            c.beginPath();
            c.arc(cx, cy, r, PI * 1.62, fin);
            c.stroke();
            c.restore();

            /* punta de flecha maciza al final del arco */
            const x = cx + r * Math.cos(fin);
            const y = cy + r * Math.sin(fin);
            const tx = -Math.sin(fin);
            const ty = Math.cos(fin);
            const nx = Math.cos(fin);
            const ny = Math.sin(fin);

            c.beginPath();
            c.moveTo(x + tx * 3.4, y + ty * 3.4);
            c.lineTo(x - tx * 1.4 + nx * 3.4, y - ty * 1.4 + ny * 3.4);
            c.lineTo(x - tx * 1.4 - nx * 3.4, y - ty * 1.4 - ny * 3.4);
            c.closePath();
            c.lineWidth = GROSOR * 0.7;
            c.fill();
            c.stroke();
        },

        /* pantalla completa: flechas hacia las esquinas (entrar) o hacia el centro (salir) */
        expandir(c) {
            const esquina = (x, y, dx, dy) => {
                linea(c, x + dx * 5.4, y, x, y, x, y + dy * 5.4);
                linea(c, x, y, x + dx * 4.8, y + dy * 4.8);
            };

            esquina(4.4, 4.4, 1, 1);
            esquina(19.6, 4.4, -1, 1);
            esquina(4.4, 19.6, 1, -1);
            esquina(19.6, 19.6, -1, -1);
        },

        contraer(c) {
            const punta = (x, y, dx, dy) => {
                linea(c, x, y + dy * 4.8, x, y, x + dx * 4.8, y);
                linea(c, x, y, x + dx * 5.4, y + dy * 5.4);
            };

            punta(9.8, 9.8, -1, -1);
            punta(14.2, 9.8, 1, -1);
            punta(9.8, 14.2, -1, 1);
            punta(14.2, 14.2, 1, 1);
        },

        /* ---------- secciones ---------- */
        seguridad(c) {
            c.beginPath();
            c.moveTo(12, 3.2);
            c.lineTo(19.1, 5.85);
            c.quadraticCurveTo(19.6, 6.05, 19.6, 6.6);
            c.lineTo(19.6, 11.2);
            c.bezierCurveTo(19.6, 16, 16.4, 19.3, 12, 20.9);
            c.bezierCurveTo(7.6, 19.3, 4.4, 16, 4.4, 11.2);
            c.lineTo(4.4, 6.6);
            c.quadraticCurveTo(4.4, 6.05, 4.9, 5.85);
            c.closePath();
            duo(c);
            linea(c, 8.8, 12.1, 11.1, 14.4, 15.4, 9.8);
        },

        soporte(c) {
            c.beginPath();
            c.moveTo(7.8, 3.8);
            c.lineTo(16.2, 3.8);
            c.quadraticCurveTo(20.6, 3.8, 20.6, 8.2);
            c.lineTo(20.6, 12.2);
            c.quadraticCurveTo(20.6, 16.6, 16.2, 16.6);
            c.lineTo(11.6, 16.6);
            c.lineTo(7.4, 20.2);
            c.lineTo(7.4, 16.6);
            c.quadraticCurveTo(3.4, 16.3, 3.4, 12.2);
            c.lineTo(3.4, 8.2);
            c.quadraticCurveTo(3.4, 3.8, 7.8, 3.8);
            c.closePath();
            duo(c);

            c.save();
            c.lineWidth = GROSOR * 0.85;
            c.beginPath();
            c.moveTo(9.9, 8.6);
            c.quadraticCurveTo(10.1, 6.7, 12.1, 6.7);
            c.quadraticCurveTo(14.2, 6.8, 14.2, 8.7);
            c.quadraticCurveTo(14.2, 10, 12.9, 10.6);
            c.quadraticCurveTo(12, 11, 12, 12);
            c.stroke();
            c.restore();
            punto(c, 12, 14.3, 1.05);
        },

        desarrollador(c) {
            linea(c, 8.2, 6.8, 3, 12, 8.2, 17.2);
            linea(c, 15.8, 6.8, 21, 12, 15.8, 17.2);
            linea(c, 13.7, 4.6, 10.3, 19.4);
        },

        actualizaciones(c) {
            c.beginPath();
            circulo(c, 12, 12, 7.4);
            suave(c);
            arcoConFlecha(c, 12, 12, 7.4, PI * 1.06, PI * 1.84);
            arcoConFlecha(c, 12, 12, 7.4, PI * 0.06, PI * 0.84);
        },

        /* ---------- archivos e imágenes (como las imágenes de referencia) ---------- */
        imagenes(c) {
            /* marco de atrás */
            c.beginPath();
            caja(c, 2.6, 3.4, 15, 12.2, 3);
            duo(c);

            /* hueco y marco de adelante */
            recortar(c, () => caja(c, 6.4, 7.6, 15, 13, 3), 1.5);
            c.beginPath();
            caja(c, 6.4, 7.6, 15, 13, 3);
            suave(c);

            /* montañas y sol, solo dentro del marco */
            c.save();
            c.beginPath();
            caja(c, 6.4, 7.6, 15, 13, 3);
            c.clip();
            c.beginPath();
            c.moveTo(5, 22);
            c.lineTo(5, 20.4);
            c.lineTo(11.3, 14.7);
            c.lineTo(14, 17.2);
            c.lineTo(16.9, 14.3);
            c.lineTo(23, 19.8);
            c.lineTo(23, 22);
            c.closePath();
            c.save();
            c.globalAlpha *= 0.55;
            c.fill();
            c.restore();
            c.stroke();
            c.restore();

            punto(c, 11, 11.7, 1.55);

            c.beginPath();
            caja(c, 6.4, 7.6, 15, 13, 3);
            c.stroke();
        },

        archivos(c) {
            hoja(c);
            linea(c, 7.8, 10.6, 12, 10.6);
            linea(c, 7.8, 13.8, 13.4, 13.8);
            linea(c, 7.8, 17, 11, 17);

            /* insignia redonda con la flecha de subida (abajo a la derecha) */
            recortar(c, () => circulo(c, 18.2, 18.2, 4.3), 1);
            punto(c, 18.2, 18.2, 4.3);

            c.save();
            c.globalCompositeOperation = "destination-out";
            c.lineWidth = GROSOR * 0.85;
            linea(c, 18.2, 20.4, 18.2, 16.1);
            linea(c, 16.3, 17.9, 18.2, 16, 20.1, 17.9);
            c.restore();
        },

        documento(c) {
            hoja(c);
            linea(c, 7.8, 11, 14.2, 11);
            linea(c, 7.8, 14.2, 14.2, 14.2);
            linea(c, 7.8, 17.4, 11.6, 17.4);
        },

        navegador(c) {
            c.beginPath();
            caja(c, 3, 4, 18, 16, 3.4);
            duo(c);
            linea(c, 3, 8.6, 21, 8.6);
            punto(c, 6.2, 6.3, 0.9);
            punto(c, 8.8, 6.3, 0.9);

            c.save();
            c.lineWidth = GROSOR * 0.85;
            linea(c, 10, 11.6, 7.8, 14.1, 10, 16.6);
            linea(c, 14, 11.6, 16.2, 14.1, 14, 16.6);
            c.restore();
        },

        paquete(c) {
            c.beginPath();
            c.moveTo(12, 2.9);
            c.lineTo(19.8, 7.1);
            c.lineTo(19.8, 16.9);
            c.lineTo(12, 21.1);
            c.lineTo(4.2, 16.9);
            c.lineTo(4.2, 7.1);
            c.closePath();
            duo(c);
            linea(c, 4.6, 7.3, 12, 11.4, 19.4, 7.3);
            linea(c, 12, 11.4, 12, 20.6);
        },

        video(c) {
            c.beginPath();
            caja(c, 2.8, 6.2, 13, 11.6, 3);
            duo(c);
            c.beginPath();
            c.moveTo(15.8, 10.4);
            c.lineTo(20.5, 7.7);
            c.quadraticCurveTo(21.2, 7.3, 21.2, 8.1);
            c.lineTo(21.2, 15.9);
            c.quadraticCurveTo(21.2, 16.7, 20.5, 16.3);
            c.lineTo(15.8, 13.6);
            c.closePath();
            duo(c);
        },

        carpeta(c) {
            c.beginPath();
            c.moveTo(3.4, 7.2);
            c.quadraticCurveTo(3.4, 4.8, 5.8, 4.8);
            c.lineTo(9.2, 4.8);
            c.quadraticCurveTo(10.2, 4.8, 10.8, 5.6);
            c.lineTo(11.8, 7);
            c.lineTo(18.2, 7);
            c.quadraticCurveTo(20.6, 7, 20.6, 9.4);
            c.lineTo(20.6, 17);
            c.quadraticCurveTo(20.6, 19.4, 18.2, 19.4);
            c.lineTo(5.8, 19.4);
            c.quadraticCurveTo(3.4, 19.4, 3.4, 17);
            c.closePath();
            duo(c);
            linea(c, 3.4, 10.4, 20.6, 10.4);
        },

        almacenamiento(c) {
            c.beginPath();
            c.moveTo(4.4, 6.4);
            c.lineTo(4.4, 17.6);
            c.ellipse(12, 17.6, 7.6, 2.9, 0, PI, 0, true);
            c.lineTo(19.6, 6.4);
            c.ellipse(12, 6.4, 7.6, 2.9, 0, 0, PI, false);
            c.closePath();
            duo(c);

            c.beginPath();
            c.ellipse(12, 6.4, 7.6, 2.9, 0, 0, PI * 2);
            duo(c);

            c.beginPath();
            c.ellipse(12, 12, 7.6, 2.9, 0, 0, PI);
            c.stroke();
        },

        /* ---------- estados y avisos ---------- */
        info(c) {
            c.beginPath();
            circulo(c, 12, 12, 8.8);
            duo(c);
            punto(c, 12, 7.9, 1.25);
            linea(c, 12, 11.2, 12, 16.6);
        },

        confirmar(c) {
            c.beginPath();
            circulo(c, 12, 12, 8.8);
            duo(c);
            linea(c, 7.9, 12.3, 10.8, 15.1, 16.2, 9.4);
        },

        alerta(c) {
            c.beginPath();
            c.moveTo(12, 3.8);
            c.lineTo(20.8, 19.2);
            c.lineTo(3.2, 19.2);
            c.closePath();
            duo(c);
            linea(c, 12, 9.6, 12, 13.8);
            punto(c, 12, 16.4, 1.1);
        },

        candado(c) {
            c.beginPath();
            c.moveTo(8, 10.6);
            c.lineTo(8, 8);
            c.arc(12, 8, 4, PI, 0);
            c.lineTo(16, 10.6);
            c.stroke();

            c.beginPath();
            caja(c, 4.8, 10.4, 14.4, 10.2, 3);
            duo(c);
            punto(c, 12, 14.9, 1.5);
            c.save();
            c.lineWidth = GROSOR * 0.8;
            linea(c, 12, 15.4, 12, 17.4);
            c.restore();
        },

        enlace(c) {
            c.save();
            c.translate(12, 12);
            c.rotate(-PI / 4);
            c.beginPath();
            caja(c, -9.6, -3.4, 10.8, 6.8, 3.4);
            c.stroke();
            c.beginPath();
            caja(c, -1.2, -3.4, 10.8, 6.8, 3.4);
            c.stroke();
            c.restore();
        },

        trofeo(c) {
            c.beginPath();
            c.moveTo(7.2, 4);
            c.lineTo(16.8, 4);
            c.lineTo(16.8, 9.6);
            c.bezierCurveTo(16.8, 12.6, 14.6, 14.6, 12, 14.6);
            c.bezierCurveTo(9.4, 14.6, 7.2, 12.6, 7.2, 9.6);
            c.closePath();
            duo(c);

            c.beginPath();
            c.moveTo(7.2, 6.2);
            c.lineTo(5.4, 6.2);
            c.quadraticCurveTo(3.6, 6.2, 3.8, 8);
            c.quadraticCurveTo(4.1, 10.6, 7.4, 11.2);
            c.moveTo(16.8, 6.2);
            c.lineTo(18.6, 6.2);
            c.quadraticCurveTo(20.4, 6.2, 20.2, 8);
            c.quadraticCurveTo(19.9, 10.6, 16.6, 11.2);
            c.stroke();

            linea(c, 12, 14.6, 12, 17.4);
            c.beginPath();
            caja(c, 8, 17.4, 8, 3.2, 1.2);
            duo(c);
        },

        estrella(c) {
            c.beginPath();
            for (let i = 0; i < 10; i++) {
                const r = i % 2 === 0 ? 9.2 : 4.1;
                const a = -PI / 2 + i * PI / 5;
                const x = 12 + r * Math.cos(a);
                const y = 12.6 + r * Math.sin(a);

                if (i === 0) c.moveTo(x, y);
                else c.lineTo(x, y);
            }
            c.closePath();
            c.fill();
            c.lineWidth = GROSOR * 0.7;
            c.stroke();
        },

        ojo(c) {
            ojo(c);
        },

        "ojo-tachado"(c) {
            ojo(c);
            tachar(c);
        },

        "sin-red"(c) {
            punto(c, 12, 18.2, 1.3);
            c.beginPath();
            c.arc(12, 18.2, 5, PI * 1.25, PI * 1.75);
            c.stroke();
            c.beginPath();
            c.arc(12, 18.2, 9.6, PI * 1.22, PI * 1.78);
            c.stroke();
            tachar(c);
        },

        correo(c) {
            c.beginPath();
            caja(c, 3, 5, 18, 14, 3.2);
            duo(c);
            linea(c, 3.8, 7.6, 12, 13, 20.2, 7.6);
        },

        /* ---------- ajustes ---------- */
        paleta(c) {
            c.beginPath();
            c.moveTo(12, 3.4);
            c.bezierCurveTo(7.2, 3.4, 3.4, 7.2, 3.4, 12);
            c.bezierCurveTo(3.4, 16.8, 7.2, 20.6, 12, 20.6);
            c.bezierCurveTo(13.3, 20.6, 14, 19.8, 14, 18.7);
            c.bezierCurveTo(14, 17.6, 13.2, 17.1, 13.2, 16.1);
            c.bezierCurveTo(13.2, 15, 14, 14.3, 15.2, 14.3);
            c.lineTo(16.9, 14.3);
            c.bezierCurveTo(19, 14.3, 20.6, 12.8, 20.6, 10.6);
            c.bezierCurveTo(20.6, 6.6, 16.8, 3.4, 12, 3.4);
            c.closePath();
            duo(c);
            punto(c, 7.9, 11.6, 1.25);
            punto(c, 9.4, 7.7, 1.25);
            punto(c, 13.6, 6.9, 1.25);
            punto(c, 16.9, 9.4, 1.25);
        },

        texto(c) {
            linea(c, 3.2, 19, 8.4, 5.2, 13.6, 19);
            linea(c, 5.2, 14, 11.6, 14);
            c.beginPath();
            circulo(c, 17.4, 15.8, 2.9);
            duo(c);
            linea(c, 20.3, 12.6, 20.3, 19);
        },

        movimiento(c) {
            c.beginPath();
            circulo(c, 14.4, 12, 5.6);
            duo(c);
            linea(c, 3, 8.6, 6.4, 8.6);
            linea(c, 2.2, 12, 6.4, 12);
            linea(c, 3, 15.4, 6.4, 15.4);
        },

        /* ---------- marca de PkStore ---------- */
        logo(c, datos) {
            const degradado = c.createLinearGradient(0, 0, REJILLA, REJILLA);

            degradado.addColorStop(0, datos.color);
            degradado.addColorStop(1, datos.color2 || datos.color);

            c.fillStyle = degradado;
            c.beginPath();
            caja(c, 0.6, 0.6, 22.8, 22.8, 6.6);
            c.fill();

            c.fillStyle = "#ffffff";
            c.font = "800 11px system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";
            c.textAlign = "center";
            c.textBaseline = "middle";
            c.fillText("pk", 12, 12.6);
        }
    };


    //////////////////////////////
    //Dibujar un icono en su canvas
    //////////////////////////////

    /* el ajuste "tamaño del texto" usa zoom en el body: los iconos se dibujan con esa escala */
    function zoomPagina() {
        const zoom = parseFloat(document.body && document.body.style.zoom);
        return zoom > 0 ? zoom : 1;
    }

    function colorDe(canvas, estilo) {
        const propio = canvas.dataset.color;

        if (propio) {
            if (propio.startsWith("--")) return estilo.getPropertyValue(propio).trim() || estilo.color;
            return propio;
        }
        return estilo.color;
    }

    /* lo que se dibujó por última vez en cada canvas (para no repetir trabajo) */
    const dibujados = new WeakMap();

    function dibujarIconoCanvas(canvas, forzar) {
        const nombre = canvas.dataset.icono;
        const dibujo = ICONOS[nombre];

        if (!dibujo) return;

        const tamano = Number(canvas.dataset.tamano) || REJILLA;
        const escala = Math.min(4, Math.max(1, (window.devicePixelRatio || 1) * zoomPagina()));
        const pixeles = Math.max(1, Math.round(tamano * escala));
        const estilo = getComputedStyle(canvas);
        const color = colorDe(canvas, estilo);

        /* todavía no está en la página: se dibuja cuando entre */
        if (!color) return;

        const relleno = parseFloat(estilo.getPropertyValue("--ico-relleno"));
        const color2 = estilo.getPropertyValue("--celeste").trim();
        const grosor = Number(canvas.dataset.grosor) || GROSOR;
        const clave = [nombre, pixeles, color, relleno, color2, grosor].join("|");

        if (!forzar && dibujados.get(canvas) === clave) return;
        dibujados.set(canvas, clave);

        if (canvas.width !== pixeles) canvas.width = pixeles;
        if (canvas.height !== pixeles) canvas.height = pixeles;

        const lado = tamano + "px";
        if (canvas.style.width !== lado) canvas.style.width = lado;
        if (canvas.style.height !== lado) canvas.style.height = lado;

        const c = canvas.getContext("2d");
        if (!c) return;

        c.setTransform(1, 0, 0, 1, 0, 0);
        c.clearRect(0, 0, pixeles, pixeles);
        c.setTransform(pixeles / REJILLA, 0, 0, pixeles / REJILLA, 0, 0);
        c.globalAlpha = 1;
        c.globalCompositeOperation = "source-over";
        c.lineWidth = grosor;
        c.lineCap = "round";
        c.lineJoin = "round";
        c.strokeStyle = color;
        c.fillStyle = color;

        rellenoActual = isNaN(relleno) ? 0.2 : relleno;

        try {
            dibujo(c, { color: color, color2: color2 });
        } catch (error) {
            console.log("no se pudo dibujar el icono", nombre, error);
        }
    }

    /* crea un icono listo para poner en la página: crearIconoCanvas(nombre, tamaño, color) */
    function crearIconoCanvas(nombre, tamano, color) {
        const canvas = document.createElement("canvas");
        const lado = Number(tamano) || REJILLA;

        canvas.className = "ico";
        canvas.dataset.icono = nombre;
        canvas.dataset.tamano = String(lado);
        if (color) canvas.dataset.color = color;
        canvas.setAttribute("aria-hidden", "true");
        canvas.style.width = lado + "px";
        canvas.style.height = lado + "px";

        /* con un color fijo se dibuja ya; si toma el color del botón, se dibuja al entrar en la página */
        dibujarIconoCanvas(canvas, true);
        return canvas;
    }


    //////////////////////////////
    //Mantener los iconos al día
    //////////////////////////////

    /* revisa todos los iconos y redibuja los que cambiaron de color, tamaño o densidad */
    function actualizarIconos(forzar) {
        document.querySelectorAll("canvas.ico[data-icono]").forEach(canvas => dibujarIconoCanvas(canvas, forzar));
    }

    let pendiente = false;

    /* agrupa los cambios: como mucho una revisión por cuadro */
    function programar() {
        if (pendiente) return;
        pendiente = true;

        const correr = () => {
            pendiente = false;
            actualizarIconos(false);
        };

        if (typeof requestAnimationFrame === "function") requestAnimationFrame(correr);
        else setTimeout(correr, 16);
    }

    /* cambios en la página: pantallas que se abren, botones seleccionados, temas, iconos nuevos */
    if (typeof MutationObserver === "function") {
        new MutationObserver(cambios => {
            const importa = cambios.some(cambio =>
                !(cambio.type === "attributes" && cambio.attributeName === "style" && cambio.target.tagName === "CANVAS"));

            if (importa) programar();
        }).observe(document.documentElement, {
            subtree: true,
            childList: true,
            attributes: true,
            attributeFilter: ["class", "style", "hidden", "disabled", "open", "aria-checked", "aria-pressed", "aria-current", "data-icono", "data-color"]
        });
    }

    /* pulsar, pasar el ratón o enfocar cambia el color de algunos botones */
    ["pointerdown", "pointerup", "pointercancel", "pointerover", "pointerout", "focusin", "focusout", "keydown", "keyup", "transitionend"]
        .forEach(evento => document.addEventListener(evento, programar, { capture: true, passive: true }));

    window.addEventListener("resize", programar);

    /* si cambia la densidad de la pantalla (zoom del navegador, otro monitor), todo se redibuja */
    let densidad = null;

    function vigilarDensidad() {
        if (!window.matchMedia) return;

        if (densidad) {
            if (densidad.removeEventListener) densidad.removeEventListener("change", alCambiarDensidad);
            else if (densidad.removeListener) densidad.removeListener(alCambiarDensidad);
        }

        densidad = window.matchMedia("(resolution: " + (window.devicePixelRatio || 1) + "dppx)");

        if (densidad.addEventListener) densidad.addEventListener("change", alCambiarDensidad);
        else if (densidad.addListener) densidad.addListener(alCambiarDensidad);
    }

    function alCambiarDensidad() {
        programar();
        vigilarDensidad();
    }

    vigilarDensidad();

    /* primer dibujo de los iconos que ya están en el HTML */
    actualizarIconos(true);


    //////////////////////////////
    //Lo que usan los demás archivos
    //////////////////////////////
    window.crearIconoCanvas = crearIconoCanvas;
    window.dibujarIconoCanvas = dibujarIconoCanvas;
    window.IconosCanvas = {
        nombres: Object.keys(ICONOS),
        crear: crearIconoCanvas,
        dibujar: dibujarIconoCanvas,
        actualizar: () => actualizarIconos(false),
        redibujar: () => actualizarIconos(true)
    };
})();
