function getOrCreateLogExecSheet_(ss) {
  if (!ss) return null;
  const allSheets = ss.getSheets();
  let logSheet = allSheets.find(s => s.getName().trim().toUpperCase() === 'LOG_EXECUTION_CONFIRM');
  if (!logSheet) {
    logSheet = ss.insertSheet('Log_Execution_Confirm');
  }
  if (logSheet.getLastRow() === 0) {
    logSheet.appendRow([
      'Log_ID', 'DOCNO', 'Outlet_ID', 'Vendor_ID', 'Aktivitas', 'Status',
      'Metode_GPS', 'Ringkasan_Item', 'Catatan_Vendor', 'Foto_Execution_URL', 'Timestamp'
    ]);
  }
  return logSheet;
}

function buildRingkasanItemText_(ss, docNo) {
  try {
    const detSheet = ss.getSheets().find(s => s.getName().trim().toUpperCase() === 'DETAIL_ITEM_SPSD');
    if (!detSheet || detSheet.getLastRow() < 2) return '';
    const dVals = detSheet.getDataRange().getValues();
    const dHdr = dVals[0].map(h => String(h || '').trim());
    const docIdx = dHdr.indexOf('DOCNO') >= 0 ? dHdr.indexOf('DOCNO') : 1;
    const namaIdx = dHdr.indexOf('Nama_Item') >= 0 ? dHdr.indexOf('Nama_Item') : 4;
    const satIdx = dHdr.indexOf('Satuan') >= 0 ? dHdr.indexOf('Satuan') : 7;
    const ordIdx = dHdr.indexOf('Qty_Order') >= 0 ? dHdr.indexOf('Qty_Order') : 8;
    const pasIdx = dHdr.indexOf('Qty_Terpasang') >= 0 ? dHdr.indexOf('Qty_Terpasang') : 9;
    const confIdx = dHdr.indexOf('Qty_Konfirmasi');

    const parts = [];
    for (let r = 1; r < dVals.length; r++) {
      if (String(dVals[r][docIdx] || '').trim() !== String(docNo || '').trim()) continue;
      const nama = String(dVals[r][namaIdx] || '').trim();
      const sat = String(dVals[r][satIdx] || 'PCS').trim().toUpperCase();
      const qOrd = Number(dVals[r][ordIdx] || 0);
      const qAct = (confIdx >= 0 && dVals[r][confIdx] !== '') ? Number(dVals[r][confIdx]) : Number(dVals[r][pasIdx] || qOrd);
      if (sat === 'RUPIAH' || nama.toUpperCase().includes('FRESH MONEY')) {
        parts.push(nama + ': Rp ' + qAct.toLocaleString('id-ID'));
      } else {
        parts.push(nama + ' (' + qAct + '/' + qOrd + ' ' + sat + ')');
      }
    }
    return parts.join('; ');
  } catch (_) {
    return '';
  }
}

function searchDrivePhotosForLog_(aktivitas, actorId, docNo) {
  try {
    const found = [];
    const akt = String(aktivitas || 'EXECUTION').trim().toUpperCase();
    const cleanActor = String(actorId || '').trim().replace(/[^a-zA-Z0-9_-]/g, '');
    let datePart = '';
    const mDate = String(docNo || '').match(/-(\d{4})(\d{2})(\d{2})-/);
    if (mDate) datePart = mDate[3] + mDate[2] + mDate[1];

    const prefix = cleanActor ? (akt + '_' + cleanActor + '_') : (akt + '_');
    const files = DriveApp.searchFiles("title contains '" + prefix + "' and trashed = false");
    while (files.hasNext()) {
      const f = files.next();
      const fname = String(f.getName() || '');
      const mime = String(f.getMimeType() || '');
      if (mime.indexOf('image/') === 0 && (!datePart || fname.indexOf(datePart) !== -1 || fname.indexOf(docNo) !== -1)) {
        const u = 'https://drive.google.com/thumbnail?id=' + f.getId() + '&sz=w1200';
        if (found.indexOf(u) === -1) found.push(u);
      }
    }
    return found;
  } catch (_) {
    return [];
  }
}

function appendExecutionConfirmLog_(trxSheet, docNo, outletId, actorId, aktivitas, statusLabel, photoUrls, extraMeta) {
  const ss = (typeof getDB_ === 'function') ? getDB_() : (trxSheet ? trxSheet.getParent() : SpreadsheetApp.getActiveSpreadsheet());
  const logSheet = getOrCreateLogExecSheet_(ss);
  if (!logSheet) throw new Error('Gagal mengakses sheet Log_Execution_Confirm');

  const meta = extraMeta || {};
  const lastCol = Math.max(1, logSheet.getLastColumn());
  const headers = logSheet.getRange(1, 1, 1, lastCol).getValues()[0].map(h => String(h || '').trim());

  const normUrls = Array.isArray(photoUrls)
    ? photoUrls.map(normalizeDriveThumbUrl_).filter(Boolean)
    : String(photoUrls || '').split(/[\s,;|]+/).map(normalizeDriveThumbUrl_).filter(Boolean);
  const urlsStr = normUrls.join(', ');

  const ringkasan = String(meta.ringkasanItem || '').trim() || buildRingkasanItemText_(ss, docNo);
  const catatan = String(meta.catatan || '').trim();
  const gpsText = String(meta.metodeGps || '').trim() || 'GPS Browser Terverifikasi';
  const nextSeq = Math.max(1, logSheet.getLastRow());
  const logId = String(docNo || '').trim() + '-L' + nextSeq;

  const rowValues = headers.map(h => {
    const hl = h.toLowerCase().replace(/\s+/g, '_');
    if (hl === 'log_id' || hl === 'id_log') return logId;
    if (hl === 'docno' || hl === 'no_dokumen' || hl === 'no_spsd') return String(docNo || '').trim();
    if (hl === 'outlet_id' || hl === 'kode_outlet') return String(outletId || '').trim();
    if (hl === 'vendor_id' || hl === 'actor_id' || hl === 'user_id' || hl === 'pelaksana') return String(actorId || '').trim();
    if (hl === 'aktivitas' || hl === 'activity' || hl === 'tahap') return String(aktivitas || '').trim().toUpperCase();
    if (hl === 'status' || hl === 'status_alur') return String(statusLabel || '').trim();
    if (hl.includes('gps') || hl.includes('lokasi') || hl.includes('koordinat')) return gpsText;
    if (hl.includes('ringkasan') || hl.includes('item') || hl.includes('material')) return ringkasan;
    if (hl.includes('catatan') || hl.includes('note') || hl.includes('keterangan')) return catatan;
    if (hl.includes('foto') || hl.includes('photo') || hl.includes('url') || hl.includes('link') || hl.includes('bukti')) {
      const mNum = hl.match(/(\d+)$/);
      if (mNum) {
        const idxPhoto = Number(mNum[1]) - 1;
        return normUrls[idxPhoto] || '';
      }
      return urlsStr;
    }
    if (hl.includes('time') || hl.includes('tanggal') || hl.includes('tgl') || hl === 'created_at') return new Date();
    return '';
  });

  logSheet.appendRow(rowValues);
  SpreadsheetApp.flush();
}

function syncExistingLogsIfEmpty_() {
  try {
    const ss = (typeof getDB_ === 'function') ? getDB_() : SpreadsheetApp.getActiveSpreadsheet();
    if (!ss) return;
    const logSheet = getOrCreateLogExecSheet_(ss);
    const trxSheet = ss.getSheets().find(s => s.getName().trim().toUpperCase() === 'TRANSAKSI_SPSD');
    if (!logSheet || !trxSheet || trxSheet.getLastRow() < 2) return;

    const tVals = trxSheet.getDataRange().getValues();
    const tHdr = tVals[0].map(h => String(h || '').trim());
    const docIdx = tHdr.indexOf('DOCNO');
    const outIdx = tHdr.indexOf('Outlet_ID');
    const venIdx = tHdr.indexOf('Vendor_ID');
    const stIdx  = tHdr.indexOf('Status_Alur');
    const noteIdx = tHdr.findIndex(h => h.toLowerCase().includes('note') || h.toLowerCase().includes('catatan'));
    const fExecIdx = tHdr.findIndex(h => h.toLowerCase().includes('exec') && (h.toLowerCase().includes('foto') || h.toLowerCase().includes('url')));
    const fConfIdx = tHdr.findIndex(h => h.toLowerCase().includes('confirm') && (h.toLowerCase().includes('foto') || h.toLowerCase().includes('url')));

    const trxMap = {};
    for (let r = 1; r < tVals.length; r++) {
      const d = docIdx >= 0 ? String(tVals[r][docIdx] || '').trim() : '';
      if (!d) continue;
      trxMap[d] = {
        docNo: d,
        outId: outIdx >= 0 ? String(tVals[r][outIdx] || '').trim() : '',
        venId: venIdx >= 0 ? String(tVals[r][venIdx] || '').trim() : '',
        status: stIdx >= 0 ? String(tVals[r][stIdx] || '').trim().toUpperCase() : '',
        note: noteIdx >= 0 ? String(tVals[r][noteIdx] || '').trim() : '',
        execUrl: fExecIdx >= 0 ? String(tVals[r][fExecIdx] || '').trim() : '',
        confUrl: fConfIdx >= 0 ? String(tVals[r][fConfIdx] || '').trim() : ''
      };
    }

    // Jika log masih kosong, isi dari Transaksi_SPSD + Google Drive
    if (logSheet.getLastRow() <= 1) {
      Object.keys(trxMap).forEach(d => {
        const info = trxMap[d];
        if (info.status === 'MENUNGGU KONFIRMASI' || info.status === 'COMPLETED' || info.execUrl) {
          const urls = info.execUrl ? info.execUrl.split(/[\s,;|]+/) : searchDrivePhotosForLog_('EXECUTION', info.venId, d);
          appendExecutionConfirmLog_(trxSheet, d, info.outId, info.venId, 'EXECUTION', 'MENUNGGU KONFIRMASI', urls, {
            catatan: info.note
          });
        }
        if (info.status === 'COMPLETED' || info.confUrl) {
          const cUrls = info.confUrl ? info.confUrl.split(/[\s,;|]+/) : searchDrivePhotosForLog_('CONFIRMATION', '', d);
          appendExecutionConfirmLog_(trxSheet, d, info.outId, info.venId, 'CONFIRMATION', 'COMPLETED', cUrls, {
            catatan: info.note
          });
        }
      });
      return;
    }

    // Lengkapi baris log yang kolom Ringkasan_Item / Catatan_Vendor / Foto-nya masih kosong
    const lRange = logSheet.getDataRange();
    const lVals = lRange.getValues();
    const lHdr = lVals[0].map(h => String(h || '').trim());
    const lDocIdx = lHdr.findIndex(h => h.toLowerCase() === 'docno');
    const lAktIdx = lHdr.findIndex(h => h.toLowerCase().includes('aktivitas'));
    const lVenIdx = lHdr.findIndex(h => h.toLowerCase().includes('vendor') || h.toLowerCase().includes('actor'));
    const lItemIdx = lHdr.findIndex(h => h.toLowerCase().includes('ringkasan') || h.toLowerCase().includes('item'));
    const lCatIdx = lHdr.findIndex(h => h.toLowerCase().includes('catatan') || h.toLowerCase().includes('note'));
    const lFotoIdx = lHdr.findIndex(h => h.toLowerCase().includes('foto') || h.toLowerCase().includes('url') || h.toLowerCase().includes('link'));

    let dirty = false;
    for (let r = 1; r < lVals.length; r++) {
      const d = lDocIdx >= 0 ? String(lVals[r][lDocIdx] || '').trim() : '';
      if (!d || !trxMap[d]) continue;
      const akt = lAktIdx >= 0 ? String(lVals[r][lAktIdx] || 'EXECUTION').trim().toUpperCase() : 'EXECUTION';
      const actor = lVenIdx >= 0 ? String(lVals[r][lVenIdx] || trxMap[d].venId).trim() : trxMap[d].venId;

      if (lItemIdx >= 0 && !String(lVals[r][lItemIdx] || '').trim()) {
        const ringkasan = buildRingkasanItemText_(ss, d);
        if (ringkasan) { lVals[r][lItemIdx] = ringkasan; dirty = true; }
      }
      if (lCatIdx >= 0 && !String(lVals[r][lCatIdx] || '').trim() && trxMap[d].note) {
        lVals[r][lCatIdx] = trxMap[d].note;
        dirty = true;
      }
      if (lFotoIdx >= 0 && !String(lVals[r][lFotoIdx] || '').trim()) {
        let urls = akt.includes('CONFIRM')
          ? (trxMap[d].confUrl ? trxMap[d].confUrl.split(/[\s,;|]+/) : searchDrivePhotosForLog_('CONFIRMATION', actor, d))
          : (trxMap[d].execUrl ? trxMap[d].execUrl.split(/[\s,;|]+/) : searchDrivePhotosForLog_('EXECUTION', actor, d));
        const joined = urls.map(normalizeDriveThumbUrl_).filter(Boolean).join(', ');
        if (joined) { lVals[r][lFotoIdx] = joined; dirty = true; }
      }
    }
    if (dirty) {
      lRange.setValues(lVals);
      SpreadsheetApp.flush();
    }
  } catch (e) {
    Logger.log('syncExistingLogsIfEmpty_ error: ' + e);
  }
}

function normalizeDriveThumbUrl_(rawUrl) {
  const s = String(rawUrl || '').trim();
  if (!s) return '';
  const mId = s.match(/[?&]id=([a-zA-Z0-9_-]+)/) || s.match(/\/d\/([a-zA-Z0-9_-]+)/);
  if (mId && mId[1]) {
    return 'https://drive.google.com/thumbnail?id=' + mId[1] + '&sz=w1200';
  }
  return s;
}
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

  const ss = SpreadsheetApp.openById(getProp_('DB_SPREADSHEET_ID'));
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
  const ss = SpreadsheetApp.openById(getProp_('DB_SPREADSHEET_ID'));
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
  const ss = SpreadsheetApp.openById(getProp_('DB_SPREADSHEET_ID'));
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
  const ss = SpreadsheetApp.openById(getProp_('DB_SPREADSHEET_ID'));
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

function migrateDatabaseV2(user, data) {
  const ss = SpreadsheetApp.openById(getProp_('DB_SPREADSHEET_ID'));
  const log = [];

  // A. Master_User_Internal: Ubah HO -> MASTER_HO
  const shUser = ss.getSheetByName('Master_User_Internal');
  if (shUser && shUser.getLastRow() > 1) {
    const uVals = shUser.getDataRange().getValues();
    const uHeaders = uVals[0].map(h => String(h).trim());
    const colRole = uHeaders.indexOf('Role_Internal');
    let updatedUsers = 0;
    if (colRole !== -1) {
      for (let r = 1; r < uVals.length; r++) {
        const curRole = String(uVals[r][colRole] || '').trim().toUpperCase();
        if (curRole === 'HO' || curRole === 'ADMIN_HO' || curRole === 'SUPER_ADMIN') {
          shUser.getRange(r + 1, colRole + 1).setValue('MASTER_HO');
          updatedUsers++;
        }
      }
    }
    log.push('Master_User_Internal: ' + updatedUsers + ' akun diubah menjadi MASTER_HO');
  }

  // B. Master_Outlet: Tambah Status_Outlet, perbaiki koordinat GPS, pecah Foto_1..10, hapus baris kosong
  const shOut = ss.getSheetByName('Master_Outlet');
  if (shOut && shOut.getLastRow() > 1) {
    const raw = shOut.getDataRange().getValues();
    const oldH = raw[0].map(h => String(h).trim());
    const idxMap = {};
    oldH.forEach((h, i) => { if (h) idxMap[h] = i; });

    const photoCols = Array.from({ length: 10 }, (_, i) => 'Foto_' + (i + 1));
    const newHeaders = [
      'Outlet_ID', 'Nama_Outlet', 'Tipe_Outlet', 'Provinsi', 'Kab_Kota',
      'Kecamatan', 'Kelurahan', 'Alamat_Lengkap', 'PIC_Name', 'Contact_Person',
      'Latitude', 'Longitude', 'Status_Outlet', 'NFPM_ID', 'GRFPM_ID',
      'RFPM_ID', 'ASPS_ID', 'Created_At', 'Foto_Outlet_URL'
    ].concat(photoCols);

    const fixCoord = (val, maxAbs) => {
      if (val === '' || val === null || val === undefined) return '';
      let num = Number(val);
      if (isNaN(num)) return val;
      while (Math.abs(num) > maxAbs) num /= 10;
      return Number(num.toFixed(6));
    };

    const newRows = [newHeaders];
    for (let r = 1; r < raw.length; r++) {
      const oid = String(raw[r][idxMap['Outlet_ID']] || '').trim();
      if (!oid) continue;
      const getV = (k) => (idxMap[k] !== undefined ? raw[r][idxMap[k]] : '');
      const rawUrl = String(getV('Foto_Outlet_URL') || '').trim();
      const urls = rawUrl ? rawUrl.split('|').map(u => u.trim()).filter(Boolean) : [];
      const fotos = Array.from({ length: 10 }, (_, i) => String(getV('Foto_' + (i + 1)) || urls[i] || '').trim());

      newRows.push([
        oid,
        String(getV('Nama_Outlet') || '').trim().toUpperCase(),
        String(getV('Tipe_Outlet') || '').trim().toUpperCase(),
        String(getV('Provinsi') || '').trim().toUpperCase(),
        String(getV('Kab_Kota') || '').trim().toUpperCase(),
        String(getV('Kecamatan') || '').trim().toUpperCase(),
        String(getV('Kelurahan') || '').trim().toUpperCase(),
        String(getV('Alamat_Lengkap') || '').trim(),
        String(getV('PIC_Name') || '').trim(),
        String(getV('Contact_Person') || '').trim(),
        fixCoord(getV('Latitude'), 90),
        fixCoord(getV('Longitude'), 180),
        String(getV('Status_Outlet') || 'ACTIVE').trim().toUpperCase(),
        String(getV('NFPM_ID') || '').trim(),
        String(getV('GRFPM_ID') || '').trim(),
        String(getV('RFPM_ID') || '').trim(),
        String(getV('ASPS_ID') || '').trim(),
        getV('Created_At') || '',
        rawUrl
      ].concat(fotos));
    }
    shOut.clearContents();
    shOut.getRange(1, 1, newRows.length, newHeaders.length).setValues(newRows);
    log.push('Master_Outlet: ' + (newRows.length - 1) + ' outlet dirapikan & 10 kolom foto aktif');
  }

  // C. Transaksi_SPSD: Seragamkan Status_Alur & migrasi Foto_1..10
  const shTrx = ss.getSheetByName('Transaksi_SPSD');
  if (shTrx && shTrx.getLastRow() > 1) {
    const raw = shTrx.getDataRange().getValues();
    const oldH = raw[0].map(h => String(h).trim());
    const idxMap = {};
    oldH.forEach((h, i) => { if (h) idxMap[h] = i; });

    const photoCols = Array.from({ length: 10 }, (_, i) => 'Foto_' + (i + 1));
    const newHeaders = [
      'DOCNO', 'Outlet_ID', 'Brand', 'Jenis_Program', 'Branding_Type',
      'Take_Over', 'Blocking_Type', 'Contract_Start', 'Contract_End', 'Omzet_Target',
      'Status_Dealing', 'Alasan_Non_Dealing', 'Vendor_ID', 'No_Action_Proposal', 'AP_Start',
      'AP_Finish', 'Value_AP', 'Status_Alur', 'Catatan_Admin', 'Note_Dealing',
      'NFPM_ID', 'GRFPM_ID', 'RFPM_ID', 'ASPS_ID', 'Verified_By',
      'Verified_At', 'Created_At'
    ].concat(photoCols);

    const newRows = [newHeaders];
    for (let r = 1; r < raw.length; r++) {
      const getV = (k) => (idxMap[k] !== undefined ? raw[r][idxMap[k]] : '');
      const docno = String(getV('DOCNO') || '').trim();
      if (!docno) continue;

      let stAlur = String(getV('Status_Alur') || 'MENUNGGU MAPPING AP').trim().toUpperCase();
      if (stAlur === 'MENUNGGU VERIFIKASI') stAlur = 'MENUNGGU MAPPING AP';

      let fotos = [];
      for (let i = 1; i <= 10; i++) {
        const fv = String(getV('Foto_' + i) || '').trim();
        if (fv) fotos.push(fv);
      }
      if (fotos.length === 0) {
        const fallback = String(getV('Foto_Dealing_URL') || getV('Foto_Awal_Dealing_URL') || '').trim();
        if (fallback) fotos = fallback.split('|').map(u => u.trim()).filter(Boolean);
      }
      const paddedFotos = Array.from({ length: 10 }, (_, i) => fotos[i] || '');

      newRows.push([
        docno,
        String(getV('Outlet_ID') || '').trim(),
        String(getV('Brand') || '').trim().toUpperCase(),
        String(getV('Jenis_Program') || '').trim().toUpperCase(),
        String(getV('Branding_Type') || 'NEW BRANDING').trim().toUpperCase(),
        String(getV('Take_Over') || 'TIDAK').trim().toUpperCase(),
        String(getV('Blocking_Type') || 'BLOCKING').trim().toUpperCase(),
        getV('Contract_Start') || '',
        getV('Contract_End') || '',
        Number(getV('Omzet_Target')) || 0,
        String(getV('Status_Dealing') || 'DEALING').trim().toUpperCase(),
        String(getV('Alasan_Non_Dealing') || '').trim(),
        String(getV('Vendor_ID') || '').trim(),
        String(getV('No_Action_Proposal') || '').trim().toUpperCase(),
        getV('AP_Start') || '',
        getV('AP_Finish') || '',
        Number(getV('Value_AP')) || 0,
        stAlur,
        String(getV('Catatan_Admin') || getV('Catatan_Admin_RFPM') || '').trim(),
        String(getV('Note_Dealing') || '').trim(),
        String(getV('NFPM_ID') || '').trim(),
        String(getV('GRFPM_ID') || '').trim(),
        String(getV('RFPM_ID') || '').trim(),
        String(getV('ASPS_ID') || '').trim(),
        String(getV('Verified_By') || '').trim(),
        getV('Verified_At') || '',
        getV('Created_At') || ''
      ].concat(paddedFotos));
    }
    shTrx.clearContents();
    shTrx.getRange(1, 1, newRows.length, newHeaders.length).setValues(newRows);
    log.push('Transaksi_SPSD: ' + (newRows.length - 1) + ' dokumen dimigrasi ke struktur V2');
  }

  // D. Log_Execution_Confirm: Perluas 10 kolom foto Exec & 10 kolom foto Confirm
  const shLog = ss.getSheetByName('Log_Execution_Confirm');
  if (shLog) {
    const execCols = Array.from({ length: 10 }, (_, i) => 'Foto_Exec_' + (i + 1));
    const confCols = Array.from({ length: 10 }, (_, i) => 'Foto_Confirm_' + (i + 1));
    const logHeaders = [
      'Log_ID', 'DOCNO', 'Kunjungan_Ke', 'Vendor_ID', 'Waktu_CheckIn',
      'Jarak_GPS_Exec_Meter', 'Status_Lokasi_Exec', 'Metode_GPS', 'Ringkasan_Item',
      'Catatan_Vendor', 'Waktu_Submit_Vendor', 'Status_Confirm',
      'Jarak_GPS_Confirm_Meter', 'Status_Lokasi_Confirm', 'Catatan_Internal',
      'Confirmed_By', 'Waktu_Confirmation'
    ].concat(execCols).concat(confCols);
    if (shLog.getLastRow() <= 1) {
      shLog.clearContents();
      shLog.getRange(1, 1, 1, logHeaders.length).setValues([logHeaders]);
      log.push('Log_Execution_Confirm: Header diperbarui dengan 20 slot foto terpisah');
    }
  }

  return { success: true, summary: log };
}






function getDashboardData(user) {
  syncExistingLogsIfEmpty_();
  const ss = SpreadsheetApp.openById(getProp_('DB_SPREADSHEET_ID'));
  const shTrx = ss.getSheetByName('Transaksi_SPSD');
  if (!shTrx || shTrx.getLastRow() <= 1) return { success: true, transaksi: [] };

  // Peta rincian item per DOCNO dari Detail_Item
      // Kumpulkan foto khusus tahap EXECUTION dari Log_Execution_Confirm agar terpisah dari foto DEALING
    const execPhotosByDoc = {};
    try {
      const logRows = readAll_(SHEETS.LOG_EXEC);
      logRows.forEach(lg => {
        const dNo = String(lg.DOCNO || '').trim();
        if (!dNo) return;
        if (!execPhotosByDoc[dNo]) execPhotosByDoc[dNo] = [];
        Object.keys(lg).forEach(k => {
          const kl = k.toLowerCase();
          const v = String(lg[k] || '').trim();
          if ((kl.includes('foto') || kl.includes('photo') || kl.includes('url')) && v.indexOf('http') !== -1) {
            v.split(/[\s,;|]+/).forEach(u => {
              if (u.indexOf('http') === 0 && execPhotosByDoc[dNo].indexOf(u) === -1) {
                execPhotosByDoc[dNo].push(u);
              }
            });
          }
        });
      });
    } catch (_) {}
    const itemsByDoc = {};
  try {
    const shDet = getSheet_(SHEETS.DETAIL_ITEM);
    if (shDet && shDet.getLastRow() > 1) {
      const dVals = shDet.getDataRange().getValues();
      const dHeaders = dVals[0].map(h => String(h).trim());
      for (let r = 1; r < dVals.length; r++) {
        const dObj = {
          Line_ID: dVals[r][0],
          DOCNO: dVals[r][1],
          Kategori: dVals[r][2],
          Nama_Item: dVals[r][3],
          Dimensi_L: dVals[r][4],
          Dimensi_W: dVals[r][5],
          Dimensi_H: dVals[r][6],
          Satuan: dVals[r][7],
          Qty_Order: dVals[r][8],
          Qty_Terpasang: dVals[r][9],
          Qty_Pending: dVals[r][10],
          Qty_Sisa: dVals[r][11]
        };
        dHeaders.forEach((h, idx) => { if (h && dVals[r][idx] !== '') dObj[h] = dVals[r][idx]; });
        const dNo = String(dObj.DOCNO || '').trim();
        if (!dNo) continue;
        if (!itemsByDoc[dNo]) itemsByDoc[dNo] = [];
        itemsByDoc[dNo].push(dObj);
      }
    }
  } catch (_) {}

  // Peta data Master_Outlet untuk melengkapi nama/alamat/koordinat outlet di kartu transaksi
  const outletMap = {};
  const shOut = ss.getSheetByName('Master_Outlet');
  if (shOut && shOut.getLastRow() > 1) {
    const oVals = shOut.getDataRange().getValues();
    const oHeaders = oVals[0].map(h => String(h).trim());
    for (let r = 1; r < oVals.length; r++) {
      const oid = String(oVals[r][0] || '').trim();
      if (!oid) continue;
      const oObj = {};
      oHeaders.forEach((h, idx) => { if (h) oObj[h] = oVals[r][idx]; });
      outletMap[oid] = oObj;
    }
  }

  const u = user || {};
  const role = String(u.role || u.Role_Internal || '').trim().toUpperCase();
  const uid = String(u.userId || u.id || u.User_ID || u.Vendor_ID || '').trim();

  const vals = shTrx.getDataRange().getValues();
  const headers = vals[0].map(h => String(h).trim());
  const list = [];

  for (let r = 1; r < vals.length; r++) {
    const row = {};
    headers.forEach((h, idx) => {
      if (!h) return;
      const v = vals[r][idx];
      row[h] = (v instanceof Date) ? Utilities.formatDate(v, Session.getScriptTimeZone(), 'yyyy-MM-dd') : v;
    });

    const docno = String(row.DOCNO || '').trim();
    if (!docno) continue;

    // Filter visibilitas sesuai scope jabatan
    if (role === 'ASPS' && uid && String(row.ASPS_ID || '').trim() !== uid) continue;
    if (role === 'RFPM' && uid && String(row.RFPM_ID || '').trim() !== uid) continue;
    if (role === 'GRFPM' && uid && String(row.GRFPM_ID || '').trim() !== uid) continue;
    if (role === 'VENDOR' && uid && String(row.Vendor_ID || '').trim() !== uid) continue;

    // Gabungkan info outlet & array foto V2 (Foto_1..Foto_10)
    const out = outletMap[String(row.Outlet_ID || '').trim()] || {};
    row.Nama_Outlet = row.Nama_Outlet || out.Nama_Outlet || '';
    row.Tipe_Outlet = row.Tipe_Outlet || out.Tipe_Outlet || '';
    row.Provinsi = row.Provinsi || out.Provinsi || '';
    row.Kab_Kota = row.Kab_Kota || out.Kab_Kota || '';
    row.Kecamatan = row.Kecamatan || out.Kecamatan || '';
    row.Kelurahan = row.Kelurahan || out.Kelurahan || '';
    row.Alamat_Lengkap = row.Alamat_Lengkap || out.Alamat_Lengkap || '';
    row.Latitude = row.Latitude || out.Latitude || '';
    row.Longitude = row.Longitude || out.Longitude || '';

    const fotos = [];
    for (let i = 1; i <= 10; i++) {
      const fUrl = String(row['Foto_' + i] || '').trim();
      if (fUrl) fotos.push(fUrl);
    }
    row.fotos = fotos;
    row.items = itemsByDoc[docno] || [];
    if (!row.Foto_Dealing_URL && fotos.length > 0) {
      row.Foto_Dealing_URL = fotos.join(' | ');
    }

    list.push(row);
  }

  return { success: true, transaksi: list };
}

function submitVendorExecution(sessionUser, payload) {
  const docNo = String(payload.docNo || '').trim();
  if (!docNo) throw new Error('Nomor dokumen SPSD tidak valid.');
  const trxSheet = getSheet_(SHEETS.TRANSAKSI);
  const data = trxSheet.getDataRange().getValues();
  const headers = data[0].map(h => String(h).trim());
  const docIdx = headers.indexOf('DOCNO');
  const stIdx = headers.indexOf('Status_Alur');

  let rowFound = -1;
  for (let i = 1; i < data.length; i++) {
    if (String(data[i][docIdx]).trim() === docNo) {
      rowFound = i + 1;
      break;
    }
  }
  if (rowFound === -1) throw new Error('Dokumen tidak ditemukan: ' + docNo);

  const photoUrls = saveActivityPhotos_('EXECUTION', sessionUser.userId, payload.photos || []);
    // Simpan URL foto ke Transaksi_SPSD & catat ke Log_Execution_Confirm
  try {
    let fExecIdx = headers.indexOf('Foto_Execution_URL');
    if (fExecIdx === -1) {
      fExecIdx = headers.length;
      trxSheet.getRange(1, fExecIdx + 1).setValue('Foto_Execution_URL');
    }
    const _urlsStr = Array.isArray(photoUrls) ? photoUrls.join(', ') : String(photoUrls || '');
    if (_urlsStr) trxSheet.getRange(rowFound, fExecIdx + 1).setValue(_urlsStr);
  } catch (_) {}
  const _outCode = String((payload && (payload.outletId || payload.Outlet_ID)) || (data[rowFound - 1][headers.indexOf('Outlet_ID')] || '')).trim();
  const _venId   = String((sessionUser && (sessionUser.userId || sessionUser.id || sessionUser.name)) || '').trim();
  const realisasi = Array.isArray(payload.realisasiItems) ? payload.realisasiItems : [];
  const _gpsExec = (payload && payload.lat && payload.lng) ? ('GPS: ' + Number(payload.lat).toFixed(6) + ', ' + Number(payload.lng).toFixed(6)) : 'GPS Browser Terverifikasi';
  const _ringkasanExec = realisasi.map(x => (x.namaItem || x.lineId || 'Item') + ': ' + (x.qtyPasang || 0)).join('; ');
  appendExecutionConfirmLog_(trxSheet, docNo, _outCode, _venId, 'EXECUTION', 'MENUNGGU KONFIRMASI', photoUrls, {
    metodeGps: _gpsExec,
    ringkasanItem: _ringkasanExec,
    catatan: String((payload && payload.catatanVendor) || '').trim()
  });

  // Update qty terpasang & sisa di sheet Detail_Item sesuai input realisasi vendor
  
  if (realisasi.length > 0) {
    try {
      const detSheet = getSheet_(SHEETS.DETAIL_ITEM);
      const dVals = detSheet.getDataRange().getValues();
      const dHead = dVals[0].map(h => String(h).trim());
      const lineIdx = dHead.indexOf('Line_ID') >= 0 ? dHead.indexOf('Line_ID') : 0;
      const docColIdx = dHead.indexOf('DOCNO') >= 0 ? dHead.indexOf('DOCNO') : 1;
      const orderIdx = dHead.indexOf('Qty_Order') >= 0 ? dHead.indexOf('Qty_Order') : 8;
      const pasangIdx = dHead.indexOf('Qty_Terpasang') >= 0 ? dHead.indexOf('Qty_Terpasang') : 9;
      const sisaIdx = dHead.indexOf('Qty_Sisa') >= 0 ? dHead.indexOf('Qty_Sisa') : 11;

      for (let r = 1; r < dVals.length; r++) {
        if (String(dVals[r][docColIdx]).trim() !== docNo) continue;
        const lId = String(dVals[r][lineIdx]).trim();
        const match = realisasi.find(x => String(x.lineId || '').trim() === lId);
        if (match) {
          const qtyOrd = Number(dVals[r][orderIdx]) || 0;
          const prevPasang = Number(dVals[r][pasangIdx]) || 0;
          const addPasang = Number(match.qtyPasang) || 0;
          const totalPasang = prevPasang + addPasang;
          const sisa = Math.max(0, qtyOrd - totalPasang);
          detSheet.getRange(r + 1, pasangIdx + 1).setValue(totalPasang);
          detSheet.getRange(r + 1, sisaIdx + 1).setValue(sisa);
        }
      }
    } catch (_) {}
  }

  trxSheet.getRange(rowFound, stIdx + 1).setValue('MENUNGGU KONFIRMASI');
  return { success: true, docNo: docNo, status: 'MENUNGGU KONFIRMASI', photos: photoUrls };
}

function confirmExecutionInternal(sessionUser, payload) {
  const docNo = String(payload.docNo || '').trim();
  if (!docNo) throw new Error('Nomor dokumen SPSD tidak valid.');
  const trxSheet = getSheet_(SHEETS.TRANSAKSI);
  const data = trxSheet.getDataRange().getValues();
  const headers = data[0].map(h => String(h).trim());
  const docIdx = headers.indexOf('DOCNO');
  const stIdx = headers.indexOf('Status_Alur');
  const outIdx = headers.indexOf('Outlet_ID');

  let rowFound = -1;
  for (let i = 1; i < data.length; i++) {
    if (String(data[i][docIdx]).trim() === docNo) {
      rowFound = i + 1;
      break;
    }
  }
  if (rowFound === -1) throw new Error('Dokumen tidak ditemukan: ' + docNo);

  const nextStatus = payload.approved ? 'COMPLETED' : 'READY EXECUTION';
  const confPhotoUrls = (payload.photos && payload.photos.length)
    ? saveActivityPhotos_('CONFIRMATION', sessionUser.userId, payload.photos)
    : [];

  // Simpan juga URL foto konfirmasi ke kolom Foto_Confirmation_URL di Transaksi_SPSD
  if (confPhotoUrls.length > 0) {
    let fConfIdx = headers.indexOf('Foto_Confirmation_URL');
    if (fConfIdx === -1) {
      fConfIdx = headers.length;
      trxSheet.getRange(1, fConfIdx + 1).setValue('Foto_Confirmation_URL');
    }
    const prevVal = String(trxSheet.getRange(rowFound, fConfIdx + 1).getValue() || '').trim();
    const mergedUrls = prevVal ? (prevVal + ', ' + confPhotoUrls.join(', ')) : confPhotoUrls.join(', ');
    trxSheet.getRange(rowFound, fConfIdx + 1).setValue(mergedUrls);
  }

  // Perbarui realisasi aktual berdasarkan hasil verifikasi lapangan FPS di Detail_Item_SPSD
  const confirmedItems = Array.isArray(payload.confirmedItems) ? payload.confirmedItems : [];
  if (payload.approved && confirmedItems.length > 0) {
    try {
      const detSheet = getSheet_(SHEETS.DETAIL_ITEM);
      const dVals = detSheet.getDataRange().getValues();
      const dHead = dVals[0].map(h => String(h || '').trim());
      const lineIdx = dHead.indexOf('Line_ID') >= 0 ? dHead.indexOf('Line_ID') : 0;
      const docColIdx = dHead.indexOf('DOCNO') >= 0 ? dHead.indexOf('DOCNO') : 1;
      const orderIdx = dHead.indexOf('Qty_Order') >= 0 ? dHead.indexOf('Qty_Order') : 8;
      const pasangIdx = dHead.indexOf('Qty_Terpasang') >= 0 ? dHead.indexOf('Qty_Terpasang') : 9;
      const sisaIdx = dHead.indexOf('Qty_Sisa') >= 0 ? dHead.indexOf('Qty_Sisa') : 11;

      let confColIdx = dHead.indexOf('Qty_Konfirmasi');
      if (confColIdx === -1) {
        confColIdx = dHead.length;
        detSheet.getRange(1, confColIdx + 1).setValue('Qty_Konfirmasi');
      }

      let docRowCounter = 0;
      for (let r = 1; r < dVals.length; r++) {
        if (String(dVals[r][docColIdx]).trim() !== docNo) continue;
        const lId = String(dVals[r][lineIdx]).trim();
        const match = confirmedItems.find(x => String(x.lineId || '').trim() === lId) || confirmedItems[docRowCounter];
        docRowCounter++;
        if (match && match.qtyConfirm !== undefined && match.qtyConfirm !== '') {
          const qOrder = Number(dVals[r][orderIdx] || 0);
          const qConf = Math.max(0, Number(match.qtyConfirm || 0));
          const qSisa = Math.max(0, qOrder - qConf);
          detSheet.getRange(r + 1, pasangIdx + 1).setValue(qConf);
          detSheet.getRange(r + 1, confColIdx + 1).setValue(qConf);
          if (sisaIdx >= 0) detSheet.getRange(r + 1, sisaIdx + 1).setValue(qSisa);
        }
      }
    } catch (_) {}
  }

  trxSheet.getRange(rowFound, stIdx + 1).setValue(nextStatus);

  const outCode = outIdx >= 0 ? String(data[rowFound - 1][outIdx] || '').trim() : '';
  const actorId = String((sessionUser && (sessionUser.userId || sessionUser.id || sessionUser.name)) || '').trim();
  const statusDesc = nextStatus + (payload.note ? ' - ' + String(payload.note).trim() : '');
  const _ringkasanConf = confirmedItems.map(x => (x.namaItem || x.lineId || 'Item') + ': ' + (x.qtyConfirm ?? 0)).join('; ');
  appendExecutionConfirmLog_(trxSheet, docNo, outCode, actorId, 'CONFIRMATION', nextStatus, confPhotoUrls, {
    metodeGps: 'Verifikasi Lapangan FPS',
    ringkasanItem: _ringkasanConf,
    catatan: String(payload.note || '').trim()
  });

  return { success: true, docNo: docNo, status: nextStatus, photoUrls: confPhotoUrls };
}
function getVendorExecutionPhotos(user, data) {
  const targetDoc = String((data && (data.docNo || data.DOCNO)) || (user && (user.docNo || user.DOCNO)) || '').trim().toUpperCase();
  if (!targetDoc) return { success: true, photos: [], dealingPhotos: [], executionPhotos: [], confirmationPhotos: [], statusAlur: '' };

  const dealUrls = [];
  const execUrls = [];
  const confUrls = [];
  const pushDeal = (val) => {
    String(val || '').split(/[\s,;|]+/).forEach(u => {
      const norm = normalizeDriveThumbUrl_(u);
      if (norm.indexOf('http') === 0 && dealUrls.indexOf(norm) === -1) dealUrls.push(norm);
    });
  };
  const pushExec = (val) => {
    String(val || '').split(/[\s,;|]+/).forEach(u => {
      const norm = normalizeDriveThumbUrl_(u);
      if (norm.indexOf('http') === 0 && execUrls.indexOf(norm) === -1) execUrls.push(norm);
    });
  };
  const pushConf = (val) => {
    String(val || '').split(/[\s,;|]+/).forEach(u => {
      const norm = normalizeDriveThumbUrl_(u);
      if (norm.indexOf('http') === 0 && confUrls.indexOf(norm) === -1) confUrls.push(norm);
    });
  };

  const trxSheet = getSheet_(SHEETS.TRANSAKSI);
  const ss = (typeof getDB_ === 'function') ? getDB_() : (trxSheet ? trxSheet.getParent() : SpreadsheetApp.getActiveSpreadsheet());
  let statusAlur = '';
  let venId = '';

  // 1. Cek sheet Transaksi_SPSD untuk status & kolom foto langsung
  if (trxSheet && trxSheet.getLastRow() > 1) {
    const tVals = trxSheet.getDataRange().getValues();
    const tHdr = tVals[0].map(h => String(h || '').trim());
    const docIdx = Math.max(0, tHdr.findIndex(h => h.toUpperCase() === 'DOCNO'));
    const stIdx = tHdr.findIndex(h => h === 'Status_Alur');
    const vIdx = tHdr.findIndex(h => h === 'Vendor_ID');
    for (let r = 1; r < tVals.length; r++) {
      if (String(tVals[r][docIdx] || '').trim().toUpperCase() === targetDoc) {
        if (stIdx >= 0) statusAlur = String(tVals[r][stIdx] || '').trim().toUpperCase();
        if (vIdx >= 0) venId = String(tVals[r][vIdx] || '').trim().replace(/[^a-zA-Z0-9_-]/g, '');
        tHdr.forEach((h, cIdx) => {
          const hl = h.toLowerCase();
          if ((hl.includes('confirm') || hl.includes('konfirm')) && (hl.includes('foto') || hl.includes('url'))) {
            pushConf(tVals[r][cIdx]);
          } else if ((hl.includes('exec') || hl.includes('pasang') || hl.includes('bukti')) && (hl.includes('foto') || hl.includes('url')) && !hl.includes('dealing')) {
            pushExec(tVals[r][cIdx]);
          }
        });
        break;
      }
    }
  }

  // 2. Baca sheet Log_Execution_Confirm & pisahkan berdasarkan kolom Aktivitas (EXECUTION vs CONFIRMATION)
  const logName = (typeof SHEETS !== 'undefined' && SHEETS.LOG_EXEC) ? SHEETS.LOG_EXEC : 'Log_Execution_Confirm';
  const logSheet = ss ? (ss.getSheetByName(logName) || ss.getSheetByName('Log_Execution_Confirm')) : null;
  if (logSheet && logSheet.getLastRow() > 1) {
    const lVals = logSheet.getDataRange().getValues();
    const lHdr = lVals[0].map(h => String(h || '').trim().toLowerCase());
    const aktIdx = lHdr.findIndex(h => h.includes('aktivitas'));
    for (let r = 1; r < lVals.length; r++) {
      const rowStr = lVals[r].map(c => String(c || '').trim());
      const matchDoc = rowStr.some(cell => {
        const up = cell.toUpperCase();
        return up === targetDoc || up.indexOf(targetDoc + '-L') === 0 || up.indexOf(targetDoc) !== -1;
      });
      if (!matchDoc) continue;
      const aktVal = aktIdx >= 0 ? String(lVals[r][aktIdx] || '').trim().toUpperCase() : '';
      rowStr.forEach((cell, cIdx) => {
        const hName = lHdr[cIdx] || '';
        if (cell.indexOf('http') !== -1 && !hName.includes('dealing')) {
          if (aktVal.includes('CONFIRM') || aktVal.includes('KONFIRM') || hName.includes('confirm') || hName.includes('konfirm')) {
            pushConf(cell);
          } else {
            pushExec(cell);
          }
        }
      });
    }
  }

  // 3. Cadangan Drive untuk EXECUTION jika belum tercatat
  if (execUrls.length === 0) {
    try {
      let datePart = '';
      const mDate = targetDoc.match(/-(\d{4})(\d{2})(\d{2})-/);
      if (mDate) datePart = mDate[3] + mDate[2] + mDate[1];
      const prefix = venId ? ('EXECUTION_' + venId + '_') : 'EXECUTION_';
      const files = DriveApp.searchFiles("title contains '" + prefix + "' and trashed = false");
      while (files.hasNext()) {
        const f = files.next();
        const fname = String(f.getName() || '');
        const mime = String(f.getMimeType() || '');
        if (mime.indexOf('image/') === 0 && (!datePart || fname.indexOf(datePart) !== -1 || fname.indexOf(targetDoc) !== -1)) {
          pushExec('https://drive.google.com/thumbnail?id=' + f.getId() + '&sz=w1200');
        }
      }
    } catch (_) {}
  }

  return {
    success: true,
    statusAlur: statusAlur,
    photos: execUrls,
    executionPhotos: execUrls,
    confirmationPhotos: confUrls
  };
}
function backfillMissingExecutionLogs_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const trxSheet = ss.getSheetByName('Transaksi_SPSD') || (typeof SHEETS !== 'undefined' && SHEETS.TRANSAKSI ? ss.getSheetByName(SHEETS.TRANSAKSI) : null);
  if (!trxSheet || trxSheet.getLastRow() < 2) return;

  const logSheetName = (typeof SHEETS !== 'undefined' && SHEETS.LOG_EXEC) ? SHEETS.LOG_EXEC : 'Log_Execution_Confirm';
  let logSheet = ss.getSheetByName(logSheetName) || ss.getSheetByName('Log_Execution_Confirm');
  if (!logSheet) {
    logSheet = ss.insertSheet('Log_Execution_Confirm');
    logSheet.appendRow(['Log_ID', 'DOCNO', 'Outlet_ID', 'Vendor_ID', 'Aktivitas', 'Status', 'Foto_Execution_URL', 'Timestamp']);
  }

  const existingDocs = {};
  if (logSheet.getLastRow() > 1) {
    const lVals = logSheet.getDataRange().getValues();
    for (let r = 1; r < lVals.length; r++) {
      const d = String(lVals[r][1] || lVals[r][0] || '').replace(/-L\d+$/i, '').trim().toUpperCase();
      if (d) existingDocs[d] = true;
    }
  }

  const tVals = trxSheet.getDataRange().getValues();
  const hdr = tVals[0].map(h => String(h || '').trim());
  const docIdx = Math.max(0, hdr.indexOf('DOCNO'));
  const outIdx = hdr.indexOf('Outlet_ID');
  const venIdx = hdr.indexOf('Vendor_ID');
  const stIdx  = hdr.indexOf('Status_Alur');

  for (let r = 1; r < tVals.length; r++) {
    const docNo = String(tVals[r][docIdx] || '').trim();
    const status = stIdx >= 0 ? String(tVals[r][stIdx] || '').trim().toUpperCase() : '';
    if (!docNo || existingDocs[docNo.toUpperCase()]) continue;
    if (status.includes('KONFIRMASI') || status.includes('EKSEKUSI') || status.includes('SELESAI')) {
      const foundUrls = [];
      try {
        const files = DriveApp.searchFiles("title contains 'EXECUTION' and trashed = false");
        while (files.hasNext()) {
          const f = files.next();
          const title = String(f.getName() || '');
          const mime = String(f.getMimeType() || '');
          if (mime.indexOf('image/') === 0 && (title.indexOf(docNo) !== -1 || title.indexOf(String(tVals[r][venIdx] || '')) !== -1)) {
            foundUrls.push('https://drive.google.com/uc?export=view&id=' + f.getId());
          }
        }
      } catch (_) {}

      logSheet.appendRow([
        docNo + '-L' + logSheet.getLastRow(),
        docNo,
        outIdx >= 0 ? String(tVals[r][outIdx] || '').trim() : '',
        venIdx >= 0 ? String(tVals[r][venIdx] || '').trim() : '',
        'EXECUTION',
        status,
        foundUrls.join(', '),
        new Date()
      ]);
      existingDocs[docNo.toUpperCase()] = true;
    }
  }
}










