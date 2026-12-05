async function handleLogin(e) {
  e.preventDefault();
  const userId = document.getElementById('inpUserId').value.trim();
  const pin = document.getElementById('inpPin').value.trim();
  const errBox = document.getElementById('loginError');
  errBox.classList.add('hidden');

  setLoading(true, 'Memverifikasi akun...');
  try {
    let res;
    try {
      res = await callGasApi('login', { loginType: 'INTERNAL', userId, pin });
      if (!res || (!res.userId && !res.user && !res.data)) throw new Error('Coba vendor');
    } catch (_) {
      res = await callGasApi('login', { loginType: 'VENDOR', userId, pin });
    }
    appState.sessionUser = res.user || res.data || { ...res, id: res.userId || userId };
    localStorage.setItem('mpromax_user', JSON.stringify(appState.sessionUser));
    enterApp();
  } catch (err) {
    errBox.textContent = err.message || 'User ID / Vendor ID atau PIN tidak sesuai.';
    errBox.classList.remove('hidden');
  } finally {
    setLoading(false);
  }
}

function enterApp() {
  const user = appState.sessionUser;
  document.getElementById('loginScreen').classList.add('hidden');
  document.getElementById('appScreen').classList.remove('hidden');

  const displayName = user.nama || user.userId || user.id;
  const displayId = user.userId || user.id || '-';
  const role = user.role || user.userType || 'USER';

  document.getElementById('lblUserName').textContent = displayName;
  document.getElementById('badgeRole').textContent = role;
  document.getElementById('lblUserScope').textContent = `ID: ${displayId}`;

  document.getElementById('accAvatar').textContent = (displayName[0] || 'U').toUpperCase();
  document.getElementById('accName').textContent = displayName;
  document.getElementById('accId').textContent = `ID: ${displayId}`;
  document.getElementById('accRole').textContent = role;
  document.getElementById('accNfpm').textContent = user.nfpmId || 'ALL';
  document.getElementById('accGrfpm').textContent = user.grfpmId || 'ALL';
  document.getElementById('accRfpm').textContent = user.rfpmId || 'ALL';

  if (role.toUpperCase() === 'VENDOR') {
    document.getElementById('btnQuickOutlet').classList.add('opacity-40', 'pointer-events-none');
  }
  loadDashboardData();
}

function handleLogout() {
  localStorage.removeItem('mpromax_user');
  appState.sessionUser = null;
  document.getElementById('appScreen').classList.add('hidden');
  document.getElementById('loginScreen').classList.remove('hidden');
}

window.addEventListener('DOMContentLoaded', () => {
  const saved = localStorage.getItem('mpromax_user');
  if (saved) {
    try {
      appState.sessionUser = JSON.parse(saved);
      enterApp();
    } catch (_) {}
  }
});
