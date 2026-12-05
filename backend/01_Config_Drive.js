/**
 * 01_Config_Drive.gs
 * Konfigurasi Database & Penyimpanan Foto MPromax (100% dari Script Properties)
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

function doGet_legacy() {
  return HtmlService.createTemplateFromFile('Index')
    .evaluate()
    .setTitle('MPromax â€” Mayora Promo & Agreement Execution')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

function getProp_(key) {
  const val = PropertiesService.getScriptProperties().getProperty(key);
  if (!val) throw new Error('Properti Skrip "' + key + '" belum diatur.');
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
  const headers = data[0];
  const rows = [];
  for (let i = 1; i < data.length; i++) {
    if (!data[i][0]) continue;
    const obj = { _rowIndex: i + 1 };
    for (let j = 0; j < headers.length; j++) {
      obj[headers[j]] = data[i][j];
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
 * Menyimpan array foto base64 ke folder Drive sesuai aktivitas
 * Format nama file: AKTIVITAS_ID_DDMMYYYY_N.ext (contoh: DEALING_MG118933_05122026_1.jpg)
 */
function saveActivityPhotos_(aktivitas, actorId, photosArray) {
  if (!photosArray || !photosArray.length) return '';

  const folderKeyMap = {
    OUTLET: 'FOLDER_OUTLET_ID',
    DEALING: 'FOLDER_DEALING_ID',
    EXEC: 'FOLDER_EXECUTION_ID',
    CONF: 'FOLDER_CONFIRMATION_ID'
  };
  const propKey = folderKeyMap[aktivitas];
  if (!propKey) throw new Error('Jenis aktivitas foto tidak valid: ' + aktivitas);

  const folder = DriveApp.getFolderById(getProp_(propKey));
  const dateStr = formatDDMMYYYY_(new Date());
  const cleanId = String(actorId).replace(/[^a-zA-Z0-9_-]/g, '');
  const urls = [];

  photosArray.forEach((p, idx) => {
    if (!p || !p.base64) return;
    const mimeType = p.mimeType || 'image/jpeg';
    const ext = mimeType.includes('png') ? 'png' : 'jpg';
    const seq = idx + 1;
    const fileName = `${aktivitas}_${cleanId}_${dateStr}_${seq}.${ext}`;

    const bytes = Utilities.base64Decode(p.base64);
    const blob = Utilities.newBlob(bytes, mimeType, fileName);
    const file = folder.createFile(blob);
    urls.push('https://drive.google.com/uc?export=view&id=' + file.getId());
  });

  return urls.join('|');
}

/**
 * Memuat seluruh data master untuk dropdown frontend
 */
function getInitialMasterData() {
  return {
    brands: readAll_(SHEETS.BRAND).filter(r => r.Status === 'Active'),
    programs: readAll_(SHEETS.PROGRAM).filter(r => r.Status === 'Active'),
    tipeOutlets: readAll_(SHEETS.TIPE_OUTLET).filter(r => r.Status === 'Active'),
    materials: readAll_(SHEETS.MATERIAL).filter(r => r.Status === 'Active'),
    kompensasi: readAll_(SHEETS.KOMPENSASI).filter(r => r.Status === 'Active'),
    vendors: readAll_(SHEETS.VENDOR).filter(r => r.Status_Vendor === 'Active').map(v => ({
      Vendor_ID: v.Vendor_ID,
      Nama_Vendor: v.Nama_Vendor
    }))
  };
}
