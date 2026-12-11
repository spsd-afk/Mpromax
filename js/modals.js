(function installDefinitiveModalController() {
  function showModalEl(el) {
    if (!el) return;
    el.classList.remove('hidden');
    el.style.setProperty('display', 'flex', 'important');
    el.style.setProperty('visibility', 'visible', 'important');
    el.style.setProperty('opacity', '1', 'important');
    el.style.setProperty('pointer-events', 'auto', 'important');
  }

  function hideModalEl(el) {
    if (!el) return;
    el.classList.add('hidden');
    el.style.setProperty('display', 'none', 'important');
    el.style.setProperty('visibility', 'hidden', 'important');
    el.style.setProperty('pointer-events', 'none', 'important');
  }

  window.forceUnlockScreen = function() {
    ['modalOutletDetail', 'modalVendorExec', 'modalAction', 'modalOutlet', 'modalSpsd'].forEach(id => {
      const el = document.getElementById(id);
      if (el && el.classList.contains('hidden')) hideModalEl(el);
    });
    if (typeof toggleGlobalSaveLock === 'function') toggleGlobalSaveLock(false);
    document.body.style.overflow = '';
    document.body.style.pointerEvents = 'auto';
  };

  window.closeOutletDetailModal = function() {
    hideModalEl(document.getElementById('modalOutletDetail'));
    window.forceUnlockScreen();
  };

  // Tangkap klik pada tombol buka detail maupun tombol tutup (✕ / Tutup / backdrop)
  document.addEventListener('click', (e) => {
    const openTrigger = e.target.closest('[onclick*="openOutletDetailModal"]');
    if (openTrigger) {
      window.forceUnlockScreen();
      setTimeout(() => {
        const m = document.getElementById('modalOutletDetail');
        if (m) showModalEl(m);
      }, 0);
      return;
    }

    const detailModal = document.getElementById('modalOutletDetail');
    if (detailModal && !detailModal.classList.contains('hidden')) {
      const closeBtn = e.target.closest('#modalOutletDetail [onclick*="close"], #modalOutletDetail button[aria-label="Close"]');
      if (closeBtn || e.target === detailModal) {
        e.preventDefault();
        window.closeOutletDetailModal();
      }
    }
  }, true);

  window.addEventListener('pageshow', window.forceUnlockScreen);
})();
function forceUnlockScreen() {
  ['modalOutletDetail', 'modalVendorExec', 'modalAction', 'modalOutlet', 'modalSpsd'].forEach(id => {
    const el = document.getElementById(id);
    if (!el) return;
    const isHidden = el.classList.contains('hidden') || el.style.display === 'none' || el.style.visibility === 'hidden';
    if (isHidden) {
      el.classList.add('hidden');
      el.style.display = 'none';
      el.style.visibility = 'hidden';
      el.style.pointerEvents = 'none';
    }
  });
  if (typeof toggleGlobalSaveLock === 'function') toggleGlobalSaveLock(false);
  document.body.style.overflow = '';
  document.body.style.pointerEvents = 'auto';
}
window.addEventListener('pageshow', forceUnlockScreen);
function getNormalizedUserRole() {
  const u = appState.sessionUser || {};
  return String(u.role || u.userType || u.jabatan || '').trim().toUpperCase();
}
function isVendorUser() {
  return getNormalizedUserRole() === 'VENDOR' || String(appState.sessionUser?.userType || '').toUpperCase() === 'VENDOR';
}
function isMasterHoUser() {
  const u = appState.sessionUser || {};
  const uid = String(u.userId || u.id || '').trim();
  if (uid === '126800') return true;
  const r = getNormalizedUserRole();
  return ['MASTER_HO', 'HO', 'ADMIN_HO', 'SUPER_ADMIN', 'ADMIN N', 'ADMIN_N', 'ADMIN NASIONAL', 'NFPM'].includes(r);
}
function isRegionalAdminOnly() {
  if (isMasterHoUser() || isVendorUser()) return false;
  const r = getNormalizedUserRole();
  return r.includes('ADMIN') || r === 'RFPM';
}
function canCreateOutletOrDealing() {
  if (isMasterHoUser()) return true;
  if (isVendorUser() || isRegionalAdminOnly()) return false;
  return true;
}
function enforceRoleUiRestrictions() { return;
  if (canCreateOutletOrDealing()) return;
  document.querySelectorAll('[onclick*="openNewOutletModal"], [onclick*="openDealingModal"], #btnNewOutlet, #navAddOutlet').forEach(el => {
    el.style.display = 'none';
  });
}
document.addEventListener('DOMContentLoaded', () => setTimeout(enforceRoleUiRestrictions, 300));

async function promptCancelOutletByMaster(outletId, namaOutlet) {
  if (!isMasterHoUser()) return alert('Hanya MASTER_HO yang dapat membatalkan Outlet.');
  const alasan = prompt(`Masukkan alasan pembatalan / penonaktifan outlet ${namaOutlet} (${outletId}):`);
  if (!alasan) return;
  toggleGlobalSaveLock(true, `Membatalkan outlet ${outletId}...`);
  try {
    await callGasApi('cancelOutlet', { user: appState.sessionUser, outletId, alasan });
    closeOutletDetailModal();
    if (window.triggerRealtimeSync) await window.triggerRealtimeSync(true);
    toggleGlobalSaveLock(false);
    alert(`Outlet ${outletId} berhasil dibatalkan.`);
  } catch (err) {
    toggleGlobalSaveLock(false);
    alert(err.message || 'Gagal membatalkan outlet.');
  }
}

async function promptCancelSpsdByMaster(docNo) {
  if (!isMasterHoUser()) return alert('Hanya MASTER_HO yang dapat membatalkan SPK/SPSD.');
  const alasan = prompt(`Masukkan alasan pembatalan SPK / SPSD ${docNo}:`);
  if (!alasan) return;
  toggleGlobalSaveLock(true, `Membatalkan SPK ${docNo}...`);
  try {
    await callGasApi('cancelSPSD', { user: appState.sessionUser, docNo, alasan });
    if (window.triggerRealtimeSync) await window.triggerRealtimeSync(true);
    toggleGlobalSaveLock(false);
    alert(`SPK ${docNo} berhasil dibatalkan.`);
  } catch (err) {
    toggleGlobalSaveLock(false);
    alert(err.message || 'Gagal membatalkan SPK.');
  }
}

function openMasterReviseModal(docNo) {
  if (!isMasterHoUser()) return alert('Akses khusus MASTER_HO.');
  const allTrx = appState.dashboardCache?.transaksi || [];
  const trx = allTrx.find(t => String(t.DOCNO || '').trim() === String(docNo || '').trim());
  if (!trx) return alert('Dokumen tidak ditemukan.');

  let modal = document.getElementById('modalMasterRevise');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'modalMasterRevise';
    document.body.appendChild(modal);
  }
  modal.classList.remove('hidden'); modal.style.display = 'flex'; modal.style.visibility = 'visible'; modal.style.pointerEvents = 'auto'; modal.className = 'fixed inset-0 z-[80] bg-slate-900/65 backdrop-blur-xs items-end sm:items-center justify-center p-0 sm:p-4 flex';

  const vendors = (appState.catalogs && Array.isArray(appState.catalogs.vendors)) ? appState.catalogs.vendors : [];
  const vendorOpts = vendors.map(v => `<option value="${v.Vendor_ID}" ${String(v.Vendor_ID) === String(trx.Vendor_ID) ? 'selected' : ''}>${v.Nama_Vendor} (${v.Vendor_ID})</option>`).join('');

  modal.innerHTML = `
    <div class="bg-white w-full max-w-md rounded-t-3xl sm:rounded-3xl p-5 max-h-[90vh] overflow-y-auto shadow-2xl space-y-3.5 text-xs">
      <div class="flex items-center justify-between pb-3 border-b border-slate-100">
        <div>
          <span class="text-[10px] font-bold uppercase tracking-wider text-purple-600">MASTER_HO — Full Control</span>
          <h3 class="text-base font-extrabold text-slate-900">Revisi & Override ${trx.DOCNO}</h3>
        </div>
        <button type="button" onclick="document.getElementById('modalMasterRevise').style.display='none'" class="w-8 h-8 rounded-full bg-slate-100 text-slate-600 flex items-center justify-center font-bold">✕</button>
      </div>

      <form onsubmit="handleSaveMasterRevise(event, '${trx.DOCNO}')" class="space-y-3">
        <div>
          <label class="block font-bold text-slate-700 mb-1">Vendor Pelaksana</label>
          <select id="revVendorId" class="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-white">${vendorOpts}</select>
        </div>
        <div class="grid grid-cols-2 gap-2">
          <div>
            <label class="block font-bold text-slate-700 mb-1">Brand</label>
            <input id="revBrand" type="text" value="${trx.Brand || ''}" class="w-full px-3 py-2 rounded-xl border border-slate-200 uppercase font-bold">
          </div>
          <div>
            <label class="block font-bold text-slate-700 mb-1">Jenis Program</label>
            <input id="revProgram" type="text" value="${trx.Jenis_Program || ''}" class="w-full px-3 py-2 rounded-xl border border-slate-200 uppercase font-bold">
          </div>
        </div>
        <div class="grid grid-cols-2 gap-2">
          <div>
            <label class="block font-bold text-slate-700 mb-1">Nomor AP</label>
            <input id="revNoAp" type="text" value="${trx.No_Action_Proposal || ''}" class="w-full px-3 py-2 rounded-xl border border-slate-200 uppercase font-mono font-bold">
          </div>
          <div>
            <label class="block font-bold text-slate-700 mb-1">Status Alur</label>
            <select id="revStatusAlur" class="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white font-bold">
              <option value="MENUNGGU MAPPING AP" ${trx.Status_Alur === 'MENUNGGU MAPPING AP' ? 'selected' : ''}>MENUNGGU MAPPING AP</option>
              <option value="READY EXECUTION" ${trx.Status_Alur === 'READY EXECUTION' ? 'selected' : ''}>READY EXECUTION</option>
              <option value="EXECUTED" ${trx.Status_Alur === 'EXECUTED' ? 'selected' : ''}>EXECUTED</option>
              <option value="CONFIRMED" ${trx.Status_Alur === 'CONFIRMED' ? 'selected' : ''}>CONFIRMED</option>
              <option value="CANCELLED" ${trx.Status_Alur === 'CANCELLED' ? 'selected' : ''}>CANCELLED</option>
            </select>
          </div>
        </div>
        <div>
          <label class="block font-bold text-slate-700 mb-1">Catatan Revisi MASTER_HO</label>
          <input id="revCatatan" type="text" value="${trx.Catatan_Admin || ''}" class="w-full px-3 py-2 rounded-xl border border-slate-200">
        </div>
        <div class="pt-2 flex gap-2">
          <button type="button" onclick="document.getElementById('modalMasterRevise').style.display='none'" class="w-1/3 py-3 rounded-xl bg-slate-100 text-slate-700 font-bold">Batal</button>
          <button type="submit" class="w-2/3 py-3 rounded-xl bg-purple-600 text-white font-bold shadow-lg shadow-purple-200">Simpan Revisi</button>
        </div>
      </form>
    </div>
  `;
}

async function handleSaveMasterRevise(e, docNo) {
  e.preventDefault();
  toggleGlobalSaveLock(true, `Menyimpan revisi ${docNo}...`);
  try {
    await callGasApi('reviseSPSDByMaster', {
      user: appState.sessionUser,
      docNo,
      Vendor_ID: document.getElementById('revVendorId').value,
      Brand: document.getElementById('revBrand').value.toUpperCase(),
      Jenis_Program: document.getElementById('revProgram').value.toUpperCase(),
      No_Action_Proposal: document.getElementById('revNoAp').value.toUpperCase(),
      Status_Alur: document.getElementById('revStatusAlur').value,
      Catatan_Admin: document.getElementById('revCatatan').value
    });
    document.getElementById('modalMasterRevise').style.display = 'none';
    if (window.triggerRealtimeSync) await window.triggerRealtimeSync(true);
    toggleGlobalSaveLock(false);
    alert(`Revisi ${docNo} berhasil disimpan.`);
  } catch (err) {
    toggleGlobalSaveLock(false);
    alert(err.message || 'Gagal menyimpan revisi.');
  }
}
let selectedOutletPhotos = [];
let selectedDealingPhotos = [];
let dealingItemRows = [];

function toggleGlobalSaveLock(locked, message = 'Menyimpan data...') {
  document.querySelectorAll('button, input, select, textarea').forEach(el => {
    if (locked) {
      if (!el.disabled) {
        el.dataset.wasEnabled = '1';
        el.disabled = true;
      }
    } else if (el.dataset.wasEnabled === '1') {
      el.disabled = false;
      delete el.dataset.wasEnabled;
    }
  });

  let blocker = document.getElementById('globalSaveBlocker');
  if (!blocker) {
    blocker = document.createElement('div');
    blocker.id = 'globalSaveBlocker';
    blocker.className = 'fixed inset-0 z-[9999] bg-slate-950/75 backdrop-blur-xs hidden items-center justify-center p-6';
    blocker.innerHTML = `
      <div class="bg-white rounded-3xl p-6 max-w-xs w-full text-center shadow-2xl border border-slate-100 space-y-3">
        <div class="w-12 h-12 mx-auto rounded-full border-4 border-rose-100 border-t-rose-600 animate-spin"></div>
        <h4 class="text-sm font-extrabold text-slate-900">Mohon Tunggu Sebentar</h4>
        <p id="globalSaveBlockerText" class="text-xs text-slate-500 leading-relaxed"></p>
      </div>
    `;
    document.body.appendChild(blocker);
  }

  const txt = document.getElementById('globalSaveBlockerText');
  if (txt) txt.textContent = message;

  if (locked) {
    blocker.classList.remove('hidden');
    blocker.style.display = 'flex';
  } else {
    blocker.classList.add('hidden');
    blocker.style.display = 'none';
  }
}

function showOutletSuccessModal(info) {
  let modal = document.getElementById('modalOutletSuccess');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'modalOutletSuccess';
    modal.className = 'fixed inset-0 z-[90] bg-slate-950/70 backdrop-blur-xs hidden items-center justify-center p-4';
    document.body.appendChild(modal);
  }

  modal.innerHTML = `
    <div class="bg-white w-full max-w-sm rounded-3xl overflow-hidden shadow-2xl border border-emerald-100">
      <div class="bg-gradient-to-br from-emerald-500 to-teal-600 p-6 text-center text-white">
        <div class="w-14 h-14 mx-auto mb-3 rounded-full bg-white/20 flex items-center justify-center ring-4 ring-white/30">
          <svg class="w-8 h-8 text-white" fill="none" stroke="currentColor" stroke-width="3" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7"></path>
          </svg>
        </div>
        <span class="inline-block px-3 py-0.5 rounded-full bg-white/20 text-[10px] font-bold uppercase tracking-wider mb-1">Data Tersimpan</span>
        <h3 class="text-lg font-extrabold">Berhasil Disimpan!</h3>
      </div>

      <div class="p-5 space-y-4 text-xs">
        <div class="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 text-center">
          <span class="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">Nomor Dokumen / ID</span>
          <span class="text-base font-black tracking-wide text-slate-900 font-mono mt-0.5 block">${info.outletId}</span>
        </div>

        <div class="space-y-2 text-slate-600 bg-white rounded-xl border border-slate-100 p-3">
          <div class="flex justify-between gap-2">
            <span class="text-slate-400">Nama Toko</span>
            <span class="font-bold text-slate-800 text-right">${info.namaOutlet}</span>
          </div>
          <div class="flex justify-between gap-2">
            <span class="text-slate-400">Keterangan</span>
            <span class="font-semibold text-slate-700 text-right">${info.tipeOutlet}</span>
          </div>
          <div class="flex justify-between gap-2">
            <span class="text-slate-400">Detail</span>
            <span class="font-semibold text-slate-700 text-right">${info.kabKota}</span>
          </div>
          ${info.photoCount > 0 ? `
          <div class="flex justify-between gap-2">
            <span class="text-slate-400">Lampiran</span>
            <span class="font-semibold text-emerald-600 text-right">${info.photoCount} Foto</span>
          </div>` : ''}
        </div>

        <button type="button" onclick="closeOutletSuccessModal(true)" class="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold shadow-lg shadow-emerald-200">
          Selesai
        </button>
      </div>
    </div>
  `;

  modal.classList.remove('hidden'); modal.style.display = 'flex'; modal.style.visibility = 'visible'; modal.style.pointerEvents = 'auto';
  modal.style.display = 'flex'; modal.style.pointerEvents = 'auto';
}

function closeOutletSuccessModal(switchToHome = false) {
  const modal = document.getElementById('modalOutletSuccess');
  if (modal) {
    modal.classList.add('hidden');
    modal.style.display = 'none'; modal.style.pointerEvents = 'none'; forceUnlockScreen();
  }
  if (switchToHome && typeof switchBottomTab === 'function') {
    switchBottomTab('HOME');
  }
}

function extractCatalogList(possibleKeys, categoryFilter = '') {
  const cats = appState.catalogs || {};
  let rawList = [];

  for (const k of possibleKeys) {
    if (Array.isArray(cats[k]) && cats[k].length) {
      rawList = cats[k];
      break;
    }
  }

  if (!rawList.length) {
    for (const k of ['items', 'masterItem', 'Master_Item', 'katalog', 'allItems']) {
      if (Array.isArray(cats[k]) && cats[k].length) {
        rawList = cats[k];
        break;
      }
    }
  }

  if (categoryFilter && rawList.length) {
    const filtered = rawList.filter(row => {
      if (typeof row === 'string') return true;
      const kat = String(row.Kategori || row.kategori || row.Jenis || row.jenis || row.Type || '').toUpperCase();
      return !kat || kat.includes(categoryFilter.toUpperCase());
    });
    if (filtered.length) rawList = filtered;
  }

  return rawList.map(row => {
    if (typeof row === 'string') {
      return { label: row.trim(), value: row.trim(), sub: '', satuan: 'PCS' };
    }
    const name =
      row.Nama_Brand || row.Brand || row.brand ||
      row.Nama_Program || row.Jenis_Program || row.Program || row.program ||
      row.Nama_Item || row.Item || row.namaItem || row.Nama_Material || row.Nama_Kompensasi ||
      Object.values(row).find(v => typeof v === 'string' && v.trim().length > 1) || '';
    const satuan = row.Satuan || row.satuan || row.Unit || row.unit || 'PCS';
    return {
      label: String(name).trim(),
      value: String(name).trim(),
      sub: satuan !== 'PCS' ? `Satuan: ${satuan}` : '',
      satuan: String(satuan).trim().toUpperCase()
    };
  }).filter(x => x.value);
}

let activePickerCallback = null;
let activePickerItems = [];
let activePickerSelected = '';

function openModernSlicerPicker({ title, subtitle, items, selectedValue, onSelect }) {
  activePickerItems = items || [];
  activePickerSelected = String(selectedValue || '');
  activePickerCallback = onSelect;

  let picker = document.getElementById('modernSlicerModal');
  if (!picker) {
    picker = document.createElement('div');
    picker.id = 'modernSlicerModal';
    document.body.appendChild(picker);
  }
  picker.className = 'fixed inset-0 z-[75] bg-slate-950/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4';

  picker.innerHTML = `
    <div class="bg-white w-full max-w-md rounded-t-3xl sm:rounded-3xl p-5 max-h-[82vh] flex flex-col shadow-2xl border border-slate-100">
      <div class="w-10 h-1 bg-slate-200 rounded-full mx-auto mb-3 sm:hidden"></div>
      <div class="flex items-center justify-between pb-3 border-b border-slate-100">
        <div>
          <span class="text-[10px] font-bold uppercase tracking-wider text-blue-600">${subtitle || 'Pilih Data'}</span>
          <h4 class="text-base font-extrabold text-slate-900">${title}</h4>
        </div>
        <button type="button" onclick="closeModernSlicerPicker()" class="w-8 h-8 rounded-full bg-slate-100 text-slate-600 flex items-center justify-center font-bold">✕</button>
      </div>

      <div class="mt-3 relative">
        <input id="slicerSearchInput" type="text" oninput="renderModernSlicerList(this.value)" placeholder="Ketik untuk mencari..." class="w-full pl-9 pr-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-800 focus:outline-none focus:border-blue-500 focus:bg-white">
        <svg class="w-4 h-4 text-slate-400 absolute left-3 top-3" fill="none" stroke="currentColor" stroke-width="2" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" d="M21 21l-4.35-4.35M17 11a6 6 0 11-12 0 6 6 0 0112 0z"></path>
        </svg>
      </div>

      <div id="slicerOptionsContainer" class="mt-3 overflow-y-auto space-y-1.5 pr-1 flex-1"></div>
    </div>
  `;

  renderModernSlicerList('');
  // Keyboard hanya muncul saat user menyentuh kolom pencarian
}

function renderModernSlicerList(query) {
  const box = document.getElementById('slicerOptionsContainer');
  if (!box) return;
  const q = String(query || '').trim().toLowerCase();
  const filtered = activePickerItems.filter(it =>
    !q || it.label.toLowerCase().includes(q) || (it.sub && it.sub.toLowerCase().includes(q)) || String(it.value).toLowerCase().includes(q)
  );

  if (!filtered.length) {
    box.innerHTML = `<div class="py-8 text-center text-xs text-slate-400">Data tidak ditemukan.</div>`;
    return;
  }

  box.innerHTML = filtered.map((it, idx) => {
    const isSel = String(it.value) === activePickerSelected;
    return `
      <button type="button" onclick="selectModernSlicerItem(${idx}, '${q.replace(/'/g, "\\'")}')"
        class="w-full text-left px-3.5 py-3 rounded-2xl border transition flex items-center justify-between gap-2 ${
          isSel
            ? 'bg-blue-50/90 border-blue-500 text-blue-900 shadow-xs'
            : 'bg-white border-slate-100 hover:bg-slate-50 text-slate-800'
        }">
        <div>
          <div class="text-xs font-bold">${it.label}</div>
          ${it.sub ? `<div class="text-[10px] ${isSel ? 'text-blue-600' : 'text-slate-400'} mt-0.5">${it.sub}</div>` : ''}
        </div>
        <div class="w-5 h-5 rounded-full flex items-center justify-center shrink-0 ${
          isSel ? 'bg-blue-600 text-white' : 'border border-slate-300'
        }">
          ${isSel ? '<svg class="w-3 h-3" fill="none" stroke="currentColor" stroke-width="3" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7"></path></svg>' : ''}
        </div>
      </button>
    `;
  }).join('');
}

function selectModernSlicerItem(filteredIdx, query) {
  const q = String(query || '').trim().toLowerCase();
  const filtered = activePickerItems.filter(it =>
    !q || it.label.toLowerCase().includes(q) || (it.sub && it.sub.toLowerCase().includes(q)) || String(it.value).toLowerCase().includes(q)
  );
  const chosen = filtered[filteredIdx];
  closeModernSlicerPicker();
  if (chosen && typeof activePickerCallback === 'function') {
    activePickerCallback(chosen);
  }
}

function closeModernSlicerPicker() {
  const picker = document.getElementById('modernSlicerModal');
  if (picker) picker.remove();
}

function formatRupiahInput(el) {
  if (!el) return;
  const digits = el.value.replace(/\D/g, '');
  el.dataset.rawNumber = digits;
  if (!digits) {
    el.value = '';
    return;
  }
  el.value = 'Rp ' + Number(digits).toLocaleString('id-ID');
}

function getRawRupiahNumber(elId) {
  const el = document.getElementById(elId);
  if (!el) return '0';
  const digits = (el.dataset.rawNumber || el.value || '').replace(/\D/g, '');
  return digits || '0';
}
function ensureOutletModalDom() {
  let modal = document.getElementById('modalOutlet');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'modalOutlet';
    document.body.appendChild(modal);
  }
  modal.className = 'fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs items-end sm:items-center justify-center p-0 sm:p-4 hidden';

  if (!modal.dataset.rendered) {
    modal.innerHTML = `
      <div class="bg-white w-full max-w-lg rounded-t-3xl sm:rounded-3xl p-5 max-h-[92vh] overflow-y-auto shadow-2xl">
        <div class="flex items-center justify-between pb-3 border-b border-slate-100 sticky top-0 bg-white z-10">
          <div>
            <span class="text-[10px] font-bold uppercase tracking-wider text-rose-600">01. Master Outlet</span>
            <h3 class="text-base font-extrabold text-slate-900">Registrasi Outlet Baru</h3>
          </div>
          <button type="button" onclick="closeOutletModal()" class="w-8 h-8 rounded-full bg-slate-100 text-slate-600 flex items-center justify-center font-bold">✕</button>
        </div>

        <form id="formCreateOutlet" onsubmit="handleCreateOutlet(event)" class="space-y-3.5 mt-4 text-xs">
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label class="block font-bold text-slate-700 mb-1">Nama Outlet *</label>
              <input id="outNama" type="text" required placeholder="TOKO MAJU JAYA" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 uppercase focus:outline-none focus:border-rose-500">
            </div>
            <div>
              <label class="block font-bold text-slate-700 mb-1">Tipe Outlet *</label>
              <input id="outTipe" type="hidden" required>
              <button type="button" onclick="openTipeOutletSlicer()" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white text-left flex items-center justify-between hover:border-rose-400 focus:outline-none">
                <span id="outTipeDisplay" class="font-semibold text-slate-400 truncate">Pilih Tipe Outlet...</span>
                <span class="text-slate-400 text-[10px]">▼</span>
              </button>
            </div>
          </div>

          <div class="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
            <div class="flex items-center justify-between">
              <span class="font-bold text-slate-700">Koordinat GPS & Deteksi Alamat</span>
              <button type="button" onclick="captureOutletGps(true)" class="px-2.5 py-1 rounded-lg bg-slate-800 text-white text-[11px] font-semibold">Deteksi Ulang GPS</button>
            </div>
            <div class="grid grid-cols-2 gap-2">
              <input id="outLat" type="text" required placeholder="Latitude" class="w-full px-3 py-2 rounded-lg bg-white border border-slate-200 text-slate-700 font-mono text-[11px]">
              <input id="outLng" type="text" required placeholder="Longitude" class="w-full px-3 py-2 rounded-lg bg-white border border-slate-200 text-slate-700 font-mono text-[11px]">
            </div>
            <p id="gpsStatusText" class="text-[11px] text-slate-600">Mendeteksi lokasi GPS...</p>
          </div>

          <div class="grid grid-cols-2 gap-2.5">
            <div>
              <label class="block font-bold text-slate-700 mb-1">Provinsi *</label>
              <input id="outProvinsi" type="text" required placeholder="Auto-deteksi..." class="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 uppercase focus:outline-none focus:border-rose-500">
            </div>
            <div>
              <label class="block font-bold text-slate-700 mb-1">Kabupaten / Kota *</label>
              <input id="outKabKota" type="text" required placeholder="Auto-deteksi..." class="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 uppercase focus:outline-none focus:border-rose-500">
            </div>
          </div>

          <div class="grid grid-cols-2 gap-2.5">
            <div>
              <label class="block font-bold text-slate-700 mb-1">Kecamatan *</label>
              <input id="outKecamatan" type="text" required placeholder="Auto-deteksi..." class="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 uppercase focus:outline-none focus:border-rose-500">
            </div>
            <div>
              <label class="block font-bold text-slate-700 mb-1">Kelurahan / Desa *</label>
              <input id="outKelurahan" type="text" required placeholder="Auto-deteksi..." class="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 uppercase focus:outline-none focus:border-rose-500">
            </div>
          </div>

          <div>
            <label class="block font-bold text-slate-700 mb-1">Alamat Lengkap *</label>
            <textarea id="outAlamat" rows="2" required placeholder="AUTO-DETEKSI ALAMAT JALAN..." oninput="this.value=this.value.toUpperCase()" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 uppercase focus:outline-none focus:border-rose-500"></textarea>
          </div>

          <div class="grid grid-cols-2 gap-2.5">
            <div>
              <label class="block font-bold text-slate-700 mb-1">Nama PIC / Pemilik *</label>
              <input id="outPicName" type="text" required placeholder="NAMA PEMILIK TOKO" oninput="this.value=this.value.toUpperCase()" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 uppercase focus:outline-none focus:border-rose-500">
            </div>
            <div>
              <label class="block font-bold text-slate-700 mb-1">No. HP / WhatsApp PIC *</label>
              <input id="outContact" type="tel" required placeholder="0812xxxxxxxx" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:border-rose-500">
            </div>
          </div>

          <div class="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
            <div class="flex items-center justify-between">
              <label class="font-bold text-slate-700">Foto Outlet * </label>
            </div>
            <label class="w-full py-2.5 px-3 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-center cursor-pointer flex items-center justify-center gap-2 shadow-xs">
              <span>📷 Ambil Foto</span>
              <input id="outCameraInput" type="file" accept="image/*" capture="environment" onchange="handleAddOutletPhotos(this)" class="hidden">
            </label>
            <div id="outletPhotoPreviewList" class="grid grid-cols-4 gap-2 pt-1"></div>
          </div>

          <div class="pt-2 flex gap-2">
            <button type="button" onclick="closeOutletModal()" class="w-1/3 py-3 rounded-xl bg-slate-100 text-slate-700 font-bold">Batal</button>
            <button type="submit" id="btnSubmitOutlet" class="w-2/3 py-3 rounded-xl bg-rose-600 text-white font-bold shadow-lg shadow-rose-200">Simpan Outlet</button>
          </div>
        </form>
      </div>
    `;
    modal.dataset.rendered = '1';
  }
  return modal;
}

function openTipeOutletSlicer() {
  const defaultTipes = [
    { value: 'GT - GROSIR', label: 'GT - GROSIR', sub: 'General Trade • Skala Grosir' },
    { value: 'GT - SEMI GROSIR', label: 'GT - SEMI GROSIR', sub: 'General Trade • Semi Grosir' },
    { value: 'GT - RETAIL / WARUNG', label: 'GT - RETAIL / WARUNG', sub: 'General Trade • Retail / Warung' },
    { value: 'MTI - MINIMARKET LOKAL', label: 'MTI - MINIMARKET LOKAL', sub: 'Modern Trade Independent' },
    { value: 'KANTIN / HOREKA', label: 'KANTIN / HOREKA', sub: 'Hotel, Restoran, Kafe & Kantin' },
    { value: 'LAINNYA', label: 'LAINNYA', sub: 'Kategori Outlet Lainnya' }
  ];
  const catTipes = extractCatalogList(['tipeOutlet', 'outletTypes', 'tipe_outlet']);
  const items = catTipes.length ? catTipes : defaultTipes;

  openModernSlicerPicker({
    title: 'Pilih Tipe Outlet',
    subtitle: 'Klasifikasi saluran distribusi outlet',
    items: items,
    selectedValue: document.getElementById('outTipe')?.value || '',
    onSelect: (item) => {
      const inp = document.getElementById('outTipe');
      const disp = document.getElementById('outTipeDisplay');
      if (inp) inp.value = item.value;
      if (disp) {
        disp.textContent = item.label;
        disp.className = 'font-bold text-slate-800 truncate';
      }
    }
  });
}

function openNewOutletModal() {
  if (!canCreateOutletOrDealing()) return alert('Akses ditolak: Role Anda tidak memiliki izin mendaftarkan outlet baru.');
  if (!canCreateOutletOrDealing()) return alert('Akses ditolak: Role Anda tidak memiliki izin mendaftarkan outlet baru.');
  const modal = ensureOutletModalDom();
  const tInp = document.getElementById('outTipe');
  const tDisp = document.getElementById('outTipeDisplay');
  if (tInp) tInp.value = '';
  if (tDisp) { tDisp.textContent = 'Pilih Tipe Outlet...'; tDisp.className = 'font-semibold text-slate-400 truncate'; }
  modal.classList.remove('hidden'); modal.style.display = 'flex'; modal.style.visibility = 'visible'; modal.style.pointerEvents = 'auto';
  modal.style.display = 'flex'; modal.style.pointerEvents = 'auto';
  renderOutletPhotoPreviews();
  captureOutletGps(true);
}

function closeOutletModal() {
  const modal = document.getElementById('modalOutlet');
  if (!modal) return;
  modal.classList.add('hidden');
  modal.style.display = 'none'; modal.style.pointerEvents = 'none'; forceUnlockScreen();
}

function setFieldVal(id, val, forceOverwrite) {
  const el = document.getElementById(id);
  if (!el || !val) return;
  if (forceOverwrite || !el.value.trim()) el.value = val;
}

async function autoDetectAddressFromCoords(lat, lng, forceOverwrite, accuracyMeters) {
  const statusEl = document.getElementById('gpsStatusText');
  if (statusEl) statusEl.textContent = `GPS terkunci (±${accuracyMeters}m). Mendeteksi wilayah...`;

  let detected = false;
  try {
    const arcRes = await fetch(`https://geocode.arcgis.com/arcgis/rest/services/World/GeocodeServer/reverseGeocode?location=${lng},${lat}&langCode=id&f=pjson`);
    if (arcRes.ok) {
      const arcData = await arcRes.json();
      const a = arcData.address || {};
      const prov = (a.Region || '').toUpperCase();
      const kab = (a.Subregion || a.City || '').toUpperCase();
      const kec = (a.District || a.City || '').toUpperCase();
      const kel = (a.Neighborhood || a.District || '').toUpperCase();
      const alamat = a.LongLabel || a.Match_addr || [a.Address, kel, kec, kab, prov].filter(Boolean).join(', ');
      if (prov || kab || alamat) {
        setFieldVal('outProvinsi', prov, forceOverwrite);
        setFieldVal('outKabKota', kab, forceOverwrite);
        setFieldVal('outKecamatan', kec, forceOverwrite);
        setFieldVal('outKelurahan', kel, forceOverwrite);
        setFieldVal('outAlamat', alamat, forceOverwrite);
        detected = Boolean(prov && kab);
      }
    }
  } catch (_) {}

  try {
    const nomRes = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&accept-language=id`);
    if (nomRes.ok) {
      const data = await nomRes.json();
      const addr = data.address || {};
      const prov = (addr.state || addr.region || '').replace(/^Provinsi\s+/i, '').toUpperCase();
      const kab = (addr.city || addr.county || addr.regency || addr.municipality || '').toUpperCase();
      const kec = (addr.suburb || addr.city_district || addr.district || '').toUpperCase();
      const kel = (addr.village || addr.neighbourhood || addr.hamlet || '').toUpperCase();
      const jalan = [addr.road, addr.house_number, kel, kec, kab, addr.postcode].filter(Boolean).join(', ') || data.display_name || '';
      setFieldVal('outProvinsi', prov, !detected && forceOverwrite);
      setFieldVal('outKabKota', kab, !detected && forceOverwrite);
      setFieldVal('outKecamatan', kec, false);
      setFieldVal('outKelurahan', kel, false);
      setFieldVal('outAlamat', jalan, false);
      if (prov || kab) detected = true;
    }
  } catch (_) {}

  if (statusEl) {
    statusEl.textContent = detected ? `GPS & Wilayah terdeteksi (±${accuracyMeters}m).` : `GPS terkunci (±${accuracyMeters}m).`;
  }
}

function captureOutletGps(forceOverwrite = true) {
  const latInp = document.getElementById('outLat');
  const lngInp = document.getElementById('outLng');
  const statusEl = document.getElementById('gpsStatusText');
  if (!latInp || !lngInp) return;

  if (!navigator.geolocation) {
    if (statusEl) statusEl.textContent = 'GPS tidak didukung browser ini.';
    return;
  }

  if (statusEl) statusEl.textContent = 'Mengambil koordinat GPS...';
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      const lat = pos.coords.latitude.toFixed(6);
      const lng = pos.coords.longitude.toFixed(6);
      const acc = Math.round(pos.coords.accuracy);
      latInp.value = lat;
      lngInp.value = lng;
      autoDetectAddressFromCoords(lat, lng, forceOverwrite, acc);
    },
    () => {
      if (statusEl) statusEl.textContent = 'Izin lokasi ditolak / GPS mati.';
    },
    { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 }
  );
}

function buildDriveStandardPhotoName_(aktivitas, seqNum) {
  const akt = String(aktivitas || 'PHOTO').trim().toUpperCase();
  const rawUser = (typeof appState !== 'undefined' && appState.sessionUser)
    ? (appState.sessionUser.userId || appState.sessionUser.id || appState.sessionUser.name || 'USER')
    : 'USER';
  const cleanId = String(rawUser).replace(/[^a-zA-Z0-9_-]/g, '') || 'USER';
  const now = new Date();
  const dd = String(now.getDate()).padStart(2, '0');
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const yyyy = now.getFullYear();
  return `${akt}_${cleanId}_${dd}${mm}${yyyy}_${seqNum || 1}.jpg`;
}

function resolveActivePhotoContext_() {
  let outletName = '';
  let outletAddress = '';
  let aktivitas = 'DOKUMENTASI';

  const isVisible = (id) => {
    const el = document.getElementById(id);
    return el && el.style.display !== 'none' && !el.classList.contains('hidden');
  };

  const findOutletById = (oid) => {
    const target = String(oid || '').trim().toUpperCase();
    if (!target) return null;
    const list = (typeof getEffectiveOutletsWithDeals === 'function')
      ? getEffectiveOutletsWithDeals()
      : ((typeof appState !== 'undefined' && Array.isArray(appState.outletList)) ? appState.outletList : []);
    return list.find(o => String(o.Outlet_ID || o.outletId || '').trim().toUpperCase() === target) || null;
  };

  const findTrxByDoc = (docNo) => {
    const target = String(docNo || '').trim().toUpperCase();
    if (!target) return null;
    const list = (typeof appState !== 'undefined' && appState.dashboardCache && Array.isArray(appState.dashboardCache.transaksi))
      ? appState.dashboardCache.transaksi : [];
    return list.find(t => String(t.DOCNO || t.docNo || '').trim().toUpperCase() === target) || null;
  };

  if (isVisible('modalInternalConf')) {
    aktivitas = 'CONFIRMATION';
    const docTxt = document.querySelector('#modalInternalConf h3')?.textContent?.trim() || '';
    const trx = findTrxByDoc(docTxt);
    const out = trx ? (trx.outletInfo || findOutletById(trx.Outlet_ID)) : null;
    outletName = out?.Nama_Outlet || document.querySelector('#modalInternalConf .font-extrabold.text-slate-800')?.textContent?.trim() || '';
    outletAddress = [out?.Alamat_Lengkap, out?.Kecamatan, out?.Kab_Kota].filter(Boolean).join(', ');
  } else if (isVisible('modalVendorExec')) {
    aktivitas = 'EXECUTION';
    const docTxt = document.querySelector('#modalVendorExec h3')?.textContent?.trim() || '';
    const trx = findTrxByDoc(docTxt);
    const out = trx ? (trx.outletInfo || findOutletById(trx.Outlet_ID)) : null;
    outletName = out?.Nama_Outlet || document.querySelector('#modalVendorExec .font-extrabold.text-slate-800')?.textContent?.trim() || '';
    outletAddress = [out?.Alamat_Lengkap, out?.Kecamatan, out?.Kab_Kota].filter(Boolean).join(', ');
  } else if (isVisible('modalDealing') || isVisible('modalAddDealing')) {
    aktivitas = 'DEALING';
    const selOut = (typeof selectedDealingOutlet !== 'undefined' && selectedDealingOutlet) ? selectedDealingOutlet : null;
    if (selOut) {
      outletName = selOut.Nama_Outlet || '';
      outletAddress = [selOut.Alamat_Lengkap, selOut.Kecamatan, selOut.Kab_Kota].filter(Boolean).join(', ');
    } else {
      const mEl = document.getElementById('modalDealing') || document.getElementById('modalAddDealing');
      outletName = mEl?.querySelector('.font-extrabold.text-slate-800')?.textContent?.trim() || '';
    }
  } else {
    aktivitas = 'SURVEY OUTLET';
    const namaInp = document.getElementById('outletNama') || document.querySelector('[name="Nama_Outlet"]');
    const almtInp = document.getElementById('outletAlamat') || document.querySelector('[name="Alamat_Lengkap"]');
    const kecInp  = document.getElementById('outletKecamatan') || document.querySelector('[name="Kecamatan"]');
    const kabInp  = document.getElementById('outletKabKota') || document.querySelector('[name="Kab_Kota"]');
    outletName = namaInp?.value?.trim() || '';
    outletAddress = [almtInp?.value?.trim(), kecInp?.value?.trim(), kabInp?.value?.trim()].filter(Boolean).join(', ');
  }

  return { aktivitas, outletName, outletAddress };
}

function fitCanvasSingleLine_(ctx, text, maxWidth, startSize, minSize, fontWeight, fontFamily) {
  let size = startSize;
  const clean = String(text || '').trim();
  while (size > minSize) {
    ctx.font = `${fontWeight} ${size}px ${fontFamily}`;
    if (ctx.measureText(clean).width <= maxWidth) break;
    size -= 1;
  }
  ctx.font = `${fontWeight} ${size}px ${fontFamily}`;
  let out = clean;
  if (ctx.measureText(out).width > maxWidth) {
    while (out.length > 4 && ctx.measureText(out + '...').width > maxWidth) {
      out = out.slice(0, -1);
    }
    out += '...';
  }
  return { text: out, size };
}

function wrapCanvasLines_(ctx, text, maxWidth, fontSize, maxLines, fontWeight, fontFamily) {
  ctx.font = `${fontWeight} ${fontSize}px ${fontFamily}`;
  const words = String(text || '').trim().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const lines = [];
  let current = '';
  for (let i = 0; i < words.length; i++) {
    const test = current ? (current + ' ' + words[i]) : words[i];
    if (ctx.measureText(test).width <= maxWidth) {
      current = test;
    } else {
      if (current) lines.push(current);
      current = words[i];
      if (lines.length >= maxLines) break;
    }
  }
  if (current && lines.length < maxLines) lines.push(current);
  if (lines.length === maxLines && words.length > 0) {
    let last = lines[maxLines - 1];
    if (ctx.measureText(last).width > maxWidth) {
      while (last.length > 4 && ctx.measureText(last + '...').width > maxWidth) {
        last = last.slice(0, -1);
      }
      lines[maxLines - 1] = last + '...';
    }
  }
  return lines;
}

function compressImageUnder100KB(file, maxBytes = 100 * 1024, meta = {}) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = reject;
    reader.onload = (e) => {
      const img = new Image();
      img.onerror = reject;
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        let maxDim = 1280;
        let quality = 0.82;
        let dataUrl = '';
        let byteSize = Infinity;

        const autoCtx = resolveActivePhotoContext_();
        const aktLabel = String(meta.aktivitas || autoCtx.aktivitas || 'DOKUMENTASI').trim().toUpperCase();
        const outletTitle = String(meta.outletName || autoCtx.outletName || 'OUTLET').trim().toUpperCase();
        const outletAddr = String(meta.outletAddress || autoCtx.outletAddress || '').trim();
        const driveFileName = meta.driveFileName || buildDriveStandardPhotoName_(aktLabel, meta.seq || 1);

        const now = new Date();
        const tsStr = now.toLocaleDateString('id-ID', { day: '2-digit', month: '2-digit', year: 'numeric' }) +
          ' ' + now.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) + ' WIB';

        for (let attempt = 0; attempt < 12; attempt++) {
          let w = img.width;
          let h = img.height;
          if (w > maxDim || h > maxDim) {
            if (w >= h) { h = Math.round((h * maxDim) / w); w = maxDim; }
            else { w = Math.round((w * maxDim) / h); h = maxDim; }
          }
          canvas.width = w;
          canvas.height = h;
          ctx.clearRect(0, 0, w, h);
          ctx.drawImage(img, 0, 0, w, h);

          const padX = Math.max(12, Math.round(w * 0.028));
          const padY = Math.max(8, Math.round(h * 0.012));
          const maxTextW = w - (padX * 2);

          const baseTitleSize = Math.max(12, Math.round(w * 0.028));
          const baseAddrSize  = Math.max(10, Math.round(w * 0.022));
          const baseTimeSize  = Math.max(10, Math.round(w * 0.021));

          const titleFit = fitCanvasSingleLine_(ctx, outletTitle, maxTextW, baseTitleSize, 9, 'bold', 'sans-serif');
          const addrLines = outletAddr
            ? wrapCanvasLines_(ctx, outletAddr, maxTextW, baseAddrSize, 2, 'normal', 'sans-serif')
            : [];
          const timeFit = fitCanvasSingleLine_(ctx, `${tsStr}  •  ${aktLabel}`, maxTextW, baseTimeSize, 8, 'bold', 'sans-serif');

          const lineGap = Math.max(4, Math.round(baseAddrSize * 0.32));
          const bannerH = padY + titleFit.size +
            (addrLines.length ? (addrLines.length * (baseAddrSize + lineGap)) : 0) +
            lineGap + timeFit.size + padY;

          ctx.fillStyle = 'rgba(15, 23, 42, 0.80)';
          ctx.fillRect(0, h - bannerH, w, bannerH);

          let curY = h - bannerH + padY + titleFit.size;
          ctx.fillStyle = '#fde047';
          ctx.font = `bold ${titleFit.size}px sans-serif`;
          ctx.fillText(titleFit.text, padX, curY);

          if (addrLines.length) {
            ctx.fillStyle = '#ffffff';
            ctx.font = `${baseAddrSize}px sans-serif`;
            addrLines.forEach(ln => {
              curY += baseAddrSize + lineGap;
              ctx.fillText(ln, padX, curY);
            });
          }

          curY += timeFit.size + lineGap;
          ctx.fillStyle = '#cbd5e1';
          ctx.font = `bold ${timeFit.size}px sans-serif`;
          ctx.fillText(timeFit.text, padX, curY);

          dataUrl = canvas.toDataURL('image/jpeg', quality);
          const base64 = dataUrl.split(',')[1] || '';
          byteSize = Math.ceil((base64.length * 3) / 4);
          if (byteSize <= maxBytes) break;

          if (quality > 0.48) {
            quality -= 0.1;
          } else {
            maxDim = Math.round(maxDim * 0.82);
            quality = 0.65;
          }
        }

        const base64 = dataUrl.split(',')[1] || '';
        resolve({
          fileName: driveFileName,
          mimeType: 'image/jpeg',
          base64,
          dataUrl,
          sizeBytes: byteSize
        });
      };
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  });
}
function validateRealTimeCameraFile(file) {
  if (!file) return false;
  const ageMs = Math.abs(Date.now() - (file.lastModified || Date.now()));
  if (file.lastModified && ageMs > 3 * 60 * 1000) {
    alert('Harap ambil foto baru secara langsung menggunakan kamera!');
    return false;
  }
  return true;
}

async function handleAddOutletPhotos(inputEl) {
  const files = Array.from(inputEl.files || []);
  inputEl.value = '';
  if (!files.length) return;
  const remaining = 20;

  const validFiles = files.slice(0, remaining).filter(validateRealTimeCameraFile);
  for (const f of validFiles) {
    const compressed = await compressImageUnder100KB(f, 100 * 1024);
    selectedOutletPhotos.push(compressed);
  }
  renderOutletPhotoPreviews();
}

function removeOutletPhoto(idx) {
  selectedOutletPhotos.splice(idx, 1);
  renderOutletPhotoPreviews();
}

function renderOutletPhotoPreviews() {
  const listEl = document.getElementById('outletPhotoPreviewList');
  const badgeEl = document.getElementById('photoCounterBadge');
  if (badgeEl) badgeEl.textContent = ``;
  if (!listEl) return;

  listEl.innerHTML = selectedOutletPhotos.map((p, idx) => `
    <div class="relative rounded-xl overflow-hidden border border-slate-200 bg-white aspect-square">
      <img src="${p.dataUrl}" class="w-full h-full object-cover">
      <button type="button" onclick="removeOutletPhoto(${idx})" class="absolute top-0.5 right-0.5 w-5 h-5 rounded-full bg-rose-600 text-white text-[10px] font-bold flex items-center justify-center">✕</button>
    </div>
  `).join('');
}

async function handleCreateOutlet(e) {
  e.preventDefault();
  if (selectedOutletPhotos.length === 0) return alert('Harap ambil minimal 1 foto outlet.');

  const payload = {
    namaOutlet: document.getElementById('outNama').value.trim().toUpperCase(),
    tipeOutlet: document.getElementById('outTipe').value,
    provinsi: document.getElementById('outProvinsi').value.trim().toUpperCase(),
    kabKota: document.getElementById('outKabKota').value.trim().toUpperCase(),
    kecamatan: document.getElementById('outKecamatan').value.trim().toUpperCase(),
    kelurahan: document.getElementById('outKelurahan').value.trim().toUpperCase(),
    alamatLengkap: document.getElementById('outAlamat').value.trim().toUpperCase(),
    picName: document.getElementById('outPicName').value.trim().toUpperCase(),
    contactPerson: document.getElementById('outContact').value.trim(),
    latitude: document.getElementById('outLat').value.trim(),
    longitude: document.getElementById('outLng').value.trim(),
    photos: selectedOutletPhotos.map(({ fileName, mimeType, base64, dataUrl }) => ({ fileName, mimeType, base64, dataUrl }))
  };

  const photoCount = selectedOutletPhotos.length;
  toggleGlobalSaveLock(true, `Menyimpan ${payload.namaOutlet}...`);

  if (!payload.tipeOutlet) return alert('Harap pilih Tipe Outlet terlebih dahulu.');

  try {
    const res = await callGasApi('createOutlet', { user: appState.sessionUser, ...payload });
    const newId = res.outletId || res.data?.outletId || 'BARU';

    // Optimistic Real-Time: langsung sisipkan ke state & cache lokal tanpa jeda
    appState.outletList = appState.outletList || [];
    appState.outletList.unshift({
      Outlet_ID: newId,
      Nama_Outlet: payload.namaOutlet,
      Tipe_Outlet: payload.tipeOutlet,
      Provinsi: payload.provinsi,
      Kab_Kota: payload.kabKota,
      Kecamatan: payload.kecamatan,
      Kelurahan: payload.kelurahan,
      Alamat_Lengkap: payload.alamatLengkap,
      PIC_Name: payload.picName,
      Contact_Person: payload.contactPerson,
      Latitude: payload.latitude,
      Longitude: payload.longitude
    });
    if (typeof updateStats === 'function') updateStats();
    if (typeof renderTransaksiCards === 'function') renderTransaksiCards();
    if (typeof renderOutletCards === 'function') renderOutletCards();

    e.target.reset();
    selectedOutletPhotos = [];
    renderOutletPhotoPreviews();
    closeOutletModal();

    toggleGlobalSaveLock(false);
    showOutletSuccessModal({
      outletId: newId,
      namaOutlet: payload.namaOutlet,
      tipeOutlet: payload.tipeOutlet,
      kabKota: `${payload.kabKota}, ${payload.provinsi}`,
      photoCount: photoCount
    });

    if (window.triggerRealtimeSync) window.triggerRealtimeSync(true);
    else if (typeof loadDashboardData === 'function') loadDashboardData(true);
  } catch (err) {
    toggleGlobalSaveLock(false);
    alert(err.message || 'Gagal menyimpan data outlet.');
  }
}

function resolveVendorDisplayName(vendorId) {
  const vid = String(vendorId || '').trim();
  if (!vid) return 'Belum ditunjuk';
  const vendors = (appState.catalogs && Array.isArray(appState.catalogs.vendors)) ? appState.catalogs.vendors : [];
  const found = vendors.find(v => String(v.Vendor_ID || '').trim().toUpperCase() === vid.toUpperCase());
  return found ? `${found.Nama_Vendor} (${vid})` : vid;
}

function openOutletDetailModal(outletId) {
  forceUnlockScreen();
  const outlets = typeof getEffectiveOutletsWithDeals === 'function' ? getEffectiveOutletsWithDeals() : [];
  const outlet = outlets.find(o => (o.Outlet_ID || o.outletId) === outletId);
  if (!outlet) return alert('Data outlet tidak ditemukan.');

  const isVendor = isVendorUser();
  const canDeal = canCreateOutletOrDealing();
  const deals = Array.isArray(outlet.deals) ? outlet.deals : [];

  let modal = document.getElementById('modalOutletDetail');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'modalOutletDetail';
    document.body.appendChild(modal);
  }
  modal.className = 'fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs items-end sm:items-center justify-center p-0 sm:p-4 flex';

  const dealsHtml = deals.length
    ? deals.map(d => {
        const docNo = d.DOCNO || '-';
        const status = d.Status_Alur || 'READY EXECUTION';
        const brand = d.Brand || '-';
        const prog = d.Jenis_Program || '-';
        const periode = (d.Contract_Start && d.Contract_End) ? `${d.Contract_Start} s/d ${d.Contract_End}` : '-';
        const vendorDisplay = resolveVendorDisplayName(d.Vendor_ID);
        const apDisplay = d.No_Action_Proposal ? ` • AP: ${d.No_Action_Proposal}` : '';
        return `
          <div class="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-2">
            <div class="flex items-start justify-between gap-2">
              <div>
                <span class="text-[10px] font-extrabold font-mono text-red-700 bg-red-50 border border-red-100 px-2 py-0.5 rounded-md">${docNo}</span>
                <h5 class="font-bold text-xs text-slate-800 mt-1">${brand} — ${prog}</h5>
                <p class="text-[10px] text-slate-500">Periode: ${periode}${apDisplay}</p>
              </div>
              ${isVendor ? "" : `<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700">${status}</span>`}
            </div>
            <div class="pt-2 border-t border-slate-200/70 flex items-center justify-between gap-2">
              <span class="text-[10px] text-slate-500 truncate">Vendor: <strong class="text-slate-700">${vendorDisplay}</strong></span>
              <div class="flex items-center gap-1.5 shrink-0 flex-wrap justify-end">
                ${(() => {
                  const stUpper = String(status || '').toUpperCase();
                  const isDoneExec = ['MENUNGGU KONFIRMASI', 'COMPLETED', 'SELESAI', 'DONE', 'TERPASANG', 'EXECUTED'].includes(stUpper);
                  if (isVendor) {
                    if (isDoneExec) {
                      return `<button type="button" onclick="printVendorExecutionDocument('${docNo}')" class="px-3.5 py-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-[11px] font-bold shrink-0 shadow-sm">${status === 'COMPLETED' ? '🖨️ Dokumentasi Lengkap' : '🖨️ Cetak Bukti Eksekusi'}</button>`;
                    }
                    return `<button type="button" onclick="event.stopPropagation(); openActionModal('${docNo}', '${status}')" class="px-3.5 py-1.5 rounded-xl bg-purple-700 hover:bg-purple-800 text-white text-[11px] font-semibold shrink-0">Eksekusi Lapangan</button>`;
                  }
                  if (status === 'COMPLETED') {
                    return `<button type="button" onclick="printVendorExecutionDocument('${docNo}')" class="px-2.5 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-[11px] font-bold shrink-0">🖨️ Complete Documentation</button>`;
                  }
                  if (status === 'MENUNGGU KONFIRMASI') {
                    return `<button type="button" onclick="event.stopPropagation(); openActionModal('${docNo}', '${status}')" class="px-3.5 py-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-[11px] font-semibold shrink-0">Process Confirmation</button>`;
                  }
                  return `
                    <button type="button" onclick="printSpsdDocument('${docNo}')" class="px-2.5 py-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-[11px] font-bold shrink-0">🖨️ Cetak SPSD</button>
                    <button type="button" onclick="event.stopPropagation(); openActionModal('${docNo}', '${status}')" class="px-3.5 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-semibold shrink-0">Pilih & Proses</button>
                  `;
                })()}
              </div> ${isMasterHoUser() ? `<button type="button" onclick="openMasterReviseModal('${docNo}')" class="px-2.5 py-1.5 rounded-xl bg-purple-50 hover:bg-purple-100 text-purple-700 border border-purple-200 text-[11px] font-bold shrink-0">Revisi</button>` : ''} ${isMasterHoUser() && status !== 'CANCELLED' ? `<button type="button" onclick="promptCancelSpsdByMaster('${docNo}')" class="px-2.5 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-[11px] font-bold shrink-0">Cancel SPK</button>` : ''}
            </div>
          </div>`;
      }).join('')
    : `
      <div class="p-6 rounded-2xl bg-slate-50 border border-dashed border-slate-200 text-center">
        <p class="text-xs font-semibold text-slate-500">Belum ada dokumen Dealing (SPSD)</p>
        <p class="text-[11px] text-slate-400 mt-0.5">${!canDeal ? 'Belum ada dokumen SPSD yang tersedia untuk akun Anda di outlet ini.' : 'Klik tombol "+ Buat Dealing Baru" di atas untuk mengajukan SPSD.'}</p>
      </div>`;

  modal.innerHTML = `
    <div class="bg-white w-full max-w-lg rounded-t-3xl sm:rounded-3xl p-5 max-h-[92vh] overflow-y-auto shadow-2xl space-y-4">
      <div class="flex items-start justify-between pb-3 border-b border-slate-100 sticky top-0 bg-white z-10">
        <div>
          <span class="text-[11px] font-extrabold font-mono text-amber-800 bg-amber-50 border border-amber-200 px-2.5 py-0.5 rounded-md">${outlet.Outlet_ID}</span>
          <h3 class="text-base font-extrabold text-slate-900 mt-1.5">${outlet.Nama_Outlet}</h3>
          <p class="text-[11px] text-slate-500">${outlet.Alamat_Lengkap || `${outlet.Kecamatan || ''}, ${outlet.Kab_Kota || ''}`}</p>
        </div>
        <button type="button" onclick="closeOutletDetailModal()" class="w-8 h-8 rounded-full bg-slate-100 text-slate-600 flex items-center justify-center font-bold shrink-0">✕</button>
      </div>

      <div class="grid grid-cols-2 gap-2 p-3 rounded-2xl bg-slate-50 border border-slate-100 text-[11px]">
        <div>
          <span class="text-slate-400 block">Tipe Outlet</span>
          <strong class="text-slate-700">${outlet.Tipe_Outlet || '-'}</strong>
        </div>
        <div>
          <span class="text-slate-400 block">PIC / Kontak</span>
          <strong class="text-slate-700">${outlet.PIC_Name || '-'} (${outlet.Contact_Person || '-'})</strong>
        </div>
      </div>

      <div class="space-y-2.5">
        <div class="flex items-center justify-between">
          <h4 class="text-xs font-extrabold text-slate-800 uppercase tracking-wider">Daftar Kode Dealing (${deals.length})</h4>
          ${isMasterHoUser() ? `<button type="button" onclick="promptCancelOutletByMaster('${outlet.Outlet_ID}', '${(outlet.Nama_Outlet || '').replace(/'/g, '')}')" class="px-2.5 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 text-[11px] font-bold">Cancel Outlet</button>` : ''} ${!canDeal ? '' : `<button type="button" onclick="openDealingModalForOutlet('${outlet.Outlet_ID}')" class="px-3 py-1.5 rounded-xl bg-red-700 hover:bg-red-800 text-white text-[11px] font-bold shadow-sm">+ Buat Dealing Baru</button>`}
        </div>
        <div class="space-y-2.5">${dealsHtml}</div>
      </div>
    </div>
  `;
}

function closeOutletDetailModal() {
  const modal = document.getElementById('modalOutletDetail');
  if (modal) { modal.classList.remove('hidden'); modal.style.setProperty('display', 'flex', 'important'); modal.style.setProperty('visibility', 'visible', 'important'); modal.style.setProperty('pointer-events', 'auto', 'important'); }
  if (modal) { modal.classList.remove('hidden'); modal.style.display = 'flex'; modal.style.visibility = 'visible'; modal.style.pointerEvents = 'auto'; }
  if (modal) {
    modal.classList.add('hidden');
    modal.style.display = 'none';
    modal.style.visibility = 'hidden';
    modal.style.pointerEvents = 'none';
  }
  forceUnlockScreen();
}

function ensureDealingModalDom() {
  let modal = document.getElementById('modalDealing');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'modalDealing';
    document.body.appendChild(modal);
  }
  modal.className = 'fixed inset-0 z-[60] bg-slate-900/65 backdrop-blur-xs items-end sm:items-center justify-center p-0 sm:p-4 hidden';

  if (!modal.dataset.rendered) {
    modal.innerHTML = `
      <div class="bg-white w-full max-w-lg rounded-t-3xl sm:rounded-3xl p-5 max-h-[92vh] overflow-y-auto shadow-2xl">
        <div class="flex items-center justify-between pb-3 border-b border-slate-100 sticky top-0 bg-white z-10">
          <div>
            <span class="text-[10px] font-bold uppercase tracking-wider text-blue-600">02. Pengajuan SPSD</span>
            <h3 class="text-base font-extrabold text-slate-900">Form Dealing Outlet</h3>
          </div>
          <button type="button" onclick="closeDealingModal()" class="w-8 h-8 rounded-full bg-slate-100 text-slate-600 flex items-center justify-center font-bold">✕</button>
        </div>

        <form id="formSubmitSpsd" onsubmit="handleSubmitSpsd(event)" class="space-y-3.5 mt-4 text-xs">
          <input type="hidden" id="dealOutletId">
          <input type="hidden" id="dealVendor">
          <input type="hidden" id="dealBrand">
          <input type="hidden" id="dealProgram">

          <div class="p-3 rounded-2xl bg-blue-50/70 border border-blue-100">
            <span id="dealOutletIdBadge" class="text-[10px] font-bold font-mono text-blue-700 bg-white px-2 py-0.5 rounded-md border border-blue-200">-</span>
            <h4 id="dealOutletNameLabel" class="font-extrabold text-slate-800 text-sm mt-1">-</h4>
            <p id="dealOutletAddrLabel" class="text-[11px] text-slate-500">-</p>
          </div>

          <div>
            <label class="block font-bold text-slate-700 mb-1">Vendor Pelaksana *</label>
            <button type="button" onclick="openVendorSlicer()" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white hover:border-blue-400 transition flex items-center justify-between text-left">
              <span id="dealVendorDisplay" class="font-semibold text-slate-400">Pilih Vendor Pelaksana...</span>
              <span class="text-slate-400 text-xs">▼</span>
            </button>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label class="block font-bold text-slate-700 mb-1">Brand *</label>
              <button type="button" onclick="openBrandSlicer()" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white hover:border-blue-400 transition flex items-center justify-between text-left">
                <span id="dealBrandDisplay" class="font-semibold text-slate-400">Pilih Brand...</span>
                <span class="text-slate-400 text-xs">▼</span>
              </button>
            </div>
            <div>
              <label class="block font-bold text-slate-700 mb-1">Jenis Program *</label>
              <button type="button" onclick="openProgramSlicer()" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white hover:border-blue-400 transition flex items-center justify-between text-left">
                <span id="dealProgramDisplay" class="font-semibold text-slate-400">Pilih Program...</span>
                <span class="text-slate-400 text-xs">▼</span>
              </button>
            </div>
          </div>

          <div class="grid grid-cols-3 gap-2">
            <div>
              <label class="block font-bold text-slate-700 mb-1">Tipe Branding</label>
              <select id="dealBrandingType" class="w-full px-2.5 py-2.5 rounded-xl border border-slate-200 bg-white text-[11px] font-semibold">
                <option value="NEW BRANDING">NEW BRANDING</option>
                <option value="REBRANDING">REBRANDING</option>
              </select>
            </div>
            <div>
              <label class="block font-bold text-slate-700 mb-1">Take Over?</label>
              <select id="dealTakeOver" class="w-full px-2.5 py-2.5 rounded-xl border border-slate-200 bg-white text-[11px] font-semibold">
                <option value="TIDAK">TIDAK</option>
                <option value="YA">YA</option>
              </select>
            </div>
            <div>
              <label class="block font-bold text-slate-700 mb-1">Blocking</label>
              <select id="dealBlockingType" class="w-full px-2.5 py-2.5 rounded-xl border border-slate-200 bg-white text-[11px] font-semibold">
                <option value="BLOCKING">BLOCKING</option>
                <option value="NON BLOCKING">NON BLOCKING</option>
              </select>
            </div>
          </div>

          <div class="grid grid-cols-2 gap-2.5">
            <div>
              <label class="block font-bold text-slate-700 mb-1">Mulai Kontrak *</label>
              <input id="dealStart" type="date" required class="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white">
            </div>
            <div>
              <label class="block font-bold text-slate-700 mb-1">Akhir Kontrak *</label>
              <input id="dealEnd" type="date" required class="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white">
            </div>
          </div>

          <div>
            <label class="block font-bold text-slate-700 mb-1">Target Omzet / Bulan (Rupiah)</label>
            <input id="dealOmzet" type="text" inputmode="numeric" placeholder="Ketik angka, misal: 1000000" oninput="formatRupiahInput(this)" onblur="formatRupiahInput(this)" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 font-bold text-slate-800 focus:outline-none focus:border-blue-500">
          </div>

          <div class="p-3 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5">
            <div class="flex items-center justify-between">
              <span class="font-bold text-slate-700">Rincian Material & Kompensasi</span>
              <button type="button" onclick="addDealingItemRow()" class="px-2.5 py-1 rounded-lg bg-slate-800 text-white text-[11px] font-semibold">+ Tambah Item</button>
            </div>
            <div id="dealingItemsContainer" class="space-y-2"></div>
          </div>

          <div>
            <label class="block font-bold text-slate-700 mb-1">Catatan Dealing</label>
            <textarea id="dealNote" rows="2" placeholder="CATATAN KESEPAKATAN DENGAN PEMILIK TOKO..." oninput="this.value=this.value.toUpperCase()" class="w-full px-3 py-2 rounded-xl border border-slate-200 uppercase"></textarea>
          </div>

          <div class="p-3 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
            <div class="flex items-center justify-between">
              <label class="font-bold text-slate-700">Foto Bukti Dealing * <span id="dealPhotoBadge" class="text-blue-600">(0/10)</span></label>
            </div>
            <label class="w-full py-2.5 px-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-center cursor-pointer flex items-center justify-center gap-2 shadow-xs">
              <span>📷 Ambil Foto</span>
              <input type="file" accept="image/*" capture="environment" onchange="handleAddDealingPhotos(this)" class="hidden">
            </label>
            <div id="dealPhotoPreviewList" class="grid grid-cols-4 gap-2 pt-1"></div>
          </div>

          <div class="pt-2 flex gap-2">
            <button type="button" onclick="closeDealingModal()" class="w-1/3 py-3 rounded-xl bg-slate-100 text-slate-700 font-bold">Batal</button>
            <button type="submit" class="w-2/3 py-3 rounded-xl bg-blue-600 text-white font-bold shadow-lg shadow-blue-200">Ajukan SPSD</button>
          </div>
        </form>
      </div>
    `;
    modal.dataset.rendered = '1';
  }
  return modal;
}

function openVendorSlicer() {
  const vendors = (appState.catalogs && Array.isArray(appState.catalogs.vendors)) ? appState.catalogs.vendors : [];
  const items = vendors.map(v => ({ label: v.Nama_Vendor, value: v.Vendor_ID, sub: `Kode Vendor: ${v.Vendor_ID}` }));
  openModernSlicerPicker({
    title: 'Pilih Vendor Pelaksana',
    subtitle: 'Daftar Vendor Aktif',
    items,
    selectedValue: document.getElementById('dealVendor')?.value,
    onSelect: (chosen) => {
      document.getElementById('dealVendor').value = chosen.value;
      const disp = document.getElementById('dealVendorDisplay');
      disp.textContent = `${chosen.label} (${chosen.value})`;
      disp.className = 'font-bold text-slate-800';
    }
  });
}

function openBrandSlicer() {
  const items = extractCatalogList(['brands', 'Brands', 'Master_Brand', 'brand']);
  openModernSlicerPicker({
    title: 'Pilih Brand',
    subtitle: 'Katalog Brand',
    items,
    selectedValue: document.getElementById('dealBrand')?.value,
    onSelect: (chosen) => {
      document.getElementById('dealBrand').value = chosen.value;
      const disp = document.getElementById('dealBrandDisplay');
      disp.textContent = chosen.label;
      disp.className = 'font-bold text-slate-800';
    }
  });
}

function openProgramSlicer() {
  const items = extractCatalogList(['programs', 'Programs', 'Master_Program', 'program']);
  openModernSlicerPicker({
    title: 'Pilih Jenis Program',
    subtitle: 'Katalog Program',
    items,
    selectedValue: document.getElementById('dealProgram')?.value,
    onSelect: (chosen) => {
      document.getElementById('dealProgram').value = chosen.value;
      const disp = document.getElementById('dealProgramDisplay');
      disp.textContent = chosen.label;
      disp.className = 'font-bold text-slate-800';
    }
  });
}

function openItemCatalogSlicer(idx) {
  const it = dealingItemRows[idx];
  if (!it) return;
  const isMat = it.kategori === 'Material Branding';
  const items = isMat
    ? extractCatalogList(['materials', 'Materials', 'materialBranding', 'Master_Material', 'material'], 'MATERIAL')
    : extractCatalogList(['kompensasi', 'Kompensasi', 'compensations', 'Master_Kompensasi'], 'KOMPENSASI');

  openModernSlicerPicker({
    title: isMat ? 'Pilih Material Branding' : 'Pilih Kompensasi',
    subtitle: it.kategori,
    items,
    selectedValue: it.namaItem,
    onSelect: (chosen) => {
      dealingItemRows[idx].namaItem = chosen.value;
      if (chosen.satuan) dealingItemRows[idx].satuan = chosen.satuan;
      renderDealingItemRows();
    }
  });
}

function addDealingItemRow() {
  dealingItemRows.push({ kategori: 'Material Branding', namaItem: '', dimensiL: '', dimensiW: '', dimensiH: '', satuan: 'PCS', qty: '' });
  renderDealingItemRows();
}

function removeDealingItemRow(idx) {
  dealingItemRows.splice(idx, 1);
  renderDealingItemRows();
}

function updateDealingItemCategory(idx, newCat) {
  if (!dealingItemRows[idx]) return;
  dealingItemRows[idx].kategori = newCat;
  dealingItemRows[idx].namaItem = '';
  renderDealingItemRows();
}

function updateDealingItemField(idx, field, val) {
  if (dealingItemRows[idx]) dealingItemRows[idx][field] = val;
}

function openSatuanSlicer(idx) {
  const it = dealingItemRows[idx];
  if (!it) return;
  const satuanList = [
    { value: 'PCS', label: 'PCS (Pieces / Satuan)' },
    { value: 'KARTON', label: 'KARTON' },
    { value: 'DUS', label: 'DUS / BOX' },
    { value: 'GALON', label: 'GALON' },
    { value: 'PACK', label: 'PACK' },
    { value: 'BOTOL', label: 'BOTOL' },
    { value: 'UNIT', label: 'UNIT' },
    { value: 'SET', label: 'SET' },
    { value: 'LEMBAR', label: 'LEMBAR' },
    { value: 'METER', label: 'METER' }
  ];
  openModernSlicerPicker({
    title: 'Pilih Satuan Barang',
    subtitle: it.namaItem || 'Kompensasi Barang',
    items: satuanList,
    selectedValue: it.satuan || 'PCS',
    onSelect: (chosen) => {
      dealingItemRows[idx].satuan = chosen.value;
      renderDealingItemRows();
    }
  });
}

function renderDealingItemRows() {
  const box = document.getElementById('dealingItemsContainer');
  if (!box) return;
  if (!dealingItemRows.length) {
    box.innerHTML = '<p class="text-[11px] text-slate-400 text-center py-2">Klik "+ Tambah Item" untuk memilih material/kompensasi.</p>';
    return;
  }

  box.innerHTML = dealingItemRows.map((it, idx) => {
    const isMat = it.kategori === 'Material Branding';
    const namaUpper = String(it.namaItem || '').toUpperCase();
    const satUpper = String(it.satuan || '').toUpperCase();
    const isFreshMoney = !isMat && (namaUpper.includes('FRESH MONEY') || satUpper === 'RUPIAH' || satUpper === 'RP');

    if (isFreshMoney) {
      it.satuan = 'RUPIAH';
      it.dimensiL = '-';
      it.dimensiW = '-';
      it.dimensiH = '-';
    } else if (!isMat) {
      it.dimensiL = '-';
      it.dimensiW = '-';
      it.dimensiH = '-';
      if (!it.satuan || satUpper === 'RUPIAH') it.satuan = 'PCS';
    }

    const rawDigits = String(it.qty || '').replace(/\D/g, '');
    const nominalVal = Number(rawDigits) || 0;
    const displayRp = nominalVal > 0 ? ('Rp ' + nominalVal.toLocaleString('id-ID')) : '';

    let fieldsHtml = '';
    if (isFreshMoney) {
      fieldsHtml = `
        <div class="p-2.5 rounded-xl bg-emerald-50/70 border border-emerald-200 space-y-1">
          <div class="flex items-center justify-between">
            <label class="text-[10px] font-extrabold uppercase tracking-wide text-emerald-900">Nominal Fresh Money (Rupiah)</label>
            <span class="text-[10px] font-semibold text-emerald-700">Format Otomatis</span>
          </div>
          <input type="text" inputmode="numeric" value="${displayRp}"
            oninput="formatRupiahInput(this); updateDealingItemField(${idx}, 'qty', this.dataset.rawNumber || '');"
            placeholder="Ketik nominal (contoh: 20.000.000)"
            class="w-full px-3 py-2 rounded-lg border border-emerald-300 bg-white text-right text-xs font-extrabold text-emerald-950 focus:outline-none focus:border-emerald-600">
        </div>`;
    } else if (!isMat) {
      const currentSat = String(it.satuan || 'PCS').toUpperCase();
      fieldsHtml = `
        <div class="grid grid-cols-2 gap-2">
          <div>
            <span class="block text-[9px] font-bold uppercase text-slate-400 mb-0.5">Satuan Barang</span>
            <button type="button" onclick="openSatuanSlicer(${idx})" class="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50/80 hover:border-blue-400 flex items-center justify-between text-left">
              <span class="text-[11px] font-extrabold text-slate-800">${currentSat}</span>
              <span class="text-slate-400 text-[10px]">▼</span>
            </button>
          </div>
          <div>
            <span class="block text-[9px] font-bold uppercase text-slate-400 mb-0.5">Jumlah (Qty)</span>
            <input type="number" min="1" step="1" value="${it.qty === 0 ? '' : (it.qty || '')}" oninput="updateDealingItemField(${idx}, 'qty', this.value)" placeholder="Isi jumlah..." class="w-full px-3 py-2 rounded-xl border border-slate-200 text-[11px] font-bold text-right bg-white">
          </div>
        </div>`;
    } else {
      fieldsHtml = `
        <div class="grid grid-cols-5 gap-1.5">
          <input type="text" value="${it.dimensiL}" oninput="updateDealingItemField(${idx}, 'dimensiL', this.value)" placeholder="P (cm)" class="px-2 py-1.5 rounded-lg border border-slate-200 text-[10px]">
          <input type="text" value="${it.dimensiW}" oninput="updateDealingItemField(${idx}, 'dimensiW', this.value)" placeholder="L (cm)" class="px-2 py-1.5 rounded-lg border border-slate-200 text-[10px]">
          <input type="text" value="${it.dimensiH}" oninput="updateDealingItemField(${idx}, 'dimensiH', this.value)" placeholder="T (cm)" class="px-2 py-1.5 rounded-lg border border-slate-200 text-[10px]">
          <input type="text" value="${it.satuan}" oninput="updateDealingItemField(${idx}, 'satuan', this.value)" placeholder="Satuan" class="px-2 py-1.5 rounded-lg border border-slate-200 text-[10px] uppercase font-semibold bg-slate-50">
          <input type="number" min="1" step="1" value="${it.qty === 0 ? '' : (it.qty || '')}" oninput="updateDealingItemField(${idx}, 'qty', this.value)" placeholder="Qty" class="px-2 py-1.5 rounded-lg border border-slate-200 text-[10px] font-bold text-right">
        </div>`;
    }

    return `
    <div class="p-2.5 rounded-xl bg-white border border-slate-200 space-y-2">
      <div class="flex items-center justify-between gap-2">
        <div class="inline-flex rounded-lg bg-slate-100 p-0.5">
          <button type="button" onclick="updateDealingItemCategory(${idx}, 'Material Branding')" class="px-2.5 py-1 rounded-md text-[10px] font-bold transition ${isMat ? 'bg-white text-blue-700 shadow-xs' : 'text-slate-500'}">Material Branding</button>
          <button type="button" onclick="updateDealingItemCategory(${idx}, 'Kompensasi')" class="px-2.5 py-1 rounded-md text-[10px] font-bold transition ${!isMat ? 'bg-white text-blue-700 shadow-xs' : 'text-slate-500'}">Kompensasi</button>
        </div>
        <button type="button" onclick="removeDealingItemRow(${idx})" class="text-rose-600 font-bold text-xs px-1.5">Hapus</button>
      </div>
      <button type="button" onclick="openItemCatalogSlicer(${idx})" class="w-full px-3 py-2 rounded-xl border border-slate-200 bg-slate-50/70 hover:border-blue-400 flex items-center justify-between text-left">
        <span class="text-[11px] ${it.namaItem ? 'font-bold text-slate-800' : 'font-semibold text-slate-400'}">
          ${it.namaItem || (isMat ? 'Pilih Item Material Branding...' : 'Pilih Item Kompensasi (Fresh Money / Barang)...')}
        </span>
        <span class="text-slate-400 text-[10px]">▼</span>
      </button>
      ${fieldsHtml}
    </div>`;
  }).join('');
}
async function handleAddDealingPhotos(inputEl) {
  const files = Array.from(inputEl.files || []);
  inputEl.value = '';
  if (!files.length) return;
  const remaining = 20;

  const validFiles = files.slice(0, remaining).filter(validateRealTimeCameraFile);
  for (const f of validFiles) {
    const comp = await compressImageUnder100KB(f, 100 * 1024);
    selectedDealingPhotos.push(comp);
  }
  renderDealingPhotoPreviews();
}

function removeDealingPhoto(idx) {
  selectedDealingPhotos.splice(idx, 1);
  renderDealingPhotoPreviews();
}

function renderDealingPhotoPreviews() {
  const listEl = document.getElementById('dealPhotoPreviewList');
  const badgeEl = document.getElementById('dealPhotoBadge');
  
  if (!listEl) return;
  listEl.innerHTML = selectedDealingPhotos.map((p, idx) => `
    <div class="relative rounded-xl overflow-hidden border border-slate-200 aspect-[3/4]">
      <img src="${p.dataUrl}" class="w-full h-full object-cover">
      <button type="button" onclick="removeDealingPhoto(${idx})" class="absolute top-0.5 right-0.5 w-5 h-5 rounded-full bg-rose-600 text-white text-[10px] font-bold flex items-center justify-center">✕</button>
    </div>
  `).join('');
}

function openDealingModalForOutlet(outletId) {
  if (!canCreateOutletOrDealing()) return alert('Akses ditolak: Role Admin Regional hanya fokus pada Mapping AP.');
  if (!canCreateOutletOrDealing()) return alert('Akses ditolak: Role Admin hanya fokus pada Mapping AP dan tidak dapat membuat Dealing baru.');
  const outlets = typeof getEffectiveOutletsWithDeals === 'function' ? getEffectiveOutletsWithDeals() : (appState.outletList || []);
  const outlet = outlets.find(o => (o.Outlet_ID || o.outletId) === outletId);
  if (!outlet) return alert('Data outlet tidak ditemukan.');

  const modal = ensureDealingModalDom();
  document.getElementById('dealOutletId').value = outletId;
  document.getElementById('dealOutletIdBadge').textContent = outletId;
  document.getElementById('dealOutletNameLabel').textContent = outlet.Nama_Outlet || outlet.namaOutlet || '-';
  document.getElementById('dealOutletAddrLabel').textContent = `${outlet.Kecamatan || ''}, ${outlet.Kab_Kota || ''}`;

  document.getElementById('dealVendor').value = '';
  document.getElementById('dealBrand').value = '';
  document.getElementById('dealProgram').value = '';
  const vDisp = document.getElementById('dealVendorDisplay');
  const bDisp = document.getElementById('dealBrandDisplay');
  const pDisp = document.getElementById('dealProgramDisplay');
  if (vDisp) { vDisp.textContent = 'Pilih Vendor Pelaksana...'; vDisp.className = 'font-semibold text-slate-400'; }
  if (bDisp) { bDisp.textContent = 'Pilih Brand...'; bDisp.className = 'font-semibold text-slate-400'; }
  if (pDisp) { pDisp.textContent = 'Pilih Program...'; pDisp.className = 'font-semibold text-slate-400'; }

  const omzetInp = document.getElementById('dealOmzet');
  if (omzetInp) { omzetInp.value = ''; omzetInp.dataset.rawNumber = ''; }

  const today = new Date().toISOString().split('T')[0];
  const nextYear = new Date(new Date().setFullYear(new Date().getFullYear() + 1)).toISOString().split('T')[0];
  document.getElementById('dealStart').value = today;
  document.getElementById('dealEnd').value = nextYear;

  selectedDealingPhotos = [];
  dealingItemRows = [{ kategori: 'Material Branding', namaItem: '', dimensiL: '', dimensiW: '', dimensiH: '', satuan: 'PCS', qty: '' }];
  renderDealingPhotoPreviews();
  renderDealingItemRows();

  modal.classList.remove('hidden'); modal.style.display = 'flex'; modal.style.visibility = 'visible'; modal.style.pointerEvents = 'auto';
  modal.style.display = 'flex'; modal.style.pointerEvents = 'auto';
}

function closeDealingModal() {
  const modal = document.getElementById('modalDealing');
  if (modal) { modal.classList.add('hidden'); modal.style.display = 'none'; modal.style.pointerEvents = 'none'; forceUnlockScreen(); }
}

async function handleSubmitSpsd(e) {
  e.preventDefault();
  const outletId = document.getElementById('dealOutletId').value;
  const vendorId = document.getElementById('dealVendor').value.trim();
  const brand = document.getElementById('dealBrand').value.trim().toUpperCase();
  const jenisProgram = document.getElementById('dealProgram').value.trim().toUpperCase();

  if (!vendorId) return alert('Harap pilih Vendor Pelaksana terlebih dahulu.');
  if (!brand) return alert('Harap pilih Brand terlebih dahulu.');
  if (!jenisProgram) return alert('Harap pilih Jenis Program terlebih dahulu.');

  const cleanItems = dealingItemRows.filter(it => it.namaItem.trim()).map(it => {
    const isMat = it.kategori === 'Material Branding';
    const namaUp = it.namaItem.trim().toUpperCase();
    const isFresh = !isMat && (namaUp.includes('FRESH MONEY') || String(it.satuan || '').toUpperCase() === 'RUPIAH');
    return {
      kategori: it.kategori,
      namaItem: namaUp,
      dimensiL: isMat ? (it.dimensiL || '-') : '-',
      dimensiW: isMat ? (it.dimensiW || '-') : '-',
      dimensiH: isMat ? (it.dimensiH || '-') : '-',
      satuan: isFresh ? 'RUPIAH' : (it.satuan || 'PCS').toUpperCase(),
      qty: Number(it.qty) || 0
    };
  });

  if (!cleanItems.length) return alert('Harap pilih minimal 1 item Material Branding atau Kompensasi.');
  if (cleanItems.some(x => !x.qty || x.qty <= 0)) return alert('Harap isi jumlah / nominal kompensasi yang valid (lebih dari 0).');
  if (!selectedDealingPhotos.length) return alert('Harap ambil minimal 1 foto bukti dealing.');

  const payload = {
    outletId: outletId,
    vendorId: vendorId,
    statusDealing: 'DEALING',
    alasanNonDealing: '',
    brand: brand,
    jenisProgram: jenisProgram,
    brandingType: document.getElementById('dealBrandingType').value,
    takeOver: document.getElementById('dealTakeOver').value,
    blockingType: document.getElementById('dealBlockingType').value,
    contractStart: document.getElementById('dealStart').value,
    contractEnd: document.getElementById('dealEnd').value,
    omzetTarget: getRawRupiahNumber('dealOmzet'),
    noteDealing: document.getElementById('dealNote').value.trim().toUpperCase(),
    items: cleanItems,
    photos: selectedDealingPhotos.map(({ fileName, mimeType, base64, dataUrl }) => ({ fileName, mimeType, base64, dataUrl }))
  };

  const photoCount = selectedDealingPhotos.length;
  const outletNameText = document.getElementById('dealOutletNameLabel').textContent;

  toggleGlobalSaveLock(true, 'Mengirim pengajuan SPSD & mengunggah foto...');
  try {
    const res = await callGasApi('submitSPSD', { user: appState.sessionUser, ...payload });
    const docNo = res.docNo || res.data?.docNo || 'TERDAFTAR';
    e.target.reset();
    closeDealingModal();

    // Optimistic Real-Time: langsung tampilkan SPSD baru di daftar tanpa menunggu polling
    appState.dashboardCache.transaksi = appState.dashboardCache.transaksi || [];
    appState.dashboardCache.transaksi.unshift({
      DOCNO: docNo,
      Outlet_ID: outletId,
      Brand: payload.brand,
      Jenis_Program: payload.jenisProgram,
      Note_Dealing: payload.noteDealing,
      Contract_Start: payload.contractStart,
      Contract_End: payload.contractEnd,
      Omzet_Target: payload.omzetTarget,
      Vendor_ID: vendorId,
      No_Action_Proposal: '',
      Status_Alur: 'READY EXECUTION',
      Branding_Type: payload.brandingType,
      Take_Over: payload.takeOver,
      Blocking_Type: payload.blockingType,
      fotos: payload.photos.map(p => p.dataUrl),
      items: cleanItems
    });
    if (typeof updateStats === 'function') updateStats();
    if (typeof renderTransaksiCards === 'function') renderTransaksiCards();

    toggleGlobalSaveLock(false);
    openOutletDetailModal(outletId);
    if (window.triggerRealtimeSync) window.triggerRealtimeSync(true);
    else if (typeof loadDashboardData === 'function') loadDashboardData(true);
    showSpsdSubmittedChoiceModal({
      docNo: docNo,
      outletId: outletId,
      namaOutlet: outletNameText,
      brandProgram: `${payload.brand} • ${payload.jenisProgram}`,
      vendorLabel: resolveVendorDisplayName(vendorId)
    });
  } catch (err) {
    toggleGlobalSaveLock(false);
    alert(err.message || 'Gagal mengajukan SPSD.');
  }
}

function canManageMappingAp() {
  return isMasterHoUser() || isRegionalAdminOnly();
}

function showSpsdSubmittedChoiceModal({ docNo, outletId, namaOutlet, brandProgram, vendorLabel }) {
  let modal = document.getElementById('modalSpsdChoice');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'modalSpsdChoice';
    document.body.appendChild(modal);
  }
  modal.className = 'fixed inset-0 z-[80] bg-slate-900/70 backdrop-blur-xs flex items-center justify-center p-4';
  modal.innerHTML = `
    <div class="bg-white w-full max-w-sm rounded-3xl p-6 text-center shadow-2xl space-y-4">
      <div class="w-14 h-14 mx-auto rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center text-2xl font-extrabold">✓</div>
      <div>
        <span class="text-[10px] font-bold uppercase tracking-wider text-emerald-600">SPSD Berhasil Diajukan</span>
        <h3 class="text-lg font-extrabold text-slate-900 mt-0.5">${docNo}</h3>
        <p class="text-xs font-bold text-slate-700 mt-1">${namaOutlet}</p>
        <p class="text-[11px] text-slate-500">${brandProgram}</p>
        <p class="text-[11px] text-slate-500">Vendor: <strong>${vendorLabel}</strong></p>
      </div>
      <div class="grid grid-cols-2 gap-2.5 pt-2">
        <button type="button" onclick="document.getElementById('modalSpsdChoice').style.display='none'; openOutletDetailModal('${outletId}');" class="py-3 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs">
          Selesai
        </button>
        <button type="button" onclick="document.getElementById('modalSpsdChoice').style.display='none'; printSpsdDocument('${docNo}');" class="py-3 rounded-xl bg-red-700 hover:bg-red-800 text-white font-bold text-xs shadow-md">
          🖨️ Cetak SPSD
        </button>
      </div>
    </div>
  `;
}

async function printSpsdDocument(docNo) {
  const allTrx = appState.dashboardCache?.transaksi || [];
  const trx = allTrx.find(t => String(t.DOCNO || '').trim() === String(docNo || '').trim());
  if (!trx) return alert('Dokumen SPSD tidak ditemukan.');

  const outlets = typeof getEffectiveOutletsWithDeals === 'function' ? getEffectiveOutletsWithDeals() : [];
  const outlet = outlets.find(o => String(o.Outlet_ID || '').trim() === String(trx.Outlet_ID || '').trim()) || trx.outletInfo || {};
  const vendorLabel = resolveVendorDisplayName(trx.Vendor_ID);
  const items = Array.isArray(trx.items) ? trx.items : [];

  const rowsHtml = items.length
    ? items.map((it, i) => `
        <tr>
          <td style="border:1px solid #cbd5e1;padding:6px;text-align:center;">${i + 1}</td>
          <td style="border:1px solid #cbd5e1;padding:6px;">${it.Kategori || it.kategori || '-'}</td>
          <td style="border:1px solid #cbd5e1;padding:6px;font-weight:bold;">${it.Nama_Item || it.namaItem || '-'}</td>
          <td style="border:1px solid #cbd5e1;padding:6px;text-align:center;">${it.Dimensi_L || it.dimensiL || '-'} x ${it.Dimensi_W || it.dimensiW || '-'} x ${it.Dimensi_H || it.dimensiH || '-'}</td>
          <td style="border:1px solid #cbd5e1;padding:6px;text-align:center;">${it.Qty_Order || it.qty || 1} ${it.Satuan || it.satuan || 'PCS'}</td>
        </tr>`).join('')
    : `<tr><td colspan="5" style="border:1px solid #cbd5e1;padding:8px;text-align:center;color:#64748b;">Sesuai lampiran item SPSD</td></tr>`;

  let serverDealPhotos = [];
  if (typeof callGasApi === 'function') {
    try {
      const pRes = await callGasApi('getVendorExecutionPhotos', { user: appState.sessionUser, docNo: trx.DOCNO });
      const pData = (pRes && pRes.data) ? pRes.data : pRes;
      if (Array.isArray(pData?.dealingPhotos)) serverDealPhotos = pData.dealingPhotos;
    } catch (_) {}
  }
  const win = window.open('', '_blank', 'width=820,height=900');
  if (!win) return alert('Pop-up diblokir browser. Izinkan pop-up untuk mencetak SPSD.');

  win.document.write(`
    <!DOCTYPE html>
    <html lang="id">
    <head>
      <meta charset="UTF-8">
      <title>SPSD - ${trx.DOCNO}</title>
      <style>
        body { font-family: Arial, sans-serif; color: #0f172a; padding: 24px; font-size: 12px; }
        .header { border-bottom: 2px solid #b91c1c; padding-bottom: 10px; margin-bottom: 16px; display: flex; justify-content: space-between; align-items: center; }
        .title { font-size: 18px; font-weight: bold; color: #b91c1c; }
        .box { border: 1px solid #cbd5e1; border-radius: 6px; padding: 12px; margin-bottom: 14px; background: #f8fafc; }
        table { width: 100%; border-collapse: collapse; margin-top: 8px; }
        th { background: #1e293b; color: #fff; border: 1px solid #1e293b; padding: 7px; text-align: left; font-size: 11px; }
        .sign-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 32px; margin-top: 36px; text-align: center; }
        .sign-box { border-top: 1px solid #475569; padding-top: 6px; margin-top: 56px; font-weight: bold; }
        @media print { .no-print { display: none; } }
      </style>
    </head>
    <body>
      <div class="no-print" style="margin-bottom:14px;text-align:right;">
        <button onclick="window.print()" style="background:#b91c1c;color:#fff;border:none;padding:8px 16px;border-radius:6px;font-weight:bold;cursor:pointer;">🖨️ Cetak / Simpan PDF</button>
      </div>
      <div class="header">
        <div>
          <div style="font-size:10px;font-weight:bold;color:#64748b;">PT MAYORA INDAH TBK — MPROMO & AGREEMENT EXECUTION</div>
          <div class="title">SURAT PERINTAH SEWA & DISPLAY (SPSD)</div>
        </div>
        <div style="text-align:right;">
          <div style="font-weight:bold;font-size:13px;">NO: ${trx.DOCNO}</div>
          <div style="font-size:11px;color:#475569;">Status: ${trx.Status_Alur || '-'}</div>
          ${trx.No_Action_Proposal ? `<div style="font-size:11px;font-weight:bold;color:#1d4ed8;">No. AP: ${trx.No_Action_Proposal}</div>` : ''}
        </div>
      </div>

      <div class="box">
        <div style="font-weight:bold;margin-bottom:6px;color:#1e293b;">INFORMASI OUTLET & LOKASI PEMASANGAN</div>
        <div><strong>Kode / Nama Outlet:</strong> ${trx.Outlet_ID} — ${outlet.Nama_Outlet || '-'}</div>
        <div><strong>Tipe Outlet:</strong> ${outlet.Tipe_Outlet || '-'}</div>
        <div><strong>Alamat Lengkap:</strong> ${outlet.Alamat_Lengkap || '-'}, ${outlet.Kecamatan || ''}, ${outlet.Kab_Kota || ''}</div>
        <div><strong>PIC / Kontak Outlet:</strong> ${outlet.PIC_Name || '-'} (${outlet.Contact_Person || '-'})</div>
      </div>

      <div class="box">
        <div style="font-weight:bold;margin-bottom:6px;color:#1e293b;">DETAIL PROGRAM & VENDOR PELAKSANA</div>
        <div><strong>Brand / Program:</strong> ${trx.Brand || '-'} — ${trx.Jenis_Program || '-'} (${trx.Branding_Type || '-'})</div>
        <div><strong>Periode Kontrak:</strong> ${trx.Contract_Start || '-'} s/d ${trx.Contract_End || '-'}</div>
        <div><strong>Vendor Pelaksana:</strong> ${vendorLabel}</div>
        <div><strong>Catatan Dealing:</strong> ${trx.Note_Dealing || '-'}</div>
      </div>

      <div style="font-weight:bold;margin-top:10px;">RINCIAN MATERIAL BRANDING / KOMPENSASI</div>
      <table>
        <thead>
          <tr>
            <th style="width:36px;text-align:center;">No</th>
            <th>Kategori</th>
            <th>Nama Item</th>
            <th style="text-align:center;">Dimensi (P x L x T)</th>
            <th style="text-align:center;">Qty</th>
          </tr>
        </thead>
        <tbody>${rowsHtml}</tbody>
      </table>

            ${(() => {
        const toDriveThumb = (u) => {
          const s = String(u || "").trim();
          const m = s.match(/[?&]id=([a-zA-Z0-9_-]+)/) || s.match(/\/d\/([a-zA-Z0-9_-]+)/);
          return (m && m[1]) ? ("https://drive.google.com/thumbnail?id=" + m[1] + "&sz=w1200") : s;
        };
        const rawList = [
          ...(Array.isArray(serverDealPhotos) ? serverDealPhotos : []),
          ...(Array.isArray(trx.fotos) ? trx.fotos : []),
          ...String(trx.Foto_Dealing_URL || "").split(/[\s,;|]+/)
        ];
        Object.keys(trx).forEach(k => {
          const kl = k.toLowerCase();
          if ((kl.includes("dealing") || /^foto_?\d+$/.test(kl)) && (kl.includes("foto") || kl.includes("url"))) {
            rawList.push(...String(trx[k] || "").split(/[\s,;|]+/));
          }
        });
        const fotoList = [];
        rawList.forEach(u => {
          const norm = toDriveThumb(u);
          if ((norm.startsWith("http") || norm.startsWith("data:image")) && !fotoList.includes(norm)) fotoList.push(norm);
        });
        if (!fotoList.length) return "";
        return `
          <div style="margin-top:16px;">
            <div style="font-weight:bold;margin-bottom:8px;color:#1e293b;">LAMPIRAN FOTO SURVEY / DEALING OUTLET</div>
            <div style="display:grid;grid-template-columns:repeat(2,1fr);gap:10px;">
              ${fotoList.map((src, idxF) => `
                <div style="border:1px solid #cbd5e1;border-radius:8px;padding:6px;text-align:center;background:#f8fafc;">
                  <img src="${src}" referrerpolicy="no-referrer" style="width:100%;aspect-ratio:3/4; object-fit:cover; background:#f8fafc;border-radius:6px;" onerror="if(!this.dataset.fb1){this.dataset.fb1='1';const m=this.src.match(/\/d\/([a-zA-Z0-9_-]+)/);if(m){this.src='https://drive.google.com/thumbnail?id='+m[1]+'&sz=w1200';return;}}if(!this.dataset.fb2){this.dataset.fb2='1';const m=this.src.match(/id=([a-zA-Z0-9_-]+)/);if(m){this.src='https://drive.google.com/uc?export=view&id='+m[1];return;}}">
                  <div style="font-size:10px;color:#334155;font-weight:bold;margin-top:4px;">Foto Dealing #${idxF + 1}</div>
                </div>
              `).join("")}
            </div>
          </div>`;
      })()}

      ${(() => {
        const afpsName = trx.AFPS_Name || trx.Created_By_Name || trx.Nama_AFPS || trx.Sales_Name || trx.Created_By || (appState.sessionUser && appState.sessionUser.name) || "AFPS";
        const cleanVendorOnly = String(vendorLabel || "").replace(/\s*\([^)]*\)\s*$/, "").trim() || "Vendor";
        return `
          <div class="sign-grid">
            <div>
              <div style="font-size:11px;color:#475569;">Dibuat / Disetujui Oleh,</div>
              <div class="sign-box">${afpsName}</div>
            </div>
            <div>
              <div style="font-size:11px;color:#475569;">Diterima & Dilaksanakan Oleh,</div>
              <div class="sign-box">${cleanVendorOnly}</div>
            </div>
          </div>`;
      })()}
    </body>
    </html>
  `);
  win.document.close();
}

function openActionModal(docNo, status) {
  const detailModal = document.getElementById('modalOutletDetail');
  if (detailModal) {
    detailModal.classList.add('hidden');
    detailModal.style.display = 'none';
  }
  if (typeof toggleGlobalSaveLock === 'function') toggleGlobalSaveLock(false);
  const allTrx = appState.dashboardCache?.transaksi || [];
  const trx = allTrx.find(t => String(t.DOCNO || '').trim() === String(docNo || '').trim());
  if (!trx) return alert(`Dokumen ${docNo} tidak ditemukan. Silakan muat ulang.`);

  const isVendor = isVendorUser();
  const st = String(trx.Status_Alur || status || '').toUpperCase();

  // 1. ALUR VENDOR -> Buka Form Eksekusi Pemasangan Vendor
  if (isVendor) {
    return openVendorExecutionModal(trx);
  }

  // 2. ALUR INTERNAL KONFIRMASI -> Jika Vendor sudah submit eksekusi
  if (st.includes('KONFIRMASI')) {
    return openInternalConfirmModal(trx);
  }

  // 3. ALUR MAPPING AP -> KHUSUS MASTER_HO & ADMIN (ASPS Read-Only + Cetak SPSD)
  if (st.includes('MAPPING') || st.includes('VERIFIKASI')) {
    if (!canManageMappingAp()) {
      let roModal = document.getElementById('modalReadOnlySpsd');
      if (!roModal) {
        roModal = document.createElement('div');
        roModal.id = 'modalReadOnlySpsd';
        document.body.appendChild(roModal);
      }
      roModal.className = 'fixed inset-0 z-[65] bg-slate-900/65 backdrop-blur-xs items-end sm:items-center justify-center p-0 sm:p-4 flex';
      roModal.innerHTML = `
        <div class="bg-white w-full max-w-md rounded-t-3xl sm:rounded-3xl p-5 shadow-2xl space-y-4 text-xs">
          <div class="flex items-center justify-between pb-3 border-b border-slate-100">
            <div>
              <span class="text-[10px] font-bold uppercase tracking-wider text-amber-600">Status Dokumen SPSD (Read-Only)</span>
              <h3 class="text-base font-extrabold text-slate-900">${trx.DOCNO}</h3>
            </div>
            <button type="button" onclick="document.getElementById('modalReadOnlySpsd').style.display='none'" class="w-8 h-8 rounded-full bg-slate-100 text-slate-600 flex items-center justify-center font-bold">✕</button>
          </div>
          <div class="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-1.5">
            <div><strong>Brand & Program:</strong> ${trx.Brand} — ${trx.Jenis_Program}</div>
            <div><strong>Periode:</strong> ${trx.Contract_Start || '-'} s/d ${trx.Contract_End || '-'}</div>
            <div><strong>Vendor Pelaksana:</strong> ${resolveVendorDisplayName(trx.Vendor_ID)}</div>
            <div><strong>Status Saat Ini:</strong> <span class="font-bold text-amber-700">${st}</span></div>
            <p class="text-[11px] text-slate-500 pt-1">Mapping Nomor AP dilakukan oleh Admin / MASTER_HO. Anda dapat mencetak dokumen SPSD ini untuk diserahkan ke Vendor.</p>
          </div>
          <div class="flex gap-2">
            <button type="button" onclick="document.getElementById('modalReadOnlySpsd').style.display='none'" class="w-1/3 py-3 rounded-xl bg-slate-100 text-slate-700 font-bold">Tutup</button>
            <button type="button" onclick="printSpsdDocument('${trx.DOCNO}')" class="w-2/3 py-3 rounded-xl bg-red-700 text-white font-bold shadow-md">🖨️ Cetak Dokumen SPSD</button>
          </div>
        </div>
      `;
      return;
    }

    let modal = document.getElementById('modalMappingAp');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'modalMappingAp';
      document.body.appendChild(modal);
    }
    modal.className = 'fixed inset-0 z-[65] bg-slate-900/65 backdrop-blur-xs items-end sm:items-center justify-center p-0 sm:p-4 flex';
    const vendorLabel = resolveVendorDisplayName(trx.Vendor_ID);

    modal.innerHTML = `
      <div class="bg-white w-full max-w-md rounded-t-3xl sm:rounded-3xl p-5 max-h-[90vh] overflow-y-auto shadow-2xl space-y-4 text-xs">
        <div class="flex items-center justify-between pb-3 border-b border-slate-100">
          <div>
            <span class="text-[10px] font-bold uppercase tracking-wider text-indigo-600">Admin / HO Area — Lock Budget SAP</span>
            <h3 class="text-base font-extrabold text-slate-900">Mapping SPSD ke Nomor AP</h3>
          </div>
          <button type="button" onclick="document.getElementById('modalMappingAp').style.display='none'" class="w-8 h-8 rounded-full bg-slate-100 text-slate-600 flex items-center justify-center font-bold">✕</button>
        </div>

        <div class="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-1.5">
          <div class="flex items-center justify-between">
            <span class="font-mono font-extrabold text-red-700">${trx.DOCNO}</span>
            <span class="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[10px] font-bold">${st}</span>
          </div>
          <div class="font-extrabold text-slate-800 text-sm">${trx.outletInfo?.Nama_Outlet || trx.Outlet_ID}</div>
          <div class="text-slate-500">${trx.Brand} • ${trx.Jenis_Program}</div>
          <div class="pt-1.5 border-t border-slate-200/70 text-[11px] text-slate-600">
            Vendor Pelaksana: <strong class="text-slate-900">${vendorLabel}</strong>
          </div>
        </div>

        <form onsubmit="handleSaveMappingAp(event, '${trx.DOCNO}', '${trx.Vendor_ID || ''}')" class="space-y-3">
          <div>
            <label class="block font-bold text-slate-700 mb-1">Nomor Action Proposal (AP Number) *</label>
            <input id="mapApNumber" type="text" required value="${trx.No_Action_Proposal || ''}" placeholder="Masukkan Nomor AP dari SAP..." class="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 uppercase font-mono font-bold focus:outline-none focus:border-indigo-500">
          </div>
          <div class="grid grid-cols-2 gap-2">
            <div>
              <label class="block font-bold text-slate-700 mb-1">AP Start</label>
              <input id="mapApStart" type="date" value="${trx.AP_Start || trx.Contract_Start || ''}" class="w-full px-3 py-2 rounded-xl border border-slate-200">
            </div>
            <div>
              <label class="block font-bold text-slate-700 mb-1">AP Finish</label>
              <input id="mapApFinish" type="date" value="${trx.AP_Finish || trx.Contract_End || ''}" class="w-full px-3 py-2 rounded-xl border border-slate-200">
            </div>
          </div>
          <div>
            <label class="block font-bold text-slate-700 mb-1">Nilai Budget AP (Rupiah)</label>
            <input id="mapValueAp" type="text" inputmode="numeric" placeholder="Ketik nominal budget AP..." oninput="formatRupiahInput(this)" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 font-bold">
          </div>
          <div>
            <label class="block font-bold text-slate-700 mb-1">Catatan Admin</label>
            <input id="mapCatatan" type="text" placeholder="Opsional..." class="w-full px-3 py-2 rounded-xl border border-slate-200">
          </div>
          <div class="pt-2 flex gap-2">
            <button type="button" onclick="document.getElementById('modalMappingAp').style.display='none'" class="w-1/3 py-3 rounded-xl bg-slate-100 text-slate-700 font-bold">Batal</button>
            <button type="submit" class="w-2/3 py-3 rounded-xl bg-indigo-600 text-white font-bold shadow-lg shadow-indigo-200">Simpan Mapping AP</button>
          </div>
        </form>
      </div>
    `;
    return;
  }

  // Fallback detail ringkas + tombol Cetak SPSD
  printSpsdDocument(trx.DOCNO);
}

let selectedVendorExecPhotos = [];

function formatVendorFreshMoneyInput(el) {
if (!el) return;
const digits = String(el.value || '').replace(/\D/g, '');
el.dataset.rawNumber = digits;
el.value = digits ? ('Rp ' + Number(digits).toLocaleString('id-ID')) : '';
}

function openVendorExecutionModal(trx) {
  selectedVendorExecPhotos = [];
  const outlets = typeof getEffectiveOutletsWithDeals === 'function' ? getEffectiveOutletsWithDeals() : [];
  const outlet = outlets.find(o => String(o.Outlet_ID || '').trim() === String(trx.Outlet_ID || '').trim()) || trx.outletInfo || {};
  const st = String(trx.Status_Alur || '').toUpperCase();
  const isReady = st.includes('READY') || st.includes('PARTIAL') || st.includes('EXECUTION') || st.includes('MENUNGGU MAPPING');

  let modal = document.getElementById('modalVendorExec');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'modalVendorExec';
    document.body.appendChild(modal);
  }
  modal.classList.remove('hidden'); modal.style.display = 'flex'; modal.style.visibility = 'visible'; modal.style.pointerEvents = 'auto'; modal.className = 'fixed inset-0 z-[80] bg-slate-900/65 backdrop-blur-xs items-end sm:items-center justify-center p-0 sm:p-4 flex';

  const items = Array.isArray(trx.items) ? trx.items : [];
  const itemsHtml = items.length
    ? items.map((it, idx) => {
        const lineId = it.Line_ID || `${trx.DOCNO}-L${idx + 1}`;
        const kat = String(it.Kategori || it.kategori || '').toUpperCase();
        const nama = it.Nama_Item || it.namaItem || 'Item Branding';
        const sat = String(it.Satuan || it.satuan || 'PCS').toUpperCase();
        const sisa = Number(it.Qty_Sisa ?? it.Qty_Order ?? it.qty ?? 1);
        const isFresh = kat.includes('FRESH MONEY') || sat === 'RUPIAH' || String(nama).toUpperCase().includes('FRESH MONEY');

        if (isFresh) {
          return `
            <div class="p-3 rounded-xl bg-emerald-50/60 border border-emerald-200 space-y-1.5">
              <div class="flex items-center justify-between">
                <span class="font-extrabold text-emerald-900">${nama}</span>
                <span class="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-100 text-emerald-800">Target: Rp ${sisa.toLocaleString('id-ID')}</span>
              </div>
              <div class="flex items-center justify-between gap-2">
                <span class="text-[11px] text-slate-600">Realisasi Diserahkan (Rp):</span>
                <input type="text" inputmode="numeric" value="" placeholder="Rp 0" data-line-id="${lineId}" data-nama="${nama}" data-raw-number="" oninput="formatVendorFreshMoneyInput(this)" data-is-fresh="1" class="vendor-qty-inp w-40 px-2.5 py-1.5 rounded-lg border border-emerald-300 bg-white text-right font-extrabold text-emerald-900">
              </div>
            </div>`;
        }

        return `
          <div class="p-2.5 rounded-xl bg-white border border-slate-200 flex items-center justify-between gap-2">
            <div>
              <span class="text-[9px] font-bold uppercase text-slate-400">${kat || 'MATERIAL'}</span>
              <div class="font-bold text-slate-800">${nama}</div>
              <div class="text-[10px] text-slate-500">Order / Sisa: <strong>${sisa} ${sat}</strong></div>
            </div>
            <div class="text-right">
              <span class="block text-[9px] text-slate-400 mb-0.5">Terpasang</span>
              <input type="number" min="0" max="${sisa}" value="" placeholder="Isi jumlah..." data-line-id="${lineId}" data-nama="${nama}" class="vendor-qty-inp w-20 px-2.5 py-1.5 rounded-lg border border-slate-300 text-right font-bold">
            </div>
          </div>`;
      }).join('')
    : `<div class="p-2.5 rounded-xl bg-white border border-slate-200 flex items-center justify-between gap-2">
  <div>
    <div class="font-bold text-slate-800">${trx.Brand} — ${trx.Jenis_Program}</div>
    <div class="text-[10px] text-slate-500">Masukkan jumlah unit terpasang aktual</div>
  </div>
  <input type="number" min="0" value="1" data-line-id="${trx.DOCNO}-L1" data-nama="${trx.Brand} - ${trx.Jenis_Program}" class="vendor-qty-inp w-20 px-2.5 py-1.5 rounded-lg border border-slate-300 text-right font-bold">
</div>`;

  modal.innerHTML = `
    <div class="bg-white w-full max-w-lg rounded-t-3xl sm:rounded-3xl p-5 max-h-[92vh] overflow-y-auto shadow-2xl space-y-4 text-xs">
      <div class="flex items-center justify-between pb-3 border-b border-slate-100 sticky top-0 bg-white z-10">
        <div>
          <span class="text-[10px] font-bold uppercase tracking-wider text-purple-700">03. Eksekusi Lapangan Vendor</span>
          <h3 class="text-base font-extrabold text-slate-900">${trx.DOCNO}</h3>
        </div>
        <button type="button" onclick="document.getElementById('modalVendorExec').style.display='none'; forceUnlockScreen(); if(typeof renderTransaksiCards==='function') renderTransaksiCards(); if(typeof renderOutletCards==='function') renderOutletCards();" class="w-8 h-8 rounded-full bg-slate-100 text-slate-600 flex items-center justify-center font-bold">✕</button>
      </div>

      <div class="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-1.5">
        <div class="flex items-center justify-between">
          <span class="font-extrabold text-slate-900 text-sm">${outlet.Nama_Outlet || trx.Outlet_ID}</span>
          <span class="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">${outlet.Tipe_Outlet || '-'}</span>
        </div>
        <div class="text-slate-600">${outlet.Alamat_Lengkap || '-'}</div>
        <div class="grid grid-cols-2 gap-2 pt-1.5 border-t border-slate-200/70">
          <div><span class="text-slate-400 block">PIC Toko</span><strong class="text-slate-800">${outlet.PIC_Name || '-'}</strong></div>
          <div><span class="text-slate-400 block">Kontak / HP</span><strong class="text-slate-800">${outlet.Contact_Person || '-'}</strong></div>
        </div>
        <div class="pt-1 text-[11px] text-slate-600">
          Program: <strong>${trx.Brand} — ${trx.Jenis_Program}</strong> • No. AP: <strong class="font-mono text-indigo-700">${trx.No_Action_Proposal || 'Direct (Tanpa AP)'}</strong>
        </div>
      </div>

      ${!isReady ? `
        <div class="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-800">
          Dokumen ini berstatus <strong>${st}</strong>. Anda dapat mengunduh / mencetak dokumentasi lengkap di bawah ini.
        </div>
        <div class="space-y-2">
          ${['COMPLETED', 'MENUNGGU KONFIRMASI', 'SELESAI', 'DONE', 'TERPASANG', 'EXECUTED'].includes(st) ? `
            <button type="button" onclick="printVendorExecutionDocument('${trx.DOCNO}')" class="w-full py-3 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-bold shadow-md">
              🖨️ Download / Cetak Dokumentasi Lengkap
            </button>
          ` : `
            <button type="button" onclick="printSpsdDocument('${trx.DOCNO}')" class="w-full py-3 rounded-xl bg-blue-700 hover:bg-blue-800 text-white font-bold shadow-md">
              🖨️ Download / Cetak Dokumen SPSD
            </button>
          `}
          <button type="button" onclick="document.getElementById('modalVendorExec').style.display='none'; forceUnlockScreen(); if(typeof renderTransaksiCards==='function') renderTransaksiCards(); if(typeof renderOutletCards==='function') renderOutletCards();" class="w-full py-3 rounded-xl bg-slate-100 text-slate-700 font-bold">Tutup</button>
        </div>
      ` : `
        <form onsubmit="handleSubmitVendorExec(event, '${trx.DOCNO}')" class="space-y-3">
          <div>
            <label class="block font-bold text-slate-700 mb-1.5">Realisasi Pemasangan Item</label>
            <div class="space-y-2">${itemsHtml}</div>
          </div>

          <div class="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
            <label class="block font-bold text-slate-700">Foto Bukti Pemasangan *</label>
            <label class="w-full py-2.5 px-3 rounded-xl bg-purple-700 hover:bg-purple-800 text-white font-bold text-center cursor-pointer flex items-center justify-center gap-2">
              <span>📷 Ambil Foto Hasil Pasang</span>
              <input type="file" accept="image/*" capture="environment" onchange="handleAddVendorExecPhotos(this)" class="hidden">
            </label>
            <div id="vendorExecPhotoList" class="grid grid-cols-4 gap-2 pt-1"></div>
          </div>

          <div>
            <label class="block font-bold text-slate-700 mb-1">Catatan Pemasangan Vendor</label>
            <textarea id="vendorExecNote" rows="2" placeholder="Keterangan hasil pemasangan di lokasi..." class="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:border-purple-600"></textarea>
          </div>

          <div class="pt-2 flex gap-2">
            <button type="button" onclick="document.getElementById('modalVendorExec').style.display='none'; forceUnlockScreen(); if(typeof renderTransaksiCards==='function') renderTransaksiCards(); if(typeof renderOutletCards==='function') renderOutletCards();" class="w-1/3 py-3 rounded-xl bg-slate-100 text-slate-700 font-bold">Batal</button>
            <button type="submit" class="w-2/3 py-3 rounded-xl bg-purple-700 hover:bg-purple-800 text-white font-bold shadow-lg">Submit Execution</button>
          </div>
        </form>
      `}
    </div>
  `;
}

async function handleAddVendorExecPhotos(inputEl) {
  const files = Array.from(inputEl.files || []);
  inputEl.value = '';
  for (const f of files) {
    if (!validateRealTimeCameraFile(f)) continue;
    const comp = await compressImageUnder100KB(f, 100 * 1024);
    selectedVendorExecPhotos.push(comp);
  }
  const listEl = document.getElementById('vendorExecPhotoList');
  if (listEl) {
    listEl.innerHTML = selectedVendorExecPhotos.map((p, idx) => `
      <div class="relative rounded-xl overflow-hidden border border-slate-200 aspect-[3/4]">
        <img src="${p.dataUrl}" class="w-full h-full object-cover">
        <button type="button" onclick="selectedVendorExecPhotos.splice(${idx},1);this.parentElement.remove();" class="absolute top-0.5 right-0.5 w-5 h-5 rounded-full bg-rose-600 text-white text-[10px] font-bold">✕</button>
      </div>
    `).join('');
  }
}

async function handleSubmitVendorExec(e, docNo) {
  e.preventDefault();
  if (!selectedVendorExecPhotos.length) return alert('Harap ambil minimal 1 foto bukti pemasangan.');

  const realisasiItems = Array.from(document.querySelectorAll('.vendor-qty-inp')).map(inp => {
    const rawDigits = String(inp.dataset.rawNumber || inp.value || '').replace(/\D/g, '');
    return {
      lineId: inp.dataset.lineId,
      namaItem: inp.dataset.nama,
      qtyPasang: Number(rawDigits) || 0
    };
  });

  toggleGlobalSaveLock(true, 'Mengunci GPS & mengirim bukti pemasangan...');
  navigator.geolocation.getCurrentPosition(
    async (pos) => {
      try {
        toggleGlobalSaveLock(true, 'Mengunggah foto & mengirim laporan eksekusi...');
        const resExec = await callGasApi('submitVendorExecution', {
          user: appState.sessionUser,
          docNo,
          realisasiItems,
          photos: selectedVendorExecPhotos.map(({ fileName, mimeType, base64, dataUrl }) => ({ fileName, mimeType, base64, dataUrl })),
          catatanVendor: document.getElementById('vendorExecNote')?.value.trim() || '',
          lat: pos.coords.latitude,
          lng: pos.coords.longitude
        });

        // Optimistic Real-Time update termasuk foto eksekusi ke cache lokal
        const trx = (appState.dashboardCache.transaksi || []).find(t => String(t.DOCNO || '').trim() === String(docNo).trim());
        if (trx) {
          trx.Status_Alur = 'MENUNGGU KONFIRMASI';
          const uploadedUrls = (resExec && resExec.data && Array.isArray(resExec.data.photoUrls) && resExec.data.photoUrls.length)
            ? resExec.data.photoUrls
            : selectedVendorExecPhotos.map(p => p.dataUrl);
          trx.executionPhotos = uploadedUrls;
          trx.Foto_Execution_URL = uploadedUrls.join(', ');
        }
        if (typeof updateStats === 'function') updateStats();
        if (typeof renderTransaksiCards === 'function') renderTransaksiCards();

        document.getElementById('modalVendorExec').style.display = 'none';
        toggleGlobalSaveLock(false);
        showOutletSuccessModal({
          outletId: docNo,
          namaOutlet: 'Laporan Eksekusi Terkirim',
          tipeOutlet: 'Menunggu Konfirmasi Tim Lapangan',
          kabKota: 'GPS Terverifikasi',
          photoCount: selectedVendorExecPhotos.length
        });
        if (window.triggerRealtimeSync) window.triggerRealtimeSync(true);
      } catch (err) {
        toggleGlobalSaveLock(false);
        alert(err.message || 'Gagal mengirim laporan eksekusi.');
      }
    },
    (err) => {
      toggleGlobalSaveLock(false);
      alert('Aktifkan izin lokasi GPS pada perangkat Anda: ' + err.message);
    },
    { enableHighAccuracy: true, timeout: 12000 }
  );
}

let selectedConfPhotos = [];

function openInternalConfirmModal(trx) {
  selectedConfPhotos = [];
  let modal = document.getElementById('modalInternalConf');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'modalInternalConf';
    document.body.appendChild(modal);
  }
  modal.style.display = 'flex';
  modal.classList.remove('hidden'); modal.style.display = 'flex'; modal.style.visibility = 'visible'; modal.style.pointerEvents = 'auto'; modal.className = 'fixed inset-0 z-[80] bg-slate-900/65 backdrop-blur-xs items-end sm:items-center justify-center p-0 sm:p-4 flex';

  const items = Array.isArray(trx.items) ? trx.items : [];
  const itemRowsHtml = items.length ? items.map((it, idx) => {
    const lineId = it.Line_ID || it.lineId || ('LINE-' + (idx + 1));
    const kat = String(it.Kategori || it.kategori || '-').toUpperCase();
    const nama = it.Nama_Item || it.namaItem || '-';
    const sat = String(it.Satuan || it.satuan || 'PCS').toUpperCase();
    const isFresh = kat.includes('FRESH MONEY') || sat === 'RUPIAH' || String(nama).toUpperCase().includes('FRESH MONEY');
    const qtyDeal = Number(it.Qty_Order ?? it.qty ?? 0);
    const qtyVendor = Number(it.Qty_Terpasang ?? it.Qty_Realisasi ?? 0);
    const dealLabel = isFresh ? ('Rp ' + qtyDeal.toLocaleString('id-ID')) : (qtyDeal + ' ' + sat);
    const vendorLabel = isFresh ? ('Rp ' + qtyVendor.toLocaleString('id-ID')) : (qtyVendor + ' ' + sat);

    return `
      <div class="p-3 rounded-xl bg-white border border-slate-200 space-y-2" data-conf-row="1" data-line-id="${lineId}" data-item-name="${nama}" data-qty-deal="${qtyDeal}" data-qty-vendor="${qtyVendor}">
        <div class="flex items-start justify-between gap-2">
          <div>
            <span class="text-[10px] font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-600">${kat}</span>
            <div class="font-extrabold text-slate-800 mt-1">${nama}</div>
          </div>
          <span class="text-[10px] font-bold text-slate-400">#${idx + 1}</span>
        </div>

        <div class="grid grid-cols-2 gap-2 text-[11px]">
          <div class="p-2 rounded-lg bg-blue-50/70 border border-blue-100">
            <div class="text-[10px] font-semibold text-blue-700">1. Dealing (SPSD)</div>
            <div class="font-extrabold text-blue-950 mt-0.5">${dealLabel}</div>
          </div>
          <div class="p-2 rounded-lg bg-amber-50/70 border border-amber-100">
            <div class="text-[10px] font-semibold text-amber-700">2. Eksekusi Vendor</div>
            <div class="font-extrabold text-amber-950 mt-0.5">${vendorLabel}</div>
          </div>
        </div>

        <div>
          <label class="block text-[11px] font-bold text-emerald-800 mb-1">
            3. Konfirmasi Aktual Lapangan FPS (${isFresh ? 'Nominal Rp' : sat}) *
          </label>
          <input type="number" min="0" step="any" value="" placeholder="Wajib isi aktual lapangan (contoh: ${qtyVendor})"
            class="conf-actual-input w-full px-3 py-2 rounded-lg border border-emerald-300 bg-emerald-50/30 font-extrabold text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500">
        </div>
      </div>`;
  }).join('') : '<div class="p-3 rounded-xl bg-white border border-slate-200 text-slate-500 text-center">Tidak ada rincian item pada dokumen ini.</div>';

  modal.innerHTML = `
    <div class="bg-white w-full max-w-lg rounded-t-3xl sm:rounded-3xl p-5 max-h-[92vh] overflow-y-auto shadow-2xl space-y-4 text-xs">
      <div class="flex items-center justify-between pb-3 border-b border-slate-100">
        <div>
          <span class="text-[10px] font-bold uppercase tracking-wider text-emerald-700">04. Final Confirmation</span>
          <h3 class="text-base font-extrabold text-slate-900">${trx.DOCNO}</h3>
        </div>
        <button type="button" onclick="document.getElementById('modalInternalConf').style.display='none'" class="w-8 h-8 rounded-full bg-slate-100 text-slate-600 flex items-center justify-center font-bold">✕</button>
      </div>

      <div class="p-3.5 rounded-2xl bg-slate-50 border border-slate-200 space-y-1">
        <div class="font-extrabold text-slate-800">${trx.outletInfo?.Nama_Outlet || trx.Outlet_ID}</div>
        <div>${trx.Brand} — ${trx.Jenis_Program}</div>
        <div>Vendor: <strong>${resolveVendorDisplayName(trx.Vendor_ID)}</strong></div>
      </div>

      <div class="p-3 rounded-2xl bg-slate-50 border border-slate-200 space-y-2.5">
        <div class="flex items-center justify-between">
          <span class="font-extrabold text-slate-800">Pencocokan Kuantitas / Nominal</span>
          <span class="text-[10px] text-slate-500">Dealing vs Vendor vs FPS</span>
        </div>
        ${itemRowsHtml}
      </div>

      <div class="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
        <label class="block font-bold text-slate-700">Foto Pengecekan Lapangan *</label>
        <label class="w-full py-2.5 px-3 rounded-xl bg-emerald-600 text-white font-bold text-center cursor-pointer flex items-center justify-center gap-2">
          <span>📷 Ambil Foto Cek Lapangan</span>
          <input type="file" accept="image/*" capture="environment" onchange="handleAddConfPhotos(this)" class="hidden">
        </label>
        <div id="confPhotoList" class="grid grid-cols-4 gap-2 pt-1"></div>
      </div>

      <div>
        <label class="block font-bold text-slate-700 mb-1">Catatan Konfirmasi</label>
        <textarea id="internalConfNote" rows="2" placeholder="Catatan hasil pengecekan (misal: selisih fisik di lokasi)..." class="w-full px-3.5 py-2.5 rounded-xl border border-slate-200"></textarea>
      </div>

      <div class="flex gap-2 pt-1">
        <button type="button" onclick="handleSubmitInternalConf('${trx.DOCNO}', false)" class="w-1/3 py-3 rounded-xl bg-rose-50 text-rose-700 border border-rose-200 font-bold">Minta Revisi</button>
        <button type="button" onclick="handleSubmitInternalConf('${trx.DOCNO}', true)" class="w-2/3 py-3 rounded-xl bg-emerald-600 text-white font-bold shadow-md">Confirm</button>
      </div>
    </div>
  `;
}
async function handleAddConfPhotos(inputEl) {
  const files = Array.from(inputEl.files || []);
  inputEl.value = '';
  for (const f of files) {
    if (!validateRealTimeCameraFile(f)) continue;
    const comp = await compressImageUnder100KB(f, 100 * 1024);
    selectedConfPhotos.push(comp);
  }
  const listEl = document.getElementById('confPhotoList');
  if (listEl) {
    listEl.innerHTML = selectedConfPhotos.map((p, idx) => `
      <div class="relative rounded-xl overflow-hidden border border-slate-200 aspect-[3/4]">
        <img src="${p.dataUrl}" class="w-full h-full object-cover">
        <button type="button" onclick="selectedConfPhotos.splice(${idx},1);this.parentElement.remove();" class="absolute top-0.5 right-0.5 w-5 h-5 rounded-full bg-rose-600 text-white text-[10px] font-bold">✕</button>
      </div>
    `).join('');
  }
}

async function handleSubmitInternalConf(docNo, approved) {
  const rows = Array.from(document.querySelectorAll('#modalInternalConf [data-conf-row="1"]'));
  const confirmedItems = [];

  for (const r of rows) {
    const inp = r.querySelector('.conf-actual-input');
    const rawVal = inp ? String(inp.value || '').trim() : '';
    const itemName = r.getAttribute('data-item-name') || 'Item';
    if (approved && rawVal === '') {
      if (inp) inp.focus();
      return alert('Konfirmasi aktual lapangan wajib diisi untuk: ' + itemName + ' (isi 0 jika tidak terpasang).');
    }
    const numVal = rawVal === '' ? 0 : Number(rawVal);
    if (isNaN(numVal) || numVal < 0) {
      if (inp) inp.focus();
      return alert('Nilai konfirmasi tidak valid untuk: ' + itemName);
    }
    confirmedItems.push({
      lineId: r.getAttribute('data-line-id') || '',
      itemName: itemName,
      qtyDealing: Number(r.getAttribute('data-qty-deal') || 0),
      qtyVendor: Number(r.getAttribute('data-qty-vendor') || 0),
      qtyConfirm: numVal
    });
  }

  if (approved && (!Array.isArray(selectedConfPhotos) || selectedConfPhotos.length === 0)) {
    return alert('Wajib melampirkan minimal 1 foto pengecekan lapangan sebelum Confirm.');
  }

  const note = (document.getElementById('internalConfNote')?.value || '').trim();
  if (!approved && !note) {
    return alert('Isi catatan konfirmasi terlebih dahulu jika meminta revisi.');
  }

  if (typeof toggleGlobalSaveLock === 'function') toggleGlobalSaveLock(true, 'Menyimpan konfirmasi FPS...');
  try {
    const res = await callGasApi('confirmExecutionInternal', {
      user: appState.sessionUser,
      docNo: docNo,
      approved: approved,
      note: note,
      confirmedItems: confirmedItems,
      photos: selectedConfPhotos || []
    });
    if (!res || res.success === false) {
      throw new Error((res && res.error) || 'Gagal menyimpan konfirmasi.');
    }
    const m = document.getElementById('modalInternalConf');
    if (m) m.style.display = 'none';
    const trxCacheItem = (appState.dashboardCache?.transaksi || []).find(t => String(t.DOCNO || '').trim() === String(docNo).trim());
    if (trxCacheItem) trxCacheItem.Status_Alur = approved ? 'COMPLETED' : 'READY EXECUTION';
    if (typeof updateStats === 'function') updateStats();
    if (typeof renderTransaksiCards === 'function') renderTransaksiCards();
    if (typeof showOutletSuccessModal === 'function') {
      showOutletSuccessModal({
        outletId: docNo,
        namaOutlet: approved ? 'Konfirmasi Lapangan Sah' : 'Permintaan Revisi Terkirim',
        tipeOutlet: approved ? 'Status Dokumen: COMPLETED' : 'Status: READY EXECUTION',
        kabKota: approved ? 'Realisasi Aktual Terverifikasi' : 'Dikembalikan ke Vendor',
        photoCount: Array.isArray(selectedConfPhotos) ? selectedConfPhotos.length : 0
      });
    } else {
      alert(approved ? 'Konfirmasi lapangan sah & realisasi aktual tersimpan!' : 'Permintaan revisi dikirim kembali ke Vendor.');
    }
    if (typeof loadDashboard === 'function') await loadDashboard(true);
  } catch (err) {
    alert('Gagal menyimpan konfirmasi: ' + (err.message || err));
  } finally {
    if (typeof toggleGlobalSaveLock === 'function') toggleGlobalSaveLock(false);
  }
}
async function handleSaveMappingAp(e, docNo, existingVendorId) {
  e.preventDefault();
  if (!canManageMappingAp()) return alert('Akses ditolak: Hanya MASTER_HO dan Admin yang dapat melakukan Mapping AP.');

  const payload = {
    docNo: docNo,
    noActionProposal: document.getElementById('mapApNumber').value.trim().toUpperCase(),
    vendorId: existingVendorId,
    apStart: document.getElementById('mapApStart').value,
    apFinish: document.getElementById('mapApFinish').value,
    valueAp: getRawRupiahNumber('mapValueAp'),
    catatanAdmin: document.getElementById('mapCatatan').value.trim(),
    approved: true
  };

  toggleGlobalSaveLock(true, `Menyimpan Mapping AP ${payload.noActionProposal}...`);
  try {
    await callGasApi('verifySPSDByAdmin', { user: appState.sessionUser, ...payload });
    document.getElementById('modalMappingAp').style.display = 'none';

    // Optimistic Real-Time update
    const trx = (appState.dashboardCache.transaksi || []).find(t => String(t.DOCNO || '').trim() === String(docNo).trim());
    if (trx) {
      trx.No_Action_Proposal = payload.noActionProposal;
      trx.Status_Alur = 'READY EXECUTION';
    }
    if (typeof updateStats === 'function') updateStats();
    if (typeof renderTransaksiCards === 'function') renderTransaksiCards();

    toggleGlobalSaveLock(false);
    showOutletSuccessModal({
      outletId: `${docNo} ↔ ${payload.noActionProposal}`,
      namaOutlet: 'Mapping AP Berhasil',
      tipeOutlet: `Vendor: ${resolveVendorDisplayName(existingVendorId)}`,
      kabKota: 'Status: READY EXECUTION',
      photoCount: 0
    });
    if (window.triggerRealtimeSync) window.triggerRealtimeSync(true);
  } catch (err) {
    toggleGlobalSaveLock(false);
    alert(err.message || 'Gagal menyimpan Mapping AP.');
  }
}








function toRenderableDriveImageUrl(rawUrl) {
  const u = String(rawUrl || '').trim();
  if (!u) return '';
  // Ekstrak File ID dari berbagai format link Google Drive (/file/d/ID/view, ?id=ID, lh3, dll)
  const mPath = u.match(/\/d\/([a-zA-Z0-9_-]{20,})/);
  const mQuery = u.match(/[?&]id=([a-zA-Z0-9_-]{20,})/);
  const fileId = (mPath && mPath[1]) || (mQuery && mQuery[1]);
  if (fileId) {
    return `https://drive.google.com/thumbnail?id=${fileId}&sz=w1000`;
  }
  return u;
}

async function printVendorExecutionDocument(docNo) {
  const targetDoc = String(docNo || '').trim().toUpperCase();

  const candidates = [];
  if (typeof appState !== 'undefined' && appState) {
    if (appState.dashboardCache && Array.isArray(appState.dashboardCache.transaksi)) {
      candidates.push(...appState.dashboardCache.transaksi);
    }
    Object.keys(appState).forEach(k => {
      if (Array.isArray(appState[k])) candidates.push(...appState[k]);
    });
  }
  if (typeof getEffectiveOutletsWithDeals === 'function') {
    getEffectiveOutletsWithDeals().forEach(o => {
      if (Array.isArray(o.deals)) candidates.push(...o.deals);
      if (Array.isArray(o.transaksi)) candidates.push(...o.transaksi);
    });
  }

  const trx = candidates.find(t => t && String(t.DOCNO || t.docNo || '').trim().toUpperCase() === targetDoc);
  if (!trx) return alert('Data dokumen eksekusi tidak ditemukan.');

  let fetchedExecPhotos = [];
  let fetchedConfPhotos = [];
  let backendStatus = '';
  if (typeof callGasApi === 'function') {
    try {
      const pRes = await callGasApi('getVendorExecutionPhotos', { user: appState.sessionUser, docNo: trx.DOCNO });
      const payloadData = (pRes && pRes.data) ? pRes.data : pRes;
      backendStatus = String(payloadData?.statusAlur || '').trim().toUpperCase();
      const eList = payloadData?.executionPhotos || payloadData?.photos || [];
      const cList = payloadData?.confirmationPhotos || payloadData?.confirmPhotos || [];
      if (Array.isArray(eList)) fetchedExecPhotos = eList;
      if (Array.isArray(cList)) fetchedConfPhotos = cList;
    } catch (errPhoto) {
      console.warn('Gagal memuat foto dokumentasi:', errPhoto);
    }
  }

  const finalStatus = backendStatus || String(trx.Status_Alur || '').trim().toUpperCase();
  const isCompleted = finalStatus === 'COMPLETED';

  const outlets = typeof getEffectiveOutletsWithDeals === 'function'
    ? getEffectiveOutletsWithDeals()
    : ((typeof appState !== 'undefined' && Array.isArray(appState.outletList)) ? appState.outletList : []);
  const outlet = outlets.find(o => String(o.Outlet_ID || o.outletId || '').trim().toUpperCase() === String(trx.Outlet_ID || trx.outletId || '').trim().toUpperCase()) || {};

  const vendorLabel = typeof resolveVendorDisplayName === 'function'
    ? resolveVendorDisplayName(trx.Vendor_ID)
    : (trx.Vendor_ID || (typeof appState !== 'undefined' && appState.sessionUser && appState.sessionUser.name) || '-');

  const items = Array.isArray(trx.items) ? trx.items : [];
  const itemRows = items.length
    ? items.map((it, idx) => {
        const kat = String(it.Kategori || it.kategori || '-').toUpperCase();
        const nama = it.Nama_Item || it.namaItem || '-';
        const sat = String(it.Satuan || it.satuan || 'PCS').toUpperCase();
        const qtyOrder = Number(it.Qty_Order ?? it.qty ?? 0);
        const qtyReal = Number(it.Qty_Konfirmasi ?? it.Qty_Terpasang ?? it.Qty_Realisasi ?? qtyOrder);
        const isFresh = kat.includes('FRESH MONEY') || sat === 'RUPIAH' || String(nama).toUpperCase().includes('FRESH MONEY');
        return `
          <tr>
            <td style="text-align:center;">${idx + 1}</td>
            <td>${kat}</td>
            <td><strong>${nama}</strong></td>
            <td style="text-align:right;">${isFresh ? 'Rp ' + qtyOrder.toLocaleString('id-ID') : qtyOrder + ' ' + sat}</td>
            <td style="text-align:right; font-weight:bold; color:#065f46;">${isFresh ? 'Rp ' + qtyReal.toLocaleString('id-ID') : qtyReal + ' ' + sat}</td>
          </tr>`;
      }).join('')
    : '<tr><td colspan="5" style="text-align:center;">Tidak ada rincian item</td></tr>';

  const toThumbUrl = (u) => {
    const s = String(u || '').trim();
    const mId = s.match(/[?&]id=([a-zA-Z0-9_-]+)/) || s.match(/\/d\/([a-zA-Z0-9_-]+)/);
    return (mId && mId[1]) ? ('https://drive.google.com/thumbnail?id=' + mId[1] + '&sz=w1200') : s;
  };

  const execPhotos = [];
  const confPhotos = [];
  const addUnique = (arr, u) => {
    const norm = toThumbUrl(u);
    if ((norm.startsWith('http') || norm.startsWith('data:image')) && !arr.includes(norm)) arr.push(norm);
  };

  fetchedExecPhotos.forEach(u => addUnique(execPhotos, u));
  fetchedConfPhotos.forEach(u => addUnique(confPhotos, u));
  if (Array.isArray(trx.executionPhotos)) trx.executionPhotos.forEach(u => addUnique(execPhotos, u));
  if (Array.isArray(trx.confirmationPhotos)) trx.confirmationPhotos.forEach(u => addUnique(confPhotos, u));

  Object.keys(trx).forEach(k => {
    const kl = k.toLowerCase();
    const val = trx[k];
    if (kl.includes('confirm') && (kl.includes('foto') || kl.includes('url'))) {
      String(val || '').split(/[\s,;|]+/).forEach(u => addUnique(confPhotos, u));
    } else if ((kl.includes('exec') || kl.includes('pasang') || kl.includes('bukti')) && (kl.includes('foto') || kl.includes('url')) && !kl.includes('dealing')) {
      String(val || '').split(/[\s,;|]+/).forEach(u => addUnique(execPhotos, u));
    }
  });

  const renderPhotoGrid = (list, labelPrefix, emptyMsg) => {
    if (!list.length) {
      return `<div style="padding:14px; border:1px dashed #cbd5e1; border-radius:8px; text-align:center; color:#64748b; font-size:11px;">${emptyMsg}</div>`;
    }
    return `<div style="display:grid; grid-template-columns:repeat(2, 1fr); gap:10px; margin-top:8px;">` +
      list.map((src, i) => `
        <div style="border:1px solid #cbd5e1; border-radius:8px; padding:6px; text-align:center; background:#f8fafc;">
          <img src="${src}" style="width:100%; aspect-ratio:3/4; object-fit:cover; background:#f8fafc; border-radius:6px;" onerror="this.style.display='none'">
          <div style="font-size:10px; color:#334155; font-weight:bold; margin-top:5px;">${labelPrefix} #${i + 1}</div>
        </div>
      `).join('') +
      `</div>`;
  };

  const docSectionHtml = isCompleted
    ? `
      <div style="margin-top:16px;">
        <div style="font-weight:bold; font-size:12px; color:#1e3a8a; background:#eff6ff; padding:6px 10px; border-left:4px solid #2563eb; border-radius:4px;">
          1. Field Execution Documentation (Vendor)
        </div>
        ${renderPhotoGrid(execPhotos, 'Execution Photo', 'Belum ada foto eksekusi Vendor tercatat.')}
      </div>
      <div style="margin-top:16px;">
        <div style="font-weight:bold; font-size:12px; color:#065f46; background:#ecfdf5; padding:6px 10px; border-left:4px solid #059669; border-radius:4px;">
          2. Field Verification & Confirmation Documentation
        </div>
        ${renderPhotoGrid(confPhotos, 'Confirmation Photo', 'Belum ada lampiran foto verifikasi konfirmasi.')}
      </div>
    `
    : `
      <div style="margin-top:16px;">
        <div style="font-weight:bold; font-size:12px; color:#1e3a8a; background:#eff6ff; padding:6px 10px; border-left:4px solid #2563eb; border-radius:4px;">
          Lampiran Foto Bukti Eksekusi Lapangan (Vendor)
        </div>
        ${renderPhotoGrid(execPhotos, 'Execution Photo', 'Belum ada foto eksekusi Vendor tercatat.')}
      </div>
    `;

  const win = window.open('', '_blank');
  if (!win) return alert('Pop-up diblokir browser. Izinkan pop-up untuk mencetak dokumen.');

  win.document.write(`
    <!DOCTYPE html>
    <html>
    <head>
      <title>${isCompleted ? 'BAST & Dokumentasi Lengkap' : 'Bukti Eksekusi Vendor'} - ${trx.DOCNO}</title>
      <style>
        body { font-family: Arial, sans-serif; font-size: 12px; color: #0f172a; padding: 20px; max-width: 820px; margin: auto; }
        h2 { margin: 0 0 4px 0; font-size: 16px; text-transform: uppercase; }
        .badge { display: inline-block; padding: 3px 8px; border-radius: 999px; font-size: 10px; font-weight: bold; background: ${isCompleted ? '#d1fae5' : '#fef3c7'}; color: ${isCompleted ? '#065f46' : '#92400e'}; }
        table { width: 100%; border-collapse: collapse; margin-top: 12px; }
        th, td { border: 1px solid #cbd5e1; padding: 7px 8px; font-size: 11px; }
        th { background: #f1f5f9; text-align: left; }
        @media print { .no-print { display: none; } }
      </style>
    </head>
    <body>
      <div class="no-print" style="text-align:right; margin-bottom:12px;">
        <button onclick="window.print()" style="padding:8px 16px; background:#059669; color:#fff; border:none; border-radius:8px; font-weight:bold; cursor:pointer;">🖨️ Cetak / Simpan PDF</button>
      </div>
      <div style="display:flex; justify-content:space-between; align-items:flex-start; border-bottom:2px solid #0f172a; padding-bottom:10px;">
        <div>
          <h2>${isCompleted ? 'Berita Acara Serah Terima & Dokumentasi Lengkap' : 'Bukti Eksekusi Pemasangan Lapangan'}</h2>
          <div style="color:#475569;">No. Dokumen: <strong>${trx.DOCNO}</strong></div>
        </div>
        <span class="badge">STATUS: ${finalStatus || 'EXECUTED'}</span>
      </div>

      <table style="margin-top:12px;">
        <tr><th style="width:22%;">Outlet</th><td><strong>${outlet.Nama_Outlet || trx.Outlet_ID}</strong> (${trx.Outlet_ID})</td></tr>
        <tr><th>Alamat</th><td>${outlet.Alamat_Lengkap || '-'}</td></tr>
        <tr><th>Brand / Program</th><td>${trx.Brand || '-'} — ${trx.Jenis_Program || '-'}</td></tr>
        <tr><th>Vendor Pelaksana</th><td><strong>${vendorLabel}</strong></td></tr>
      </table>

      <table>
        <thead>
          <tr>
            <th style="width:6%; text-align:center;">No</th>
            <th style="width:20%;">Kategori</th>
            <th>Nama Material / Program</th>
            <th style="width:18%; text-align:right;">Qty Dealing</th>
            <th style="width:20%; text-align:right;">${isCompleted ? 'Aktual Sah (FPS)' : 'Realisasi Vendor'}</th>
          </tr>
        </thead>
        <tbody>${itemRows}</tbody>
      </table>

      ${docSectionHtml}
    </body>
    </html>
  `);
  win.document.close();
}

















