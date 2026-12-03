/**
 * PRISMA-ERGO — Módulo Cliente de Protección Anti-Copia, Disuasión y Trazabilidad Forense
 * Protegido conforme al Real Decreto Legislativo 1/1996 (TRLPI, Arts. 95-104) y Ley 1/2019 de Secretos Empresariales.
 * Prohibida su reproducción, descompilación, ingeniería inversa o extracción automatizada sin licencia escrita.
 */
(function () {
  const shield = {
    strictMode: true,
    licenseHolder: "Titular Propietario PRISMA-ERGO",
    licenseKey: "PRISMA-OWNR-20281231-99S-MASTER",
    canaryId: "WM-INIT-0000",
    blockedAttempts: 0,
  };

  function isEditableTarget(el) {
    if (!el) return false;
    const tag = (el.tagName || "").toUpperCase();
    return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || el.isContentEditable;
  }

  function notifyProtection(reason) {
    shield.blockedAttempts += 1;
    const toast = document.getElementById("toast");
    if (toast) {
      toast.textContent = `🛡️ Escudo PRISMA-ERGO: ${reason} (Obra protegida · Reg. Propiedad Intelectual)`;
      toast.classList.add("show");
      clearTimeout(shield._t);
      shield._t = setTimeout(() => toast.classList.remove("show"), 3200);
    }
    // Report asynchronously to audit log (best-effort)
    fetch("api/security-event", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ event_type: "CLIENT_GUARD", detail: reason }),
    }).catch(() => {});
  }

  // 1. Bloqueo de menú contextual (clic derecho) fuera de campos de formulario
  document.addEventListener("contextmenu", (e) => {
    if (!shield.strictMode || isEditableTarget(e.target)) return;
    e.preventDefault();
    notifyProtection("Clic derecho y guardado directo deshabilitados");
  });

  // 2. Bloqueo de atajos de extracción de código / guardado completo de web
  document.addEventListener("keydown", (e) => {
    if (!shield.strictMode) return;
    const key = (e.key || "").toLowerCase();
    const ctrl = e.ctrlKey || e.metaKey;

    // Ctrl+U (Ver código fuente), Ctrl+S (Guardar página completa)
    if (ctrl && (key === "u" || key === "s")) {
      e.preventDefault();
      notifyProtection(key === "u" ? "Inspección de código fuente restringida" : "Descarga de código HTML deshabilitada");
      return;
    }
    // F12 o Ctrl+Shift+I / J / C
    if (e.key === "F12" || (ctrl && e.shiftKey && (key === "i" || key === "j" || key === "c"))) {
      e.preventDefault();
      notifyProtection("Consola de inspección restringida en modo protegido");
      return;
    }
    // Copiado masivo fuera de inputs
    if (ctrl && key === "c" && !isEditableTarget(e.target)) {
      const sel = (window.getSelection ? window.getSelection().toString() : "") || "";
      if (sel.length > 140) {
        e.preventDefault();
        notifyProtection("Copiado masivo de tablas y metodología bloqueado");
      }
    }
  });

  // 3. Prevención de arrastrar SVGs, lienzos o códigos QR
  document.addEventListener("dragstart", (e) => {
    if (!shield.strictMode) return;
    const tag = (e.target?.tagName || "").toUpperCase();
    if (tag === "IMG" || tag === "SVG" || tag === "CANVAS") {
      e.preventDefault();
    }
  });

  // 4. Aviso legal disuasorio en consola por si la abren antes de cargar la página
  try {
    console.log(
      "%c⚠️ AVISO LEGAL — PRISMA-ERGO",
      "color:#ef4444; font-size:20px; font-weight:900;"
    );
    console.log(
      "%cEste software, sus matrices biomecánicas, índices (ICPE/EPESO-9) y diseño visual son propiedad intelectual exclusiva protegida por el TRLPI (RDL 1/1996, Arts. 95-104) y la Ley 1/2019 de Secretos Empresariales. Cualquier intento de scraping, copia o ingeniería inversa queda registrado.",
      "color:#0f172a; font-size:13px; font-weight:600;"
    );
  } catch (_) {}

  shield.configure = function (opts) {
    Object.assign(shield, opts || {});
    document.documentElement.setAttribute("data-prisma-canary", shield.canaryId);
    document.body.classList.toggle("prisma-no-select", !!shield.strictMode);
  };

  window.PrismaShield = shield;
})();
