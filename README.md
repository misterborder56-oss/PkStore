# IceGloo

IceGloo is a fresh, responsive sign-in experience for the existing Supabase project. It includes email/password sign-in, sign-up, email verification, password recovery, session-aware sign-out, and an authenticated welcome screen.

## Supabase setup

The app uses the project's public Supabase URL and **publishable** key from `config.js`. A publishable key is expected in a browser app. Never add a `service_role` key or a secret key to client files.

In Supabase Dashboard, add the deployed IceGloo URL to **Authentication → URL Configuration → Redirect URLs**. Email confirmation should stay enabled for sign-ups. The confirmation and recovery emails return to the current IceGloo page. Supabase Auth handles password hashing, email delivery, token refresh, and its server-side request limits; this app does not create a password table.

## Local preview

Serve this folder over HTTP, for example with `python -m http.server 4173`, then open `http://localhost:4173`. Browser authentication needs the Supabase project to allow that local URL as a redirect.

## Session behavior

Sessions use Supabase Auth's browser client. By default, the app keeps a session in the current browser tab; checking **Mantener sesión en este dispositivo** stores it across browser restarts. The app never stores the user's password. For a deployment that needs HttpOnly cookies and server-side route protection, add a server runtime and use `@supabase/ssr` before exposing protected data.

## Files

- `index.html`, `styles.css`, `app.js`: IceGloo experience and auth flows.
- `config.js`: Supabase project URL and publishable key.
- `assets/icegloo-icon-192.png` and `assets/icegloo-icon-512.png`: cropped app icons made from the image supplied for this redesign.
- `sw.js`: caches only the static app shell; Supabase requests are left to the network.

