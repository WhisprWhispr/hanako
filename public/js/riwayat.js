// HANAKO KOPI - Riwayat Transaksi Script

document.addEventListener('DOMContentLoaded', () => {
  const ordersListContainer = document.getElementById('ordersListContainer');
  const orderSearchInput = document.getElementById('orderSearchInput');
  const searchOrderBtn = document.getElementById('searchOrderBtn');

  // Receipt Modal Elements
  const receiptModal = document.getElementById('receiptModal');
  const closeReceiptBtn = document.getElementById('closeReceiptBtn');
  const closeReceiptModalBtn = document.getElementById('closeReceiptModalBtn');
  const receiptBody = document.getElementById('receiptBody');
  const printReceiptBtn = document.getElementById('printReceiptBtn');

  let currentOrders = [];

  // Format Rupiah
  const formatRupiah = (num) => {
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      minimumFractionDigits: 0
    }).format(num || 0);
  };

  // Format Tanggal
  const formatDate = (dateVal) => {
    if (!dateVal) return '-';
    let d = dateVal;
    if (dateVal.toDate) d = dateVal.toDate();
    else if (typeof dateVal === 'string' || typeof dateVal === 'number') d = new Date(dateVal);
    
    return d.toLocaleString('id-ID', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    }) + ' WIB';
  };

  // Load Initial Orders (from LocalStorage & Firestore)
  const loadInitialOrders = async () => {
    let localOrders = [];
    try {
      localOrders = JSON.parse(localStorage.getItem('hanako_orders') || '[]');
    } catch (e) {
      console.warn('Local storage parse error:', e);
    }

    if (!db) {
      currentOrders = localOrders;
      renderOrdersList(currentOrders);
      return;
    }

    // Ambil dari Firestore
    try {
      const snap = await db.collection('orders').orderBy('createdAt', 'desc').limit(25).get();
      if (!snap.empty) {
        const firestoreOrders = [];
        snap.forEach(doc => {
          firestoreOrders.push({ id: doc.id, ...doc.data() });
        });

        // Merge firestore with local
        const mergedMap = new Map();
        firestoreOrders.forEach(o => mergedMap.set(o.transactionId || o.id, o));
        localOrders.forEach(o => {
          if (!mergedMap.has(o.transactionId)) {
            mergedMap.set(o.transactionId, o);
          }
        });

        currentOrders = Array.from(mergedMap.values());
      } else {
        currentOrders = localOrders;
      }
    } catch (err) {
      console.warn('Firestore load fallback to local:', err);
      currentOrders = localOrders;
    }

    renderOrdersList(currentOrders);
  };

  // Render List
  const renderOrdersList = (orders) => {
    if (orders.length === 0) {
      ordersListContainer.innerHTML = `
        <div style="text-align: center; padding: 60px 20px; background: var(--bg-card); border: 1px solid var(--border-subtle); border-radius: var(--radius-lg);">
          <i class="fa-solid fa-receipt" style="font-size: 3rem; color: var(--accent-gold); margin-bottom: 16px; display: block;"></i>
          <h3 style="color: #fff; margin-bottom: 8px;">Belum Ada Riwayat Transaksi</h3>
          <p style="color: var(--text-muted); font-size: 0.9rem; max-width: 420px; margin: 0 auto 20px;">
            Anda belum memiliki riwayat pesanan kopi. Silakan pesan menu kopi nikmat Hanako Kopi sekarang!
          </p>
          <a href="/" class="btn btn-primary" style="padding: 10px 24px;">Pesan Kopi Sekarang</a>
        </div>
      `;
      return;
    }

    ordersListContainer.innerHTML = orders.map(order => {
      const isPaid = order.status === 'PAID' || order.status === 'confirmed' || order.status === 'SETTLEMENT';
      const orderDateMs = order.createdAt ? (order.createdAt.toDate ? order.createdAt.toDate().getTime() : new Date(order.createdAt).getTime()) : 0;
      const isExpired = order.status === 'EXPIRED' || (!isPaid && orderDateMs > 0 && (Date.now() - orderDateMs) > 3600000);
      const txId = order.transactionId || order.id;

      let statusBadge = '';
      if (isPaid) {
        statusBadge = `<span style="background: rgba(16, 185, 129, 0.2); color: #34d399; border: 1px solid rgba(16, 185, 129, 0.4); padding: 4px 12px; border-radius: 20px; font-size: 0.78rem; font-weight: 700;">
          <i class="fa-solid fa-circle-check"></i> LUNAS (QRIS)
        </span>`;
      } else if (isExpired) {
        statusBadge = `<span style="background: rgba(239, 68, 68, 0.2); color: #f87171; border: 1px solid rgba(239, 68, 68, 0.4); padding: 4px 12px; border-radius: 20px; font-size: 0.78rem; font-weight: 700;">
          <i class="fa-solid fa-clock-rotate-left"></i> KEDALUWARSA (1 JAM)
        </span>`;
      } else {
        statusBadge = `<span style="background: rgba(245, 158, 11, 0.2); color: #fbbf24; border: 1px solid rgba(245, 158, 11, 0.4); padding: 4px 12px; border-radius: 20px; font-size: 0.78rem; font-weight: 700;">
          <i class="fa-solid fa-clock"></i> MENUNGGU PEMBAYARAN
        </span>`;
      }

      const itemsSummary = (order.items || []).map(i => `${i.name} (x${i.qty})`).join(', ') || 'Menu Kopi Hanako';

      return `
        <div style="background: var(--bg-card); border: 1px solid var(--border-subtle); border-radius: var(--radius-lg); padding: 24px; box-shadow: var(--shadow-warm); transition: all 0.3s;">
          <div style="display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 14px; flex-wrap: wrap; gap: 10px;">
            <div>
              <span style="font-size: 0.78rem; color: var(--text-dim); text-transform: uppercase; letter-spacing: 0.05em; display: block;">ID TRANSAKSI</span>
              <div style="display: flex; align-items: center; gap: 8px; margin-top: 3px;">
                <strong style="color: #fff; font-size: 1.05rem; letter-spacing: 0.03em; font-family: monospace;">${txId}</strong>
                <button type="button" class="btn-copy-history-tx" data-txid="${txId}" title="Salin ID Transaksi" style="background: rgba(226, 168, 101, 0.16); border: 1px solid rgba(226, 168, 101, 0.4); color: var(--accent-gold-light); font-size: 0.72rem; font-weight: 700; padding: 3px 8px; border-radius: 6px; cursor: pointer; display: inline-flex; align-items: center; gap: 4px;">
                  <i class="fa-regular fa-copy"></i> <span>Salin</span>
                </button>
              </div>
              <span style="display: block; font-size: 0.8rem; color: var(--text-muted); margin-top: 4px;">
                <i class="fa-regular fa-calendar-days" style="color: var(--accent-gold); margin-right: 4px;"></i> ${formatDate(order.createdAt)}
              </span>
            </div>
            <div>
              ${statusBadge}
            </div>
          </div>

          <div style="background: rgba(0,0,0,0.25); border-radius: 8px; padding: 12px 16px; margin-bottom: 16px;">
            <p style="color: var(--accent-gold-light); font-weight: 600; font-size: 0.92rem; margin-bottom: 4px;">${itemsSummary}</p>
            <div style="display: flex; justify-content: space-between; font-size: 0.85rem; color: var(--text-muted);">
              <span>Pemesan: <strong>${order.customerName || '-'}</strong> (${order.customerPhone || '-'})</span>
              <span>${order.orderType || 'Dine In'}</span>
            </div>
          </div>

          <div style="display: flex; justify-content: space-between; align-items: center; padding-top: 12px; border-top: 1px solid rgba(255,255,255,0.06); flex-wrap: wrap; gap: 12px;">
            <div>
              <span style="font-size: 0.8rem; color: var(--text-dim); display: block;">Total Pembayaran:</span>
              <span style="font-size: 1.25rem; font-weight: 800; color: var(--accent-gold); font-family: var(--font-display);">${formatRupiah(order.totalAmount)}</span>
            </div>

            <div style="display: flex; gap: 8px;">
              ${(!isPaid && !isExpired) ? `
                <button type="button" class="btn btn-outline btn-check-status" data-txid="${txId}" style="padding: 7px 14px; font-size: 0.82rem; border-color: var(--accent-gold); color: var(--accent-gold-light);">
                  <i class="fa-solid fa-arrows-rotate"></i> Cek Status
                </button>
              ` : ''}

              <button type="button" class="btn btn-primary btn-view-receipt" data-txid="${txId}" style="padding: 7px 16px; font-size: 0.82rem;">
                <i class="fa-solid fa-receipt"></i> Lihat Struk
              </button>
            </div>
          </div>
        </div>
      `;
    }).join('');

    // Attach Row Action Handlers
    attachReceiptEvents();
  };

  // Receipt & Status Action Listeners
  const attachReceiptEvents = () => {
    // Copy Transaction ID Buttons
    document.querySelectorAll('.btn-copy-history-tx').forEach(btn => {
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
          const origHtml = btn.innerHTML;
          btn.innerHTML = `<i class="fa-solid fa-check" style="color: #34d399;"></i> <span style="color: #34d399;">Tersalin!</span>`;
          setTimeout(() => {
            btn.innerHTML = origHtml;
          }, 2000);
        } catch (err) {
          console.warn('Copy err:', err);
        }
      });
    });

    // View Receipt
    document.querySelectorAll('.btn-view-receipt').forEach(btn => {
      btn.addEventListener('click', () => {
        const txId = btn.getAttribute('data-txid');
        const order = currentOrders.find(o => (o.transactionId || o.id) === txId);
        if (!order) return;

        openReceiptModal(order);
      });
    });

    // Cek Status Button
    document.querySelectorAll('.btn-check-status').forEach(btn => {
      btn.addEventListener('click', async () => {
        const txId = btn.getAttribute('data-txid');
        btn.disabled = true;
        btn.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i>`;

        try {
          const res = await fetch(`/api/payment/status/${txId}`);
          const resData = await res.json();

          if (resData.success && resData.data && resData.data.isPaid) {
            Swal.fire({
              icon: 'success',
              title: 'Pembayaran Telah Lunas!',
              text: 'Transaksi QRIS Anda sudah berhasil diverifikasi.',
              background: '#201712',
              color: '#fbf6f0'
            });

            // Update database & local
            if (db) {
              await db.collection('orders').doc(txId).update({ status: 'PAID' });
            }
            loadInitialOrders();
          } else {
            Swal.fire({
              icon: 'info',
              title: 'Belum Terdeteksi',
              text: 'Status pembayaran masih PENDING. Harap selesaikan pembayaran di aplikasi m-banking / e-wallet Anda.',
              background: '#201712',
              color: '#fbf6f0'
            });
          }
        } catch (e) {
          Swal.fire({ icon: 'error', title: 'Gagal Cek Status', text: e.message });
        } finally {
          btn.disabled = false;
          btn.innerHTML = `<i class="fa-solid fa-arrows-rotate"></i> Cek Status`;
        }
      });
    });
  };

  // Open Receipt Modal
  const openReceiptModal = (order) => {
    const isPaid = order.status === 'PAID' || order.status === 'confirmed';
    const itemsHtml = (order.items || []).map(i => `
      <div style="display: flex; justify-content: space-between; font-size: 0.88rem; margin-bottom: 6px;">
        <span style="color: #fff;">${i.name} &times; ${i.qty}</span>
        <span style="color: var(--accent-gold);">${formatRupiah(i.price * i.qty)}</span>
      </div>
    `).join('');

    receiptBody.innerHTML = `
      <div style="text-align: center; margin-bottom: 16px;">
        <img src="/images/logo.jpg" alt="Logo" style="width: 50px; height: 50px; border-radius: 50%; border: 2px solid var(--accent-gold); margin-bottom: 6px;">
        <h4 style="color: #fff; font-size: 1.15rem; margin-bottom: 2px;">HANAKO KOPI HOUSE</h4>
        <p style="color: var(--text-dim); font-size: 0.78rem;">Good Coffee • Good Mood</p>
      </div>

      <div style="font-size: 0.82rem; color: var(--text-muted); margin-bottom: 14px; border-bottom: 1px dashed var(--border-subtle); padding-bottom: 10px;">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 6px;">
          <span>No. Transaksi:</span>
          <div style="display: flex; align-items: center; gap: 6px;">
            <strong style="color: #fff; font-family: monospace;">${order.transactionId || order.id}</strong>
            <button type="button" id="btnReceiptCopyTx" style="background: rgba(226, 168, 101, 0.16); border: 1px solid rgba(226, 168, 101, 0.4); color: var(--accent-gold-light); font-size: 0.72rem; font-weight: 700; padding: 2px 7px; border-radius: 4px; cursor: pointer; display: inline-flex; align-items: center; gap: 3px;">
              <i class="fa-regular fa-copy"></i> <span>Salin</span>
            </button>
          </div>
        </div>
        <div style="display: flex; justify-content: space-between; margin-bottom: 4px;">
          <span>Tanggal:</span>
          <span>${formatDate(order.createdAt)}</span>
        </div>
        <div style="display: flex; justify-content: space-between; margin-bottom: 4px;">
          <span>Pemesan:</span>
          <strong style="color: #fff;">${order.customerName || '-'}</strong>
        </div>
        <div style="display: flex; justify-content: space-between;">
          <span>Metode:</span>
          <span>QRIS (Otomatis)</span>
        </div>
      </div>

      <div style="margin-bottom: 14px; border-bottom: 1px dashed var(--border-subtle); padding-bottom: 10px;">
        <span style="display: block; font-size: 0.75rem; color: var(--text-dim); text-transform: uppercase; margin-bottom: 8px;">RINCIAN MENU:</span>
        ${itemsHtml}
        <div style="display: flex; justify-content: space-between; font-size: 0.88rem; margin-top: 8px; padding-top: 6px; border-top: 1px dashed rgba(255,255,255,0.06); color: var(--text-muted);">
          <span>Biaya Layanan (QRIS):</span>
          <span style="color: var(--accent-gold); font-weight: 600;">${formatRupiah(order.serviceFee || 6000)}</span>
        </div>
      </div>

      <div style="display: flex; justify-content: space-between; align-items: center; font-size: 1.05rem; font-weight: 800; color: #fff; margin-bottom: 16px;">
        <span>TOTAL:</span>
        <span style="color: var(--accent-gold-light); font-size: 1.25rem;">${formatRupiah(order.totalAmount)}</span>
      </div>

      <div style="text-align: center; padding: 10px; border-radius: 8px; background: ${isPaid ? 'rgba(16, 185, 129, 0.15)' : 'rgba(245, 158, 11, 0.15)'}; color: ${isPaid ? '#34d399' : '#fbbf24'}; font-weight: 700; font-size: 0.85rem; border: 1px solid ${isPaid ? 'rgba(16, 185, 129, 0.3)' : 'rgba(245, 158, 11, 0.3)'};">
        ${isPaid ? '<i class="fa-solid fa-circle-check"></i> PEMBAYARAN LUNAS (TERVERIFIKASI)' : '<i class="fa-solid fa-clock"></i> MENUNGGU PEMBAYARAN'}
      </div>
    `;

    receiptModal.classList.add('active');
    const btnReceiptCopy = document.getElementById('btnReceiptCopyTx');
    if (btnReceiptCopy) {
      btnReceiptCopy.addEventListener('click', async () => {
        const txId = order.transactionId || order.id;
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
          btnReceiptCopy.innerHTML = `<i class="fa-solid fa-check" style="color: #34d399;"></i> <span style="color: #34d399;">Tersalin!</span>`;
          setTimeout(() => {
            btnReceiptCopy.innerHTML = `<i class="fa-regular fa-copy"></i> <span>Salin</span>`;
          }, 2000);
        } catch (err) {
          console.warn('Copy err:', err);
        }
      });
    }
  };

  // Close Receipt Modal
  const closeReceipt = () => receiptModal.classList.remove('active');
  if (closeReceiptBtn) closeReceiptBtn.addEventListener('click', closeReceipt);
  if (closeReceiptModalBtn) closeReceiptModalBtn.addEventListener('click', closeReceipt);

  // Print Receipt
  if (printReceiptBtn) {
    printReceiptBtn.addEventListener('click', () => {
      window.print();
    });
  }

  // Search Filter Handler
  const doSearch = () => {
    const q = orderSearchInput.value.trim().toLowerCase();
    if (!q) {
      renderOrdersList(currentOrders);
      return;
    }

    const filtered = currentOrders.filter(o => {
      const matchTx = (o.transactionId || o.id || '').toLowerCase().includes(q);
      const matchPhone = (o.customerPhone || '').toLowerCase().includes(q);
      const matchName = (o.customerName || '').toLowerCase().includes(q);
      return matchTx || matchPhone || matchName;
    });

    renderOrdersList(filtered);
  };

  if (searchOrderBtn) searchOrderBtn.addEventListener('click', doSearch);
  if (orderSearchInput) {
    orderSearchInput.addEventListener('keypress', (e) => {
      if (e.key === 'Enter') doSearch();
    });
  }

  // Load on start
  loadInitialOrders();
});
