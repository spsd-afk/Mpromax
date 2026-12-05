function closeModal() {
  const m = document.getElementById('actionModal');
  m.classList.add('hidden');
  m.classList.remove('flex');
}

function openNewOutletModal() {
  document.getElementById('modalTitle').textContent = '01. Registrasi Outlet Baru';
  document.getElementById('modalBody').innerHTML = `
    <form onsubmit="submitNewOutlet(event)" class="space-y-3">
      <div>
        <label class="block font-semibold text-slate-700 mb-1">Nama Outlet / Toko</label>
        <input type="text" id="outNama" required placeholder="Contoh: Toko Berkah Jaya" class="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl bg-slate-50">
      </div>
      <div>
        <label class="block font-semibold text-slate-700 mb-1">Alamat Lengkap</label>
        <textarea id="outAlamat" required rows="2" placeholder="Nama jalan, nomor, kelurahan..." class="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl bg-slate-50"></textarea>
      </div>
      <div>
        <label class="block font-semibold text-slate-700 mb-1">Kota / Kabupaten</label>
        <input type="text" id="outKota" required placeholder="Contoh: Jakarta Barat" class="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl bg-slate-50">
      </div>
      <div>
        <label class="block font-semibold text-slate-700 mb-1">Foto Tampak Depan Outlet (Kamera)</label>
        <input type="file" id="outFoto" accept="image/*" capture="environment" required class="w-full text-xs file:mr-3 file:py-2 file:px-3 file:rounded-xl file:border-0 file:font-semibold file:bg-red-50 file:text-red-700">
      </div>
      <div class="pt-2 flex gap-2">
        <button type="button" onclick="closeModal()" class="flex-1 py-3 border border-slate-200 rounded-xl font-semibold">Batal</button>
        <button type="submit" class="flex-1 py-3 bg-red-700 text-white font-bold rounded-xl shadow">Simpan Outlet</button>
      </div>
    </form>
  `;
  const m = document.getElementById('actionModal');
  m.classList.remove('hidden');
  m.classList.add('flex');
}

async function submitNewOutlet(e) {
  e.preventDefault();
  const fileInput = document.getElementById('outFoto');
  setLoading(true, 'Mengunggah foto & menyimpan outlet...');
  try {
    const base64 = fileInput.files[0] ? await fileToBase64(fileInput.files[0]) : '';
    await callGasApi('createOutlet', {
      user: appState.sessionUser,
      nama_outlet: document.getElementById('outNama').value.trim(),
      alamat: document.getElementById('outAlamat').value.trim(),
      kota: document.getElementById('outKota').value.trim(),
      fotoBase64: base64
    });
    closeModal();
    loadDashboardData();
  } catch (err) {
    alert('Gagal menyimpan outlet: ' + err.message);
  } finally {
    setLoading(false);
  }
}

function openStageModal(aktivitasId) {
  const item = appState.dashboardCache.transaksi.find(x => x.aktivitas_id === aktivitasId);
  if (!item) return;
  document.getElementById('modalTitle').textContent = `Proses: ${aktivitasId}`;
  document.getElementById('modalBody').innerHTML = `
    <div class="p-3.5 bg-slate-50 rounded-2xl border border-slate-200 space-y-1">
      <div class="font-bold text-slate-800 text-sm">${item.nama_outlet || '-'}</div>
      <div class="text-slate-500">Tahap: <strong class="text-red-700">${item.stage || '-'}</strong> • Status: <strong>${item.status || '-'}</strong></div>
    </div>
    <form onsubmit="submitStageUpdate(event, '${aktivitasId}')" class="space-y-3">
      <div>
        <label class="block font-semibold text-slate-700 mb-1">Keputusan Proses</label>
        <select id="stgDecision" class="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl bg-white">
          <option value="APPROVE">Setujui / Lanjut Tahap Berikutnya</option>
          <option value="REVISE">Kembalikan untuk Revisi</option>
        </select>
      </div>
      <div>
        <label class="block font-semibold text-slate-700 mb-1">Foto Dokumentasi Lapangan</label>
        <input type="file" id="stgFoto" accept="image/*" capture="environment" class="w-full text-xs file:mr-3 file:py-2 file:px-3 file:rounded-xl file:border-0 file:font-semibold file:bg-red-50 file:text-red-700">
      </div>
      <div>
        <label class="block font-semibold text-slate-700 mb-1">Catatan Lapangan</label>
        <textarea id="stgNotes" rows="2" class="w-full px-3.5 py-2.5 border border-slate-200 rounded-xl bg-slate-50" placeholder="Tambahkan catatan verifikasi..."></textarea>
      </div>
      <div class="pt-2 flex gap-2">
        <button type="button" onclick="closeModal()" class="flex-1 py-3 border border-slate-200 rounded-xl font-semibold">Tutup</button>
        <button type="submit" class="flex-1 py-3 bg-red-700 text-white font-bold rounded-xl shadow">Kirim Update</button>
      </div>
    </form>
  `;
  const m = document.getElementById('actionModal');
  m.classList.remove('hidden');
  m.classList.add('flex');
}

async function submitStageUpdate(e, aktivitasId) {
  e.preventDefault();
  const fileInput = document.getElementById('stgFoto');
  setLoading(true, 'Menyimpan pembaruan...');
  try {
    const base64 = fileInput.files[0] ? await fileToBase64(fileInput.files[0]) : '';
    await callGasApi('updateTransaksiStage', {
      user: appState.sessionUser,
      aktivitas_id: aktivitasId,
      decision: document.getElementById('stgDecision').value,
      notes: document.getElementById('stgNotes').value.trim(),
      fotoBase64: base64
    });
    closeModal();
    loadDashboardData();
  } catch (err) {
    alert('Gagal memproses dokumen: ' + err.message);
  } finally {
    setLoading(false);
  }
}
