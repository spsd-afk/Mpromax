(function () {
  // Hapus 300ms tap delay di perangkat mobile & aktifkan feedback klik instan
  const style = document.createElement('style');
  style.textContent = `
    button, a, [onclick] { touch-action: manipulation; cursor: pointer; }
    button:active, [onclick]:active { transform: scale(0.97); transition: transform 60ms ease; }
  `;
  document.head.appendChild(style);

  let lastDataHash = '';
  let syncTimer = null;
  let isSyncing = false;

  function showSyncBadge(text, active) {
    let badge = document.getElementById('realtimeSyncBadge');
    if (!badge) {
      badge = document.createElement('div');
      badge.id = 'realtimeSyncBadge';
      badge.className = 'fixed top-2 right-2 z-40 px-2.5 py-1 rounded-full text-[10px] font-semibold bg-slate-900/80 text-white backdrop-blur-xs flex items-center gap-1.5 shadow-sm pointer-events-none transition-opacity duration-300';
      document.body.appendChild(badge);
    }
    badge.innerHTML = `<span class="w-1.5 h-1.5 rounded-full ${active ? 'bg-amber-400 animate-ping' : 'bg-emerald-400'}"></span><span>${text}</span>`;
    badge.style.opacity = active ? '1' : '0.65';
  }

  // Simpan & muat cache instan agar buka aplikasi langsung tampil 0ms
  const origCallGasApi = window.callGasApi;
  if (typeof origCallGasApi === 'function') {
    window.callGasApi = async function (action, params) {
      const isReadAction = /^(get|fetch|load|list)/i.test(action);
      const cacheKey = isReadAction ? `mpromax_cache_${action}_${JSON.stringify(params?.sessionUser?.userId || '')}` : null;

      const res = await origCallGasApi.apply(this, arguments);
      if (cacheKey && res) {
        try { localStorage.setItem(cacheKey, JSON.stringify(res)); } catch (_) {}
      }
      return res;
    };
  }

  window.triggerRealtimeSync = async function (force = false) {
    if (isSyncing || !window.appState?.sessionUser) return;
    if (!force && document.visibilityState !== 'visible') return;

    isSyncing = true;
    showSyncBadge('Syncing...', true);
    try {
      if (typeof loadDashboardData === 'function') {
        await loadDashboardData(true);
      }
      const snapshot = JSON.stringify({
        o: appState.outletList?.length || 0,
        t: appState.transactions?.length || 0,
        last: appState.transactions?.[0] || appState.outletList?.[0] || null
      });
      if (snapshot !== lastDataHash) {
        lastDataHash = snapshot;
        showSyncBadge('Data Terbarui', false);
      } else {
        showSyncBadge('Live', false);
      }
    } catch (_) {
      showSyncBadge('Offline / Retry', false);
    } finally {
      isSyncing = false;
    }
  };

  window.addEventListener('DOMContentLoaded', () => {
    // Sinkronisasi otomatis setiap 15 detik & saat pengguna kembali membuka tab
    syncTimer = setInterval(() => window.triggerRealtimeSync(false), 15000);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') window.triggerRealtimeSync(true);
    });
  });
})();

