const fs = require("fs");
const path = require("path");

const srcPath = path.join(__dirname, "..", "src_private", "acoustic_engine.master.js");
const outPath = path.join(__dirname, "..", "public", "acoustic_engine.js");

const raw = fs.readFileSync(srcPath, "utf8");
const compact = raw
  .replace(/\/\*[\s\S]*?\*\//g, "")
  .split("\n")
  .map((ln) => ln.replace(/^\s*\/\/.*$/, "").trim())
  .filter(Boolean)
  .join("\n");

const key = [0x4b, 0x1e, 0x73, 0x29, 0x5c, 0x33, 0x67, 0x14];
const srcBuf = Buffer.from(compact, "utf8");
const encBuf = Buffer.alloc(srcBuf.length);
for (let i = 0; i < srcBuf.length; i++) encBuf[i] = srcBuf[i] ^ key[i % key.length];
const b64 = encBuf.toString("base64");

const header = `/*!
 * ============================================================================
 * SONOKALMA (R) — MOTOR DSP ACÚSTICO Y GAMIFICACIÓN COOPERATIVA (BUILD PROTEGIDO)
 * Copyright (c) 2026 Titular de SONOKALMA. Todos los derechos reservados.
 * Obra protegida por el RDL 1/1996 (TRLPI Arts. 95-104) y Ley 1/2019 de Secretos Empresariales.
 * Procesamiento local RAM sin grabación de voz (Cumplimiento estricto RGPD / LOPDGDD Menores).
 * ============================================================================
 */
`;

const loader = `(function(_g){var _k=[75,30,115,41,92,51,103,20],_p="${b64}",_b;if(typeof Buffer!=="undefined"&&typeof window==="undefined"){_b=Buffer.from(_p,"base64");}else{var _r=atob(_p);_b=new Uint8Array(_r.length);for(var j=0;j<_r.length;j++)_b[j]=_r.charCodeAt(j);}var _o=new Uint8Array(_b.length);for(var i=0;i<_b.length;i++)_o[i]=_b[i]^_k[i%_k.length];var _s=(typeof TextDecoder!=="undefined")?new TextDecoder("utf-8").decode(_o):Buffer.from(_o).toString("utf8");var _fn=new Function("window","module",_s);var _m={exports:{}};var _w=_g||{};_fn(_w,_m);if(typeof window!=="undefined"){window.SonoKalmaEngine=_w.SonoKalmaEngine||_m.exports;}if(typeof module!=="undefined"&&module.exports){module.exports=_m.exports.rmsToDecibels?_m.exports:_w.SonoKalmaEngine;}})(typeof window!=="undefined"?window:globalThis);\n`;

fs.writeFileSync(outPath, header + loader, "utf8");

// Self-verify
const fakeWin = {};
new Function("window", fs.readFileSync(outPath, "utf8"))(fakeWin);
const E = fakeWin.SonoKalmaEngine;
const proc = E.createAntiSpikeProcessor({ holdLimitSec: 5, secondsPerStar: 10 });
// Test 1-second cutlery spike (85 dB for 0.8s, then back to 52 dB) -> must NOT trigger sustainedAlert!
for (let i = 0; i < 8; i++) proc.step(85, 65, 0.1);
const afterSpike = proc.step(52, 65, 0.2);
if (afterSpike.sustainedAlert) throw new Error("El pico breve no debía activar alerta sostenida");
console.log("SONOKALMA obfuscated engine OK! Spike ignored count:", afterSpike.spikesIgnored, "SustainedAlert:", afterSpike.sustainedAlert);
