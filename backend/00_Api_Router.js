function doGet(e) {
  return jsonOut_({ status: "OK", app: "MPromax API", time: new Date().toISOString() });
}

function doPost(e) {
  try {
    var req = JSON.parse(e.postData.contents);
    var act = req.action;
    var res;
    if (act === "login") {
      res = loginMPromax(req.loginType, req.userId, req.pin);
    } else if (act === "getDashboard") {
      var dash = getDashboardData(req.user);
      var master = getInitialMasterData();
      var outlets = getOutletsByScope(req.user);
      res = { success: true, transaksi: dash.transaksi || dash, catalogs: master, outlets: outlets };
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
    return jsonOut_(res);
  } catch (err) {
    return jsonOut_({ success: false, message: err.message });
  }
}

function jsonOut_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}




