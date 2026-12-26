# IceGloo

IceGloo es un espacio adaptable para iniciar sesión, organizar proyectos y crear sitios con Ice Code. Incluye acceso con correo y contraseña o Google OAuth, registro, verificación por correo, recuperación de contraseña y cierre de sesión.

El botón **Continuar con Google** inicia OAuth con Supabase Auth. Para habilitarlo, configura Google en **Authentication → Sign In / Providers** de Supabase y permite la URL de IceGloo en **Authentication → URL Configuration → Redirect URLs**.

Ice Code permite editar HTML, CSS y JavaScript, buscar texto dentro de los proyectos, copiar código, ver una vista previa aislada, crear proyectos y archivos, y guardar los cambios automáticamente en IceGloo Cloud. Cada proyecto queda protegido por políticas RLS para que la cuenta solo pueda leer y modificar sus propios archivos. La compilación Android y la publicación web se añadirán en una fase posterior.

El repositorio principal es [`misterborder56-oss/IceGloo`](https://github.com/misterborder56-oss/IceGloo) y la web se publica desde `main` en GitHub Pages.

## Configuración de Supabase

La app utiliza la URL del proyecto y su clave **publishable** desde `config.js`. La clave publishable está hecha para aplicaciones de navegador. No añadas una clave `service_role` ni una clave secreta a archivos cliente.

En Supabase Dashboard, agrega la URL publicada de IceGloo a **Authentication → URL Configuration → Redirect URLs**. Mantén activada la confirmación de correo para las altas. Los enlaces de verificación y recuperación regresan a la página actual de IceGloo. Supabase Auth gestiona el hash de contraseñas, los correos, la renovación de tokens y los límites de solicitudes del servidor; IceGloo no crea una tabla de contraseñas.

## Vista local

Sirve esta carpeta por HTTP, por ejemplo con `python -m http.server 4173`, y abre `http://localhost:4173`. Para usar autenticación local, añade esa URL a las URLs permitidas de redirección en Supabase.

## Sesiones

Las sesiones usan el cliente de Supabase Auth para navegador. Por defecto, la sesión dura en la pestaña actual; al marcar **Mantener sesión en este dispositivo**, se conserva entre reinicios del navegador. La app nunca guarda la contraseña. Para proteger rutas del lado servidor con cookies HttpOnly, añade un runtime de servidor y usa `@supabase/ssr` antes de exponer datos protegidos.

## Archivos principales

- `index.html`, `styles.css` y `app.js`: interfaz IceGloo y flujos de autenticación.
- `config.js`: URL del proyecto Supabase y clave publishable.
- `assets/icegloo-icon-192.png` y `assets/icegloo-icon-512.png`: iconos recortados desde la imagen que enviaste.
- `assets/icon.png`: icono fuente para Capacitor.
- `sw.js`: caché solo para los archivos estáticos; las solicitudes a Supabase usan la red.
- `scripts/copy-www.mjs`: sincroniza los archivos de la web con `www/` para Capacitor.

