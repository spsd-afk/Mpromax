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

async function loadDashboardData() {
  setLoading(true, 'Sinkronisasi data...');
  try {
    const res = await callGasApi('getDashboard', { user: appState.sessionUser });
    appState.dashboardCache.transaksi = Array.isArray(res.transaksi) ? res.transaksi : (Array.isArray(res.data) ? res.data : []);
    appState.catalogs = res.catalogs || {};
    appState.outletList = Array.isArray(res.outlets) ? res.outlets : [];
    updateStats();
    renderTransaksiCards();
  } catch (err) {
    alert('Gagal memuat dashboard: ' + err.message);
  } finally {
    setLoading(false);
  }
}

function updateStats() {
  const list = appState.dashboardCache.transaksi;
  document.getElementById('statTotal').textContent = list.length;
  document.getElementById('statOutlet').textContent = list.filter(x => (x.stage || '').toUpperCase().includes('OUTLET')).length;
  document.getElementById('statDealing').textContent = list.filter(x => (x.stage || '').toUpperCase().includes('DEALING')).length;
  document.getElementById('statExecution').textContent = list.filter(x => (x.stage || '').toUpperCase().includes('EXECUTION')).length;
  document.getElementById('statConfirmation').textContent = list.filter(x => (x.stage || '').toUpperCase().includes('CONFIRMATION')).length;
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

function getStageStepIndex(stageStr) {
  const s = (stageStr || '').toUpperCase();
  if (s.includes('CONFIRMATION')) return 4;
  if (s.includes('EXECUTION')) return 3;
  if (s.includes('DEALING')) return 2;
  return 1;
}

function renderTransaksiCards() {
  const container = document.getElementById('cardListContainer');
  const q = document.getElementById('searchQuery').value.toLowerCase();

  const filtered = appState.dashboardCache.transaksi.filter(item => {
    const matchStage = appState.currentStageFilter === 'ALL' || (item.stage || '').toUpperCase().includes(appState.currentStageFilter);
    const text = `${item.aktivitas_id || ''} ${item.nama_outlet || ''} ${item.kota || ''} ${item.vendor_nama || ''} ${item.program || ''}`.toLowerCase();
    return matchStage && text.includes(q);
  });

  if (!filtered.length) {
    container.innerHTML = `
      <div class="bg-white rounded-2xl p-8 text-center border border-slate-100">
        <div class="text-xs font-semibold text-slate-500">Belum ada dokumen ditemukan</div>
        <p class="text-[11px] text-slate-400 mt-1">Tekan tombol + di bawah untuk registrasi outlet baru.</p>
      </div>`;
    return;
  }

  container.innerHTML = filtered.map(item => {
    const step = getStageStepIndex(item.stage);
    return `
    <div class="bg-white rounded-2xl p-4 shadow-sm border border-slate-100 space-y-3">
      <div class="flex items-start justify-between gap-2">
        <div>
          <span class="text-[10px] font-bold text-red-700 bg-red-50 px-2 py-0.5 rounded-md">${item.aktivitas_id || '-'}</span>
          <h4 class="font-bold text-sm text-slate-800 mt-1">${item.nama_outlet || 'Nama Outlet'}</h4>
          <p class="text-[11px] text-slate-500">${item.kota || '-'}</p>
        </div>
        <span class="px-2.5 py-1 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700">${item.status || item.stage || 'BARU'}</span>
      </div>

      <div class="grid grid-cols-4 gap-1.5 pt-1">
        ${['01. Outlet', '02. Dealing', '03. Exec', '04. Confirm'].map((label, idx) => {
          const done = (idx + 1) <= step;
          return `
            <div>
              <div class="h-1.5 rounded-full ${done ? 'bg-red-700' : 'bg-slate-200'}"></div>
              <div class="text-[9px] mt-1 font-semibold ${done ? 'text-red-700' : 'text-slate-400'}">${label}</div>
            </div>`;
        }).join('')}
      </div>

      <div class="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px]">
        <div class="text-slate-500 truncate max-w-[60%]">
          Program: <strong class="text-slate-700">${item.program || '-'}</strong>
        </div>
        <button onclick="openStageModal('${item.aktivitas_id}')" class="px-4 py-1.5 bg-slate-900 hover:bg-slate-800 text-white font-semibold rounded-xl active:scale-95 transition">
          Proses
        </button>
      </div>
    </div>`;
  }).join('');
}

function renderOutletCards() {
  const container = document.getElementById('outletListContainer');
  if (!appState.outletList.length) {
    container.innerHTML = '<div class="bg-white rounded-2xl p-6 text-center text-xs text-slate-400">Belum ada data outlet terdaftar.</div>';
    return;
  }
  container.innerHTML = appState.outletList.map(o => `
    <div class="bg-white rounded-2xl p-3.5 border border-slate-100 shadow-sm flex items-center justify-between">
      <div>
        <div class="font-bold text-xs text-slate-800">${o.nama_outlet || o.nama || '-'}</div>
        <div class="text-[11px] text-slate-500 mt-0.5">${o.alamat || '-'} • ${o.kota || '-'}</div>
      </div>
      <span class="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700">Aktif</span>
    </div>
  `).join('');
}
