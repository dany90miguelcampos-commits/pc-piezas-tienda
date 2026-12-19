/**
 * CONFIGURACIÓN DEL PORTAL
 * ------------------------
 * Para producción (gratis) con Supabase:
 * 1. Crea un proyecto en https://supabase.com (plan gratuito)
 * 2. Ejecuta sql/schema.sql en el SQL Editor
 * 3. Crea el bucket de Storage "product-images" (público)
 * 4. Crea un usuario admin en Authentication > Users (email/password)
 * 5. Pega aquí tu Project URL y anon/public key (Settings > API)
 *
 * Si dejas SUPABASE_URL vacío, el portal funciona en MODO DEMO local
 * (los datos se guardan en el navegador, útil para pruebas).
 */
window.APP_CONFIG = {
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

  // Admin demo (solo modo local/demo, SIN Supabase)
  DEMO_ADMIN_USER: 'admin',
  DEMO_ADMIN_PASS: 'admin123',
};
