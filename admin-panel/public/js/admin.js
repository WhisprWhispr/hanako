// HANAKO KOPI - Admin Panel Script

document.addEventListener('DOMContentLoaded', () => {
  // Elements
  const authSection = document.getElementById('authSection');
  const dashboardSection = document.getElementById('dashboardSection');
  const loginForm = document.getElementById('loginForm');
  const loginEmail = document.getElementById('loginEmail');
  const loginPassword = document.getElementById('loginPassword');
  const loginBtn = document.getElementById('loginBtn');
  const authAlert = document.getElementById('authAlert');
  const logoutBtn = document.getElementById('logoutBtn');
  const userEmailDisplay = document.getElementById('userEmailDisplay');

  // Admin Manager Elements
  const openAdminManagerBtn = document.getElementById('openAdminManagerBtn');
  const closeAdminManagerBtn = document.getElementById('closeAdminManagerBtn');
  const adminManagerModal = document.getElementById('adminManagerModal');
  const newAdminForm = document.getElementById('newAdminForm');
  const newAdminEmail = document.getElementById('newAdminEmail');
  const newAdminPassword = document.getElementById('newAdminPassword');
  const newAdminConfirmPassword = document.getElementById('newAdminConfirmPassword');
  const saveNewAdminBtn = document.getElementById('saveNewAdminBtn');
  const adminCountBadge = document.getElementById('adminCountBadge');
  const adminListTableBody = document.getElementById('adminListTableBody');

  // Dashboard & Table
  const adminTableBody = document.getElementById('adminTableBody');
  const adminSearchInput = document.getElementById('adminSearchInput');
  const statTotalMenu = document.getElementById('statTotalMenu');
  const statActiveMenu = document.getElementById('statActiveMenu');
  const statOutOfStock = document.getElementById('statOutOfStock');
  const statTotalOrders = document.getElementById('statTotalOrders');
  const statPaidOrders = document.getElementById('statPaidOrders');
  const ordersTableBody = document.getElementById('ordersTableBody');
  const adminOrderSearch = document.getElementById('adminOrderSearch');

  let currentOrdersList = [];

  // Modal & Form
  const menuModal = document.getElementById('menuModal');
  const openAddModalBtn = document.getElementById('openAddModalBtn');
  const closeModalBtn = document.getElementById('closeModalBtn');
  const cancelModalBtn = document.getElementById('cancelModalBtn');
  const menuForm = document.getElementById('menuForm');
  const modalTitle = document.getElementById('modalTitle');
  const modalAlert = document.getElementById('modalAlert');
  const saveMenuBtn = document.getElementById('saveMenuBtn');

  // Form Fields
  const menuDocId = document.getElementById('menuDocId');
  const menuName = document.getElementById('menuName');
  const menuCategory = document.getElementById('menuCategory');
  const menuPrice = document.getElementById('menuPrice');
  const menuBadge = document.getElementById('menuBadge');
  const menuDesc = document.getElementById('menuDesc');
  const menuAvailable = document.getElementById('menuAvailable');
  const existingImageUrl = document.getElementById('existingImageUrl');
  const existingImagePublicId = document.getElementById('existingImagePublicId');

  // File Upload Elements
  const dropzone = document.getElementById('dropzone');
  const fileInput = document.getElementById('fileInput');
  const imagePreviewBox = document.getElementById('imagePreviewBox');
  const imagePreview = document.getElementById('imagePreview');
  const removeImgBtn = document.getElementById('removeImgBtn');
  const uploadProgress = document.getElementById('uploadProgress');

  let currentAdminMenus = [];
  let selectedFile = null;

  // Format Rupiah
  const formatRupiah = (num) => {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      minimumFractionDigits: 0
    }).format(num || 0);
  };

  // Alert Helpers
  const showAlert = (container, message, type = 'error') => {
    container.textContent = message;
    container.className = `alert alert-${type}`;
    container.style.display = 'block';
    setTimeout(() => {
      container.style.display = 'none';
    }, 6000);
  };

  // Handle Login Submit (Hanya login, pendaftaran admin hanya ada di dalam dashboard)
  loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = loginEmail.value.trim();
    const password = loginPassword.value;

    if (!auth) {
      showAlert(authAlert, 'Layanan autentikasi belum terhubung.');
      return;
    }

    loginBtn.disabled = true;
    loginBtn.innerHTML = `<div class="spinner" style="width: 18px; height: 18px; border-width: 2px; display: inline-block;"></div> Memproses...`;

    try {
      await auth.signInWithEmailAndPassword(email, password);
    } catch (err) {
      console.error('Auth Error:', err);
      let errorMsg = 'Gagal masuk: ' + err.message;
      if (err.code === 'auth/user-not-found' || err.code === 'auth/wrong-password' || err.code === 'auth/invalid-credential') {
        errorMsg = 'Email atau kata sandi tidak cocok dengan akun administrator terdaftar.';
      } else if (err.code === 'auth/weak-password') {
        errorMsg = 'Kata sandi minimal 6 karakter.';
      }
      showAlert(authAlert, errorMsg, 'error');
    } finally {
      loginBtn.disabled = false;
      loginBtn.innerHTML = `<i class="fa-solid fa-right-to-bracket"></i> Masuk ke Panel Admin`;
    }
  });

  // Handle Logout
  if (logoutBtn) {
    logoutBtn.addEventListener('click', async () => {
      if (auth) {
        await auth.signOut();
      }
    });
  }

  // Auth State Listener
  if (auth) {
    auth.onAuthStateChanged((user) => {
      if (user) {
        authSection.style.display = 'none';
        dashboardSection.style.display = 'block';
        userEmailDisplay.textContent = user.email;

        const navWebUtamaBtn = document.getElementById('navWebUtamaBtn');
        if (navWebUtamaBtn) {
          if (window.location.port === '5000') {
            navWebUtamaBtn.href = `http://${window.location.hostname}:3000`;
          } else {
            navWebUtamaBtn.href = '/';
          }
        }

        // Catat admin aktif ke database koleksi 'admins'
        if (db) {
          db.collection('admins').doc(user.email).set({
            email: user.email,
            role: 'Administrator',
            lastLogin: firebase.firestore.FieldValue.serverTimestamp()
          }, { merge: true }).catch(err => console.warn('Sync admin doc:', err));
        }

        initFirestoreListener();
        initOrdersListener();
        initAdminsListener();
        initWithdrawalsListener();
      } else {
        authSection.style.display = 'flex';
        dashboardSection.style.display = 'none';
      }
    });
  }

  // ==================== FIRESTORE & MENU MANAGEMENT ====================
  let unsubscribeFirestore = null;

  const initFirestoreListener = () => {
    if (!db) return;
    if (unsubscribeFirestore) unsubscribeFirestore();

    unsubscribeFirestore = db.collection('menus')
      .orderBy('createdAt', 'desc')
      .onSnapshot((snapshot) => {
        currentAdminMenus = [];
        let activeCount = 0;
        let outCount = 0;

        snapshot.forEach((doc) => {
          const item = { id: doc.id, ...doc.data() };
          currentAdminMenus.push(item);
          if (item.isAvailable === false) {
            outCount++;
          } else {
            activeCount++;
          }
        });

        // Update stats
        statTotalMenu.textContent = currentAdminMenus.length;
        statActiveMenu.textContent = activeCount;
        statOutOfStock.textContent = outCount;

        renderAdminTable(currentAdminMenus);
      }, (error) => {
        console.warn('Database note:', error);
        currentAdminMenus = [];
        statTotalMenu.textContent = 0;
        statActiveMenu.textContent = 0;
        statOutOfStock.textContent = 0;
        renderAdminTable(currentAdminMenus);
      });
  };

  // Render Table
  const renderAdminTable = (items) => {
    const q = adminSearchInput ? adminSearchInput.value.toLowerCase().trim() : '';
    const filtered = items.filter(item => {
      return item.name.toLowerCase().includes(q) ||
             (item.category && item.category.toLowerCase().includes(q));
    });

    if (filtered.length === 0) {
      adminTableBody.innerHTML = `
        <tr>
          <td colspan="7" style="text-align: center; padding: 40px; color: var(--text-muted);">
            <i class="fa-solid fa-inbox" style="font-size: 2.5rem; color: var(--accent-gold); margin-bottom: 12px; display: block;"></i>
            Belum ada menu yang tersimpan. Klik <strong>+ Tambah Menu</strong> untuk mulai mengunggah!
          </td>
        </tr>
      `;
      return;
    }

    adminTableBody.innerHTML = filtered.map(item => {
      const img = item.imageUrl || '/images/logo.jpg';
      const isAvailable = item.isAvailable !== false;
      const statusBadge = isAvailable ? 
        `<span class="status-badge status-available"><i class="fa-solid fa-check"></i> Tersedia</span>` :
        `<span class="status-badge status-empty"><i class="fa-solid fa-xmark"></i> Habis</span>`;

      const badgeDisplay = item.badge ? 
        `<span style="background: rgba(226, 168, 101, 0.15); color: var(--accent-gold); padding: 2px 10px; border-radius: 12px; font-size: 0.76rem; font-weight: 600;">${item.badge}</span>` :
        `<span style="color: var(--text-dim);">-</span>`;

      return `
        <tr>
          <td>
            <img src="${img}" alt="${item.name}" class="table-thumb" onerror="this.src='/images/logo.jpg'">
          </td>
          <td>
            <strong style="color: #fff; font-size: 0.96rem;">${item.name}</strong>
            <p style="color: var(--text-muted); font-size: 0.8rem; margin-top: 2px; max-width: 260px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
              ${item.description || '-'}
            </p>
          </td>
          <td><span style="color: var(--accent-gold); font-weight: 500;">${item.category || '-'}</span></td>
          <td style="font-weight: 700; color: #fff;">${formatRupiah(item.price)}</td>
          <td>${badgeDisplay}</td>
          <td>
            <button type="button" class="btn-toggle-status" data-id="${item.id}" data-status="${isAvailable}" style="background: transparent; border: none; cursor: pointer;" title="Klik untuk ubah status">
              ${statusBadge}
            </button>
          </td>
          <td style="text-align: right;">
            <div style="display: inline-flex; gap: 8px;">
              <button class="btn btn-outline btn-edit" data-id="${item.id}" style="padding: 6px 12px; font-size: 0.8rem;" title="Edit Menu">
                <i class="fa-solid fa-pen-to-square"></i>
              </button>
              <button class="btn btn-outline btn-delete" data-id="${item.id}" data-publicid="${item.imagePublicId || ''}" style="padding: 6px 12px; font-size: 0.8rem; border-color: rgba(239, 68, 68, 0.4); color: #f87171;" title="Hapus Menu">
                <i class="fa-solid fa-trash"></i>
              </button>
            </div>
          </td>
        </tr>
      `;
    }).join('');

    // Attach row events
    attachRowActions();
  };

  // ==========================================
  // PERMANENT DELETE HANDLERS (SWEETALERT2)
  // ==========================================
  let isProcessingDelete = false;

  const handleDeleteMenu = async (id, publicId) => {
    if (!id || isProcessingDelete) return;
    isProcessingDelete = true;
    try {
      const res = await Swal.fire({
        title: 'Hapus Menu Ini?',
        text: 'Menu akan dihapus permanen dari Cloud Database Firestore.',
        icon: 'warning',
        showCancelButton: true,
        confirmButtonText: 'Ya, Hapus Permanen',
        cancelButtonText: 'Batal',
        confirmButtonColor: '#ef4444',
        cancelButtonColor: '#4b5563'
      });

      if (res.isConfirmed) {
        if (db) {
          await db.collection('menus').doc(id).delete();
        }
        if (publicId) {
          fetch('/api/upload', {
            method: 'DELETE',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ public_id: publicId })
          }).catch(e => console.warn('Gagal menghapus foto Cloudinary:', e));
        }
        Swal.fire({
          icon: 'success',
          title: 'Berhasil Dihapus!',
          text: 'Menu berhasil dihapus permanen dari database.',
          timer: 1500,
          showConfirmButton: false
        });
      }
    } catch (err) {
      console.error('Error delete menu:', err);
      Swal.fire({
        icon: 'error',
        title: 'Gagal Menghapus',
        text: err.message || 'Terjadi kesalahan sistem saat menghapus menu.',
        confirmButtonColor: '#dfa86c'
      });
    } finally {
      isProcessingDelete = false;
    }
  };

  const handleDeleteOrder = async (id) => {
    if (!id || isProcessingDelete) return;
    isProcessingDelete = true;
    try {
      const res = await Swal.fire({
        title: 'Hapus Pesanan Ini?',
        text: 'Data transaksi pesanan ini akan dihapus permanen dari database.',
        icon: 'warning',
        showCancelButton: true,
        confirmButtonText: 'Ya, Hapus Permanen',
        cancelButtonText: 'Batal',
        confirmButtonColor: '#ef4444',
        cancelButtonColor: '#4b5563'
      });

      if (res.isConfirmed) {
        if (db) {
          await db.collection('orders').doc(id).delete();
        }
        Swal.fire({
          icon: 'success',
          title: 'Pesanan Dihapus!',
          text: 'Data pesanan berhasil dihapus permanen.',
          timer: 1500,
          showConfirmButton: false
        });
      }
    } catch (err) {
      console.error('Error delete order:', err);
      Swal.fire({
        icon: 'error',
        title: 'Gagal Menghapus',
        text: err.message || 'Terjadi kesalahan sistem saat menghapus pesanan.',
        confirmButtonColor: '#dfa86c'
      });
    } finally {
      isProcessingDelete = false;
    }
  };

  const handleDeleteWithdrawal = async (id) => {
    if (!id || isProcessingDelete) return;
    isProcessingDelete = true;
    try {
      const res = await Swal.fire({
        title: 'Hapus Riwayat Penarikan?',
        text: 'Data riwayat penarikan ini akan dihapus permanen dari sistem.',
        icon: 'warning',
        showCancelButton: true,
        confirmButtonText: 'Ya, Hapus Permanen',
        cancelButtonText: 'Batal',
        confirmButtonColor: '#ef4444',
        cancelButtonColor: '#4b5563'
      });

      if (res.isConfirmed) {
        if (db) {
          await db.collection('withdrawals').doc(id).delete();
        }
        Swal.fire({
          icon: 'success',
          title: 'Riwayat Dihapus!',
          text: 'Data penarikan berhasil dihapus permanen.',
          timer: 1500,
          showConfirmButton: false
        });
      }
    } catch (err) {
      console.error('Error delete withdrawal:', err);
      Swal.fire({
        icon: 'error',
        title: 'Gagal Menghapus',
        text: err.message || 'Terjadi kesalahan sistem saat menghapus penarikan.',
        confirmButtonColor: '#dfa86c'
      });
    } finally {
      isProcessingDelete = false;
    }
  };

  window.handleDeleteMenu = handleDeleteMenu;
  window.handleDeleteOrder = handleDeleteOrder;
  window.handleDeleteWithdrawal = handleDeleteWithdrawal;

  // Row Event Handlers
  const attachRowActions = () => {
    // Toggle Status
    document.querySelectorAll('.btn-toggle-status').forEach(btn => {
      btn.addEventListener('click', async () => {
        const id = btn.getAttribute('data-id');
        const current = btn.getAttribute('data-status') === 'true';
        try {
          await db.collection('menus').doc(id).update({
            isAvailable: !current,
            updatedAt: firebase.firestore.FieldValue.serverTimestamp()
          });
        } catch (err) {
          alert('Gagal mengubah status: ' + err.message);
        }
      });
    });

    // Edit Menu
    document.querySelectorAll('.btn-edit').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-id');
        const item = currentAdminMenus.find(m => m.id === id);
        if (!item) return;

        modalTitle.textContent = 'Edit Menu Hanako Kopi';
        menuDocId.value = item.id;
        menuName.value = item.name || '';
        menuCategory.value = item.category || 'Signature';
        menuPrice.value = item.price || 0;
        menuBadge.value = item.badge || '';
        menuDesc.value = item.description || '';
        menuAvailable.value = item.isAvailable !== false ? 'true' : 'false';

        existingImageUrl.value = item.imageUrl || '';
        existingImagePublicId.value = item.imagePublicId || '';

        if (item.imageUrl) {
          imagePreview.src = item.imageUrl;
          imagePreviewBox.style.display = 'block';
        } else {
          imagePreviewBox.style.display = 'none';
        }

        selectedFile = null;
        fileInput.value = '';
        menuModal.classList.add('active');
      });
    });

    // Delete Menu
    document.querySelectorAll('.btn-delete').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        const id = btn.getAttribute('data-id');
        const publicId = btn.getAttribute('data-publicid');
        handleDeleteMenu(id, publicId);
      });
    });
  };

  // Search Filter
  if (adminSearchInput) {
    adminSearchInput.addEventListener('input', () => {
      renderAdminTable(currentAdminMenus);
    });
  }

  // ==================== FIRESTORE ORDERS (QRIS BORDERPAY) ====================
  let unsubscribeOrders = null;

  const initOrdersListener = () => {
    if (!db) return;
    if (unsubscribeOrders) unsubscribeOrders();

    unsubscribeOrders = db.collection('orders')
      .orderBy('createdAt', 'desc')
      .onSnapshot((snapshot) => {
        currentOrdersList = [];
        let paidCount = 0;
        let realRev = 0;

        snapshot.forEach((doc) => {
          const order = { id: doc.id, ...doc.data() };
          currentOrdersList.push(order);
          if (order.status === 'PAID') {
            paidCount++;
            realRev += Number(order.totalAmount || order.total || order.amount || 0);
          }
        });

        currentRealRevenue = realRev;
        if (typeof updateFinancialCards === 'function') updateFinancialCards();

        if (statTotalOrders) statTotalOrders.textContent = currentOrdersList.length;
        if (statPaidOrders) statPaidOrders.textContent = paidCount;

        renderOrdersTable(currentOrdersList);
      }, (error) => {
        console.warn('Orders listener error:', error);
      });
  };

  const renderOrdersTable = (orders) => {
    if (!ordersTableBody) return;
    const q = adminOrderSearch ? adminOrderSearch.value.toLowerCase().trim() : '';
    const filtered = orders.filter(o => {
      const matchTx = (o.transactionId || o.id || '').toLowerCase().includes(q);
      const matchName = (o.customerName || '').toLowerCase().includes(q);
      const matchPhone = (o.customerPhone || '').toLowerCase().includes(q);
      return matchTx || matchName || matchPhone;
    });

    if (filtered.length === 0) {
      ordersTableBody.innerHTML = `
        <tr>
          <td colspan="7" style="text-align: center; padding: 30px; color: var(--text-muted);">
            Belum ada pesanan masuk.
          </td>
        </tr>
      `;
      return;
    }

    ordersTableBody.innerHTML = filtered.map(order => {
      const isPaid = order.status === 'PAID';
      const isExpired = order.status === 'EXPIRED';
      let statusBadge = '';
      if (isPaid) {
        statusBadge = `<span class="status-badge status-available"><i class="fa-solid fa-check"></i> LUNAS (QRIS)</span>`;
      } else if (isExpired) {
        statusBadge = `<span class="status-badge status-empty" style="color: #f87171; border-color: rgba(239,68,68,0.4);"><i class="fa-solid fa-clock-rotate-left"></i> EXPIRED</span>`;
      } else {
        statusBadge = `<span class="status-badge status-empty"><i class="fa-solid fa-clock"></i> PENDING</span>`;
      }

      const itemsSummary = (order.items || []).map(i => `${i.name} (x${i.qty})`).join(', ');

      let dateStr = '-';
      if (order.createdAt) {
        let d = order.createdAt;
        if (order.createdAt.toDate) d = order.createdAt.toDate();
        else if (typeof order.createdAt === 'string') d = new Date(order.createdAt);
        dateStr = d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }) + ' WIB';
      }

      const txId = order.transactionId || order.id;

      return `
        <tr>
          <td>
            <div style="display: flex; align-items: center; gap: 6px;">
              <strong style="color: var(--accent-gold); font-size: 0.88rem; font-family: monospace;">${txId}</strong>
              <button type="button" class="btn-copy-admin-tx" data-txid="${txId}" title="Salin ID Transaksi" style="background: rgba(226, 168, 101, 0.15); border: 1px solid rgba(226, 168, 101, 0.35); color: var(--accent-gold-light); font-size: 0.7rem; padding: 2px 6px; border-radius: 4px; cursor: pointer;">
                <i class="fa-regular fa-copy"></i>
              </button>
            </div>
          </td>
          <td style="font-size: 0.82rem; color: var(--text-muted);">${dateStr}</td>
          <td>
            <strong style="color: #fff; font-size: 0.92rem;">${order.customerName || '-'}</strong>
            <span style="display: block; font-size: 0.78rem; color: var(--text-dim);">${order.customerPhone || '-'} (${order.orderType || 'Dine In'})</span>
          </td>
          <td style="max-width: 200px; font-size: 0.85rem; color: var(--text-muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap;">
            ${itemsSummary}
          </td>
          <td style="font-weight: 700; color: #fff;">${formatRupiah(order.totalAmount)}</td>
          <td>${statusBadge}</td>
          <td style="text-align: right;">
            <div style="display: inline-flex; gap: 6px;">
              ${!isPaid ? `
                <button class="btn btn-outline btn-mark-paid" data-id="${order.id}" style="padding: 5px 10px; font-size: 0.78rem; border-color: rgba(16,185,129,0.4); color: #34d399;" title="Tandai Lunas">
                  <i class="fa-solid fa-check"></i>
                </button>
              ` : ''}
              <button class="btn btn-outline btn-delete-order" data-id="${order.id}" style="padding: 5px 10px; font-size: 0.78rem; border-color: rgba(239,68,68,0.4); color: #f87171;" title="Hapus Pesanan">
                <i class="fa-solid fa-trash"></i>
              </button>
            </div>
          </td>
        </tr>
      `;
    }).join('');

    // Attach Action Listeners for Orders
    document.querySelectorAll('.btn-copy-admin-tx').forEach(btn => {
      btn.addEventListener('click', async (e) => {
        e.stopPropagation();
        const txId = btn.getAttribute('data-txid');
        if (!txId) return;
        try {
          if (navigator.clipboard && navigator.clipboard.writeText) {
            await navigator.clipboard.writeText(txId);
          } else {
            const ta = document.createElement('textarea');
            ta.value = txId;
            ta.style.position = 'fixed';
            ta.style.opacity = '0';
            document.body.appendChild(ta);
            ta.select();
            document.execCommand('copy');
            document.body.removeChild(ta);
          }
          btn.innerHTML = `<i class="fa-solid fa-check" style="color: #34d399;"></i>`;
          setTimeout(() => {
            btn.innerHTML = `<i class="fa-regular fa-copy"></i>`;
          }, 1800);
        } catch (err) {
          console.warn('Copy err:', err);
        }
      });
    });
    document.querySelectorAll('.btn-mark-paid').forEach(btn => {
      btn.addEventListener('click', async () => {
        const id = btn.getAttribute('data-id');
        try {
          await db.collection('orders').doc(id).update({
            status: 'PAID',
            updatedAt: firebase.firestore.FieldValue.serverTimestamp()
          });
        } catch (e) {
          alert('Gagal update status: ' + e.message);
        }
      });
    });

    document.querySelectorAll('.btn-delete-order').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        const id = btn.getAttribute('data-id');
        handleDeleteOrder(id);
      });
    });
  };

  if (adminOrderSearch) {
    adminOrderSearch.addEventListener('input', () => {
      renderOrdersTable(currentOrdersList);
    });
  }

  // ==================== MODAL & UPLOAD LOGIC ====================
  // Open Add Modal
  if (openAddModalBtn) {
    openAddModalBtn.addEventListener('click', () => {
      modalTitle.textContent = 'Tambah Menu Baru';
      menuForm.reset();
      menuDocId.value = '';
      existingImageUrl.value = '';
      existingImagePublicId.value = '';
      selectedFile = null;
      imagePreview.src = '';
      imagePreviewBox.style.display = 'none';
      menuModal.classList.add('active');
    });
  }

  // Close Modal
  const closeModal = () => {
    menuModal.classList.remove('active');
    menuForm.reset();
    selectedFile = null;
  };

  if (closeModalBtn) closeModalBtn.addEventListener('click', closeModal);
  if (cancelModalBtn) cancelModalBtn.addEventListener('click', closeModal);

  // File Dropzone Interaction
  if (dropzone) {
    dropzone.addEventListener('click', () => fileInput.click());

    dropzone.addEventListener('dragover', (e) => {
      e.preventDefault();
      dropzone.classList.add('dragover');
    });

    dropzone.addEventListener('dragleave', () => {
      dropzone.classList.remove('dragover');
    });

    dropzone.addEventListener('drop', (e) => {
      e.preventDefault();
      dropzone.classList.remove('dragover');
      if (e.dataTransfer.files && e.dataTransfer.files[0]) {
        handleFileSelect(e.dataTransfer.files[0]);
      }
    });
  }

  if (fileInput) {
    fileInput.addEventListener('change', (e) => {
      if (e.target.files && e.target.files[0]) {
        handleFileSelect(e.target.files[0]);
      }
    });
  }

  const handleFileSelect = (file) => {
    if (!file.type.startsWith('image/')) {
      alert('Harap pilih file gambar!');
      return;
    }
    selectedFile = file;
    const reader = new FileReader();
    reader.onload = (e) => {
      imagePreview.src = e.target.result;
      imagePreviewBox.style.display = 'block';
    };
    reader.readAsDataURL(file);
  };

  if (removeImgBtn) {
    removeImgBtn.addEventListener('click', () => {
      selectedFile = null;
      fileInput.value = '';
      imagePreview.src = '';
      imagePreviewBox.style.display = 'none';
      existingImageUrl.value = '';
      existingImagePublicId.value = '';
    });
  }

  // Save Menu Form Submit (Upload to Cloudinary + Save to Firestore)
  menuForm.addEventListener('submit', async (e) => {
    e.preventDefault();

    const name = menuName.value.trim();
    const category = menuCategory.value;
    const price = Number(menuPrice.value);
    const badge = menuBadge.value;
    const description = menuDesc.value.trim();
    const isAvailable = menuAvailable.value === 'true';
    const docId = menuDocId.value;

    let finalImageUrl = existingImageUrl.value || '/images/logo.jpg';
    let finalPublicId = existingImagePublicId.value || '';

    saveMenuBtn.disabled = true;
    saveMenuBtn.innerHTML = `<div class="spinner" style="width: 18px; height: 18px; border-width: 2px; display: inline-block;"></div> Menyimpan...`;

    try {
      // Step 1: If a new image was chosen, upload to Node.js backend -> Cloudinary
      if (selectedFile) {
        uploadProgress.style.display = 'block';
        const formData = new FormData();
        formData.append('image', selectedFile);

        const uploadRes = await fetch('/api/upload', {
          method: 'POST',
          body: formData
        });

        const uploadData = await uploadRes.json();
        uploadProgress.style.display = 'none';

        if (!uploadData.success) {
          throw new Error(uploadData.message || 'Gagal mengunggah gambar ke Cloudinary');
        }

        finalImageUrl = uploadData.data.url;
        finalPublicId = uploadData.data.public_id;
      }

      // Step 2: Save to Firestore
      const menuPayload = {
        name,
        category,
        price,
        badge,
        description,
        isAvailable,
        imageUrl: finalImageUrl,
        imagePublicId: finalPublicId,
        updatedAt: firebase.firestore.FieldValue.serverTimestamp()
      };

      if (docId) {
        // Update existing document
        await db.collection('menus').doc(docId).update(menuPayload);
      } else {
        // Create new document
        menuPayload.createdAt = firebase.firestore.FieldValue.serverTimestamp();
        await db.collection('menus').add(menuPayload);
      }

      closeModal();
    } catch (err) {
      console.error('Error saat menyimpan menu:', err);
      showAlert(modalAlert, 'Gagal menyimpan: ' + err.message, 'error');
    } finally {
      saveMenuBtn.disabled = false;
      saveMenuBtn.innerHTML = `<i class="fa-solid fa-floppy-disk"></i> Simpan Menu`;
      uploadProgress.style.display = 'none';
    }
  });

  // ==========================================
  // KELOLA & TAMBAH ADMINISTRATOR (DI DALAM DASHBOARD)
  // ==========================================
  if (openAdminManagerBtn) {
    openAdminManagerBtn.addEventListener('click', () => {
      adminManagerModal.classList.add('active');
    });
  }

  if (closeAdminManagerBtn) {
    closeAdminManagerBtn.addEventListener('click', () => {
      adminManagerModal.classList.remove('active');
    });
  }

  if (adminManagerModal) {
    adminManagerModal.addEventListener('click', (e) => {
      if (e.target === adminManagerModal) {
        adminManagerModal.classList.remove('active');
      }
    });
  }

  // Realtime listener daftar akun administrator
  const initAdminsListener = () => {
    if (!db) return;
    db.collection('admins').onSnapshot((snap) => {
      if (adminCountBadge) adminCountBadge.textContent = `${snap.size} Akun`;
      if (snap.empty) {
        adminListTableBody.innerHTML = `
          <tr>
            <td colspan="3" style="text-align: center; padding: 20px; color: var(--text-muted);">
              Belum ada data admin tersimpan.
            </td>
          </tr>
        `;
        return;
      }

      let rows = [];
      snap.forEach((doc) => {
        const data = doc.data();
        const isCurrent = (auth.currentUser && auth.currentUser.email === data.email);
        rows.push(`
          <tr>
            <td>
              <strong style="color: #fff;">${data.email}</strong>
              ${isCurrent ? '<span style="font-size: 0.72rem; color: var(--accent-gold); margin-left: 6px; font-weight: 600;">(Anda)</span>' : ''}
            </td>
            <td>
              <span style="color: var(--accent-gold-light); font-size: 0.8rem;">${data.role || 'Administrator'}</span>
            </td>
            <td style="text-align: right;">
              <span style="background: rgba(52, 211, 153, 0.15); color: #34d399; font-size: 0.75rem; font-weight: 700; padding: 3px 10px; border-radius: 12px;">Aktif</span>
            </td>
          </tr>
        `);
      });
      adminListTableBody.innerHTML = rows.join('');
    }, (err) => {
      console.warn('Error loading admins list:', err);
    });
  };

  // Submit Tambah Administrator Baru
  if (newAdminForm) {
    newAdminForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const email = newAdminEmail.value.trim();
      const pass = newAdminPassword.value;
      const confirmPass = newAdminConfirmPassword.value;

      if (pass !== confirmPass) {
        Swal.fire({
          icon: 'warning',
          title: 'Kata Sandi Berbeda',
          text: 'Konfirmasi kata sandi tidak cocok dengan kata sandi baru!',
          background: '#201712',
          color: '#fbf6f0'
        });
        return;
      }

      if (pass.length < 6) {
        Swal.fire({
          icon: 'warning',
          title: 'Kata Sandi Terlalu Pendek',
          text: 'Kata sandi minimal 6 karakter!',
          background: '#201712',
          color: '#fbf6f0'
        });
        return;
      }

      saveNewAdminBtn.disabled = true;
      saveNewAdminBtn.innerHTML = `<div class="spinner" style="width: 16px; height: 16px; border-width: 2px; display: inline-block;"></div> Mendaftarkan Administrator...`;

      try {
        // Gunakan Secondary App instance agar sesi login admin saat ini TIDAK ter-logout
        const secondaryAppName = 'SecondaryApp_' + Date.now();
        const secondaryApp = firebase.initializeApp(firebaseConfig, secondaryAppName);
        await secondaryApp.auth().createUserWithEmailAndPassword(email, pass);
        await secondaryApp.auth().signOut();
        await secondaryApp.delete();

        // Simpan ke database koleksi 'admins'
        if (db) {
          await db.collection('admins').doc(email).set({
            email: email,
            role: 'Administrator',
            createdAt: firebase.firestore.FieldValue.serverTimestamp(),
            createdBy: auth.currentUser ? auth.currentUser.email : 'Admin'
          });
        }

        Swal.fire({
          icon: 'success',
          title: 'Administrator Berhasil Ditambahkan!',
          html: `
            <div style="text-align: left; background: #17110c; padding: 14px; border-radius: 10px; border: 1px solid #453125; font-size: 0.9rem; margin-top: 8px;">
              <p style="margin-bottom: 4px;">Email Admin: <strong style="color: #e2a865;">${email}</strong></p>
              <p style="margin-bottom: 4px;">Status: <span style="color: #34d399; font-weight: bold;">✔ Aktif & Siap Digunakan</span></p>
              <p style="font-size: 0.8rem; color: #bdaaa0; margin: 0;">Admin baru sekarang sudah dapat login ke panel admin dengan email dan kata sandi tersebut.</p>
            </div>
          `,
          background: '#201712',
          color: '#fbf6f0',
          confirmButtonColor: '#dfa86c'
        });

        newAdminForm.reset();
      } catch (err) {
        console.error('Error saat menambah admin:', err);
        let msg = err.message;
        if (err.code === 'auth/email-already-in-use') {
          msg = 'Email ini sudah terdaftar sebagai administrator!';
        } else if (err.code === 'auth/invalid-email') {
          msg = 'Format alamat email tidak valid!';
        } else if (err.code === 'auth/weak-password') {
          msg = 'Kata sandi minimal 6 karakter!';
        }
        Swal.fire({
          icon: 'error',
          title: 'Gagal Menambah Administrator',
          text: msg,
          background: '#201712',
          color: '#fbf6f0'
        });
      } finally {
        saveNewAdminBtn.disabled = false;
        saveNewAdminBtn.innerHTML = `<i class="fa-solid fa-user-check"></i> Daftarkan Administrator Baru`;
      }
    });
  }

  // ==================== AUTO-REFRESH (GAYA BAPAS MEDAN NODE) ====================
  const STORAGE_KEY = 'hanako_admin_refresh_mode';
  let refreshTimer = null;
  let countdownTimer = null;
  let remainingSeconds = 1;
  let isUpdating = false;

  function getStoredMode() {
    return localStorage.getItem(STORAGE_KEY) || '1s';
  }

  function setStoredMode(val) {
    localStorage.setItem(STORAGE_KEY, val);
  }

  function isUserBusy() {
    const openModal = document.querySelector('.modal-overlay.active');
    if (openModal) return true;

    const active = document.activeElement;
    if (active && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA' || active.tagName === 'SELECT')) {
      if (active.id !== 'adminRefreshModeSelect') {
        return true;
      }
    }
    return false;
  }

  function updateStatusDisplay(mode, paused = false) {
    const pulseDot = document.getElementById('refreshPulseDot');
    const statusText = document.getElementById('refreshStatusText');
    const badge = document.getElementById('refreshCounterBadge');

    if (paused) {
      if (pulseDot) pulseDot.className = 'refresh-pulse-dot paused';
      if (statusText) statusText.innerHTML = '<span style="color:#b45309;"><i class="fa-solid fa-circle-pause"></i> Dijeda (Form Aktif)</span>';
      return;
    }

    if (mode === '1s') {
      if (pulseDot) pulseDot.className = 'refresh-pulse-dot';
      if (statusText) statusText.innerHTML = 'Mode: <strong style="color:#10b981;">1 Detik (Real-Time)</strong>';
      if (badge) badge.innerText = `${remainingSeconds}s`;
    } else if (mode === '5m') {
      if (pulseDot) pulseDot.className = 'refresh-pulse-dot';
      if (statusText) statusText.innerHTML = 'Mode: <strong style="color:#38bdf8;">5 Menit (Santai)</strong>';
      const mins = Math.floor(remainingSeconds / 60);
      const secs = remainingSeconds % 60;
      if (badge) badge.innerText = `${mins}m ${secs < 10 ? '0' : ''}${secs}s`;
    } else {
      if (pulseDot) pulseDot.className = 'refresh-pulse-dot paused';
      if (statusText) statusText.innerHTML = 'Mode: <strong style="color:#94a3b8;">Manual / Jeda</strong>';
      if (badge) badge.innerText = 'OFF';
    }
  }

  function updateLastTimeLabel() {
    const textEl = document.getElementById('refreshLastTimeText');
    if (textEl) {
      const now = new Date();
      textEl.innerText = now.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit', timeZone: 'Asia/Jakarta' }) + ' WIB';
    }
  }

  async function performSeamlessUpdate(isManual = false) {
    if (isUpdating) return;
    if (!isManual && isUserBusy()) {
      updateStatusDisplay(getStoredMode(), true);
      return;
    }

    isUpdating = true;
    const pulseDot = document.getElementById('refreshPulseDot');
    const btnRefresh = document.getElementById('btnManualRefresh');
    if (pulseDot) pulseDot.classList.add('updating');
    if (btnRefresh) btnRefresh.classList.add('loading');

    try {
      if (db) {
        initFirestoreListener();
        initOrdersListener();
        initWithdrawalsListener();
      }
      updateLastTimeLabel();
    } catch (err) {
      console.warn('Seamless background update note:', err);
    } finally {
      setTimeout(() => {
        isUpdating = false;
        if (pulseDot) pulseDot.classList.remove('updating');
        if (btnRefresh) btnRefresh.classList.remove('loading');
        updateStatusDisplay(getStoredMode(), false);
      }, 400);
    }
  }

  function startTimers() {
    if (refreshTimer) clearInterval(refreshTimer);
    if (countdownTimer) clearInterval(countdownTimer);

    const mode = getStoredMode();
    if (mode === 'manual') {
      remainingSeconds = 0;
      updateStatusDisplay('manual');
      return;
    }

    const intervalSeconds = mode === '1s' ? 1 : 300;
    remainingSeconds = intervalSeconds;
    updateStatusDisplay(mode);

    countdownTimer = setInterval(() => {
      if (mode === '1s') {
        remainingSeconds = 1;
        updateStatusDisplay('1s');
      } else {
        remainingSeconds--;
        if (remainingSeconds <= 0) {
          remainingSeconds = intervalSeconds;
        }
        updateStatusDisplay('5m');
      }
    }, 1000);

    refreshTimer = setInterval(() => {
      performSeamlessUpdate(false);
    }, intervalSeconds * 1000);
  }

  window.changeAdminRefreshMode = function(val) {
    setStoredMode(val);
    startTimers();
  };

  window.triggerManualRefresh = function() {
    performSeamlessUpdate(true);
  };

  // Inisialisasi Refresh Panel Admin
  const currentMode = getStoredMode();
  const selectRefreshEl = document.getElementById('adminRefreshModeSelect');
  if (selectRefreshEl) selectRefreshEl.value = currentMode;
  updateLastTimeLabel();
  startTimers();

  // ==================== FINANCIAL & WITHDRAWALS (10 BANK) ====================
  let totalWithdrawnAmount = 0;
  let currentWithdrawalsList = [];
  let unsubscribeWithdrawals = null;

  window.updateFinancialCards = () => {
    const availableBalance = Math.max(0, currentRealRevenue - totalWithdrawnAmount);

    const statRealRevenue = document.getElementById('statRealRevenue');
    const statAvailableBalance = document.getElementById('statAvailableBalance');
    const statTotalWithdrawn = document.getElementById('statTotalWithdrawn');
    const modalAvailableBalance = document.getElementById('modalAvailableBalance');

    if (statRealRevenue) statRealRevenue.textContent = formatRupiah(currentRealRevenue);
    if (statAvailableBalance) statAvailableBalance.textContent = formatRupiah(availableBalance);
    if (statTotalWithdrawn) statTotalWithdrawn.textContent = formatRupiah(totalWithdrawnAmount);
    if (modalAvailableBalance) modalAvailableBalance.textContent = formatRupiah(availableBalance);
  };

  window.initWithdrawalsListener = () => {
    if (!db) return;
    if (unsubscribeWithdrawals) unsubscribeWithdrawals();

    unsubscribeWithdrawals = db.collection('withdrawals')
      .orderBy('createdAt', 'desc')
      .onSnapshot((snapshot) => {
        currentWithdrawalsList = [];
        totalWithdrawnAmount = 0;

        snapshot.forEach((doc) => {
          const wd = { id: doc.id, ...doc.data() };
          currentWithdrawalsList.push(wd);
          totalWithdrawnAmount += Number(wd.amount || 0);
        });

        updateFinancialCards();
        renderWithdrawalsTable(currentWithdrawalsList);
      }, (err) => {
        console.warn('Withdrawals listener error:', err);
      });
  };

  const renderWithdrawalsTable = (list) => {
    const tbody = document.getElementById('withdrawalsTableBody');
    if (!tbody) return;

    if (list.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="9" style="text-align: center; padding: 26px; color: var(--text-muted);">
            Belum ada permohonan penarikan dana. Klik tombol <strong>Tarik Saldo (10 Bank)</strong> untuk mengajukan!
          </td>
        </tr>
      `;
      return;
    }

    tbody.innerHTML = list.map(wd => {
      const isDone = (wd.status || '').includes('SELESAI');
      const badgeClass = isDone ? 'status-available' : 'status-empty';
      const badgeIcon = isDone ? 'fa-circle-check' : 'fa-clock';
      const badgeText = isDone ? 'SELESAI (Dana Cair)' : (wd.status || 'DIPROSES (Maks 7 Hari)');

      let dateStr = '-';
      if (wd.createdAt) {
        let d = wd.createdAt;
        if (wd.createdAt.toDate) d = wd.createdAt.toDate();
        else if (typeof d === 'string' || typeof d === 'number') d = new Date(d);
        if (d instanceof Date && !isNaN(d)) {
          dateStr = d.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) + ' WIB';
        }
      }

      return `
        <tr>
          <td><strong style="color: var(--accent-gold);">${wd.withdrawId || wd.id}</strong></td>
          <td style="color: var(--text-muted); font-size: 0.8rem;">${dateStr}</td>
          <td><strong style="color: #fff;">${wd.bankName || '-'}</strong></td>
          <td><span style="font-family: monospace; color: var(--accent-gold-light);">${wd.accountNumber || '-'}</span></td>
          <td style="color: #fff;">${wd.accountName || '-'}</td>
          <td><strong style="color: #10b981; font-size: 0.95rem;">${formatRupiah(wd.amount)}</strong></td>
          <td><span style="color: #f59e0b; font-size: 0.8rem;"><i class="fa-solid fa-clock"></i> Maks 7 Hari Kerja</span></td>
          <td>
            <span class="status-badge ${badgeClass}">
              <i class="fa-solid ${badgeIcon}"></i> ${badgeText}
            </span>
          </td>
          <td style="text-align: right;">
            <div style="display: inline-flex; gap: 6px;">
              ${!isDone ? `
                <button type="button" class="btn btn-outline btn-mark-wd-done" data-id="${wd.id}" style="padding: 5px 10px; font-size: 0.75rem; border-color: rgba(16,185,129,0.5); color: #34d399;" title="Tandai Sudah Ditransfer / Selesai">
                  <i class="fa-solid fa-check"></i> Selesai
                </button>
              ` : ''}
              <button type="button" class="btn btn-outline btn-delete-wd" data-id="${wd.id}" style="padding: 5px 10px; font-size: 0.75rem; border-color: rgba(239,68,68,0.4); color: #f87171;" title="Hapus Riwayat Penarikan">
                <i class="fa-solid fa-trash"></i>
              </button>
            </div>
          </td>
        </tr>
      `;
    }).join('');

    // Attach event listeners for withdrawals table
    document.querySelectorAll('.btn-mark-wd-done').forEach(btn => {
      btn.addEventListener('click', async () => {
        const id = btn.getAttribute('data-id');
        try {
          await db.collection('withdrawals').doc(id).update({
            status: 'SELESAI (Dana Cair)',
            completedAt: firebase.firestore.FieldValue.serverTimestamp()
          });
          Swal.fire({ icon: 'success', title: 'Berhasil!', text: 'Status penarikan diubah menjadi SELESAI (Dana Cair).', confirmButtonColor: '#dfa86c' });
        } catch (e) {
          alert('Gagal update status: ' + e.message);
        }
      });
    });

    document.querySelectorAll('.btn-delete-wd').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.preventDefault();
        const id = btn.getAttribute('data-id');
        handleDeleteWithdrawal(id);
      });
    });
  };

  // Withdraw Modal & Form Handlers
  const withdrawModal = document.getElementById('withdrawModal');
  const openWithdrawModalBtn = document.getElementById('openWithdrawModalBtn');
  const triggerWithdrawModalBtn = document.getElementById('triggerWithdrawModalBtn');
  const closeWithdrawModalBtn = document.getElementById('closeWithdrawModalBtn');
  const cancelWithdrawBtn = document.getElementById('cancelWithdrawBtn');
  const withdrawForm = document.getElementById('withdrawForm');
  const submitWithdrawBtn = document.getElementById('submitWithdrawBtn');

  const openWithdrawView = () => {
    try {
      if (typeof updateFinancialCards === 'function') updateFinancialCards();
    } catch (err) {
      console.warn('updateFinancialCards error on open:', err);
    }
    const modal = document.getElementById('withdrawModal') || withdrawModal;
    if (modal) {
      modal.classList.add('active');
      modal.style.display = 'flex';
      modal.style.opacity = '1';
      modal.style.visibility = 'visible';
      modal.style.zIndex = '99999';
    }
  };

  const closeWithdrawView = () => {
    const modal = document.getElementById('withdrawModal') || withdrawModal;
    if (modal) {
      modal.classList.remove('active');
      modal.style.display = 'none';
      modal.style.opacity = '';
      modal.style.visibility = '';
    }
    const form = document.getElementById('withdrawForm') || withdrawForm;
    if (form) form.reset();
  };

  // Expose globally for inline onclick and external callers
  window.openWithdrawModal = openWithdrawView;
  window.closeWithdrawModal = closeWithdrawView;

  // Direct element listeners
  if (openWithdrawModalBtn) openWithdrawModalBtn.addEventListener('click', (e) => { e.preventDefault(); openWithdrawView(); });
  if (triggerWithdrawModalBtn) triggerWithdrawModalBtn.addEventListener('click', (e) => { e.preventDefault(); openWithdrawView(); });
  if (closeWithdrawModalBtn) closeWithdrawModalBtn.addEventListener('click', (e) => { e.preventDefault(); closeWithdrawView(); });
  if (cancelWithdrawBtn) cancelWithdrawBtn.addEventListener('click', (e) => { e.preventDefault(); closeWithdrawView(); });

  // Delegated document click listener to guarantee opening, closing & actions even if dynamically manipulated
  document.addEventListener('click', (e) => {
    // 1. Delete Menu Button
    const deleteMenuBtn = e.target.closest('.btn-delete');
    if (deleteMenuBtn) {
      e.preventDefault();
      const id = deleteMenuBtn.getAttribute('data-id');
      const publicId = deleteMenuBtn.getAttribute('data-publicid');
      handleDeleteMenu(id, publicId);
      return;
    }

    // 2. Delete Order Button
    const deleteOrderBtn = e.target.closest('.btn-delete-order');
    if (deleteOrderBtn) {
      e.preventDefault();
      const id = deleteOrderBtn.getAttribute('data-id');
      handleDeleteOrder(id);
      return;
    }

    // 3. Delete Withdrawal Button
    const deleteWdBtn = e.target.closest('.btn-delete-wd');
    if (deleteWdBtn) {
      e.preventDefault();
      const id = deleteWdBtn.getAttribute('data-id');
      handleDeleteWithdrawal(id);
      return;
    }

    // 4. Modal Triggers & Closers
    if (e.target.closest('#triggerWithdrawModalBtn') || e.target.closest('#openWithdrawModalBtn') || e.target.closest('.btn-withdraw-action') || e.target.closest('.btn-open-withdraw')) {
      e.preventDefault();
      openWithdrawView();
    } else if (e.target.closest('#closeWithdrawModalBtn') || e.target.closest('#cancelWithdrawBtn')) {
      e.preventDefault();
      closeWithdrawView();
    } else if (e.target.id === 'withdrawModal') {
      closeWithdrawView();
    }
  });

  // ESC key to close modal
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      const modal = document.getElementById('withdrawModal');
      if (modal && modal.classList.contains('active')) {
        closeWithdrawView();
      }
    }
  });

  if (withdrawForm) {
    withdrawForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      const availableBalance = Math.max(0, currentRealRevenue - totalWithdrawnAmount);
      const amount = Number(document.getElementById('withdrawAmount').value);
      const bank = document.getElementById('withdrawBank').value;
      const accNo = document.getElementById('withdrawAccountNo').value.trim();
      const accName = document.getElementById('withdrawAccountName').value.trim();

      if (amount < 10000) {
        Swal.fire({ icon: 'warning', title: 'Nominal Kurang', text: 'Minimal penarikan adalah Rp 10.000!', confirmButtonColor: '#dfa86c' });
        return;
      }

      if (amount > availableBalance) {
        Swal.fire({
          icon: 'error',
          title: 'Saldo Tidak Mencukupi',
          text: `Saldo bersih siap ditarik saat ini adalah ${formatRupiah(availableBalance)}. Anda tidak bisa menarik melebihi saldo tersebut!`,
          confirmButtonColor: '#dfa86c'
        });
        return;
      }

      try {
        if (submitWithdrawBtn) {
          submitWithdrawBtn.disabled = true;
          submitWithdrawBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Memproses...';
        }

        const wdId = 'WD-' + Date.now().toString().slice(-6);
        await db.collection('withdrawals').add({
          withdrawId: wdId,
          bankName: bank,
          accountNumber: accNo,
          accountName: accName,
          amount: amount,
          status: 'DIPROSES (Maks 7 Hari)',
          maxProcessingDays: 7,
          requestedBy: auth.currentUser ? auth.currentUser.email : 'admin@hanakokopi.com',
          createdAt: firebase.firestore.FieldValue.serverTimestamp()
        });

        closeWithdrawView();

        Swal.fire({
          icon: 'success',
          title: 'Permohonan Penarikan Berhasil!',
          html: `
            <div style="text-align: left; font-size: 0.9rem; line-height: 1.6; margin-top: 10px;">
              <p><strong>ID Penarikan:</strong> <span style="color: var(--accent-gold); font-weight: 700;">${wdId}</span></p>
              <p><strong>Bank Tujuan:</strong> ${bank}</p>
              <p><strong>No. Rekening:</strong> ${accNo} (a.n. ${accName})</p>
              <p><strong>Nominal Pencairan:</strong> <span style="color: #10b981; font-weight: 800; font-size: 1.1rem;">${formatRupiah(amount)}</span></p>
              <hr style="border-color: rgba(255,255,255,0.1); margin: 10px 0;">
              <p style="color: #38bdf8;"><i class="fa-solid fa-clock-rotate-left"></i> <strong>Estimasi:</strong> Dana akan diproses dan ditransfer ke rekening Anda dalam maksimal <strong>7 hari kerja</strong>.</p>
            </div>
          `,
          confirmButtonText: 'Selesai',
          confirmButtonColor: '#dfa86c'
        });
      } catch (err) {
        Swal.fire({ icon: 'error', title: 'Gagal Mengajukan', text: err.message, confirmButtonColor: '#dfa86c' });
      } finally {
        if (submitWithdrawBtn) {
          submitWithdrawBtn.disabled = false;
          submitWithdrawBtn.innerHTML = '<i class="fa-solid fa-paper-plane"></i> Ajukan Penarikan';
        }
      }
    });
  }
});
