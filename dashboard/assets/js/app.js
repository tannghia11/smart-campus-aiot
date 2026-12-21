/* ===================================================================
   Smart Campus AIoT - Dashboard logic
   =================================================================== */
(function () {
  "use strict";

  // ------------------------------------------------------------- state
  var S = {
    alertFilter: "all",
    alerts: [],
    classroomRoom: "A101",
    classroom: null,
    gardenHistory: {},
    nodes: {},
    parkingHistory: [],
    poolLogs: [],
    refreshTimer: null,
    dirty: { parking: false, pool: false, garden: false, alerts: false, system: false }
  };

  // Bang mau toi gian: DEN - TRANG - KEM (xem dashboard/assets/css/app.css)
  var COLORS = {
    parking: "#111111",
    pool:    "#4A4638",
    garden:  "#111111",
    classroom: "#4A4638",
    alert:   "#8A2B1B",
    danger:  "#8A2B1B",
    ok:      "#111111",
    mute:    "#8A8371",
    soil:    "#111111",
    temp:    "#111111",
    hum:     "#4A4638",
    light:   "#8A8371",
    water:   "#4A4638"
  };

  var CLASSROOM_STATUS = {
    IN_CLASS:    { label: "Dang hoc",  color: COLORS.ok,       chip: "ok" },
    BREAK:       { label: "Giai lao",  color: COLORS.alert,    chip: "warn" },
    EMPTY:       { label: "Trong",     color: COLORS.mute,     chip: "" },
    MAINTENANCE: { label: "Bao tri",   color: COLORS.danger,   chip: "bad" },
    OFFLINE:     { label: "Offline",   color: COLORS.danger,   chip: "bad" },
    WAITING:     { label: "Cho du lieu", color: COLORS.parking, chip: "" }
  };

  var USER_TYPES = {
    student: { label: "Sinh vien", color: "#111111" },
    teacher: { label: "Giang vien", color: "#4A4638" },
    staff:   { label: "Nhan vien",  color: "#8A8371" },
    visitor: { label: "Khach",     color: "#8A2B1B" },
    unknown: { label: "Khong ro",   color: "#8A8371" }
  };

  // Icon don sac (khong dung emoji mau) cho khop palette den-trng-kem
  var SENSORS = [
    { key: "soil_moisture",   label: "Do am dat",   unit: "%",  icon: "\u25D4", max: 100, color: COLORS.soil },
    { key: "temperature",     label: "Nhiet do",    unit: "C",  icon: "\u25B3", max: 50,  color: COLORS.temp },
    { key: "humidity",        label: "Do am khong khi", unit: "%", icon: "\u25C7", max: 100, color: COLORS.hum },
    { key: "light_intensity", label: "Anh sang",   unit: "lx", icon: "\u2600", max: 30000, color: COLORS.light },
    { key: "water_level",     label: "Muc nuoc",    unit: "%",  icon: "\u25BD", max: 100, color: COLORS.water }
  ];

  // ------------------------------------------------------------ helpers
  function $(id) { return document.getElementById(id); }
  function money(v) { return (Number(v) || 0).toLocaleString("vi-VN"); }
  function shortMoney(v) {
    v = Number(v) || 0;
    if (v >= 1000000) return (v / 1000000).toFixed(1).replace(".0", "") + " tr";
    if (v >= 1000) return Math.round(v / 1000) + "k";
    return String(v);
  }
  function time(iso) {
    if (!iso) return "--:--";
    var d = new Date(iso);
    if (isNaN(d)) return String(iso).slice(11, 16) || "--:--";
    return d.toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" });
  }
  function dateTime(iso) {
    if (!iso) return "-";
    var d = new Date(iso);
    if (isNaN(d)) return String(iso);
    return d.toLocaleString("vi-VN", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
  }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function num(v, d) { var n = parseFloat(v); return isNaN(n) ? (d || 0) : n; }
  function setVal(id, value) {
    var el = $(id);
    if (!el || document.activeElement === el) return;
    el.value = value;
  }
  function statusLabel(s) {
    return (CLASSROOM_STATUS[s] || {}).label || s || "--";
  }

  function toast(title, body, kind) {
    var wrap = $("toastWrap");
    var el = document.createElement("div");
    el.className = "toast " + (kind || "");
    el.innerHTML = "<b>" + esc(title) + "</b>" + (body ? "<p>" + esc(body) + "</p>" : "");
    wrap.appendChild(el);
    setTimeout(function () {
      el.style.transition = "opacity .35s, transform .35s";
      el.style.opacity = "0";
      el.style.transform = "translateX(20px)";
      setTimeout(function () { el.remove(); }, 380);
    }, 5200);
  }

  // =================================================================
  //  KPI STRIP
  // =================================================================
  function renderKpi(sys, park, pool, alerts) {
    var counts = (sys && sys.counts) || {};
    var mqtt = (sys && sys.mqtt) || {};
    var items = [
      { label: "Xe trong bai",   value: park ? park.inside_now : "-", sub: park ? "suc chua " + park.capacity : "", color: COLORS.parking },
      { label: "Luot vao ho hom nay", value: pool ? pool.entries_today : "-", sub: pool ? pool.granted_today + " duoc phep" : "", color: COLORS.pool },
      { label: "Thiet bi online", value: sys ? sys.nodes_online + "/" + sys.nodes_total : "-", sub: mqtt.connected ? "MQTT connected" : "MQTT mat ket noi", color: mqtt.connected ? COLORS.ok : COLORS.danger },
      { label: "Canh bao chua xu ly", value: alerts ? alerts.counts.unacknowledged : "-", sub: alerts ? alerts.counts.critical + " critical" : "", color: alerts && alerts.counts.unacknowledged ? COLORS.alert : COLORS.ok },
      { label: "Ban ghi du lieu", value: counts.garden_logs != null ? money(counts.garden_logs) : "-", sub: "smart garden", color: COLORS.garden },
      { label: "Nhat ky ho boi", value: counts.swimming_pool_logs != null ? money(counts.swimming_pool_logs) : "-", sub: "lich su vao ho", color: COLORS.pool },
      { label: "Tu choi chieu cao", value: pool ? pool.denied_today : "-", sub: "hom nay", color: COLORS.danger },
      { label: "Nhat ky tam trang", value: counts.shower_system_logs != null ? money(counts.shower_system_logs) : "-", sub: "voi phun", color: COLORS.water },
      { label: "Nguoi dung", value: counts.users != null ? money(counts.users) : "-", sub: "tai khoan RFID", color: "#4A4638" },
      { label: "Uptime Master", value: sys ? Math.floor(sys.uptime_seconds / 60) + "p" : "-", sub: sys ? sys.dashboards_connected + " dashboard" : "", color: "#8A8371" }
    ];

    $("kpiStrip").innerHTML = items.map(function (i) {
      return '<div class="kpi" style="--accent:' + i.color + '">' +
        "<small>" + esc(i.label) + "</small>" +
        "<strong>" + esc(i.value) + "</strong>" +
        "<span>" + esc(i.sub) + "</span></div>";
    }).join("");
  }

  // =================================================================
  //  PARKING
  // =================================================================
  function renderParking(summary, logs) {
    if (summary) {
      $("parkInside").textContent   = summary.inside_now;
      $("parkCapacity").textContent = summary.capacity;
      $("parkEntries").textContent  = summary.entries_today;
      $("parkExits").textContent    = summary.exits_today;
      $("parkDenied").textContent   = summary.denied_today;
      $("occPct").textContent       = summary.occupancy_pct + "%";

      Charts.ring($("occCanvas"), {
        value: summary.inside_now,
        total: summary.capacity || 1,
        color: summary.occupancy_pct >= 90 ? COLORS.danger : COLORS.parking
      });

      var chip = $("parkingChip");
      if (summary.occupancy_pct >= 90)      { chip.className = "chip bad"; chip.textContent = "Sap day"; }
      else if (summary.occupancy_pct >= 70) { chip.className = "chip warn"; chip.textContent = "Khan"; }
      else                                   { chip.className = "chip ok"; chip.textContent = "Con cho"; }

      var types = summary.by_user_type || {};
      var keys = Object.keys(types);
      $("parkTypeLegend").innerHTML = keys.length
        ? keys.map(function (k) {
            var u = USER_TYPES[k] || USER_TYPES.unknown;
            return '<span><i style="background:' + u.color + '"></i>' + esc(u.label) + ": <b>" + types[k] + "</b></span>";
          }).join("")
        : '<span class="muted">Chua co xe nao trong bai.</span>';
    }

    if (logs) {
      var tb = $("parkingTable").querySelector("tbody");
      if (!logs.length) {
        tb.innerHTML = '<tr><td colspan="7" class="muted">Chua co du lieu phien xe.</td></tr>';
        return;
      }
      tb.innerHTML = logs.map(function (r) {
        var ok = r.auth_result === "granted";
        var ut = USER_TYPES[r.user_type] || USER_TYPES.unknown;
        var dur = r.duration_minutes != null
          ? (r.duration_minutes >= 60
              ? Math.floor(r.duration_minutes / 60) + "h" + (r.duration_minutes % 60) + "m"
              : r.duration_minutes + "m")
          : "-";
        return "<tr>" +
          '<td class="mono">' + time(r.event_time) + "</td>" +
          '<td class="mono"><b>' + esc(r.plate_number || "-") + "</b></td>" +
          "<td>" + esc(r.full_name || "-") + "</td>" +
          '<td><span class="tag mute" style="color:' + ut.color + '">' + esc(ut.label) + "</span></td>" +
          '<td class="mono">' + esc(r.rfid_uid || "-") + "</td>" +
          '<td><span class="tag ' + (ok ? "ok" : "bad") + '">' + (ok ? "Cho phep" : "Tu choi") + "</span></td>" +
          '<td class="mono">' + dur + (r.fee ? " / " + shortMoney(r.fee) + "d" : "") + "</td>" +
        "</tr>";
      }).join("");
    }
  }

  // =================================================================
  //  SMART SWIMMING POOL
  // =================================================================
  function poolTypeLabel(t) {
    return t === "small" ? "Ho nho" : (t === "large" ? "Ho lon" : "--");
  }

  function poolResultLabel(r) {
    return r === "granted" ? "Dat yeu cau"
      : (r === "denied_height" ? "Tu choi chieu cao" : "--");
  }

  function renderPoolShowers(showers) {
    var box = $("poolShowerBox");
    var rows = (showers || []).slice(0, 5);
    if (!rows.length) {
      box.innerHTML = '<p class="muted">Chua co du lieu voi phun.</p>';
      return;
    }
    box.innerHTML = rows.map(function (s) {
      var on = s.sprayer_state === "on";
      return '<div class="shower-row"><span>' + time(s.recorded_at) +
        ' &middot; cam bien nguoi: ' + (s.person_detected ? "co" : "khong") +
        ' &middot; che do ' + esc(s.trigger_mode || "auto") + "</span>" +
        "<b>" + (on ? "DANG PHUN" : "TAT") + "</b></div>";
    }).join("");
  }

  function renderPool(summary, logs) {
    if (summary) {
      var h = summary.last_height_cm;
      var lastEntry = logs && logs.entries && logs.entries.length ? logs.entries[0] : null;
      $("poolHeight").innerHTML = (h != null ? Number(h).toFixed(1) : "--") + " <i>cm</i>";
      $("poolType").textContent    = poolTypeLabel(summary.last_pool_type);
      $("poolResult").textContent  = lastEntry ? poolResultLabel(lastEntry.access_result) : "--";
      $("poolEntries").textContent = summary.entries_today;
      $("poolDenied").textContent  = summary.denied_today;
      $("poolGate").textContent    = summary.gate_status || "--";
      $("poolSprayer").textContent = summary.sprayer_state || "--";

      var chip = $("poolChip");
      chip.className = "chip ok";
      chip.textContent = summary.entries_today + " luot / " + summary.granted_today + " duoc phep";
    }

    if (logs) {
      var entries = logs.entries || [];
      var tb = $("poolEntryTable").querySelector("tbody");
      if (!entries.length) {
        tb.innerHTML = '<tr><td colspan="7" class="muted">Chua co luot vao ho.</td></tr>';
      } else {
        tb.innerHTML = entries.map(function (r) {
          var ok = r.access_result === "granted";
          return "<tr>" +
            '<td class="mono">' + time(r.recorded_at) + "</td>" +
            "<td>" + esc(r.full_name || ("Nguoi dung #" + (r.user_id || "?"))) + "</td>" +
            '<td class="num">' + (r.height_cm != null ? Number(r.height_cm).toFixed(1) + " cm" : "-") + "</td>" +
            '<td><span class="tag ' + (r.pool_type === "small" ? "info" : "mute") + '">' + esc(poolTypeLabel(r.pool_type)) + "</span></td>" +
            '<td class="num">' + (r.min_required_cm != null ? Number(r.min_required_cm).toFixed(1) + " cm" : "-") + "</td>" +
            '<td><span class="tag ' + (ok ? "ok" : "bad") + '">' + esc(poolResultLabel(r.access_result)) + "</span></td>" +
            "<td>" + esc(r.gate_status || "-") + "</td>" +
          "</tr>";
        }).join("");
      }

      var showers = logs.showers || [];
      var sb = $("poolShowerTable").querySelector("tbody");
      if (!showers.length) {
        sb.innerHTML = '<tr><td colspan="4" class="muted">Chua co nhat ky tam trang.</td></tr>';
      } else {
        sb.innerHTML = showers.map(function (s) {
          var on = s.sprayer_state === "on";
          return "<tr>" +
            '<td class="mono">' + time(s.recorded_at) + "</td>" +
            '<td><span class="tag ' + (s.person_detected ? "ok" : "mute") + '">' +
              (s.person_detected ? "Co nguoi" : "Khong") + "</span></td>" +
            '<td><span class="tag ' + (on ? "ok" : "mute") + '">' +
              (on ? "Dang phun" : "Tat") + "</span></td>" +
            "<td>" + esc(s.trigger_mode || "-") + "</td>" +
          "</tr>";
        }).join("");
      }
      renderPoolShowers(showers);
    }
  }

  // =================================================================
  //  GARDEN
  // =================================================================
  function renderGarden(summary) {
    if (!summary) return;
    var zones = summary.zones || [];
    var th = summary.thresholds || {};

    // --- Sensor cards (dung reading moi nhat cua zone dau tien) ---
    var latest = zones.length && zones[0].latest ? zones[0].latest : {};
    $("sensorRow").innerHTML = SENSORS.map(function (s) {
      var v = num(latest[s.key], null);
      var pct = v == null ? 0 : Math.min(100, (v / s.max) * 100);
      var color = s.color;
      if (s.key === "soil_moisture") color = v < th.soil_min ? COLORS.danger : COLORS.soil;
      if (s.key === "water_level") color = v < th.water_low ? COLORS.danger : COLORS.water;
      if (s.key === "temperature" && v >= th.temp_high) color = COLORS.danger;
      return '<div class="sensor">' +
        '<span class="zone">' + esc(zones[0] ? zones[0].zone_name : "") + "</span>" +
        '<div class="ico">' + s.icon + "</div>" +
        '<div class="lab">' + esc(s.label) + "</div>" +
        '<div class="val" style="color:' + color + '">' + (v == null ? "--" : v) +
        '<span class="unit">' + s.unit + "</span></div>" +
        '<div class="spark"><i style="width:' + pct.toFixed(1) + "%;background:" + color + '"></i></div>' +
      "</div>";
    }).join("");

    // --- Ban sao man hinh LCD 16x2 tren node + cam bien hong ngoai ---
    var lcd1 = latest.lcd_line1 || "";
    var lcd2 = latest.lcd_line2 || "";
    var lcdPage = num(latest.lcd_page, null);
    var irOn = latest.ir_detected;
    if ($("gardenLcd1")) {
      var pad = function (s) { s = String(s || ""); while (s.length < 16) s += " "; return s.slice(0, 16); };
      $("gardenLcd1").textContent = pad(lcd1);
      $("gardenLcd2").textContent = pad(lcd2);
      $("gardenLcd").style.opacity = (lcd1 || lcd2) ? "1" : ".55";
      $("gardenLcdPage").textContent = lcdPage ? ("LCD 16x2 · trang " + lcdPage + "/4") : "LCD 16x2";
      var irEl = $("gardenIr");
      irEl.className = "pump-badge " + (irOn === true || irOn === 1 ? "on" : "off");
      irEl.textContent = "IR: " + (irOn == null ? "--" : (irOn ? "CO NGUOI" : "KHONG CO"));
    }

    // --- Pump badge + chart ---
    var pumpOn = zones.some(function (z) { return z.pump_state === "on"; });
    var chip = $("gardenChip");
    chip.className = "pump-badge " + (pumpOn ? "on" : "off");
    chip.style.marginLeft = "auto";
    chip.textContent = "BOM TUOI: " + (pumpOn ? "DANG CHAY" : "TAT");

    // --- Control panel ---
    $("gardenControl").innerHTML = zones.map(function (z) {
      var auto = z.mode === "auto";
      return '<div class="ctrl-row">' +
        '<div class="ctrl-info">' +
          "<b>" + esc(z.zone_name) + ' <span class="pump-badge ' + (z.pump_state === "on" ? "on" : "off") + '">Bom ' + esc(z.pump_state) + "</span></b>" +
          "<small>" + esc(z.node_id) + " &middot; nguong toi " + z.soil_threshold + "%" +
            (z.last_watered_at ? " &middot; tuoi lan cuoi " + time(z.last_watered_at) : "") + "</small>" +
        "</div>" +
        '<div class="ctrl-actions">' +
          '<button class="btn ' + (auto ? "on" : "") + '" data-cmd="mode" data-node="' + esc(z.node_id) + '" data-value="' + (!auto) + '">' +
            (auto ? "Che do: AUTO" : "Che do: MANUAL") + "</button>" +
          '<button class="btn ' + (z.pump_state === "on" ? "on" : "btn-danger") + '" data-cmd="pump" data-node="' + esc(z.node_id) + '" data-value="' +
            (z.pump_state === "on" ? "off" : "on") + '">' + (z.pump_state === "on" ? "Tat bom" : "Bat bom") + "</button>" +
          '<button class="btn" data-cmd="reboot" data-node="' + esc(z.node_id) + '">Restart</button>' +
        "</div>" +
      "</div>";
    }).join("") || '<p class="muted">Chua co Smart Garden node nao.</p>';

    // --- Chart legend ---
    $("gardenLegend").innerHTML = [
      ["Do am dat", COLORS.soil], ["Nhiet do", COLORS.temp],
      ["Do am KK", COLORS.hum], ["Muc nuoc", COLORS.water]
    ].map(function (c) {
      return '<span><i style="background:' + c[1] + '"></i>' + c[0] + "</span>";
    }).join("");
  }

  function renderGardenChart(history) {
    var items = history || [];
    if (!items.length) { Charts.line($("gardenChart"), { labels: [], series: [] }); return; }
    Charts.line($("gardenChart"), {
      labels: items.map(function (r) { return time(r.recorded_at); }),
      series: [
        { name: "Do am dat", color: COLORS.soil,   data: items.map(function (r) { return num(r.soil_moisture, null); }) },
        { name: "Nhiet do",  color: COLORS.temp,   data: items.map(function (r) { return num(r.temperature, null); }) },
        { name: "Do am KK",  color: COLORS.hum,    data: items.map(function (r) { return num(r.humidity, null); }) },
        { name: "Muc nuoc",  color: COLORS.water,  data: items.map(function (r) { return num(r.water_level, null); }) }
      ]
    });
  }

  // =================================================================
  //  SMART CLASSROOM
  // =================================================================
  function renderClassroom(d) {
    if (!d) return;
    S.classroom = d;
    var st = CLASSROOM_STATUS[d.status] || { label: d.status || "--", color: COLORS.mute, chip: "" };
    var room = d.room || d.room_id || S.classroomRoom;

    $("oledRoom").textContent = "PHONG " + room;
    $("oledStatus").textContent = st.label.toUpperCase();
    $("oledStatus").style.color = st.color;
    $("oledSubject").textContent = d.subject || "--";
    $("oledTeacher").textContent = d.teacher || "--";
    var hasPerson = !!(d.presence || d.person_near);
    var hasFlame = !!d.flame_detected;
    $("oledStudents").textContent = d.students || "--";
    $("oledPresence").textContent = hasPerson ? "NGUOI: CO" : "NGUOI: 0";

    $("classroomNode").textContent = d.node_id || "-";
    $("classroomUpdated").textContent = d.updated_at ? dateTime(d.updated_at) : "--";
    $("classroomStatus").textContent = st.label;
    $("classroomStatus").style.color = st.color;
    $("classroomStudents").textContent = d.students || "--";
    $("classroomPresence").textContent = hasPerson ? "CO NGUOI" : "KHONG";
    $("classroomPresence").style.color = hasPerson ? COLORS.ok : COLORS.mute;
    $("classroomFlame").textContent = hasFlame ? "CO CHAY!" : "AN TOAN";
    $("classroomFlame").style.color = hasFlame ? COLORS.alert : COLORS.ok;

    // Trang thai thiet bi (relay den / quat + che do + khong khi)
    var light = d.light_state === "on";
    var fan = d.fan_state === "on";
    var mode = d.device_mode || "auto";
    $("classroomLight").textContent = light ? "DANG BAT" : "TAT";
    $("classroomLight").style.color = light ? COLORS.light : COLORS.mute;
    $("classroomFan").textContent = fan ? "DANG BAT" : "TAT";
    $("classroomFan").style.color = fan ? COLORS.ok : COLORS.mute;
    $("classroomMode").textContent = mode === "auto" ? "AUTO" : "MANUAL";
    $("classroomMode").style.color = mode === "auto" ? COLORS.parking : COLORS.alert;
    $("classroomAir").textContent = d.air_quality == null ? "--" : Math.round(Number(d.air_quality)) + "/100";

    var btnLight = $("btnLightToggle");
    btnLight.dataset.state = light ? "off" : "on";
    btnLight.textContent = "Den: " + (light ? "TAT" : "BAT");
    btnLight.className = "btn device-btn " + (light ? "on" : "");

    var btnFan = $("btnFanToggle");
    btnFan.dataset.state = fan ? "off" : "on";
    btnFan.textContent = "Quat: " + (fan ? "TAT" : "BAT");
    btnFan.className = "btn device-btn " + (fan ? "on" : "");

    $("btnModeToggle").textContent = "Che do: " + (mode === "auto" ? "AUTO" : "MANUAL");

    var chip = $("classroomChip");
    chip.className = "chip " + st.chip;
    chip.textContent = st.label + (d.node_status ? " / " + d.node_status : "");

    var dot = $("oledDot");
    dot.className = "oled-dot" + (d.node_status === "online" ? " on" : (d.node_status === "offline" ? " off" : ""));

    setVal("classroomStatusInput", d.status || "WAITING");
    setVal("classroomSubjectInput", d.subject || "");
    setVal("classroomTeacherInput", d.teacher || "");
    setVal("classroomStudentsInput", d.students || "");
  }

  function renderVoiceFeed(ev) {
    var ok = String(ev.result || "").toUpperCase() === "SUCCESS";
    var cmdText = ev.cmd || "?";
    if (ev.state) cmdText += " " + ev.state;
    if (ev.scene) cmdText += " " + ev.scene;
    if (ev.device) cmdText += " " + ev.device;
    voiceFeedItem(
      "<b>VOICE</b> " + esc(cmdText) +
      ' <span class="tag ' + (ok ? "ok" : "bad") + '">' + esc(String(ev.result || "")) + "</span>" +
      (ev.message ? " &middot; " + esc(ev.message) : ""),
      ok ? "voice" : "voice bad"
    );
  }

  function voiceFeedItem(html, kind) {
    var el = document.createElement("div");
    el.className = "feed-item " + (kind || "");
    el.innerHTML = "<time>" + time(new Date().toISOString()) + "</time><p>" + html + "</p>";
    var box = $("voiceFeed");
    box.insertBefore(el, box.firstChild);
    while (box.children.length > 40) box.removeChild(box.lastChild);
  }

  // =================================================================
  //  NODES
  // =================================================================
  function renderNodes(nodes) {
    if (!nodes) return;
    S.nodes = {};
    var roleColor = {
      master: "#111111", parking: COLORS.parking, pool: COLORS.pool,
      garden: COLORS.garden, expansion: "#8A8371"
    };
    var roleShort = { master: "M", parking: "P", pool: "P", garden: "G", expansion: "E" };

    $("nodeList").innerHTML = nodes.map(function (n) {
      S.nodes[n.node_id] = n;
      var color = roleColor[n.role] || "#8A8371";
      return '<div class="node">' +
        '<div class="role" style="background:' + color + '">' + (roleShort[n.role] || "?") + "</div>" +
        '<div class="info"><b>' + esc(n.name) + "</b>" +
          "<small>" + esc(n.node_id) + (n.ip_address ? " &middot; " + esc(n.ip_address) : "") +
          (n.rssi != null ? " &middot; " + n.rssi + "dBm" : "") + "</small></div>" +
        '<div class="st ' + (n.status === "online" ? "online" : "offline") + '">' + esc(n.status) + "</div>" +
      "</div>";
    }).join("") || '<p class="muted">Chua co thiet bi nao.</p>';
  }

  // =================================================================
  //  ALERTS
  // =================================================================
  function renderAlerts(data) {
    if (!data) return;
    S.alerts = data.items || [];

    var tb = $("alertTable").querySelector("tbody");
    var list = S.alertFilter === "all"
      ? S.alerts
      : S.alerts.filter(function (a) { return a.level === S.alertFilter; });

    if (!list.length) {
      tb.innerHTML = '<tr><td colspan="7" class="muted">Khong co canh bao nao.</td></tr>';
    } else {
      tb.innerHTML = list.map(function (a) {
        var cls = a.level === "critical" ? "bad" : (a.level === "warning" ? "warn" : "info");
        return "<tr>" +
          '<td><span class="tag ' + cls + '">' + esc(a.level) + "</span></td>" +
          '<td class="mono">' + dateTime(a.created_at) + "</td>" +
          "<td>" + esc(a.subsystem) + "</td>" +
          '<td class="mono">' + esc(a.code) + "</td>" +
          "<td>" + esc(a.message) + "</td>" +
          '<td class="mono">' + esc(a.node_id || "-") + "</td>" +
          "<td>" + (a.acknowledged
            ? '<span class="tag ok">Da xu ly</span>'
            : '<button class="btn btn-ghost" data-ack="' + a.id + '">OK</button>') + "</td>" +
        "</tr>";
      }).join("");
    }

    var c = data.counts;
    $("footerStat").textContent =
      "Canh bao: " + c.unacknowledged + " chua xu ly / " + c.total +
      " (critical " + c.critical + ", warning " + c.warning + ")";
  }

  // =================================================================
  //  ACTIVITY FEED
  // =================================================================
  function feed(kind, html) {
    var el = document.createElement("div");
    el.className = "feed-item " + kind;
    el.innerHTML = "<time>" + time(new Date().toISOString()) + "</time><p>" + html + "</p>";
    var box = $("activityFeed");
    box.insertBefore(el, box.firstChild);
    while (box.children.length > 60) box.removeChild(box.lastChild);
  }

  // =================================================================
  //  LOADERS
  // =================================================================
  function loadSystem() {
    return Promise.all([API.systemStatus(), API.parkingSummary(), API.poolSummary(), API.alerts({ limit: 60 })])
      .then(function (r) {
        renderKpi(r[0], r[1], r[2], r[3]);
        return r[0];
      })
      .catch(function (e) { console.warn("[system]", e); });
  }

  function loadNodes() {
    return API.nodes().then(function (d) {
      window.__nodes = d.items || [];
      renderNodes(d.items);
    }).catch(function (e) { console.warn("[nodes]", e); });
  }

  function loadParking() {
    return Promise.all([API.parkingSummary(), API.parkingLogs({ limit: 40 })])
      .then(function (r) { renderParking(r[0], r[1].items); })
      .catch(function (e) { console.warn("[parking]", e); });
  }

  function loadPool() {
    return Promise.all([API.poolSummary(), API.poolLogs(30)])
      .then(function (r) {
        S.poolLogs = r[1].entries || [];
        renderPool(r[0], r[1]);
      })
      .catch(function (e) { console.warn("[pool]", e); });
  }

  function loadGarden() {
    return Promise.all([API.gardenSummary(), API.gardenHistory({ hours: 24, limit: 160 })])
      .then(function (r) { renderGarden(r[0]); renderGardenChart(r[1].items); })
      .catch(function (e) { console.warn("[garden]", e); });
  }

  function loadClassroom() {
    return API.classroom(S.classroomRoom)
      .then(renderClassroom)
      .catch(function (e) { console.warn("[classroom]", e); });
  }

  function loadAlerts() {
    return API.alerts({ limit: 60 }).then(renderAlerts).catch(function (e) { console.warn("[alerts]", e); });
  }

  function refreshAll() {
    loadSystem(); loadNodes(); loadParking(); loadPool(); loadGarden(); loadClassroom(); loadAlerts();
  }

  // =================================================================
  //  REALTIME EVENTS
  // =================================================================
  function markDirty(key) {
    S.dirty[key] = true;
  }

  var flushTimer = null;
  function scheduleFlush(delay) {
    if (flushTimer) return;
    flushTimer = setTimeout(function () { flushTimer = null; flushDirty(); }, delay || 700);
  }

  function flushDirty() {
    var keys = Object.keys(S.dirty).filter(function (k) { return S.dirty[k]; });
    if (!keys.length) return Promise.resolve();
    keys.forEach(function (k) { S.dirty[k] = false; });
    var jobs = [];
    if (keys.indexOf("parking") >= 0) jobs.push(loadParking());
    if (keys.indexOf("pool") >= 0) jobs.push(loadPool());
    if (keys.indexOf("garden")  >= 0) jobs.push(loadGarden());
    if (keys.indexOf("alerts")  >= 0) jobs.push(loadAlerts());
    if (keys.indexOf("system")  >= 0) jobs.push(loadSystem());
    return Promise.all(jobs);
  }

  var handlers = {
    hello: function (d) {
      $("connSub").textContent = d.app + (d.mqtt_connected ? " / MQTT OK" : " / MQTT loi");
    },

    pong: function () {},

    "mqtt.status": function (d) {
      $("connSub").textContent = "Master / MQTT " + (d.connected ? "OK" : "LOI");
      toast("MQTT " + (d.connected ? "ket noi" : "mat ket noi"),
      d.error || (d.connected ? "Master da ket noi toi Broker" : "Master dang thu lai ket noi"),
      d.connected ? "ok" : "bad");
      markDirty("system");
    },

    "parking.entry": function (d) {
      feed("parking", "<b>Xe vao</b> &middot; " + esc(d.plate_number || "?") +
        " &middot; " + esc(d.full_name || "Khach") + " &middot; barrier " + esc(d.barrier_status));
      toast("Xe vao bai", (d.plate_number || "") + " - " + (d.full_name || "Khach vang lai"),
        d.auth_result === "granted" ? "ok" : "bad");
      markDirty("parking"); markDirty("system");
    },

    "parking.exit": function (d) {
      feed("parking", "<b>Xe ra</b> &middot; " + esc(d.plate_number || "?") +
        " &middot; " + (d.duration_minutes != null ? d.duration_minutes + " phut" : "") +
        (d.fee ? " &middot; phi " + shortMoney(d.fee) + "d" : ""));
      toast("Xe ra bai", (d.plate_number || "") + (d.fee ? " - phi " + money(d.fee) + " VND" : ""), "ok");
      markDirty("parking"); markDirty("system");
    },

    "pool.entry": function (d) {
      var ok = d.access_result === "granted";
      feed("pool", "<b>Vao ho</b> &middot; " + esc(d.full_name || ("Nguoi dung #" + (d.user_id || "?"))) +
        " &middot; " + (d.height_cm != null ? d.height_cm + " cm" : "?") +
        " &middot; " + esc(poolTypeLabel(d.pool_type)) +
        ' &middot; <span class="tag ' + (ok ? "ok" : "bad") + '">' +
        esc(poolResultLabel(d.access_result)) + "</span>");
      toast("Luot vao ho", poolTypeLabel(d.pool_type) + " - " +
        poolResultLabel(d.access_result), ok ? "ok" : "bad");
      markDirty("pool"); markDirty("system");
    },

    "pool.shower": function (d) {
      feed("pool", "<b>Tam trang</b> &middot; nguoi " + (d.person_detected ? "co" : "khong") +
        " &middot; voi phun <b>" + esc(d.sprayer_state || "-") + "</b>" +
        " &middot; che do " + esc(d.trigger_mode || "auto"));
      markDirty("pool");
    },

    "garden.reading": function (d) {
      var dec = d.auto_decision || {};
      feed("garden", "<b>" + esc(d.zone_name || d.node_id) + "</b> &middot; dat " + d.soil_moisture +
        "% &middot; " + d.temperature + "C &middot; nuoc " + d.water_level +
        "% &middot; bom <b>" + esc(d.pump_state) + "</b>");
      if (dec.action && dec.action !== "hold") {
        feed("system", "<b>Auto-Irrigation</b> &middot; " + esc(dec.action.toUpperCase()) + " &middot; " + esc(dec.reason));
      }
      markDirty("garden");
    },

    "garden.ack": function (d) {
      feed("garden", "<b>Ack</b> &middot; " + esc(d.node_id) + " xac nhan bom " + esc(d.pump_state));
      markDirty("garden");
    },

    "classroom.update": function (d) {
      renderClassroom(d);
      feed("classroom", "<b>Phong " + esc(d.room_id || d.room || "") + "</b> &middot; " +
        esc(statusLabel(d.status)) + " &middot; " + esc(d.subject || "--") +
        " &middot; GV " + esc(d.teacher || "--"));
      markDirty("system");
    },

    "classroom.voice": function (d) {
      renderVoiceFeed(d);
      if (String(d.result || "").toUpperCase() === "SUCCESS") {
        toast("Voice command", (d.cmd || "") + " " + (d.state || d.scene || "") + " - " + (d.message || "OK"), "ok");
      } else {
        toast("Voice command loi", d.message || "Node tu choi lenh", "bad");
      }
    },

    "alert.new": function (d) {
      feed("alert", "<b>[" + esc(d.level) + "]</b> " + esc(d.message));
      toast("Canh bao " + d.level, d.message, d.level === "critical" ? "bad" : "alert");
      markDirty("alerts"); markDirty("system");
    },

    "alert.update": function () { markDirty("alerts"); },
    "alert.delete": function () { markDirty("alerts"); markDirty("system"); },

    "node.status": function (d) {
      feed("system", "<b>" + esc(d.node_id) + "</b> &middot; " +
        (d.status === "online" ? "<b>online</b>" : "<b>offline</b>") +
        (d.ip ? " &middot; " + esc(d.ip) : ""));
      loadNodes(); markDirty("system");
    },

    "control.sent": function (d) {
      feed("system", "<b>Master -> " + esc(d.node_id) + "</b> &middot; " +
        esc((d.payload && d.payload.cmd) || "") + " " + esc((d.payload && d.payload.state) || ""));
    },

    "control.request": function (d) {
      feed("system", "<b>Yeu cau tu " + esc(d.node_id) + "</b> &middot; " + esc(d.cmd));
    }
  };

  // =================================================================
  //  UI EVENTS
  // =================================================================
  function bindUi() {
    // Alert filter tabs
    $("alertTabs").addEventListener("click", function (e) {
      var t = e.target.closest(".tab");
      if (!t) return;
      Array.prototype.forEach.call(this.querySelectorAll(".tab"), function (x) { x.classList.remove("active"); });
      t.classList.add("active");
      S.alertFilter = t.dataset.filter;
      renderAlerts({ items: S.alerts, counts: { total: S.alerts.length, unacknowledged: S.alerts.filter(function (a) { return !a.acknowledged; }).length, critical: 0, warning: 0 } });
      loadAlerts();
    });

    // Ack alert / ack all / delete
    document.addEventListener("click", function (e) {
      var ack = e.target.closest("[data-ack]");
      if (ack) {
        API.ackAlert(ack.dataset.ack).then(function () {
          toast("Da xu ly canh bao", "Canh bao #" + ack.dataset.ack, "ok");
          loadAlerts(); markDirty("system");
        }).catch(function (err) { toast("Loi", err.message, "bad"); });
        return;
      }

      // Garden control
      var btn = e.target.closest("[data-cmd]");
      if (btn) {
        var node = btn.dataset.node, cmd = btn.dataset.cmd, value = btn.dataset.value;
        if (cmd === "mode") {
          API.gardenControl({ node_id: node, auto_mode: value === "true" })
            .then(function (r) {
              toast("Che do da doi", node + " -> " + (r.mode === "auto" ? "AUTO" : "MANUAL"), "ok");
              loadGarden();
            }).catch(function (err) { toast("Loi", err.message, "bad"); });
        } else if (cmd === "pump") {
          API.gardenControl({ node_id: node, pump: value })
            .then(function (r) {
              toast("Bom tuoi", node + " -> " + (r.pump_state === "on" ? "BAT" : "TAT"), value === "on" ? "ok" : "");
              loadGarden();
            }).catch(function (err) { toast("Loi", err.message, "bad"); });
        } else if (cmd === "reboot") {
          API.sendCommand(node, { cmd: "reboot", reason: "Yeu cau tu Dashboard" })
            .then(function () { toast("Da gui lenh", "Restart " + node, "ok"); })
            .catch(function (err) { toast("Loi", err.message, "bad"); });
        }
      }
    });

    var classroomForm = $("classroomForm");
    if (classroomForm) {
      classroomForm.addEventListener("submit", function (e) {
        e.preventDefault();
        var body = {
          status: $("classroomStatusInput").value,
          subject: $("classroomSubjectInput").value.trim(),
          teacher: $("classroomTeacherInput").value.trim(),
          students: $("classroomStudentsInput").value.trim()
        };
        API.classroomControl(S.classroomRoom, body).then(function (r) {
          renderClassroom(r);
          toast("Da cap nhat phong", (r.room_id || S.classroomRoom) + " - " + statusLabel(r.status) +
            (r.delivered ? " (da gui OLED)" : " (MQTT chua ket noi)"), r.delivered ? "ok" : "alert");
          feed("classroom", "<b>Cap nhat phong</b> &middot; " + esc(statusLabel(r.status)) +
            " &middot; " + esc(r.subject || "--") + " &middot; GV " + esc(r.teacher || "--"));
        }).catch(function (err) { toast("Loi", err.message, "bad"); });
      });
    }

    var classroomQuick = $("classroomQuick");
    if (classroomQuick) {
      classroomQuick.addEventListener("click", function (e) {
        var b = e.target.closest("[data-classroom-status]");
        if (!b) return;
        var status = b.dataset.classroomStatus;
        API.classroomControl(S.classroomRoom, { status: status }).then(function (r) {
          renderClassroom(r);
          toast("Trang thai phong", statusLabel(status), "ok");
        }).catch(function (err) { toast("Loi", err.message, "bad"); });
      });
    }

    var btnClassroomRefresh = $("btnClassroomRefresh");
    if (btnClassroomRefresh) {
      btnClassroomRefresh.addEventListener("click", function () {
        loadClassroom();
        toast("Da tai lai", "Trang thai phong " + S.classroomRoom, "ok");
      });
    }

    // Dieu khien den / quat phong hoc qua MQTT (node phan hoi ACK)
    Array.prototype.forEach.call(document.querySelectorAll(".device-btn"), function (btn) {
      btn.addEventListener("click", function () {
        var body = { device: btn.dataset.device, state: btn.dataset.state };
        var label = (btn.dataset.device === "light" ? "den" : "quat") + " " + btn.dataset.state;
        API.classroomDevice(S.classroomRoom, body).then(function (r) {
          toast("Da gui lenh " + label,
            r.delivered ? "Node " + r.node_id + " se xac nhan qua ACK" : "MQTT chua ket noi",
            r.delivered ? "ok" : "alert");
        }).catch(function (err) { toast("Loi", err.message, "bad"); });
      });
    });

    var btnModeToggle = $("btnModeToggle");
    if (btnModeToggle) {
      btnModeToggle.addEventListener("click", function () {
        var current = (S.classroom && S.classroom.device_mode) === "manual" ? "auto" : "manual";
        API.sendCommand("classroom_a101", { cmd: "mode", mode: current, reason: "Dashboard" })
          .then(function () {
            toast("Da gui che do", "classroom_a101 -> " + current.toUpperCase(), "ok");
          }).catch(function (err) { toast("Loi", err.message, "bad"); });
      });
    }

    $("btnAckAll").addEventListener("click", function () {
      API.ackAll().then(function (r) {
        toast("Da xu ly tat ca", r.acknowledged + " canh bao", "ok");
        loadAlerts(); markDirty("system");
      }).catch(function (e) { toast("Loi", e.message, "bad"); });
    });

    // Resize -> ve lai bieu do
    var rz;
    window.addEventListener("resize", function () {
      clearTimeout(rz);
      rz = setTimeout(function () {
        loadParking(); loadPool(); loadGarden();
      }, 250);
    });
  }

  // =================================================================
  //  BOOT
  // =================================================================
  function startClock() {
    setInterval(function () {
      API.health().then(function (h) {
        $("serverClock").textContent = (h.time || "").slice(11, 19);
      }).catch(function () {});
    }, 5000);
  }

  function boot() {
    bindUi();
    refreshAll();
    startClock();

    var rt = new Realtime(handlers, function (state, text) {
      var dot = $("connDot");
      dot.className = "dot " + state;
      $("connText").textContent = state === "on" ? "Dashboard realtime" : text;
      if (state === "on") flushDirty();
    });
    rt.connect();
    window.__rt = rt;
    // Polling du phong (trong truong hop WebSocket bi chan)
    S.refreshTimer = setInterval(function () {
      if (rt.ws && rt.ws.readyState === WebSocket.OPEN) scheduleFlush(0);
      else refreshAll();
    }, 6000);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
