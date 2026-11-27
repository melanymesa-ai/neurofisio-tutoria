// Datos de conexión con tu proyecto de Supabase (Project Settings › API Keys / Data API).
// Ambos valores son públicos por diseño: la seguridad la ponen las reglas de la base de datos.
// Mientras estén vacíos, la app funciona en MODO DEMO con datos inventados guardados solo en este navegador.
window.CONFIG = {
  SUPABASE_URL: '',   // ej.: 'https://abcdefghijkl.supabase.co'
  SUPABASE_KEY: ''    // clave «publishable» (empieza por sb_publishable_) o, en proyectos antiguos, la «anon»
};
