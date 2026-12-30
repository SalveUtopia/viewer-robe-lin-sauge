import * as pc from "playcanvas";

const stage = document.getElementById("stage");
const loaderEl = document.getElementById("loader");
const loaderFill = document.getElementById("loaderFill");
const loaderPct = document.getElementById("loaderPct");
const captionBar = document.getElementById("captionBar");
const autoRotateBtn = document.getElementById("autoRotateBtn");
const hotspotsLayer = document.getElementById("hotspotsLayer");
const hotspotsBtn = document.getElementById("hotspotsBtn");
const hotspotCard = document.getElementById("hotspotCard");
const hotspotCardKicker = document.getElementById("hotspotCardKicker");
const hotspotCardTitle = document.getElementById("hotspotCardTitle");
const hotspotCardBody = document.getElementById("hotspotCardBody");
const hotspotCardClose = document.getElementById("hotspotCardClose");
const cartelBtn = document.getElementById("cartelBtn");
const cartelDrawer = document.getElementById("cartelDrawer");
const cartelCloseBtn = document.getElementById("cartelCloseBtn");
const a11yBtn = document.getElementById("a11yBtn");
const a11yPanel = document.getElementById("a11yPanel");
const a11yCloseBtn = document.getElementById("a11yCloseBtn");
const skipToA11y = document.getElementById("skipToA11y");
const sheetBackdrop = document.getElementById("sheetBackdrop");
const mobileCartelBtn = document.getElementById("mobileCartelBtn");
const mobileMenuBtn = document.getElementById("mobileMenuBtn");
const mobileSheet = document.getElementById("mobileSheet");
const mobileSheetClose = document.getElementById("mobileSheetClose");
const mobileHotspotsBtn = document.getElementById("mobileHotspotsBtn");
const mobileOrbitBtn = document.getElementById("mobileOrbitBtn");
const mobileA11yBtn = document.getElementById("mobileA11yBtn");

const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) ||
  (navigator.maxTouchPoints > 1 && window.matchMedia("(pointer: coarse)").matches);

let autoRotate = !prefersReducedMotion;
if (!autoRotate) {
  autoRotateBtn.classList.remove("active");
  autoRotateBtn.setAttribute("aria-pressed", "false");
  if (mobileOrbitBtn) {
    mobileOrbitBtn.classList.remove("active");
    mobileOrbitBtn.setAttribute("aria-pressed", "false");
  }
}

const DEG2RAD = Math.PI / 180;
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const lerp = (a, b, t) => a + (b - a) * t;

const MIN_POLAR = 70 * DEG2RAD;
const MAX_POLAR = 88 * DEG2RAD;
const MIN_DIST = 0.82;
const MAX_DIST = 4.20;
const MIN_TARGET_Y = -0.24;
const MAX_TARGET_Y = 0.28;
const MIN_CAM_Y = -0.18;
const MAX_CAM_Y = 0.78;

function getPortraitDistMul() {
  const aspect = window.innerWidth / Math.max(window.innerHeight, 1);
  if (aspect >= 0.85) return 1.0;
  return lerp(1.0, 1.26, clamp((0.85 - aspect) / 0.42, 0, 1));
}

function sphericalFromPos(pos, targetY) {
  const dx = pos[0], dy = pos[1] - targetY, dz = pos[2];
  const dist = Math.hypot(dx, dy, dz);
  const polar = clamp(Math.acos(clamp(dy / Math.max(dist, 1e-6), -1, 1)), MIN_POLAR, MAX_POLAR);
  const azimuth = Math.atan2(dx, dz);
  return { azimuth, polar, dist: clamp(dist, MIN_DIST, MAX_DIST), targetY: clamp(targetY, MIN_TARGET_Y, MAX_TARGET_Y) };
}

let captionTimer = null;
function showCaption(text, ms = 3400) {
  if (!text) { captionBar.classList.remove("visible"); return; }
  captionBar.textContent = text;
  captionBar.classList.add("visible");
  clearTimeout(captionTimer);
  if (ms > 0) captionTimer = setTimeout(() => captionBar.classList.remove("visible"), ms);
}
const selectPresetRadio = (val) => { const r = document.querySelector(`input[name="preset"][value="${val}"]`); if (r) r.checked = true; };
const clearPresetRadios = () => document.querySelectorAll('input[name="preset"]').forEach((r) => { r.checked = false; });

const MOODS = {
  light:  { domeGain: new pc.Color(0.92, 0.91, 0.89), shadowOpacity: 0.72, floorOpacity: 0.55, themeColor: "#e5e1d9" },
  golden: { domeGain: new pc.Color(0.90, 0.86, 0.80), shadowOpacity: 0.78, floorOpacity: 0.62, themeColor: "#c8b69d" },
  dark:   { domeGain: new pc.Color(1.00, 1.00, 1.00), shadowOpacity: 0.88, floorOpacity: 0.72, themeColor: "#121615" }
};

function makeContactShadowCanvas() {
  const size = 512;
  const c = document.createElement("canvas");
  c.width = size; c.height = size;
  const ctx = c.getContext("2d");
  const cx = size / 2, cy = size / 2;

  ctx.save();
  ctx.translate(cx + 22, cy + 12);
  ctx.scale(1.18, 0.82);
  const gWide = ctx.createRadialGradient(0, 0, 10, 0, 0, size * 0.40);
  gWide.addColorStop(0.00, "rgba(12, 16, 14, 0.34)");
  gWide.addColorStop(0.45, "rgba(12, 16, 14, 0.14)");
  gWide.addColorStop(0.80, "rgba(12, 16, 14, 0.03)");
  gWide.addColorStop(1.00, "rgba(12, 16, 14, 0.0)");
  ctx.fillStyle = gWide;
  ctx.fillRect(-size, -size, size * 2, size * 2);
  ctx.restore();

  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(0.92, 0.74);
  const gCore = ctx.createRadialGradient(0, 0, 4, 0, 0, size * 0.25);
  gCore.addColorStop(0.00, "rgba(10, 14, 12, 0.72)");
  gCore.addColorStop(0.38, "rgba(10, 14, 12, 0.44)");
  gCore.addColorStop(0.72, "rgba(10, 14, 12, 0.12)");
  gCore.addColorStop(1.00, "rgba(10, 14, 12, 0.0)");
  ctx.fillStyle = gCore;
  ctx.fillRect(-size, -size, size * 2, size * 2);
  ctx.restore();

  return c;
}

function makeStudioFloorPoolCanvas(moodKey) {
  const size = 512;
  const c = document.createElement("canvas");
  c.width = size; c.height = size;
  const ctx = c.getContext("2d");
  const cx = size / 2, cy = size / 2;

  const g = ctx.createRadialGradient(cx, cy, 12, cx, cy, size * 0.48);
  if (moodKey === "dark") {
    g.addColorStop(0.00, "rgba(56, 70, 64, 0.62)");
    g.addColorStop(0.38, "rgba(38, 48, 44, 0.34)");
    g.addColorStop(0.72, "rgba(22, 28, 26, 0.10)");
    g.addColorStop(1.00, "rgba(16, 20, 19, 0.0)");
  } else if (moodKey === "golden") {
    g.addColorStop(0.00, "rgba(246, 234, 214, 0.58)");
    g.addColorStop(0.45, "rgba(218, 198, 170, 0.26)");
    g.addColorStop(0.82, "rgba(162, 142, 116, 0.08)");
    g.addColorStop(1.00, "rgba(148, 130, 106, 0.0)");
  } else {
    g.addColorStop(0.00, "rgba(252, 249, 243, 0.55)");
    g.addColorStop(0.48, "rgba(224, 218, 208, 0.22)");
    g.addColorStop(0.84, "rgba(186, 180, 170, 0.06)");
    g.addColorStop(1.00, "rgba(176, 170, 160, 0.0)");
  }
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return c;
}

function makeBacklightHaloCanvas(moodKey) {
  const size = 1024;
  const c = document.createElement("canvas");
  c.width = size; c.height = size;
  const ctx = c.getContext("2d");
  const cx = size * 0.50, cy = size * 0.50;

  const glow = ctx.createRadialGradient(cx, cy, 8, cx, cy, size * 0.44);
  if (moodKey === "dark") {
    glow.addColorStop(0.00, "rgba(62, 78, 72, 0.72)");
    glow.addColorStop(0.32, "rgba(42, 54, 50, 0.38)");
    glow.addColorStop(0.65, "rgba(24, 30, 28, 0.10)");
    glow.addColorStop(0.88, "rgba(18, 22, 21, 0.015)");
    glow.addColorStop(1.00, "rgba(14, 18, 17, 0.0)");
  } else if (moodKey === "golden") {
    glow.addColorStop(0.00, "rgba(255, 245, 226, 0.60)");
    glow.addColorStop(0.36, "rgba(242, 224, 194, 0.28)");
    glow.addColorStop(0.72, "rgba(210, 188, 158, 0.05)");
    glow.addColorStop(1.00, "rgba(190, 168, 140, 0.0)");
  } else {
    glow.addColorStop(0.00, "rgba(255, 253, 248, 0.66)");
    glow.addColorStop(0.38, "rgba(244, 240, 232, 0.30)");
    glow.addColorStop(0.74, "rgba(222, 217, 208, 0.05)");
    glow.addColorStop(1.00, "rgba(210, 204, 194, 0.0)");
  }
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, size, size);
  return c;
}

function makeStudioCycloramaCanvas(moodKey, scale = 1) {
  const w = Math.round(2048 * scale), h = Math.round(1024 * scale);
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  const ctx = c.getContext("2d");

  const bg = ctx.createLinearGradient(0, 0, 0, h);
  if (moodKey === "dark") {
    bg.addColorStop(0.00, "#0b0e0d");
    bg.addColorStop(0.28, "#121716");
    bg.addColorStop(0.48, "#1d2421");
    bg.addColorStop(0.62, "#151a18");
    bg.addColorStop(0.76, "#101413");
    bg.addColorStop(1.00, "#090c0b");
  } else if (moodKey === "golden") {
    bg.addColorStop(0.00, "#9c8a72");
    bg.addColorStop(0.26, "#b9a68d");
    bg.addColorStop(0.47, "#d6c5ad");
    bg.addColorStop(0.60, "#c2af96");
    bg.addColorStop(0.74, "#ae9b82");
    bg.addColorStop(1.00, "#94826b");
  } else {
    bg.addColorStop(0.00, "#c8c2b7");
    bg.addColorStop(0.26, "#dbd6cd");
    bg.addColorStop(0.47, "#eae6de");
    bg.addColorStop(0.60, "#dcd7ce");
    bg.addColorStop(0.74, "#cfc9be");
    bg.addColorStop(1.00, "#beb8ad");
  }
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  const gobo = document.createElement("canvas");
  gobo.width = w; gobo.height = h;
  const gctx = gobo.getContext("2d");
  gctx.save();
  gctx.filter = `blur(${Math.round(26 * scale)}px)`;
  for (let i = 0; i < 8; i++) {
    const baseCx = ((i + 0.35) / 8) * w;
    const cy = h * 0.45;
    const isMajor = i % 2 === 0;
    const pw = (isMajor ? 140 : 95) * scale;
    const ph = (isMajor ? 330 : 260) * scale;
    const alpha = moodKey === "dark"
      ? (isMajor ? 0.16 : 0.09)
      : moodKey === "golden"
      ? (isMajor ? 0.34 : 0.20)
      : (isMajor ? 0.28 : 0.16);
    const fill = moodKey === "dark"
      ? `rgba(176, 198, 188, ${alpha})`
      : moodKey === "golden"
      ? `rgba(255, 244, 224, ${alpha})`
      : `rgba(255, 254, 250, ${alpha})`;
    const gap = 16 * scale;
    const cw = (pw - gap) / 2, ch = (ph - gap) / 2;
    for (const shift of [-w, 0, w]) {
      const cx = baseCx + shift;
      if (cx < -pw || cx > w + pw) continue;
      gctx.save();
      gctx.translate(cx, cy);
      gctx.transform(1, -0.07, -0.14, 1, 0, 0);
      gctx.fillStyle = fill;
      gctx.fillRect(-pw / 2, -ph / 2, cw, ch);
      gctx.fillRect(-pw / 2 + cw + gap, -ph / 2, cw, ch);
      gctx.fillRect(-pw / 2, -ph / 2 + ch + gap, cw, ch);
      gctx.fillRect(-pw / 2 + cw + gap, -ph / 2 + ch + gap, cw, ch);
      gctx.restore();
    }
  }
  gctx.restore();
  ctx.drawImage(gobo, 0, 0);

  const cove = ctx.createLinearGradient(0, h * 0.56, 0, h * 0.68);
  const coveCol = moodKey === "dark" ? "rgba(0, 0, 0, 0.26)" : "rgba(44, 42, 38, 0.085)";
  cove.addColorStop(0.0, "rgba(0,0,0,0)");
  cove.addColorStop(0.5, coveCol);
  cove.addColorStop(1.0, "rgba(0,0,0,0)");
  ctx.fillStyle = cove;
  ctx.fillRect(0, h * 0.56, w, h * 0.12);

  // Subtle dithering via a tiny tiled 128x128 canvas (fast startup, avoids 8 MB pixel loop)
  const tile = document.createElement("canvas");
  tile.width = 128; tile.height = 128;
  const tctx = tile.getContext("2d");
  const imgData = tctx.createImageData(128, 128);
  const d = imgData.data;
  let seed = moodKey === "dark" ? 9187 : moodKey === "golden" ? 5413 : 2089;
  for (let i = 0; i < d.length; i += 4) {
    seed = (seed * 1664525 + 1013904223) | 0;
    const v = (seed >>> 16) & 0xff;
    d[i] = d[i + 1] = d[i + 2] = v;
    d[i + 3] = moodKey === "dark" ? 5 : 6;
  }
  tctx.putImageData(imgData, 0, 0);
  const pat = ctx.createPattern(tile, "repeat");
  if (pat) {
    ctx.fillStyle = pat;
    ctx.fillRect(0, 0, w, h);
  }

  return c;
}

const GSPLAT_MODIFIER_WGSL = `
uniform uReveal: f32;
uniform uTime: f32;
uniform uBreath: f32;

fn modifySplatCenter(center: ptr<function, vec3f>) {
  let hemW = smoothstep(0.08, -0.62, (*center).y);
  let swayX = sin(uniform.uTime * 1.10 + (*center).y * 4.2 + (*center).x * 3.1) * 0.0016 * hemW * uniform.uBreath;
  let swayZ = cos(uniform.uTime * 0.88 + (*center).y * 3.6 + (*center).z * 2.8) * 0.0012 * hemW * uniform.uBreath;
  (*center).x = (*center).x + swayX;
  (*center).z = (*center).z + swayZ;
}

fn modifySplatRotationScale(originalCenter: vec3f, modifiedCenter: vec3f, rotation: ptr<function, vec4f>, scale: ptr<function, vec3f>) {
  let vis = 1.0 - smoothstep(uniform.uReveal - 0.24, uniform.uReveal, originalCenter.y);
  *scale = (*scale) * vis;
}

fn modifySplatColor(center: vec3f, color: ptr<function, vec4f>) {
  let vis = 1.0 - smoothstep(uniform.uReveal - 0.24, uniform.uReveal, center.y);
  let edge = vis * (1.0 - vis) * 4.0;
  *color = vec4f((*color).xyz + vec3f(0.14, 0.12, 0.08) * edge, (*color).w * vis);
}
`;

const GSPLAT_MODIFIER_GLSL = `
uniform float uReveal;
uniform float uTime;
uniform float uBreath;

void modifySplatCenter(inout vec3 center) {
  float hemW = smoothstep(0.08, -0.62, center.y);
  float swayX = sin(uTime * 1.10 + center.y * 4.2 + center.x * 3.1) * 0.0016 * hemW * uBreath;
  float swayZ = cos(uTime * 0.88 + center.y * 3.6 + center.z * 2.8) * 0.0012 * hemW * uBreath;
  center.x += swayX;
  center.z += swayZ;
}

void modifySplatRotationScale(vec3 originalCenter, vec3 modifiedCenter, inout vec4 rotation, inout vec3 scale) {
  float vis = 1.0 - smoothstep(uReveal - 0.24, uReveal, originalCenter.y);
  scale *= vis;
}

void modifySplatColor(vec3 center, inout vec4 color) {
  float vis = 1.0 - smoothstep(uReveal - 0.24, uReveal, center.y);
  float edge = vis * (1.0 - vis) * 4.0;
  color = vec4(color.xyz + vec3(0.14, 0.12, 0.08) * edge, color.w * vis);
}
`;

async function fileExists(url) {
  try {
    const res = await fetch(url, { method: "HEAD" });
    return res.ok;
  } catch {
    return false;
  }
}

async function loadMuseumContent() {
  const res = await fetch("./content.json");
  if (!res.ok) throw new Error(`Impossible de charger content.json (${res.status})`);
  return res.json();
}

async function main() {
  const content = await loadMuseumContent();
  const params = new URLSearchParams(window.location.search);

  // Build PRESETS from external content.json
  const PRESETS = {};
  for (const [key, p] of Object.entries(content.presets)) {
    PRESETS[key] = { ...sphericalFromPos(p.pos, p.targetY), fov: p.fov };
  }

  let currentLang = params.get("lang") || content.defaultLang || "fr";
  if (!content.locales[currentLang]) currentLang = "fr";
  let activeHotspotId = null;
  let hotspotsVisible = true;
  const hotspotPins = [];

  const kioskEnabled = params.get("kiosk") === "1" || Boolean(content.kiosk?.enabledByDefault);
  const kioskTimeoutSec = Number(params.get("kioskTimeout") || content.kiosk?.inactivityResetSeconds || 60);
  if (kioskEnabled) document.body.classList.add("is-kiosk");

  const getLocale = () => content.locales[currentLang] || content.locales.fr;

  function renderCartelAndA11y() {
    const loc = getLocale();
    document.documentElement.lang = currentLang;
    document.title = loc.pageTitle;

    document.getElementById("brandMain").textContent = loc.titleMain;
    document.getElementById("brandAccent").textContent = loc.titleAccent;
    document.getElementById("brandSub").textContent = loc.collectionTag;
    document.getElementById("loaderMain").textContent = loc.titleMain;
    document.getElementById("loaderAccent").textContent = loc.titleAccent;

    stage.setAttribute("aria-label", loc.ui.stageAria);
    skipToA11y.textContent = loc.ui.skipToAccessible;
    document.getElementById("moodGroup").setAttribute("aria-label", loc.ui.moodLabel);
    document.getElementById("viewsNav").setAttribute("aria-label", loc.ui.viewsLabel);
    document.getElementById("a11yControls").setAttribute("aria-label", loc.ui.controlsLabel);
    document.getElementById("kioskBadge").textContent = `${loc.ui.kioskNotice} (${kioskTimeoutSec}s)`;

    for (const [mKey, label] of Object.entries(loc.ui.moods)) {
      const el = document.querySelector(`[data-mood="${mKey}"]`);
      if (el) el.textContent = label;
      const mEl = document.querySelector(`[data-mobile-mood="${mKey}"]`);
      if (mEl) mEl.textContent = label;
    }
    for (const [pKey, pObj] of Object.entries(loc.ui.presets)) {
      const el = document.querySelector(`[data-preset="${pKey}"]`);
      if (el) el.textContent = pObj.label;
    }

    document.getElementById("orbitBtnLabel").textContent = loc.ui.orbit;
    autoRotateBtn.title = loc.ui.orbitTitle;
    document.getElementById("cartelBtnLabel").textContent = loc.ui.cartel;
    cartelBtn.title = loc.ui.cartelTitle;
    document.getElementById("hotspotsBtnLabel").textContent = loc.ui.hotspots;
    hotspotsBtn.title = loc.ui.hotspotsTitle;
    document.getElementById("a11yBtnLabel").textContent = loc.ui.accessible;
    a11yBtn.title = loc.ui.accessibleTitle;

    // Mobile sheet & topbar labels
    const isEn = currentLang === "en";
    const mobileCartelLabel = document.getElementById("mobileCartelLabel");
    if (mobileCartelLabel) mobileCartelLabel.textContent = loc.ui.cartel;
    if (mobileMenuBtn) mobileMenuBtn.setAttribute("aria-label", isEn ? "Settings & options" : "Options et réglages");
    const mobileSheetHeading = document.getElementById("mobileSheetHeading");
    if (mobileSheetHeading) mobileSheetHeading.textContent = isEn ? "Options" : "Options";
    if (mobileSheetClose) mobileSheetClose.textContent = loc.ui.close;
    const mobileMoodLabel = document.getElementById("mobileMoodLabel");
    if (mobileMoodLabel) mobileMoodLabel.textContent = loc.ui.moodLabel;
    const mobileDisplayLabel = document.getElementById("mobileDisplayLabel");
    if (mobileDisplayLabel) mobileDisplayLabel.textContent = isEn ? "Display" : "Affichage";
    const mobileHotspotsLabel = document.getElementById("mobileHotspotsLabel");
    if (mobileHotspotsLabel) mobileHotspotsLabel.textContent = loc.ui.hotspots;
    const mobileOrbitLabel = document.getElementById("mobileOrbitLabel");
    if (mobileOrbitLabel) mobileOrbitLabel.textContent = loc.ui.orbit;
    const mobileLangLabel = document.getElementById("mobileLangLabel");
    if (mobileLangLabel) mobileLangLabel.textContent = isEn ? "Language" : "Langue";
    const mobileA11yLabel = document.getElementById("mobileA11yLabel");
    if (mobileA11yLabel) mobileA11yLabel.textContent = isEn ? "Accessibility & camera" : "Accessibilité & caméra";
    const mobileA11yBtnLabel = document.getElementById("mobileA11yBtnLabel");
    if (mobileA11yBtnLabel) mobileA11yBtnLabel.textContent = loc.ui.accessible;
    document.querySelectorAll("[data-mobile-lang]").forEach((btn) => {
      btn.classList.toggle("active", btn.getAttribute("data-mobile-lang") === currentLang);
    });
    const camAria = {
      left: loc.ui.rotLeft, right: loc.ui.rotRight,
      zoomIn: loc.ui.zoomIn, zoomOut: loc.ui.zoomOut, reset: loc.ui.resetView
    };
    document.querySelectorAll("[data-cam-action]").forEach((btn) => {
      const act = btn.getAttribute("data-cam-action");
      if (camAria[act]) btn.setAttribute("aria-label", camAria[act]);
    });

    cartelCloseBtn.textContent = loc.ui.close;
    a11yCloseBtn.textContent = loc.ui.close;
    hotspotCardClose.textContent = loc.ui.close;

    document.getElementById("btnRotLeft").setAttribute("aria-label", loc.ui.rotLeft);
    document.getElementById("btnRotLeft").title = `${loc.ui.rotLeft} (←)`;
    document.getElementById("btnRotRight").setAttribute("aria-label", loc.ui.rotRight);
    document.getElementById("btnRotRight").title = `${loc.ui.rotRight} (→)`;
    document.getElementById("btnZoomIn").setAttribute("aria-label", loc.ui.zoomIn);
    document.getElementById("btnZoomIn").title = `${loc.ui.zoomIn} (+)`;
    document.getElementById("btnZoomOut").setAttribute("aria-label", loc.ui.zoomOut);
    document.getElementById("btnZoomOut").title = `${loc.ui.zoomOut} (-)`;
    document.getElementById("btnResetView").setAttribute("aria-label", loc.ui.resetView);
    document.getElementById("btnResetView").title = `${loc.ui.resetView} (R)`;

    // Cartel Drawer
    document.getElementById("cartelEyebrow").textContent = loc.cartel.eyebrow;
    document.getElementById("cartelHeading").textContent = loc.cartel.heading;
    const cartelList = document.getElementById("cartelList");
    cartelList.innerHTML = "";
    for (const f of loc.cartel.fields) {
      const row = document.createElement("div");
      row.className = "cartel-row";
      const dt = document.createElement("dt");
      dt.textContent = f.label;
      const dd = document.createElement("dd");
      dd.textContent = f.value;
      row.append(dt, dd);
      cartelList.appendChild(row);
    }
    document.getElementById("cartelFootnote").textContent = loc.cartel.note;

    // Accessible RGAA Panel
    document.getElementById("a11yHeading").textContent = loc.accessibleDoc.heading;
    document.getElementById("a11yIntro").textContent = loc.accessibleDoc.intro;
    const a11ySections = document.getElementById("a11ySections");
    a11ySections.innerHTML = "";
    for (const sec of loc.accessibleDoc.sections) {
      const div = document.createElement("section");
      div.className = "a11y-section";
      const h3 = document.createElement("h3");
      h3.textContent = sec.title;
      const p = document.createElement("p");
      p.textContent = sec.text;
      div.append(h3, p);
      a11ySections.appendChild(div);
    }
    document.getElementById("a11yKeyboard").textContent = loc.accessibleDoc.keyboardHelp;

    // Update hotspot pin labels & active card
    for (const item of hotspotPins) {
      const hLoc = item.data[currentLang] || item.data.fr;
      item.titleEl.textContent = hLoc.label;
      item.btn.setAttribute("aria-label", `${loc.ui.hotspotDetailHint} ${item.data.code} : ${hLoc.label}`);
    }
    if (activeHotspotId) {
      const found = content.hotspots.find((h) => h.id === activeHotspotId);
      if (found) updateHotspotCardContent(found);
    }
  }

  function updateHotspotCardContent(h) {
    const loc = getLocale();
    const hLoc = h[currentLang] || h.fr;
    hotspotCardKicker.textContent = `${loc.ui.hotspotDetailHint} ${h.code}`;
    hotspotCardTitle.textContent = hLoc.label;
    hotspotCardBody.textContent = hLoc.detail;
  }

  function closeHotspotCard() {
    activeHotspotId = null;
    hotspotCard.classList.remove("open");
    document.body.classList.remove("hotspot-open");
    for (const item of hotspotPins) item.btn.setAttribute("aria-expanded", "false");
  }

  function openDrawer(drawer, triggerBtn) {
    const isOpen = drawer.classList.contains("open");
    closeAllDrawers();
    if (!isOpen) {
      drawer.classList.add("open");
      drawer.setAttribute("aria-hidden", "false");
      if (sheetBackdrop) {
        sheetBackdrop.classList.add("open");
        sheetBackdrop.setAttribute("aria-hidden", "false");
      }
      if (triggerBtn) {
        triggerBtn.classList.add("active");
        triggerBtn.setAttribute("aria-expanded", "true");
      }
      if (drawer === cartelDrawer && mobileCartelBtn) {
        mobileCartelBtn.classList.add("active");
        mobileCartelBtn.setAttribute("aria-expanded", "true");
      }
    }
  }

  function closeAllDrawers() {
    cartelDrawer.classList.remove("open");
    cartelDrawer.setAttribute("aria-hidden", "true");
    cartelBtn.classList.remove("active");
    cartelBtn.setAttribute("aria-expanded", "false");
    if (mobileCartelBtn) {
      mobileCartelBtn.classList.remove("active");
      mobileCartelBtn.setAttribute("aria-expanded", "false");
    }

    a11yPanel.classList.remove("open");
    a11yPanel.setAttribute("aria-hidden", "true");
    a11yBtn.classList.remove("active");
    a11yBtn.setAttribute("aria-expanded", "false");

    if (mobileSheet) {
      mobileSheet.classList.remove("open");
      mobileSheet.setAttribute("aria-hidden", "true");
    }
    if (mobileMenuBtn) {
      mobileMenuBtn.classList.remove("active");
      mobileMenuBtn.setAttribute("aria-expanded", "false");
    }
    if (sheetBackdrop) {
      sheetBackdrop.classList.remove("open");
      sheetBackdrop.setAttribute("aria-hidden", "true");
    }
  }

  const canvas = document.createElement("canvas");
  canvas.style.cssText = "width:100%;height:100%;display:block;opacity:0;";
  canvas.style.transition = prefersReducedMotion ? "none" : "opacity 620ms cubic-bezier(0.22, 1, 0.36, 1)";
  stage.appendChild(canvas);

  const device = await pc.createGraphicsDevice(canvas, {
    deviceTypes: [pc.DEVICETYPE_WEBGPU, pc.DEVICETYPE_WEBGL2],
    antialias: false,
    alpha: false,
    powerPreference: "high-performance"
  });
  const basePixelRatio = isMobile ? Math.min(window.devicePixelRatio || 1, 1.5) : Math.min(window.devicePixelRatio || 1, 2);
  let currentPixelRatio = basePixelRatio;
  device.maxPixelRatio = currentPixelRatio;

  // Model selection: progressive LOD streaming by default (instant coarse preview -> full 4.36M),
  // with explicit overrides (?quality=kiosk, ?quality=mobile, ?fast=1, ?fast=2).
  const fast = params.get("fast");
  const qualityParam = params.get("quality");
  let modelUrl = content.models.kiosk;
  if (fast === "1") {
    modelUrl = content.models.compressed;
  } else if (fast === "2") {
    modelUrl = content.models.reference;
  } else if (qualityParam === "kiosk") {
    modelUrl = content.models.kiosk;
  } else if (qualityParam === "mobile") {
    if (content.models.mobile && await fileExists(content.models.mobile)) {
      modelUrl = content.models.mobile;
    }
  } else if (content.models.lod && await fileExists(content.models.lod)) {
    modelUrl = content.models.lod;
  } else if (isMobile && content.models.mobile && await fileExists(content.models.mobile)) {
    modelUrl = content.models.mobile;
  }
  const modelFilename = modelUrl.split("/").pop();
  const isLodStream = modelFilename === "lod-meta.json";
  const isWebGPU = Boolean(device.isWebGPU);

  // Reuse <head> prefetch if it matches modelUrl, otherwise start fetching SOG now
  // so it downloads in parallel with WebGPU/canvas/cyclorama initialization.
  let modelFetchPromise = null;
  const prefetched = window.__sogPrefetch;
  window.__sogPrefetch = null;
  if (prefetched && prefetched.url === modelUrl) {
    modelFetchPromise = prefetched.promise;
  } else {
    if (prefetched) prefetched.abort();
    if (modelFilename.endsWith(".sog")) {
      modelFetchPromise = fetch(modelUrl);
      modelFetchPromise.catch(() => {});
    }
  }

  const createOptions = new pc.AppOptions();
  createOptions.graphicsDevice = device;
  createOptions.componentSystems = [
    pc.RenderComponentSystem,
    pc.CameraComponentSystem,
    pc.LightComponentSystem,
    pc.GSplatComponentSystem
  ];
  createOptions.resourceHandlers = [
    pc.TextureHandler,
    pc.ContainerHandler,
    pc.GSplatHandler
  ];

  const app = new pc.AppBase(canvas);
  app.init(createOptions);
  app.setCanvasFillMode(pc.FILLMODE_FILL_WINDOW);
  app.setCanvasResolution(pc.RESOLUTION_AUTO);

  if (app.scene.gsplat) {
    if (isWebGPU && typeof pc.GSPLAT_RENDERER_RASTER_GPU_SORT !== "undefined") {
      app.scene.gsplat.renderer = pc.GSPLAT_RENDERER_RASTER_GPU_SORT;
    }
    app.scene.gsplat.minPixelSize = 0;
    app.scene.gsplat.antiAlias = true;
    app.scene.gsplat.antiAliasFilterSize = 0.3;
    app.scene.gsplat.colorUpdateAngle = 0.25;
    app.scene.gsplat.colorUpdateDistance = isMobile ? 0.08 : 0.02;
    app.scene.gsplat.radialSorting = true;
    if ("splatBudget" in app.scene.gsplat) app.scene.gsplat.splatBudget = isMobile ? 1500000 : 5000000;
    if ("useTonemap" in app.scene.gsplat) app.scene.gsplat.useTonemap = false;
    if (isLodStream) {
      // Boot on coarse LOD 2 (single 3.1 MB chunk) first so the dress appears immediately,
      // then unlock LOD 1/0 progressive refinement once LOD 2 is on screen.
      if ("lodRangeMin" in app.scene.gsplat) app.scene.gsplat.lodRangeMin = 2;
      if ("lodRangeMax" in app.scene.gsplat) app.scene.gsplat.lodRangeMax = 2;
      if ("lodBaseDistance" in app.scene.gsplat) app.scene.gsplat.lodBaseDistance = isMobile ? 2.4 : 3.2;
      if ("lodMultiplier" in app.scene.gsplat) app.scene.gsplat.lodMultiplier = 1.6;
    }
  }

  window.addEventListener("resize", () => {
    device.maxPixelRatio = currentPixelRatio;
    app.resizeCanvas();
  });

  const cameraEntity = new pc.Entity("Camera");
  cameraEntity.addComponent("camera", {
    clearColor: new pc.Color(0.90, 0.88, 0.85, 1),
    fov: 35,
    nearClip: 0.05,
    farClip: 60,
    toneMapping: pc.TONEMAP_NONE
  });
  app.root.addChild(cameraEntity);

  let currentMood = content.defaultMood || document.documentElement.getAttribute("data-theme") || "light";
  const makeTex = (canvasEl, repeatU = false) => {
    const tex = new pc.Texture(device, {
      format: pc.PIXELFORMAT_RGBA8, mipmaps: true,
      minFilter: pc.FILTER_LINEAR_MIPMAP_LINEAR, magFilter: pc.FILTER_LINEAR,
      addressU: repeatU ? pc.ADDRESS_REPEAT : pc.ADDRESS_CLAMP_TO_EDGE,
      addressV: pc.ADDRESS_CLAMP_TO_EDGE
    });
    tex.setSource(canvasEl);
    return tex;
  };
  // Cyclorama is heavily blurred: 1024x512 desktop / 717x358 mobile is visually identical & 4x faster to build
  const cycloramaScale = isMobile ? 0.35 : 0.5;
  const domeTextures = {};
  const floorTextures = {};
  const haloTextures = {};
  function ensureMoodTextures(moodKey) {
    if (!domeTextures[moodKey]) domeTextures[moodKey] = makeTex(makeStudioCycloramaCanvas(moodKey, cycloramaScale), true);
    if (!floorTextures[moodKey]) floorTextures[moodKey] = makeTex(makeStudioFloorPoolCanvas(moodKey), false);
    if (!haloTextures[moodKey]) haloTextures[moodKey] = makeTex(makeBacklightHaloCanvas(moodKey), false);
  }
  ensureMoodTextures(currentMood);

  const domeMat = new pc.StandardMaterial();
  domeMat.useLighting = false;
  domeMat.emissive.copy(MOODS[currentMood].domeGain);
  domeMat.emissiveMap = domeTextures[currentMood];
  domeMat.cull = pc.CULLFACE_FRONT;
  domeMat.depthWrite = false;
  domeMat.update();

  const envDome = new pc.Entity("EnvDome");
  envDome.addComponent("render", { type: "sphere", material: domeMat });
  envDome.setLocalScale(32, 32, 32);
  app.root.addChild(envDome);

  const haloMat = new pc.StandardMaterial();
  haloMat.useLighting = false;
  haloMat.emissive.set(1, 1, 1);
  haloMat.emissiveMap = haloTextures[currentMood];
  haloMat.opacityMap = haloTextures[currentMood];
  haloMat.opacityMapChannel = "a";
  haloMat.blendType = pc.BLEND_NORMAL;
  haloMat.depthWrite = false;
  haloMat.depthTest = true;
  haloMat.update();

  const backlightHalo = new pc.Entity("StudioBacklightHalo");
  backlightHalo.addComponent("render", { type: "plane", material: haloMat });
  backlightHalo.setLocalScale(16.0, 1, 16.0);
  app.root.addChild(backlightHalo);

  const floorMat = new pc.StandardMaterial();
  floorMat.useLighting = false;
  floorMat.emissive.set(1, 1, 1);
  floorMat.emissiveMap = floorTextures[currentMood];
  floorMat.opacityMap = floorTextures[currentMood];
  floorMat.opacityMapChannel = "a";
  floorMat.opacity = MOODS[currentMood].floorOpacity;
  floorMat.blendType = pc.BLEND_NORMAL;
  floorMat.depthWrite = false;
  floorMat.depthTest = true;
  floorMat.update();

  const floorPool = new pc.Entity("StudioFloorPool");
  floorPool.addComponent("render", { type: "plane", material: floorMat });
  floorPool.setLocalPosition(0, -0.648, 0);
  floorPool.setLocalScale(3.8, 1, 3.8);
  app.root.addChild(floorPool);

  const shadowTex = new pc.Texture(device, {
    format: pc.PIXELFORMAT_RGBA8, mipmaps: false,
    minFilter: pc.FILTER_LINEAR, magFilter: pc.FILTER_LINEAR,
    addressU: pc.ADDRESS_CLAMP_TO_EDGE, addressV: pc.ADDRESS_CLAMP_TO_EDGE
  });
  shadowTex.setSource(makeContactShadowCanvas());
  const shadowMat = new pc.StandardMaterial();
  shadowMat.useLighting = false;
  shadowMat.emissive.set(0.03, 0.04, 0.035);
  shadowMat.opacityMap = shadowTex;
  shadowMat.opacityMapChannel = "a";
  shadowMat.opacity = MOODS[currentMood].shadowOpacity;
  shadowMat.blendType = pc.BLEND_NORMAL;
  shadowMat.depthWrite = false;
  shadowMat.depthTest = true;
  shadowMat.update();

  const shadowEntity = new pc.Entity("ContactShadow");
  shadowEntity.addComponent("render", { type: "plane", material: shadowMat });
  shadowEntity.setLocalPosition(0, -0.640, 0);
  shadowEntity.setLocalScale(1.18, 1, 1.18);
  app.root.addChild(shadowEntity);

  const themeColorMeta = document.querySelector('meta[name="theme-color"]');
  function applyMood(moodKey) {
    currentMood = moodKey;
    const m = MOODS[moodKey] || MOODS.light;
    ensureMoodTextures(moodKey);
    document.documentElement.setAttribute("data-theme", moodKey);
    if (themeColorMeta && m.themeColor) themeColorMeta.setAttribute("content", m.themeColor);
    const radio = document.querySelector(`input[name="theme"][value="${moodKey}"]`);
    if (radio) radio.checked = true;
    document.querySelectorAll("[data-mobile-mood]").forEach((btn) => {
      btn.classList.toggle("active", btn.getAttribute("data-mobile-mood") === moodKey);
    });
    domeMat.emissive.copy(m.domeGain);
    domeMat.emissiveMap = domeTextures[moodKey];
    domeMat.update();
    haloMat.emissiveMap = haloTextures[moodKey];
    haloMat.opacityMap = haloTextures[moodKey];
    haloMat.update();
    floorMat.emissiveMap = floorTextures[moodKey];
    floorMat.opacityMap = floorTextures[moodKey];
    floorMat.opacity = m.floorOpacity;
    floorMat.update();
    shadowMat.opacity = m.shadowOpacity;
    shadowMat.update();
  }

  const cur = {
    azimuth: PRESETS.front.azimuth - (prefersReducedMotion ? 0 : 0.32),
    polar: PRESETS.front.polar,
    dist: PRESETS.front.dist + (prefersReducedMotion ? 0 : 0.40),
    targetY: PRESETS.front.targetY - (prefersReducedMotion ? 0 : 0.05),
    fov: PRESETS.front.fov
  };
  const goal = { ...cur };
  const parallax = { targetX: 0, targetY: 0, curX: 0, curY: 0 };
  let anim = null;
  let modelReady = false;
  let splatComp = null;
  let hasWorkModifier = false;
  let revealActive = false;
  let revealT0 = 0;
  let elapsed = 0;
  let fpsSmooth = 60;
  let lastAdaptMs = 0;
  let lastActivityMs = performance.now();

  const shortestAngleDelta = (from, to) => {
    let d = ((to - from + Math.PI) % (Math.PI * 2)) - Math.PI;
    return d < -Math.PI ? d + Math.PI * 2 : d;
  };

  const screenPos = new pc.Vec3();
  const camPosVec = new pc.Vec3();

  function updateHotspotProjections() {
    if (!hotspotsVisible || !modelReady) return;
    camPosVec.copy(cameraEntity.getPosition());
    const camHorizLen = Math.max(Math.hypot(camPosVec.x, camPosVec.z), 1e-4);
    const camDirX = camPosVec.x / camHorizLen;
    const camDirZ = camPosVec.z / camHorizLen;

    for (const item of hotspotPins) {
      cameraEntity.camera.worldToScreen(item.worldPos, screenPos);
      if (screenPos.z <= 0) {
        item.btn.style.display = "none";
        continue;
      }
      item.btn.style.display = "inline-flex";
      item.btn.style.left = `${screenPos.x}px`;
      item.btn.style.top = `${screenPos.y}px`;

      // Subtle depth cue when hotspot sits on opposite face of the dress
      const pLen = Math.max(Math.hypot(item.worldPos.x, item.worldPos.z), 1e-4);
      const dot = (item.worldPos.x / pLen) * camDirX + (item.worldPos.z / pLen) * camDirZ;
      item.btn.classList.toggle("is-occluded", dot < -0.15 && activeHotspotId !== item.data.id);
    }
  }

  function applyCameraFromState() {
    const az = cur.azimuth + parallax.curX * 0.026;
    const pol = clamp(cur.polar + parallax.curY * 0.014, MIN_POLAR, MAX_POLAR);
    const sinP = Math.sin(pol), cosP = Math.cos(pol);
    const x = cur.dist * sinP * Math.sin(az);
    const y = clamp(cur.targetY + cur.dist * cosP, MIN_CAM_Y, MAX_CAM_Y);
    const z = cur.dist * sinP * Math.cos(az);
    cameraEntity.setPosition(x, y, z);
    cameraEntity.lookAt(0, cur.targetY, 0);
    document.body.classList.toggle("is-macro", cur.dist < 1.95);

    const dirLen = Math.max(Math.hypot(x, z), 1e-4);
    const bx = -(x / dirLen) * 8.2;
    const bz = -(z / dirLen) * 8.2;
    backlightHalo.setPosition(bx, cur.targetY + 0.25, bz);
    backlightHalo.lookAt(x, y, z);
    backlightHalo.rotateLocal(90, 0, 0);
    if (Math.abs(cameraEntity.camera.fov - cur.fov) > 0.01) cameraEntity.camera.fov = cur.fov;
    updateHotspotProjections();
  }

  function goToView(view, noteText = "", duration = 840) {
    const endFov = view.fov ?? 35;
    const endDist = clamp(view.dist * getPortraitDistMul(), MIN_DIST, MAX_DIST);
    if (prefersReducedMotion) {
      cur.azimuth = goal.azimuth = view.azimuth;
      cur.polar = goal.polar = clamp(view.polar, MIN_POLAR, MAX_POLAR);
      cur.dist = goal.dist = endDist;
      cur.targetY = goal.targetY = clamp(view.targetY, MIN_TARGET_Y, MAX_TARGET_Y);
      cur.fov = goal.fov = endFov;
      applyCameraFromState();
      if (noteText) showCaption(noteText, 3600);
      return;
    }
    anim = {
      startAz: cur.azimuth, deltaAz: shortestAngleDelta(cur.azimuth, view.azimuth),
      startPolar: cur.polar, endPolar: clamp(view.polar, MIN_POLAR, MAX_POLAR),
      startDist: cur.dist, endDist,
      startY: cur.targetY, endY: clamp(view.targetY, MIN_TARGET_Y, MAX_TARGET_Y),
      startFov: cur.fov, endFov, t0: performance.now(), duration
    };
    if (noteText) showCaption(noteText, 3800);
    else captionBar.classList.remove("visible");
  }

  function goToPreset(key) {
    const loc = getLocale();
    const note = loc.ui.presets[key]?.note || "";
    isZoomedIn = key === "bodice" || key === "pleats";
    selectPresetRadio(key);
    goToView(PRESETS[key], note);
  }

  function triggerCoutureReveal() {
    const distMul = getPortraitDistMul();
    if (splatComp && hasWorkModifier) {
      if (prefersReducedMotion) {
        splatComp.setParameter("uReveal", 1.25);
        splatComp.setParameter("uBreath", 0.0);
        if (typeof pc.WORKBUFFER_UPDATE_AUTO !== "undefined") {
          splatComp.workBufferUpdate = pc.WORKBUFFER_UPDATE_AUTO;
        }
      } else {
        revealActive = true;
        revealT0 = performance.now();
        splatComp.setParameter("uReveal", -0.78);
        splatComp.setParameter("uBreath", 1.0);
        if (typeof pc.WORKBUFFER_UPDATE_ALWAYS !== "undefined") {
          splatComp.workBufferUpdate = pc.WORKBUFFER_UPDATE_ALWAYS;
        }
      }
    }
    if (prefersReducedMotion) {
      selectPresetRadio("front");
      goToView(PRESETS.front, "", 0);
      return;
    }
    cur.azimuth = goal.azimuth = PRESETS.front.azimuth - 0.34;
    cur.dist = goal.dist = clamp((PRESETS.front.dist + 0.42) * distMul, MIN_DIST, MAX_DIST);
    cur.targetY = goal.targetY = PRESETS.front.targetY - 0.05;
    selectPresetRadio("front");
    goToView(PRESETS.front, "", hasWorkModifier ? 1900 : 1200);
  }

  // Build 3D hotspot DOM pins from content.json
  for (const h of content.hotspots) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "hotspot-pin";
    btn.setAttribute("aria-expanded", "false");
    btn.style.display = "none";

    const codeEl = document.createElement("span");
    codeEl.className = "hotspot-code";
    codeEl.textContent = h.code;

    const titleEl = document.createElement("span");
    titleEl.className = "hotspot-title";
    titleEl.textContent = (h[currentLang] || h.fr).label;

    btn.append(codeEl, titleEl);
    btn.addEventListener("click", () => {
      markActivity();
      if (activeHotspotId === h.id) {
        closeHotspotCard();
        return;
      }
      activeHotspotId = h.id;
      for (const item of hotspotPins) item.btn.setAttribute("aria-expanded", String(item.data.id === h.id));
      updateHotspotCardContent(h);
      hotspotCard.classList.add("open");
      document.body.classList.add("hotspot-open");
      if (h.preset && PRESETS[h.preset]) {
        goToPreset(h.preset);
      }
    });
    hotspotsLayer.appendChild(btn);
    hotspotPins.push({
      data: h,
      worldPos: new pc.Vec3(h.position[0], h.position[1], h.position[2]),
      btn,
      titleEl
    });
  }

  // Kiosk inactivity tracking & reset
  function markActivity() {
    lastActivityMs = performance.now();
  }
  function resetForKiosk() {
    closeAllDrawers();
    closeHotspotCard();
    if (content.kiosk?.resetMood && currentMood !== (content.defaultMood || "light")) {
      applyMood(content.defaultMood || "light");
    }
    if (content.kiosk?.resetLang && currentLang !== (content.defaultLang || "fr")) {
      currentLang = content.defaultLang || "fr";
      const lr = document.querySelector(`input[name="lang"][value="${currentLang}"]`);
      if (lr) lr.checked = true;
      renderCartelAndA11y();
    }
    if (!prefersReducedMotion) {
      autoRotate = true;
      autoRotateBtn.classList.add("active");
      autoRotateBtn.setAttribute("aria-pressed", "true");
      if (mobileOrbitBtn) {
        mobileOrbitBtn.classList.add("active");
        mobileOrbitBtn.setAttribute("aria-pressed", "true");
      }
    }
    selectPresetRadio("front");
    goToView(PRESETS.front, "", 1100);
    lastActivityMs = performance.now();
  }

  ["pointerdown", "wheel", "keydown", "click"].forEach((ev) => {
    window.addEventListener(ev, markActivity, { passive: true });
  });

  // UI Listeners
  function toggleHotspots() {
    hotspotsVisible = !hotspotsVisible;
    hotspotsBtn.classList.toggle("active", hotspotsVisible);
    hotspotsBtn.setAttribute("aria-pressed", String(hotspotsVisible));
    if (mobileHotspotsBtn) {
      mobileHotspotsBtn.classList.toggle("active", hotspotsVisible);
      mobileHotspotsBtn.setAttribute("aria-pressed", String(hotspotsVisible));
    }
    document.body.classList.toggle("hotspots-hidden", !hotspotsVisible);
    if (!hotspotsVisible) closeHotspotCard();
    else updateHotspotProjections();
  }
  hotspotsBtn.addEventListener("click", toggleHotspots);
  if (mobileHotspotsBtn) mobileHotspotsBtn.addEventListener("click", toggleHotspots);

  hotspotCardClose.addEventListener("click", closeHotspotCard);
  cartelBtn.addEventListener("click", () => openDrawer(cartelDrawer, cartelBtn));
  if (mobileCartelBtn) mobileCartelBtn.addEventListener("click", () => openDrawer(cartelDrawer, cartelBtn));
  cartelCloseBtn.addEventListener("click", closeAllDrawers);
  a11yBtn.addEventListener("click", () => openDrawer(a11yPanel, a11yBtn));
  if (mobileA11yBtn) mobileA11yBtn.addEventListener("click", () => openDrawer(a11yPanel, a11yBtn));
  a11yCloseBtn.addEventListener("click", closeAllDrawers);
  if (mobileMenuBtn && mobileSheet) {
    mobileMenuBtn.addEventListener("click", () => openDrawer(mobileSheet, mobileMenuBtn));
  }
  if (mobileSheetClose) mobileSheetClose.addEventListener("click", closeAllDrawers);
  if (sheetBackdrop) sheetBackdrop.addEventListener("click", closeAllDrawers);
  skipToA11y.addEventListener("click", (e) => {
    e.preventDefault();
    openDrawer(a11yPanel, a11yBtn);
    a11yPanel.focus();
  });

  function setLanguage(lang) {
    if (!content.locales[lang] || lang === currentLang) return;
    currentLang = lang;
    document.querySelectorAll('input[name="lang"]').forEach((r) => { r.checked = r.value === currentLang; });
    renderCartelAndA11y();
  }
  document.querySelectorAll('input[name="lang"]').forEach((el) => {
    el.checked = el.value === currentLang;
    el.addEventListener("change", (e) => {
      if (e.target.checked) setLanguage(e.target.value);
    });
  });
  document.querySelectorAll("[data-mobile-lang]").forEach((btn) => {
    btn.addEventListener("click", () => setLanguage(btn.getAttribute("data-mobile-lang")));
  });
  document.querySelectorAll("[data-mobile-mood]").forEach((btn) => {
    btn.addEventListener("click", () => applyMood(btn.getAttribute("data-mobile-mood")));
  });

  // Accessible camera buttons (desktop rail + mobile sheet)
  function runCamAction(action) {
    if (action === "left") { anim = null; clearPresetRadios(); goal.azimuth -= 0.35; }
    else if (action === "right") { anim = null; clearPresetRadios(); goal.azimuth += 0.35; }
    else if (action === "zoomIn") { anim = null; clearPresetRadios(); goal.dist = clamp(goal.dist * 0.84, MIN_DIST, MAX_DIST); }
    else if (action === "zoomOut") { anim = null; clearPresetRadios(); goal.dist = clamp(goal.dist * 1.18, MIN_DIST, MAX_DIST); }
    else if (action === "reset") { closeHotspotCard(); goToPreset("front"); }
  }
  document.getElementById("btnRotLeft").addEventListener("click", () => runCamAction("left"));
  document.getElementById("btnRotRight").addEventListener("click", () => runCamAction("right"));
  document.getElementById("btnZoomIn").addEventListener("click", () => runCamAction("zoomIn"));
  document.getElementById("btnZoomOut").addEventListener("click", () => runCamAction("zoomOut"));
  document.getElementById("btnResetView").addEventListener("click", () => runCamAction("reset"));
  document.querySelectorAll("[data-cam-action]").forEach((btn) => {
    btn.addEventListener("click", () => runCamAction(btn.getAttribute("data-cam-action")));
  });

  const activePointers = new Map();
  let lastPinchDist = null, lastPinchMidY = null, pointerDownPos = null, isDragging = false, orbitRestoreTimer = null;
  let lastTapMs = 0, lastTapPos = null;

  window.addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse" || isDragging || activePointers.size > 0 || prefersReducedMotion) return;
    parallax.targetX = (e.clientX / Math.max(window.innerWidth, 1) - 0.5) * 2;
    parallax.targetY = (e.clientY / Math.max(window.innerHeight, 1) - 0.5) * 2;
  });

  canvas.addEventListener("pointerdown", (e) => {
    canvas.setPointerCapture(e.pointerId);
    activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY, type: e.pointerType });
    anim = null; clearTimeout(orbitRestoreTimer);
    if (activePointers.size === 1) {
      isDragging = true; pointerDownPos = { x: e.clientX, y: e.clientY }; lastPinchDist = null; lastPinchMidY = null;
    } else if (activePointers.size === 2) {
      isDragging = false;
      const pts = [...activePointers.values()];
      lastPinchDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      lastPinchMidY = (pts[0].y + pts[1].y) * 0.5;
    }
  });

  canvas.addEventListener("pointermove", (e) => {
    if (!activePointers.has(e.pointerId)) return;
    const prev = activePointers.get(e.pointerId);
    const dx = e.clientX - prev.x, dy = e.clientY - prev.y;
    activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY, type: e.pointerType });
    if (activePointers.size === 2) {
      const pts = [...activePointers.values()];
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      const midY = (pts[0].y + pts[1].y) * 0.5;
      if (lastPinchDist !== null) goal.dist = clamp(goal.dist * (lastPinchDist / Math.max(dist, 1)), MIN_DIST, MAX_DIST);
      if (lastPinchMidY !== null) {
        const panDy = midY - lastPinchMidY;
        goal.targetY = clamp(goal.targetY + panDy * 0.0014, MIN_TARGET_Y, MAX_TARGET_Y);
      }
      lastPinchDist = dist; lastPinchMidY = midY;
      document.body.classList.add("is-orbiting");
      clearPresetRadios();
      return;
    }
    if (!isDragging) return;
    if (pointerDownPos && (e.clientX - pointerDownPos.x) ** 2 + (e.clientY - pointerDownPos.y) ** 2 > 36) {
      document.body.classList.add("is-orbiting");
      clearPresetRadios();
    }
    const azSens = e.pointerType === "touch" ? 0.0064 : 0.0050;
    const polSens = e.pointerType === "touch" ? 0.0050 : 0.0042;
    goal.azimuth -= dx * azSens;
    goal.polar = clamp(goal.polar - dy * polSens, MIN_POLAR, MAX_POLAR);
  });

  let isZoomedIn = false;
  function toggleMacroZoom() {
    isZoomedIn = !isZoomedIn;
    goToPreset(isZoomedIn ? "pleats" : "front");
  }

  function endPointer(e) {
    const wasSingleTap = e.type === "pointerup" && e.pointerType === "touch" && activePointers.size === 1 &&
      pointerDownPos && (e.clientX - pointerDownPos.x) ** 2 + (e.clientY - pointerDownPos.y) ** 2 < 144;
    activePointers.delete(e.pointerId);
    if (activePointers.size < 2) { lastPinchDist = null; lastPinchMidY = null; }
    if (activePointers.size === 0) {
      isDragging = false; pointerDownPos = null;
      orbitRestoreTimer = setTimeout(() => document.body.classList.remove("is-orbiting"), 340);
      if (wasSingleTap) {
        const now = performance.now();
        if (lastTapPos && (now - lastTapMs) < 320 && Math.hypot(e.clientX - lastTapPos.x, e.clientY - lastTapPos.y) < 32) {
          lastTapMs = 0; lastTapPos = null;
          toggleMacroZoom();
        } else {
          lastTapMs = now; lastTapPos = { x: e.clientX, y: e.clientY };
        }
      }
    }
  }
  canvas.addEventListener("pointerup", endPointer);
  canvas.addEventListener("pointercancel", endPointer);
  canvas.addEventListener("wheel", (e) => {
    e.preventDefault(); anim = null;
    goal.dist = clamp(goal.dist * Math.exp(e.deltaY * 0.00085), MIN_DIST, MAX_DIST);
  }, { passive: false });
  canvas.addEventListener("dblclick", toggleMacroZoom);

  document.querySelectorAll('input[name="preset"]').forEach((el) => {
    el.addEventListener("click", (e) => {
      goToPreset(e.target.value);
    });
  });

  document.querySelectorAll('input[name="theme"]').forEach((el) => {
    el.addEventListener("change", (e) => {
      if (e.target.checked) applyMood(e.target.value);
    });
  });

  function toggleAutoRotate() {
    autoRotate = !autoRotate;
    autoRotateBtn.classList.toggle("active", autoRotate);
    autoRotateBtn.setAttribute("aria-pressed", String(autoRotate));
    if (mobileOrbitBtn) {
      mobileOrbitBtn.classList.toggle("active", autoRotate);
      mobileOrbitBtn.setAttribute("aria-pressed", String(autoRotate));
    }
  }
  autoRotateBtn.addEventListener("click", toggleAutoRotate);
  if (mobileOrbitBtn) mobileOrbitBtn.addEventListener("click", toggleAutoRotate);

  const KEY_MAP = { "1": "front", "2": "bodice", "3": "pleats", "4": "back" };
  window.addEventListener("keydown", (e) => {
    if (e.target && (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA")) {
      if (e.key === "Escape") { closeAllDrawers(); closeHotspotCard(); }
      return;
    }
    if (KEY_MAP[e.key]) { goToPreset(KEY_MAP[e.key]); }
    else if (e.code === "Space") { e.preventDefault(); autoRotateBtn.click(); }
    else if (e.key === "ArrowLeft") { anim = null; clearPresetRadios(); goal.azimuth -= 0.25; }
    else if (e.key === "ArrowRight") { anim = null; clearPresetRadios(); goal.azimuth += 0.25; }
    else if (e.key === "+" || e.key === "=") { anim = null; goal.dist = clamp(goal.dist * 0.88, MIN_DIST, MAX_DIST); }
    else if (e.key === "-") { anim = null; goal.dist = clamp(goal.dist * 1.14, MIN_DIST, MAX_DIST); }
    else if (e.key === "c" || e.key === "C") { openDrawer(cartelDrawer, cartelBtn); }
    else if (e.key === "p" || e.key === "P") { hotspotsBtn.click(); }
    else if (e.key === "Escape") { closeAllDrawers(); closeHotspotCard(); }
    else if (e.key === "e" || e.key === "E") { triggerCoutureReveal(); }
    else if (e.key === "r" || e.key === "R") { closeHotspotCard(); goToPreset("front"); }
    else if (e.key === "h" || e.key === "H") { document.body.classList.toggle("hud-hidden"); }
  });

  renderCartelAndA11y();

  app.on("update", (dt) => {
    const safeDt = Math.min(dt, 0.05);
    elapsed += safeDt;

    if (safeDt > 0) fpsSmooth = lerp(fpsSmooth, Math.min(1 / safeDt, 120), 0.05);
    const nowMs = performance.now();
    if (nowMs - lastAdaptMs > 2500) {
      lastAdaptMs = nowMs;
      if (fpsSmooth < 38 && currentPixelRatio > 1.0) {
        currentPixelRatio = Math.max(1.0, currentPixelRatio - 0.25);
        device.maxPixelRatio = currentPixelRatio;
        app.resizeCanvas();
      } else if (fpsSmooth > 57 && currentPixelRatio < basePixelRatio) {
        currentPixelRatio = Math.min(basePixelRatio, currentPixelRatio + 0.25);
        device.maxPixelRatio = currentPixelRatio;
        app.resizeCanvas();
      }
    }

    // Kiosk auto-reset after inactivity
    if (kioskEnabled && modelReady && (nowMs - lastActivityMs) > kioskTimeoutSec * 1000) {
      resetForKiosk();
    }

    if (!prefersReducedMotion) {
      envDome.rotateLocal(0, safeDt * 0.75, 0);
    }

    if (splatComp && hasWorkModifier && revealActive) {
      splatComp.setParameter("uTime", elapsed);
      const u = Math.min(1, (performance.now() - revealT0) / 1850);
      const ease = 1 - Math.pow(1 - u, 3);
      splatComp.setParameter("uReveal", lerp(-0.78, 1.08, ease));
      if (u >= 1) {
        revealActive = false;
        splatComp.setParameter("uBreath", 0.0);
        if (typeof pc.WORKBUFFER_UPDATE_AUTO !== "undefined") {
          splatComp.workBufferUpdate = pc.WORKBUFFER_UPDATE_AUTO;
        }
      }
    }

    const pk = 1 - Math.exp(-4.5 * safeDt);
    parallax.curX = lerp(parallax.curX, isDragging ? 0 : parallax.targetX, pk);
    parallax.curY = lerp(parallax.curY, isDragging ? 0 : parallax.targetY, pk);

    if (anim) {
      const u = Math.min(1, (performance.now() - anim.t0) / anim.duration);
      const ease = 1 - Math.pow(1 - u, 3);
      cur.azimuth = goal.azimuth = anim.startAz + anim.deltaAz * ease;
      cur.polar = goal.polar = lerp(anim.startPolar, anim.endPolar, ease);
      cur.dist = goal.dist = lerp(anim.startDist, anim.endDist, ease);
      cur.targetY = goal.targetY = lerp(anim.startY, anim.endY, ease);
      cur.fov = goal.fov = lerp(anim.startFov, anim.endFov, ease);
      if (u >= 1) anim = null;
    } else {
      if (autoRotate && !isDragging && activePointers.size === 0 && modelReady) {
        goal.azimuth += safeDt * 0.13;
      }
      const k = 1 - Math.exp(-9.5 * safeDt);
      cur.azimuth = lerp(cur.azimuth, goal.azimuth, k);
      cur.polar = clamp(lerp(cur.polar, goal.polar, k), MIN_POLAR, MAX_POLAR);
      cur.dist = clamp(lerp(cur.dist, goal.dist, k), MIN_DIST, MAX_DIST);
      cur.targetY = clamp(lerp(cur.targetY, goal.targetY, k), MIN_TARGET_Y, MAX_TARGET_Y);
      cur.fov = lerp(cur.fov, goal.fov, k);
    }
    applyCameraFromState();
  });

  applyCameraFromState();
  app.start();

  try {
    loaderFill.style.width = "10%";
    loaderPct.textContent = "10";

    const assetFile = modelFetchPromise
      ? { url: modelUrl, filename: modelFilename, contents: modelFetchPromise }
      : { url: modelUrl, filename: modelFilename };
    const asset = new pc.Asset("robe_T5", "gsplat", assetFile);
    app.assets.add(asset);

    await new Promise((resolve, reject) => {
      asset.on("progress", (loaded, total) => {
        if (total > 0) {
          const pct = Math.min(92, Math.max(10, Math.round((loaded / total) * 92)));
          loaderFill.style.width = `${pct}%`;
          loaderPct.textContent = String(pct).padStart(2, "0");
        }
      });
      asset.once("load", resolve);
      asset.once("error", (err) => reject(new Error(String(err))));
      app.assets.load(asset);
    });

    loaderFill.style.width = "98%";
    loaderPct.textContent = "98";
    if (asset.resource) asset.resource.antiAlias = true;

    const dressRoot = new pc.Entity("DressRoot");
    dressRoot.setLocalEulerAngles(0, 90, 0);
    app.root.addChild(dressRoot);

    const splatEntity = new pc.Entity("RobeSplatT5");
    splatEntity.addComponent("gsplat", { asset, unified: true });
    const isSog = modelFilename.endsWith(".sog") || isLodStream;
    splatEntity.setLocalEulerAngles(isSog ? 180 : -90, 0, 0);
    splatEntity.setLocalPosition(-0.04689, 0.04481, 0.04211);
    dressRoot.addChild(splatEntity);

    splatComp = splatEntity.gsplat;
    if (isLodStream) {
      if ("lodRangeMin" in splatComp) splatComp.lodRangeMin = 2;
      if ("lodRangeMax" in splatComp) splatComp.lodRangeMax = 2;
      if ("lodBaseDistance" in splatComp) splatComp.lodBaseDistance = isMobile ? 2.4 : 3.2;
      if ("lodMultiplier" in splatComp) splatComp.lodMultiplier = 1.6;
    }
    if (!isMobile && typeof splatComp.setWorkBufferModifier === "function") {
      splatComp.setWorkBufferModifier({
        wgsl: GSPLAT_MODIFIER_WGSL,
        glsl: GSPLAT_MODIFIER_GLSL
      });
      hasWorkModifier = true;
      splatComp.setParameter("uReveal", prefersReducedMotion ? 1.25 : -0.78);
      splatComp.setParameter("uTime", 0.0);
      splatComp.setParameter("uBreath", prefersReducedMotion ? 0.0 : 1.0);
      if (!prefersReducedMotion && typeof pc.WORKBUFFER_UPDATE_ALWAYS !== "undefined") {
        splatComp.workBufferUpdate = pc.WORKBUFFER_UPDATE_ALWAYS;
      }
    }

    // For progressive LOD streaming, wait until the first coarse chunk (2_0) is actually
    // loaded into the octree before hiding the loader so the dress is immediately visible.
    if (isLodStream && asset.resource?.octree) {
      const octree = asset.resource.octree;
      let displayPct = 28;
      loaderFill.style.width = `${displayPct}%`;
      loaderPct.textContent = String(displayPct).padStart(2, "0");

      await new Promise((resolve) => {
        const tStart = performance.now();
        function checkReady() {
          const loadedFiles = octree.fileResources ? octree.fileResources.size : 0;
          if (loadedFiles > 0 || (performance.now() - tStart) > 12000) {
            // Wait 2 rendered frames so the GPU uploads & draws the first LOD chunk
            requestAnimationFrame(() => requestAnimationFrame(resolve));
            return;
          }
          const elapsedSec = (performance.now() - tStart) / 1000;
          displayPct = Math.min(94, Math.round(28 + (1 - Math.exp(-elapsedSec * 0.9)) * 66));
          loaderFill.style.width = `${displayPct}%`;
          loaderPct.textContent = String(displayPct).padStart(2, "0");
          requestAnimationFrame(checkReady);
        }
        requestAnimationFrame(checkReady);
      });

      // Now unlock progressive high-detail refinement (LOD 1 on mobile, LOD 0 on desktop)
      const targetMinLod = isMobile ? 1 : 0;
      if (app.scene.gsplat && "lodRangeMin" in app.scene.gsplat) app.scene.gsplat.lodRangeMin = targetMinLod;
      if ("lodRangeMin" in splatComp) splatComp.lodRangeMin = targetMinLod;
    }

    loaderFill.style.width = "100%";
    loaderPct.textContent = "100";
    loaderEl.classList.add("hidden");
    modelReady = true;
    canvas.style.opacity = "1";
    triggerCoutureReveal();
    updateHotspotProjections();
  } catch (err) {
    console.error(err);
  }
}

main().catch((err) => console.error(err));
