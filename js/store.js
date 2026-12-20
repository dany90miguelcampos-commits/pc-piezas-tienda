/**
 * Capa de datos.
 * Modos: Firebase (recomendado) > Supabase > Demo local (localStorage).
 */
(function () {
  const CFG = window.APP_CONFIG;
  const gh = {
    owner: CFG.GITHUB_OWNER || '',
    repo: CFG.GITHUB_REPO || '',
    branch: CFG.GITHUB_BRANCH || 'main',
    path: CFG.GITHUB_DATA_PATH || 'data/db.json',
  };
  const HAS_GITHUB = !!(gh.owner && gh.repo && gh.path);
  const fbCfg = CFG.FIREBASE_CONFIG || {};
  const HAS_FIREBASE = !!(!HAS_GITHUB && fbCfg.apiKey && fbCfg.projectId);
  const HAS_SUPABASE = !!(!HAS_GITHUB && !HAS_FIREBASE && CFG.SUPABASE_URL && CFG.SUPABASE_ANON_KEY);

  let sb = null;          // supabase client
  let db = null;          // firestore
  let auth = null;        // firebase auth
  let storage = null;     // firebase storage

  // GitHub mode state
  let ghDb = null;        // cached db json
  let ghSha = null;       // current file sha

  const LS_KEY = 'pcparts_demo_db_v1';
  const LS_SESSION = 'pcparts_demo_session';
  const GH_TOKEN_KEY = 'pcparts_gh_token';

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
      { id: uid(), category_id: 'motherboard', name: 'Motherboard H310M', brand: 'ASUS', price: 75, stock: 5, image_url: 'https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=800&q=60', description: 'Placa base para Intel 8va/9na generación, socket LGA1151, 2 slots DDR4.', generation: 'Intel 8va/9na', socket: 'LGA1151', ram_type: '', supported_ram_types: ['DDR4'], supported_sockets: [], specs: { formato: 'Micro-ATX', slots_ram: 2 }, active: true, created_at: nowIso(), updated_at: nowIso() },
      { id: uid(), category_id: 'motherboard', name: 'Motherboard B660M', brand: 'MSI', price: 130, stock: 3, image_url: 'https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=800&q=60', description: 'Placa base para Intel 12va/13va generación, socket LGA1700, DDR4.', generation: 'Intel 12va/13va', socket: 'LGA1700', ram_type: '', supported_ram_types: ['DDR4'], supported_sockets: [], specs: { formato: 'Micro-ATX', slots_ram: 4 }, active: true, created_at: nowIso(), updated_at: nowIso() },
      { id: uid(), category_id: 'cpu', name: 'Intel Core i5-8400', brand: 'Intel', price: 95, stock: 4, image_url: 'https://images.unsplash.com/photo-1591799264318-7e6ef8ddb7ea?auto=format&fit=crop&w=800&q=60', description: '6 núcleos, 6 hilos, hasta 4.0GHz. 8va generación.', generation: 'Intel 8va', socket: 'LGA1151', ram_type: '', supported_ram_types: [], supported_sockets: [], specs: { nucleos: 6, hilos: 6 }, active: true, created_at: nowIso(), updated_at: nowIso() },
      { id: uid(), category_id: 'cpu', name: 'Intel Core i3-10100F', brand: 'Intel', price: 70, stock: 6, image_url: 'https://images.unsplash.com/photo-1591799264318-7e6ef8ddb7ea?auto=format&fit=crop&w=800&q=60', description: '4 núcleos, 8 hilos, hasta 4.3GHz. 10ma generación.', generation: 'Intel 10ma', socket: 'LGA1200', ram_type: '', supported_ram_types: [], supported_sockets: [], specs: { nucleos: 4, hilos: 8 }, active: true, created_at: nowIso(), updated_at: nowIso() },
      { id: uid(), category_id: 'ram', name: 'Memoria RAM 8GB DDR4 2666MHz', brand: 'Kingston', price: 25, stock: 10, image_url: 'https://images.unsplash.com/photo-1562976540-1502c2145186?auto=format&fit=crop&w=800&q=60', description: 'Módulo DDR4 de 8GB, 2666MHz, ideal para placas 8va/9na gen.', generation: '', socket: '', ram_type: 'DDR4', supported_ram_types: [], supported_sockets: [], specs: { capacidad: '8GB', velocidad: '2666MHz' }, active: true, created_at: nowIso(), updated_at: nowIso() },
      { id: uid(), category_id: 'ram', name: 'Memoria RAM 16GB DDR4 3200MHz', brand: 'Corsair', price: 45, stock: 8, image_url: 'https://images.unsplash.com/photo-1562976540-1502c2145186?auto=format&fit=crop&w=800&q=60', description: 'Módulo DDR4 de 16GB, 3200MHz.', generation: '', socket: '', ram_type: 'DDR4', supported_ram_types: [], supported_sockets: [], specs: { capacidad: '16GB', velocidad: '3200MHz' }, active: true, created_at: nowIso(), updated_at: nowIso() },
      { id: uid(), category_id: 'ram', name: 'Memoria RAM 8GB DDR3 1600MHz', brand: 'Kingston', price: 18, stock: 7, image_url: 'https://images.unsplash.com/photo-1562976540-1502c2145186?auto=format&fit=crop&w=800&q=60', description: 'Módulo DDR3 de 8GB, 1600MHz, para equipos de generaciones anteriores.', generation: '', socket: '', ram_type: 'DDR3', supported_ram_types: [], supported_sockets: [], specs: { capacidad: '8GB', velocidad: '1600MHz' }, active: true, created_at: nowIso(), updated_at: nowIso() },
      { id: uid(), category_id: 'cooler', name: 'Disipador Stock Intel LGA1151', brand: 'Intel', price: 10, stock: 12, image_url: 'https://images.unsplash.com/photo-1587202372775-e229f172b9d7?auto=format&fit=crop&w=800&q=60', description: 'Disipador básico compatible con socket LGA1151/1155/1150.', generation: '', socket: '', ram_type: '', supported_ram_types: [], supported_sockets: ['LGA1151', 'LGA1150', 'LGA1155'], specs: { tipo: 'Aire' }, active: true, created_at: nowIso(), updated_at: nowIso() },
      { id: uid(), category_id: 'cooler', name: 'Cooler Master Hyper 212', brand: 'Cooler Master', price: 35, stock: 5, image_url: 'https://images.unsplash.com/photo-1587202372775-e229f172b9d7?auto=format&fit=crop&w=800&q=60', description: 'Disipador por aire compatible con múltiples sockets Intel y AMD.', generation: '', socket: '', ram_type: '', supported_ram_types: [], supported_sockets: ['LGA1151', 'LGA1200', 'LGA1700', 'AM4', 'AM5'], specs: { tipo: 'Aire torre' }, active: true, created_at: nowIso(), updated_at: nowIso() },
      { id: uid(), category_id: 'storage', name: 'SSD 480GB SATA', brand: 'Kingston', price: 35, stock: 9, image_url: 'https://images.unsplash.com/photo-1597852074816-d933c7d2b988?auto=format&fit=crop&w=800&q=60', description: 'Unidad sólida SATA de 480GB, mejora notable de velocidad.', generation: '', socket: '', ram_type: '', supported_ram_types: [], supported_sockets: [], specs: { capacidad: '480GB', interfaz: 'SATA' }, active: true, created_at: nowIso(), updated_at: nowIso() },
      { id: uid(), category_id: 'case', name: 'Chasis ATX con vidrio templado', brand: 'Generic', price: 55, stock: 4, image_url: 'https://images.unsplash.com/photo-1587202372583-49330a15584d?auto=format&fit=crop&w=800&q=60', description: 'Gabinete ATX con panel lateral de vidrio templado y buen flujo de aire.', generation: '', socket: '', ram_type: '', supported_ram_types: [], supported_sockets: [], specs: { formato: 'ATX' }, active: true, created_at: nowIso(), updated_at: nowIso() },
    ];
    const settings = { delivery_fee: CFG.DELIVERY_FEE || 5, store_name: CFG.STORE_NAME, whatsapp: CFG.WHATSAPP_NUMBER || '', admin_phone: CFG.ADMIN_PHONE || '', notification_method: CFG.NOTIFY_METHOD || 'whatsapp', currency: CFG.CURRENCY || 'USD' };
    return { categories, products, settings, orders: [] };
  }

  function loadDemo() {
    try {
      const raw = localStorage.getItem(LS_KEY);
      if (!raw) { const db = seedDemo(); localStorage.setItem(LS_KEY, JSON.stringify(db)); return db; }
      return JSON.parse(raw);
    } catch (e) { const db = seedDemo(); localStorage.setItem(LS_KEY, JSON.stringify(db)); return db; }
  }
  function saveDemo(db) { localStorage.setItem(LS_KEY, JSON.stringify(db)); }

  // ---------- GitHub helpers ----------
  function getGitHubToken() { return sessionStorage.getItem(GH_TOKEN_KEY) || localStorage.getItem(GH_TOKEN_KEY) || ''; }
  function setGitHubToken(token, remember) {
    sessionStorage.setItem(GH_TOKEN_KEY, token);
    if (remember) localStorage.setItem(GH_TOKEN_KEY, token);
    else localStorage.removeItem(GH_TOKEN_KEY);
  }
  function clearGitHubToken() { sessionStorage.removeItem(GH_TOKEN_KEY); localStorage.removeItem(GH_TOKEN_KEY); }

  function utf8ToBase64(str) {
    return btoa(unescape(encodeURIComponent(str)));
  }
  function base64ToUtf8(b64) {
    return decodeURIComponent(escape(atob(b64.replace(/\n/g, ''))));
  }

  async function githubReadDb(force) {
    if (ghDb && !force) return ghDb;
    // Leer desde raw.githubusercontent (público) o desde la misma web
    const url = `https://raw.githubusercontent.com/${gh.owner}/${gh.repo}/${gh.branch}/${gh.path}?ts=${Date.now()}`;
    const res = await fetch(url, { cache: 'no-store' });
    if (!res.ok) {
      // fallback: intentar leer local (útil en pruebas)
      const local = await fetch(gh.path + '?ts=' + Date.now(), { cache: 'no-store' }).catch(() => null);
      if (local && local.ok) { ghDb = await local.json(); return ghDb; }
      throw new Error('No se pudo leer la base de datos (data/db.json).');
    }
    ghDb = await res.json();
    // normalizar
    ghDb.categories = ghDb.categories || seedDemo().categories;
    ghDb.products = ghDb.products || [];
    ghDb.settings = ghDb.settings || {};
    ghDb.orders = ghDb.orders || [];
    return ghDb;
  }

  async function githubGetSha() {
    const token = getGitHubToken();
    const url = `https://api.github.com/repos/${gh.owner}/${gh.repo}/contents/${gh.path}?ref=${encodeURIComponent(gh.branch)}`;
    const res = await fetch(url, {
      headers: {
        'Accept': 'application/vnd.github+json',
        ...(token ? { 'Authorization': `Bearer ${token}` } : {}),
      }
    });
    if (!res.ok) {
      if (res.status === 404) return null;
      const t = await res.text().catch(()=>'');
      throw new Error('No se pudo obtener SHA del archivo. ' + t);
    }
    const data = await res.json();
    ghSha = data.sha || null;
    return ghSha;
  }

  async function githubWriteDb(message) {
    const token = getGitHubToken();
    if (!token) throw new Error('Falta el token de GitHub. Inicia sesión en el panel admin con tu token (PAT).');
    // obtener sha actualizado
    const sha = await githubGetSha();
    const content = utf8ToBase64(JSON.stringify(ghDb, null, 2));
    const url = `https://api.github.com/repos/${gh.owner}/${gh.repo}/contents/${gh.path}`;
    const body = {
      message: message || 'Actualizar datos de la tienda',
      content,
      branch: gh.branch,
      ...(sha ? { sha } : {})
    };
    const res = await fetch(url, {
      method: 'PUT',
      headers: {
        'Accept': 'application/vnd.github+json',
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`,
      },
      body: JSON.stringify(body)
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      const msg = err && err.message ? err.message : `HTTP ${res.status}`;
      throw new Error('No se pudo guardar en GitHub: ' + msg);
    }
    const data = await res.json();
    ghSha = data.content && data.content.sha ? data.content.sha : ghSha;
    return data;
  }

  // ---------- Init ----------
  async function init() {
    if (HAS_GITHUB) {
      await githubReadDb(true);
      return { mode: 'github' };
    }
    if (HAS_FIREBASE) {
      if (!window.firebase) throw new Error('Firebase SDK no cargó. Revisa tu conexión o los scripts en el HTML.');
      if (!firebase.apps.length) firebase.initializeApp(fbCfg);
      db = firebase.firestore();
      auth = firebase.auth();
      storage = firebase.storage();
      await ensureFirebaseSeed();
      return { mode: 'firebase' };
    }
    if (HAS_SUPABASE) {
      sb = window.supabase.createClient(CFG.SUPABASE_URL, CFG.SUPABASE_ANON_KEY);
      return { mode: 'supabase' };
    }
    loadDemo();
    return { mode: 'demo' };
  }

  async function ensureFirebaseSeed() {
    // Intenta sembrar datos iniciales si la BD está vacía.
    // Si las reglas no permiten escritura pública, fallará silenciosamente (el admin puede cargar datos desde el panel).
    try {
      const snap = await db.collection('categories').limit(1).get();
      if (!snap.empty) return;
      const batch = db.batch();
      const cats = seedDemo().categories;
      cats.forEach(c => { batch.set(db.collection('categories').doc(c.id), c); });
      const settings = seedDemo().settings;
      Object.keys(settings).forEach(k => { batch.set(db.collection('settings').doc(k), { value: settings[k] }); });
      // Productos demo iniciales
      seedDemo().products.forEach(p => { batch.set(db.collection('products').doc(p.id), p); });
      await batch.commit();
    } catch (e) {
      console.warn('No se pudo sembrar datos iniciales (normal si las reglas requieren auth):', e.message || e);
    }
  }

  // ---------- Categories ----------
  async function getCategories() {
    if (HAS_GITHUB) {
      const d = await githubReadDb();
      const items = clone(d.categories || []);
      return items.length ? items.sort((a,b)=>(a.sort_order||0)-(b.sort_order||0)) : seedDemo().categories;
    }
    if (HAS_FIREBASE) {
      const snap = await db.collection('categories').orderBy('sort_order').get();
      const items = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      if (items.length) return items;
      return seedDemo().categories;
    }
    if (HAS_SUPABASE) {
      const { data, error } = await sb.from('categories').select('*').order('sort_order');
      if (error) throw error;
      return (data && data.length) ? data : seedDemo().categories;
    }
    const d = loadDemo();
    return clone(d.categories).sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0));
  }

  // ---------- Products ----------
  async function getProducts(filters = {}) {
    let items = [];
    if (HAS_GITHUB) {
      const d = await githubReadDb();
      items = clone(d.products || []);
      if (filters.category_id) items = items.filter(p => p.category_id === filters.category_id);
      if (filters.activeOnly) items = items.filter(p => p.active);
    } else if (HAS_FIREBASE) {
      let q = db.collection('products');
      if (filters.category_id) q = q.where('category_id', '==', filters.category_id);
      if (filters.activeOnly) q = q.where('active', '==', true);
      const snap = await q.get();
      items = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    } else if (HAS_SUPABASE) {
      let q = sb.from('products').select('*').order('created_at', { ascending: false });
      if (filters.category_id) q = q.eq('category_id', filters.category_id);
      if (filters.activeOnly) q = q.eq('active', true);
      if (filters.inStockOnly) q = q.gt('stock', 0);
      const { data, error } = await q;
      if (error) throw error;
      items = data || [];
    } else {
      const d = loadDemo();
      items = clone(d.products);
      if (filters.category_id) items = items.filter(p => p.category_id === filters.category_id);
      if (filters.activeOnly) items = items.filter(p => p.active);
    }
    if (filters.inStockOnly) items = items.filter(p => Number(p.stock) > 0);
    items = applyClientFilters(items, filters);
    items.sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''));
    return items;
  }

  function applyClientFilters(items, filters) {
    if (filters.search) {
      const s = filters.search.toLowerCase();
      items = items.filter(p => [p.name, p.brand, p.description, p.generation, p.ram_type, p.socket].join(' ').toLowerCase().includes(s));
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
    if (filters.supported_ram_type) {
      const r = filters.supported_ram_type.toLowerCase();
      items = items.filter(p => (p.ram_type || '').toLowerCase() === r);
    }
    if (filters.cpu_socket) {
      const sk = filters.cpu_socket.toLowerCase();
      items = items.filter(p => (p.socket || '').toLowerCase() === sk);
    }
    if (filters.cooler_socket) {
      const sk = filters.cooler_socket.toLowerCase();
      items = items.filter(p => (p.supported_sockets || []).map(x => String(x).toLowerCase()).includes(sk));
    }
    return items;
  }

  async function getProduct(id) {
    if (HAS_GITHUB) {
      const d = await githubReadDb();
      return clone((d.products || []).find(p => p.id === id) || null);
    }
    if (HAS_FIREBASE) {
      const doc = await db.collection('products').doc(id).get();
      return doc.exists ? { id: doc.id, ...doc.data() } : null;
    }
    if (HAS_SUPABASE) {
      const { data, error } = await sb.from('products').select('*').eq('id', id).single();
      if (error) throw error;
      return data;
    }
    const d = loadDemo();
    return clone(d.products.find(p => p.id === id) || null);
  }

  function normalizeProduct(p) {
    const out = { ...p };
    out.price = Number(out.price || 0);
    out.stock = parseInt(out.stock || 0, 10);
    out.active = !!out.active;
    if (typeof out.supported_ram_types === 'string') out.supported_ram_types = out.supported_ram_types.split(',').map(s => s.trim()).filter(Boolean);
    if (typeof out.supported_sockets === 'string') out.supported_sockets = out.supported_sockets.split(',').map(s => s.trim()).filter(Boolean);
    if (!Array.isArray(out.supported_ram_types)) out.supported_ram_types = [];
    if (!Array.isArray(out.supported_sockets)) out.supported_sockets = [];
    delete out.undefined;
    return out;
  }

  async function saveProduct(product) {
    const payload = normalizeProduct(product);
    const id = payload.id || uid();
    payload.updated_at = nowIso();
    if (!payload.created_at) payload.created_at = nowIso();
    if (HAS_GITHUB) {
      const d = await githubReadDb(true);
      d.products = d.products || [];
      const idx = d.products.findIndex(p => p.id === id);
      const item = { ...payload, id };
      if (idx >= 0) d.products[idx] = { ...d.products[idx], ...item };
      else d.products.unshift(item);
      ghDb = d;
      await githubWriteDb(`Admin: guardar producto ${item.name || id}`);
      return clone(item);
    }
    if (HAS_FIREBASE) {
      await db.collection('products').doc(id).set(payload, { merge: true });
      const doc = await db.collection('products').doc(id).get();
      return { id: doc.id, ...doc.data() };
    }
    if (HAS_SUPABASE) {
      if (product.id) {
        const { data, error } = await sb.from('products').update(payload).eq('id', product.id).select().single();
        if (error) throw error; return data;
      } else {
        delete payload.id;
        const { data, error } = await sb.from('products').insert(payload).select().single();
        if (error) throw error; return data;
      }
    }
    const d = loadDemo();
    const idx = d.products.findIndex(p => p.id === id);
    const item = { ...payload, id };
    if (idx >= 0) d.products[idx] = { ...d.products[idx], ...item };
    else d.products.unshift(item);
    saveDemo(d);
    return clone(item);
  }

  async function deleteProduct(id) {
    if (HAS_GITHUB) {
      const d = await githubReadDb(true);
      d.products = (d.products || []).filter(p => p.id !== id);
      ghDb = d;
      await githubWriteDb(`Admin: eliminar producto ${id}`);
      return true;
    }
    if (HAS_FIREBASE) { await db.collection('products').doc(id).delete(); return true; }
    if (HAS_SUPABASE) { const { error } = await sb.from('products').delete().eq('id', id); if (error) throw error; return true; }
    const d = loadDemo(); d.products = d.products.filter(p => p.id !== id); saveDemo(d); return true;
  }

  // ---------- Imágenes ----------
  async function uploadImage(file) {
    if (!file) return '';
    if (HAS_GITHUB) {
      // Sube la imagen al repo (carpeta assets/uploads) vía GitHub API.
      // Nota: para imágenes grandes es mejor usar una URL externa.
      const max = 900 * 1024; // ~900KB
      if (file.size > max) throw new Error('La imagen es muy grande para subir al repo (>900KB). Usa una URL de imagen o una imagen más liviana.');
      const token = getGitHubToken();
      if (!token) throw new Error('Falta el token de GitHub para subir imágenes.');
      const ext = (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g,'');
      const path = `assets/uploads/${Date.now()}_${Math.random().toString(36).slice(2,8)}.${ext}`;
      const base64 = await fileToBase64Pure(file);
      const url = `https://api.github.com/repos/${gh.owner}/${gh.repo}/contents/${path}`;
      const res = await fetch(url, {
        method: 'PUT',
        headers: { 'Accept': 'application/vnd.github+json', 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify({ message: `Admin: subir imagen ${path}`, content: base64, branch: gh.branch })
      });
      if (!res.ok) {
        const err = await res.json().catch(()=>({}));
        throw new Error('No se pudo subir la imagen a GitHub: ' + (err.message || res.status));
      }
      // URL pública (GitHub Pages)
      return `https://${gh.owner}.github.io/${gh.repo}/${path}`;
    }
    if (HAS_FIREBASE) {
      const ext = (file.name.split('.').pop() || 'jpg').toLowerCase();
      const path = `products/${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${ext}`;
      const ref = storage.ref().child(path);
      await ref.put(file);
      return await ref.getDownloadURL();
    }
    if (HAS_SUPABASE) {
      const ext = (file.name.split('.').pop() || 'jpg').toLowerCase();
      const path = `products/${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${ext}`;
      const { error } = await sb.storage.from('product-images').upload(path, file, { upsert: false });
      if (error) throw error;
      const { data } = sb.storage.from('product-images').getPublicUrl(path);
      return data.publicUrl;
    }
    return await fileToDataUrl(file);
  }

  function fileToBase64Pure(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const result = String(reader.result || '');
        const base64 = result.split(',')[1] || '';
        resolve(base64);
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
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
    if (HAS_GITHUB) {
      const d = await githubReadDb();
      return clone(d.settings || {});
    }
    if (HAS_FIREBASE) {
      const snap = await db.collection('settings').get();
      const obj = {};
      snap.docs.forEach(doc => { const d = doc.data(); obj[doc.id] = (d && d.value !== undefined) ? d.value : d; });
      return obj;
    }
    if (HAS_SUPABASE) {
      const { data, error } = await sb.from('settings').select('*');
      if (error) throw error;
      const obj = {};
      (data || []).forEach(row => { obj[row.key] = row.value; });
      return obj;
    }
    const d = loadDemo();
    return clone(d.settings || {});
  }

  async function saveSetting(key, value) {
    if (HAS_GITHUB) {
      const d = await githubReadDb(true);
      d.settings = d.settings || {};
      d.settings[key] = value;
      ghDb = d;
      await githubWriteDb(`Admin: actualizar configuración ${key}`);
      return true;
    }
    if (HAS_FIREBASE) { await db.collection('settings').doc(key).set({ value }, { merge: true }); return true; }
    if (HAS_SUPABASE) { const { error } = await sb.from('settings').upsert({ key, value }); if (error) throw error; return true; }
    const d = loadDemo(); d.settings = d.settings || {}; d.settings[key] = value; saveDemo(d); return true;
  }

  // ---------- Orders ----------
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
      created_at: nowIso(),
    };
    if (HAS_GITHUB) {
      const token = getGitHubToken();
      const row = { ...payload, id: uid() };
      if (token) {
        const d = await githubReadDb(true);
        d.orders = d.orders || [];
        d.orders.unshift(row);
        ghDb = d;
        await githubWriteDb(`Pedido nuevo: ${row.customer_name || row.id}`);
        return clone(row);
      }
      // Cliente público (sin token): guardar localmente y continuar con notificación WhatsApp/SMS
      const d = loadDemo();
      d.orders = d.orders || [];
      d.orders.unshift(row);
      saveDemo(d);
      return clone(row);
    }
    if (HAS_FIREBASE) {
      const ref = await db.collection('orders').add(payload);
      const doc = await ref.get();
      return { id: doc.id, ...doc.data() };
    }
    if (HAS_SUPABASE) {
      const { data, error } = await sb.from('orders').insert(payload).select().single();
      if (error) throw error; return data;
    }
    const d = loadDemo();
    const row = { ...payload, id: uid() };
    d.orders.unshift(row); saveDemo(d); return clone(row);
  }

  async function getOrders() {
    if (HAS_GITHUB) {
      const d = await githubReadDb(true);
      return clone(d.orders || []);
    }
    if (HAS_FIREBASE) {
      const snap = await db.collection('orders').orderBy('created_at', 'desc').limit(100).get();
      return snap.docs.map(doc => ({ id: doc.id, ...doc.data() }));
    }
    if (HAS_SUPABASE) {
      const { data, error } = await sb.from('orders').select('*').order('created_at', { ascending: false }).limit(100);
      if (error) throw error; return data;
    }
    const d = loadDemo();
    return clone(d.orders || []);
  }

  async function updateOrder(id, patch) {
    if (HAS_GITHUB) {
      const d = await githubReadDb(true);
      const idx = (d.orders || []).findIndex(o => o.id === id);
      if (idx < 0) throw new Error('Pedido no encontrado');
      d.orders[idx] = { ...d.orders[idx], ...patch };
      ghDb = d;
      await githubWriteDb(`Admin: actualizar pedido ${id} (${patch.status || 'actualizado'})`);
      return clone(d.orders[idx]);
    }
    if (HAS_FIREBASE) {
      await db.collection('orders').doc(id).set(patch, { merge: true });
      const doc = await db.collection('orders').doc(id).get();
      return { id: doc.id, ...doc.data() };
    }
    if (HAS_SUPABASE) {
      const { data, error } = await sb.from('orders').update(patch).eq('id', id).select().single();
      if (error) throw error; return data;
    }
    const d = loadDemo();
    const idx = (d.orders || []).findIndex(o => o.id === id);
    if (idx < 0) throw new Error('Pedido no encontrado');
    d.orders[idx] = { ...d.orders[idx], ...patch };
    saveDemo(d); return clone(d.orders[idx]);
  }

  async function decrementStockForOrder(items) {
    const list = Array.isArray(items) ? items : [];
    if (HAS_GITHUB) {
      const d = await githubReadDb(true);
      d.products = d.products || [];
      // verificar
      for (const item of list) {
        const qty = Number(item.qty || 0);
        if (!item.id || qty <= 0) continue;
        const p = d.products.find(x => x.id === item.id);
        if (!p) throw new Error(`Producto no encontrado: ${item.name || item.id}`);
        if (Number(p.stock || 0) < qty) throw new Error(`Stock insuficiente para "${p.name}". Disponible: ${p.stock}, requerido: ${qty}.`);
      }
      // descontar
      for (const item of list) {
        const qty = Number(item.qty || 0);
        if (!item.id || qty <= 0) continue;
        const p = d.products.find(x => x.id === item.id);
        if (p) { p.stock = Number(p.stock || 0) - qty; p.updated_at = nowIso(); }
      }
      ghDb = d;
      await githubWriteDb('Admin: descontar stock por pedido aceptado');
      return true;
    }
    if (HAS_FIREBASE) {
      await db.runTransaction(async (tx) => {
        const refs = [];
        for (const item of list) {
          const qty = Number(item.qty || 0);
          if (!item.id || qty <= 0) continue;
          const ref = db.collection('products').doc(item.id);
          const snap = await tx.get(ref);
          if (!snap.exists) throw new Error(`Producto no encontrado: ${item.name || item.id}`);
          const current = Number(snap.data().stock || 0);
          if (current < qty) throw new Error(`Stock insuficiente para "${snap.data().name}". Disponible: ${current}, requerido: ${qty}.`);
          refs.push({ ref, newStock: current - qty });
        }
        refs.forEach(r => tx.update(r.ref, { stock: r.newStock, updated_at: nowIso() }));
      });
      return true;
    }
    if (HAS_SUPABASE) {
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
    const d = loadDemo();
    for (const item of list) {
      const qty = Number(item.qty || 0);
      if (!item.id || qty <= 0) continue;
      const p = (d.products || []).find(x => x.id === item.id);
      if (!p) throw new Error(`Producto no encontrado: ${item.name || item.id}`);
      if (Number(p.stock || 0) < qty) throw new Error(`Stock insuficiente para "${p.name}". Disponible: ${p.stock}, requerido: ${qty}.`);
    }
    for (const item of list) {
      const qty = Number(item.qty || 0);
      if (!item.id || qty <= 0) continue;
      const p = (d.products || []).find(x => x.id === item.id);
      if (p) p.stock = Number(p.stock || 0) - qty;
    }
    saveDemo(d);
    return true;
  }

  // ---------- Auth ----------
  async function getSession() {
    if (HAS_GITHUB) {
      const token = getGitHubToken();
      if (!token) return null;
      return { github: true, token: true };
    }
    if (HAS_FIREBASE) {
      return new Promise((resolve) => {
        const unsub = auth.onAuthStateChanged(user => { unsub(); resolve(user); });
      });
    }
    if (HAS_SUPABASE) {
      const { data } = await sb.auth.getSession();
      return data.session;
    }
    return localStorage.getItem(LS_SESSION) === '1' ? { demo: true } : null;
  }

  async function signIn(emailOrToken, password) {
    if (HAS_GITHUB) {
      const token = String(emailOrToken || '').trim();
      if (!token) throw new Error('Ingresa tu token de GitHub (PAT).');
      // Validar token
      const res = await fetch('https://api.github.com/user', {
        headers: { 'Accept': 'application/vnd.github+json', 'Authorization': `Bearer ${token}` }
      });
      if (!res.ok) throw new Error('Token de GitHub inválido o sin permisos.');
      const user = await res.json();
      // guardar token (password field lo usamos como "recordar" no; mejor siempre session)
      const remember = !!password && password !== '__no__';
      // En modo GitHub, el segundo campo lo usamos como "recordar token" (true/false) desde admin.js
      setGitHubToken(token, remember);
      return { github: true, login: user.login };
    }
    if (HAS_FIREBASE) {
      const cred = await auth.signInWithEmailAndPassword(emailOrToken, password);
      return cred.user;
    }
    if (HAS_SUPABASE) {
      const { data, error } = await sb.auth.signInWithPassword({ email: emailOrToken, password });
      if (error) throw error;
      return data.session;
    }
    if (emailOrToken === CFG.DEMO_ADMIN_USER && password === CFG.DEMO_ADMIN_PASS) {
      localStorage.setItem(LS_SESSION, '1');
      return { demo: true };
    }
    throw new Error('Credenciales incorrectas. (Demo: admin / admin123)');
  }

  async function signOut() {
    if (HAS_GITHUB) { clearGitHubToken(); return; }
    if (HAS_FIREBASE) { await auth.signOut(); return; }
    if (HAS_SUPABASE) { await sb.auth.signOut(); return; }
    localStorage.removeItem(LS_SESSION);
  }

  function isBackend() { return HAS_GITHUB || HAS_FIREBASE || HAS_SUPABASE; }
  function backendName() { return HAS_GITHUB ? 'github' : HAS_FIREBASE ? 'firebase' : HAS_SUPABASE ? 'supabase' : 'demo'; }

  window.Store = {
    init, isSupabase: isBackend, backendName, money,
    getCategories, getProducts, getProduct, saveProduct, deleteProduct, uploadImage,
    getSettings, saveSetting,
    createOrder, getOrders, updateOrder, decrementStockForOrder,
    getSession, signIn, signOut,
  };
})();
