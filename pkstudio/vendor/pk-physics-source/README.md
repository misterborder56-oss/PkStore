# PK Physics

Motor de físicas 2D y 3D en construcción. Ya ejecuta simulaciones rígidas básicas en ambos espacios;
los sistemas avanzados siguen en desarrollo.

## Requisitos

- Node.js 22.13 o superior. El equipo donde se inició el proyecto tiene Node.js 26.13.1.
- npm 11.20.0 o compatible.

## Preparar y comprobar

Desde esta carpeta:

```powershell
npm ci
npm run check
```

`check` revisa formato, lint, tipos, compilación y pruebas.

Para comenzar con una simulación 2D y explorar ejemplos de fluidos y cuerpos blandos, consulta
[`docs/quickstart.md`](docs/quickstart.md). El inventario completo de alcance está en
[`docs/feature-status.md`](docs/feature-status.md); el proyecto sigue en desarrollo.

## Paquetes

```text
packages/
  math/         # Vectores, cuaterniones, matrices y AABB
  core/         # Reloj fijo y ciclo de vida de plugins
  physics-2d/   # Cuerpos rígidos, colisiones, consultas y solver 2D
  physics-3d/   # Cuerpos rígidos, colisiones, consultas y solver 3D
  fluids/       # Solvers SPH experimentales 2D y 3D
  soft-bodies/  # Sistemas masa-resorte 2D y 3D
  canvas2d/     # Renderizado Canvas 2D y superposición de depuración
  serialization/ # JSON de escenas/estados e historial acotado
```

La implementación admite círculos y polígonos convexos 2D, y esferas y cajas orientadas 3D.
Incluye gravedad global y por cuerpo, masa e inercia, fricción y restitución, grupos y máscaras de
colisión, sensores, eventos de contacto, hash espacial, consultas de solapamiento, raycast,
subpasos adaptativos para cuerpos marcados como `bullet`, campos de fuerza, partículas ligeras y
solvers SPH experimentales 2D/3D con densidad, presión, viscosidad, muestreo, límites planos
estáticos y fuerzas aproximadas de empuje/arrastre para acoplar cuerpos. Los sistemas deformables 2D/3D integran nodos con resortes
lineales. Las juntas de distancia y fija existen en 2D/3D; las bisagras con motor y límites también
están disponibles en ambos espacios.
El adaptador Canvas 2D dibuja círculos y polígonos, y puede mostrar velocidades, AABB, centros y
juntas como ayuda de depuración sin controlar la simulación. Las escenas rígidas
2D/3D se pueden guardar y cargar en JSON con materiales y juntas admitidas; fluidos SPH y cuerpos
blandos también pueden exportarse como documentos independientes con su configuración y estado.
Cada módulo y sus límites están descritos en
[`docs/architecture.md`](docs/architecture.md).

El paquete de serialización también ofrece `WorldHistory2D` y `WorldHistory3D` para guardar y
restaurar fotogramas de transformaciones y velocidades en memoria. El historial tiene capacidad
limitada y solo restaura estados en la misma instancia de mundo.

## Límites actuales

Los subpasos de `bullet` reducen el tunneling, pero no calculan el tiempo exacto de impacto. Las
partículas actuales se integran por separado y no colisionan con cuerpos rígidos. Los solvers SPH
usan una cuadrícula espacial por celdas para buscar vecinos y admiten planos estáticos de una sola
capa; aún no tienen mallas de contorno ni acoplamiento distribuido. La fuerza de fluido sobre sólidos
se aproxima con una muestra central.
Los cuerpos blandos usan nodos esféricos para colisiones discretas con mundos rígidos cuando se
llama al adaptador después de cada paso; aún no conservan volumen ni hacen CCD. Aún faltan mallas triangulares,
cápsulas y otras geometrías, GJK/EPA, CCD exacta, articulaciones 3D, renderizadores WebGL/WebGPU, redes,
reproducción determinista, escenas mixtas que integren varios sistemas y una batería amplia de
pruebas de rendimiento y estabilidad.
Este repositorio es una base funcional en desarrollo, no un motor profesional terminado.

La licencia permisiva está acordada como objetivo, pero falta elegir su texto exacto. Por eso el
paquete aún no incluye una licencia ni está listo para publicarse.

## Flujo de trabajo

- `npm run build`: compila los paquetes que tengan script de compilación.
- `npm run typecheck`: verifica los tipos.
- `npm test`: compila y ejecuta las pruebas con el test runner integrado de Node.js.
- `npm run lint`: analiza el código TypeScript.
- `npm run format`: aplica el formato acordado.
- `npm run check`: ejecuta todas las comprobaciones.
- `npm run example`: compila y ejecuta el ejemplo integrado.

Para conectar GitHub y sincronizar con Windows y Android/Termux, sigue
[`docs/github-workflow.md`](docs/github-workflow.md). El repositorio local aún no tiene remoto porque
falta la URL del repositorio de GitHub.
