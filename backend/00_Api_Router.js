const CACHE_TTL_SEC = 300;        // Cache respons dashboard 5 menit
const VERSION_CACHE_TTL = 21600;  // Cache versi data 6 jam
const MAX_CACHE_CHARS = 95000;    // Batas aman di bawah limit 100 KB CacheService GAS

const WRITE_ACTIONS_ = [
  "createOutlet",
  "submitSPSD",
  "updateTransaksiStage",
  "verifySPSDByAdmin",
  "cancelSPSD",
  "cancelOutlet",
  "reviseSPSDByMaster",
  "submitVendorExecution",
  "confirmExecutionInternal",
  "migrateDatabaseV2"
];

function doGet(e) {
  return jsonOut_({
    status: "OK",
    app: "MPromax API",
    version: getDataVersion_(),
    time: new Date().toISOString()
  });
}

function doPost(e) {
  try {
    var req = JSON.parse(e.postData.contents);
    var act = req.action;
    var res;

    // 1. Endpoint super cepat untuk polling 15 detik (tanpa baca Google Sheets)
    if (act === "checkVersion") {
      var currentVer = getDataVersion_();
      var clientVer = String(req.lastVersion || "");
      return jsonOut_({
        success: true,
        version: currentVer,
        changed: clientVer !== currentVer
      });
    }

    if (act === "login") {
      res = loginMPromax(req.loginType, req.userId, req.pin);
    } else if (act === "getDashboard") {
      res = getCachedDashboard_(req.user, req.forceRefresh === true);
    } else if (act === "createOutlet") {
      res = createNewOutlet(req.user, req);
    } else if (act === "submitSPSD") {
      res = submitSPSD(req.user, req);
    } else if (act === "updateTransaksiStage" || act === "verifySPSDByAdmin") {
      res = verifySPSDByAdmin(req.user, req);
    } else if (act === "cancelSPSD") {
      res = cancelSPSD(req.user, req);
    } else if (act === "cancelOutlet") {
      res = cancelOutlet(req.user, req);
    } else if (act === "reviseSPSDByMaster") {
      res = reviseSPSDByMaster(req.user, req);
    } else if (act === "submitVendorExecution") {
      res = submitVendorExecution(req.user, req);
    } else if (act === "confirmExecutionInternal") {
      res = confirmExecutionInternal(req.user, req);
    } else if (act === "migrateDatabaseV2") {
      res = migrateDatabaseV2(req.user, req);
    } else {
      res = { success: false, message: "Action tidak dikenal: " + act };
    }

    // 2. Jika ada aksi tulis yang sukses, naikkan Data Version agar semua user langsung sync
    if (WRITE_ACTIONS_.indexOf(act) !== -1 && res && res.success !== false) {
      res.dataVersion = bumpDataVersion_();
    }

    return jsonOut_(res);
  } catch (err) {
    return jsonOut_({ success: false, message: err.message });
  }
}

/* ===================== DATA VERSION & CACHE HELPERS ===================== */

function getDataVersion_() {
  var cache = CacheService.getScriptCache();
  var ver = cache.get("MPROMAX_DATA_VERSION");
  if (ver) return ver;

  var props = PropertiesService.getScriptProperties();
  ver = props.getProperty("MPROMAX_DATA_VERSION");
  if (!ver) {
    ver = String(Date.now());
    props.setProperty("MPROMAX_DATA_VERSION", ver);
  }
  cache.put("MPROMAX_DATA_VERSION", ver, VERSION_CACHE_TTL);
  return ver;
}

function bumpDataVersion_() {
  var newVer = String(Date.now());
  PropertiesService.getScriptProperties().setProperty("MPROMAX_DATA_VERSION", newVer);
  CacheService.getScriptCache().put("MPROMAX_DATA_VERSION", newVer, VERSION_CACHE_TTL);
  return newVer;
}

function getCachedJson_(key) {
  try {
    var raw = CacheService.getScriptCache().get(key);
    return raw ? JSON.parse(raw) : null;
  } catch (_) {
    return null;
  }
}

function setCachedJson_(key, obj, ttlSeconds) {
  try {
    var raw = JSON.stringify(obj);
    if (raw.length < MAX_CACHE_CHARS) {
      CacheService.getScriptCache().put(key, raw, ttlSeconds || CACHE_TTL_SEC);
    }
  } catch (_) {
    // Abaikan jika payload melebihi batas CacheService
  }
}

function getCachedDashboard_(user, forceRefresh) {
  var ver = getDataVersion_();
  var u = user || {};
  var scopeKey = [
    "DASH",
    ver,
    String(u.userId || "ANON").toUpperCase(),
    String(u.role || "").toUpperCase(),
    String(u.rfpmId || "").toUpperCase()
  ].join("_").slice(0, 200);

  if (!forceRefresh) {
    var cachedDash = getCachedJson_(scopeKey);
    if (cachedDash) {
      cachedDash.fromCache = true;
      return cachedDash;
    }
  }

  // Cache data master katalog terpisah (jarang berubah)
  var masterKey = "MASTER_" + ver;
  var master = !forceRefresh ? getCachedJson_(masterKey) : null;
  if (!master) {
    master = getInitialMasterData();
    setCachedJson_(masterKey, master, 600);
  }

  var dash = getDashboardData(user);
  var outlets = getOutletsByScope(user);

  var result = {
    success: true,
    dataVersion: ver,
    fromCache: false,
    transaksi: dash.transaksi || dash,
    catalogs: master,
    outlets: outlets
  };

  setCachedJson_(scopeKey, result, CACHE_TTL_SEC);
  return result;
}

function jsonOut_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
