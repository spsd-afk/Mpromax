let selectedOutletPhotos = [];
let selectedDealingPhotos = [];
let dealingItemRows = [];

function toggleGlobalSaveLock(locked, message = 'Menyimpan data & mengunggah foto...') {
  document.querySelectorAll('button, input, select, textarea').forEach(el => {
    if (locked) {
      if (!el.disabled) {
        el.dataset.wasEnabled = '1';
        el.disabled = true;
      }
    } else if (el.dataset.wasEnabled === '1') {
      el.disabled = false;
      delete el.dataset.wasEnabled;
    }
  });

  let blocker = document.getElementById('globalSaveBlocker');
  if (!blocker) {
    blocker = document.createElement('div');
    blocker.id = 'globalSaveBlocker';
    blocker.className = 'fixed inset-0 z-[70] bg-slate-950/65 backdrop-blur-xs hidden items-center justify-center p-6';
    blocker.innerHTML = `
      <div class="bg-white rounded-3xl p-6 max-w-xs w-full text-center shadow-2xl border border-slate-100 space-y-3">
        <div class="w-12 h-12 mx-auto rounded-full border-4 border-rose-100 border-t-rose-600 animate-spin"></div>
        <h4 class="text-sm font-extrabold text-slate-900">Mohon Tunggu Sebentar</h4>
        <p id="globalSaveBlockerText" class="text-xs text-slate-500 leading-relaxed"></p>
        <div class="text-[10px] font-semibold text-amber-700 bg-amber-50 px-3 py-1.5 rounded-full">
          Semua tombol dinonaktifkan sementara
        </div>
      </div>
    `;
    document.body.appendChild(blocker);
  }

  const txt = document.getElementById('globalSaveBlockerText');
  if (txt) txt.textContent = message;

  if (locked) {
    blocker.classList.remove('hidden');
    blocker.style.display = 'flex';
  } else {
    blocker.classList.add('hidden');
    blocker.style.display = 'none';
  }
}

function showOutletSuccessModal(info) {
  let modal = document.getElementById('modalOutletSuccess');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'modalOutletSuccess';
    modal.className = 'fixed inset-0 z-[80] bg-slate-950/70 backdrop-blur-xs hidden items-center justify-center p-4';
    document.body.appendChild(modal);
  }

  modal.innerHTML = `
    <div class="bg-white w-full max-w-sm rounded-3xl overflow-hidden shadow-2xl border border-emerald-100 animate-[fadeIn_0.2s_ease-out]">
      <div class="bg-gradient-to-br from-emerald-500 to-teal-600 p-6 text-center text-white relative">
        <div class="w-16 h-16 mx-auto mb-3 rounded-full bg-white/20 backdrop-blur-xs flex items-center justify-center ring-4 ring-white/30">
          <svg class="w-9 h-9 text-white" fill="none" stroke="currentColor" stroke-width="3" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7"></path>
          </svg>
        </div>
        <span class="inline-block px-3 py-0.5 rounded-full bg-white/20 text-[10px] font-bold uppercase tracking-wider mb-1">
          Data Tersimpan
        </span>
        <h3 class="text-lg font-extrabold">Berhasil Disimpan!</h3>
        <p class="text-xs text-emerald-50 mt-0.5">Dokumen & foto kamera telah masuk ke sistem</p>
      </div>

      <div class="p-5 space-y-4 text-xs">
        <div class="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 text-center">
          <span class="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">Kode Dokumen / ID</span>
          <span class="text-lg font-black tracking-wide text-slate-900 font-mono mt-0.5 block">${info.outletId}</span>
        </div>

        <div class="space-y-2 text-slate-600 bg-white rounded-xl border border-slate-100 p-3">
          <div class="flex justify-between gap-2">
            <span class="text-slate-400">Nama Toko</span>
            <span class="font-bold text-slate-800 text-right">${info.namaOutlet}</span>
          </div>
          <div class="flex justify-between gap-2">
            <span class="text-slate-400">Keterangan</span>
            <span class="font-semibold text-slate-700 text-right">${info.tipeOutlet}</span>
          </div>
          <div class="flex justify-between gap-2">
            <span class="text-slate-400">Detail</span>
            <span class="font-semibold text-slate-700 text-right">${info.kabKota}, ${info.provinsi}</span>
          </div>
          <div class="flex justify-between gap-2">
            <span class="text-slate-400">Lampiran</span>
            <span class="font-semibold text-emerald-600 text-right">${info.photoCount} Foto Kamera</span>
          </div>
        </div>

        <div class="flex flex-col gap-2 pt-1">
          <button type="button" onclick="closeOutletSuccessModal(true)" class="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold shadow-lg shadow-emerald-200">
            Selesai
          </button>
        </div>
      </div>
    </div>
  `;

  modal.classList.remove('hidden');
  modal.style.display = 'flex';
}

function closeOutletSuccessModal(switchToOutletTab = false) {
  const modal = document.getElementById('modalOutletSuccess');
  if (modal) {
    modal.classList.add('hidden');
    modal.style.display = 'none';
  }
  if (switchToOutletTab && typeof switchBottomTab === 'function') {
    switchBottomTab('HOME');
  }
}

/* =========================================================
   HELPER KATALOG DATABASE & FORMAT RUPIAH
   ========================================================= */
function extractCatalogList(possibleKeys, categoryFilter = '') {
  const cats = appState.catalogs || {};
  let rawList = [];

  for (const k of possibleKeys) {
    if (Array.isArray(cats[k]) && cats[k].length) {
      rawList = cats[k];
      break;
    }
  }

  // Fallback jika semua item berada di satu array gabungan (misal catalogs.items / catalogs.masterItem)
  if (!rawList.length) {
    for (const k of ['items', 'masterItem', 'Master_Item', 'katalog', 'allItems']) {
      if (Array.isArray(cats[k]) && cats[k].length) {
        rawList = cats[k];
        break;
      }
    }
  }

  if (categoryFilter && rawList.length) {
    const filtered = rawList.filter(row => {
      if (typeof row === 'string') return true;
      const kat = String(row.Kategori || row.kategori || row.Jenis || row.jenis || row.Type || '').toUpperCase();
      return !kat || kat.includes(categoryFilter.toUpperCase());
    });
    if (filtered.length) rawList = filtered;
  }

  return rawList.map(row => {
    if (typeof row === 'string') {
      return { label: row.trim(), value: row.trim(), satuan: 'PCS' };
    }
    const name =
      row.Nama_Brand || row.Brand || row.brand ||
      row.Nama_Program || row.Jenis_Program || row.Program || row.program ||
      row.Nama_Item || row.Item || row.namaItem || row.Nama_Material || row.Nama_Kompensasi ||
      Object.values(row).find(v => typeof v === 'string' && v.trim().length > 1) || '';
    const satuan = row.Satuan || row.satuan || row.Unit || row.unit || 'PCS';
    return {
      label: String(name).trim(),
      value: String(name).trim(),
      satuan: String(satuan).trim().toUpperCase()
    };
  }).filter(x => x.value);
}

function formatRupiahInput(el) {
  if (!el) return;
  const digits = el.value.replace(/\D/g, '');
  el.dataset.rawNumber = digits;
  if (!digits) {
    el.value = '';
    return;
  }
  el.value = 'Rp ' + Number(digits).toLocaleString('id-ID');
}

function getRawRupiahNumber(elId) {
  const el = document.getElementById(elId);
  if (!el) return '0';
  const digits = (el.dataset.rawNumber || el.value || '').replace(/\D/g, '');
  return digits || '0';
}

/* =========================================================
   01. MODAL REGISTRASI OUTLET BARU (KAMERA ONLY)
   ========================================================= */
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
              <label class="font-bold text-slate-700">Foto Outlet (Kamera Langsung) * <span id="photoCounterBadge" class="text-rose-600">(0/10)</span></label>
              <span class="text-[10px] text-slate-500">Auto-kompres ≤ 100 KB</span>
            </div>
            <label class="w-full py-2.5 px-3 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-center cursor-pointer flex items-center justify-center gap-2 shadow-xs">
              <span>📷 Ambil Foto dari Kamera</span>
              <input id="outCameraInput" type="file" accept="image/*" capture="environment" onchange="handleAddOutletPhotos(this)" class="hidden">
            </label>
            <p class="text-[10px] text-slate-500 text-center">Wajib menggunakan kamera langsung di lokasi toko (akses galeri dinonaktifkan).</p>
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
          if (quality > 0.45) quality -= 0.12;
          else {
            maxDim = Math.round(maxDim * 0.78);
            quality = 0.65;
          }
        }

        const base64Final = dataUrl.split(',')[1];
        const cleanName = (file.name || 'camera_capture.jpg').replace(/\.[^.]+$/, '') + '.jpg';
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

function validateRealTimeCameraFile(file) {
  if (!file) return false;
  // Tolak file lama dari galeri (jika selisih waktu file > 3 menit dari sekarang)
  const ageMs = Math.abs(Date.now() - (file.lastModified || Date.now()));
  if (file.lastModified && ageMs > 3 * 60 * 1000) {
    alert('Foto terdeteksi berasal dari file lama/galeri. Harap ambil foto baru secara langsung menggunakan kamera!');
    return false;
  }
  return true;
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

  const validFiles = files.slice(0, remaining).filter(validateRealTimeCameraFile);
  if (!validFiles.length) return;

  const statusEl = document.getElementById('photoCompressStatus');
  if (statusEl) {
    statusEl.classList.remove('hidden');
    statusEl.textContent = `Mengompres ${validFiles.length} foto kamera ke <= 100 KB...`;
  }

  try {
    for (const f of validFiles) {
      const compressed = await compressImageUnder100KB(f, 100 * 1024);
      selectedOutletPhotos.push(compressed);
    }
    renderOutletPhotoPreviews();
  } catch (_) {
    alert('Gagal memproses foto kamera.');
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
    alert('Harap ambil minimal 1 foto outlet menggunakan kamera.');
    return;
  }

  const payload = {
    namaOutlet: document.getElementById('outNama').value.trim().toUpperCase(),
    tipeOutlet: document.getElementById('outTipe').value,
    provinsi: document.getElementById('outProvinsi').value.trim().toUpperCase(),
    kabKota: document.getElementById('outKabKota').value.trim().toUpperCase(),
    kecamatan: document.getElementById('outKecamatan').value.trim().toUpperCase(),
    kelurahan: document.getElementById('outKelurahan').value.trim().toUpperCase(),
    alamatLengkap: document.getElementById('outAlamat').value.trim(),
    picName: document.getElementById('outPicName').value.trim(),
    contactPerson: document.getElementById('outContact').value.trim(),
    latitude: document.getElementById('outLat').value.trim(),
    longitude: document.getElementById('outLng').value.trim(),
    photos: selectedOutletPhotos.map(({ fileName, mimeType, base64, dataUrl }) => ({
      fileName, mimeType, base64, dataUrl
    }))
  };

  const photoCount = selectedOutletPhotos.length;
  toggleGlobalSaveLock(true, `Mengunggah ${photoCount} foto & menyimpan ${payload.namaOutlet}...`);

  try {
    const res = await callGasApi('createOutlet', {
      user: appState.sessionUser,
      ...payload
    });

    const newId = res.outletId || res.data?.outletId || 'BARU';
    e.target.reset();
    selectedOutletPhotos = [];
    renderOutletPhotoPreviews();
    closeOutletModal();

    if (window.triggerRealtimeSync) await window.triggerRealtimeSync(true);
    else if (typeof loadDashboardData === 'function') await loadDashboardData();

    toggleGlobalSaveLock(false);
    showOutletSuccessModal({
      outletId: newId,
      namaOutlet: payload.namaOutlet,
      tipeOutlet: payload.tipeOutlet,
      provinsi: payload.provinsi,
      kabKota: payload.kabKota,
      photoCount: photoCount
    });
  } catch (err) {
    toggleGlobalSaveLock(false);
    alert(err.message || 'Gagal menyimpan data outlet.');
  }
}

/* =========================================================
   DETAIL OUTLET & DAFTAR KODE DEALING (SPSD) DI DALAMNYA
   ========================================================= */
function openOutletDetailModal(outletId) {
  const outlets = typeof getEffectiveOutletsWithDeals === 'function' ? getEffectiveOutletsWithDeals() : [];
  const outlet = outlets.find(o => (o.Outlet_ID || o.outletId) === outletId);
  if (!outlet) {
    alert('Data outlet tidak ditemukan.');
    return;
  }

  const isVendor = (appState.sessionUser?.userType || '').toUpperCase() === 'VENDOR';
  const deals = Array.isArray(outlet.deals) ? outlet.deals : [];

  let modal = document.getElementById('modalOutletDetail');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'modalOutletDetail';
    document.body.appendChild(modal);
  }
  modal.className = 'fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs items-end sm:items-center justify-center p-0 sm:p-4 flex';

  const dealsHtml = deals.length
    ? deals.map(d => {
        const docNo = d.DOCNO || '-';
        const status = d.Status_Alur || 'MENUNGGU VERIFIKASI';
        const brand = d.Brand || '-';
        const prog = d.Jenis_Program || d.Status_Dealing || '-';
        const periode = (d.Contract_Start && d.Contract_End) ? `${d.Contract_Start} s/d ${d.Contract_End}` : '-';
        return `
          <div class="p-3.5 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-2">
            <div class="flex items-start justify-between gap-2">
              <div>
                <span class="text-[10px] font-extrabold font-mono text-red-700 bg-red-50 border border-red-100 px-2 py-0.5 rounded-md">${docNo}</span>
                <h5 class="font-bold text-xs text-slate-800 mt-1">${brand} — ${prog}</h5>
                <p class="text-[10px] text-slate-500">Periode: ${periode}</p>
              </div>
              <span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-white border border-slate-200 text-slate-700">${status}</span>
            </div>
            <div class="pt-2 border-t border-slate-200/70 flex items-center justify-between">
              <span class="text-[10px] text-slate-500">Vendor: <strong class="text-slate-700">${d.Vendor_ID || 'Belum ditunjuk'}</strong></span>
              <button type="button" onclick="openActionModal('${docNo}', '${status}')" class="px-3.5 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-semibold">
                Pilih & Proses
              </button>
            </div>
          </div>`;
      }).join('')
    : `
      <div class="p-6 rounded-2xl bg-slate-50 border border-dashed border-slate-200 text-center">
        <p class="text-xs font-semibold text-slate-500">Belum ada dokumen Dealing (SPSD)</p>
        <p class="text-[11px] text-slate-400 mt-0.5">${isVendor ? 'Belum ada SPK/SPSD yang diterbitkan untuk akun Anda di outlet ini.' : 'Klik tombol "+ Buat Dealing Baru" di atas untuk mengajukan SPSD.'}</p>
      </div>`;

  modal.innerHTML = `
    <div class="bg-white w-full max-w-lg rounded-t-3xl sm:rounded-3xl p-5 max-h-[92vh] overflow-y-auto shadow-2xl space-y-4">
      <div class="flex items-start justify-between pb-3 border-b border-slate-100 sticky top-0 bg-white z-10">
        <div>
          <span class="text-[11px] font-extrabold font-mono text-amber-800 bg-amber-50 border border-amber-200 px-2.5 py-0.5 rounded-md">${outlet.Outlet_ID}</span>
          <h3 class="text-base font-extrabold text-slate-900 mt-1.5">${outlet.Nama_Outlet}</h3>
          <p class="text-[11px] text-slate-500">${outlet.Alamat_Lengkap || `${outlet.Kecamatan || ''}, ${outlet.Kab_Kota || ''}`}</p>
        </div>
        <button type="button" onclick="closeOutletDetailModal()" class="w-8 h-8 rounded-full bg-slate-100 text-slate-600 flex items-center justify-center font-bold shrink-0">✕</button>
      </div>

      <div class="grid grid-cols-2 gap-2 p-3 rounded-2xl bg-slate-50 border border-slate-100 text-[11px]">
        <div>
          <span class="text-slate-400 block">Tipe Outlet</span>
          <strong class="text-slate-700">${outlet.Tipe_Outlet || '-'}</strong>
        </div>
        <div>
          <span class="text-slate-400 block">PIC / Kontak</span>
          <strong class="text-slate-700">${outlet.PIC_Name || '-'} (${outlet.Contact_Person || '-'})</strong>
        </div>
      </div>

      <div class="space-y-2.5">
        <div class="flex items-center justify-between">
          <h4 class="text-xs font-extrabold text-slate-800 uppercase tracking-wider">Daftar Kode Dealing (${deals.length})</h4>
          ${isVendor ? '' : `<button type="button" onclick="openDealingModalForOutlet('${outlet.Outlet_ID}')" class="px-3 py-1.5 rounded-xl bg-red-700 hover:bg-red-800 text-white text-[11px] font-bold shadow-sm">+ Buat Dealing Baru</button>`}
        </div>
        <div class="space-y-2.5">
          ${dealsHtml}
        </div>
      </div>
    </div>
  `;
}

function closeOutletDetailModal() {
  const modal = document.getElementById('modalOutletDetail');
  if (modal) {
    modal.classList.add('hidden');
    modal.style.display = 'none';
  }
}

/* =========================================================
   02. FORM PENGAJUAN DEALING / SPSD (DROPDOWN DB + RUPIAH)
   ========================================================= */
function ensureDealingModalDom() {
  let modal = document.getElementById('modalDealing');
  if (!modal) {
    modal = document.createElement('div');
    modal.id = 'modalDealing';
    document.body.appendChild(modal);
  }
  modal.className = 'fixed inset-0 z-[60] bg-slate-900/65 backdrop-blur-xs items-end sm:items-center justify-center p-0 sm:p-4 hidden';

  if (!modal.dataset.rendered) {
    modal.innerHTML = `
      <div class="bg-white w-full max-w-lg rounded-t-3xl sm:rounded-3xl p-5 max-h-[92vh] overflow-y-auto shadow-2xl">
        <div class="flex items-center justify-between pb-3 border-b border-slate-100 sticky top-0 bg-white z-10">
          <div>
            <span class="text-[10px] font-bold uppercase tracking-wider text-blue-600">02. Pengajuan SPSD</span>
            <h3 class="text-base font-extrabold text-slate-900">Form Dealing Outlet</h3>
          </div>
          <button type="button" onclick="closeDealingModal()" class="w-8 h-8 rounded-full bg-slate-100 text-slate-600 flex items-center justify-center font-bold">✕</button>
        </div>

        <form id="formSubmitSpsd" onsubmit="handleSubmitSpsd(event)" class="space-y-3.5 mt-4 text-xs">
          <input type="hidden" id="dealOutletId">
          <div class="p-3 rounded-2xl bg-blue-50/70 border border-blue-100">
            <span id="dealOutletIdBadge" class="text-[10px] font-bold font-mono text-blue-700 bg-white px-2 py-0.5 rounded-md border border-blue-200">-</span>
            <h4 id="dealOutletNameLabel" class="font-extrabold text-slate-800 text-sm mt-1">-</h4>
            <p id="dealOutletAddrLabel" class="text-[11px] text-slate-500">-</p>
          </div>

          <div class="grid grid-cols-2 gap-2.5">
            <div>
              <label class="block font-bold text-slate-700 mb-1">Status Negosiasi *</label>
              <select id="dealStatus" onchange="toggleDealingStatusFields()" required class="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-white font-semibold focus:outline-none focus:border-blue-500">
                <option value="DEALING">DEALING (SETUJU)</option>
                <option value="NON DEALING">NON DEALING (TOLAK)</option>
              </select>
            </div>
            <div>
              <label class="block font-bold text-slate-700 mb-1">Brand *</label>
              <select id="dealBrand" required class="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-white font-semibold focus:outline-none focus:border-blue-500">
                <option value="">-- Pilih Brand --</option>
              </select>
            </div>
          </div>

          <div id="nonDealingReasonBox" class="hidden">
            <label class="block font-bold text-rose-700 mb-1">Alasan Non-Dealing *</label>
            <input id="dealAlasanNon" type="text" placeholder="Jelaskan alasan toko menolak kerja sama..." class="w-full px-3 py-2.5 rounded-xl border border-rose-200 bg-rose-50/40">
          </div>

                    <div id="dealingDetailFields" class="space-y-3.5">
            <div>
              <label class="block font-bold text-slate-700 mb-1">Vendor Pelaksana *</label>
              <select id="dealVendor" required class="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-white font-semibold focus:outline-none focus:border-blue-500">
                <option value="">-- Pilih Vendor --</option>
              </select>
            </div>
            <div>
              <label class="block font-bold text-slate-700 mb-1">Jenis Program *</label>
              <select id="dealProgram" required class="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-white font-semibold focus:outline-none focus:border-blue-500">
                <option value="">-- Pilih Jenis Program --</option>
              </select>
            </div>

            <div class="grid grid-cols-3 gap-2">
              <div>
                <label class="block font-bold text-slate-700 mb-1">Tipe Branding</label>
                <select id="dealBrandingType" class="w-full px-2.5 py-2.5 rounded-xl border border-slate-200 bg-white text-[11px]">
                  <option value="NEW BRANDING">NEW BRANDING</option>
                  <option value="REBRANDING">REBRANDING</option>
                </select>
              </div>
              <div>
                <label class="block font-bold text-slate-700 mb-1">Take Over?</label>
                <select id="dealTakeOver" class="w-full px-2.5 py-2.5 rounded-xl border border-slate-200 bg-white text-[11px]">
                  <option value="TIDAK">TIDAK</option>
                  <option value="YA">YA</option>
                </select>
              </div>
              <div>
                <label class="block font-bold text-slate-700 mb-1">Blocking</label>
                <select id="dealBlockingType" class="w-full px-2.5 py-2.5 rounded-xl border border-slate-200 bg-white text-[11px]">
                  <option value="BLOCKING">BLOCKING</option>
                  <option value="NON BLOCKING">NON BLOCKING</option>
                </select>
              </div>
            </div>

            <div class="grid grid-cols-2 gap-2.5">
              <div>
                <label class="block font-bold text-slate-700 mb-1">Mulai Kontrak *</label>
                <input id="dealStart" type="date" required class="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white">
              </div>
              <div>
                <label class="block font-bold text-slate-700 mb-1">Akhir Kontrak *</label>
                <input id="dealEnd" type="date" required class="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white">
              </div>
            </div>

            <div>
              <label class="block font-bold text-slate-700 mb-1">Target Omzet / Bulan (Rupiah)</label>
              <input id="dealOmzet" type="text" inputmode="numeric" placeholder="Ketik angka, misal: 1000000" oninput="formatRupiahInput(this)" onblur="formatRupiahInput(this)" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 font-bold text-slate-800 focus:outline-none focus:border-blue-500">
            </div>

            <div class="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
              <div class="flex items-center justify-between">
                <span class="font-bold text-slate-700">Rincian Material & Kompensasi</span>
                <button type="button" onclick="addDealingItemRow()" class="px-2.5 py-1 rounded-lg bg-slate-800 text-white text-[11px] font-semibold">+ Tambah Item</button>
              </div>
              <div id="dealingItemsContainer" class="space-y-2"></div>
            </div>
          </div>

          <div>
            <label class="block font-bold text-slate-700 mb-1">Catatan Dealing</label>
            <textarea id="dealNote" rows="2" placeholder="Catatan tambahan kesepakatan dengan pemilik toko..." class="w-full px-3 py-2 rounded-xl border border-slate-200"></textarea>
          </div>

          <div class="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
            <div class="flex items-center justify-between">
              <label class="font-bold text-slate-700">Foto Bukti Dealing (Kamera Langsung) * <span id="dealPhotoBadge" class="text-blue-600">(0/10)</span></label>
              <span class="text-[10px] text-slate-500">Auto-kompres ≤ 100 KB</span>
            </div>
            <label class="w-full py-2.5 px-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-center cursor-pointer flex items-center justify-center gap-2 shadow-xs">
              <span>📷 Ambil Foto Bukti dari Kamera</span>
              <input type="file" accept="image/*" capture="environment" onchange="handleAddDealingPhotos(this)" class="hidden">
            </label>
            <p class="text-[10px] text-slate-500 text-center">Wajib foto real-time dari kamera (akses galeri dinonaktifkan).</p>
            <div id="dealPhotoPreviewList" class="grid grid-cols-4 gap-2 pt-1"></div>
          </div>

          <div class="pt-2 flex gap-2">
            <button type="button" onclick="closeDealingModal()" class="w-1/3 py-3 rounded-xl bg-slate-100 text-slate-700 font-bold">Batal</button>
            <button type="submit" class="w-2/3 py-3 rounded-xl bg-blue-600 text-white font-bold shadow-lg shadow-blue-200">Ajukan SPSD</button>
          </div>
        </form>
      </div>
    `;
    modal.dataset.rendered = '1';
  }
  return modal;
}

function populateDealingCatalogs() {
  const brandSel = document.getElementById('dealBrand');
  const progSel = document.getElementById('dealProgram');
  const vendorSel = document.getElementById('dealVendor');

  const brands = extractCatalogList(['brands', 'Brands', 'Master_Brand', 'brand']);
  const programs = extractCatalogList(['programs', 'Programs', 'Master_Program', 'program']);
  const vendors = (appState.catalogs && Array.isArray(appState.catalogs.vendors)) ? appState.catalogs.vendors : [];

  if (brandSel) {
    brandSel.innerHTML = '<option value="">-- Pilih Brand --</option>' +
      brands.map(b => `<option value="${b.value}">${b.label}</option>`).join('');
  }
  if (progSel) {
    progSel.innerHTML = '<option value="">-- Pilih Jenis Program --</option>' +
      programs.map(p => `<option value="${p.value}">${p.label}</option>`).join('');
  }
  if (vendorSel) {
    vendorSel.innerHTML = '<option value="">-- Pilih Vendor Pelaksana --</option>' +
      vendors.map(v => `<option value="${v.Vendor_ID}">${v.Nama_Vendor} (${v.Vendor_ID})</option>`).join('');
  }
}

function toggleDealingStatusFields() {
  const isNon = document.getElementById('dealStatus')?.value === 'NON DEALING';
  document.getElementById('nonDealingReasonBox')?.classList.toggle('hidden', !isNon);
  document.getElementById('dealingDetailFields')?.classList.toggle('hidden', isNon);
  const progInp = document.getElementById('dealProgram');
  const startInp = document.getElementById('dealStart');
  const endInp = document.getElementById('dealEnd');
  if (progInp) progInp.required = !isNon;
  if (startInp) startInp.required = !isNon;
  if (endInp) endInp.required = !isNon;
  const vendInp = document.getElementById('dealVendor');
  if (vendInp) vendInp.required = !isNon;
}

function addDealingItemRow() {
  dealingItemRows.push({
    kategori: 'Material Branding',
    namaItem: '',
    dimensiL: '',
    dimensiW: '',
    dimensiH: '',
    satuan: 'PCS',
    qty: 1
  });
  renderDealingItemRows();
}

function removeDealingItemRow(idx) {
  dealingItemRows.splice(idx, 1);
  renderDealingItemRows();
}

function updateDealingItemCategory(idx, newCat) {
  if (!dealingItemRows[idx]) return;
  dealingItemRows[idx].kategori = newCat;
  dealingItemRows[idx].namaItem = '';
  renderDealingItemRows();
}

function updateDealingItemSelection(idx, selectedVal) {
  if (!dealingItemRows[idx]) return;
  dealingItemRows[idx].namaItem = selectedVal;
  const isMat = dealingItemRows[idx].kategori === 'Material Branding';
  const list = isMat
    ? extractCatalogList(['materials', 'Materials', 'materialBranding', 'Master_Material', 'material'], 'MATERIAL')
    : extractCatalogList(['kompensasi', 'Kompensasi', 'compensations', 'Master_Kompensasi'], 'KOMPENSASI');
  const found = list.find(x => x.value === selectedVal);
  if (found && found.satuan) {
    dealingItemRows[idx].satuan = found.satuan;
  }
  renderDealingItemRows();
}

function updateDealingItemField(idx, field, val) {
  if (dealingItemRows[idx]) dealingItemRows[idx][field] = val;
}

function renderDealingItemRows() {
  const box = document.getElementById('dealingItemsContainer');
  if (!box) return;
  if (!dealingItemRows.length) {
    box.innerHTML = '<p class="text-[11px] text-slate-400 text-center py-2">Klik "+ Tambah Item" untuk memilih material/kompensasi.</p>';
    return;
  }

  const matOptions = extractCatalogList(['materials', 'Materials', 'materialBranding', 'Master_Material', 'material'], 'MATERIAL');
  const kompOptions = extractCatalogList(['kompensasi', 'Kompensasi', 'compensations', 'Master_Kompensasi'], 'KOMPENSASI');

  box.innerHTML = dealingItemRows.map((it, idx) => {
    const isMat = it.kategori === 'Material Branding';
    const optList = isMat ? matOptions : kompOptions;
    const optionsHtml = '<option value="">-- Pilih Item dari Database --</option>' +
      optList.map(o => `<option value="${o.value}" ${it.namaItem === o.value ? 'selected' : ''}>${o.label}</option>`).join('');

    return `
    <div class="p-2.5 rounded-xl bg-white border border-slate-200 space-y-2">
      <div class="flex items-center justify-between gap-2">
        <select onchange="updateDealingItemCategory(${idx}, this.value)" class="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-[11px] font-bold text-slate-700">
          <option value="Material Branding" ${isMat ? 'selected' : ''}>Material Branding</option>
          <option value="Kompensasi" ${!isMat ? 'selected' : ''}>Kompensasi</option>
        </select>
        <button type="button" onclick="removeDealingItemRow(${idx})" class="text-rose-600 font-bold text-xs px-1.5">Hapus</button>
      </div>

      <select onchange="updateDealingItemSelection(${idx}, this.value)" class="w-full px-2.5 py-2 rounded-lg border border-slate-200 bg-white text-[11px] font-semibold text-slate-800">
        ${optionsHtml}
      </select>

      <div class="grid grid-cols-5 gap-1.5">
        <input type="text" value="${it.dimensiL}" oninput="updateDealingItemField(${idx}, 'dimensiL', this.value)" placeholder="P (cm)" class="px-2 py-1.5 rounded-lg border border-slate-200 text-[10px]">
        <input type="text" value="${it.dimensiW}" oninput="updateDealingItemField(${idx}, 'dimensiW', this.value)" placeholder="L (cm)" class="px-2 py-1.5 rounded-lg border border-slate-200 text-[10px]">
        <input type="text" value="${it.dimensiH}" oninput="updateDealingItemField(${idx}, 'dimensiH', this.value)" placeholder="T (cm)" class="px-2 py-1.5 rounded-lg border border-slate-200 text-[10px]">
        <input type="text" value="${it.satuan}" oninput="updateDealingItemField(${idx}, 'satuan', this.value)" placeholder="Satuan" class="px-2 py-1.5 rounded-lg border border-slate-200 text-[10px] uppercase font-semibold bg-slate-50">
        <input type="number" min="1" value="${it.qty}" oninput="updateDealingItemField(${idx}, 'qty', this.value)" placeholder="Qty" class="px-2 py-1.5 rounded-lg border border-slate-200 text-[10px] font-bold">
      </div>
    </div>`;
  }).join('');
}

async function handleAddDealingPhotos(inputEl) {
  const files = Array.from(inputEl.files || []);
  inputEl.value = '';
  if (!files.length) return;
  const remaining = 10 - selectedDealingPhotos.length;
  if (remaining <= 0) return alert('Maksimal 10 foto.');

  const validFiles = files.slice(0, remaining).filter(validateRealTimeCameraFile);
  for (const f of validFiles) {
    const comp = await compressImageUnder100KB(f, 100 * 1024);
    selectedDealingPhotos.push(comp);
  }
  renderDealingPhotoPreviews();
}

function removeDealingPhoto(idx) {
  selectedDealingPhotos.splice(idx, 1);
  renderDealingPhotoPreviews();
}

function renderDealingPhotoPreviews() {
  const listEl = document.getElementById('dealPhotoPreviewList');
  const badgeEl = document.getElementById('dealPhotoBadge');
  if (badgeEl) badgeEl.textContent = `(${selectedDealingPhotos.length}/10)`;
  if (!listEl) return;
  listEl.innerHTML = selectedDealingPhotos.map((p, idx) => `
    <div class="relative rounded-xl overflow-hidden border border-slate-200 aspect-square">
      <img src="${p.dataUrl}" class="w-full h-full object-cover">
      <span class="absolute bottom-0.5 left-0.5 px-1 rounded bg-slate-900/75 text-white text-[9px]">${p.sizeKB}KB</span>
      <button type="button" onclick="removeDealingPhoto(${idx})" class="absolute top-0.5 right-0.5 w-5 h-5 rounded-full bg-rose-600 text-white text-[10px] font-bold flex items-center justify-center">✕</button>
    </div>
  `).join('');
}

function openDealingModalForOutlet(outletId) {
  const outlets = typeof getEffectiveOutletsWithDeals === 'function' ? getEffectiveOutletsWithDeals() : (appState.outletList || []);
  const outlet = outlets.find(o => (o.Outlet_ID || o.outletId) === outletId);
  if (!outlet) return alert('Data outlet tidak ditemukan. Silakan tekan tombol refresh.');

  const modal = ensureDealingModalDom();
  populateDealingCatalogs();

  document.getElementById('dealOutletId').value = outletId;
  document.getElementById('dealOutletIdBadge').textContent = outletId;
  document.getElementById('dealOutletNameLabel').textContent = outlet.Nama_Outlet || outlet.namaOutlet || '-';
  document.getElementById('dealOutletAddrLabel').textContent = `${outlet.Kecamatan || ''}, ${outlet.Kab_Kota || ''}`;

  const omzetInp = document.getElementById('dealOmzet');
  if (omzetInp) {
    omzetInp.value = '';
    omzetInp.dataset.rawNumber = '';
  }

  const today = new Date().toISOString().split('T')[0];
  const nextYear = new Date(new Date().setFullYear(new Date().getFullYear() + 1)).toISOString().split('T')[0];
  document.getElementById('dealStart').value = today;
  document.getElementById('dealEnd').value = nextYear;

  selectedDealingPhotos = [];
  dealingItemRows = [{ kategori: 'Material Branding', namaItem: '', dimensiL: '', dimensiW: '', dimensiH: '', satuan: 'PCS', qty: 1 }];
  renderDealingPhotoPreviews();
  renderDealingItemRows();
  toggleDealingStatusFields();

  modal.classList.remove('hidden');
  modal.style.display = 'flex';
}

function closeDealingModal() {
  const modal = document.getElementById('modalDealing');
  if (modal) {
    modal.classList.add('hidden');
    modal.style.display = 'none';
  }
}

async function handleSubmitSpsd(e) {
  e.preventDefault();
  if (!selectedDealingPhotos.length) {
    alert('Harap ambil minimal 1 foto bukti dealing menggunakan kamera.');
    return;
  }

  const outletId = document.getElementById('dealOutletId').value;
  const statusDealing = document.getElementById('dealStatus').value;
  const cleanItems = statusDealing === 'DEALING'
    ? dealingItemRows.filter(it => it.namaItem.trim()).map(it => ({
        kategori: it.kategori,
        namaItem: it.namaItem.trim().toUpperCase(),
        dimensiL: it.dimensiL || '-',
        dimensiW: it.dimensiW || '-',
        dimensiH: it.dimensiH || '-',
        satuan: (it.satuan || 'PCS').toUpperCase(),
        qty: Number(it.qty) || 1
      }))
    : [];

  if (statusDealing === 'DEALING' && !cleanItems.length) {
    alert('Harap pilih minimal 1 item Material Branding atau Kompensasi dari daftar.');
    return;
  }

  const payload = {
    outletId: outletId,
    vendorId: document.getElementById('dealVendor')?.value || '',
    statusDealing: statusDealing,
    alasanNonDealing: document.getElementById('dealAlasanNon').value.trim(),
    brand: document.getElementById('dealBrand').value.trim().toUpperCase(),
    jenisProgram: document.getElementById('dealProgram').value.trim().toUpperCase(),
    brandingType: document.getElementById('dealBrandingType').value,
    takeOver: document.getElementById('dealTakeOver').value,
    blockingType: document.getElementById('dealBlockingType').value,
    contractStart: document.getElementById('dealStart').value,
    contractEnd: document.getElementById('dealEnd').value,
    omzetTarget: getRawRupiahNumber('dealOmzet'), // Angka murni tanpa Rp/titik (misal "1000000")
    noteDealing: document.getElementById('dealNote').value.trim(),
    items: cleanItems,
    photos: selectedDealingPhotos.map(({ fileName, mimeType, base64, dataUrl }) => ({
      fileName, mimeType, base64, dataUrl
    }))
  };

  toggleGlobalSaveLock(true, 'Mengirim pengajuan SPSD & mengunggah foto kamera...');
  try {
    const res = await callGasApi('submitSPSD', {
      user: appState.sessionUser,
      ...payload
    });

    const docNo = res.docNo || res.data?.docNo || 'TERDAFTAR';
    const outletNameText = document.getElementById('dealOutletNameLabel').textContent;
    e.target.reset();
    closeDealingModal();

    if (window.triggerRealtimeSync) await window.triggerRealtimeSync(true);
    else if (typeof loadDashboardData === 'function') await loadDashboardData();

    toggleGlobalSaveLock(false);
    openOutletDetailModal(outletId);
    showOutletSuccessModal({
      outletId: docNo,
      namaOutlet: outletNameText,
      tipeOutlet: `${payload.brand} • ${payload.statusDealing}`,
      kabKota: payload.jenisProgram || 'NON DEALING',
      provinsi: `OUTLET ${outletId}`,
      photoCount: selectedDealingPhotos.length
    });
  } catch (err) {
    toggleGlobalSaveLock(false);
    alert(err.message || 'Gagal mengajukan SPSD.');
  }
}

function openActionModal(docNo, status) {
  const allTrx = appState.dashboardCache?.transaksi || [];
  const trx = allTrx.find(t => String(t.DOCNO || '').trim() === String(docNo || '').trim());
  if (!trx) {
    alert(`Dokumen ${docNo} tidak ditemukan di cache lokal. Silakan refresh.`);
    return;
  }

  const isVendor = (appState.sessionUser?.userType || '').toUpperCase() === 'VENDOR';
  const st = String(trx.Status_Alur || status || '').toUpperCase();

  // Jika Admin / Internal membuka dokumen yang menunggu Mapping AP
  if (!isVendor && (st.includes('MAPPING') || st.includes('VERIFIKASI'))) {
    let modal = document.getElementById('modalMappingAp');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'modalMappingAp';
      document.body.appendChild(modal);
    }
    modal.className = 'fixed inset-0 z-[65] bg-slate-900/65 backdrop-blur-xs items-end sm:items-center justify-center p-0 sm:p-4 flex';

    const vendors = (appState.catalogs && Array.isArray(appState.catalogs.vendors)) ? appState.catalogs.vendors : [];
    const vendorOptions = '<option value="">-- Pilih / Konfirmasi Vendor --</option>' +
      vendors.map(v => `<option value="${v.Vendor_ID}" ${String(v.Vendor_ID) === String(trx.Vendor_ID) ? 'selected' : ''}>${v.Nama_Vendor} (${v.Vendor_ID})</option>`).join('');

    modal.innerHTML = `
      <div class="bg-white w-full max-w-md rounded-t-3xl sm:rounded-3xl p-5 max-h-[90vh] overflow-y-auto shadow-2xl space-y-4 text-xs">
        <div class="flex items-center justify-between pb-3 border-b border-slate-100">
          <div>
            <span class="text-[10px] font-bold uppercase tracking-wider text-indigo-600">Mapping Anggaran SAP</span>
            <h3 class="text-base font-extrabold text-slate-900">Mapping SPSD ke Nomor AP</h3>
          </div>
          <button type="button" onclick="document.getElementById('modalMappingAp').style.display='none'" class="w-8 h-8 rounded-full bg-slate-100 text-slate-600 flex items-center justify-center font-bold">✕</button>
        </div>

        <div class="p-3 rounded-2xl bg-slate-50 border border-slate-200 space-y-1">
          <span class="font-mono font-bold text-red-700">${trx.DOCNO}</span>
          <div class="font-extrabold text-slate-800 text-sm">${trx.outletInfo?.Nama_Outlet || trx.Outlet_ID}</div>
          <div class="text-slate-500">${trx.Brand} • ${trx.Jenis_Program}</div>
        </div>

        <form onsubmit="handleSaveMappingAp(event, '${trx.DOCNO}')" class="space-y-3">
          <div>
            <label class="block font-bold text-slate-700 mb-1">Nomor Action Proposal (AP Number) *</label>
            <input id="mapApNumber" type="text" required value="${trx.No_Action_Proposal || ''}" placeholder="Masukkan Nomor AP dari SAP..." class="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 uppercase font-mono font-bold">
          </div>
          <div>
            <label class="block font-bold text-slate-700 mb-1">Vendor Pelaksana *</label>
            <select id="mapVendorId" required class="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-white font-semibold">
              ${vendorOptions}
            </select>
          </div>
          <div class="grid grid-cols-2 gap-2">
            <div>
              <label class="block font-bold text-slate-700 mb-1">AP Start</label>
              <input id="mapApStart" type="date" value="${trx.AP_Start || trx.Contract_Start || ''}" class="w-full px-3 py-2 rounded-xl border border-slate-200">
            </div>
            <div>
              <label class="block font-bold text-slate-700 mb-1">AP Finish</label>
              <input id="mapApFinish" type="date" value="${trx.AP_Finish || trx.Contract_End || ''}" class="w-full px-3 py-2 rounded-xl border border-slate-200">
            </div>
          </div>
          <div>
            <label class="block font-bold text-slate-700 mb-1">Nilai Budget AP (Rupiah)</label>
            <input id="mapValueAp" type="text" inputmode="numeric" placeholder="Ketik nominal budget AP..." oninput="formatRupiahInput(this)" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 font-bold">
          </div>
          <div>
            <label class="block font-bold text-slate-700 mb-1">Catatan Admin</label>
            <input id="mapCatatan" type="text" placeholder="Opsional..." class="w-full px-3 py-2 rounded-xl border border-slate-200">
          </div>
          <div class="pt-2 flex gap-2">
            <button type="button" onclick="document.getElementById('modalMappingAp').style.display='none'" class="w-1/3 py-3 rounded-xl bg-slate-100 text-slate-700 font-bold">Batal</button>
            <button type="submit" class="w-2/3 py-3 rounded-xl bg-indigo-600 text-white font-bold shadow-lg shadow-indigo-200">Simpan Mapping AP</button>
          </div>
        </form>
      </div>
    `;
    return;
  }

  alert(`Dokumen ${docNo} (Status: ${st}) — Vendor: ${trx.Vendor_ID || '-'} | AP: ${trx.No_Action_Proposal || 'Belum Mapping'}`);
}

async function handleSaveMappingAp(e, docNo) {
  e.preventDefault();
  const payload = {
    docNo: docNo,
    noActionProposal: document.getElementById('mapApNumber').value.trim().toUpperCase(),
    vendorId: document.getElementById('mapVendorId').value,
    apStart: document.getElementById('mapApStart').value,
    apFinish: document.getElementById('mapApFinish').value,
    valueAp: getRawRupiahNumber('mapValueAp'),
    catatanAdmin: document.getElementById('mapCatatan').value.trim(),
    approved: true
  };

  toggleGlobalSaveLock(true, `Menyimpan Mapping AP ${payload.noActionProposal}...`);
  try {
    await callGasApi('verifySPSDByAdmin', {
      user: appState.sessionUser,
      ...payload
    });
    document.getElementById('modalMappingAp').style.display = 'none';
    if (window.triggerRealtimeSync) await window.triggerRealtimeSync(true);
    else if (typeof loadDashboardData === 'function') await loadDashboardData();
    toggleGlobalSaveLock(false);
    showOutletSuccessModal({
      outletId: `${docNo} ↔ ${payload.noActionProposal}`,
      namaOutlet: 'Mapping AP Berhasil',
      tipeOutlet: `Vendor: ${payload.vendorId}`,
      kabKota: 'Status: READY EXECUTION',
      provinsi: 'SAP LOCKED',
      photoCount: 0
    });
  } catch (err) {
    toggleGlobalSaveLock(false);
    alert(err.message || 'Gagal menyimpan Mapping AP.');
  }
}


