# Primeros pasos

PK Physics ofrece paquetes ES modulares escritos en TypeScript. El proyecto de ejemplo usa JavaScript
ES para mostrar que no hace falta escribir TypeScript en el juego que consume la biblioteca.

## Requisitos

- Node.js 22.13 o superior.
- npm 11.20 o compatible.

## Instalar y comprobar

En PowerShell, abre la carpeta `PK-Physics` y ejecuta:

```powershell
npm ci
npm run check
npm run example
```

`npm run check` compila todos los paquetes, verifica formato, lint y tipos, y ejecuta las pruebas.
`npm run example` ejecuta una muestra breve de cuerpos rígidos, fluidos SPH y cuerpos blandos.

## Crear un mundo 2D

```js
import { Vector2 } from "@pk-physics/math";
import { Body2D, CircleShape, World2D } from "@pk-physics/physics-2d";

const world = new World2D({ gravity: new Vector2(0, -9.81) });
const ball = world.addBody(
  new Body2D({ shape: new CircleShape(0.5), position: new Vector2(0, 2) }),
);

world.update(1 / 60);
console.log(ball.position);
```

Los mundos avanzan con un reloj de paso fijo; `update` recibe el tiempo real de cada frame y ejecuta
cero o más pasos físicos completos. Para simulaciones editables, también existe `stepOnce()`.

## Guardar fotogramas para volver atrás

```js
import { WorldHistory2D } from "@pk-physics/serialization";

const history = new WorldHistory2D(world, 120);
history.record(); // Llamar después de los pasos que quieras conservar.

// Más tarde, restaura el fotograma más reciente o uno por índice.
history.restore();
history.restore(0); // El índice cero es el fotograma más antiguo retenido.
```

Este historial conserva posición, rotación, orientación y velocidades de los cuerpos rígidos. No
guarda el reloj, fuerzas pendientes, contactos ni sistemas de fluidos/cuerpos blandos, así que no
ofrece reproducción determinista completa.

## Guardar fluidos y cuerpos blandos

`@pk-physics/serialization` también expone `saveFluid2D`/`loadFluid2D`, `saveFluid3D`/`loadFluid3D`,
`saveSoftBody2D`/`loadSoftBody2D` y `saveSoftBody3D`/`loadSoftBody3D`. Cada pareja produce o carga un
documento JSON independiente con parámetros, paredes planas, partículas o nodos y resortes. Las
fuerzas pendientes y una escena combinada con el mundo rígido todavía no se guardan.

## Estado de las funciones

La tabla de [estado y alcance](feature-status.md) separa las funciones disponibles, aproximadas y
pendientes. No se anuncian como terminadas funciones que todavía no tienen implementación y
pruebas.
