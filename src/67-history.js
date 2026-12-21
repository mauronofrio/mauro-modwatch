function showHistory() {
  var log = readLog();
  var m = { "": { title: "Storico", back: goApps } };
  if (!log.length) m["Nessun allenamento"] = function () {};
  for (var i = log.length - 1; i >= 0; i--) {
    (function (e, i) {
      var d = new Date(e.d);
      var label = pad(d.getDate()) + "/" + pad(d.getMonth() + 1) + " " +
                  T(ACT[e.t] || "Sport") + " " + fmtKm(e.m);
      if (m[label]) label += " #" + i;
      m[label] = function () { E.showAlert(detail(e), T("Dettaglio")).then(showHistory); };
    })(log[i], i);
  }
  showList(m);
}


function showActMenu() {
  mode = "menu";
  var m = { "": { title: "Allenamento", icon: "steps", back: goApps } };
  ACT.forEach(function (a, i) { m[a] = function () { startSport(i); }; });
  showList(m);
}
