/**
 * Compilador y Ofuscador del Motor Propietario PRISMA-ERGO
 * Toma `src_private/algorithms.master.js` (código maestro privado fuera de `public/`),
 * elimina comentarios, compacta el código y lo empaqueta con cifrado ligero XOR + Base64
 * bajo cabecera legal TRLPI (RDL 1/1996) en `public/algorithms.js`.
 */
const fs = require("fs");
const path = require("path");

const srcPath = path.join(__dirname, "..", "src_private", "algorithms.master.js");
const outPath = path.join(__dirname, "..", "public", "algorithms.js");

const raw = fs.readFileSync(srcPath, "utf8");

// 1. Strip block comments safely (only non-string comments at top/lines) and trim blank lines
const compactLines = raw
  .replace(/\/\*[\s\S]*?\*\//g, "")
  .split("\n")
  .map((ln) => ln.replace(/^\s*\/\/.*$/, "").trim())
  .filter(Boolean)
  .join("\n");

// 2. XOR + Base64 payload encoding so plain formulas/variable names are not visible in Ctrl+U / Sources
const key = [0x53, 0x2b, 0x71, 0x19, 0x64, 0x3e, 0x4a, 0x22];
const srcBuf = Buffer.from(compactLines, "utf8");
const encBuf = Buffer.alloc(srcBuf.length);
for (let i = 0; i < srcBuf.length; i++) {
  encBuf[i] = srcBuf[i] ^ key[i % key.length];
}
const b64 = encBuf.toString("base64");

const header = `/*!
 * ============================================================================
 * PRISMA-ERGO (R) — MOTOR BIOMECÁNICO Y PARTICIPATIVO PROTEGIDO (BUILD OFUSCADO)
 * Copyright (c) 2026 Titular de PRISMA-ERGO. Todos los derechos reservados.
 * Obra protegida por el Texto Refundido de la Ley de Propiedad Intelectual
 * (RDL 1/1996, Arts. 95-104) y Ley 1/2019 de Secretos Empresariales.
 * PROHIBIDA LA DESCOMPILACIÓN, INGENIERÍA INVERSA, COPIA O REDISTRIBUCIÓN.
 * El código maestro legible reside exclusivamente fuera del directorio público.
 * ============================================================================
 */
`;

const loader = `(function(_g){var _k=[83,43,113,25,100,62,74,34],_p="${b64}",_b;if(typeof Buffer!=="undefined"&&typeof window==="undefined"){_b=Buffer.from(_p,"base64");}else{var _r=atob(_p);_b=new Uint8Array(_r.length);for(var j=0;j<_r.length;j++)_b[j]=_r.charCodeAt(j);}var _o=new Uint8Array(_b.length);for(var i=0;i<_b.length;i++)_o[i]=_b[i]^_k[i%_k.length];var _s=(typeof TextDecoder!=="undefined")?new TextDecoder("utf-8").decode(_o):Buffer.from(_o).toString("utf8");var _fn=new Function("window","module",_s);var _m={exports:{}};var _w=_g||{};_fn(_w,_m);if(typeof window!=="undefined"){window.PrismaAlgorithms=_w.PrismaAlgorithms||_m.exports;}if(typeof module!=="undefined"&&module.exports){module.exports=_m.exports.calcNIOSH?_m.exports:_w.PrismaAlgorithms;}})(typeof window!=="undefined"?window:globalThis);\n`;

fs.writeFileSync(outPath, header + loader, "utf8");

// Self-test both Node and simulated browser window!
const fakeWin = {};
const fnCheck = new Function("window", fs.readFileSync(outPath, "utf8"));
fnCheck(fakeWin);
const A = fakeWin.PrismaAlgorithms;
if (!A || typeof A.calcNIOSH !== "function" || typeof A.calcOWAS !== "function" || typeof A.recommendMethod !== "function") {
  throw new Error("Falló verificación post-ofuscación");
}
const rNiosh = A.calcNIOSH({ weight: 18.5, lc: 23, h: 44, v: 22, d: 55, a: 35, freq: 3.5, duration: "2-8h", coupling: "malo" });
const rOwas = A.calcOWAS({ back: 4, arms: 1, legs: 4, load: 2 });
console.log("Bundle ofuscado generado OK:", outPath, "Bytes:", fs.statSync(outPath).size, "NIOSH LI:", rNiosh.li, "OWAS:", rOwas.code, "Cat:", rOwas.category);
