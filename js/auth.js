async function handleLogin(e) {
  e.preventDefault();
  const userId = document.getElementById('inpUserId').value.trim();
  const pin = document.getElementById('inpPin').value.trim();
  const errBox = document.getElementById('loginError');
  errBox.classList.add('hidden');

  setLoading(true, 'Memverifikasi akun...');
  try {
    const primaryType = /^\d+$/.test(userId) ? 'VENDOR' : 'INTERNAL';
    const fallbackType = primaryType === 'VENDOR' ? 'INTERNAL' : 'VENDOR';
    let res;
    try {
      res = await callGasApi('login', { loginType: primaryType, userId, pin });
      if (!res || (!res.userId && !res.user && !res.data)) throw new Error('Coba tipe lain');
    } catch (_) {
      res = await callGasApi('login', { loginType: fallbackType, userId, pin });
    }
    const userObj = res.user || res.data || { ...res, id: res.userId || userId };
    if (res.sessionToken) userObj.sessionToken = res.sessionToken;
    appState.sessionUser = userObj;
    localStorage.setItem('mpromax_user', JSON.stringify(appState.sessionUser));
    enterApp();
  } catch (err) {
    errBox.textContent = err.message || 'User ID / Vendor ID atau PIN tidak sesuai.';
    errBox.classList.remove('hidden');
  } finally {
    setLoading(false);
  }
}

function isVendorUser() {
  const u = appState.sessionUser || {};
  return String(u.userType || '').toUpperCase() === 'VENDOR' || String(u.role || '').toUpperCase() === 'VENDOR';
}

function enterApp() {
  const user = appState.sessionUser;
  const isVendor = isVendorUser();

  document.getElementById('loginScreen').classList.add('hidden');
  document.getElementById('appScreen').classList.remove('hidden');

  const displayName = user.nama || user.userId || user.id;
  const displayId = user.userId || user.id || '-';
  const role = isVendor ? 'VENDOR' : (user.role || user.userType || 'INTERNAL');

  document.getElementById('lblUserName').textContent = displayName;
  document.getElementById('badgeRole').textContent = role;
  document.getElementById('lblUserScope').textContent = `ID: ${displayId}`;

  document.getElementById('accAvatar').textContent = (displayName[0] || 'U').toUpperCase();
  document.getElementById('accName').textContent = displayName;
  document.getElementById('accId').textContent = `ID: ${displayId}`;
  document.getElementById('accRole').textContent = role;
  document.getElementById('accNfpm').textContent = user.nfpmId || '-';
  document.getElementById('accGrfpm').textContent = user.grfpmId || '-';
  document.getElementById('accRfpm').textContent = user.rfpmId || '-';

  // Sembunyikan fitur Outlet khusus untuk Vendor
  ['btnInlineNewOutlet', 'navOutlets', 'btnOutletTabNew'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.classList.toggle('hidden', isVendor);
  });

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
      const parsed = JSON.parse(saved);
      if (parsed && parsed.sessionToken) {
        appState.sessionUser = parsed;
        enterApp();
      } else {
        localStorage.removeItem('mpromax_user');
      }
    } catch (_) {}
  }
});
