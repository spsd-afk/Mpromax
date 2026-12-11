(function () {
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

  function getState_() {
    return (typeof appState !== 'undefined' && appState) ? appState : window.appState;
  }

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
    const st = getState_();
    return (
      params?.user?.userId ||
      params?.user?.id ||
      st?.sessionUser?.userId ||
      st?.sessionUser?.id ||
      ''
    );
  }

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

function hasActiveFormModal_() {
const modalIds = ['modalVendorExec', 'modalDealing', 'modalNewOutlet', 'modalConfirmFps', 'modalOutletDetail', 'modalMasterRevise', 'modalMappingAp'];
return modalIds.some(id => {
  const el = document.getElementById(id);
  return el && el.style.display && el.style.display !== 'none';
});
}

window.triggerRealtimeSync = async function (force = false) {
const st = getState_();
if (isSyncing || !st?.sessionUser?.sessionToken) return;
if (hasActiveFormModal_()) return;
    if (!navigator.onLine) {
      showSyncBadge('Offline', false);
      return;
    }
    if (!force && document.visibilityState !== 'visible') return;

    isSyncing = true;
    try {
      const check = await origCallGasApi('checkVersion', {
        lastVersion: currentDataVersion
      });

      const serverVersion = String(check?.version || '');
      const hasChanged = !currentDataVersion || check?.changed === true || serverVersion !== currentDataVersion;

      if (!hasChanged) {
        showSyncBadge('Live', false);
        return;
      }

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
      if (document.visibilityState === 'visible' && !hasActiveFormModal_()) {
        setTimeout(() => { if (!hasActiveFormModal_()) window.triggerRealtimeSync(false); }, 1500);
      }
    });

    window.addEventListener('online', () => {
      window.triggerRealtimeSync(true);
    });
  });
})();

