/* ===================================================================
   Lop goi REST API - Smart Campus Master
   =================================================================== */
(function (global) {
  "use strict";

  async function request(path, options) {
    const res = await fetch(path, Object.assign({
      headers: { "Content-Type": "application/json" },
    }, options || {}));

    const text = await res.text();
    let data = null;
    try { data = text ? JSON.parse(text) : null; } catch (e) { data = text; }

    if (!res.ok) {
      const msg = (data && data.detail) ? data.detail : ("HTTP " + res.status);
      throw new Error(typeof msg === "string" ? msg : JSON.stringify(msg));
    }
    return data;
  }

  const get  = p => request(p);
  const post = (p, body) => request(p, { method: "POST", body: JSON.stringify(body || {}) });
  const put  = (p, body) => request(p, { method: "PUT",  body: JSON.stringify(body || {}) });
  const del  = p => request(p, { method: "DELETE" });

  const qs = params => {
    const usable = Object.keys(params || {}).filter(k => params[k] !== undefined && params[k] !== null && params[k] !== "");
    return usable.length ? "?" + usable.map(k => encodeURIComponent(k) + "=" + encodeURIComponent(params[k])).join("&") : "";
  };

  global.API = {
    // System
    systemStatus:  () => get("/api/system/status"),
    health:        () => get("/api/health"),
    nodes:         () => get("/api/nodes"),
    controlLog:    (limit) => get("/api/control/log" + qs({ limit })),
    sendCommand:   (nodeId, body) => post("/api/nodes/" + encodeURIComponent(nodeId) + "/command", body),

    // Parking
    parkingSummary: () => get("/api/parking/summary"),
    parkingLogs:    p => get("/api/parking/logs" + qs(p)),
    occupied:       () => get("/api/parking/occupied"),
    users:          p => get("/api/parking/users" + qs(p)),

    // Smart Swimming Pool
    poolSummary:  () => get("/api/pool/summary"),
    poolLogs:     limit => get("/api/pool/logs" + qs({ limit })),
    poolControl:  body => post("/api/pool/control", body),

    // Garden
    gardenSummary: () => get("/api/garden/summary"),
    gardenHistory: p => get("/api/garden/history" + qs(p)),
    gardenLogs:    p => get("/api/garden/logs" + qs(p)),
    gardenControl: body => post("/api/garden/control", body),

    // Smart Classroom
    classrooms:      () => get("/api/classroom"),
    classroom:       roomId => get("/api/classroom/" + encodeURIComponent(roomId)),
    classroomControl: (roomId, body) => post("/api/classroom/" + encodeURIComponent(roomId) + "/control", body),
    classroomDisplay: (roomId, body) => post("/api/classroom/" + encodeURIComponent(roomId) + "/display", body),
    classroomDevice:  (roomId, body) => post("/api/classroom/" + encodeURIComponent(roomId) + "/device", body),

    // Alerts
    alerts:     p => get("/api/alerts" + qs(p)),
    ackAlert:   id => post("/api/alerts/" + id + "/ack"),
    ackAll:     () => post("/api/alerts/ack-all"),
    deleteAlert:id => del("/api/alerts/" + id),
  };
})(window);
