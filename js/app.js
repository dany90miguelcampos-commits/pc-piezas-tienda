/**
 * Lógica de la tienda (catálogo, carrito, kit).
 */
(function () {
  const CFG = window.APP_CONFIG;
  const $ = (id) => document.getElementById(id);

  // ---------- Estado ----------
  let categories = [];
  let allProducts = [];      // todos los activos (para catálogo/kit)
  let filteredProducts = [];
  let cart = loadCart();
  let settings = {};
  let deliveryFee = Number(CFG.DELIVERY_FEE || 5);

  // Kit selection
  const kit = { motherboard: null, cpu: null, ram: null, cooler: null };

  // ---------- Init ----------
  document.addEventListener('DOMContentLoaded', init);

  async function init() {
    bindUI();
    try {
      const info = await Store.init();
      setModeBadge(info.mode);
      await loadSettings();
      await loadCategories();
      await loadProducts();
      renderCategories();
      populateGenerationFilter();
      applyFilters();
      renderKitOptions();
      renderCart();
      updateStats();
      hydrateStoreName();
    } catch (err) {
      console.error(err);
      toast('Error al cargar la tienda: ' + (err.message || err), 'error');
    }
  }

  function bindUI() {
    // nav
    $('brandHome').addEventListener('click', (e) => { e.preventDefault(); window.scrollTo({ top: 0, behavior: 'smooth' }); });
    $('heroCatalogBtn').addEventListener('click', () => scrollTo('catalogSection'));
    $('heroKitBtn').addEventListener('click', () => scrollTo('kitSection'));
    $('navCatalogBtn').addEventListener('click', () => scrollTo('catalogSection'));
    $('navKitBtn').addEventListener('click', () => scrollTo('kitSection'));
    $('footerCatalog').addEventListener('click', (e) => { e.preventDefault(); scrollTo('catalogSection'); });
    $('footerKit').addEventListener('click', (e) => { e.preventDefault(); scrollTo('kitSection'); });

    // mobile nav
    $('mobileMenuBtn').addEventListener('click', () => $('mobileNav').classList.toggle('open'));
    $('mNavCatalog').addEventListener('click', () => { $('mobileNav').classList.remove('open'); scrollTo('catalogSection'); });
    $('mNavKit').addEventListener('click', () => { $('mobileNav').classList.remove('open'); scrollTo('kitSection'); });

    // filters
    $('searchInput').addEventListener('input', debounce(applyFilters, 250));
    $('filterGeneration').addEventListener('change', applyFilters);
    $('filterRamType').addEventListener('change', applyFilters);
    $('filterInStock').addEventListener('change', applyFilters);
    $('clearFiltersBtn').addEventListener('click', clearFilters);
    $('emptyClearBtn').addEventListener('click', clearFilters);

    // modal
    $('productModalBackdrop').addEventListener('click', closeProductModal);
    $('productModalClose').addEventListener('click', closeProductModal);

    // cart
    $('openCartBtn').addEventListener('click', openCart);
    $('cartBackdrop').addEventListener('click', closeCart);
    $('cartClose').addEventListener('click', closeCart);
    $('checkoutBtn').addEventListener('click', checkout);

    document.querySelectorAll('input[name="deliveryMethod"]').forEach(r => {
      r.addEventListener('change', onDeliveryChange);
    });

    // kit
    $('kitMotherboard').addEventListener('change', onKitMotherboardChange);
    $('kitCpu').addEventListener('change', onKitPartChange);
    $('kitRam').addEventListener('change', onKitPartChange);
    $('kitCooler').addEventListener('change', onKitPartChange);
    $('addKitToCartBtn').addEventListener('click', addKitToCart);
    $('resetKitBtn').addEventListener('click', resetKit);

    // footer year
    $('footerYear').textContent = new Date().getFullYear();
  }

  function scrollTo(id) {
    const el = $(id);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function setModeBadge(mode) {
    const el = $('modeBadge');
    if (mode === 'github') el.textContent = 'Conectado a GitHub (datos en el repositorio)';
    else if (mode === 'firebase') el.textContent = 'Conectado a Firebase';
    else if (mode === 'supabase') el.textContent = 'Conectado a Supabase';
    else el.textContent = 'Modo demo local';
  }

  function hydrateStoreName() {
    const name = (settings.store_name || CFG.STORE_NAME || 'PC Parts Store');
    $('storeName').textContent = name;
    $('footerStoreName').textContent = name;
    $('footerStoreName2').textContent = name;
    document.title = name + ' - Partes y Piezas';
    if (CFG.STORE_TAGLINE) $('storeTagline').textContent = CFG.STORE_TAGLINE;
  }

  // ---------- Data loading ----------
  async function loadSettings() {
    try {
      settings = await Store.getSettings();
      if (settings.delivery_fee !== undefined && settings.delivery_fee !== null) {
        deliveryFee = Number(settings.delivery_fee);
      }
      if (settings.currency_symbol) CFG.CURRENCY_SYMBOL = settings.currency_symbol;
      $('deliveryFeeLabel').textContent = Store.money(deliveryFee);
    } catch (e) {
      console.warn('No se pudieron cargar settings, usando defaults.', e);
    }
  }

  async function loadCategories() {
    categories = await Store.getCategories();
  }

  async function loadProducts() {
    // cargamos todos los activos para poder filtrar en cliente (compatibilidad)
    allProducts = await Store.getProducts({ activeOnly: true });
  }

  function updateStats() {
    $('statProducts').textContent = String(allProducts.length);
    $('statInStock').textContent = String(allProducts.filter(p => Number(p.stock) > 0).length);
    $('statCategories').textContent = String(categories.length);
  }

  // ---------- Categories ----------
  function renderCategories() {
    const wrap = $('categoryPills');
    const activeCat = getActiveCategory();
    const pills = [
      { id: '', name: 'Todo', icon: '🛒' },
      ...categories
    ];
    wrap.innerHTML = pills.map(c => `
      <button class="pill ${activeCat === c.id ? 'active' : ''}" data-cat="${escapeHtml(c.id)}">
        <span class="pill-icon">${escapeHtml(c.icon || '📦')}</span>
        <span>${escapeHtml(c.name)}</span>
      </button>
    `).join('');

    wrap.querySelectorAll('.pill').forEach(btn => {
      btn.addEventListener('click', () => {
        setActiveCategory(btn.dataset.cat || '');
        renderCategories();
        applyFilters();
      });
    });
  }

  function getActiveCategory() {
    return window.__activeCategory || '';
  }
  function setActiveCategory(id) {
    window.__activeCategory = id;
  }

  // ---------- Filters ----------
  function populateGenerationFilter() {
    const sel = $('filterGeneration');
    const gens = new Set();
    allProducts.forEach(p => {
      const g = (p.generation || '').trim();
      if (g) {
        // dividir por / o , para ofrecer opciones útiles
        g.split('/').map(s => s.trim()).filter(Boolean).forEach(x => gens.add(x));
        // también agregar el valor completo
        gens.add(g);
      }
    });
    // También agregar generaciones comunes útiles
    ['Intel 8va', 'Intel 9na', 'Intel 10ma', 'Intel 11va', 'Intel 12va', 'Intel 13va', 'Ryzen 3000', 'Ryzen 5000', 'Ryzen 7000']
      .forEach(g => { /* solo si existen productos? no, las dejamos solo si hay match */ });

    const sorted = Array.from(gens).sort((a, b) => a.localeCompare(b, 'es'));
    const current = sel.value;
    sel.innerHTML = '<option value="">Todas las generaciones</option>' +
      sorted.map(g => `<option value="${escapeAttr(g)}">${escapeHtml(g)}</option>`).join('');
    sel.value = current;
  }

  function clearFilters() {
    $('searchInput').value = '';
    $('filterGeneration').value = '';
    $('filterRamType').value = '';
    $('filterInStock').checked = true;
    setActiveCategory('');
    renderCategories();
    applyFilters();
  }

  function applyFilters() {
    const search = $('searchInput').value.trim().toLowerCase();
    const generation = $('filterGeneration').value.trim();
    const ramType = $('filterRamType').value.trim();
    const inStockOnly = $('filterInStock').checked;
    const category = getActiveCategory();

    let items = [...allProducts];

    if (category) items = items.filter(p => p.category_id === category);
    if (inStockOnly) items = items.filter(p => Number(p.stock) > 0);

    if (search) {
      items = items.filter(p => {
        const hay = [p.name, p.brand, p.description, p.generation, p.ram_type, p.socket, p.category_id]
          .join(' ').toLowerCase();
        return hay.includes(search);
      });
    }

    // Filtro por tipo de RAM directo
    if (ramType) {
      items = items.filter(p => {
        if (p.category_id === 'ram') return (p.ram_type || '').toLowerCase() === ramType.toLowerCase();
        if (p.category_id === 'motherboard') {
          const supported = (p.supported_ram_types || []).map(x => x.toLowerCase());
          return supported.includes(ramType.toLowerCase()) || (p.ram_type || '').toLowerCase() === ramType.toLowerCase();
        }
        // para otras categorías no aplica, las dejamos pasar
        return true;
      });
    }

    // Filtro por generación con compatibilidad inteligente
    let compatNote = '';
    if (generation) {
      const genLower = generation.toLowerCase();
      // Motherboards/CPUs que coinciden con la generación
      const matchingMobos = allProducts.filter(p => p.category_id === 'motherboard' && (p.generation || '').toLowerCase().includes(genLower));
      const supportedRamTypes = new Set();
      matchingMobos.forEach(m => (m.supported_ram_types || []).forEach(r => supportedRamTypes.add(String(r).toUpperCase())));

      items = items.filter(p => {
        const pGen = (p.generation || '').toLowerCase();
        const matchesOwnGen = pGen.includes(genLower);

        if (p.category_id === 'ram') {
          // Si el usuario busca por generación, mostrar RAM compatible con las placas de esa generación
          if (supportedRamTypes.size > 0) {
            return supportedRamTypes.has(String(p.ram_type || '').toUpperCase());
          }
          // Si no hay mobo de referencia, mostrar por si la RAM no tiene gen pero no podemos inferir; mejor mostrar todas las RAM
          return true;
        }
        if (p.category_id === 'cooler' || p.category_id === 'case' || p.category_id === 'storage' || p.category_id === 'psu' || p.category_id === 'gpu' || p.category_id === 'other') {
          // accesorios generales: si no tienen generación, los dejamos pasar; si tienen, deben coincidir
          if (!pGen) return true;
          return matchesOwnGen;
        }
        // motherboard/cpu: deben coincidir
        return matchesOwnGen;
      });

      if (supportedRamTypes.size > 0) {
        compatNote = `Mostrando memorias compatibles con ${generation}: ${Array.from(supportedRamTypes).join(', ')}.`;
      } else {
        compatNote = `Filtrando por generación/plataforma: ${generation}.`;
      }
    }

    // Orden: stock primero, luego nombre
    items.sort((a, b) => {
      const sa = Number(a.stock) > 0 ? 1 : 0;
      const sb = Number(b.stock) > 0 ? 1 : 0;
      if (sb !== sa) return sb - sa;
      return (a.name || '').localeCompare(b.name || '', 'es');
    });

    filteredProducts = items;
    renderProducts();
    $('resultsCount').textContent = `${items.length} producto${items.length === 1 ? '' : 's'}`;
    const noteEl = $('compatNote');
    if (compatNote) { noteEl.style.display = 'block'; noteEl.textContent = compatNote; }
    else { noteEl.style.display = 'none'; noteEl.textContent = ''; }
  }

  // ---------- Cart ----------
  function loadCart() {
    try { return JSON.parse(localStorage.getItem('pcparts_cart') || '[]'); }
    catch { return []; }
  }
  function saveCart() { localStorage.setItem('pcparts_cart', JSON.stringify(cart)); }
  function cartCount() { return cart.reduce((sum, i) => sum + Number(i.qty || 0), 0); }
  function cartSubtotal() { return cart.reduce((sum, i) => sum + Number(i.qty || 0) * Number(i.price || 0), 0); }

  function addToCart(productId, qty) {
    const p = allProducts.find(x => x.id === productId);
    if (!p) { toast('Producto no encontrado.', 'error'); return; }
    const stock = Number(p.stock || 0);
    if (stock <= 0) { toast('Este producto no tiene stock disponible.', 'error'); return; }
    const existing = cart.find(i => i.id === p.id);
    const newQty = (existing ? Number(existing.qty) : 0) + Number(qty || 1);
    if (newQty > stock) {
      toast(`Solo hay ${stock} unidad(es) disponible(s) de "${p.name}".`, 'error');
      if (existing) existing.qty = stock;
      else cart.push(cartItemFromProduct(p, stock));
      saveCart(); renderCart(); return;
    }
    if (existing) existing.qty = newQty;
    else cart.push(cartItemFromProduct(p, qty));
    saveCart(); renderCart();
    toast(`"${p.name}" agregado al carrito.`, 'success');
  }

  function cartItemFromProduct(p, qty) {
    return { id: p.id, name: p.name, price: Number(p.price || 0), qty: Number(qty || 1), image_url: p.image_url || '', category_id: p.category_id || '', stock: Number(p.stock || 0) };
  }

  function updateQty(id, delta) {
    const item = cart.find(i => i.id === id);
    if (!item) return;
    const p = allProducts.find(x => x.id === id);
    const max = p ? Number(p.stock || 0) : Number(item.stock || 999);
    item.qty = Number(item.qty || 0) + delta;
    if (item.qty > max) { item.qty = max; toast(`Stock máximo disponible: ${max}.`, 'info'); }
    if (item.qty <= 0) cart = cart.filter(i => i.id !== id);
    saveCart(); renderCart();
  }

  function removeFromCart(id) { cart = cart.filter(i => i.id !== id); saveCart(); renderCart(); }

  function renderCart() {
    $('cartBadge').textContent = String(cartCount());
    const wrap = $('cartItems');
    if (!cart.length) {
      wrap.innerHTML = `<div class="cart-empty"><div class="cart-empty-icon">🛒</div><p>Tu carrito está vacío.</p><p style="font-size:0.85rem;margin-top:6px;">Agrega productos del catálogo o arma un kit.</p></div>`;
    } else {
      wrap.innerHTML = cart.map(item => `
        <div class="cart-item">
          <img class="cart-item-img" src="${escapeAttr(item.image_url || placeholderImage(item))}" alt="${escapeAttr(item.name)}" onerror="this.style.background='#eef2f7';this.src='';" />
          <div>
            <div class="cart-item-name">${escapeHtml(item.name)}</div>
            <div class="cart-item-meta">${Store.money(item.price)} c/u</div>
            <div class="qty-control">
              <button class="qty-btn" data-qty="${escapeAttr(item.id)}" data-delta="-1" aria-label="Menos">−</button>
              <span class="qty-num">${Number(item.qty)}</span>
              <button class="qty-btn" data-qty="${escapeAttr(item.id)}" data-delta="1" aria-label="Más">+</button>
            </div>
            <button class="cart-item-remove" data-remove="${escapeAttr(item.id)}">Quitar</button>
          </div>
          <div class="cart-item-price">${Store.money(Number(item.price) * Number(item.qty))}</div>
        </div>`).join('');
      wrap.querySelectorAll('[data-qty]').forEach(btn => btn.addEventListener('click', () => updateQty(btn.dataset.qty, Number(btn.dataset.delta))));
      wrap.querySelectorAll('[data-remove]').forEach(btn => btn.addEventListener('click', () => removeFromCart(btn.dataset.remove)));
    }
    const subtotal = cartSubtotal();
    const shipping = getDeliveryMethod() === 'delivery' ? deliveryFee : 0;
    $('cartSubtotal').textContent = Store.money(subtotal);
    $('cartShipping').textContent = Store.money(shipping);
    $('cartTotal').textContent = Store.money(subtotal + shipping);
    $('deliveryFeeLabel').textContent = Store.money(deliveryFee);
  }

  function getDeliveryMethod() {
    const checked = document.querySelector('input[name="deliveryMethod"]:checked');
    return checked ? checked.value : 'pickup';
  }
  function onDeliveryChange() {
    $('deliveryAddressWrap').style.display = getDeliveryMethod() === 'delivery' ? 'block' : 'none';
    renderCart();
  }
  function openCart() { $('cartDrawer').classList.add('open'); $('cartDrawer').setAttribute('aria-hidden', 'false'); }
  function closeCart() { $('cartDrawer').classList.remove('open'); $('cartDrawer').setAttribute('aria-hidden', 'true'); }

  async function checkout() {
    if (!cart.length) { toast('Tu carrito está vacío.', 'error'); return; }
    const name = $('customerName').value.trim();
    const phone = $('customerPhone').value.trim();
    const method = getDeliveryMethod();
    const address = $('deliveryAddress').value.trim();
    if (!name) { toast('Ingresa tu nombre para continuar.', 'error'); $('customerName').focus(); return; }
    if (!phone) { toast('Ingresa un teléfono de contacto.', 'error'); $('customerPhone').focus(); return; }
    if (method === 'delivery' && !address) { toast('Ingresa la dirección para la entrega a domicilio.', 'error'); $('deliveryAddress').focus(); return; }
    for (const item of cart) {
      const p = allProducts.find(x => x.id === item.id);
      if (!p || Number(p.stock) < Number(item.qty)) { toast(`Stock insuficiente para "${item.name}". Actualiza tu carrito.`, 'error'); return; }
    }
    const subtotal = cartSubtotal();
    const shipping = method === 'delivery' ? deliveryFee : 0;
    const total = subtotal + shipping;
    const order = {
      customer_name: name, customer_phone: phone,
      customer_address: method === 'delivery' ? address : '',
      delivery_method: method, delivery_fee: shipping, subtotal, total,
      items: cart.map(i => ({ id: i.id, name: i.name, price: i.price, qty: i.qty })),
      status: 'pendiente',
      notes: ''
    };
    try {
      $('checkoutBtn').disabled = true; $('checkoutBtn').textContent = 'Procesando...';
      const saved = await Store.createOrder(order);

      // Notificar al administrador (WhatsApp o SMS) para que acepte el pedido
      const adminPhone = String(settings.admin_phone || CFG.ADMIN_PHONE || settings.whatsapp || CFG.WHATSAPP_NUMBER || '').replace(/\D/g, '');
      const notifyMethod = String(settings.notification_method || CFG.NOTIFY_METHOD || 'whatsapp').toLowerCase();
      const msg = buildOrderMessageForAdmin(saved || order);

      cart = []; saveCart(); renderCart();
      $('customerName').value = ''; $('customerPhone').value = ''; $('deliveryAddress').value = '';
      closeCart();
      toast('Pedido registrado. Se notificará al administrador para su aceptación.', 'success');

      if (adminPhone) {
        openNotifyLink(notifyMethod, adminPhone, msg);
      } else {
        showOrderSummary(msg, 'Pedido registrado (pendiente de aceptación)', 'No hay número de administrador configurado. Copia este resumen y envíalo al administrador para que acepte el pedido.');
      }
    } catch (err) {
      console.error(err); toast('No se pudo registrar el pedido: ' + (err.message || err), 'error');
    } finally {
      $('checkoutBtn').disabled = false; $('checkoutBtn').textContent = 'Confirmar pedido';
    }
  }

  function buildOrderMessageForAdmin(order) {
    const lines = [];
    lines.push(`NUEVO PEDIDO (${(order.status || 'pendiente').toUpperCase()}) - ${settings.store_name || CFG.STORE_NAME}`);
    if (order.id) lines.push(`ID pedido: ${order.id}`);
    lines.push('');
    lines.push(`Cliente: ${order.customer_name}`);
    lines.push(`Teléfono cliente: ${order.customer_phone}`);
    lines.push(`Entrega: ${order.delivery_method === 'delivery' ? 'Entrega a domicilio' : 'Retiro por el cliente'}`);
    if (order.customer_address) lines.push(`Dirección: ${order.customer_address}`);
    lines.push('');
    lines.push('Productos:');
    (order.items || []).forEach(it => lines.push(`- ${it.qty} x ${it.name} (${Store.money(it.price)} c/u) = ${Store.money(Number(it.qty) * Number(it.price))}`));
    lines.push('');
    lines.push(`Subtotal: ${Store.money(order.subtotal)}`);
    lines.push(`Envío: ${Store.money(order.delivery_fee)}`);
    lines.push(`TOTAL: ${Store.money(order.total)}`);
    lines.push('');
    lines.push('Por favor revisa y acepta el pedido en el panel de administración.');
    return lines.join('\n');
  }

  function openNotifyLink(method, phone, message) {
    const clean = String(phone || '').replace(/\D/g, '');
    if (!clean) return;
    const text = encodeURIComponent(message);
    let url = '';
    if (method === 'sms') {
      // Formato compatible para la mayoría de móviles
      url = `sms:+${clean}?&body=${text}`;
    } else {
      url = `https://wa.me/${clean}?text=${text}`;
    }
    window.open(url, '_blank');
  }

  function showOrderSummary(msg, title, subtitle) {
    $('productModalBody').innerHTML = `
      <div style="padding:10px 6px;">
        <div class="product-detail-cat">Pedido registrado</div>
        <h2 style="margin-bottom:10px;">${escapeHtml(title || '¡Gracias por tu pedido!')}</h2>
        <p style="color:#5f6f85; margin-bottom:18px; line-height:1.7;">${escapeHtml(subtitle || 'Tu pedido fue registrado. Copia el resumen y envíalo al administrador para coordinar la aceptación.')}</p>
        <textarea class="input" style="min-height:260px; font-family:ui-monospace,monospace; font-size:0.85rem;" id="orderSummaryText" readonly>${escapeHtml(msg)}</textarea>
        <div style="margin-top:16px; display:flex; gap:10px; flex-wrap:wrap;">
          <button class="btn btn-primary" id="copyOrderBtn">Copiar resumen</button>
          <button class="btn btn-outline" id="closeSummaryBtn">Cerrar</button>
        </div>
      </div>`;
    $('productModal').classList.add('open');
    $('copyOrderBtn').addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(msg); toast('Resumen copiado.', 'success'); }
      catch { const t = $('orderSummaryText'); t.select(); document.execCommand('copy'); toast('Resumen copiado.', 'success'); }
    });
    $('closeSummaryBtn').addEventListener('click', closeProductModal);
  }

  // ---------- Kit Builder ----------
  function renderKitOptions() {
    const mobos = allProducts.filter(p => p.category_id === 'motherboard' && Number(p.stock) > 0);
    fillSelect($('kitMotherboard'), mobos, '-- Selecciona una motherboard (opcional) --', kit.motherboard);
    refreshKitDependentOptions();
    renderKitSummary();
  }

  function refreshKitDependentOptions() {
    const mobo = kit.motherboard ? allProducts.find(p => p.id === kit.motherboard) : null;
    const moboSocket = mobo ? (mobo.socket || '').trim() : '';
    const moboRamTypes = mobo ? (mobo.supported_ram_types || []).map(x => String(x).toUpperCase()) : [];

    let cpus = allProducts.filter(p => p.category_id === 'cpu' && Number(p.stock) > 0);
    if (moboSocket) cpus = cpus.filter(p => (p.socket || '').toLowerCase() === moboSocket.toLowerCase());
    else if (mobo && mobo.generation) {
      const g = mobo.generation.toLowerCase();
      cpus = cpus.filter(p => !p.generation || p.generation.toLowerCase().includes(g) || g.includes((p.generation||'').toLowerCase()));
    }
    fillSelect($('kitCpu'), cpus, moboSocket ? `-- CPU compatible con ${moboSocket} --` : '-- Selecciona un microprocesador --', kit.cpu);
    if (kit.cpu && !cpus.find(p => p.id === kit.cpu)) kit.cpu = null;

    let rams = allProducts.filter(p => p.category_id === 'ram' && Number(p.stock) > 0);
    if (moboRamTypes.length > 0) rams = rams.filter(p => moboRamTypes.includes(String(p.ram_type || '').toUpperCase()));
    fillSelect($('kitRam'), rams, moboRamTypes.length ? `-- RAM compatible (${moboRamTypes.join('/')}) --` : '-- Selecciona una memoria RAM --', kit.ram);
    if (kit.ram && !rams.find(p => p.id === kit.ram)) kit.ram = null;

    let coolers = allProducts.filter(p => p.category_id === 'cooler' && Number(p.stock) > 0);
    if (moboSocket) {
      coolers = coolers.filter(p => {
        const sockets = (p.supported_sockets || []).map(s => String(s).toLowerCase());
        return sockets.length === 0 || sockets.includes(moboSocket.toLowerCase());
      });
    }
    fillSelect($('kitCooler'), coolers, moboSocket ? `-- Disipador compatible con ${moboSocket} --` : '-- Selecciona un disipador --', kit.cooler);
    if (kit.cooler && !coolers.find(p => p.id === kit.cooler)) kit.cooler = null;

    renderKitPartInfo('kitMotherboardInfo', kit.motherboard);
    renderKitPartInfo('kitCpuInfo', kit.cpu);
    renderKitPartInfo('kitRamInfo', kit.ram);
    renderKitPartInfo('kitCoolerInfo', kit.cooler);
    renderKitSummary();
  }

  function fillSelect(select, items, placeholder, selectedId) {
    const current = selectedId || '';
    select.innerHTML = `<option value="">${escapeHtml(placeholder)}</option>` +
      items.map(p => {
        const label = `${p.name}${p.brand ? ' - ' + p.brand : ''} (${Store.money(p.price)})`;
        return `<option value="${escapeAttr(p.id)}" ${p.id === current ? 'selected' : ''}>${escapeHtml(label)}</option>`;
      }).join('');
    if (current && !items.find(p => p.id === current)) select.value = '';
  }

  function onKitMotherboardChange() { kit.motherboard = $('kitMotherboard').value || null; refreshKitDependentOptions(); }
  function onKitPartChange() {
    kit.cpu = $('kitCpu').value || null;
    kit.ram = $('kitRam').value || null;
    kit.cooler = $('kitCooler').value || null;
    renderKitPartInfo('kitCpuInfo', kit.cpu);
    renderKitPartInfo('kitRamInfo', kit.ram);
    renderKitPartInfo('kitCoolerInfo', kit.cooler);
    renderKitSummary();
  }

  function renderKitPartInfo(containerId, productId) {
    const el = $(containerId);
    const p = productId ? allProducts.find(x => x.id === productId) : null;
    if (!p) { el.innerHTML = ''; return; }
    const meta = [p.brand, p.generation, p.socket, p.ram_type].filter(Boolean).join(' · ');
    el.innerHTML = `
      <div class="kit-selected-card">
        <img src="${escapeAttr(p.image_url || placeholderImage(p))}" alt="${escapeAttr(p.name)}" onerror="this.style.display='none'" />
        <div>
          <div class="kit-selected-name">${escapeHtml(p.name)}</div>
          <div class="kit-selected-meta">${escapeHtml(meta || 'Compatible con tu selección')}</div>
        </div>
        <div class="kit-selected-price">${Store.money(p.price)}</div>
      </div>`;
  }

  function renderKitSummary() {
    const lines = $('kitSummaryLines');
    const mobo = kit.motherboard ? allProducts.find(p => p.id === kit.motherboard) : null;
    const cpu = kit.cpu ? allProducts.find(p => p.id === kit.cpu) : null;
    const ram = kit.ram ? allProducts.find(p => p.id === kit.ram) : null;
    const cooler = kit.cooler ? allProducts.find(p => p.id === kit.cooler) : null;
    const parts = [{ label: 'Motherboard', p: mobo }, { label: 'CPU', p: cpu }, { label: 'RAM', p: ram }, { label: 'Disipador', p: cooler }];
    const selected = parts.filter(x => x.p);
    if (!selected.length) lines.innerHTML = '<div class="summary-empty">Selecciona componentes para ver tu kit.</div>';
    else lines.innerHTML = parts.map(x => `
      <div class="summary-line">
        <span class="summary-line-label">${escapeHtml(x.label)}</span>
        <span class="summary-line-value ${x.p ? '' : 'muted'}">${x.p ? escapeHtml(x.p.name) + ' — ' + Store.money(x.p.price) : 'No seleccionado'}</span>
      </div>`).join('');
    $('kitTotal').textContent = Store.money(selected.reduce((s, x) => s + Number(x.p.price || 0), 0));
    const note = $('kitCompatNote');
    if (mobo) {
      const bits = [];
      if (mobo.socket) bits.push(`socket ${mobo.socket}`);
      if (mobo.supported_ram_types && mobo.supported_ram_types.length) bits.push(`RAM ${mobo.supported_ram_types.join('/')}`);
      note.textContent = bits.length ? `Compatibilidad aplicada: ${bits.join(' · ')}. Solo se muestran piezas compatibles con la motherboard seleccionada.` : 'Motherboard seleccionada. Configura socket/tipo de RAM en el admin para filtrar compatibilidad automáticamente.';
    } else {
      note.textContent = 'La compatibilidad se aplica automáticamente cuando seleccionas una motherboard. Sin motherboard puedes elegir cualquier pieza disponible.';
    }
  }

  function addKitToCart() {
    const ids = [kit.motherboard, kit.cpu, kit.ram, kit.cooler].filter(Boolean);
    if (!ids.length) { toast('Selecciona al menos un componente para el kit.', 'error'); return; }
    let added = 0;
    ids.forEach(id => {
      const p = allProducts.find(x => x.id === id);
      if (!p) return;
      if (Number(p.stock) <= 0) { toast(`"${p.name}" no tiene stock.`, 'error'); return; }
      const existing = cart.find(i => i.id === id);
      const max = Number(p.stock || 0);
      if (existing) { if (existing.qty < max) { existing.qty += 1; added++; } else toast(`Stock máximo alcanzado para "${p.name}".`, 'info'); }
      else { cart.push(cartItemFromProduct(p, 1)); added++; }
    });
    if (added > 0) { saveCart(); renderCart(); toast(`Kit agregado al carrito (${added} producto(s)).`, 'success'); openCart(); }
  }

  function resetKit() {
    kit.motherboard = null; kit.cpu = null; kit.ram = null; kit.cooler = null;
    $('kitMotherboard').value = '';
    refreshKitDependentOptions();
  }

  function prefillKitWithProduct(p) {
    if (!p) return;
    if (p.category_id === 'motherboard') { kit.motherboard = p.id; $('kitMotherboard').value = p.id; refreshKitDependentOptions(); return; }
    if (p.category_id === 'cpu') { kit.cpu = p.id; refreshKitDependentOptions(); $('kitCpu').value = p.id; onKitPartChange(); return; }
    if (p.category_id === 'ram') { kit.ram = p.id; refreshKitDependentOptions(); $('kitRam').value = p.id; onKitPartChange(); return; }
    if (p.category_id === 'cooler') { kit.cooler = p.id; refreshKitDependentOptions(); $('kitCooler').value = p.id; onKitPartChange(); return; }
    addToCart(p.id, 1); openCart();
  }

  // ---------- Helpers ----------
  function escapeHtml(str) {
    return String(str ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function escapeAttr(str) { return escapeHtml(str).replace(/`/g, '&#96;'); }
  function debounce(fn, ms) { let t; return (...args) => { clearTimeout(t); t = setTimeout(() => fn(...args), ms); }; }
  function toast(message, type) {
    const container = $('toastContainer');
    const el = document.createElement('div');
    el.className = `toast ${type || ''}`;
    el.textContent = message;
    container.appendChild(el);
    setTimeout(() => { el.style.opacity = '0'; el.style.transition = 'opacity 200ms ease'; }, 2800);
    setTimeout(() => { el.remove(); }, 3100);
  }

  window.__storeApp = { addToCart, openCart };
})();
