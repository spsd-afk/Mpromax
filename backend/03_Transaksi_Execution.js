/**
 * 03_Transaksi_Execution.gs
 * Alur Transaksi SPSD, Verifikasi Admin RFPM, Vendor Execution & Internal Confirmation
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
 * 1. Pengajuan SPSD Baru oleh ASPS
 */
function submitSPSD(sessionUser, payload) {
  const trxSheet = getSheet_(SHEETS.TRANSAKSI);
  const detailSheet = getSheet_(SHEETS.DETAIL_ITEM);
  const outlets = readAll_(SHEETS.OUTLET);
  const outlet = outlets.find(o => o.Outlet_ID === payload.outletId);
  if (!outlet) throw new Error('Data outlet tidak ditemukan.');

  const docNo = generateDocNo_();
  const fotoDealingUrl = saveActivityPhotos_('DEALING', sessionUser.userId, payload.photos);
  const nowStr = formatTimestamp_(new Date());

  const trxRow = [
    docNo,
    payload.outletId,
    payload.brand,
    payload.jenisProgram,
    payload.noteDealing || '',
    payload.contractStart,
    payload.contractEnd,
    payload.omzetTarget || '0',
    fotoDealingUrl,
    '', // Vendor_ID (diisi Admin RFPM)
    '', // No_Action_Proposal (diisi Admin RFPM)
    'MENUNGGU VERIFIKASI',
    '',
    outlet.NFPM_ID || sessionUser.nfpmId,
    outlet.GRFPM_ID || sessionUser.grfpmId,
    outlet.RFPM_ID || sessionUser.rfpmId,
    sessionUser.userId,
    '',
    nowStr,
    '', '', '', '',
    payload.statusDealing || 'DEALING',
    payload.alasanNonDealing || '',
    payload.brandingType || 'NEW BRANDING',
    payload.takeOver || 'TIDAK',
    payload.blockingType || 'BLOCKING'
  ];
  trxSheet.appendRow(trxRow);

  // Simpan rincian item material & kompensasi
  const items = payload.items || [];
  items.forEach((it, idx) => {
    const lineId = `${docNo}-L${idx + 1}`;
    const qty = Number(it.qty) || 0;
    detailSheet.appendRow([
      lineId,
      docNo,
      it.kategori, // 'Material Branding' atau 'Kompensasi'
      it.namaItem,
      it.dimensiL || '-',
      it.dimensiW || '-',
      it.dimensiH || '-',
      it.satuan,
      qty,
      0,   // Pending_Real_Qty
      0,   // Confirmed_Real_Qty
      qty  // Sisa_Qty
    ]);
  });

  return { success: true, docNo: docNo };
}

/**
 * 2. Verifikasi & Penunjukan Vendor oleh Admin RFPM
 */
function verifySPSDByAdmin(sessionUser, payload) {
  const trxSheet = getSheet_(SHEETS.TRANSAKSI);
  const rows = readAll_(SHEETS.TRANSAKSI);
  const target = rows.find(r => r.DOCNO === payload.docNo);
  if (!target) throw new Error('Dokumen tidak ditemukan.');

  const rIdx = target._rowIndex;
  trxSheet.getRange(rIdx, 10).setValue(payload.vendorId);           // Vendor_ID
  trxSheet.getRange(rIdx, 11).setValue(payload.noActionProposal);   // No_Action_Proposal
  trxSheet.getRange(rIdx, 12).setValue(payload.approved ? 'READY EXECUTION' : 'DITOLAK ADMIN');
  trxSheet.getRange(rIdx, 13).setValue(payload.catatanAdmin || '');
  trxSheet.getRange(rIdx, 18).setValue(sessionUser.userId);         // Verified_By
  trxSheet.getRange(rIdx, 20).setValue(payload.apStart || '');
  trxSheet.getRange(rIdx, 21).setValue(payload.apFinish || '');
  trxSheet.getRange(rIdx, 22).setValue(payload.valueAp || '');

  return { success: true };
}

/**
 * 3. Submit Execution oleh Vendor
 */
function submitVendorExecution(sessionUser, payload) {
  const trxSheet = getSheet_(SHEETS.TRANSAKSI);
  const detailSheet = getSheet_(SHEETS.DETAIL_ITEM);
  const logSheet = getSheet_(SHEETS.LOG_EXEC);

  const trx = readAll_(SHEETS.TRANSAKSI).find(r => r.DOCNO === payload.docNo);
  if (!trx) throw new Error('DOCNO tidak ditemukan.');

  const outlet = readAll_(SHEETS.OUTLET).find(o => o.Outlet_ID === trx.Outlet_ID) || {};
  const jarak = calcDistanceMeters_(outlet.Latitude, outlet.Longitude, payload.lat, payload.lng);
  const statusLokasi = jarak <= 150 ? 'VALID (IN RADIUS)' : 'OUT OF RADIUS (' + jarak + 'm)';

  const fotoExecUrl = saveActivityPhotos_('EXEC', sessionUser.userId, payload.photos);
  const existingLogs = readAll_(SHEETS.LOG_EXEC).filter(l => l.DOCNO === payload.docNo);
  const kunjunganKe = existingLogs.length + 1;
  const logId = `LOG-${payload.docNo}-K${kunjunganKe}`;
  const nowStr = formatTimestamp_(new Date());

  // Update Pending_Real_Qty pada Detail_Item_SPSD
  const allDetails = readAll_(SHEETS.DETAIL_ITEM).filter(d => d.DOCNO === payload.docNo);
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

  logSheet.appendRow([
    logId,
    payload.docNo,
    kunjunganKe,
    sessionUser.userId,
    payload.waktuCheckIn || nowStr,
    jarak,
    statusLokasi,
    'HTML5_GPS',
    summaryParts.join('; '),
    fotoExecUrl,
    payload.catatanVendor || '',
    nowStr,
    'MENUNGGU KONFIRMASI',
    '', '', '', '', '', ''
  ]);

  trxSheet.getRange(trx._rowIndex, 12).setValue('MENUNGGU KONFIRMASI');
  return { success: true, logId: logId, jarak: jarak };
}

/**
 * 4. Konfirmasi Hasil Pemasangan oleh Internal (ASPS / RFPM)
 */
function confirmExecutionInternal(sessionUser, payload) {
  const trxSheet = getSheet_(SHEETS.TRANSAKSI);
  const detailSheet = getSheet_(SHEETS.DETAIL_ITEM);
  const logSheet = getSheet_(SHEETS.LOG_EXEC);

  const logRow = readAll_(SHEETS.LOG_EXEC).find(l => l.Log_ID === payload.logId);
  if (!logRow) throw new Error('Data log kunjungan tidak ditemukan.');

  const trx = readAll_(SHEETS.TRANSAKSI).find(r => r.DOCNO === logRow.DOCNO);
  const outlet = readAll_(SHEETS.OUTLET).find(o => o.Outlet_ID === trx.Outlet_ID) || {};
  const jarak = calcDistanceMeters_(outlet.Latitude, outlet.Longitude, payload.lat, payload.lng);
  const statusLokasi = jarak <= 150 ? 'VALID (IN RADIUS)' : 'OUT OF RADIUS (' + jarak + 'm)';

  const fotoConfUrl = saveActivityPhotos_('CONF', sessionUser.userId, payload.photos);
  const nowStr = formatTimestamp_(new Date());

  // Pindahkan Pending_Real_Qty ke Confirmed_Real_Qty & hitung Sisa_Qty
  const details = readAll_(SHEETS.DETAIL_ITEM).filter(d => d.DOCNO === logRow.DOCNO);
  let totalSisa = 0;
  details.forEach(det => {
    const deal = Number(det.Deal_Qty_Value) || 0;
    const pend = Number(det.Pending_Real_Qty) || 0;
    const conf = Number(det.Confirmed_Real_Qty) || 0;
    const newConf = payload.approved ? (conf + pend) : conf;
    const sisa = Math.max(deal - newConf, 0);
    totalSisa += sisa;

    detailSheet.getRange(det._rowIndex, 10).setValue(0);       // Reset Pending
    detailSheet.getRange(det._rowIndex, 11).setValue(newConf); // Confirmed
    detailSheet.getRange(det._rowIndex, 12).setValue(sisa);    // Sisa
  });

  const rLog = logRow._rowIndex;
  logSheet.getRange(rLog, 13).setValue(payload.approved ? 'CONFIRMED' : 'REVISI VENDOR');
  logSheet.getRange(rLog, 14).setValue(jarak);
  logSheet.getRange(rLog, 15).setValue(statusLokasi);
  logSheet.getRange(rLog, 16).setValue(fotoConfUrl);
  logSheet.getRange(rLog, 17).setValue(payload.catatanInternal || '');
  logSheet.getRange(rLog, 18).setValue(sessionUser.userId);
  logSheet.getRange(rLog, 19).setValue(nowStr);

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

  if (sessionUser.userType === 'VENDOR') {
    trxs = trxs.filter(t => t.Vendor_ID === sessionUser.userId);
  } else {
    if (sessionUser.role === 'GRFPM') trxs = trxs.filter(t => t.GRFPM_ID === sessionUser.grfpmId);
    if (sessionUser.role === 'RFPM' || sessionUser.role === 'Admin RFPM') trxs = trxs.filter(t => t.RFPM_ID === sessionUser.rfpmId);
    if (sessionUser.role === 'ASPS') trxs = trxs.filter(t => t.ASPS_ID === sessionUser.userId || t.RFPM_ID === sessionUser.rfpmId);
  }

  const outletMap = {};
  outlets.forEach(o => { outletMap[o.Outlet_ID] = o; });

  const enriched = trxs.reverse().map(t => ({
    ...t,
    outletInfo: outletMap[t.Outlet_ID] || {},
    items: details.filter(d => d.DOCNO === t.DOCNO),
    logs: logs.filter(l => l.DOCNO === t.DOCNO)
  }));

  return {
    summary: {
      total: enriched.length,
      menungguVerifikasi: enriched.filter(t => t.Status_Alur === 'MENUNGGU VERIFIKASI').length,
      readyExecution: enriched.filter(t => t.Status_Alur === 'READY EXECUTION' || t.Status_Alur === 'PARTIAL CONFIRMED').length,
      menungguKonfirmasi: enriched.filter(t => t.Status_Alur === 'MENUNGGU KONFIRMASI').length,
      completed: enriched.filter(t => t.Status_Alur === 'COMPLETED').length
    },
    transaksi: enriched
  };
}