/**
 * SONOKALMA® — Escudo Cliente Anti-Copia y Protección de Propiedad Intelectual
 * RDL 1/1996 (TRLPI Arts. 95-104) y Ley 1/2019 de Secretos Empresariales.
 */
(function () {
  const shield = {
    strictMode: true,
    licenseHolder: "Titular Propietario SONOKALMA",
    licenseKey: "SONO-OWNR-20291231-99S-MASTER",
    canaryId: "WM-SONO-0001",
  };

  function isInput(el) {
    if (!el) return false;
    const t = (el.tagName || "").toUpperCase();
    return t === "INPUT" || t === "TEXTAREA" || t === "SELECT" || el.isContentEditable;
  }

  function alertGuard(msg) {
    const toast = document.getElementById("toast");
    if (toast) {
      toast.textContent = `🛡️ Escudo SONOKALMA: ${msg} (Propiedad Intelectual Protegida)`;
      toast.classList.add("show");
      clearTimeout(shield._tm);
      shield._tm = setTimeout(() => toast.classList.remove("show"), 3000);
    }
    fetch("api/security-event", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ event_type: "CLIENT_SHIELD", detail: msg }),
    }).catch(() => {});
  }

  document.addEventListener("contextmenu", (e) => {
    if (!shield.strictMode || isInput(e.target)) return;
    e.preventDefault();
    alertGuard("Clic derecho y guardado directo deshabilitados");
  });

  document.addEventListener("keydown", (e) => {
    if (!shield.strictMode) return;
    const k = (e.key || "").toLowerCase();
    const ctrl = e.ctrlKey || e.metaKey;
    if (ctrl && (k === "u" || k === "s")) {
      e.preventDefault();
      alertGuard(k === "u" ? "Código fuente protegido" : "Guardado HTML bloqueado");
      return;
    }
    if (e.key === "F12" || (ctrl && e.shiftKey && (k === "i" || k === "j" || k === "c"))) {
      e.preventDefault();
      alertGuard("Inspección bloqueada en modo protegido");
    }
  });

  document.addEventListener("dragstart", (e) => {
    if (!shield.strictMode) return;
    const t = (e.target?.tagName || "").toUpperCase();
    if (t === "IMG" || t === "SVG" || t === "CANVAS") e.preventDefault();
  });

  shield.configure = function (opts) {
    Object.assign(shield, opts || {});
    document.documentElement.setAttribute("data-sonokalma-canary", shield.canaryId);
    document.body.classList.toggle("sono-no-select", !!shield.strictMode);
  };

  window.SonoShield = shield;
})();
