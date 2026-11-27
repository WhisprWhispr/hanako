// HANAKO KOPI - Main Frontend & QRIS Borderpay Integration

document.addEventListener('DOMContentLoaded', () => {
  let allMenuItems = [];
  let cart = []; // Array of { id, name, price, image, qty, notes }
  let currentCategory = 'all';
  let searchQuery = '';
  let activePollInterval = null;
  let activeCountdownTimer = null;
  let currentActiveTxId = null;

  const SERVICE_FEE = 6000; // Biaya layanan QRIS Borderpay Rp 6.000

  // DOM Elements
  const menuGrid = document.getElementById('menuGrid');
  const categoryTabs = document.getElementById('categoryTabs');
  const searchInput = document.getElementById('menuSearch');
  const openCartBtn = document.getElementById('openCartBtn');
  const cartCountBadge = document.getElementById('cartCountBadge');

  // Checkout Modal Elements
  const checkoutModal = document.getElementById('checkoutModal');
  const closeCheckoutBtn = document.getElementById('closeCheckoutBtn');
  const checkoutForm = document.getElementById('checkoutForm');
  const cartItemsList = document.getElementById('cartItemsList');
  const checkoutSubtotal = document.getElementById('checkoutSubtotal');
  const checkoutTotalAmount = document.getElementById('checkoutTotalAmount');
  const custNameInput = document.getElementById('custName');
  const custPhoneInput = document.getElementById('custPhone');
  const custOrderType = document.getElementById('custOrderType');
  const custNotesInput = document.getElementById('custNotes');
  const submitOrderBtn = document.getElementById('submitOrderBtn');

  // QRIS Modal Elements
  const qrisModal = document.getElementById('qrisModal');
  const closeQrisBtn = document.getElementById('closeQrisBtn');
  const qrisImage = document.getElementById('qrisImage');
  const qrisAmount = document.getElementById('qrisAmount');
  const qrisTxIdDisplay = document.getElementById('qrisTxIdDisplay');
  const qrisCountdown = document.getElementById('qrisCountdown');
  const manualCheckStatusBtn = document.getElementById('manualCheckStatusBtn');
  const qrisStatusPill = document.getElementById('qrisStatusPill');

  // Format Rupiah
  const formatRupiah = (num) => {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      minimumFractionDigits: 0
    }).format(num || 0);
  };

  // ==========================================
  // CART & ORDER MANAGEMENT
  // ==========================================
  const updateCartBadge = () => {
    const totalQty = cart.reduce((sum, item) => sum + item.qty, 0);
    if (cartCountBadge) {
      if (totalQty > 0) {
        cartCountBadge.textContent = totalQty;
        cartCountBadge.style.display = 'inline-block';
      } else {
        cartCountBadge.style.display = 'none';
      }
    }
  };

  const calculateSubtotal = () => {
    return cart.reduce((sum, item) => sum + (item.price * item.qty), 0);
  };

  const calculateTotal = () => {
    const sub = calculateSubtotal();
    return sub > 0 ? (sub + SERVICE_FEE) : 0;
  };

  const addToCart = (menuItem) => {
    const existing = cart.find(i => i.id === menuItem.id);
    if (existing) {
      existing.qty++;
    } else {
      cart.push({
        id: menuItem.id,
        name: menuItem.name,
        price: menuItem.price,
        image: menuItem.image || menuItem.imageUrl || '/images/logo.jpg',
        qty: 1
      });
    }
    updateCartBadge();

    Swal.fire({
      toast: true,
      position: 'top-end',
      icon: 'success',
      title: `${menuItem.name} ditambahkan!`,
      showConfirmButton: false,
      timer: 1800,
      background: '#201712',
      color: '#fbf6f0'
    });
  };

  const renderCartItems = () => {
    if (cart.length === 0) {
      cartItemsList.innerHTML = `
        <div style="text-align: center; padding: 24px; color: var(--text-muted);">
          <i class="fa-solid fa-mug-saucer" style="font-size: 2rem; color: var(--accent-gold); margin-bottom: 8px; display: block;"></i>
          Keranjang belanja Anda masih kosong. Silakan pilih menu kopi terlebih dahulu!
        </div>
      `;
      if (checkoutSubtotal) checkoutSubtotal.textContent = formatRupiah(0);
      if (checkoutTotalAmount) checkoutTotalAmount.textContent = formatRupiah(0);
      if (submitOrderBtn) submitOrderBtn.disabled = true;
      return;
    }

    if (submitOrderBtn) submitOrderBtn.disabled = false;
    const subtotal = calculateSubtotal();
    const total = subtotal + SERVICE_FEE;

    if (checkoutSubtotal) checkoutSubtotal.textContent = formatRupiah(subtotal);
    if (checkoutTotalAmount) checkoutTotalAmount.textContent = formatRupiah(total);

    cartItemsList.innerHTML = cart.map((item, idx) => `
      <div class="cart-item-row">
        <img src="${item.image}" alt="${item.name}" class="cart-item-img" onerror="this.src='/images/logo.jpg'">
        <div class="cart-item-info">
          <h5 class="cart-item-name">${item.name}</h5>
          <span class="cart-item-price">${formatRupiah(item.price)}</span>
        </div>
        <div class="cart-item-controls">
          <button type="button" class="btn-qty-minus" data-idx="${idx}">-</button>
          <span class="cart-qty-num">${item.qty}</span>
          <button type="button" class="btn-qty-plus" data-idx="${idx}">+</button>
          <button type="button" class="btn-cart-remove" data-idx="${idx}" title="Hapus"><i class="fa-solid fa-trash-can"></i></button>
        </div>
      </div>
    `).join('');

    // Attach qty click events
    document.querySelectorAll('.btn-qty-minus').forEach(btn => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.getAttribute('data-idx'));
        if (cart[idx].qty > 1) {
          cart[idx].qty--;
        } else {
          cart.splice(idx, 1);
        }
        updateCartBadge();
        renderCartItems();
      });
    });

    document.querySelectorAll('.btn-qty-plus').forEach(btn => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.getAttribute('data-idx'));
        cart[idx].qty++;
        updateCartBadge();
        renderCartItems();
      });
    });

    document.querySelectorAll('.btn-cart-remove').forEach(btn => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.getAttribute('data-idx'));
        cart.splice(idx, 1);
        updateCartBadge();
        renderCartItems();
      });
    });
  };

  // Open / Close Fullscreen Checkout
  const openCheckoutView = () => {
    renderCartItems();
    checkoutModal.classList.add('active');
    document.body.style.overflow = 'hidden';
    checkoutModal.scrollTop = 0;
  };

  const closeCheckoutView = () => {
    checkoutModal.classList.remove('active');
    document.body.style.overflow = '';
  };

  if (openCartBtn) {
    openCartBtn.addEventListener('click', openCheckoutView);
  }

  if (closeCheckoutBtn) {
    closeCheckoutBtn.addEventListener('click', closeCheckoutView);
  }

  const addMoreMenuBtn = document.getElementById('addMoreMenuBtn');
  if (addMoreMenuBtn) {
    addMoreMenuBtn.addEventListener('click', (e) => {
      e.preventDefault();
      closeCheckoutView();
      const menuSec = document.getElementById('menu');
      if (menuSec) menuSec.scrollIntoView({ behavior: 'smooth' });
    });
  }

  // ==========================================
  // RENDER MENU CARDS
  // ==========================================
  const renderMenus = () => {
    let filtered = allMenuItems.filter(item => {
      const matchCat = (currentCategory === 'all') || (item.category === currentCategory);
      const matchSearch = item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                          (item.description && item.description.toLowerCase().includes(searchQuery.toLowerCase()));
      return matchCat && matchSearch;
    });

    if (filtered.length === 0) {
      menuGrid.innerHTML = `
        <div class="empty-box">
          <i class="fa-solid fa-mug-saucer" style="font-size: 3rem; color: var(--accent-gold); margin-bottom: 16px;"></i>
          <h3>Menu Belum Tersedia</h3>
          <p style="margin-top: 8px;">Belum ada menu yang diunggah. Silakan tambahkan menu melalui Panel Admin.</p>
        </div>
      `;
      return;
    }

    menuGrid.innerHTML = filtered.map((item) => {
      const imgUrl = item.image || item.imageUrl || '/images/logo.jpg';
      
      let badgeHtml = '';
      if (!item.isAvailable && item.isAvailable !== undefined) {
        badgeHtml = `<span class="menu-badge out-of-stock">Habis</span>`;
      } else if (item.badge) {
        const badgeClass = item.badge.toLowerCase().includes('new') ? 'new' : '';
        badgeHtml = `<span class="menu-badge ${badgeClass}">${item.badge}</span>`;
      }

      return `
        <div class="menu-card">
          <div class="menu-img-wrap">
            <img src="${imgUrl}" alt="${item.name}" class="menu-img" loading="lazy" onerror="this.src='/images/logo.jpg'">
            ${badgeHtml}
          </div>
          <div class="menu-card-body">
            <span class="menu-card-category">${item.category || 'Spesial'}</span>
            <h3 class="menu-card-title">${item.name}</h3>
            <p class="menu-card-desc">${item.description || 'Cita rasa kopi istimewa khas Hanako Kopi.'}</p>
            <div class="menu-card-footer">
              <span class="menu-price">${formatRupiah(item.price || 0)}</span>
              ${item.isAvailable === false ? 
                `<span style="color: var(--text-dim); font-size: 0.85rem; font-weight: 600;">Stok Kosong</span>` :
                `<div style="display: flex; gap: 8px;">
                  <button type="button" class="btn-direct-order menu-order-btn" data-id="${item.id}" title="Tambah & Bayar via QRIS">
                    <i class="fa-solid fa-qrcode"></i> Pesan (QRIS)
                  </button>
                </div>`
              }
            </div>
          </div>
        </div>
      `;
    }).join('');

    // Attach Click Events on Menu Cards
    document.querySelectorAll('.btn-direct-order').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-id');
        const selected = allMenuItems.find(m => m.id === id);
        if (!selected) return;

        addToCart(selected);
        openCheckoutView();
      });
    });
  };

  // 1 Menu Utama Hanako Kopi (Foto Cloudinary Aktif)
  const defaultSampleMenu = [{
    id: 'hanako-menu-01',
    name: 'Kopi Susu Gula Aren Hanako',
    category: 'Signature',
    price: 18000,
    badge: 'Best Seller',
    description: 'Seduhan kopi espresso mantap berpadu susu murni segar dan gula aren murni, legit gurih khas angkringan malam.',
    image: 'https://res.cloudinary.com/j7mhc4ww/image/upload/v1795770924/hanako_menu/kopi_susu_hanako_special.jpg',
    imageUrl: 'https://res.cloudinary.com/j7mhc4ww/image/upload/v1795770924/hanako_menu/kopi_susu_hanako_special.jpg',
    imagePublicId: 'hanako_menu/kopi_susu_hanako_special',
    isAvailable: true
  }];

  // Load Menus from Database
  const loadMenusFromFirebase = () => {
    if (!db) {
      allMenuItems = [...defaultSampleMenu];
      renderMenus();
      return;
    }

    db.collection('menus').orderBy('createdAt', 'desc').onSnapshot((snapshot) => {
      allMenuItems = [];
      if (!snapshot.empty) {
        snapshot.forEach((doc) => {
          allMenuItems.push({ id: doc.id, ...doc.data() });
        });
      } else {
        allMenuItems = [...defaultSampleMenu];
      }
      renderMenus();
    }, (error) => {
      console.warn('Database note:', error);
      allMenuItems = [...defaultSampleMenu];
      renderMenus();
    });
  };

  // ==========================================
  // CHECKOUT SUBMISSION & BORDERPAY QRIS FLOW
  // ==========================================
  checkoutForm.addEventListener('submit', async (e) => {
    e.preventDefault();

    if (cart.length === 0) {
      Swal.fire({ icon: 'warning', title: 'Keranjang Kosong', text: 'Pilih minimal satu menu kopi terlebih dahulu!' });
      return;
    }

    const name = custNameInput.value.trim();
    const phone = custPhoneInput.value.trim();
    const orderType = custOrderType.value;
    const notes = custNotesInput.value.trim();
    const subtotal = calculateSubtotal();
    const serviceFee = SERVICE_FEE; // Rp 6.000
    const total = subtotal + serviceFee;
    const txId = `ORD-${Date.now()}`;

    submitOrderBtn.disabled = true;
    submitOrderBtn.innerHTML = `<div class="spinner" style="width: 18px; height: 18px; border-width: 2px; display: inline-block;"></div> Menyiapkan Kode QRIS...`;

    try {
      // 1. Simpan order ke Firestore (status PENDING)
      if (db) {
        await db.collection('orders').doc(txId).set({
          transactionId: txId,
          customerName: name,
          customerPhone: phone,
          orderType: orderType,
          notes: notes,
          items: cart,
          subtotal: subtotal,
          serviceFee: serviceFee,
          totalAmount: total,
          paymentMethod: 'QRIS',
          status: 'PENDING',
          createdAt: firebase.firestore.FieldValue.serverTimestamp(),
          updatedAt: firebase.firestore.FieldValue.serverTimestamp()
        });
      }

      // 2. Simpan referensi ke LocalStorage untuk fitur Riwayat Transaksi
      saveLocalOrder({
        transactionId: txId,
        customerName: name,
        customerPhone: phone,
        orderType: orderType,
        subtotal: subtotal,
        serviceFee: serviceFee,
        totalAmount: total,
        items: cart,
        status: 'PENDING',
        createdAt: new Date().toISOString()
      });

      // 3. Request QRIS ke Borderpay API via Backend (Nominal Total = Subtotal + Rp 6.000)
      const qrisRes = await fetch('/api/payment/qris', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amount: total,
          reference_id: txId,
          customer_name: name
        })
      });

      const qrisData = await qrisRes.json();

      if (!qrisData.success) {
        throw new Error(qrisData.error || qrisData.details?.message || 'Gagal membuat kode QRIS');
      }

      const paymentInfo = qrisData.data;

      // Tutup checkout modal & Buka QRIS modal
      checkoutModal.classList.remove('active');
      showQrisModal(paymentInfo, txId, name, phone);

    } catch (err) {
      console.error('Checkout Error:', err);
      Swal.fire({
        icon: 'error',
        title: 'Gagal Memproses Pembayaran',
        text: err.message,
        background: '#201712',
        color: '#fbf6f0'
      });
    } finally {
      submitOrderBtn.disabled = false;
      submitOrderBtn.innerHTML = `<i class="fa-solid fa-lock"></i> Bayar Sekarang via QRIS`;
    }
  });

  // ==========================================
  // QRIS MODAL & AUTO POLLING STATUS
  // ==========================================
  const showQrisModal = (paymentInfo, txId, customerName, customerPhone) => {
    currentActiveTxId = txId;

    qrisImage.src = paymentInfo.qrCodeUrl || '';
    qrisAmount.textContent = paymentInfo.totalFormatted || formatRupiah(paymentInfo.amount);
    qrisTxIdDisplay.textContent = txId;

    // Start 1-hour countdown timer
    let timeLeft = 60 * 60; // 3600 seconds
    if (activeCountdownTimer) clearInterval(activeCountdownTimer);
    activeCountdownTimer = setInterval(() => {
      timeLeft--;
      if (timeLeft <= 0) {
        clearInterval(activeCountdownTimer);
        qrisCountdown.textContent = '00:00 (Kedaluwarsa)';
        stopPolling();
      } else {
        const m = Math.floor(timeLeft / 60).toString().padStart(2, '0');
        const s = (timeLeft % 60).toString().padStart(2, '0');
        qrisCountdown.textContent = `${m}:${s}`;
      }
    }, 1000);

    qrisStatusPill.innerHTML = `
      <div class="spinner" style="width: 18px; height: 18px; border-width: 2px; margin: 0;"></div>
      <span>Menunggu pembayaran Anda...</span>
    `;

    qrisModal.classList.add('active');
    document.body.style.overflow = 'hidden';
    qrisModal.scrollTop = 0;

    // Mulai Auto-Polling setiap 2.5 detik ke API Borderpay Status
    startPollingStatus(txId);
  };

  const startPollingStatus = (txId) => {
    stopPolling();

    activePollInterval = setInterval(async () => {
      try {
        const res = await fetch(`/api/payment/status/${txId}`);
        const result = await res.json();

        if (result.success && result.data && result.data.isPaid) {
          stopPolling();
          handlePaymentSuccess(txId);
        }
      } catch (e) {
        console.warn('Polling error:', e);
      }
    }, 2500);
  };

  const stopPolling = () => {
    if (activePollInterval) {
      clearInterval(activePollInterval);
      activePollInterval = null;
    }
    if (activeCountdownTimer) {
      clearInterval(activeCountdownTimer);
      activeCountdownTimer = null;
    }
  };

  // Close QRIS Modal
  if (closeQrisBtn) {
    closeQrisBtn.addEventListener('click', () => {
      stopPolling();
      qrisModal.classList.remove('active');
      document.body.style.overflow = '';
    });
  }

  // Manual Check Button
  if (manualCheckStatusBtn) {
    manualCheckStatusBtn.addEventListener('click', async () => {
      if (!currentActiveTxId) return;

      manualCheckStatusBtn.disabled = true;
      manualCheckStatusBtn.innerHTML = `<div class="spinner" style="width: 16px; height: 16px; border-width: 2px; display: inline-block;"></div> Memeriksa...`;

      try {
        const res = await fetch(`/api/payment/status/${currentActiveTxId}`);
        const result = await res.json();

        if (result.success && result.data && result.data.isPaid) {
          stopPolling();
          handlePaymentSuccess(currentActiveTxId);
        } else {
          Swal.fire({
            icon: 'info',
            title: 'Belum Terdeteksi',
            text: 'Pembayaran belum masuk dari perbankan/e-wallet. Harap pastikan Anda sudah menyelesaikan transfer di aplikasi.',
            background: '#201712',
            color: '#fbf6f0'
          });
        }
      } catch (err) {
        Swal.fire({ icon: 'error', title: 'Gagal Cek Status', text: err.message });
      } finally {
        manualCheckStatusBtn.disabled = false;
        manualCheckStatusBtn.innerHTML = `<i class="fa-solid fa-arrows-rotate"></i> Saya Sudah Bayar / Cek Status`;
      }
    });
  }

  // Handle Payment Success
  const handlePaymentSuccess = async (txId) => {
    qrisModal.classList.remove('active');
    document.body.style.overflow = '';

    // Update Firestore to PAID
    if (db) {
      try {
        await db.collection('orders').doc(txId).update({
          status: 'PAID',
          paidAt: firebase.firestore.FieldValue.serverTimestamp()
        });
      } catch (e) {
        console.warn('Update Firestore status error:', e);
      }
    }

    // Update LocalStorage status
    updateLocalOrderStatus(txId, 'PAID');

    // Reset Cart
    cart = [];
    updateCartBadge();

    Swal.fire({
      icon: 'success',
      title: 'PEMBAYARAN QRIS BERHASIL!',
      html: `
        <div style="text-align: left; background: #17110c; padding: 16px; border-radius: 12px; border: 1px solid #453125; margin-top: 12px; font-size: 0.9rem;">
          <p style="margin-bottom: 6px;">ID Transaksi: <strong style="color: #e2a865;">${txId}</strong></p>
          <p style="margin-bottom: 6px;">Metode: <strong>QRIS (Lunas)</strong></p>
          <p style="margin-bottom: 6px;">Status: <span style="color: #34d399; font-weight: bold;">✔ Terkonfirmasi Otomatis</span></p>
          <hr style="border: 0; border-top: 1px dashed #453125; margin: 12px 0;">
          <p style="font-size: 0.85rem; color: #bdaaa0;">Pesanan Anda sedang dipersiapkan oleh barista Hanako Kopi. Terima kasih atas pesanan Anda!</p>
        </div>
      `,
      confirmButtonText: '<i class="fa-solid fa-clock-rotate-left"></i> Buka Riwayat Transaksi',
      showCancelButton: true,
      cancelButtonText: 'Tutup',
      confirmButtonColor: '#dfa86c',
      cancelButtonColor: '#453125',
      background: '#201712',
      color: '#fbf6f0'
    }).then((res) => {
      if (res.isConfirmed) {
        window.location.href = '/riwayat';
      }
    });
  };

  // Local Storage Order Caching
  const saveLocalOrder = (order) => {
    try {
      const orders = JSON.parse(localStorage.getItem('hanako_orders') || '[]');
      orders.unshift(order);
      localStorage.setItem('hanako_orders', JSON.stringify(orders.slice(0, 30)));
    } catch (e) {
      console.warn('Local storage save error:', e);
    }
  };

  const updateLocalOrderStatus = (txId, status) => {
    try {
      const orders = JSON.parse(localStorage.getItem('hanako_orders') || '[]');
      const target = orders.find(o => o.transactionId === txId);
      if (target) {
        target.status = status;
        localStorage.setItem('hanako_orders', JSON.stringify(orders));
      }
    } catch (e) {
      console.warn('Local storage update error:', e);
    }
  };

  // Event: Category Filters
  if (categoryTabs) {
    categoryTabs.addEventListener('click', (e) => {
      const btn = e.target.closest('.category-btn');
      if (!btn) return;

      document.querySelectorAll('.category-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');

      currentCategory = btn.getAttribute('data-category');
      renderMenus();
    });
  }

  // Event: Search Input
  if (searchInput) {
    searchInput.addEventListener('input', (e) => {
      searchQuery = e.target.value.trim();
      renderMenus();
    });
  }

  // Initial Execution
  loadMenusFromFirebase();

  // =======================================================
  // AUTO-REFRESH KONTROL (GAYA BAPAS MEDAN NODE)
  // =======================================================
  const WEB_STORAGE_KEY = 'hanako_web_refresh_mode';
  let webRefreshTimer = null;
  let webCountdownTimer = null;
  let webRemainingSeconds = 1;
  let isWebUpdating = false;

  function getWebStoredMode() {
    return localStorage.getItem(WEB_STORAGE_KEY) || '1s';
  }

  function setWebStoredMode(val) {
    localStorage.setItem(WEB_STORAGE_KEY, val);
  }

  function updateWebStatusDisplay(mode, paused = false) {
    const pulseDot = document.getElementById('webRefreshPulseDot');
    const statusText = document.getElementById('webRefreshStatusText');
    const badge = document.getElementById('webRefreshCounterBadge');

    if (paused) {
      if (pulseDot) pulseDot.className = 'refresh-pulse-dot paused';
      if (statusText) statusText.innerHTML = '<span style="color:#b45309;"><i class="fa-solid fa-circle-pause"></i> Dijeda (Form Checkout Aktif)</span>';
      return;
    }

    if (mode === '1s') {
      if (pulseDot) pulseDot.className = 'refresh-pulse-dot';
      if (statusText) statusText.innerHTML = 'Pembaruan Menu: <strong style="color:#10b981;">1 Detik (Real-Time)</strong>';
      if (badge) badge.innerText = `${webRemainingSeconds}s`;
    } else if (mode === '5m') {
      if (pulseDot) pulseDot.className = 'refresh-pulse-dot';
      if (statusText) statusText.innerHTML = 'Pembaruan Menu: <strong style="color:#38bdf8;">5 Menit (Santai)</strong>';
      const mins = Math.floor(webRemainingSeconds / 60);
      const secs = webRemainingSeconds % 60;
      if (badge) badge.innerText = `${mins}m ${secs < 10 ? '0' : ''}${secs}s`;
    } else {
      if (pulseDot) pulseDot.className = 'refresh-pulse-dot paused';
      if (statusText) statusText.innerHTML = 'Pembaruan Menu: <strong style="color:#94a3b8;">Manual / Jeda</strong>';
      if (badge) badge.innerText = 'OFF';
    }
  }

  function updateWebLastTimeLabel() {
    const textEl = document.getElementById('webRefreshLastTimeText');
    if (textEl) {
      const now = new Date();
      textEl.innerText = now.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit', timeZone: 'Asia/Jakarta' }) + ' WIB';
    }
  }

  function performWebSeamlessUpdate(isManual = false) {
    if (isWebUpdating) return;
    
    // Check if checkout modal is open
    const isCheckoutActive = checkoutModal && checkoutModal.classList.contains('active');
    if (!isManual && isCheckoutActive) {
      updateWebStatusDisplay(getWebStoredMode(), true);
      return;
    }

    isWebUpdating = true;
    const pulseDot = document.getElementById('webRefreshPulseDot');
    const btnRefresh = document.getElementById('btnWebManualRefresh');
    if (pulseDot) pulseDot.classList.add('updating');
    if (btnRefresh) btnRefresh.classList.add('loading');

    try {
      loadMenusFromFirebase();
      updateWebLastTimeLabel();
    } catch (e) {
      console.warn('Web update note:', e);
    } finally {
      setTimeout(() => {
        isWebUpdating = false;
        if (pulseDot) pulseDot.classList.remove('updating');
        if (btnRefresh) btnRefresh.classList.remove('loading');
        updateWebStatusDisplay(getWebStoredMode(), false);
      }, 400);
    }
  }

  function startWebTimers() {
    if (webRefreshTimer) clearInterval(webRefreshTimer);
    if (webCountdownTimer) clearInterval(webCountdownTimer);

    const mode = getWebStoredMode();
    if (mode === 'manual') {
      webRemainingSeconds = 0;
      updateWebStatusDisplay('manual');
      return;
    }

    const intervalSeconds = mode === '1s' ? 1 : 300;
    webRemainingSeconds = intervalSeconds;
    updateWebStatusDisplay(mode);

    webCountdownTimer = setInterval(() => {
      if (mode === '1s') {
        webRemainingSeconds = 1;
        updateWebStatusDisplay('1s');
      } else {
        webRemainingSeconds--;
        if (webRemainingSeconds <= 0) {
          webRemainingSeconds = intervalSeconds;
        }
        updateWebStatusDisplay('5m');
      }
    }, 1000);

    webRefreshTimer = setInterval(() => {
      performWebSeamlessUpdate(false);
    }, intervalSeconds * 1000);
  }

  window.changeWebRefreshMode = function(val) {
    setWebStoredMode(val);
    startWebTimers();
  };

  window.triggerWebManualRefresh = function() {
    performWebSeamlessUpdate(true);
  };

  // Init Web Refresh Panel
  const currentWebMode = getWebStoredMode();
  const selectWebRefreshEl = document.getElementById('webRefreshModeSelect');
  if (selectWebRefreshEl) selectWebRefreshEl.value = currentWebMode;
  updateWebLastTimeLabel();
  startWebTimers();
});
