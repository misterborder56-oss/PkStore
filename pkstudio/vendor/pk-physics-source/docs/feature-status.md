# Estado de PK Physics

Inventario de la especificación del proyecto al día de hoy. “Implementado” significa que hay código
público en los paquetes; no significa que el sistema tenga todas las capacidades de un motor maduro.

| Área                    | Estado       | Alcance actual y límites                                                                              |
| ----------------------- | ------------ | ----------------------------------------------------------------------------------------------------- |
| Monorepo y TypeScript   | Implementado | npm workspaces, build ordenado por dependencias, lint, formato, tipos y pruebas.                      |
| Matemática              | Parcial      | Vectores 2D/3D, cuaterniones, matrices 3×3/4×4 y AABB; faltan transformaciones generales integradas.  |
| Tiempo                  | Implementado | Paso fijo, pausa, escala temporal y paso manual.                                                      |
| Cuerpos rígidos 2D      | Parcial      | Estático, cinemático y dinámico; círculos y polígonos convexos.                                       |
| Colisiones 2D           | Parcial      | SAT para formas disponibles, solver de impulsos, fricción, restitución, sensores y filtros.           |
| Cuerpos rígidos 3D      | Parcial      | Esferas y cajas orientadas; masa, inercia y respuesta angular.                                        |
| Colisiones 3D           | Parcial      | Esfera/esfera, esfera/caja y caja/caja con SAT; sin mallas.                                           |
| CCD                     | Aproximación | Subpasos para cuerpos `bullet`; no calcula tiempo exacto de impacto.                                  |
| Consultas               | Parcial      | Raycast, punto, AABB y círculo/esfera; falta shape cast.                                              |
| Articulaciones          | Parcial      | Distancia, fija y bisagra con motor/límites 2D/3D; faltan juntas deslizantes y otras.                 |
| Fuerzas                 | Parcial      | Generadores de usuario, campo uniforme, radial y vórtice.                                             |
| Gravedad                | Parcial      | Global, escala por cuerpo y campos radiales de aceleración con radio finito.                          |
| Materiales rígidos      | Parcial      | Densidad, fricción, restitución y amortiguamiento.                                                    |
| Partículas              | Básico       | Integración ligera con vida útil y capacidad máxima; sin colisión rígida.                             |
| Fluidos                 | Experimental | SPH 2D/3D y planos estáticos unilaterales; sin contornos de malla ni acoplamiento distribuido.        |
| Cuerpos blandos         | Básico       | Redes masa-resorte 2D/3D y colisión discreta de nodos esféricos con mundos rígidos.                   |
| Plugins                 | Parcial      | Registro y ciclo de vida en proceso; sin sandbox ni permisos de seguridad.                            |
| Guardado y reproducción | Parcial      | JSON rígido, fluidos y cuerpos blandos; historial rígido en memoria; sin reloj ni fuerzas pendientes. |
| Renderizadores          | Parcial      | Canvas 2D dibuja círculos y polígonos; faltan WebGL, WebGPU y adaptadores externos.                   |
| Depuración              | Parcial      | Canvas muestra velocidad, AABB, centros y juntas; faltan perfilador y diagnóstico numérico.           |
| Redes/multijugador      | Pendiente    | Sin sincronización, predicción ni reconciliación.                                                     |
| Distribución            | Parcial      | Paquetes ESM internos; no están publicados en npm ni hay build CommonJS.                              |
| Compatibilidad          | Parcial      | Node.js verificado; faltan matrices de prueba de navegador, Android, Windows, Linux y macOS.          |
| Calidad                 | Parcial      | 60 pruebas unitarias y de integración; faltan estrés, benchmarks y determinismo entre plataformas.    |
| Licencia                | Pendiente    | Se eligió una licencia permisiva como objetivo, pero aún no se eligió el texto exacto.                |

## Próximas etapas recomendadas

1. Mejorar colisiones continuas y ampliar geometrías con pruebas de precisión.
2. Añadir contornos de malla al solver de fluidos y conservación de volumen a los cuerpos blandos.
3. Completar las articulaciones y la respuesta de restricciones 3D.
4. Añadir visualización de depuración y diagnóstico numérico.
5. Añadir WebGL/WebGPU opcionales y medir rendimiento antes de optimizar.
6. Elegir la licencia, fijar compatibilidad y preparar publicación cuando la API esté estable.
