/**
 * 02_Auth_Outlet.gs
 * Login Internal / Vendor & Pengelolaan Master_Outlet
 */

function loginMPromax(loginType, userId, pin) {
  const idClean = String(userId || '').trim().toUpperCase();
  const pinClean = String(pin || '').trim();

  if (loginType === 'VENDOR') {
    const vendors = readAll_(SHEETS.VENDOR);
    const found = vendors.find(v =>
      String(v.Vendor_ID).trim().toUpperCase() === idClean &&
      String(v.PIN_Login).trim() === pinClean &&
      v.Status_Vendor === 'Active'
    );
    if (!found) throw new Error('Vendor ID atau PIN salah / akun tidak aktif.');
    return {
      userType: 'VENDOR',
      userId: found.Vendor_ID,
      nama: found.Nama_Vendor,
      role: 'VENDOR'
    };
  } else {
    const users = readAll_(SHEETS.USER_INTERNAL);
    const found = users.find(u =>
      String(u.User_ID).trim().toUpperCase() === idClean &&
      String(u.PIN_Login).trim() === pinClean &&
      u.Status_Akun === 'Active'
    );
    if (!found) throw new Error('User ID atau PIN salah / akun tidak aktif.');
    return {
      userType: 'INTERNAL',
      userId: found.User_ID,
      nama: found.Nama_Lengkap,
      role: found.Role_Internal,
      nfpmId: found.NFPM_ID,
      grfpmId: found.GRFPM_ID,
      rfpmId: found.RFPM_ID
    };
  }
}

function getOutletsByScope(sessionUser) {
  const outlets = readAll_(SHEETS.OUTLET);
  if (sessionUser.role === 'HO' || sessionUser.role === 'NFPM' || sessionUser.nfpmId === 'ALL' && sessionUser.grfpmId === 'ALL') {
    return outlets;
  }
  if (sessionUser.role === 'GRFPM') {
    return outlets.filter(o => o.GRFPM_ID === sessionUser.grfpmId);
  }
  if (sessionUser.role === 'RFPM' || sessionUser.role === 'Admin RFPM') {
    return outlets.filter(o => o.RFPM_ID === sessionUser.rfpmId);
  }
  if (sessionUser.role === 'ASPS') {
    return outlets.filter(o => o.ASPS_ID === sessionUser.userId || o.RFPM_ID === sessionUser.rfpmId);
  }
  return outlets;
}

function createNewOutlet(sessionUser, payload) {
  const sheet = getSheet_(SHEETS.OUTLET);
  const existing = readAll_(SHEETS.OUTLET);
  const newId = 'AGR' + Math.floor(100000 + Math.random() * 900000);

  if (existing.some(o => o.Outlet_ID === newId)) {
    throw new Error('Silakan coba simpan ulang untuk generate ID Outlet unik.');
  }

  const fotoUrl = saveActivityPhotos_('OUTLET', sessionUser.userId, payload.photos);
  const nowStr = formatTimestamp_(new Date());

  const row = [
    newId,
    payload.namaOutlet.toUpperCase(),
    payload.tipeOutlet,
    payload.provinsi.toUpperCase(),
    payload.kabKota.toUpperCase(),
    payload.kecamatan.toUpperCase(),
    payload.kelurahan.toUpperCase(),
    payload.alamatLengkap,
    payload.picName,
    payload.contactPerson,
    String(payload.latitude || ''),
    String(payload.longitude || ''),
    fotoUrl,
    sessionUser.nfpmId || '47168',
    sessionUser.grfpmId || '',
    sessionUser.rfpmId || '',
    sessionUser.userId,
    nowStr
  ];

  sheet.appendRow(row);
  return { success: true, outletId: newId, namaOutlet: payload.namaOutlet.toUpperCase() };
}