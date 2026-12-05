(function () {
  // Hapus 300ms tap delay di perangkat mobile & aktifkan feedback klik instan
  const style = document.createElement('style');
  style.textContent = `
    button, a, [onclick] { touch-action: manipulation; cursor: pointer; }
    button:active, [onclick]:active { transform: scale(0.97); transition: transform 60ms ease; }
  `;
  document.head.appendChild(style);

  const POLL_INTERVAL_MS = 15000;
  let currentDataVersion = '';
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

  function getActiveUserId(params) {
    return (
      params?.user?.userId ||
      params?.user?.id ||
      window.appState?.sessionUser?.userId ||
      window.appState?.sessionUser?.id ||
      ''
    );
  }

  // Intercept callGasApi untuk sinkronisasi versi otomatis & perbaikan key cache
  const origCallGasApi = window.callGasApi;
  if (typeof origCallGasApi === 'function') {
    window.callGasApi = async function (action, params = {}) {
      const res = await origCallGasApi.apply(this, arguments);

      if (res && res.dataVersion) {
        currentDataVersion = String(res.dataVersion);
      }

      const isReadAction = /^(get|fetch|load|list)/i.test(action);
      if (isReadAction && res && res.success !== false) {
        const uid = getActiveUserId(params);
        if (uid) {
          try {
            localStorage.setItem(`mpromax_cache_${action}_${uid}`, JSON.stringify(res));
          } catch (_) {}
        }
      }
      return res;
    };
  }

  window.triggerRealtimeSync = async function (force = false) {
    if (isSyncing || !window.appState?.sessionUser) return;
    if (!navigator.onLine) {
      showSyncBadge('Offline', false);
      return;
    }
    if (!force && document.visibilityState !== 'visible') return;

    isSyncing = true;
    try {
      // Tahap 1: Cek versi data dulu (super cepat, tidak membaca Google Sheets)
      const check = await origCallGasApi('checkVersion', {
        lastVersion: currentDataVersion
      });

      const serverVersion = String(check?.version || '');
      const hasChanged = !currentDataVersion || check?.changed === true || serverVersion !== currentDataVersion;

      // Jika tidak ada perubahan data di server, langsung selesai tanpa reload dashboard
      if (!hasChanged && !force) {
        showSyncBadge('Live', false);
        return;
      }

      // Jika dipaksa (misal balik ke tab) tapi versi tetap sama, tetap skip fetch berat
      if (!hasChanged && force && currentDataVersion) {
        showSyncBadge('Live', false);
        return;
      }

      // Tahap 2: Versi berubah -> baru tarik data terbaru
      showSyncBadge('Syncing...', true);
      if (typeof loadDashboardData === 'function') {
        await loadDashboardData(true);
      }
      if (serverVersion) currentDataVersion = serverVersion;
      showSyncBadge('Data Terbarui', false);
    } catch (_) {
      showSyncBadge('Offline / Retry', false);
    } finally {
      isSyncing = false;
    }
  };

  window.addEventListener('DOMContentLoaded', () => {
    syncTimer = setInterval(() => window.triggerRealtimeSync(false), POLL_INTERVAL_MS);

    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        window.triggerRealtimeSync(true);
      }
    });

    window.addEventListener('online', () => {
      window.triggerRealtimeSync(true);
    });
  });
})();
