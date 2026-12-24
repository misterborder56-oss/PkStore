# Arquitectura inicial

## Estado actual

El monorepo usa npm workspaces y contiene ocho paquetes con código compilable:

- `@pk-physics/math`: `Vector2`, `Vector3`, `Quaternion`, matrices `Matrix3`/`Matrix4` y `Aabb2`/`Aabb3`.
- `@pk-physics/core`: reloj de paso fijo y registro de ciclo de vida de plugins.
- `@pk-physics/physics-2d`: cuerpos rígidos circulares y poligonales, SAT, solver de impulsos,
  hash espacial, sensores, filtros, contactos, raycast, consultas, juntas de distancia y fija,
  bisagra con motor y límites, campos de fuerza y partículas ligeras.
- `@pk-physics/physics-3d`: cuerpos rígidos esféricos y cajas orientadas, SAT de cajas, solver de
  impulsos con inercia angular, hash espacial, sensores, filtros, contactos, raycast, consultas,
  campos de fuerza, partículas ligeras, y juntas de distancia, fija y bisagra con motor/límites.
- `@pk-physics/fluids`: solvers SPH débilmente compresibles 2D y 3D con densidad, presión,
  viscosidad, gravedad, muestreo y aproximación de empuje/arrastre sobre sólidos.
- `@pk-physics/soft-bodies`: nodos de masa conectados por resortes lineales 2D/3D, integrados con
  subpasos para limitar la rigidez numérica y adaptadores de colisión discreta nodo-esfera.
- `@pk-physics/canvas2d`: adaptador opcional para dibujar círculos y polígonos, con superposición
  de velocidades, AABB, centros y juntas; no avanza el solver.
- `@pk-physics/serialization`: escenas JSON de mundos rígidos 2D/3D con cuerpos, materiales,
  configuraciones del solver y las juntas disponibles; documentos independientes de fluidos y
  cuerpos blandos, además de historial acotado de estados rígidos en memoria.

Los campos uniformes, radiales y de vórtice se aplican a cuerpos dinámicos a través del mundo.
Los sistemas de partículas son independientes del solver de cuerpos rígidos; avanzan con gravedad,
amortiguamiento, vida útil y un límite de capacidad.

La detección de colisión 2D/3D vive dentro de sus paquetes por ahora. No se crean directorios vacíos
para sistemas que aún no tienen implementación.

## Límites entre módulos

La estructura prevista se incorporará cuando cada etapa la necesite:

```text
packages/
  math/             # Matemática independiente del motor
  core/             # Ciclo de simulación e interfaces compartidas
  collisions/       # Algoritmos de detección geométrica reutilizables
  physics-2d/       # Sistemas especializados en 2D
  physics-3d/       # Sistemas especializados en 3D
  constraints/      # Restricciones y articulaciones
  materials/        # Materiales físicos
  fluids/           # Simulación de fluidos
  soft-bodies/      # Cuerpos blandos
  particles/        # Partículas
  plugins/          # Registro y aislamiento de extensiones
  renderers/        # Adaptadores de renderizado
```

## Reglas de dependencias

1. `math` no depende de paquetes del motor ni de APIs de plataforma.
2. `core` no depende de física 2D/3D, renderizadores, DOM, Canvas, WebGL, WebGPU, Node.js ni
   Electron. Puede depender de `math` si una interfaz pública lo necesita.
3. Los módulos de física dependen de las interfaces públicas de `core` y de `math`. Los módulos 2D
   y 3D no se importan entre sí.
4. Renderizadores y adaptadores dependen de interfaces públicas del motor. El motor no depende de
   ellos.
5. Los plugins dependen de interfaces públicas de extensión; el núcleo no carga plugins por
   importaciones implícitas.
6. Los paquetes se importan por su nombre público (`@pk-physics/...`), no mediante rutas a archivos
   fuente de otro paquete. Esto mantiene controlados los límites y el versionado.
7. Antes de separar una función en un paquete, se comprobarán sus dependencias y se evitarán ciclos.

## Dependencias actuales

Las flechas indican “depende de”:

```mermaid
flowchart TD
  math[math]
  core[core]
  physics2d[physics-2d]
  physics3d[physics-3d]
  fluids[fluids]
  softbodies[soft-bodies]
  canvas[canvas2d]
  serialization[serialization]
  physics2d --> core
  physics2d --> math
  physics3d --> core
  physics3d --> math
  fluids --> math
  softbodies --> math
  canvas --> physics2d
  serialization --> physics2d
  serialization --> physics3d
```

## Límites de la implementación actual

Las juntas de distancia, fija y bisagra están disponibles en ambos espacios; faltan juntas
deslizantes y articulaciones 3D más avanzadas. Las partículas no detectan colisiones rígidas. Los
cuerpos blandos admiten colisión discreta de nodos
esféricos mediante adaptadores llamados por el usuario después de cada paso. Se pueden capturar y
restaurar las transformaciones y velocidades de cuerpos en la misma instancia de mundo. La
serialización JSON guarda escenas rígidas y documentos independientes de fluidos/cuerpos blandos;
el historial rígido captura posiciones y velocidades para restaurarlas en la misma instancia. Estos
formatos no guardan el reloj ni fuerzas pendientes, y no incluyen callbacks ni escenas mixtas. Los
solvers SPH usan cuadrícula espacial para buscar
vecinos y planos estáticos unilaterales para partículas puntuales, pero no tienen contornos de malla
ni acoplamiento distribuido con sólidos; aplican fuerzas a cuerpos mediante una muestra central.
Los cuerpos blandos actuales son redes masa-resorte sin conservación de volumen ni CCD.
Las subetapas de CCD son una aproximación y no calculan el instante exacto de impacto. Aún no se
implementan mallas triangulares, GJK/EPA ni renderizadores 3D (WebGL/WebGPU).

## Dependencias planeadas

Las flechas indican “depende de”. Este mapa es una guía, no paquetes ya implementados:

```mermaid
flowchart TD
  math[math]
  core[core]
  collisions[collisions]
  physics2d[physics-2d]
  physics3d[physics-3d]
  renderers[renderers]
  plugins[plugins]
  collisions --> math
  physics2d --> core
  physics2d --> math
  physics2d --> collisions
  physics3d --> core
  physics3d --> math
  physics3d --> collisions
  renderers --> core
  plugins --> core
```

La separación interna de colisiones 2D y 3D se decidirá al diseñar esos algoritmos. El diagrama no
obliga a mantener un paquete único si la implementación muestra que conviene dividirlo.
