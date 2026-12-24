# GitHub y sincronización entre dispositivos

El proyecto ya se inicializa en la rama local `main`, pero no se ha creado un repositorio remoto.
Para conectarlo, primero crea en GitHub un repositorio vacío llamado `PK-Physics` y copia su URL.

## Primera conexión desde Windows

Configura la identidad de Git en este repositorio con tu nombre y correo, y luego crea el primer
commit:

```powershell
git config user.name "Tu nombre"
git config user.email "tu-correo"
git add .
git commit -m "chore: scaffold monorepo"
$remoteUrl = "https://github.com/TU-USUARIO/PK-Physics.git"
git remote add origin $remoteUrl
git push -u origin main
```

La configuración queda limitada a este repositorio. No se inventa una identidad ni se publica nada
sin la URL del remoto.

## Sincronización diaria

Antes de trabajar en el otro dispositivo, descarga los cambios; después de comprobarlos, súbelos:

```powershell
git pull --rebase origin main
npm ci
npm run check
git add .
git commit -m "describe el cambio"
git push
```

En Android/Termux se usa el mismo flujo desde la carpeta clonada. No conviene editar el mismo cambio
en ambos dispositivos a la vez; primero sincroniza uno y luego el otro para reducir conflictos.
