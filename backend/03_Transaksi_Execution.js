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
function isMasterHoRole_(user) {
  const r = String((user && (user.role || user.userType || user.jabatan)) || '').trim().toUpperCase();
  return r === 'MASTER_HO' || r === 'HO' || r === 'ADMIN_HO' || r === 'SUPER_ADMIN';
}

function isAdminOrMasterHo_(user) {
  const r = String((user && (user.role || user.userType || user.jabatan)) || '').trim().toUpperCase();
  return isMasterHoRole_(user) || r.includes('ADMIN') || r === 'RFPM';
}

function verifySPSDByAdmin(user, data) {
  if (!isAdminOrMasterHo_(user)) {
    throw new Error('Akses ditolak: Hanya Admin Regional atau MASTER_HO yang dapat melakukan Mapping AP.');
  }
  const docNo = String(data.docNo || data.DOCNO || '').trim();
  const noAp = String(data.noActionProposal || data.No_Action_Proposal || '').trim().toUpperCase();
  if (!docNo) throw new Error('DOCNO tidak ditemukan.');
  if (!noAp) throw new Error('Nomor Action Proposal (AP Number) wajib diisi.');

  const ss = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID);
  const sh = ss.getSheetByName('Transaksi_SPSD');
  if (!sh) throw new Error('Sheet Transaksi_SPSD tidak ditemukan.');

  const values = sh.getDataRange().getValues();
  const headers = values[0].map(h => String(h).trim());
  const colDoc = headers.indexOf('DOCNO');
  let targetRow = -1;
  for (let r = 1; r < values.length; r++) {
    if (String(values[r][colDoc]).trim() === docNo) { targetRow = r + 1; break; }
  }
  if (targetRow === -1) throw new Error('Dokumen ' + docNo + ' tidak ditemukan.');

  const setCell = (colName, val) => {
    const idx = headers.indexOf(colName);
    if (idx !== -1 && val !== undefined && val !== null && String(val) !== '') {
      sh.getRange(targetRow, idx + 1).setValue(val);
    }
  };

  setCell('No_Action_Proposal', noAp);
  if (data.vendorId) setCell('Vendor_ID', String(data.vendorId).trim());
  if (data.apStart) setCell('AP_Start', data.apStart);
  if (data.apFinish) setCell('AP_Finish', data.apFinish);
  if (data.valueAp !== undefined && data.valueAp !== '') setCell('Value_AP', Number(String(data.valueAp).replace(/\D/g, '')) || 0);
  if (data.catatanAdmin) setCell('Catatan_Admin', data.catatanAdmin);
  setCell('Status_Alur', 'READY EXECUTION');
  setCell('Verified_By', (user && (user.userId || user.nama || user.email)) || 'MASTER_HO');
  setCell('Verified_At', new Date());

  return { success: true, docNo: docNo, noActionProposal: noAp, statusAlur: 'READY EXECUTION' };
}

function cancelSPSD(user, data) {
  if (!isMasterHoRole_(user)) throw new Error('Akses ditolak: Hanya MASTER_HO yang dapat membatalkan SPK/SPSD.');
  const docNo = String(data.docNo || '').trim();
  const alasan = String(data.alasan || 'Dibatalkan oleh MASTER_HO').trim();
  const ss = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID);
  const sh = ss.getSheetByName('Transaksi_SPSD');
  const values = sh.getDataRange().getValues();
  const headers = values[0].map(h => String(h).trim());
  const colDoc = headers.indexOf('DOCNO');
  let targetRow = -1;
  for (let r = 1; r < values.length; r++) {
    if (String(values[r][colDoc]).trim() === docNo) { targetRow = r + 1; break; }
  }
  if (targetRow === -1) throw new Error('DOCNO ' + docNo + ' tidak ditemukan.');

  const setCell = (col, val) => {
    const idx = headers.indexOf(col);
    if (idx !== -1) sh.getRange(targetRow, idx + 1).setValue(val);
  };
  setCell('Status_Dealing', 'CANCELLED');
  setCell('Status_Alur', 'CANCELLED');
  setCell('Alasan_Non_Dealing', alasan);
  setCell('Catatan_Admin', '[CANCEL MASTER_HO] ' + alasan);
  return { success: true, docNo: docNo, statusAlur: 'CANCELLED' };
}

function cancelOutlet(user, data) {
  if (!isMasterHoRole_(user)) throw new Error('Akses ditolak: Hanya MASTER_HO yang dapat membatalkan Outlet.');
  const outletId = String(data.outletId || '').trim();
  const alasan = String(data.alasan || 'Dinonaktifkan oleh MASTER_HO').trim();
  const ss = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID);
  const sh = ss.getSheetByName('Master_Outlet');
  const values = sh.getDataRange().getValues();
  const headers = values[0].map(h => String(h).trim());
  const colId = headers.indexOf('Outlet_ID');
  let targetRow = -1;
  for (let r = 1; r < values.length; r++) {
    if (String(values[r][colId]).trim() === outletId) { targetRow = r + 1; break; }
  }
  if (targetRow === -1) throw new Error('Outlet ' + outletId + ' tidak ditemukan.');

  const colStatus = headers.indexOf('Status_Outlet');
  if (colStatus !== -1) sh.getRange(targetRow, colStatus + 1).setValue('CANCELLED');
  return { success: true, outletId: outletId, status: 'CANCELLED', alasan: alasan };
}

function reviseSPSDByMaster(user, data) {
  if (!isMasterHoRole_(user)) throw new Error('Akses ditolak: Hanya MASTER_HO yang dapat merevisi SPSD.');
  const docNo = String(data.docNo || '').trim();
  const ss = SpreadsheetApp.openById(CONFIG.SPREADSHEET_ID);
  const sh = ss.getSheetByName('Transaksi_SPSD');
  const values = sh.getDataRange().getValues();
  const headers = values[0].map(h => String(h).trim());
  const colDoc = headers.indexOf('DOCNO');
  let targetRow = -1;
  for (let r = 1; r < values.length; r++) {
    if (String(values[r][colDoc]).trim() === docNo) { targetRow = r + 1; break; }
  }
  if (targetRow === -1) throw new Error('DOCNO ' + docNo + ' tidak ditemukan.');

  ['Vendor_ID', 'Brand', 'Jenis_Program', 'No_Action_Proposal', 'Status_Alur', 'Contract_Start', 'Contract_End', 'Catatan_Admin'].forEach(col => {
    if (data[col] !== undefined && data[col] !== null && String(data[col]).trim() !== '') {
      const idx = headers.indexOf(col);
      if (idx !== -1) sh.getRange(targetRow, idx + 1).setValue(String(data[col]).trim());
    }
  });
  return { success: true, docNo: docNo };
}
