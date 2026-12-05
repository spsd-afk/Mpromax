/**
 * 02_Auth_Outlet.gs
 * Login Internal / Vendor & Pengelolaan Master_Outlet
 */

function normCode_(v) {
  return String(v || '').trim().toUpperCase();
}

function loginMPromax(loginType, userId, pin) {
  const idClean = normCode_(userId);
  const pinClean = String(pin || '').trim();

  if (loginType === 'VENDOR') {
    const vendors = readAll_(SHEETS.VENDOR);
    const found = vendors.find(v =>
      normCode_(v.Vendor_ID) === idClean &&
      String(v.PIN_Login || '').trim() === pinClean &&
      normCode_(v.Status_Vendor) === 'ACTIVE'
    );
    if (!found) throw new Error('Vendor ID atau PIN salah / akun tidak aktif.');
    return {
      userType: 'VENDOR',
      userId: String(found.Vendor_ID).trim(),
      nama: String(found.Nama_Vendor || '').trim(),
      role: 'VENDOR'
    };
  } else {
    const users = readAll_(SHEETS.USER_INTERNAL);
    const found = users.find(u =>
      normCode_(u.User_ID) === idClean &&
      String(u.PIN_Login || '').trim() === pinClean &&
      normCode_(u.Status_Akun) === 'ACTIVE'
    );
    if (!found) throw new Error('User ID atau PIN salah / akun tidak aktif.');
    return {
      userType: 'INTERNAL',
      userId: String(found.User_ID).trim(),
      nama: String(found.Nama_Lengkap || '').trim(),
      role: String(found.Role_Internal || '').trim(),
      nfpmId: String(found.NFPM_ID || '').trim(),
      grfpmId: String(found.GRFPM_ID || '').trim(),
      rfpmId: String(found.RFPM_ID || '').trim()
    };
  }
}

function getOutletsByScope(sessionUser) {
  const outlets = readAll_(SHEETS.OUTLET);
  if (!sessionUser) return outlets;

  const role = normCode_(sessionUser.role);
  const uId = normCode_(sessionUser.userId);
  const nfpm = normCode_(sessionUser.nfpmId);
  const grfpm = normCode_(sessionUser.grfpmId);
  const rfpm = normCode_(sessionUser.rfpmId);

  if (role === 'HO' || role === 'NFPM' || (nfpm === 'ALL' && grfpm === 'ALL')) {
    return outlets;
  }
  if (role === 'GRFPM' && grfpm && grfpm !== 'ALL') {
    return outlets.filter(o => normCode_(o.GRFPM_ID) === grfpm);
  }
  if ((role === 'RFPM' || role === 'ADMIN RFPM' || role === 'ADMIN') && rfpm && rfpm !== 'ALL') {
    return outlets.filter(o => normCode_(o.RFPM_ID) === rfpm);
  }
  if (role === 'ASPS' || role === 'AFPS') {
    return outlets.filter(o => {
      const oAsps = normCode_(o.ASPS_ID);
      const oRfpm = normCode_(o.RFPM_ID);
      return oAsps === uId || (rfpm && rfpm !== 'ALL' && oRfpm === rfpm);
    });
  }
  return outlets;
}

function createNewOutlet(sessionUser, payload) {
  const existing = readAll_(SHEETS.OUTLET);
  let newId = 'AGR' + Math.floor(100000 + Math.random() * 900000);
  while (existing.some(o => normCode_(o.Outlet_ID) === newId)) {
    newId = 'AGR' + Math.floor(100000 + Math.random() * 900000);
  }

  const photoUrls = saveActivityPhotos_('OUTLET', sessionUser.userId, payload.photos);
  const nowStr = formatTimestamp_(new Date());

  const baseHeaders = [
    'Outlet_ID', 'Nama_Outlet', 'Tipe_Outlet', 'Provinsi', 'Kab_Kota',
    'Kecamatan', 'Kelurahan', 'Alamat_Lengkap', 'PIC_Name', 'Contact_Person',
    'Latitude', 'Longitude', 'Foto_URL', 'NFPM_ID', 'GRFPM_ID', 'RFPM_ID',
    'ASPS_ID', 'Created_At'
  ];

  const rowMap = {
    Outlet_ID: newId,
    Nama_Outlet: String(payload.namaOutlet || '').trim().toUpperCase(),
    Tipe_Outlet: String(payload.tipeOutlet || '').trim(),
    Provinsi: String(payload.provinsi || '').trim().toUpperCase(),
    Kab_Kota: String(payload.kabKota || '').trim().toUpperCase(),
    Kecamatan: String(payload.kecamatan || '').trim().toUpperCase(),
    Kelurahan: String(payload.kelurahan || '').trim().toUpperCase(),
    Alamat_Lengkap: String(payload.alamatLengkap || '').trim(),
    PIC_Name: String(payload.picName || '').trim(),
    Contact_Person: String(payload.contactPerson || '').trim(),
    Latitude: String(payload.latitude || '').trim(),
    Longitude: String(payload.longitude || '').trim(),
    Foto_URL: photoUrls[0] || '',
    NFPM_ID: String(sessionUser.nfpmId || '47168').trim(),
    GRFPM_ID: String(sessionUser.grfpmId || '').trim(),
    RFPM_ID: String(sessionUser.rfpmId || '').trim(),
    ASPS_ID: String(sessionUser.userId || '').trim(),
    Created_At: nowStr
  };

  appendRowWithPhotoCols_(SHEETS.OUTLET, baseHeaders, rowMap, photoUrls);
  return { success: true, outletId: newId, namaOutlet: rowMap.Nama_Outlet };
}


