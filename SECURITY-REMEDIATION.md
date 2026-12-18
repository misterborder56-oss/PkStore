# PkStore — plan de correcciones de seguridad

Este cambio se prepara en la rama `security-hardening`. **No se ha aplicado a Supabase de producción** y no modifica `main`.

## Correcciones incluidas en `supabase/security-hardening.sql`

1. **Archivos protegidos (prioridad crítica):** la política de Storage exige que la publicación y la ruta del objeto pertenezcan al mismo autor. Una cuenta no puede obtener acceso a un objeto privado ajeno apuntando a su ruta desde una publicación propia.
2. **Rutas de publicación:** la política INSERT de `apks` valida que archivo, imagen, vídeo y capturas estén bajo la carpeta UUID del autor y rechaza segmentos `.` y `..`.
3. **Privacidad de votos:** `calificaciones` deja de permitir lectura pública de votos individuales. Cada usuario autenticado puede leer su propio voto. `apks_resumen` conserva la presentación pública de promedio y cantidad de votos mediante una vista agregada.
4. **Funciones SECURITY DEFINER:** fija un `search_path` seguro, coloca `pg_temp` al final y revoca la ejecución heredada de PUBLIC. Después concede solo los roles que utiliza el cliente. `crear_perfil()` queda como función de trigger, no como RPC público.
5. **Privilegios de base de datos:** elimina `CREATE` en `public` y `TRUNCATE` para los roles de API; `TRUNCATE` no respeta RLS.
6. **Storage:** fija los límites que ya aplica el frontend: 50 MiB para `archivos` y `protegidos`, 3 MiB para `imagenes` y 40 MiB para `videos`.

## Antes de aplicar

- Revisar el diff y hacer una copia de seguridad de la base de datos.
- Aplicar primero en un proyecto de pruebas/staging y comprobar publicación, edición, lectura de promedios, voto propio, descarga libre, descarga con código, devolución de códigos y subida de archivos de los cuatro buckets.
- Después de superar las pruebas, aplicar en producción en una ventana controlada.
- Ejecutar de nuevo Supabase Security Advisors y probar con dos cuentas distintas.

El script es transaccional y no borra filas ni objetos. Aun así, los cambios de permisos pueden afectar a integraciones externas que no estén presentes en este repositorio; por eso no se aplica automáticamente a producción.

## Riesgos que requieren cambios de producto adicionales

Estos problemas no se pueden resolver de forma completa con una política SQL aislada sin cambiar el comportamiento actual:

- **Logros falsificables:** `desbloquear_logro(apk, clave)` confía en una clave enviada por el cliente. Los juegos HTML ejecutan código controlado por quien publica el juego, así que el servidor no puede asumir que el evento es verdadero. Hace falta diseñar un protocolo de retos/verificación del lado del servidor; desactivar la RPC ahora impediría desbloquear logros.
- **Estadísticas de visitas y tiempo:** `contar_descarga` y `sumar_tiempo` reciben eventos desde el cliente. Un usuario puede llamar a las RPC directamente. Una protección real requiere límites de frecuencia y una fuente de eventos de servidor; los valores actuales no deben tratarse como métricas antifraude.
- **Contraseñas comprometidas:** activar la protección contra contraseñas filtradas en Authentication > Settings del panel de Supabase (según el plan disponible). No se cambia desde este script.
- **Android:** revisar si el backup debe excluir datos de sesión y reducir las rutas de `FileProvider` a los directorios estrictamente necesarios.
- **GitHub:** `main` no tenía protección de rama ni rulesets detectables. Configurar protección, revisión de PR y comprobaciones de CI desde Settings > Branches.

## Validación

Este cambio aún no se ha ejecutado en una base de datos de pruebas. No se debe marcar como corregido hasta aplicar el script en staging, comprobar que todas las operaciones normales siguen funcionando y repetir las consultas de seguridad.
