function isAnyActionModalOpen_() {
  const ids = ['modalVendorExec', 'modalInternalConf', 'modalDealing', 'modalOutlet', 'modalOutletDetail', 'modalReadOnlySpsd'];
  return ids.some(id => {
    const el = document.getElementById(id);
    return el && el.style.display !== 'none' && !el.classList.contains('hidden');
  });
}
function applyRoleDashboardLayout() {
  const isVendor = typeof isVendorUser === 'function' && isVendorUser();
  const quickSec = document.getElementById('quickAccessSection');
  const chipCont = document.getElementById('chipContainer');
  const fabBtn = document.getElementById('navFabAdd');

  if (isVendor) {
    if (quickSec) quickSec.classList.add('hidden');
    if (fabBtn) fabBtn.style.display = 'none';
    if (chipCont && !chipCont.dataset.vendorMode) {
      chipCont.dataset.vendorMode = '1';
      chipCont.innerHTML = `
        <button onclick="selectStageFilter('ALL')" data-stage="ALL" class="stage-chip px-3.5 py-1.5 rounded-full text-[11px] font-semibold bg-red-700 text-white whitespace-nowrap">Semua Tugas</button>
        <button onclick="selectStageFilter('EXECUTION')" data-stage="EXECUTION" class="stage-chip px-3.5 py-1.5 rounded-full text-[11px] font-semibold bg-white text-slate-600 border border-slate-200 whitespace-nowrap">Siap Eksekusi</button>
        <button onclick="selectStageFilter('CONFIRMATION')" data-stage="CONFIRMATION" class="stage-chip px-3.5 py-1.5 rounded-full text-[11px] font-semibold bg-white text-slate-600 border border-slate-200 whitespace-nowrap">Riwayat & Konfirmasi</button>
      `;
    }
  }
}

function switchBottomTab(tab) {
  const isVendor = typeof isVendorUser === 'function' && isVendorUser();
  document.getElementById('viewHome').classList.toggle('hidden', tab !== 'HOME' && tab !== 'DOCS');
  document.getElementById('viewOutlets').classList.toggle('hidden', tab !== 'OUTLETS');
  document.getElementById('viewAccount').classList.toggle('hidden', tab !== 'ACCOUNT');
  const quickSec = document.getElementById('quickAccessSection');
  if (quickSec) quickSec.classList.toggle('hidden', tab === 'DOCS' || isVendor);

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
    const outletList = (typeof outletList !== "undefined" && Array.isArray(outletList))
      ? outletList
      : (Array.isArray(state.outletList) ? state.outletList : []);

    const bodyText = (document.body?.innerText || "").toUpperCase();
    const hasVendorBadge = Array.from(document.querySelectorAll("span, div, p, small")).some(el => {
      if (el.children.length > 0) return false;
      return /^(VENDOR|MITRA_VENDOR|PARTNER_VENDOR)$/.test((el.textContent || "").trim().toUpperCase());
    });

    const roleStr = String(
      state.currentUser?.role ||
      state.currentUser?.tipe ||
      state.user?.role ||
      state.userRole ||
      state.role ||
      state.loginRole ||
      state.session?.role ||
      ""
    ).toUpperCase();

    const isVendorMode =
      roleStr.includes("VENDOR") ||
      hasVendorBadge ||
      Boolean(document.getElementById("viewVendor")) ||
      Boolean(document.getElementById("vendorDashboard")) ||
      /\bVENDOR\b/.test(bodyText);

    const vendorId = String(
      state.currentUser?.vendorId ||
      state.currentUser?.idVendor ||
      state.currentUser?.id ||
      state.user?.vendorId ||
      state.vendorId ||
      ""
    ).trim().toLowerCase();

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
    const totalOutlets = outletList.length > 0 ? outletList.length : outletIdsFromTrx.size;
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
      <span class="inline-flex items-center px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-semibold leading-tight mt-1">
        Pending: <strong class="font-bold ml-1">${count}</strong>
      </span>
    `;

    const applyToRoot = (rootEl) => {
      if (!rootEl) return;

      rootEl.querySelectorAll("div, span").forEach(el => {
        const t = (el.textContent || "").trim();
        if (/^0[1-4]$/.test(t) && el.children.length === 0 && !el.closest("header, nav")) {
          const card = el.closest("[class*='rounded']") || el.parentElement;
          if (card && card.parentElement && card.parentElement.children.length === 4) {
            card.parentElement.style.display = "none";
          } else if (card) {
            card.style.display = "none";
          }
        }
      });

      rootEl.querySelectorAll("div").forEach(el => {
        if (el.closest("header, nav")) return;
        const txt = (el.textContent || "").replace(/\s+/g, " ").trim().toLowerCase();
        if (txt.includes("akses cepat lapangan") && el.children.length <= 6) {
          const box = el.closest("section, div[id], div.px-4, div.mt-4") || el.parentElement;
          if (box) box.style.display = "none";
        }
      });

      const activeDocTitle = Array.from(rootEl.querySelectorAll("div, span, p, a, button")).find(el =>
        el.children.length === 0 && /^(total dokumen aktif|lihat semua)$/i.test((el.textContent || "").trim())
      );
      if (activeDocTitle) {
        const topRow = activeDocTitle.closest(".flex, .grid, [class*='justify-between']") || activeDocTitle.parentElement;
        if (topRow) topRow.style.display = "none";
      }

      const mappedBetween = rootEl.querySelector("[data-mapped-between='1']");
      if (mappedBetween) mappedBetween.remove();

      const sampleLabel = Array.from(rootEl.querySelectorAll("div, span, p")).find(el => {
        if (el.children.length > 0 || el.closest("header, nav")) return false;
        const t = (el.textContent || "").trim().toLowerCase();
        return t === "outlet" || t === "dealing" || t === "mapping" || t === "execution" || t === "confirm";
      });

      if (sampleLabel) {
        const statGrid = sampleLabel.closest(".grid, [class*='grid-cols']");
        if (statGrid) {
          statGrid.setAttribute("data-stats-managed", "1");
          const isVendorContainer = isVendorMode || Boolean(rootEl.closest("#viewVendor, #vendorDashboard"));

          if (isVendorContainer) {
            statGrid.className = "grid grid-cols-4 divide-x divide-slate-200/80 items-start text-center pt-2";
            statGrid.innerHTML = `
              <div class="px-1 flex flex-col items-center">
                <div class="text-lg font-extrabold text-slate-900 leading-tight">${totalDealing}</div>
                <div class="text-[11px] text-slate-600 mt-1">Dealing</div>
              </div>
              <div class="px-1 flex flex-col items-center">
                <div class="text-lg font-extrabold text-slate-900 leading-tight">${mappedCount}</div>
                <div class="text-[11px] text-slate-600 mt-1">Mapping</div>
                ${pillHtml(pendingMapCount)}
              </div>
              <div class="px-1 flex flex-col items-center">
                <div class="text-lg font-extrabold text-slate-900 leading-tight">${executedCount}</div>
                <div class="text-[11px] text-slate-600 mt-1">Execution</div>
                ${pillHtml(pendingExecCount)}
              </div>
              <div class="px-1 flex flex-col items-center">
                <div class="text-lg font-extrabold text-slate-900 leading-tight">${completedCount}</div>
                <div class="text-[11px] text-slate-600 mt-1">Confirm</div>
                ${pillHtml(pendingConfCount)}
              </div>
            `;
          } else {
            statGrid.className = "grid grid-cols-5 divide-x divide-slate-200/80 items-start text-center pt-2";
            statGrid.innerHTML = `
              <div class="px-1 flex flex-col items-center">
                <div class="text-lg font-extrabold text-slate-900 leading-tight">${totalOutlets}</div>
                <div class="text-[11px] text-slate-600 mt-1">Outlet</div>
              </div>
              <div class="px-1 flex flex-col items-center">
                <div class="text-lg font-extrabold text-slate-900 leading-tight">${totalDealing}</div>
                <div class="text-[11px] text-slate-600 mt-1">Dealing</div>
              </div>
              <div class="px-1 flex flex-col items-center">
                <div class="text-lg font-extrabold text-slate-900 leading-tight">${mappedCount}</div>
                <div class="text-[11px] text-slate-600 mt-1">Mapping</div>
                ${pillHtml(pendingMapCount)}
              </div>
              <div class="px-1 flex flex-col items-center">
                <div class="text-lg font-extrabold text-slate-900 leading-tight">${executedCount}</div>
                <div class="text-[11px] text-slate-600 mt-1">Execution</div>
                ${pillHtml(pendingExecCount)}
              </div>
              <div class="px-1 flex flex-col items-center">
                <div class="text-lg font-extrabold text-slate-900 leading-tight">${completedCount}</div>
                <div class="text-[11px] text-slate-600 mt-1">Confirm</div>
                ${pillHtml(pendingConfCount)}
              </div>
            `;
          }
        }
      }
    };

    const containers = [
      document.getElementById("viewHome"),
      document.getElementById("viewVendor"),
      document.getElementById("vendorDashboard"),
      document.getElementById("app"),
      document.body
    ].filter((el, idx, arr) => el && arr.indexOf(el) === idx);

    containers.forEach(applyToRoot);

    if (!window.__statsGuardInstalled && document.body) {
      window.__statsGuardInstalled = true;
      let guardTimer = null;
      const obs = new MutationObserver(() => {
        const hasOutletInVendor = isVendorMode && Array.from(document.querySelectorAll("div, span, p")).some(
          el => el.children.length === 0 && (el.textContent || "").trim().toLowerCase() === "outlet"
        );
        if (hasOutletInVendor) {
          clearTimeout(guardTimer);
          guardTimer = setTimeout(() => updateStats(), 50);
        }
      });
      obs.observe(document.body, { childList: true, subtree: true });
    }
  } catch (err) {
    console.warn("updateStats guard:", err);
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
  const id = o.Outlet_ID || '-';
  const nama = o.Nama_Outlet || 'Outlet Tanpa Nama';
  const tipe = o.Tipe_Outlet || '-';
  const kota = o.Kab_Kota || '-';
  const kec = o.Kecamatan || '';
  const pic = o.PIC_Name || '-';
  const hp = o.Contact_Person || '-';
  const deals = Array.isArray(o.deals) ? o.deals : [];
  const dealCount = deals.length;
  const latestStatus = dealCount > 0 ? (deals[0].Status_Alur || 'AKTIF') : 'BELUM ADA DEALING';
  const isVendor = typeof isVendorUser === 'function' && isVendorUser();

  return `
    <div onclick="openOutletDetailModal('${id}')" class="bg-white rounded-2xl p-4 shadow-sm border border-slate-100 hover:border-red-200 active:scale-[0.99] transition cursor-pointer space-y-2.5">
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

















