function escapeHtml_(str) {
  return String(str ?? '')
    .replace(/&/g, '&')
    .replace(/</g, '<')
    .replace(/>/g, '>')
    .replace(/"/g, '"')
    .replace(/'/g, '\u0027');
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
  const activeTab = appState.currentBottomTab || 'HOME';

  if (btnNewOutlet) {
    const canCreate = typeof canCreateOutletOrDealing === 'function' ? canCreateOutletOrDealing() : !isVendor;
    btnNewOutlet.classList.toggle('hidden', isVendor || !canCreate || activeTab === 'DOCS');
  }

  if (titleEl) {
    if (activeTab === 'DOCS') {
      titleEl.textContent = isVendor ? 'Daftar Dokumen SPK / SPSD' : 'Daftar Semua Dokumen SPSD';
    } else {
      titleEl.textContent = isVendor ? 'Daftar Outlet & Tugas Eksekusi' : 'Daftar Outlet & Dokumen';
    }
  }

  if (isVendor && chipCont && !chipCont.dataset.vendorMode) {
    chipCont.dataset.vendorMode = '1';
    chipCont.innerHTML = `
      <button onclick="selectStageFilter('ALL')" data-stage="ALL" class="stage-chip px-3.5 py-1.5 rounded-full text-[11px] font-semibold bg-red-700 text-white whitespace-nowrap">Semua Tugas</button>
      <button onclick="selectStageFilter('EXECUTION')" data-stage="EXECUTION" class="stage-chip px-3.5 py-1.5 rounded-full text-[11px] font-semibold bg-white text-slate-600 border border-slate-200 whitespace-nowrap">Siap Eksekusi</button>
      <button onclick="selectStageFilter('CONFIRMATION')" data-stage="CONFIRMATION" class="stage-chip px-3.5 py-1.5 rounded-full text-[11px] font-semibold bg-white text-slate-600 border border-slate-200 whitespace-nowrap">Riwayat & Konfirmasi</button>
    `;
  }
}

function switchBottomTab(tab) {
  appState.currentBottomTab = tab;
  const viewHome = document.getElementById('viewHome');
  const headerEl = viewHome?.querySelector('header');
  const statSection = document.getElementById('dashboardStatGrid')?.closest('section');

  viewHome.classList.toggle('hidden', tab !== 'HOME' && tab !== 'DOCS');
  document.getElementById('viewOutlets').classList.toggle('hidden', tab !== 'OUTLETS');
  document.getElementById('viewAccount').classList.toggle('hidden', tab !== 'ACCOUNT');

  // Bedakan Beranda (Dashboard Ringkasan + Per Outlet) vs Dokumen (Fokus Daftar Dokumen SPSD)
  if (tab === 'DOCS') {
    if (headerEl) headerEl.classList.add('hidden');
    if (statSection) statSection.classList.add('hidden');
    const secRow = document.getElementById('lblHomeSectionTitle')?.closest('section');
    if (secRow) {
      secRow.classList.remove('mt-4');
      secRow.classList.add('pt-4');
    }
  } else if (tab === 'HOME') {
    if (headerEl) headerEl.classList.remove('hidden');
    if (statSection) statSection.classList.remove('hidden');
    const secRow = document.getElementById('lblHomeSectionTitle')?.closest('section');
    if (secRow) {
      secRow.classList.add('mt-4');
      secRow.classList.remove('pt-4');
    }
  }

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

  applyRoleDashboardLayout();
  if (tab === 'OUTLETS') {
    renderOutletCards();
  } else if (tab === 'HOME' || tab === 'DOCS') {
    renderTransaksiCards();
  }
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
  if (st === 'COMPLETED' || st === 'SELESAI') return 'COMPLETED';
  if (st.includes('KONFIRMASI')) return 'CONFIRMATION';
  if (st.includes('EXECUTION') || st.includes('PARTIAL') || st.includes('READY') || st.includes('MENUNGGU MAPPING')) return 'EXECUTION';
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
        Nama_Outlet: info.Nama_Outlet || trx.Nama_Outlet || masterMatch.Nama_Outlet || trx.nama_outlet || oid,
        Tipe_Outlet: info.Tipe_Outlet || trx.Tipe_Outlet || masterMatch.Tipe_Outlet || '-',
        Provinsi: info.Provinsi || trx.Provinsi || masterMatch.Provinsi || '-',
        Kab_Kota: info.Kab_Kota || trx.Kab_Kota || masterMatch.Kab_Kota || trx.kota || '-',
        Kecamatan: info.Kecamatan || trx.Kecamatan || masterMatch.Kecamatan || '',
        Kelurahan: info.Kelurahan || trx.Kelurahan || masterMatch.Kelurahan || '',
        Alamat_Lengkap: info.Alamat_Lengkap || trx.Alamat_Lengkap || masterMatch.Alamat_Lengkap || '-',
        PIC_Name: info.PIC_Name || trx.PIC_Name || masterMatch.PIC_Name || '-',
        Contact_Person: info.Contact_Person || trx.Contact_Person || masterMatch.Contact_Person || '-',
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

    const readyExecCount = activeTrx.filter(t => {
      const st = String(t.Status_Alur || t.status || "READY EXECUTION").toUpperCase();
      return st.includes("READY") || st.includes("EXECUTION") || st.includes("PARTIAL") || st.includes("MENUNGGU MAPPING");
    }).length;

    const confirmCount = activeTrx.filter(t => {
      const st = String(t.Status_Alur || t.status || "").toUpperCase();
      return st.includes("KONFIRMASI") || st === "EXECUTED" || st === "TERPASANG";
    }).length;

    const completedCount = activeTrx.filter(t => {
      const st = String(t.Status_Alur || t.status || "").toUpperCase();
      return st === "COMPLETED" || st === "SELESAI";
    }).length;

    const pillHtml = (count, tone = "amber") => {
      const cls = tone === "blue"
        ? "bg-blue-50 text-blue-700 border border-blue-200/70"
        : "bg-amber-50 text-amber-800 border border-amber-200/70";
      return `<span class="inline-flex items-center px-1.5 py-0.5 rounded-full ${cls} text-[9px] font-bold leading-tight mt-1 whitespace-nowrap">Pending: ${count}</span>`;
    };

    const targetGrid = document.getElementById("dashboardStatGrid");
    if (!targetGrid) return;

    if (isVendorMode) {
      targetGrid.className = "grid grid-cols-3 divide-x divide-slate-200/80 items-start text-center";
      targetGrid.innerHTML = `
        <button type="button" onclick="selectStageFilter('ALL')" class="px-1 flex flex-col items-center min-w-0 hover:bg-slate-50 rounded-lg py-0.5 transition">
          <div class="text-lg font-extrabold text-slate-900 leading-tight">${totalDealing}</div>
          <div class="text-[10px] font-semibold text-slate-500 mt-0.5 truncate w-full">Total Tugas</div>
        </button>
        <button type="button" onclick="selectStageFilter('EXECUTION')" class="px-1 flex flex-col items-center min-w-0 hover:bg-blue-50/50 rounded-lg py-0.5 transition">
          <div class="text-lg font-extrabold text-blue-700 leading-tight">${readyExecCount}</div>
          <div class="text-[10px] font-semibold text-slate-600 mt-0.5 truncate w-full">Siap Eksekusi</div>
          ${pillHtml(readyExecCount, "blue")}
        </button>
        <button type="button" onclick="selectStageFilter('CONFIRMATION')" class="px-1 flex flex-col items-center min-w-0 hover:bg-emerald-50/50 rounded-lg py-0.5 transition">
          <div class="text-lg font-extrabold text-emerald-700 leading-tight">${confirmCount + completedCount}</div>
          <div class="text-[10px] font-semibold text-emerald-700 mt-0.5 truncate w-full">Terkirim</div>
        </button>
      `;
    } else {
      targetGrid.className = "grid grid-cols-5 divide-x divide-slate-200/80 items-start text-center";
      targetGrid.innerHTML = `
        <button type="button" onclick="selectStageFilter('OUTLET')" class="px-0.5 flex flex-col items-center min-w-0 hover:bg-slate-50 rounded-lg py-0.5 transition">
          <div id="statOutlet" class="text-base font-extrabold text-slate-900 leading-tight">${totalOutlets}</div>
          <div class="text-[10px] font-semibold text-slate-500 mt-0.5 truncate w-full">Outlet</div>
        </button>
        <button type="button" onclick="selectStageFilter('DEALING')" class="px-0.5 flex flex-col items-center min-w-0 hover:bg-slate-50 rounded-lg py-0.5 transition">
          <div id="statDealing" class="text-base font-extrabold text-slate-900 leading-tight">${totalDealing}</div>
          <div class="text-[10px] font-semibold text-slate-500 mt-0.5 truncate w-full">Dealing</div>
        </button>
        <button type="button" onclick="selectStageFilter('EXECUTION')" class="px-0.5 flex flex-col items-center min-w-0 hover:bg-blue-50/50 rounded-lg py-0.5 transition">
          <div class="text-base font-extrabold text-blue-700 leading-tight">${readyExecCount}</div>
          <div class="text-[10px] font-semibold text-slate-600 mt-0.5 truncate w-full">Eksekusi</div>
          ${pillHtml(readyExecCount, "blue")}
        </button>
        <button type="button" onclick="selectStageFilter('CONFIRMATION')" class="px-0.5 flex flex-col items-center min-w-0 hover:bg-amber-50/50 rounded-lg py-0.5 transition">
          <div id="statConfirmation" class="text-base font-extrabold text-amber-600 leading-tight">${confirmCount}</div>
          <div class="text-[10px] font-semibold text-slate-600 mt-0.5 truncate w-full">Confirm</div>
          ${pillHtml(confirmCount, "amber")}
        </button>
        <button type="button" onclick="selectStageFilter('COMPLETED')" class="px-0.5 flex flex-col items-center min-w-0 hover:bg-emerald-50/50 rounded-lg py-0.5 transition">
          <div id="statCompleted" class="text-base font-extrabold text-emerald-700 leading-tight">${completedCount}</div>
          <div class="text-[10px] font-bold text-emerald-700 mt-0.5 truncate w-full">Komplit</div>
        </button>
      `;
    }
  } catch (err) {
    console.error("updateStats error:", err);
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

function buildSpsdDocumentCard(trx) {
  const docNo = String(trx.DOCNO || '-').trim();
  const safeDocNo = escapeHtml_(docNo);
  const safeClickDoc = docNo.replace(/[^a-zA-Z0-9_-]/g, '');
  const status = String(trx.Status_Alur || 'READY EXECUTION').trim();
  const safeStatus = escapeHtml_(status);
  const stUpper = status.toUpperCase();
  const isCompleted = stUpper === 'COMPLETED';
  const isDoneExec = ['COMPLETED', 'MENUNGGU KONFIRMASI', 'SELESAI', 'DONE', 'TERPASANG', 'EXECUTED'].includes(stUpper);

  const oid = escapeHtml_(trx.Outlet_ID || '-');
  const namaOutlet = escapeHtml_(trx.Nama_Outlet || trx.outletInfo?.Nama_Outlet || trx.Outlet_ID || '-');
  const kota = escapeHtml_(trx.Kab_Kota || trx.outletInfo?.Kab_Kota || '-');
  const brand = escapeHtml_(trx.Brand || '-');
  const prog = escapeHtml_(trx.Jenis_Program || '-');
  const hasAp = Boolean(String(trx.No_Action_Proposal || '').trim()); const ap = hasAp ? escapeHtml_(trx.No_Action_Proposal) : 'Tanpa AP • Langsung Jalan';

  const badgeCls = isCompleted
    ? 'bg-emerald-100 text-emerald-800'
    : (stUpper.includes('KONFIRMASI') ? 'bg-amber-100 text-amber-800' : 'bg-blue-100 text-blue-800');

  return `
    <div onclick="openActionModal('${safeClickDoc}', '${safeStatus}')" class="bg-white rounded-2xl p-4 shadow-sm border border-slate-100 hover:border-red-200 active:scale-[0.99] transition cursor-pointer space-y-2.5">
      <div class="flex items-start justify-between gap-2">
        <div>
          <div class="flex items-center gap-1.5 flex-wrap">
            <span class="text-[11px] font-extrabold font-mono text-red-700 bg-red-50 border border-red-100 px-2 py-0.5 rounded-md">${safeDocNo}</span>
            <span class="text-[10px] font-bold text-slate-600 bg-slate-100 px-2 py-0.5 rounded-md font-mono">${oid}</span>
          </div>
          <h4 class="font-bold text-sm text-slate-800 mt-1.5">${namaOutlet}</h4>
          <p class="text-[11px] text-slate-500">${brand} — ${prog} • ${kota}</p>
        </div>
        <span class="px-2.5 py-1 rounded-full text-[10px] font-bold ${badgeCls} shrink-0">${safeStatus}</span>
      </div>

      <div class="pt-2 border-t border-slate-100 flex items-center justify-between gap-2 text-[11px]">
        <span class="text-slate-500"><span class="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold ${hasAp ? 'bg-indigo-50 text-indigo-700 font-mono' : 'bg-sky-50 text-sky-700 border border-sky-200/70'}">${ap}</span></span>
        <div class="flex items-center gap-1.5 shrink-0" onclick="event.stopPropagation()">
          ${isDoneExec ? `
            <button type="button" onclick="printVendorExecutionDocument('${safeClickDoc}')" class="px-2.5 py-1 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-[10px] font-bold shadow-xs">
              🖨️ ${isCompleted ? 'Download Dokumentasi' : 'Cetak Bukti'}
            </button>
          ` : `
            <button type="button" onclick="printSpsdDocument('${safeClickDoc}')" class="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[10px] font-bold">
              🖨️ Cetak SPSD
            </button>
          `}
        </div>
      </div>
    </div>`;
}

function renderTransaksiCards() {
  const container = document.getElementById('cardListContainer');
  if (!container) return;
  const q = (document.getElementById('searchQuery')?.value || '').trim().toLowerCase();
  const stage = appState.currentStageFilter || 'ALL';
  const activeTab = appState.currentBottomTab || 'HOME';

  // MODE TAB DOKUMEN: Tampilkan langsung daftar dokumen SPSD individual
  if (activeTab === 'DOCS') {
    const isVendor = typeof isVendorUser === 'function' && isVendorUser();
    const vendorId = String(appState.sessionUser?.userId || '').trim().toUpperCase();
    const allTrx = appState.dashboardCache.transaksi || [];

    const filteredDocs = allTrx.filter(t => {
      if (isVendor && vendorId && String(t.Vendor_ID || '').trim().toUpperCase() !== vendorId) return false;
      const matchStage = stage === 'ALL' || stage === 'OUTLET' || getTrxStageCategory(t) === stage;
      const text = `${t.DOCNO || ''} ${t.Outlet_ID || ''} ${t.Nama_Outlet || ''} ${t.Brand || ''} ${t.Jenis_Program || ''} ${t.Kab_Kota || ''} ${t.No_Action_Proposal || ''}`.toLowerCase();
      return matchStage && (!q || text.includes(q));
    });

    if (!filteredDocs.length) {
      container.innerHTML = `
        <div class="bg-white rounded-2xl p-8 text-center border border-slate-100">
          <div class="text-xs font-semibold text-slate-500">Dokumen SPSD tidak ditemukan</div>
          <p class="text-[11px] text-slate-400 mt-1">Cari dengan nomor DOCNO, kode outlet, atau pilih filter tahap lain.</p>
        </div>`;
      return;
    }

    container.innerHTML = filteredDocs.map(buildSpsdDocumentCard).join('');
    return;
  }

  // MODE TAB BERANDA: Tampilkan daftar dikelompokkan per Outlet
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




