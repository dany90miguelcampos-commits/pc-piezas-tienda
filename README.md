# PC Parts Store (Portal de Partes y Piezas)

Portal web intuitivo para vender partes y piezas de computadoras (motherboards, CPUs, RAM, discos, chasis, disipadores, etc.) con:

- Catálogo por categorías y búsqueda.
- Filtro por generación/plataforma y tipo de RAM.
- Compatibilidad inteligente (ej.: si eliges una motherboard Intel 8va, muestra RAM DDR4 compatible).
- Constructor de kit (Motherboard + CPU + RAM + Disipador).
- Carrito con opción de **retiro** o **entrega a domicilio** (costo adicional).
- Panel de administración para agregar/editar productos, precios, stock e imágenes **sin redeploy**.

## Estructura

```text
/
├─ index.html          # Tienda (cliente)
├─ admin.html          # Panel de administración
├─ css/styles.css      # Estilos
├─ js/config.js        # Configuración (Supabase / tienda)
├─ js/store.js         # Capa de datos (Supabase o modo demo local)
├─ js/app.js           # Lógica de la tienda
├─ js/admin.js         # Lógica del panel admin
└─ sql/schema.sql      # Esquema de base de datos para Supabase
```

## Cómo funciona la administración "sin subir actualizaciones"

Para que el admin pueda cambiar productos/imágenes/precios desde el hosting y que los clientes lo vean al instante, el portal usa **Supabase** (gratis) como backend:

- **Base de datos (Postgres):** productos, categorías, configuración, pedidos.
- **Auth:** login de administrador.
- **Storage:** subida de imágenes de productos.

El frontend es estático (HTML/CSS/JS) y se puede hostear gratis en Netlify / Vercel / GitHub Pages.

> **Modo demo local:** si no configuras Supabase, el portal guarda datos en `localStorage` del navegador. Sirve para probar la interfaz, pero **no** es compartido entre usuarios.

## Despliegue gratis (recomendado)

### 1) Crear backend en Supabase (gratis)

1. Crea una cuenta y un proyecto en https://supabase.com.
2. En **SQL Editor**, pega y ejecuta el contenido de `sql/schema.sql`.
3. En **Storage**, crea un bucket llamado `product-images` y márcalo como **Public**.
4. En **Authentication > Users**, crea un usuario administrador (email + password).
   - Este usuario será el que inicie sesión en `admin.html`.
5. En **Project Settings > API**, copia:
   - `Project URL`
   - `anon public key`

### 2) Configurar el portal

Edita `js/config.js`:

```js
window.APP_CONFIG = {
  SUPABASE_URL: 'https://TU-PROYECTO.supabase.co',
  SUPABASE_ANON_KEY: 'TU_ANON_PUBLIC_KEY',
  STORE_NAME: 'PC Parts Store',
  STORE_TAGLINE: 'Partes y piezas para tu PC, al mejor precio',
  CURRENCY: 'USD',
  CURRENCY_SYMBOL: '$',
  DELIVERY_FEE: 5.00,
  WHATSAPP_NUMBER: '593999999999', // opcional
  DEMO_ADMIN_USER: 'admin',
  DEMO_ADMIN_PASS: 'admin123',
};
```

### 3) Hostear el frontend gratis

#### Opción A: Netlify (muy fácil)
1. Entra a https://app.netlify.com/drop.
2. Arrastra la carpeta del proyecto.
3. Listo (te da una URL pública).

#### Opción B: Vercel
1. Sube el proyecto a GitHub.
2. Importa el repo en https://vercel.com.
3. Deploy (framework: "Other", sin build).

#### Opción C: GitHub Pages
1. Sube el proyecto a un repositorio GitHub.
2. Settings > Pages > Deploy from branch.
3. Selecciona la rama y carpeta raíz.

## Uso del panel de administración

1. Abre `https://tu-sitio/admin.html`.
2. Inicia sesión:
   - **Supabase:** email y contraseña del usuario creado en Supabase Auth.
   - **Demo local:** `admin` / `admin123`.
3. Desde el panel puedes:
   - Crear productos nuevos (nombre, precio, stock, descripción, imagen).
   - Subir imagen del producto (se guarda en Supabase Storage).
   - Editar precio/stock/compatibilidad.
   - Activar/ocultar productos.
   - Configurar costo de entrega a domicilio y número de WhatsApp.

## Modelo de compatibilidad (importante)

Para que el filtro "Intel 8va -> DDR4" funcione bien, carga los datos así:

- **Motherboard**
  - `Generación/Plataforma`: ej. `Intel 8va/9na`
  - `Socket`: ej. `LGA1151`
  - `Tipos de RAM soportados`: `DDR4`
- **RAM**
  - `Tipo de RAM (del producto)`: `DDR4`
- **CPU**
  - `Generación/Plataforma`: ej. `Intel 8va`
  - `Socket`: ej. `LGA1151`
- **Disipador/Cooler**
  - `Sockets compatibles`: `LGA1151,LGA1200,AM4` (separados por coma)

El "Arma tu kit" usa estos campos para mostrar solo opciones compatibles.

## Pedidos

Al confirmar un pedido:
- Se guarda en la tabla `orders` (Supabase) o en localStorage (demo).
- Si configuras `WHATSAPP_NUMBER`, se abre WhatsApp con el resumen del pedido.
- Si no, el portal muestra el resumen para copiarlo.

## Notas de seguridad

- La clave usada en frontend es la **anon/public key** de Supabase (correcto para frontend).
- La seguridad real la aplican las políticas RLS del `schema.sql`: lectura pública, escritura solo para usuarios autenticados.
- No uses la `service_role` key en el frontend.

## Personalización rápida

- Nombre/moneda/costo de envío por defecto: `js/config.js`.
- Categorías: tabla `categories` en Supabase (o seed en `js/store.js` para demo).
- Estilos: `css/styles.css`.
