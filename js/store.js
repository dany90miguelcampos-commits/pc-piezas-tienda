/**
 * Capa de datos.
 * - Si Supabase está configurado: usa Supabase (DB + Auth + Storage).
 * - Si no: modo DEMO con localStorage (para pruebas locales).
 */
(function () {
  const CFG = window.APP_CONFIG;
  const HAS_SUPABASE = !!(CFG.SUPABASE_URL && CFG.SUPABASE_ANON_KEY);
  let sb = null; // cliente supabase

  const LS_KEY = 'pcparts_demo_db_v1';
  const LS_SESSION = 'pcparts_demo_session';

  // ---------- Utilidades ----------
  const uid = () => 'p_' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
  const nowIso = () => new Date().toISOString();
  const clone = (x) => JSON.parse(JSON.stringify(x));

  function money(n) {
    const sym = CFG.CURRENCY_SYMBOL || '$';
    return sym + Number(n || 0).toFixed(2);
  }

  // ---------- Datos demo ----------
  function seedDemo() {
    const categories = [
      { id: 'motherboard', name: 'Motherboards', icon: '🧩', sort_order: 1 },
      { id: 'cpu', name: 'Microprocesadores', icon: '🧠', sort_order: 2 },
      { id: 'ram', name: 'Memorias RAM', icon: '💾', sort_order: 3 },
      { id: 'cooler', name: 'Disipadores / Coolers', icon: '❄️', sort_order: 4 },
      { id: 'storage', name: 'Almacenamiento', icon: '💿', sort_order: 5 },
      { id: 'gpu', name: 'Tarjetas de Video', icon: '🎮', sort_order: 6 },
      { id: 'psu', name: 'Fuentes de Poder', icon: '⚡', sort_order: 7 },
      { id: 'case', name: 'Chasis / Gabinetes', icon: '🖥️', sort_order: 8 },
      { id: 'other', name: 'Otros', icon: '🔧', sort_order: 99 },
    ];

    const products = [
      {
        id: uid(), category_id: 'motherboard', name: 'Motherboard H310M', brand: 'ASUS',
        price: 75, stock: 5, image_url: 'https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=800&q=60',
        description: 'Placa base para Intel 8va/9na generación, socket LGA1151, 2 slots DDR4.',
        generation: 'Intel 8va/9na', socket: 'LGA1151', ram_type: '', supported_ram_types: ['DDR4'], supported_sockets: [],
        specs: { formato: 'Micro-ATX', slots_ram: 2 }, active: true, created_at: nowIso(), updated_at: nowIso()
      },
      {
        id: uid(), category_id: 'motherboard', name: 'Motherboard B660M', brand: 'MSI',
        price: 130, stock: 3, image_url: 'https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=800&q=60',
        description: 'Placa base para Intel 12va/13va generación, socket LGA1700, DDR4.',
        generation: 'Intel 12va/13va', socket: 'LGA1700', ram_type: '', supported_ram_types: ['DDR4'], supported_sockets: [],
        specs: { formato: 'Micro-ATX', slots_ram: 4 }, active: true, created_at: nowIso(), updated_at: nowIso()
      },
      {
        id: uid(), category_id: 'cpu', name: 'Intel Core i5-8400', brand: 'Intel',
        price: 95, stock: 4, image_url: 'https://images.unsplash.com/photo-1591799264318-7e6ef8ddb7ea?auto=format&fit=crop&w=800&q=60',
        description: '6 núcleos, 6 hilos, hasta 4.0GHz. 8va generación.',
        generation: 'Intel 8va', socket: 'LGA1151', ram_type: '', supported_ram_types: [], supported_sockets: [],
        specs: { nucleos: 6, hilos: 6 }, active: true, created_at: nowIso(), updated_at: nowIso()
      },
      {
        id: uid(), category_id: 'cpu', name: 'Intel Core i3-10100F', brand: 'Intel',
        price: 70, stock: 6, image_url: 'https://images.unsplash.com/photo-1591799264318-7e6ef8ddb7ea?auto=format&fit=crop&w=800&q=60',
        description: '4 núcleos, 8 hilos, hasta 4.3GHz. 10ma generación.',
        generation: 'Intel 10ma', socket: 'LGA1200', ram_type: '', supported_ram_types: [], supported_sockets: [],
        specs: { nucleos: 4, hilos: 8 }, active: true, created_at: nowIso(), updated_at: nowIso()
      },
      {
        id: uid(), category_id: 'ram', name: 'Memoria RAM 8GB DDR4 2666MHz', brand: 'Kingston',
        price: 25, stock: 10, image_url: 'https://images.unsplash.com/photo-1562976540-1502c2145186?auto=format&fit=crop&w=800&q=60',
        description: 'Módulo DDR4 de 8GB, 2666MHz, ideal para placas 8va/9na gen.',
        generation: '', socket: '', ram_type: 'DDR4', supported_ram_types: [], supported_sockets: [],
        specs: { capacidad: '8GB', velocidad: '2666MHz' }, active: true, created_at: nowIso(), updated_at: nowIso()
      },
      {
        id: uid(), category_id: 'ram', name: 'Memoria RAM 16GB DDR4 3200MHz', brand: 'Corsair',
        price: 45, stock: 8, image_url: 'https://images.unsplash.com/photo-1562976540-1502c2145186?auto=format&fit=crop&w=800&q=60',
        description: 'Módulo DDR4 de 16GB, 3200MHz.',
        generation: '', socket: '', ram_type: 'DDR4', supported_ram_types: [], supported_sockets: [],
        specs: { capacidad: '16GB', velocidad: '3200MHz' }, active: true, created_at: nowIso(), updated_at: nowIso()
      },
      {
        id: uid(), category_id: 'ram', name: 'Memoria RAM 8GB DDR3 1600MHz', brand: 'Kingston',
        price: 18, stock: 7, image_url: 'https://images.unsplash.com/photo-1562976540-1502c2145186?auto=format&fit=crop&w=800&q=60',
        description: 'Módulo DDR3 de 8GB, 1600MHz, para equipos de generaciones anteriores.',
        generation: '', socket: '', ram_type: 'DDR3', supported_ram_types: [], supported_sockets: [],
        specs: { capacidad: '8GB', velocidad: '1600MHz' }, active: true, created_at: nowIso(), updated_at: nowIso()
      },
      {
        id: uid(), category_id: 'cooler', name: 'Disipador Stock Intel LGA1151', brand: 'Intel',
        price: 10, stock: 12, image_url: 'https://images.unsplash.com/photo-1587202372775-e229f172b9d7?auto=format&fit=crop&w=800&q=60',
        description: 'Disipador básico compatible con socket LGA1151/1155/1150.',
        generation: '', socket: '', ram_type: '', supported_ram_types: [], supported_sockets: ['LGA1151', 'LGA1150', 'LGA1155'],
        specs: { tipo: 'Aire' }, active: true, created_at: nowIso(), updated_at: nowIso()
      },
      {
        id: uid(), category_id: 'cooler', name: 'Cooler Master Hyper 212', brand: 'Cooler Master',
        price: 35, stock: 5, image_url: 'https://images.unsplash.com/photo-1587202372775-e229f172b9d7?auto=format&fit=crop&w=800&q=60',
        description: 'Disipador por aire compatible con múltiples sockets Intel y AMD.',
        generation: '', socket: '', ram_type: '', supported_ram_types: [], supported_sockets: ['LGA1151', 'LGA1200', 'LGA1700', 'AM4', 'AM5'],
        specs: { tipo: 'Aire torre' }, active: true, created_at: nowIso(), updated_at: nowIso()
      },
      {
        id: uid(), category_id: 'storage', name: 'SSD 480GB SATA', brand: 'Kingston',
        price: 35, stock: 9, image_url: 'https://images.unsplash.com/photo-1597852074816-d933c7d2b988?auto=format&fit=crop&w=800&q=60',
        description: 'Unidad sólida SATA de 480GB, mejora notable de velocidad.',
        generation: '', socket: '', ram_type: '', supported_ram_types: [], supported_sockets: [],
        specs: { capacidad: '480GB', interfaz: 'SATA' }, active: true, created_at: nowIso(), updated_at: nowIso()
      },
      {
        id: uid(), category_id: 'case', name: 'Chasis ATX con vidrio templado', brand: 'Generic',
        price: 55, stock: 4, image_url: 'https://images.unsplash.com/photo-1587202372583-49330a15584d?auto=format&fit=crop&w=800&q=60',
        description: 'Gabinete ATX con panel lateral de vidrio templado y buen flujo de aire.',
        generation: '', socket: '', ram_type: '', supported_ram_types: [], supported_sockets: [],
        specs: { formato: 'ATX' }, active: true, created_at: nowIso(), updated_at: nowIso()
      },
    ];

    const settings = {
      delivery_fee: CFG.DELIVERY_FEE || 5,
      store_name: CFG.STORE_NAME,
      whatsapp: CFG.WHATSAPP_NUMBER || '',
      currency: CFG.CURRENCY || 'USD'
    };

    return { categories, products, settings, orders: [] };
  }

  function loadDemo() {
    try {
      const raw = localStorage.getItem(LS_KEY);
      if (!raw) {
        const db = seedDemo();
        localStorage.setItem(LS_KEY, JSON.stringify(db));
        return db;
      }
      return JSON.parse(raw);
    } catch (e) {
      const db = seedDemo();
      localStorage.setItem(LS_KEY, JSON.stringify(db));
      return db;
    }
  }

  function saveDemo(db) {
    localStorage.setItem(LS_KEY, JSON.stringify(db));
  }

  // ---------- Inicialización ----------
  async function init() {
    if (HAS_SUPABASE) {
      // supabase-js v2 desde CDN expone window.supabase
      sb = window.supabase.createClient(CFG.SUPABASE_URL, CFG.SUPABASE_ANON_KEY);
    } else {
      loadDemo(); // asegura semilla
    }
    return { mode: HAS_SUPABASE ? 'supabase' : 'demo' };
  }

  // ---------- Categorías ----------
  async function getCategories() {
    if (HAS_SUPABASE) {
      const { data, error } = await sb.from('categories').select('*').order('sort_order');
      if (error) throw error;
      return data;
    }
    const db = loadDemo();
    return clone(db.categories).sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0));
  }

  // ---------- Productos ----------
  async function getProducts(filters = {}) {
    if (HAS_SUPABASE) {
      let q = sb.from('products').select('*').order('created_at', { ascending: false });
      if (filters.category_id) q = q.eq('category_id', filters.category_id);
      if (filters.activeOnly) q = q.eq('active', true);
      if (filters.inStockOnly) q = q.gt('stock', 0);
      const { data, error } = await q;
      if (error) throw error;
      let items = data || [];
      // filtros en cliente para compatibilidad flexible
      items = applyClientFilters(items, filters);
      return items;
    }
    const db = loadDemo();
    let items = clone(db.products);
    if (filters.category_id) items = items.filter(p => p.category_id === filters.category_id);
    if (filters.activeOnly) items = items.filter(p => p.active);
    if (filters.inStockOnly) items = items.filter(p => Number(p.stock) > 0);
    items = applyClientFilters(items, filters);
    items.sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''));
    return items;
  }

  function applyClientFilters(items, filters) {
    if (filters.search) {
      const s = filters.search.toLowerCase();
      items = items.filter(p =>
        (p.name || '').toLowerCase().includes(s) ||
        (p.brand || '').toLowerCase().includes(s) ||
        (p.description || '').toLowerCase().includes(s) ||
        (p.generation || '').toLowerCase().includes(s) ||
        (p.ram_type || '').toLowerCase().includes(s)
      );
    }
    if (filters.generation) {
      const g = filters.generation.toLowerCase();
      items = items.filter(p => (p.generation || '').toLowerCase().includes(g));
    }
    if (filters.ram_type) {
      const r = filters.ram_type.toLowerCase();
      items = items.filter(p => (p.ram_type || '').toLowerCase() === r);
    }
    if (filters.socket) {
      const sk = filters.socket.toLowerCase();
      items = items.filter(p => (p.socket || '').toLowerCase() === sk);
    }
    // Compatibilidad: filtrar RAM por tipo soportado por motherboard
    if (filters.supported_ram_type) {
      const r = filters.supported_ram_type.toLowerCase();
      items = items.filter(p => (p.ram_type || '').toLowerCase() === r);
    }
    // Compatibilidad: filtrar CPU por socket de motherboard
    if (filters.cpu_socket) {
      const sk = filters.cpu_socket.toLowerCase();
      items = items.filter(p => (p.socket || '').toLowerCase() === sk);
    }
    // Compatibilidad: filtrar cooler por socket
    if (filters.cooler_socket) {
      const sk = filters.cooler_socket.toLowerCase();
      items = items.filter(p => {
        const list = p.supported_sockets || [];
        return list.map(x => String(x).toLowerCase()).includes(sk);
      });
    }
    return items;
  }

  async function getProduct(id) {
    if (HAS_SUPABASE) {
      const { data, error } = await sb.from('products').select('*').eq('id', id).single();
      if (error) throw error;
      return data;
    }
    const db = loadDemo();
    return clone(db.products.find(p => p.id === id) || null);
  }

  async function saveProduct(product) {
    const payload = normalizeProduct(product);
    if (HAS_SUPABASE) {
      if (payload.id) {
        const { data, error } = await sb.from('products').update(payload).eq('id', payload.id).select().single();
        if (error) throw error;
        return data;
      } else {
        delete payload.id;
        const { data, error } = await sb.from('products').insert(payload).select().single();
        if (error) throw error;
        return data;
      }
    }
    const db = loadDemo();
    if (payload.id) {
      const idx = db.products.findIndex(p => p.id === payload.id);
      if (idx >= 0) {
        db.products[idx] = { ...db.products[idx], ...payload, updated_at: nowIso() };
      } else {
        db.products.unshift({ ...payload, created_at: nowIso(), updated_at: nowIso() });
      }
      saveDemo(db);
      return clone(db.products.find(p => p.id === payload.id));
    } else {
      const item = { ...payload, id: uid(), created_at: nowIso(), updated_at: nowIso() };
      db.products.unshift(item);
      saveDemo(db);
      return clone(item);
    }
  }

  async function deleteProduct(id) {
    if (HAS_SUPABASE) {
      const { error } = await sb.from('products').delete().eq('id', id);
      if (error) throw error;
      return true;
    }
    const db = loadDemo();
    db.products = db.products.filter(p => p.id !== id);
    saveDemo(db);
    return true;
  }

  function normalizeProduct(p) {
    const out = { ...p };
    out.price = Number(out.price || 0);
    out.stock = parseInt(out.stock || 0, 10);
    out.active = !!out.active;
    // normalizar arrays (pueden venir como string separado por comas)
    if (typeof out.supported_ram_types === 'string') {
      out.supported_ram_types = out.supported_ram_types.split(',').map(s => s.trim()).filter(Boolean);
    }
    if (typeof out.supported_sockets === 'string') {
      out.supported_sockets = out.supported_sockets.split(',').map(s => s.trim()).filter(Boolean);
    }
    if (!Array.isArray(out.supported_ram_types)) out.supported_ram_types = [];
    if (!Array.isArray(out.supported_sockets)) out.supported_sockets = [];
    return out;
  }

  // ---------- Imágenes ----------
  async function uploadImage(file) {
    if (!file) return '';
    if (HAS_SUPABASE) {
      const ext = (file.name.split('.').pop() || 'jpg').toLowerCase();
      const path = `products/${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${ext}`;
      const { error } = await sb.storage.from('product-images').upload(path, file, { upsert: false });
      if (error) throw error;
      const { data } = sb.storage.from('product-images').getPublicUrl(path);
      return data.publicUrl;
    }
    // Demo: convertir a dataURL (queda en localStorage; ok para pruebas)
    return await fileToDataUrl(file);
  }

  function fileToDataUrl(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  }

  // ---------- Settings ----------
  async function getSettings() {
    if (HAS_SUPABASE) {
      const { data, error } = await sb.from('settings').select('*');
      if (error) throw error;
      const obj = {};
      (data || []).forEach(row => { obj[row.key] = row.value; });
      return obj;
    }
    const db = loadDemo();
    return clone(db.settings || {});
  }

  async function saveSetting(key, value) {
    if (HAS_SUPABASE) {
      const { error } = await sb.from('settings').upsert({ key, value });
      if (error) throw error;
      return true;
    }
    const db = loadDemo();
    db.settings = db.settings || {};
    db.settings[key] = value;
    saveDemo(db);
    return true;
  }

  // ---------- Pedidos ----------
  async function createOrder(order) {
    const payload = {
      customer_name: order.customer_name,
      customer_phone: order.customer_phone || '',
      customer_address: order.customer_address || '',
      delivery_method: order.delivery_method,
      delivery_fee: Number(order.delivery_fee || 0),
      subtotal: Number(order.subtotal || 0),
      total: Number(order.total || 0),
      items: order.items || [],
      status: order.status || 'pendiente',
      notes: order.notes || '',
    };
    if (HAS_SUPABASE) {
      const { data, error } = await sb.from('orders').insert(payload).select().single();
      if (error) throw error;
      return data;
    }
    const db = loadDemo();
    const row = { ...payload, id: uid(), created_at: nowIso() };
    db.orders.unshift(row);
    saveDemo(db);
    return clone(row);
  }

  async function getOrders() {
    if (HAS_SUPABASE) {
      const { data, error } = await sb.from('orders').select('*').order('created_at', { ascending: false }).limit(100);
      if (error) throw error;
      return data;
    }
    const db = loadDemo();
    return clone(db.orders || []);
  }

  async function updateOrder(id, patch) {
    if (HAS_SUPABASE) {
      const { data, error } = await sb.from('orders').update(patch).eq('id', id).select().single();
      if (error) throw error;
      return data;
    }
    const db = loadDemo();
    const idx = (db.orders || []).findIndex(o => o.id === id);
    if (idx < 0) throw new Error('Pedido no encontrado');
    db.orders[idx] = { ...db.orders[idx], ...patch };
    saveDemo(db);
    return clone(db.orders[idx]);
  }

  /**
   * Descuenta stock de los productos de un pedido.
   * Lanza error si no hay stock suficiente (para evitar aceptar dos veces sin stock).
   */
  async function decrementStockForOrder(items) {
    const list = Array.isArray(items) ? items : [];
    if (HAS_SUPABASE) {
      // Verificar y descontar uno por uno (suficiente para tienda pequeña)
      for (const item of list) {
        const qty = Number(item.qty || 0);
        if (!item.id || qty <= 0) continue;
        const { data: prod, error: readErr } = await sb.from('products').select('id,stock,name').eq('id', item.id).single();
        if (readErr) throw readErr;
        const current = Number(prod.stock || 0);
        if (current < qty) throw new Error(`Stock insuficiente para "${prod.name}". Disponible: ${current}, requerido: ${qty}.`);
        const { error: updErr } = await sb.from('products').update({ stock: current - qty }).eq('id', item.id);
        if (updErr) throw updErr;
      }
      return true;
    }
    const db = loadDemo();
    // Verificar primero
    for (const item of list) {
      const qty = Number(item.qty || 0);
      if (!item.id || qty <= 0) continue;
      const p = (db.products || []).find(x => x.id === item.id);
      if (!p) throw new Error(`Producto no encontrado: ${item.name || item.id}`);
      if (Number(p.stock || 0) < qty) throw new Error(`Stock insuficiente para "${p.name}". Disponible: ${p.stock}, requerido: ${qty}.`);
    }
    // Descontar
    for (const item of list) {
      const qty = Number(item.qty || 0);
      if (!item.id || qty <= 0) continue;
      const p = (db.products || []).find(x => x.id === item.id);
      if (p) p.stock = Number(p.stock || 0) - qty;
    }
    saveDemo(db);
    return true;
  }

  // ---------- Auth ----------
  async function getSession() {
    if (HAS_SUPABASE) {
      const { data } = await sb.auth.getSession();
      return data.session;
    }
    return localStorage.getItem(LS_SESSION) === '1' ? { demo: true } : null;
  }

  async function signIn(email, password) {
    if (HAS_SUPABASE) {
      const { data, error } = await sb.auth.signInWithPassword({ email, password });
      if (error) throw error;
      return data.session;
    }
    // demo
    if (email === CFG.DEMO_ADMIN_USER && password === CFG.DEMO_ADMIN_PASS) {
      localStorage.setItem(LS_SESSION, '1');
      return { demo: true };
    }
    throw new Error('Credenciales incorrectas. (Demo: admin / admin123)');
  }

  async function signOut() {
    if (HAS_SUPABASE) {
      await sb.auth.signOut();
    } else {
      localStorage.removeItem(LS_SESSION);
    }
  }

  function isSupabase() { return HAS_SUPABASE; }

  window.Store = {
    init, isSupabase, money,
    getCategories, getProducts, getProduct, saveProduct, deleteProduct, uploadImage,
    getSettings, saveSetting,
    createOrder, getOrders, updateOrder, decrementStockForOrder,
    getSession, signIn, signOut,
  };
})();
