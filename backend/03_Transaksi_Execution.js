/**
 * 03_Transaksi_Execution.gs
 * Alur Transaksi SPSD (ASPS pilih Vendor), Mapping AP Admin RFPM, Vendor Execution & Internal Confirmation
 */

function generateDocNo_() {
  const trx = readAll_(SHEETS.TRANSAKSI);
  const nextNum = trx.length + 1;
  const padNum = String(nextNum).padStart(5, '0');
  const tz = Session.getScriptTimeZone() || 'Asia/Jakarta';
  const stamp = Utilities.formatDate(new Date(), tz, 'yyyyMMdd-HHmmss');
  return `D${padNum}-${stamp}`;
}

function calcDistanceMeters_(lat1, lon1, lat2, lon2) {
  const p1 = parseFloat(lat1), l1 = parseFloat(lon1);
  const p2 = parseFloat(lat2), l2 = parseFloat(lon2);
  if (isNaN(p1) || isNaN(l1) || isNaN(p2) || isNaN(l2)) return 0;
  const R = 6371000;
  const dLat = (p2 - p1) * Math.PI / 180;
  const dLon = (l2 - l1) * Math.PI / 180;
  const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
            Math.cos(p1 * Math.PI / 180) * Math.cos(p2 * Math.PI / 180) *
            Math.sin(dLon / 2) * Math.sin(dLon / 2);
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

/**
 * 1. Pengajuan SPSD Baru oleh ASPS (Termasuk pemilihan Vendor langsung)
 */
function submitSPSD(sessionUser, payload) {
  const detailSheet = getSheet_(SHEETS.DETAIL_ITEM);
  const outlets = readAll_(SHEETS.OUTLET);
  const targetOutletId = normCode_(payload.outletId);

  const outlet = outlets.find(o => normCode_(o.Outlet_ID) === targetOutletId) || {
    Outlet_ID: targetOutletId,
    NFPM_ID: sessionUser.nfpmId || '',
    GRFPM_ID: sessionUser.grfpmId || '',
    RFPM_ID: sessionUser.rfpmId || ''
  };

  if (!targetOutletId) throw new Error('Kode Outlet tidak valid.');

  const docNo = generateDocNo_();
  const fotoDealingUrls = saveActivityPhotos_('DEALING', sessionUser.userId, payload.photos);
  const nowStr = formatTimestamp_(new Date());

  const statusDealing = normCode_(payload.statusDealing || 'DEALING');
  const vendorId = String(payload.vendorId || '').trim();
  const initialStatus = statusDealing === 'NON DEALING'
    ? 'NON DEALING'
    : 'MENUNGGU MAPPING AP';

  const baseHeaders = [
    'DOCNO', 'Outlet_ID', 'Brand', 'Jenis_Program', 'Note_Dealing',
    'Contract_Start', 'Contract_End', 'Omzet_Target', 'Foto_Dealing_URL',
    'Vendor_ID', 'No_Action_Proposal', 'Status_Alur', 'Catatan_Admin',
    'NFPM_ID', 'GRFPM_ID', 'RFPM_ID', 'ASPS_ID', 'Verified_By',
    'Created_At', 'AP_Start', 'AP_Finish', 'Value_AP', 'Reserved_Col',
    'Status_Dealing', 'Alasan_Non_Dealing', 'Branding_Type', 'Take_Over', 'Blocking_Type'
  ];

  const rowMap = {
    DOCNO: docNo,
    Outlet_ID: targetOutletId,
    Brand: String(payload.brand || '').trim().toUpperCase(),
    Jenis_Program: String(payload.jenisProgram || '').trim().toUpperCase(),
    Note_Dealing: String(payload.noteDealing || '').trim(),
    Contract_Start: String(payload.contractStart || '').trim(),
    Contract_End: String(payload.contractEnd || '').trim(),
    Omzet_Target: String(payload.omzetTarget || '0').replace(/\D/g, '') || '0',
    Foto_Dealing_URL: fotoDealingUrls[0] || '',
    Vendor_ID: vendorId,
    No_Action_Proposal: '',
    Status_Alur: initialStatus,
    Catatan_Admin: '',
    NFPM_ID: String(outlet.NFPM_ID || sessionUser.nfpmId || '').trim(),
    GRFPM_ID: String(outlet.GRFPM_ID || sessionUser.grfpmId || '').trim(),
    RFPM_ID: String(outlet.RFPM_ID || sessionUser.rfpmId || '').trim(),
    ASPS_ID: String(sessionUser.userId || '').trim(),
    Verified_By: '',
    Created_At: nowStr,
    AP_Start: '',
    AP_Finish: '',
    Value_AP: '',
    Reserved_Col: '',
    Status_Dealing: statusDealing,
    Alasan_Non_Dealing: String(payload.alasanNonDealing || '').trim(),
    Branding_Type: String(payload.brandingType || 'NEW BRANDING').trim(),
    Take_Over: String(payload.takeOver || 'TIDAK').trim(),
    Blocking_Type: String(payload.blockingType || 'BLOCKING').trim()
  };

  appendRowWithPhotoCols_(SHEETS.TRANSAKSI, baseHeaders, rowMap, fotoDealingUrls);

  const items = payload.items || [];
  items.forEach((it, idx) => {
    const lineId = `${docNo}-L${idx + 1}`;
    const qty = Number(it.qty) || 0;
    detailSheet.appendRow([
      lineId,
      docNo,
      it.kategori,
      it.namaItem,
      it.dimensiL || '-',
      it.dimensiW || '-',
      it.dimensiH || '-',
      it.satuan,
      qty,
      0,
      0,
      qty
    ]);
  });

  return { success: true, docNo: docNo };
}

/**
 * 2. Mapping Nomor AP (Action Proposal) oleh Admin RFPM untuk Lock Budget SAP
 */
function verifySPSDByAdmin(sessionUser, payload) {
  const trxSheet = getSheet_(SHEETS.TRANSAKSI);
  const rows = readAll_(SHEETS.TRANSAKSI);
  const target = rows.find(r => normCode_(r.DOCNO) === normCode_(payload.docNo));
  if (!target) throw new Error('Dokumen SPSD tidak ditemukan.');

  const rIdx = target._rowIndex;
  const vendorFinal = String(payload.vendorId || target.Vendor_ID || '').trim();
  const apNumber = String(payload.noActionProposal || '').trim().toUpperCase();
  const isApproved = payload.approved !== false;

  trxSheet.getRange(rIdx, 10).setValue(vendorFinal);
  trxSheet.getRange(rIdx, 11).setValue(apNumber);
  trxSheet.getRange(rIdx, 12).setValue(isApproved ? 'READY EXECUTION' : 'DITOLAK ADMIN');
  trxSheet.getRange(rIdx, 13).setValue(payload.catatanAdmin || '');
  trxSheet.getRange(rIdx, 18).setValue(sessionUser.userId);
  trxSheet.getRange(rIdx, 20).setValue(payload.apStart || '');
  trxSheet.getRange(rIdx, 21).setValue(payload.apFinish || '');
  trxSheet.getRange(rIdx, 22).setValue(String(payload.valueAp || '').replace(/\D/g, ''));

  return { success: true };
}

/**
 * 3. Submit Execution oleh Vendor (10 Kolom Foto Terpisah)
 */
function submitVendorExecution(sessionUser, payload) {
  const trxSheet = getSheet_(SHEETS.TRANSAKSI);
  const detailSheet = getSheet_(SHEETS.DETAIL_ITEM);

  const trx = readAll_(SHEETS.TRANSAKSI).find(r => normCode_(r.DOCNO) === normCode_(payload.docNo));
  if (!trx) throw new Error('DOCNO tidak ditemukan.');

  const outlet = readAll_(SHEETS.OUTLET).find(o => normCode_(o.Outlet_ID) === normCode_(trx.Outlet_ID)) || {};
  const jarak = calcDistanceMeters_(outlet.Latitude, outlet.Longitude, payload.lat, payload.lng);
  const statusLokasi = jarak <= 150 ? 'VALID (IN RADIUS)' : 'OUT OF RADIUS (' + jarak + 'm)';

  const fotoExecUrls = saveActivityPhotos_('EXEC', sessionUser.userId, payload.photos);
  const existingLogs = readAll_(SHEETS.LOG_EXEC).filter(l => normCode_(l.DOCNO) === normCode_(payload.docNo));
  const kunjunganKe = existingLogs.length + 1;
  const logId = `LOG-${payload.docNo}-K${kunjunganKe}`;
  const nowStr = formatTimestamp_(new Date());

  const allDetails = readAll_(SHEETS.DETAIL_ITEM).filter(d => normCode_(d.DOCNO) === normCode_(payload.docNo));
  const summaryParts = [];
  (payload.realisasiItems || []).forEach(ri => {
    const det = allDetails.find(d => d.Line_ID === ri.lineId);
    const addQty = Number(ri.qtyPasang) || 0;
    if (det && addQty > 0) {
      const curPending = Number(det.Pending_Real_Qty) || 0;
      detailSheet.getRange(det._rowIndex, 10).setValue(curPending + addQty);
      summaryParts.push(`${det.Nama_Item}: +${addQty} ${det.Satuan}`);
    }
  });

  const baseHeaders = [
    'Log_ID', 'DOCNO', 'Kunjungan_Ke', 'Vendor_ID', 'Waktu_CheckIn',
    'Jarak_Vendor_M', 'Status_Lokasi_Vendor', 'Sumber_GPS', 'Ringkasan_Pasang',
    'Foto_Exec_URL', 'Catatan_Vendor', 'Submitted_At', 'Status_Konfirmasi',
    'Jarak_Internal_M', 'Status_Lokasi_Internal', 'Foto_Conf_URL',
    'Catatan_Internal', 'Confirmed_By', 'Confirmed_At'
  ];

  const rowMap = {
    Log_ID: logId,
    DOCNO: payload.docNo,
    Kunjungan_Ke: kunjunganKe,
    Vendor_ID: sessionUser.userId,
    Waktu_CheckIn: payload.waktuCheckIn || nowStr,
    Jarak_Vendor_M: jarak,
    Status_Lokasi_Vendor: statusLokasi,
    Sumber_GPS: 'HTML5_GPS',
    Ringkasan_Pasang: summaryParts.join('; '),
    Foto_Exec_URL: fotoExecUrls[0] || '',
    Catatan_Vendor: payload.catatanVendor || '',
    Submitted_At: nowStr,
    Status_Konfirmasi: 'MENUNGGU KONFIRMASI'
  };

  appendRowWithPhotoCols_(SHEETS.LOG_EXEC, baseHeaders, rowMap, fotoExecUrls);
  trxSheet.getRange(trx._rowIndex, 12).setValue('MENUNGGU KONFIRMASI');
  return { success: true, logId: logId, jarak: jarak };
}

/**
 * 4. Konfirmasi Hasil Pemasangan oleh Internal (ASPS / RFPM) + 10 Kolom Foto Konfirmasi
 */
function confirmExecutionInternal(sessionUser, payload) {
  const trxSheet = getSheet_(SHEETS.TRANSAKSI);
  const detailSheet = getSheet_(SHEETS.DETAIL_ITEM);
  const logSheet = getSheet_(SHEETS.LOG_EXEC);

  const logRow = readAll_(SHEETS.LOG_EXEC).find(l => normCode_(l.Log_ID) === normCode_(payload.logId));
  if (!logRow) throw new Error('Data log kunjungan tidak ditemukan.');

  const trx = readAll_(SHEETS.TRANSAKSI).find(r => normCode_(r.DOCNO) === normCode_(logRow.DOCNO));
  const outlet = readAll_(SHEETS.OUTLET).find(o => normCode_(o.Outlet_ID) === normCode_(trx.Outlet_ID)) || {};
  const jarak = calcDistanceMeters_(outlet.Latitude, outlet.Longitude, payload.lat, payload.lng);
  const statusLokasi = jarak <= 150 ? 'VALID (IN RADIUS)' : 'OUT OF RADIUS (' + jarak + 'm)';

  const fotoConfUrls = saveActivityPhotos_('CONF', sessionUser.userId, payload.photos);
  const nowStr = formatTimestamp_(new Date());

  const details = readAll_(SHEETS.DETAIL_ITEM).filter(d => normCode_(d.DOCNO) === normCode_(logRow.DOCNO));
  let totalSisa = 0;
  details.forEach(det => {
    const deal = Number(det.Deal_Qty_Value) || 0;
    const pend = Number(det.Pending_Real_Qty) || 0;
    const conf = Number(det.Confirmed_Real_Qty) || 0;
    const newConf = payload.approved ? (conf + pend) : conf;
    const sisa = Math.max(deal - newConf, 0);
    totalSisa += sisa;

    detailSheet.getRange(det._rowIndex, 10).setValue(0);
    detailSheet.getRange(det._rowIndex, 11).setValue(newConf);
    detailSheet.getRange(det._rowIndex, 12).setValue(sisa);
  });

  const rLog = logRow._rowIndex;
  logSheet.getRange(rLog, 13).setValue(payload.approved ? 'CONFIRMED' : 'REVISI VENDOR');
  logSheet.getRange(rLog, 14).setValue(jarak);
  logSheet.getRange(rLog, 15).setValue(statusLokasi);
  logSheet.getRange(rLog, 16).setValue(fotoConfUrls[0] || '');
  logSheet.getRange(rLog, 17).setValue(payload.catatanInternal || '');
  logSheet.getRange(rLog, 18).setValue(sessionUser.userId);
  logSheet.getRange(rLog, 19).setValue(nowStr);

  // Simpan foto konfirmasi ke kolom Conf_Foto_1 .. Conf_Foto_10 pada baris log yang sama
  if (fotoConfUrls.length > 0) {
    const confCols = ['Conf_Foto_1','Conf_Foto_2','Conf_Foto_3','Conf_Foto_4','Conf_Foto_5','Conf_Foto_6','Conf_Foto_7','Conf_Foto_8','Conf_Foto_9','Conf_Foto_10'];
    let lastCol = logSheet.getLastColumn();
    let headers = logSheet.getRange(1, 1, 1, lastCol).getDisplayValues()[0].map(h => String(h || '').trim());
    const missing = confCols.filter(c => headers.indexOf(c) === -1);
    if (missing.length > 0) {
      logSheet.getRange(1, headers.length + 1, 1, missing.length).setValues([missing]);
      headers = headers.concat(missing);
    }
    fotoConfUrls.slice(0, 10).forEach((url, idx) => {
      const colIdx = headers.indexOf('Conf_Foto_' + (idx + 1)) + 1;
      if (colIdx > 0) logSheet.getRange(rLog, colIdx).setValue(url);
    });
  }

  const nextStatus = !payload.approved
    ? 'READY EXECUTION'
    : (totalSisa === 0 ? 'COMPLETED' : 'PARTIAL CONFIRMED');
  trxSheet.getRange(trx._rowIndex, 12).setValue(nextStatus);

  return { success: true, status: nextStatus };
}

/**
 * 5. Dashboard & Daftar Dokumen Sesuai Role User
 */
function getDashboardData(sessionUser) {
  let trxs = readAll_(SHEETS.TRANSAKSI);
  const outlets = readAll_(SHEETS.OUTLET);
  const details = readAll_(SHEETS.DETAIL_ITEM);
  const logs = readAll_(SHEETS.LOG_EXEC);

  const role = normCode_(sessionUser.role);
  const uId = normCode_(sessionUser.userId);
  const grfpm = normCode_(sessionUser.grfpmId);
  const rfpm = normCode_(sessionUser.rfpmId);

  if (normCode_(sessionUser.userType) === 'VENDOR') {
    trxs = trxs.filter(t => normCode_(t.Vendor_ID) === uId);
  } else {
    if (role === 'GRFPM' && grfpm && grfpm !== 'ALL') {
      trxs = trxs.filter(t => normCode_(t.GRFPM_ID) === grfpm);
    } else if ((role === 'RFPM' || role === 'ADMIN RFPM' || role === 'ADMIN') && rfpm && rfpm !== 'ALL') {
      trxs = trxs.filter(t => normCode_(t.RFPM_ID) === rfpm);
    } else if (role === 'ASPS' || role === 'AFPS') {
      trxs = trxs.filter(t => normCode_(t.ASPS_ID) === uId || (rfpm && rfpm !== 'ALL' && normCode_(t.RFPM_ID) === rfpm));
    }
  }

  const outletMap = {};
  outlets.forEach(o => { outletMap[normCode_(o.Outlet_ID)] = o; });

  const enriched = trxs.reverse().map(t => ({
    ...t,
    outletInfo: outletMap[normCode_(t.Outlet_ID)] || {},
    items: details.filter(d => normCode_(d.DOCNO) === normCode_(t.DOCNO)),
    logs: logs.filter(l => normCode_(l.DOCNO) === normCode_(t.DOCNO))
  }));

  return {
    summary: {
      total: enriched.length,
      menungguVerifikasi: enriched.filter(t => normCode_(t.Status_Alur).includes('MENUNGGU')).length,
      readyExecution: enriched.filter(t => normCode_(t.Status_Alur) === 'READY EXECUTION' || normCode_(t.Status_Alur) === 'PARTIAL CONFIRMED').length,
      menungguKonfirmasi: enriched.filter(t => normCode_(t.Status_Alur) === 'MENUNGGU KONFIRMASI').length,
      completed: enriched.filter(t => normCode_(t.Status_Alur) === 'COMPLETED').length
    },
    transaksi: enriched
  };
}
