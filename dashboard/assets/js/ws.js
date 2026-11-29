/* ===================================================================
   WebSocket realtime - nhan du lieu day truc tiep tu Master
   =================================================================== */
(function (global) {
  "use strict";

  function Realtime(handlers, statusCb) {
    this.handlers = handlers || {};
    this.statusCb = statusCb || function () {};
    this.ws = null;
    this.retry = 0;
    this.timer = null;
    this.pingTimer = null;

    var self = this;

    this.connect = function () {
      var proto = location.protocol === "https:" ? "wss:" : "ws:";
      var url = proto + "//" + location.host + "/ws";

      self.statusCb("wait", "Dang ket noi...");
      try {
        self.ws = new WebSocket(url);
      } catch (e) {
        self.statusCb("off", "Khong the mo WebSocket");
        self.scheduleReconnect();
        return;
      }

      self.ws.onopen = function () {
        self.retry = 0;
        self.statusCb("on", "Realtime hoat dong");
        self.startPing();
      };

      self.ws.onmessage = function (evt) {
        var msg;
        try { msg = JSON.parse(evt.data); } catch (e) { return; }
        var fn = self.handlers[msg.type];
        if (fn) {
          try { fn(msg.data, msg.ts); } catch (e) { console.error("[ws]", msg.type, e); }
        }
      };

      self.ws.onclose = function () {
        self.stopPing();
        self.statusCb("off", "Mat ket noi - dang lai...");
        self.scheduleReconnect();
      };

      self.ws.onerror = function () {
        if (self.ws) self.ws.close();
      };
    };
  }

  Realtime.prototype.startPing = function () {
    var self = this;
    this.stopPing();
    this.pingTimer = setInterval(function () {
      if (self.ws && self.ws.readyState === WebSocket.OPEN) self.ws.send("ping");
    }, 20000);
  };

  Realtime.prototype.stopPing = function () {
    if (this.pingTimer) { clearInterval(this.pingTimer); this.pingTimer = null; }
  };

  Realtime.prototype.scheduleReconnect = function () {
    var self = this;
    this.retry += 1;
    var delay = Math.min(1000 * this.retry, 10000);
    clearTimeout(this.timer);
    this.timer = setTimeout(function () { self.connect(); }, delay);
  };

  Realtime.prototype.send = function (payload) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(payload));
    }
  };

  global.Realtime = Realtime;
})(window);
