function setLoading(show, text = 'Memproses data...') {
  document.getElementById('loadingText').textContent = text;
  const el = document.getElementById('loadingOverlay');
  el.classList.toggle('hidden', !show);
  el.classList.toggle('flex', show);
}

async function callGasApi(action, payload = {}) {
  const token = window.appState?.sessionUser?.sessionToken || '';
  const res = await fetch(GAS_API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({ action, token, ...payload })
  });
  if (!res.ok) throw new Error('HTTP Error ' + res.status);
  const data = await res.json();
  if (data && data.success === false) {
    if (data.code === 'UNAUTHORIZED' && action !== 'login') {
      if (typeof handleLogout === 'function') handleLogout();
    }
    throw new Error(data.message || 'Permintaan ditolak oleh server.');
  }
  return data;
}

function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}
