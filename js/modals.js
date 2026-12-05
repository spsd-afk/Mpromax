let selectedOutletPhotos = [];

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

          <div class="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
            <div class="flex items-center justify-between">
              <span class="font-bold text-slate-700">Koordinat GPS & Deteksi Alamat Otomatis</span>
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
            <div class="flex items-center justify-between mb-1">
              <label class="font-bold text-slate-700">Alamat Lengkap *</label>
              <span class="text-[10px] text-slate-400">Sesuaikan nomor/patokan jika perlu</span>
            </div>
            <textarea id="outAlamat" rows="2" required placeholder="Auto-deteksi alamat jalan..." class="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 focus:outline-none focus:border-rose-500"></textarea>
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
              <label class="font-bold text-slate-700">Foto Outlet * <span id="photoCounterBadge" class="text-rose-600">(0/10)</span></label>
              <span class="text-[10px] text-slate-500">Auto-kompres maks. 100 KB/foto</span>
            </div>
            <div class="flex gap-2">
              <label class="flex-1 py-2 px-3 rounded-xl bg-rose-50 text-rose-700 font-semibold text-center cursor-pointer border border-rose-200">
                + Ambil Kamera
                <input id="outCameraInput" type="file" accept="image/*" capture="environment" onchange="handleAddOutletPhotos(this)" class="hidden">
              </label>
              <label class="flex-1 py-2 px-3 rounded-xl bg-white text-slate-700 font-semibold text-center cursor-pointer border border-slate-200">
                + Pilih Galeri (Multi)
                <input id="outGalleryInput" type="file" accept="image/*" multiple onchange="handleAddOutletPhotos(this)" class="hidden">
              </label>
            </div>
            <p id="photoCompressStatus" class="text-[11px] text-slate-500 hidden"></p>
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

function openNewOutletModal() {
  const modal = ensureOutletModalDom();
  modal.classList.remove('hidden');
  modal.style.display = 'flex';
  renderOutletPhotoPreviews();
  captureOutletGps(true);
}

function closeOutletModal() {
  const modal = document.getElementById('modalOutlet');
  if (!modal) return;
  modal.classList.add('hidden');
  modal.style.display = 'none';
}

function setFieldVal(id, val, forceOverwrite) {
  const el = document.getElementById(id);
  if (!el || !val) return;
  if (forceOverwrite || !el.value.trim()) {
    el.value = val;
  }
}

async function autoDetectAddressFromCoords(lat, lng, forceOverwrite, accuracyMeters) {
  const statusEl = document.getElementById('gpsStatusText');
  if (statusEl) statusEl.textContent = `GPS terkunci (±${accuracyMeters}m). Mendeteksi Provinsi & Alamat...`;

  let detected = false;

  // 1. ArcGIS Reverse Geocoding (sangat akurat untuk Provinsi/Kab/Kec/Kel di Indonesia)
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

  // 2. Pelengkap Nominatim jika ada field yang masih kosong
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
    statusEl.textContent = detected
      ? `GPS & Wilayah terdeteksi otomatis (±${accuracyMeters}m). Sesuaikan jika perlu.`
      : `GPS terkunci (±${accuracyMeters}m). Silakan lengkapi kolom wilayah.`;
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

  if (statusEl) statusEl.textContent = 'Mengambil koordinat GPS otomatis...';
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
      if (statusEl) statusEl.textContent = 'Izin lokasi ditolak / GPS mati. Aktifkan lokasi lalu klik Deteksi Ulang.';
    },
    { enableHighAccuracy: true, timeout: 12000, maximumAge: 0 }
  );
}

// Auto-compress gambar hingga ukuran biner <= 100 KB
function compressImageUnder100KB(file, maxBytes = 100 * 1024) {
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

        for (let attempt = 0; attempt < 12; attempt++) {
          let w = img.width;
          let h = img.height;
          if (w > maxDim || h > maxDim) {
            if (w >= h) {
              h = Math.round((h * maxDim) / w);
              w = maxDim;
            } else {
              w = Math.round((w * maxDim) / h);
              h = maxDim;
            }
          }
          canvas.width = w;
          canvas.height = h;
          ctx.clearRect(0, 0, w, h);
          ctx.drawImage(img, 0, 0, w, h);

          dataUrl = canvas.toDataURL('image/jpeg', quality);
          const base64 = dataUrl.split(',')[1] || '';
          byteSize = Math.ceil((base64.length * 3) / 4);

          if (byteSize <= maxBytes) break;

          if (quality > 0.45) {
            quality -= 0.12;
          } else {
            maxDim = Math.round(maxDim * 0.78);
            quality = 0.65;
          }
        }

        const base64Final = dataUrl.split(',')[1];
        const cleanName = (file.name || 'outlet.jpg').replace(/\.[^.]+$/, '') + '.jpg';
        resolve({
          fileName: cleanName,
          mimeType: 'image/jpeg',
          base64: base64Final,
          dataUrl: dataUrl,
          sizeKB: Math.round(byteSize / 1024)
        });
      };
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  });
}

async function handleAddOutletPhotos(inputEl) {
  const files = Array.from(inputEl.files || []);
  inputEl.value = '';
  if (!files.length) return;

  const remaining = 10 - selectedOutletPhotos.length;
  if (remaining <= 0) {
    alert('Maksimal 10 foto untuk setiap outlet.');
    return;
  }

  const toProcess = files.slice(0, remaining);
  if (files.length > remaining) {
    alert(`Hanya ${remaining} foto pertama yang ditambahkan (batas maksimal 10 foto).`);
  }

  const statusEl = document.getElementById('photoCompressStatus');
  if (statusEl) {
    statusEl.classList.remove('hidden');
    statusEl.textContent = `Mengompres ${toProcess.length} foto ke <= 100 KB...`;
  }

  try {
    for (const f of toProcess) {
      const compressed = await compressImageUnder100KB(f, 100 * 1024);
      selectedOutletPhotos.push(compressed);
    }
    renderOutletPhotoPreviews();
  } catch (_) {
    alert('Gagal memproses salah satu file foto.');
  } finally {
    if (statusEl) statusEl.classList.add('hidden');
  }
}

function removeOutletPhoto(idx) {
  selectedOutletPhotos.splice(idx, 1);
  renderOutletPhotoPreviews();
}

function renderOutletPhotoPreviews() {
  const listEl = document.getElementById('outletPhotoPreviewList');
  const badgeEl = document.getElementById('photoCounterBadge');
  if (badgeEl) badgeEl.textContent = `(${selectedOutletPhotos.length}/10)`;
  if (!listEl) return;

  listEl.innerHTML = selectedOutletPhotos.map((p, idx) => `
    <div class="relative rounded-xl overflow-hidden border border-slate-200 bg-white aspect-square">
      <img src="${p.dataUrl}" class="w-full h-full object-cover">
      <span class="absolute bottom-0.5 left-0.5 px-1 rounded bg-slate-900/75 text-white text-[9px]">${p.sizeKB}KB</span>
      <button type="button" onclick="removeOutletPhoto(${idx})" class="absolute top-0.5 right-0.5 w-5 h-5 rounded-full bg-rose-600 text-white text-[10px] font-bold flex items-center justify-center">✕</button>
    </div>
  `).join('');
}

async function handleCreateOutlet(e) {
  e.preventDefault();
  if (selectedOutletPhotos.length === 0) {
    alert('Harap lampirkan minimal 1 foto outlet.');
    return;
  }

  const btn = document.getElementById('btnSubmitOutlet');
  if (btn) {
    btn.disabled = true;
    btn.textContent = 'Menyimpan...';
  }

  try {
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
      photos: selectedOutletPhotos.map(({ fileName, mimeType, base64, dataUrl }) => ({
        fileName, mimeType, base64, dataUrl
      }))
    };

    const res = await callGasApi('createNewOutlet', {
      sessionUser: appState.sessionUser,
      payload: payload
    });

    const newId = res.outletId || res.data?.outletId || 'BARU';
    e.target.reset();
    selectedOutletPhotos = [];
    renderOutletPhotoPreviews();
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
