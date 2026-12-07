function escapeHtml_(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function isAnyActionModalOpen_() {
  const ids = ['modalVendorExec', 'modalInternalConf', 'modalDealing', 'modalOutlet', 'modalOutletDetail', 'modalReadOnlySpsd'];
  return ids.some(id => {
    const el = document.getElementById(id);
    return el && el.style.display !== 'none' && !el.classList.contains('hidden');
  });
}

function applyRoleDashboardLayout() {
  const isVendor = typeof isVendorUser === 'function' && isVendorUser();
  const chipCont = document.getElementById('chipContainer');
  const titleEl = document.getElementById('lblHomeSectionTitle');
  const btnNewOutlet = document.getElementById('btnInlineNewOutlet');

  if (btnNewOutlet) {
    const canCreate = typeof canCreateOutletOrDealing === 'function' ? canCreateOutletOrDealing() : !isVendor;
    btnNewOutlet.classList.toggle('hidden', isVendor || !canCreate);
  }

  if (isVendor) {
    if (titleEl) titleEl.textContent = 'Daftar Tugas Eksekusi';
    if (chipCont && !chipCont.dataset.vendorMode) {
      chipCont.dataset.vendorMode = '1';
      chipCont.innerHTML = `
        <button onclick="selectStageFilter('ALL')" data-stage="ALL" class="stage-chip px-3.5 py-1.5 rounded-full text-[11px] font-semibold bg-red-700 text-white whitespace-nowrap">Semua Tugas</button>
        <button onclick="selectStageFilter('EXECUTION')" data-stage="EXECUTION" class="stage-chip px-3.5 py-1.5 rounded-full text-[11px] font-semibold bg-white text-slate-600 border border-slate-200 whitespace-nowrap">Siap Eksekusi</button>
        <button onclick="selectStageFilter('CONFIRMATION')" data-stage="CONFIRMATION" class="stage-chip px-3.5 py-1.5 rounded-full text-[11px] font-semibold bg-white text-slate-600 border border-slate-200 whitespace-nowrap">Riwayat & Konfirmasi</button>
      `;
    }
  } else {
    if (titleEl) titleEl.textContent = 'Daftar Outlet & Dokumen';
  }
}

function switchBottomTab(tab) {
  document.getElementById('viewHome').classList.toggle('hidden', tab !== 'HOME' && tab !== 'DOCS');
  document.getElementById('viewOutlets').classList.toggle('hidden', tab !== 'OUTLETS');
  document.getElementById('viewAccount').classList.toggle('hidden', tab !== 'ACCOUNT');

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
  applyRoleDashboardLayout();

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
    if (typeof enforceRoleUiRestrictions === 'function') enforceRoleUiRestrictions();
  } catch (err) {
    if (!silent) alert('Gagal memuat dashboard: ' + err.message);
  } finally {
    if (!silent) setLoading(false);
  }
}

function getTrxStageCategory(item) {
  const st = (item.Status_Alur || item.status || item.stage || '').toUpperCase();
  if (st.includes('COMPLETED') || st.includes('KONFIRMASI')) return 'CONFIRMATION';
  if (st.includes('EXECUTION') || st.includes('PARTIAL') || st.includes('READY')) return 'EXECUTION';
  return 'DEALING';
}

function getEffectiveOutletsWithDeals() {
  const isVendor = (appState.sessionUser?.userType || '').toUpperCase() === 'VENDOR' || (typeof isVendorUser === 'function' && isVendorUser());
  const vendorId = String(appState.sessionUser?.userId || '').trim().toUpperCase();
  const allTrx = appState.dashboardCache.transaksi || [];

  const scopedTrx = isVendor
    ? allTrx.filter(t => !vendorId || String(t.Vendor_ID || '').trim().toUpperCase() === vendorId)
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
      const masterMatch = (appState.outletList || []).find(m => String(m.Outlet_ID || '').trim().toUpperCase() === oid) || {};
      outletMap.set(oid, {
        Outlet_ID: oid,
        Nama_Outlet: info.Nama_Outlet || masterMatch.Nama_Outlet || trx.nama_outlet || oid,
        Tipe_Outlet: info.Tipe_Outlet || masterMatch.Tipe_Outlet || '-',
        Provinsi: info.Provinsi || masterMatch.Provinsi || '-',
        Kab_Kota: info.Kab_Kota || masterMatch.Kab_Kota || trx.kota || '-',
        Kecamatan: info.Kecamatan || masterMatch.Kecamatan || '',
        Kelurahan: info.Kelurahan || masterMatch.Kelurahan || '',
        Alamat_Lengkap: info.Alamat_Lengkap || masterMatch.Alamat_Lengkap || '-',
        PIC_Name: info.PIC_Name || masterMatch.PIC_Name || '-',
        Contact_Person: info.Contact_Person || masterMatch.Contact_Person || '-',
        deals: []
      });
    }
    outletMap.get(oid).deals.push(trx);
  });

  return Array.from(outletMap.values());
}

function updateStats() {
  try {
    const state = (typeof appState !== "undefined" && appState) ? appState : {};
    const trxList = Array.isArray(state.dashboardCache?.transaksi)
      ? state.dashboardCache.transaksi
      : (Array.isArray(window.transaksiList) ? window.transaksiList : []);
    const currentOutlets = Array.isArray(state.outletList)
      ? state.outletList
      : (Array.isArray(window.outletList) ? window.outletList : []);

    const isVendorMode = (typeof isVendorUser === "function" && isVendorUser()) ||
      String(state.sessionUser?.role || state.sessionUser?.userType || "").toUpperCase().includes("VENDOR");

    const vendorId = String(state.sessionUser?.userId || state.sessionUser?.id || "").trim().toLowerCase();

    const scopedTrx = isVendorMode && vendorId
      ? trxList.filter(t => {
          const owner = String(
            t.ID_Vendor || t.Id_Vendor || t.Vendor_ID || t.vendorId || t.idVendor || t.Vendor || ""
          ).trim().toLowerCase();
          return !owner || owner === vendorId;
        })
      : trxList;

    const activeTrx = scopedTrx.filter(t => String(t.Status_Alur || t.status || "").toUpperCase() !== "CANCELLED");

    const outletIdsFromTrx = new Set(
      activeTrx
        .map(t => String(t.ID_Outlet || t.Id_Outlet || t.Outlet_ID || t.outletId || t.Nama_Outlet || "").trim().toLowerCase())
        .filter(Boolean)
    );
    const totalOutlets = currentOutlets.length > 0 ? currentOutlets.length : outletIdsFromTrx.size;
    const totalDealing = activeTrx.length;

    const isMapped = (t) => {
      const ap = String(t.No_AP || t.Nomor_AP || t.noAp || t.AP_No || "").trim();
      const st = String(t.Status_Alur || t.status || "").toUpperCase();
      return Boolean(ap) || st.includes("EXECUTION") || st.includes("READY") || st.includes("KONFIRMASI") || st.includes("COMPLETED");
    };

    const mappedCount = activeTrx.filter(isMapped).length;
    const pendingMapCount = Math.max(0, totalDealing - mappedCount);

    const isExecuted = (t) => {
      const st = String(t.Status_Alur || t.status || "").toUpperCase();
      return st.includes("KONFIRMASI") || st.includes("COMPLETED");
    };

    const executedCount = activeTrx.filter(isExecuted).length;
    const pendingExecCount = Math.max(0, mappedCount - executedCount);

    const completedCount = activeTrx.filter(t => String(t.Status_Alur || t.status || "").toUpperCase() === "COMPLETED").length;
    const pendingConfCount = Math.max(0, executedCount - completedCount);

    const pillHtml = (count) => `
      <span class="inline-flex items-center px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-semibold leading-tight mt-1 whitespace-nowrap">
        Pending: <strong class="font-bold ml-1">${count}</strong>
      </span>
    `;

    const targetGrid = document.getElementById("dashboardStatGrid");
    if (!targetGrid) return;

    if (isVendorMode) {
      targetGrid.className = "grid grid-cols-4 divide-x divide-slate-200/80 items-start text-center";
      targetGrid.innerHTML = `
        <div class="px-1 flex flex-col items-center min-w-0">
          <div class="text-lg font-extrabold text-slate-900 leading-tight">${totalDealing}</div>
          <div class="text-[11px] text-slate-600 mt-1 truncate w-full">Dealing</div>
        </div>
        <div class="px-1 flex flex-col items-center min-w-0">
          <div class="text-lg font-extrabold text-slate-900 leading-tight">${mappedCount}</div>
          <div class="text-[11px] text-slate-600 mt-1 truncate w-full">Mapping</div>
          ${pillHtml(pendingMapCount)}
        </div>
        <div class="px-1 flex flex-col items-center min-w-0">
          <div class="text-lg font-extrabold text-slate-900 leading-tight">${executedCount}</div>
          <div class="text-[11px] text-slate-600 mt-1 truncate w-full">Execution</div>
          ${pillHtml(pendingExecCount)}
        </div>
        <div class="px-1 flex flex-col items-center min-w-0">
          <div class="text-lg font-extrabold text-slate-900 leading-tight">${completedCount}</div>
          <div class="text-[11px] text-slate-600 mt-1 truncate w-full">Confirm</div>
          ${pillHtml(pendingConfCount)}
        </div>
      `;
    } else {
      targetGrid.className = "grid grid-cols-5 divide-x divide-slate-200/80 items-start text-center";
      targetGrid.innerHTML = `
        <div class="px-1 flex flex-col items-center min-w-0">
          <div class="text-lg font-extrabold text-slate-900 leading-tight">${totalOutlets}</div>
          <div class="text-[11px] text-slate-600 mt-1 truncate w-full">Outlet</div>
        </div>
        <div class="px-1 flex flex-col items-center min-w-0">
          <div class="text-lg font-extrabold text-slate-900 leading-tight">${totalDealing}</div>
          <div class="text-[11px] text-slate-600 mt-1 truncate w-full">Dealing</div>
        </div>
        <div class="px-1 flex flex-col items-center min-w-0">
          <div class="text-lg font-extrabold text-slate-900 leading-tight">${mappedCount}</div>
          <div class="text-[11px] text-slate-600 mt-1 truncate w-full">Mapping</div>
          ${pillHtml(pendingMapCount)}
        </div>
        <div class="px-1 flex flex-col items-center min-w-0">
          <div class="text-lg font-extrabold text-slate-900 leading-tight">${executedCount}</div>
          <div class="text-[11px] text-slate-600 mt-1 truncate w-full">Execution</div>
          ${pillHtml(pendingExecCount)}
        </div>
        <div class="px-1 flex flex-col items-center min-w-0">
          <div class="text-lg font-extrabold text-slate-900 leading-tight">${completedCount}</div>
          <div class="text-[11px] text-slate-600 mt-1 truncate w-full">Confirm</div>
          ${pillHtml(pendingConfCount)}
        </div>
      `;
    }
  } catch (err) {
    console.warn("updateStats error:", err);
  }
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
  const rawId = String(o.Outlet_ID || '-').trim();
  const id = escapeHtml_(rawId);
  const safeClickId = rawId.replace(/[^a-zA-Z0-9_-]/g, '');
  const nama = escapeHtml_(o.Nama_Outlet || 'Outlet Tanpa Nama');
  const tipe = escapeHtml_(o.Tipe_Outlet || '-');
  const kota = escapeHtml_(o.Kab_Kota || '-');
  const kec = escapeHtml_(o.Kecamatan || '');
  const pic = escapeHtml_(o.PIC_Name || '-');
  const hp = escapeHtml_(o.Contact_Person || '-');
  const deals = Array.isArray(o.deals) ? o.deals : [];
  const dealCount = deals.length;
  const latestStatus = escapeHtml_(dealCount > 0 ? (deals[0].Status_Alur || 'AKTIF') : 'BELUM ADA DEALING');
  const isVendor = typeof isVendorUser === 'function' && isVendorUser();

  return `
    <div onclick="openOutletDetailModal('${safeClickId}')" class="bg-white rounded-2xl p-4 shadow-sm border border-slate-100 hover:border-red-200 active:scale-[0.99] transition cursor-pointer space-y-2.5">
      <div class="flex items-start justify-between gap-2">
        <div>
          <div class="flex items-center gap-1.5 flex-wrap">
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

      <div class="pt-2 border-t border-slate-100 flex items-center justify-between gap-2 text-[11px]">
        <div class="text-slate-500 truncate max-w-[62%]">
          PIC: <strong class="text-slate-700">${pic}</strong>${hp && hp !== '-' ? ` (${hp})` : ''}
        </div>
        <span class="inline-flex items-center gap-1 font-bold text-red-700 shrink-0">
          ${dealCount > 0 ? (isVendor ? `Proses (${latestStatus})` : `Buka (${latestStatus})`) : 'Masuk Outlet'} ›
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

    const text = `${o.Outlet_ID || ''} ${o.Nama_Outlet || ''} ${o.Tipe_Outlet || ''} ${o.Kab_Kota || ''} ${o.Kecamatan || ''} ${o.PIC_Name || ''} ${o.Contact_Person || ''}`.toLowerCase();
    return matchStage && (!q || text.includes(q));
  });

  if (!outlets.length) {
    container.innerHTML = `
      <div class="bg-white rounded-2xl p-8 text-center border border-slate-100">
        <div class="text-xs font-semibold text-slate-500">Data tidak ditemukan</div>
        <p class="text-[11px] text-slate-400 mt-1">Cari menggunakan Kode Outlet, Nama Toko, atau pilih tab filter lain.</p>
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

if (typeof enforceRoleUiRestrictions === 'function') {
  const _origRender = window.renderDashboard;
  if (typeof _origRender === 'function') {
    window.renderDashboard = function(...a) {
      const r = _origRender.apply(this, a);
      applyRoleDashboardLayout();
      enforceRoleUiRestrictions();
      return r;
    };
  }
}
