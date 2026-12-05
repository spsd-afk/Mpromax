function switchBottomTab(tab) {
  document.getElementById('viewHome').classList.toggle('hidden', tab !== 'HOME' && tab !== 'DOCS');
  document.getElementById('viewOutlets').classList.toggle('hidden', tab !== 'OUTLETS');
  document.getElementById('viewAccount').classList.toggle('hidden', tab !== 'ACCOUNT');
  document.getElementById('quickAccessSection').classList.toggle('hidden', tab === 'DOCS');

  document.querySelectorAll('.nav-btn').forEach(btn => {
    btn.classList.remove('text-red-700');
    btn.classList.add('text-slate-400');
  });
  const activeMap = { HOME: 'navHome', DOCS: 'navDocs', OUTLETS: 'navOutlets', ACCOUNT: 'navAccount' };
  const activeBtn = document.getElementById(activeMap[tab]);
  if (activeBtn) {
    activeBtn.classList.remove('text-slate-400');
    activeBtn.classList.add('text-red-700');
  }
  if (tab === 'OUTLETS') renderOutletCards();
}

async function loadDashboardData(silent = false) {
  const uid = appState.sessionUser?.userId || 'guest';
  const cacheKey = `mpromax_dash_${uid}`;

  if (!appState.outletList?.length && !appState.dashboardCache?.transaksi?.length) {
    try {
      const cached = JSON.parse(localStorage.getItem(cacheKey) || 'null');
      if (cached) {
        appState.dashboardCache.transaksi = cached.transaksi || [];
        appState.catalogs = cached.catalogs || {};
        appState.outletList = cached.outlets || [];
        updateStats();
        renderTransaksiCards();
        renderOutletCards();
        silent = true;
      }
    } catch (_) {}
  }

  if (!silent) setLoading(true, 'Sinkronisasi data...');
  try {
    const res = await callGasApi('getDashboard', { user: appState.sessionUser });
    if (Array.isArray(res.transaksi)) {
      appState.dashboardCache.transaksi = res.transaksi;
    }
    if (res.catalogs && Object.keys(res.catalogs).length > 0) {
      appState.catalogs = res.catalogs;
    }
    if (Array.isArray(res.outlets)) {
      appState.outletList = res.outlets;
    }

    try {
      localStorage.setItem(cacheKey, JSON.stringify({
        transaksi: appState.dashboardCache.transaksi,
        catalogs: appState.catalogs,
        outlets: appState.outletList
      }));
    } catch (_) {}

    updateStats();
    renderTransaksiCards();
    renderOutletCards();
  } catch (err) {
    if (!silent) alert('Gagal memuat dashboard: ' + err.message);
  } finally {
    if (!silent) setLoading(false);
  }
}

function getTrxStageCategory(item) {
  const st = (item.Status_Alur || item.status || item.stage || '').toUpperCase();
  if (st.includes('COMPLETED') || st.includes('KONFIRMASI')) return 'CONFIRMATION';
  if (st.includes('EXECUTION') || st.includes('PARTIAL')) return 'EXECUTION';
  return 'DEALING';
}

function getEffectiveOutletsWithDeals() {
  const isVendor = (appState.sessionUser?.userType || '').toUpperCase() === 'VENDOR';
  const vendorId = String(appState.sessionUser?.userId || '').trim().toUpperCase();
  const allTrx = appState.dashboardCache.transaksi || [];

  const scopedTrx = isVendor
    ? allTrx.filter(t => String(t.Vendor_ID || '').trim().toUpperCase() === vendorId)
    : allTrx;

  const outletMap = new Map();

  if (!isVendor) {
    (appState.outletList || []).forEach(o => {
      const id = String(o.Outlet_ID || o.outletId || '').trim().toUpperCase();
      if (id) {
        outletMap.set(id, { ...o, Outlet_ID: id, deals: [] });
      }
    });
  }

  scopedTrx.forEach(trx => {
    const oid = String(trx.Outlet_ID || trx.outletId || '').trim().toUpperCase();
    if (!oid) return;
    if (!outletMap.has(oid)) {
      const info = trx.outletInfo || {};
      outletMap.set(oid, {
        Outlet_ID: oid,
        Nama_Outlet: info.Nama_Outlet || trx.nama_outlet || oid,
        Tipe_Outlet: info.Tipe_Outlet || '-',
        Provinsi: info.Provinsi || '-',
        Kab_Kota: info.Kab_Kota || trx.kota || '-',
        Kecamatan: info.Kecamatan || '',
        Kelurahan: info.Kelurahan || '',
        Alamat_Lengkap: info.Alamat_Lengkap || '-',
        PIC_Name: info.PIC_Name || '-',
        Contact_Person: info.Contact_Person || '-',
        deals: []
      });
    }
    outletMap.get(oid).deals.push(trx);
  });

  return Array.from(outletMap.values());
}

function updateStats() {
  const list = appState.dashboardCache.transaksi || [];
  const outlets = getEffectiveOutletsWithDeals();
  document.getElementById('statTotal').textContent = list.length;
  document.getElementById('statOutlet').textContent = outlets.length;
  document.getElementById('statDealing').textContent = list.filter(x => getTrxStageCategory(x) === 'DEALING').length;
  document.getElementById('statExecution').textContent = list.filter(x => getTrxStageCategory(x) === 'EXECUTION').length;
  document.getElementById('statConfirmation').textContent = list.filter(x => getTrxStageCategory(x) === 'CONFIRMATION').length;
}

function selectStageFilter(stage) {
  appState.currentStageFilter = stage;
  document.querySelectorAll('.stage-chip').forEach(chip => {
    const active = chip.dataset.stage === stage;
    chip.className = active
      ? 'stage-chip px-3.5 py-1.5 rounded-full text-[11px] font-semibold bg-red-700 text-white whitespace-nowrap'
      : 'stage-chip px-3.5 py-1.5 rounded-full text-[11px] font-semibold bg-white text-slate-600 border border-slate-200 whitespace-nowrap';
  });
  renderTransaksiCards();
}

function buildOutletMasterCard(o) {
  const id = o.Outlet_ID || '-';
  const nama = o.Nama_Outlet || 'Outlet Tanpa Nama';
  const tipe = o.Tipe_Outlet || '-';
  const kota = o.Kab_Kota || '-';
  const kec = o.Kecamatan || '';
  const pic = o.PIC_Name || '-';
  const deals = Array.isArray(o.deals) ? o.deals : [];
  const dealCount = deals.length;
  const latestStatus = dealCount > 0 ? (deals[0].Status_Alur || 'AKTIF') : 'BELUM ADA DEALING';

  return `
    <div onclick="openOutletDetailModal('${id}')" class="bg-white rounded-2xl p-4 shadow-sm border border-slate-100 hover:border-red-200 active:scale-[0.99] transition cursor-pointer space-y-2.5">
      <div class="flex items-start justify-between gap-2">
        <div>
          <div class="flex items-center gap-1.5">
            <span class="text-[11px] font-extrabold text-amber-800 bg-amber-50 border border-amber-200/70 px-2 py-0.5 rounded-md font-mono">${id}</span>
            <span class="text-[10px] font-bold px-2 py-0.5 rounded-md ${dealCount > 0 ? 'bg-blue-50 text-blue-700' : 'bg-slate-100 text-slate-500'}">
              ${dealCount} SPSD
            </span>
          </div>
          <h4 class="font-bold text-sm text-slate-800 mt-1.5">${nama}</h4>
          <p class="text-[11px] text-slate-500">${kec ? kec + ', ' : ''}${kota}</p>
        </div>
        <span class="px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 shrink-0">${tipe}</span>
      </div>

      <div class="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px]">
        <div class="text-slate-500 truncate max-w-[55%]">
          PIC: <strong class="text-slate-700">${pic}</strong>
        </div>
        <span class="inline-flex items-center gap-1 font-bold text-red-700">
          ${dealCount > 0 ? `Buka (${latestStatus})` : 'Masuk Outlet'} ›
        </span>
      </div>
    </div>`;
}

function renderTransaksiCards() {
  const container = document.getElementById('cardListContainer');
  if (!container) return;
  const q = (document.getElementById('searchQuery')?.value || '').trim().toLowerCase();
  const stage = appState.currentStageFilter || 'ALL';

  const outlets = getEffectiveOutletsWithDeals().filter(o => {
    const matchStage =
      stage === 'ALL' ||
      stage === 'OUTLET' ||
      (o.deals || []).some(d => getTrxStageCategory(d) === stage);

    const text = `${o.Outlet_ID || ''} ${o.Nama_Outlet || ''} ${o.Kab_Kota || ''} ${o.Kecamatan || ''} ${o.PIC_Name || ''}`.toLowerCase();
    return matchStage && (!q || text.includes(q));
  });

  if (!outlets.length) {
    container.innerHTML = `
      <div class="bg-white rounded-2xl p-8 text-center border border-slate-100">
        <div class="text-xs font-semibold text-slate-500">Outlet tidak ditemukan</div>
        <p class="text-[11px] text-slate-400 mt-1">Cari menggunakan Kode Outlet (contoh: AGR119218) atau nama toko.</p>
      </div>`;
    return;
  }

  container.innerHTML = outlets.map(buildOutletMasterCard).join('');
}

function renderOutletCards() {
  const container = document.getElementById('outletListContainer');
  if (!container) return;
  const outlets = getEffectiveOutletsWithDeals();
  if (!outlets.length) {
    container.innerHTML = '<div class="bg-white rounded-2xl p-6 text-center text-xs text-slate-400">Belum ada data outlet terdaftar di wilayah Anda.</div>';
    return;
  }
  container.innerHTML = outlets.map(buildOutletMasterCard).join('');
}

if (typeof enforceRoleUiRestrictions === 'function') { const _origRender = window.renderDashboard; if (typeof _origRender === 'function') { window.renderDashboard = function(...a) { const r = _origRender.apply(this, a); enforceRoleUiRestrictions(); return r; }; } }

