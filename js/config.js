/**
 * CONFIGURACIÓN DEL PORTAL
 * ------------------------
 * OPCIÓN A (recomendada): Firebase (gratis)
 * 1. Crea un proyecto en https://console.firebase.google.com
 * 2. Activa Authentication (Email/Password), Firestore Database y Storage
 * 3. Crea una app Web y pega aquí firebaseConfig
 * 4. Aplica las reglas de seguridad (ver README / instrucciones)
 *
 * OPCIÓN B: Supabase (gratis)
 * 1. Crea proyecto en https://supabase.com
 * 2. Ejecuta sql/schema.sql
 * 3. Crea bucket "product-images" (public)
 * 4. Pega URL y anon key
 *
 * Si no configuras Firebase ni Supabase, funciona en MODO DEMO local.
 */
window.APP_CONFIG = {
  // --- GitHub (Opción recomendada para este proyecto) ---
  // El admin edita desde la web y los cambios se guardan en data/db.json del repo vía GitHub API.
  // Requiere un token de GitHub (PAT) con permiso de contenido (Contents: Read/Write) al iniciar sesión en admin.
  GITHUB_OWNER: 'dany90miguelcampos-commits',
  GITHUB_REPO: 'pc-piezas-tienda',
  GITHUB_BRANCH: 'main',
  GITHUB_DATA_PATH: 'data/db.json',

  // --- Firebase (alternativa) ---
  FIREBASE_CONFIG: {
    apiKey: "",
    authDomain: "",
    projectId: "",
    storageBucket: "",
    messagingSenderId: "",
    appId: ""
  },

  // --- Supabase (alternativa) ---
  SUPABASE_URL: '', // ej: 'https://xxxx.supabase.co'
  SUPABASE_ANON_KEY: '', // ej: 'eyJhbGciOi...'

  // Datos de la tienda (se usan como fallback / demo)
  STORE_NAME: 'PC Parts Store',
  STORE_TAGLINE: 'Partes y piezas para tu PC, al mejor precio',
  CURRENCY: 'USD',
  CURRENCY_SYMBOL: '$',
  DELIVERY_FEE: 5.00, // costo por defecto de entrega a domicilio
  WHATSAPP_NUMBER: '', // (compatibilidad) número WhatsApp de la tienda
  ADMIN_PHONE: '', // número móvil del administrador para recibir notificaciones de pedidos (ej: 593999999999)
  NOTIFY_METHOD: 'whatsapp', // 'whatsapp' o 'sms'

  // Admin demo (solo modo local/demo, SIN backend)
  DEMO_ADMIN_USER: 'admin',
  DEMO_ADMIN_PASS: 'admin123',
};
