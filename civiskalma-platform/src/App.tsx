import React, { useState, useEffect } from "react";
import { CommercialAndArchitectureView } from "./shared/components/CommercialAndArchitectureView";
import { SatelliteMobilePortal } from "./shared/components/SatelliteMobilePortal";
import { TenantProvider, useTenantConfig } from "./shared/hooks/useTenantConfig";
import { EduDashboard } from "./verticals/education/EduDashboard";
import { BizDashboard } from "./verticals/enterprise/BizDashboard";
import { BideLagunDashboard } from "./verticals/public_safety/BideLagunDashboard";

type TopSection = "workspace_dashboard" | "mobile_qr" | "commercial_arch";

const DynamicVerticalShell: React.FC = () => {
  const { state, loading, organization, switchTenant } = useTenantConfig();
  const [section, setSection] = useState<TopSection>(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get("mobile") === "1" ? "mobile_qr" : "workspace_dashboard";
  });

  useEffect(() => {
    if (organization) {
      if (organization.vertical_type === "public_safety") {
        document.title = `BIDELAGUN® Puntos Morados & Seguridad Nocturna — ${organization.name}`;
      } else if (organization.vertical_type === "education") {
        document.title = `SONOKALMA® Educación & Liga Fair Play — ${organization.name}`;
      } else {
        document.title = `CIVISWORK® Anti-Mobbing & PRL — ${organization.name}`;
      }
    }
  }, [organization]);

  if (loading || !state || !organization) {
    return (
      <div className="loading-screen">
        <div className="spinner" />
        <p>Cargando Ecosistema Multi-Vertical CIVISKALMA SUITE® v4.0...</p>
      </div>
    );
  }

  const vType = organization.vertical_type;
  const brandCode = vType === "public_safety" ? "BL" : vType === "education" ? "SK" : "CW";
  const brandName =
    vType === "public_safety"
      ? "BIDELAGUN®"
      : vType === "education"
      ? "SONOKALMA®"
      : "CIVISWORK®";
  const markClass =
    vType === "public_safety" ? "mark-safety" : vType === "education" ? "mark-edu" : "mark-biz";
  const rootTheme =
    vType === "public_safety" ? "theme-safety" : vType === "education" ? "theme-edu" : "theme-biz";

  return (
    <div className={`app-root ${rootTheme}`}>
      {/* Cabecera Global Multi-Tenant (3 Verticales Integradas: Igualdad/Puntos Morados + Educación + Empresa PRL) */}
      <header className="global-header">
        <div className="brand-block">
          <div className={`brand-mark ${markClass}`}>{brandCode}</div>
          <div>
            <div className="brand-title">
              {brandName} <span className="suite-tag">CIVISKALMA SUITE v4.0 · 3 VERTICALES</span>
            </div>
            <div className="brand-sub">{organization.default_settings.sectorSubtitle}</div>
          </div>
        </div>

        {/* Selector Camaleónico de las 3 Verticales */}
        <div className="tenant-switcher">
          <span className="switcher-lbl">Cambiar Vertical:</span>
          <div className="tenant-pills">
            {state.organizations.map((org) => {
              const active = org.id === organization.id;
              const pillCls =
                org.vertical_type === "public_safety"
                  ? "t-safety"
                  : org.vertical_type === "education"
                  ? "t-edu"
                  : "t-biz";
              const prefix =
                org.vertical_type === "public_safety"
                  ? "🟣 Igualdad / Punto Morado: "
                  : org.vertical_type === "education"
                  ? "🏫 Educación: "
                  : "🏢 Laboral PRL: ";
              return (
                <button
                  key={org.id}
                  type="button"
                  className={`tenant-btn ${active ? "active" : ""} ${pillCls}`}
                  onClick={() => {
                    switchTenant(org.id);
                    setSection("workspace_dashboard");
                  }}
                >
                  {prefix}
                  <strong>{org.name}</strong>
                </button>
              );
            })}
          </div>
        </div>

        {/* Navegación 3-en-1 */}
        <nav className="top-nav">
          <button
            type="button"
            className={section === "workspace_dashboard" ? "nav-tab active" : "nav-tab"}
            onClick={() => setSection("workspace_dashboard")}
          >
            {vType === "public_safety"
              ? "1. Simulador Usuaria + Punto Morado"
              : vType === "education"
              ? "1. Semáforo & Liga Fair Play"
              : "1. Monitor PRL & Anti-Mobbing"}
          </button>
          <button
            type="button"
            className={section === "mobile_qr" ? "nav-tab active" : "nav-tab"}
            onClick={() => setSection("mobile_qr")}
          >
            2. App Móvil QR / Satélite
          </button>
          <button
            type="button"
            className={section === "commercial_arch" ? "nav-tab active" : "nav-tab"}
            onClick={() => setSection("commercial_arch")}
          >
            3. Venta Cruzada (3 Áreas) & Arquitectura
          </button>
        </nav>
      </header>

      {/* Enrutador Dinámico por Vertical (`organization.vertical_type`) */}
      <main className="main-container">
        {section === "workspace_dashboard" &&
          (vType === "public_safety" ? (
            <BideLagunDashboard />
          ) : vType === "education" ? (
            <EduDashboard />
          ) : (
            <BizDashboard />
          ))}
        {section === "mobile_qr" && <SatelliteMobilePortal />}
        {section === "commercial_arch" && <CommercialAndArchitectureView />}
      </main>

      {/* Pie de Licencia Dinámico + Marca de Agua Legal */}
      <footer className="global-footer">
        <div>
          <strong>Licencia activa:</strong> {organization.license_key} · <strong>Entidad:</strong>{" "}
          {organization.name} · <strong>Canario Anti-Clonación:</strong> {organization.canary_id}
        </div>
        <div>
          Privacidad desde el Diseño (RGPD Art. 25):{" "}
          <strong>
            {vType === "public_safety"
              ? "Cifrado Extremo a Extremo E2EE AES-256-GCM · Autodestrucción por PIN · Complemento 112"
              : "0% grabación de audio · 0% textos literales almacenados"}
          </strong>
        </div>
      </footer>
    </div>
  );
};

export const App: React.FC = () => {
  return (
    <TenantProvider>
      <DynamicVerticalShell />
    </TenantProvider>
  );
};

export default App;
