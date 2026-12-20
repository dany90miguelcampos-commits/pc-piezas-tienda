/**
 * Panel de administración.
 * Permite: login, crear/editar/eliminar productos, subir imágenes, ajustar envío.
 */
(function () {
  const CFG = window.APP_CONFIG;
  const $ = (id) => document.getElementById(id);

  let categories = [];
  let products = [];

  document.addEventListener('DOMContentLoaded', init);

  async function init() {
    bindEvents();
    const info = await Store.init();
    renderModeNotes(info.mode);
    adjustLoginForm(info.mode);
    await loadCategories();
    populateCategorySelects();

    const session = await Store.getSession();
    if (session) {
      showPanel();
      await loadAll();
    } else {
      showLogin();
    }
  }

  function adjustLoginForm(mode) {
    const emailLabel = document.querySelector('label[for="loginEmail"]');
    const passLabel = document.querySelector('label[for="loginPassword"]');
    const emailInput = $('loginEmail');
    const passInput = $('loginPassword');
    const help = document.querySelector('#loginSection .form-help');
    if (mode === 'github') {
      if (emailLabel) emailLabel.textContent = 'Token de GitHub (PAT)';
      if (passLabel) passLabel.textContent = 'Contraseña admin (opcional, no se usa)';
      if (emailInput) { emailInput.placeholder = 'ghp_xxxxxxxxxxxxxxxxxxxx'; emailInput.type = 'password'; }
      if (passInput) { passInput.placeholder = '(deja vacío)'; passInput.required = false; passInput.value = ''; passInput.parentElement.style.display = 'none'; }
      if (help) help.innerHTML = 'Usa un <strong>token de GitHub (PAT)</strong> con permiso para editar el contenido del repositorio. El token se guarda en este navegador para administrar la tienda.';
    }
  }

  function bindEvents() {
    $('loginForm').addEventListener('submit', onLogin);
    $('logoutBtn').addEventListener('click', onLogout);
    $('newProductBtn').addEventListener('click', () => openProductForm());
    $('cancelProductBtn').addEventListener('click', closeProductForm);
    $('productForm').addEventListener('submit', onSaveProduct);
    $('productImage').addEventListener('change', onImagePreview);
    $('productImageUrl').addEventListener('input', onImageUrlPreview);
    $('adminSearch').addEventListener('input', debounce(renderProductsTable, 250));
    $('adminCategoryFilter').addEventListener('change', renderProductsTable);
    $('saveSettingsBtn').addEventListener('click', onSaveSettings);
  }

  function renderModeNotes(mode) {
    const loginNote = $('loginModeNote');
    const adminNote = $('adminModeNote');
    if (mode === 'github') {
      loginNote.innerHTML = '<strong>Modo GitHub:</strong> los productos/pedidos se guardan en <code>data/db.json</code> de tu repositorio. Para administrar, inicia sesión con un token de GitHub (PAT).';
      adminNote.innerHTML = '<strong>Modo GitHub:</strong> los cambios se guardan en tu repositorio GitHub y GitHub Pages los publica (puede tardar 1-2 minutos en verse en la tienda).';
    } else if (mode === 'firebase') {
      loginNote.innerHTML = '<strong>Modo Firebase:</strong> ingresa con el email y contraseña del usuario administrador creado en Firebase Authentication.';
      adminNote.innerHTML = '<strong>Modo Firebase:</strong> los cambios se guardan en Firestore/Storage y se reflejan en la tienda para todos los usuarios.';
    } else if (mode === 'supabase') {
      loginNote.innerHTML = '<strong>Modo Supabase:</strong> ingresa con el email y contraseña del usuario administrador creado en Supabase Auth.';
      adminNote.innerHTML = '<strong>Modo Supabase:</strong> los cambios se guardan en la base de datos y se reflejan en la tienda para todos los usuarios.';
    } else {
      loginNote.innerHTML = '<strong>Modo demo local:</strong> los datos se guardan solo en este navegador (localStorage). Configura GitHub/Firebase para producción.';
      adminNote.innerHTML = '<strong>Modo demo local:</strong> estás editando datos locales de este navegador. Para producción configura GitHub o Firebase.';
    }
  }

  // ---------- Auth ----------
  async function onLogin(e) {
    e.preventDefault();
    const email = $('loginEmail').value.trim();
    const password = $('loginPassword').value;
    const btn = $('loginBtn');
    try {
      btn.disabled = true; btn.textContent = 'Entrando...';
      await Store.signIn(email, password);
      showPanel();
      await loadAll();
      toast('Sesión iniciada.', 'success');
    } catch (err) {
      console.error(err);
      toast(err.message || 'No se pudo iniciar sesión.', 'error');
    } finally {
      btn.disabled = false; btn.textContent = 'Entrar';
    }
  }

  async function onLogout() {
    await Store.signOut();
    showLogin();
    toast('Sesión cerrada.', 'info');
  }

  function showLogin() {
    $('loginSection').style.display = 'block';
    $('adminPanel').style.display = 'none';
    $('logoutBtn').style.display = 'none';
  }

  function showPanel() {
    $('loginSection').style.display = 'none';
    $('adminPanel').style.display = 'block';
    $('logoutBtn').style.display = 'inline-flex';
  }

  // ---------- Load ----------
  async function loadCategories() {
    categories = await Store.getCategories();
  }

  function populateCategorySelects() {
    const sel = $('productCategory');
    sel.innerHTML = '<option value="">Selecciona una categoría...</option>' +
      categories.map(c => `<option value="${escapeAttr(c.id)}">${escapeHtml(c.name)}</option>`).join('');

    const filter = $('adminCategoryFilter');
    const current = filter.value;
    filter.innerHTML = '<option value="">Todas</option>' +
      categories.map(c => `<option value="${escapeAttr(c.id)}">${escapeHtml(c.name)}</option>`).join('');
    filter.value = current;
  }

  async function loadAll() {
    await loadSettings();
    await loadProducts();
    await loadOrders();
  }

  async function loadSettings() {
    try {
      const s = await Store.getSettings();
      $('settingStoreName').value = (s.store_name ?? CFG.STORE_NAME ?? '').toString().replace(/^"|"$/g, '');
      const fee = s.delivery_fee ?? CFG.DELIVERY_FEE ?? 0;
      $('settingDeliveryFee').value = Number(fee);
      $('settingWhatsapp').value = (s.whatsapp ?? CFG.WHATSAPP_NUMBER ?? '').toString().replace(/^"|"$/g, '');
      $('settingAdminPhone').value = (s.admin_phone ?? CFG.ADMIN_PHONE ?? '').toString().replace(/^"|"$/g, '');
      $('settingNotifyMethod').value = (s.notification_method ?? CFG.NOTIFY_METHOD ?? 'whatsapp').toString().replace(/^"|"$/g, '');
      $('storeName').textContent = ($('settingStoreName').value || CFG.STORE_NAME || 'PC Parts Store');
    } catch (e) {
      console.warn(e);
    }
  }

  async function onSaveSettings() {
    const btn = $('saveSettingsBtn');
    try {
      btn.disabled = true; btn.textContent = 'Guardando...';
      const name = $('settingStoreName').value.trim() || CFG.STORE_NAME;
      const fee = Number($('settingDeliveryFee').value || 0);
      const wa = $('settingWhatsapp').value.trim();
      const adminPhone = $('settingAdminPhone').value.trim();
      const notifyMethod = $('settingNotifyMethod').value;
      await Store.saveSetting('store_name', name);
      await Store.saveSetting('delivery_fee', fee);
      await Store.saveSetting('whatsapp', wa);
      await Store.saveSetting('admin_phone', adminPhone);
      await Store.saveSetting('notification_method', notifyMethod);
      $('storeName').textContent = name;
      toast('Ajustes guardados.', 'success');
    } catch (err) {
      console.error(err);
      toast('No se pudieron guardar los ajustes: ' + (err.message || err), 'error');
    } finally {
      btn.disabled = false; btn.textContent = 'Guardar ajustes';
    }
  }

  async function loadProducts() {
    products = await Store.getProducts({}); // todos, incluyendo inactivos
    renderProductsTable();
  }

  function renderProductsTable() {
    const tbody = $('productsTableBody');
    const q = $('adminSearch').value.trim().toLowerCase();
    const cat = $('adminCategoryFilter').value;
    let items = [...products];
    if (cat) items = items.filter(p => p.category_id === cat);
    if (q) {
      items = items.filter(p => [p.name, p.brand, p.description, p.generation, p.ram_type, p.socket].join(' ').toLowerCase().includes(q));
    }
    items.sort((a, b) => {
      // activos primero, luego recientes
      if (!!b.active !== !!a.active) return (b.active ? 1 : 0) - (a.active ? 1 : 0);
      return (b.created_at || '').localeCompare(a.created_at || '');
    });

    $('adminProductsCount').textContent = `${items.length} producto(s)`;

    if (!items.length) {
      tbody.innerHTML = '<tr><td colspan="7" style="padding:24px; color:#6a7b91;">No hay productos. Crea el primero con “+ Nuevo producto”.</td></tr>';
      return;
    }

    tbody.innerHTML = items.map(p => {
      const catObj = categories.find(c => c.id === p.category_id);
      const stock = Number(p.stock || 0);
      const stockBadge = stock <= 0
        ? '<span class="badge badge-red">Agotado</span>'
        : stock <= 2
          ? `<span class="badge" style="background:#fff8e6;color:#a06800;">${stock} (bajo)</span>`
          : `<span class="badge badge-green">${stock}</span>`;
      const compat = [p.generation, p.socket, p.ram_type].filter(Boolean).join(' · ') || '—';
      const active = p.active ? '<span class="badge badge-green">Activo</span>' : '<span class="badge badge-gray">Oculto</span>';
      const img = escapeAttr(p.image_url || placeholderImage(p));
      return `
        <tr>
          <td>
            <div class="table-product">
              <img class="table-thumb" src="${img}" alt="" onerror="this.style.display='none'" />
              <div>
                <div class="table-name">${escapeHtml(p.name)}</div>
                <div class="table-sub">${escapeHtml(p.brand || 'Sin marca')}</div>
              </div>
            </div>
          </td>
          <td>${escapeHtml(catObj ? catObj.name : p.category_id)}</td>
          <td><strong>${Store.money(p.price)}</strong></td>
          <td>${stockBadge}</td>
          <td style="max-width:220px;">${escapeHtml(compat)}</td>
          <td>${active}</td>
          <td>
            <div class="table-actions">
              <button class="btn btn-outline btn-sm" data-edit="${escapeAttr(p.id)}">Editar</button>
              <button class="btn btn-danger btn-sm" data-del="${escapeAttr(p.id)}">Eliminar</button>
            </div>
          </td>
        </tr>
      `;
    }).join('');

    tbody.querySelectorAll('[data-edit]').forEach(btn => btn.addEventListener('click', () => openProductForm(btn.dataset.edit)));
    tbody.querySelectorAll('[data-del]').forEach(btn => btn.addEventListener('click', () => onDeleteProduct(btn.dataset.del)));
  }

  function placeholderImage(p) {
    const label = encodeURIComponent((p.category_id || 'PC') + ' ' + (p.name || 'producto'));
    return `https://placehold.co/160x120/eef3f8/5f6f85?text=${label}`;
  }

  // ---------- Product form ----------
  function openProductForm(productId) {
    const p = productId ? products.find(x => x.id === productId) : null;
    $('productFormTitle').textContent = p ? 'Editar producto' : 'Nuevo producto';
    $('productFormMsg').textContent = '';
    $('productId').value = p ? p.id : '';
    $('productCategory').value = p ? p.category_id : '';
    $('productName').value = p ? p.name : '';
    $('productBrand').value = p ? (p.brand || '') : '';
    $('productPrice').value = p ? Number(p.price || 0) : '';
    $('productStock').value = p ? Number(p.stock || 0) : '';
    $('productGeneration').value = p ? (p.generation || '') : '';
    $('productSocket').value = p ? (p.socket || '') : '';
    $('productRamType').value = p ? (p.ram_type || '') : '';
    $('productSupportedRam').value = p ? (Array.isArray(p.supported_ram_types) ? p.supported_ram_types.join(', ') : (p.supported_ram_types || '')) : '';
    $('productSupportedSockets').value = p ? (Array.isArray(p.supported_sockets) ? p.supported_sockets.join(', ') : (p.supported_sockets || '')) : '';
    $('productDescription').value = p ? (p.description || '') : '';
    $('productImageUrl').value = p ? (p.image_url || '') : '';
    $('productImage').value = '';
    $('productActive').checked = p ? !!p.active : true;
    $('productImagePreview').src = p && p.image_url ? p.image_url : 'https://placehold.co/280x200/eef3f8/5f6f85?text=Imagen';

    $('productFormCard').style.display = 'block';
    $('productFormCard').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function closeProductForm() {
    $('productFormCard').style.display = 'none';
    $('productForm').reset();
    $('productId').value = '';
    $('productFormMsg').textContent = '';
  }

  function onImagePreview() {
    const file = $('productImage').files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => { $('productImagePreview').src = e.target.result; };
    reader.readAsDataURL(file);
  }

  function onImageUrlPreview() {
    const url = $('productImageUrl').value.trim();
    if (url) $('productImagePreview').src = url;
  }

  async function onSaveProduct(e) {
    e.preventDefault();
    const btn = $('saveProductBtn');
    const msg = $('productFormMsg');
    try {
      btn.disabled = true; btn.textContent = 'Guardando...';
      msg.textContent = '';

      const id = $('productId').value.trim();
      const category_id = $('productCategory').value;
      const name = $('productName').value.trim();
      const brand = $('productBrand').value.trim();
      const price = Number($('productPrice').value || 0);
      const stock = parseInt($('productStock').value || 0, 10);
      const generation = $('productGeneration').value.trim();
      const socket = $('productSocket').value.trim();
      const ram_type = $('productRamType').value;
      const supported_ram_types = $('productSupportedRam').value.split(',').map(s => s.trim()).filter(Boolean);
      const supported_sockets = $('productSupportedSockets').value.split(',').map(s => s.trim()).filter(Boolean);
      const description = $('productDescription').value.trim();
      const active = $('productActive').checked;
      let image_url = $('productImageUrl').value.trim();

      if (!category_id) { toast('Selecciona una categoría.', 'error'); return; }
      if (!name) { toast('El nombre es obligatorio.', 'error'); return; }

      // Subir imagen si hay archivo
      const file = $('productImage').files[0];
      if (file) {
        msg.textContent = 'Subiendo imagen...';
        image_url = await Store.uploadImage(file);
      }

      const payload = {
        ...(id ? { id } : {}),
        category_id, name, brand, price, stock, generation, socket, ram_type,
        supported_ram_types, supported_sockets, description, image_url, active
      };

      await Store.saveProduct(payload);
      toast(id ? 'Producto actualizado.' : 'Producto creado.', 'success');
      closeProductForm();
      await loadProducts();
    } catch (err) {
      console.error(err);
      toast('No se pudo guardar: ' + (err.message || err), 'error');
      msg.textContent = 'Error: ' + (err.message || err);
    } finally {
      btn.disabled = false; btn.textContent = 'Guardar producto';
    }
  }

  async function onDeleteProduct(id) {
    const p = products.find(x => x.id === id);
    if (!p) return;
    if (!confirm(`¿Eliminar "${p.name}"? Esta acción no se puede deshacer.`)) return;
    try {
      await Store.deleteProduct(id);
      toast('Producto eliminado.', 'success');
      await loadProducts();
    } catch (err) {
      console.error(err);
      toast('No se pudo eliminar: ' + (err.message || err), 'error');
    }
  }

  // ---------- Orders ----------
  let ordersCache = [];

  async function loadOrders() {
    try {
      ordersCache = await Store.getOrders() || [];
      renderOrders(ordersCache);
    } catch (e) {
      console.warn(e);
      $('ordersTableBody').innerHTML = '<tr><td colspan="7" style="padding:24px; color:#6a7b91;">No se pudieron cargar pedidos (o no hay pedidos).</td></tr>';
    }
  }

  function renderOrders(orders) {
    const tbody = $('ordersTableBody');
    if (!orders.length) {
      tbody.innerHTML = '<tr><td colspan="7" style="padding:24px; color:#6a7b91;">Aún no hay pedidos registrados.</td></tr>';
      return;
    }
    tbody.innerHTML = orders.map(o => {
      const date = o.created_at ? new Date(o.created_at).toLocaleString('es-EC', { dateStyle: 'short', timeStyle: 'short' }) : '-';
      const items = Array.isArray(o.items) ? o.items : [];
      const itemsText = items.map(i => `${i.qty}x ${i.name}`).join(', ');
      const delivery = o.delivery_method === 'delivery'
        ? `<span class="badge" style="background:#eef5ff;color:#245ea8;">Domicilio</span>`
        : `<span class="badge badge-gray">Retiro</span>`;
      const addr = o.customer_address ? `<div class="table-sub">${escapeHtml(o.customer_address)}</div>` : '';
      const status = (o.status || 'pendiente').toLowerCase();
      const statusBadge = status === 'aceptado'
        ? '<span class="badge badge-green">Aceptado</span>'
        : status === 'rechazado'
          ? '<span class="badge badge-red">Rechazado</span>'
          : '<span class="badge" style="background:#fff8e6;color:#a06800;">Pendiente</span>';

      const action = status === 'pendiente'
        ? `<div style="display:flex;gap:8px;flex-wrap:wrap;">
             <button class="btn btn-primary btn-sm" data-accept="${escapeAttr(o.id)}">Aceptar</button>
             <button class="btn btn-danger btn-sm" data-reject="${escapeAttr(o.id)}">Rechazar</button>
           </div>`
        : `<span class="form-help">${status === 'aceptado' ? 'Stock descontado' : '—'}</span>`;

      return `
        <tr>
          <td>${escapeHtml(date)}<div class="table-sub">${escapeHtml((o.id || '').slice(0, 8))}</div></td>
          <td>
            <div class="table-name">${escapeHtml(o.customer_name || '')}</div>
            <div class="table-sub">${escapeHtml(o.customer_phone || '')}</div>
          </td>
          <td>${delivery}${addr}</td>
          <td><strong>${Store.money(o.total)}</strong><div class="table-sub">Envío: ${Store.money(o.delivery_fee)}</div></td>
          <td style="max-width:320px;">${escapeHtml(itemsText || '-')}</td>
          <td>${statusBadge}</td>
          <td>${action}</td>
        </tr>
      `;
    }).join('');

    tbody.querySelectorAll('[data-accept]').forEach(btn => btn.addEventListener('click', () => onAcceptOrder(btn.dataset.accept)));
    tbody.querySelectorAll('[data-reject]').forEach(btn => btn.addEventListener('click', () => onRejectOrder(btn.dataset.reject)));
  }

  async function onAcceptOrder(orderId) {
    const order = ordersCache.find(o => o.id === orderId);
    if (!order) { toast('Pedido no encontrado.', 'error'); return; }
    if ((order.status || '').toLowerCase() === 'aceptado') { toast('Este pedido ya fue aceptado.', 'info'); return; }

    if (!confirm(`¿Aceptar el pedido de "${order.customer_name}"?\n\nSe descontará el stock de las piezas y se enviará un mensaje al cliente.`)) return;

    try {
      // 1) Descontar stock
      await Store.decrementStockForOrder(order.items || []);
      // 2) Marcar pedido como aceptado
      await Store.updateOrder(order.id, { status: 'aceptado' });
      toast('Pedido aceptado y stock actualizado.', 'success');

      // 3) Recargar datos
      await loadProducts();
      await loadOrders();

      // 4) Notificar al cliente por WhatsApp/SMS
      const customerPhone = String(order.customer_phone || '').replace(/\D/g, '');
      const notifyMethod = ($('settingNotifyMethod').value || 'whatsapp').toLowerCase();
      const msg = 'Pedido Aceptado, será contactado en breve por nuestro trabajador, espere ser contactado, gracias';
      if (customerPhone) {
        openNotifyLink(notifyMethod, customerPhone, msg);
      } else {
        // mostrar para copiar
        alert('Pedido aceptado. El cliente no tiene teléfono registrado. Mensaje a enviar:\n\n' + msg);
      }
    } catch (err) {
      console.error(err);
      toast('No se pudo aceptar el pedido: ' + (err.message || err), 'error');
    }
  }

  async function onRejectOrder(orderId) {
    const order = ordersCache.find(o => o.id === orderId);
    if (!order) return;
    if (!confirm(`¿Rechazar el pedido de "${order.customer_name}"?`)) return;
    try {
      await Store.updateOrder(order.id, { status: 'rechazado' });
      toast('Pedido rechazado.', 'info');
      await loadOrders();
    } catch (err) {
      console.error(err);
      toast('No se pudo rechazar: ' + (err.message || err), 'error');
    }
  }

  function openNotifyLink(method, phone, message) {
    const clean = String(phone || '').replace(/\D/g, '');
    if (!clean) return;
    const text = encodeURIComponent(message);
    const url = method === 'sms' ? `sms:+${clean}?&body=${text}` : `https://wa.me/${clean}?text=${text}`;
    window.open(url, '_blank');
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
})();
