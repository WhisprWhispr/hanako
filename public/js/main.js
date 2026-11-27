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

  // Load Menus from Database
  const loadMenusFromFirebase = () => {
    if (!db) {
      allMenuItems = [];
      renderMenus();
      return;
    }

    db.collection('menus').orderBy('createdAt', 'desc').onSnapshot((snapshot) => {
      allMenuItems = [];
      if (!snapshot.empty) {
        snapshot.forEach((doc) => {
          allMenuItems.push({ id: doc.id, ...doc.data() });
        });
      }
      renderMenus();
    }, (error) => {
      console.warn('Database note:', error);
      allMenuItems = [];
      renderMenus();
    });
  };

  // Helper ID Transaksi HNK (Prefix HNK- diikuti 3 huruf besar/kecil acak + 4 angka)
  const generateHnkTransactionId = () => {
    const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
    const lower = 'abcdefghjkmnpqrstuvwxyz';
    const allChars = upper + lower;
    const chars = [
      upper.charAt(Math.floor(Math.random() * upper.length)),
      lower.charAt(Math.floor(Math.random() * lower.length)),
      allChars.charAt(Math.floor(Math.random() * allChars.length))
    ];
    chars.sort(() => Math.random() - 0.5);
    const threeLetters = chars.join('');
    const digits = Math.floor(1000 + Math.random() * 9000);
    return `HNK-${threeLetters}${digits}`;
  };

  let activeOrderMeta = {};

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
    const txId = generateHnkTransactionId();

    activeOrderMeta = {
      txId,
      name,
      phone,
      orderType,
      notes,
      subtotal,
      serviceFee,
      total,
      items: [...cart]
    };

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
      const qrCodeUrl = paymentInfo.qrCodeUrl || '';

      // Simpan qrCodeUrl ke LocalStorage dan Firestore agar bisa dilanjutkan pembayarannya
      updateLocalOrderData(txId, { qrCodeUrl, amount: total });
      if (db) {
        db.collection('orders').doc(txId).update({
          qrCodeUrl: qrCodeUrl
        }).catch(e => console.warn('Update order qrCodeUrl:', e));
      }

      // Tutup checkout modal & Buka QRIS modal
      checkoutModal.classList.remove('active');
      showQrisModal(paymentInfo, txId, name, phone, orderType, total);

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
  const showQrisModal = (paymentInfo, txId, customerName, customerPhone, orderType, totalAmount) => {
    currentActiveTxId = txId;

    const qrisActiveView = document.getElementById('qrisActiveView');
    const qrisSuccessView = document.getElementById('qrisSuccessView');
    const qrisExpiredOverlay = document.getElementById('qrisExpiredOverlay');
    const qrisTimerBadge = document.getElementById('qrisTimerBadge');
    const qrisTxIdDisplay = document.getElementById('qrisTxIdDisplay');

    if (qrisActiveView) qrisActiveView.style.display = 'block';
    if (qrisSuccessView) qrisSuccessView.style.display = 'none';
    if (qrisExpiredOverlay) {
      qrisExpiredOverlay.classList.remove('active');
      qrisExpiredOverlay.style.setProperty('display', 'none', 'important');
    }
    if (qrisTimerBadge) {
      qrisTimerBadge.className = 'qris-countdown-badge';
      qrisTimerBadge.innerHTML = `<i class="fa-regular fa-clock"></i> <span>Selesaikan pembayaran dalam:</span> <strong id="qrisCountdown">60:00</strong>`;
    }

    if (qrisImage) qrisImage.src = paymentInfo.qrCodeUrl || '';
    if (qrisAmount) qrisAmount.textContent = paymentInfo.totalFormatted || formatRupiah(paymentInfo.amount || totalAmount);
    if (qrisTxIdDisplay) qrisTxIdDisplay.textContent = txId;

    // Start 1-hour (3600 seconds) countdown timer
    let timeLeft = 3600;
    if (activeCountdownTimer) clearInterval(activeCountdownTimer);
    activeCountdownTimer = setInterval(() => {
      timeLeft--;
      if (timeLeft <= 0) {
        clearInterval(activeCountdownTimer);
        handlePaymentExpired(txId);
      } else {
        const m = Math.floor(timeLeft / 60).toString().padStart(2, '0');
        const s = (timeLeft % 60).toString().padStart(2, '0');
        const countdownEl = document.getElementById('qrisCountdown');
        if (countdownEl) countdownEl.textContent = `${m}:${s}`;
      }
    }, 1000);

    if (qrisStatusPill) {
      qrisStatusPill.className = 'qris-status-box';
      qrisStatusPill.innerHTML = `
        <div class="spinner" style="width: 16px; height: 16px; border-width: 2px; margin: 0;"></div>
        <span id="qrisStatusText">Sistem sedang menunggu pembayaran Anda...</span>
      `;
    }

    // Reset status & tombol jika sebelumnya expired
    if (manualCheckStatusBtn) {
      manualCheckStatusBtn.style.display = 'flex';
      manualCheckStatusBtn.disabled = false;
      manualCheckStatusBtn.innerHTML = `<i class="fa-solid fa-arrows-rotate"></i> <span>Saya Sudah Bayar / Cek Status</span>`;
    }
    const qrisExpiredActions = document.getElementById('qrisExpiredActions');
    if (qrisExpiredActions) qrisExpiredActions.style.display = 'none';

    qrisModal.classList.add('active');
    document.body.style.overflow = 'hidden';
    qrisModal.scrollTop = 0;

    // Mulai Auto-Polling setiap 2.5 detik ke API Borderpay Status
    startPollingStatus(txId);
  };

  const handlePaymentExpired = (txId) => {
    stopPolling();

    // 1. Tampilkan overlay kedaluwarsa pada QR
    const qrisExpiredOverlay = document.getElementById('qrisExpiredOverlay');
    if (qrisExpiredOverlay) {
      qrisExpiredOverlay.classList.add('active');
      qrisExpiredOverlay.style.setProperty('display', 'flex', 'important');
    }

    // 2. Tandai badge timer
    const qrisTimerBadge = document.getElementById('qrisTimerBadge');
    if (qrisTimerBadge) {
      qrisTimerBadge.className = 'qris-countdown-badge expired';
      qrisTimerBadge.innerHTML = `<i class="fa-solid fa-triangle-exclamation"></i> <strong>Waktu 1 Jam Telah Habis (Kedaluwarsa)</strong>`;
    }

    // 3. Update status pill
    if (qrisStatusPill) {
      qrisStatusPill.className = 'qris-status-box';
      qrisStatusPill.innerHTML = `
        <div style="color: #f87171; display: flex; align-items: center; justify-content: center; gap: 8px;">
          <i class="fa-solid fa-ban"></i>
          <span>Kode QRIS telah kedaluwarsa. Silakan klik tombol di bawah untuk membuat QRIS baru.</span>
        </div>
      `;
    }

    // 4. Sembunyikan tombol cek status & tampilkan aksi pesan baru / QRIS baru
    if (manualCheckStatusBtn) manualCheckStatusBtn.style.display = 'none';
    const qrisExpiredActions = document.getElementById('qrisExpiredActions');
    if (qrisExpiredActions) qrisExpiredActions.style.display = 'flex';

    // 5. Update status di Firestore menjadi EXPIRED
    if (db) {
      db.collection('orders').doc(txId).update({
        status: 'EXPIRED',
        expiredAt: firebase.firestore.FieldValue.serverTimestamp()
      }).catch(e => console.warn('Update order expired:', e));
    }
    updateLocalOrderStatus(txId, 'EXPIRED');
  };

  // Tombol Buat QRIS Baru Sekarang (Saat Kedaluwarsa)
  const btnRenewQris = document.getElementById('btnRenewQris');
  if (btnRenewQris) {
    btnRenewQris.addEventListener('click', async () => {
      if (!activeOrderMeta || !activeOrderMeta.total) {
        qrisModal.classList.remove('active');
        document.body.style.overflow = '';
        window.location.hash = '#menu';
        return;
      }

      btnRenewQris.disabled = true;
      btnRenewQris.innerHTML = `<div class="spinner" style="width: 18px; height: 18px; border-width: 2px; display: inline-block;"></div> <span>Membuat QRIS Baru...</span>`;

      try {
        const newTxId = generateHnkTransactionId();
        const total = activeOrderMeta.total;
        const name = activeOrderMeta.name || 'Pelanggan Hanako';
        const phone = activeOrderMeta.phone || '-';
        const orderType = activeOrderMeta.orderType || 'Dine In';
        const notes = activeOrderMeta.notes || '';
        const items = activeOrderMeta.items || [];
        const subtotal = activeOrderMeta.subtotal || (total - SERVICE_FEE);

        // 1. Simpan pesanan baru ke Firestore
        if (db) {
          await db.collection('orders').doc(newTxId).set({
            transactionId: newTxId,
            customerName: name,
            customerPhone: phone,
            orderType: orderType,
            notes: notes,
            items: items,
            subtotal: subtotal,
            serviceFee: SERVICE_FEE,
            totalAmount: total,
            paymentMethod: 'QRIS',
            status: 'PENDING',
            createdAt: firebase.firestore.FieldValue.serverTimestamp(),
            updatedAt: firebase.firestore.FieldValue.serverTimestamp()
          });
        }

        // 2. Simpan referensi baru ke LocalStorage
        saveLocalOrder({
          transactionId: newTxId,
          customerName: name,
          customerPhone: phone,
          orderType: orderType,
          subtotal: subtotal,
          serviceFee: SERVICE_FEE,
          totalAmount: total,
          items: items,
          status: 'PENDING',
          createdAt: new Date().toISOString()
        });

        // 3. Request QRIS baru ke Borderpay API via Backend
        const qrisRes = await fetch('/api/payment/qris', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            amount: total,
            reference_id: newTxId,
            customer_name: name
          })
        });

        const qrisData = await qrisRes.json();
        if (!qrisData.success) {
          throw new Error(qrisData.error || qrisData.details?.message || 'Gagal membuat kode QRIS baru');
        }

        activeOrderMeta.txId = newTxId;
        const newQrCodeUrl = qrisData.data?.qrCodeUrl || '';
        updateLocalOrderData(newTxId, { qrCodeUrl: newQrCodeUrl, amount: total });
        if (db) {
          db.collection('orders').doc(newTxId).update({ qrCodeUrl: newQrCodeUrl }).catch(e => console.warn('Update new qrCodeUrl:', e));
        }

        // 4. Langsung tampilkan QRIS baru dengan countdown 1 jam baru
        showQrisModal(qrisData.data, newTxId, name, phone, orderType, total);

        Swal.fire({
          toast: true,
          position: 'top-end',
          icon: 'success',
          title: `Kode QRIS baru siap: ${newTxId}`,
          showConfirmButton: false,
          timer: 3000,
          background: '#201712',
          color: '#fbf6f0'
        });

      } catch (err) {
        Swal.fire({
          icon: 'error',
          title: 'Gagal Membuat QRIS Baru',
          text: err.message,
          background: '#201712',
          color: '#fbf6f0'
        });
      } finally {
        btnRenewQris.disabled = false;
        btnRenewQris.innerHTML = `<i class="fa-solid fa-qrcode"></i> <span>Buat QRIS Baru Sekarang</span>`;
      }
    });
  }

  // Tombol Pilih Menu Lain (Saat Kedaluwarsa)
  const btnNewOrderMenu = document.getElementById('btnNewOrderMenu');
  if (btnNewOrderMenu) {
    btnNewOrderMenu.addEventListener('click', () => {
      stopPolling();
      qrisModal.classList.remove('active');
      document.body.style.overflow = '';
      window.location.hash = '#menu';
    });
  }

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

  // Tombol Salin ID Transaksi di Halaman QRIS
  const setupCopyTransactionId = (btnId) => {
    const btn = document.getElementById(btnId);
    if (!btn) return;
    btn.addEventListener('click', async () => {
      if (!currentActiveTxId) return;
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) {
          await navigator.clipboard.writeText(currentActiveTxId);
        } else {
          const ta = document.createElement('textarea');
          ta.value = currentActiveTxId;
          document.body.appendChild(ta);
          ta.select();
          document.execCommand('copy');
          document.body.removeChild(ta);
        }
        btn.classList.add('copied');
        btn.innerHTML = `<i class="fa-solid fa-check"></i> <span>Tersalin!</span>`;
        setTimeout(() => {
          btn.classList.remove('copied');
          btn.innerHTML = `<i class="fa-regular fa-copy"></i> <span>Salin</span>`;
        }, 2200);
      } catch (err) {
        console.warn('Copy clipboard note:', err);
      }
    });
  };

  setupCopyTransactionId('btnCopyTxId');
  setupCopyTransactionId('btnCopySuccessTxId');

  // Tombol Pesan Menu Lain pada Tampilan Sukses
  const btnOrderAgain = document.getElementById('btnOrderAgain');
  if (btnOrderAgain) {
    btnOrderAgain.addEventListener('click', () => {
      qrisModal.classList.remove('active');
      document.body.style.overflow = '';
      window.location.hash = '#menu';
    });
  }

  // Manual Check Button (TETAP DI HALAMAN QRIS, JANGAN PERNAH KELUAR)
  if (manualCheckStatusBtn) {
    manualCheckStatusBtn.addEventListener('click', async () => {
      if (!currentActiveTxId) return;
      if (manualCheckStatusBtn.onclick) return; // sedang mode expired

      manualCheckStatusBtn.disabled = true;
      manualCheckStatusBtn.innerHTML = `<div class="spinner" style="width: 16px; height: 16px; border-width: 2px; display: inline-block;"></div> <span>Sedang Memverifikasi...</span>`;

      if (qrisStatusPill) {
        qrisStatusPill.innerHTML = `
          <div class="spinner" style="width: 16px; height: 16px; border-width: 2px; margin: 0;"></div>
          <span>Menghubungi gateway perbankan untuk cek pembayaran...</span>
        `;
      }

      try {
        const res = await fetch(`/api/payment/status/${currentActiveTxId}`);
        const result = await res.json();

        if (result.success && result.data && result.data.isPaid) {
          stopPolling();
          handlePaymentSuccess(currentActiveTxId);
        } else {
          // JANGAN KELUAR DARI HALAMAN! TETAP TAMPILKAN QRIS
          if (qrisStatusPill) {
            qrisStatusPill.innerHTML = `
              <div style="color: #f59e0b; display: flex; align-items: center; justify-content: center; gap: 8px;">
                <i class="fa-solid fa-clock-rotate-left"></i>
                <span>Pembayaran belum terdeteksi. Harap pastikan transfer QRIS Anda di aplikasi sudah selesai.</span>
              </div>
            `;
            qrisStatusPill.classList.remove('shake');
            void qrisStatusPill.offsetWidth; // trigger reflow
            qrisStatusPill.classList.add('shake');
          }
        }
      } catch (err) {
        if (qrisStatusPill) {
          qrisStatusPill.innerHTML = `
            <div style="color: #f87171; display: flex; align-items: center; justify-content: center; gap: 8px;">
              <i class="fa-solid fa-triangle-exclamation"></i>
              <span>Gagal cek status: ${err.message}. Silakan coba lagi.</span>
            </div>
          `;
        }
      } finally {
        manualCheckStatusBtn.disabled = false;
        manualCheckStatusBtn.innerHTML = `<i class="fa-solid fa-arrows-rotate"></i> <span>Saya Sudah Bayar / Cek Status</span>`;
      }
    });
  }

  // Handle Payment Success (LANGSUNG TAMPILKAN STRUK DI HALAMAN TANPA KELUAR)
  const handlePaymentSuccess = async (txId) => {
    stopPolling();

    // 1. Tampilkan Struk Sukses langsung di halaman yang sama
    const qrisActiveView = document.getElementById('qrisActiveView');
    const qrisSuccessView = document.getElementById('qrisSuccessView');
    const successTotalAmount = document.getElementById('successTotalAmount');
    const successTxIdDisplay = document.getElementById('successTxIdDisplay');
    const successCustomerName = document.getElementById('successCustomerName');
    const successOrderType = document.getElementById('successOrderType');
    const successPaidTime = document.getElementById('successPaidTime');

    if (qrisActiveView) qrisActiveView.style.display = 'none';
    if (qrisSuccessView) {
      qrisSuccessView.style.display = 'block';
      if (successTotalAmount) successTotalAmount.textContent = formatRupiah(activeOrderMeta.total || 0);
      if (successTxIdDisplay) successTxIdDisplay.textContent = txId;
      if (successCustomerName) successCustomerName.textContent = activeOrderMeta.name || '-';
      if (successOrderType) successOrderType.textContent = activeOrderMeta.orderType || 'Dine In (Makan di Tempat)';
      if (successPaidTime) successPaidTime.textContent = new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) + ' WIB';
    }

    // 2. Update status pesanan di Firestore ke PAID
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

    // 3. Update LocalStorage status ke PAID
    updateLocalOrderStatus(txId, 'PAID');

    // 4. Kosongkan keranjang belanja
    cart = [];
    updateCartBadge();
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
      const target = orders.find(o => (o.transactionId || o.id) === txId);
      if (target) {
        target.status = status;
        localStorage.setItem('hanako_orders', JSON.stringify(orders));
      }
    } catch (e) {
      console.warn('Local storage update error:', e);
    }
  };

  const updateLocalOrderData = (txId, fields) => {
    try {
      const orders = JSON.parse(localStorage.getItem('hanako_orders') || '[]');
      const target = orders.find(o => (o.transactionId || o.id) === txId);
      if (target) {
        Object.assign(target, fields);
        localStorage.setItem('hanako_orders', JSON.stringify(orders));
      }
    } catch (e) {
      console.warn('Local storage update fields error:', e);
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

  // Handle Pesan Ulang dari Riwayat Transaksi (jika ada)
  try {
    const reorderItemsStr = localStorage.getItem('hanako_reorder_items');
    if (reorderItemsStr) {
      const items = JSON.parse(reorderItemsStr);
      if (Array.isArray(items) && items.length > 0) {
        cart = items;
        updateCartBadge();
        localStorage.removeItem('hanako_reorder_items');
        setTimeout(() => {
          openCheckoutView();
        }, 400);
      }
    }
  } catch (e) {
    console.warn('Reorder items parse err:', e);
  }
});
