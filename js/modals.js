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
              <select id="outTipe" required class="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white focus:outline-none focus:border-rose-500">
                <option value="">-- Pilih Tipe --</option>
                <option value="GT - GROSIR">GT - Grosir</option>
                <option value="GT - SEMI GROSIR">GT - Semi Grosir</option>
                <option value="GT - RETAIL / WARUNG">GT - Retail / Warung</option>
                <option value="MTI - MINIMARKET LOKAL">MTI - Minimarket Lokal</option>
                <option value="KANTIN / HOREKA">Kantin / Horeka</option>
                <option value="LAINNYA">Lainnya</option>
              </select>
            </div>
          </div>

          <div class="grid grid-cols-2 gap-2.5">
            <div>
              <label class="block font-bold text-slate-700 mb-1">Provinsi *</label>
              <input id="outProvinsi" type="text" required placeholder="JAWA BARAT" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 uppercase focus:outline-none focus:border-rose-500">
            </div>
            <div>
              <label class="block font-bold text-slate-700 mb-1">Kabupaten / Kota *</label>
              <input id="outKabKota" type="text" required placeholder="KOTA BANDUNG" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 uppercase focus:outline-none focus:border-rose-500">
            </div>
          </div>

          <div class="grid grid-cols-2 gap-2.5">
            <div>
              <label class="block font-bold text-slate-700 mb-1">Kecamatan *</label>
              <input id="outKecamatan" type="text" required placeholder="COBLONG" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 uppercase focus:outline-none focus:border-rose-500">
            </div>
            <div>
              <label class="block font-bold text-slate-700 mb-1">Kelurahan / Desa *</label>
              <input id="outKelurahan" type="text" required placeholder="DAGO" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 uppercase focus:outline-none focus:border-rose-500">
            </div>
          </div>

          <div>
            <label class="block font-bold text-slate-700 mb-1">Alamat Lengkap *</label>
            <textarea id="outAlamat" rows="2" required placeholder="Jl. Ir. H. Juanda No. 123..." class="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:border-rose-500"></textarea>
          </div>

          <div class="grid grid-cols-2 gap-2.5">
            <div>
              <label class="block font-bold text-slate-700 mb-1">Nama PIC / Pemilik *</label>
              <input id="outPicName" type="text" required placeholder="Nama Pemilik Toko" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:border-rose-500">
            </div>
            <div>
              <label class="block font-bold text-slate-700 mb-1">No. HP / WhatsApp PIC *</label>
              <input id="outContact" type="tel" required placeholder="0812xxxxxxxx" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:border-rose-500">
            </div>
          </div>

          <div class="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
            <div class="flex items-center justify-between">
              <span class="font-bold text-slate-700">Koordinat GPS Outlet</span>
              <button type="button" onclick="captureOutletGps()" class="px-2.5 py-1 rounded-lg bg-slate-800 text-white text-[11px] font-semibold">Ambil Lokasi Sekarang</button>
            </div>
            <div class="grid grid-cols-2 gap-2">
              <input id="outLat" type="text" required readonly placeholder="Latitude" class="w-full px-3 py-2 rounded-lg bg-white border border-slate-200 text-slate-600">
              <input id="outLng" type="text" required readonly placeholder="Longitude" class="w-full px-3 py-2 rounded-lg bg-white border border-slate-200 text-slate-600">
            </div>
            <p id="gpsStatusText" class="text-[11px] text-slate-500">Menunggu lokasi...</p>
          </div>

          <div>
            <label class="block font-bold text-slate-700 mb-1">Foto Tampak Depan Outlet *</label>
            <input id="outPhotos" type="file" accept="image/*" capture="environment" multiple required class="w-full text-xs text-slate-600 file:mr-3 file:py-2 file:px-3.5 file:rounded-xl file:border-0 file:font-semibold file:bg-rose-50 file:text-rose-700">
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

function openNewOutletModal() {
  const modal = ensureOutletModalDom();
  modal.classList.remove('hidden');
  modal.style.display = 'flex';
  captureOutletGps();
}

function closeOutletModal() {
  const modal = document.getElementById('modalOutlet');
  if (!modal) return;
  modal.classList.add('hidden');
  modal.style.display = 'none';
}

function captureOutletGps() {
  const latInp = document.getElementById('outLat');
  const lngInp = document.getElementById('outLng');
  const statusEl = document.getElementById('gpsStatusText');
  if (!latInp || !lngInp) return;

  if (!navigator.geolocation) {
    if (statusEl) statusEl.textContent = 'GPS tidak didukung perangkat ini.';
    return;
  }

  if (statusEl) statusEl.textContent = 'Mengambil koordinat GPS...';
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      latInp.value = pos.coords.latitude.toFixed(6);
      lngInp.value = pos.coords.longitude.toFixed(6);
      if (statusEl) statusEl.textContent = `Terkunci (akurasi ±${Math.round(pos.coords.accuracy)}m)`;
    },
    () => {
      if (statusEl) statusEl.textContent = 'Gagal membaca GPS. Pastikan izin lokasi aktif.';
    },
    { enableHighAccuracy: true, timeout: 10000 }
  );
}

function fileToPayloadPhoto(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = reader.result;
      resolve({
        fileName: file.name,
        mimeType: file.type || 'image/jpeg',
        base64: dataUrl.split(',')[1],
        dataUrl: dataUrl
      });
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

async function handleCreateOutlet(e) {
  e.preventDefault();
  const btn = document.getElementById('btnSubmitOutlet');
  const fileInput = document.getElementById('outPhotos');
  const files = Array.from(fileInput?.files || []);

  if (files.length === 0) {
    alert('Harap lampirkan minimal 1 foto tampak depan outlet.');
    return;
  }

  if (btn) {
    btn.disabled = true;
    btn.textContent = 'Menyimpan...';
  }

  try {
    const photos = await Promise.all(files.map(fileToPayloadPhoto));
    const payload = {
      namaOutlet: document.getElementById('outNama').value.trim(),
      tipeOutlet: document.getElementById('outTipe').value,
      provinsi: document.getElementById('outProvinsi').value.trim(),
      kabKota: document.getElementById('outKabKota').value.trim(),
      kecamatan: document.getElementById('outKecamatan').value.trim(),
      kelurahan: document.getElementById('outKelurahan').value.trim(),
      alamatLengkap: document.getElementById('outAlamat').value.trim(),
      picName: document.getElementById('outPicName').value.trim(),
      contactPerson: document.getElementById('outContact').value.trim(),
      latitude: document.getElementById('outLat').value.trim(),
      longitude: document.getElementById('outLng').value.trim(),
      photos: photos
    };

    const res = await callGasApi('createNewOutlet', {
      sessionUser: appState.sessionUser,
      payload: payload
    });

    const newId = res.outletId || res.data?.outletId || 'BARU';
    e.target.reset();
    closeOutletModal();
    if (window.triggerRealtimeSync) window.triggerRealtimeSync(true);
    else if (typeof loadDashboardData === 'function') loadDashboardData();
    alert(`Outlet berhasil didaftarkan! ID: ${newId}`);
  } catch (err) {
    alert(err.message || 'Gagal menyimpan data outlet.');
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.textContent = 'Simpan Outlet';
    }
  }
}

function openActionModal(trxId, status) {
  alert(`Dokumen ${trxId} (Status: ${status || '-'}) siap diproses.`);
}
