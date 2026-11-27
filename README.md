# Registro de actividad de residentes · Neurofisiología Clínica

Herramienta web para que los residentes (R1–R4) registren las pruebas que realizan e informan, y para que la tutora obtenga estadísticas semanales, mensuales y por curso.

- **Interfaz:** HTML, CSS y JavaScript sin compilación, publicada con GitHub Pages.
- **Datos y cuentas:** Supabase (PostgreSQL + Auth) con Row Level Security. Instalación en `supabase/instalar.sql`.
- **Modo demo:** si `config.js` está vacío, la app funciona con datos inventados guardados en el navegador.

Instalación paso a paso: **[GUIA.md](GUIA.md)**.

El repositorio no contiene datos personales ni clínicos. La clave de `config.js` es la *publishable* de Supabase, pública por diseño.
