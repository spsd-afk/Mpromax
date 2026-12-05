/**
 * 01_Config_Drive.gs
 * Konfigurasi Database & Penyimpanan Foto MPromax (10 Kolom Foto Terpisah)
 */

const SHEETS = {
  USER_INTERNAL: 'Master_User_Internal',
  VENDOR: 'Master_Vendor',
  BRAND: 'Master_Brand',
  PROGRAM: 'Master_Program',
  TIPE_OUTLET: 'Master_Tipe_Outlet',
  MATERIAL: 'Master_Material_Branding',
  KOMPENSASI: 'Master_Kompensasi',
  OUTLET: 'Master_Outlet',
  TRANSAKSI: 'Transaksi_SPSD',
  DETAIL_ITEM: 'Detail_Item_SPSD',
  LOG_EXEC: 'Log_Execution_Confirm'
};

function getProp_(key) {
  const k = String(key || '').trim();
  // Jika key sudah berupa ID Google Drive/Spreadsheet langsung (bukan nama variabel UPPER_CASE), kembalikan langsung
  if (k.length >= 25 && !/^[A-Z0-9_]+$/.test(k)) {
    return k;
  }
  const val = PropertiesService.getScriptProperties().getProperty(k);
  if (!val) {
    // Fallback otomatis ke folder Dealing/Outlet jika folder khusus Execution belum diset di Script Properties
    if (k.indexOf('FOLDER_') === 0) {
      const props = PropertiesService.getScriptProperties().getProperties();
      const fallback = props.FOLDER_PEMASANGAN_ID || props.FOLDER_EXECUTION_ID || props.FOLDER_DEALING_ID || props.FOLDER_OUTLET_ID;
      if (fallback) return String(fallback).trim();
    }
    throw new Error('Properti Skrip "' + k + '" belum diatur.');
  }
  return val.trim();
}

function getDB_() {
  return SpreadsheetApp.openById(getProp_('DB_SPREADSHEET_ID'));
}

function getSheet_(name) {
  const sheet = getDB_().getSheetByName(name);
  if (!sheet) throw new Error('Sheet "' + name + '" tidak ditemukan.');
  return sheet;
}

function readAll_(sheetName) {
  const sheet = getSheet_(sheetName);
  const lastRow = sheet.getLastRow();
  const lastCol = sheet.getLastColumn();
  if (lastRow < 2 || lastCol < 1) return [];
  const data = sheet.getRange(1, 1, lastRow, lastCol).getDisplayValues();
  const headers = data[0].map(h => String(h || '').trim());
  const rows = [];
  for (let i = 1; i < data.length; i++) {
    if (!String(data[i][0] || '').trim()) continue;
    const obj = { _rowIndex: i + 1 };
    for (let j = 0; j < headers.length; j++) {
      if (headers[j]) obj[headers[j]] = data[i][j];
    }
    rows.push(obj);
  }
  return rows;
}

function formatDDMMYYYY_(dateObj) {
  const d = dateObj || new Date();
  const tz = Session.getScriptTimeZone() || 'Asia/Jakarta';
  return Utilities.formatDate(d, tz, 'ddMMyyyy');
}

function formatTimestamp_(dateObj) {
  const d = dateObj || new Date();
  const tz = Session.getScriptTimeZone() || 'Asia/Jakarta';
  return Utilities.formatDate(d, tz, 'yyyy-MM-dd HH:mm:ss');
}

/**
 * Memastikan header sheet memiliki seluruh kolom wajib + Foto_1 s/d Foto_10
 * lalu menulis 1 baris baru sesuai nama header secara presisi.
 */
function appendRowWithPhotoCols_(sheetName, baseHeaders, rowMap, photoUrls) {
  const sheet = getSheet_(sheetName);
  const photoCols = ['Foto_1','Foto_2','Foto_3','Foto_4','Foto_5','Foto_6','Foto_7','Foto_8','Foto_9','Foto_10'];
  const fullMap = Object.assign({}, rowMap);

  for (let i = 0; i < 10; i++) {
    fullMap['Foto_' + (i + 1)] = (photoUrls && photoUrls[i]) ? photoUrls[i] : '';
  }

  let lastCol = sheet.getLastColumn();
  let headers = lastCol > 0
    ? sheet.getRange(1, 1, 1, lastCol).getDisplayValues()[0].map(h => String(h || '').trim())
    : [];

  if (headers.length === 0) {
    headers = baseHeaders.concat(photoCols);
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
  } else {
    const missing = baseHeaders.concat(photoCols).filter(col => headers.indexOf(col) === -1);
    if (missing.length > 0) {
      sheet.getRange(1, headers.length + 1, 1, missing.length).setValues([missing]);
      headers = headers.concat(missing);
    }
  }

  const rowValues = headers.map(h => (fullMap[h] !== undefined && fullMap[h] !== null) ? fullMap[h] : '');
  sheet.appendRow(rowValues);
}

/**
 * Menyimpan array foto base64 ke folder Drive sesuai aktivitas
 * Mengembalikan ARRAY URL individual (maks 10 foto) agar masing-masing masuk ke Foto_1 .. Foto_10
 */
function saveActivityPhotos_(aktivitas, actorId, photosArray) {
  if (!photosArray || !photosArray.length) return [];

  const folderKeyMap = {
    OUTLET: 'FOLDER_OUTLET_ID',
    DEALING: 'FOLDER_DEALING_ID',
    EXECUTION: (PropertiesService.getScriptProperties().getProperty('FOLDER_PEMASANGAN_ID') || PropertiesService.getScriptProperties().getProperty('FOLDER_EXECUTION_ID') || getProp_('FOLDER_DEALING_ID')),
    EXEC: 'FOLDER_EXECUTION_ID',
    CONF: 'FOLDER_CONFIRMATION_ID',
    CONFIRMATION: (PropertiesService.getScriptProperties().getProperty('FOLDER_CONFIRMATION_ID') || PropertiesService.getScriptProperties().getProperty('FOLDER_PEMASANGAN_ID') || PropertiesService.getScriptProperties().getProperty('FOLDER_EXECUTION_ID') || getProp_('FOLDER_DEALING_ID'))
  };
  const propKey = folderKeyMap[String(aktivitas || "").trim().toUpperCase()];
  if (!propKey) throw new Error('Jenis aktivitas foto tidak valid: ' + aktivitas);

  const resolvedFolderId = String(propKey || "").indexOf("FOLDER_") === 0 ? getProp_(propKey) : (getProp_(propKey) || propKey); const folder = DriveApp.getFolderById(resolvedFolderId);
  const dateStr = formatDDMMYYYY_(new Date());
  const cleanId = String(actorId || 'USER').replace(/[^a-zA-Z0-9_-]/g, '');
  const urls = [];

  photosArray.slice(0, 10).forEach((p, idx) => {
    if (!p || !p.base64) return;
    const mimeType = p.mimeType || 'image/jpeg';
    const ext = mimeType.includes('png') ? 'png' : 'jpg';
    const seq = idx + 1;
    const fileName = `${aktivitas}_${cleanId}_${dateStr}_${seq}.${ext}`;

    const bytes = Utilities.base64Decode(p.base64);
    const blob = Utilities.newBlob(bytes, mimeType, fileName);
    const file = folder.createFile(blob);
    try {
      file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
    } catch (_) {}
    urls.push('https://drive.google.com/file/d/' + file.getId() + '/view');
  });

  return urls;
}

/**
 * Memuat seluruh data master untuk dropdown frontend
 */
function getInitialMasterData() {
  const isActive = (val) => {
    const s = String(val || '').trim().toUpperCase();
    return !s || s === 'ACTIVE' || s === 'AKTIF' || s === 'TRUE' || s === '1';
  };

  return {
    brands: readAll_(SHEETS.BRAND).filter(r => isActive(r.Status)),
    programs: readAll_(SHEETS.PROGRAM).filter(r => isActive(r.Status)),
    tipeOutlets: readAll_(SHEETS.TIPE_OUTLET).filter(r => isActive(r.Status)),
    materials: readAll_(SHEETS.MATERIAL).filter(r => isActive(r.Status)),
    kompensasi: readAll_(SHEETS.KOMPENSASI).filter(r => isActive(r.Status)),
    vendors: readAll_(SHEETS.VENDOR).filter(r => isActive(r.Status_Vendor || r.Status)).map(v => ({
      Vendor_ID: String(v.Vendor_ID || '').trim(),
      Nama_Vendor: String(v.Nama_Vendor || '').trim()
    }))
  };
}






