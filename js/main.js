/* =========================================================
   MASUM SHRESTHA — SCROLL-TO-FLY WEBGL PORTFOLIO
   Original scene: a starfield flight along a hand-authored
   curve, with glowing waypoint markers keyed to each panel.
   ========================================================= */

const BG_COLOR = 0x08080b;
const ACCENT = 0x7ea8ff;
const ACCENT2 = 0xff9a5a;

/* ---------------- THREE.JS SCENE ---------------- */
const canvas = document.getElementById("scene");
const vw = () => Math.max(1, innerWidth);
const vh = () => Math.max(1, innerHeight);

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
renderer.setSize(vw(), vh());
renderer.setClearColor(BG_COLOR, 1);

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(BG_COLOR, 0.028);

const camera = new THREE.PerspectiveCamera(62, vw() / vh(), 0.1, 260);

/* --- flight path: a hand-authored snaking curve through space --- */
const controlPoints = [
  new THREE.Vector3(0, 0, 0),
  new THREE.Vector3(6, 2, -18),
  new THREE.Vector3(-5, -3, -36),
  new THREE.Vector3(4, 4, -54),
  new THREE.Vector3(-6, -2, -72),
  new THREE.Vector3(3, 3, -90),
  new THREE.Vector3(-3, -4, -108),
  new THREE.Vector3(0, 0, -126)
];
const flightCurve = new THREE.CatmullRomCurve3(controlPoints, false, "catmullrom", 0.4);

/* --- starfield --- */
const STAR_COUNT = Math.min(4200, Math.floor((innerWidth * innerHeight) / 350));
const starGeo = new THREE.BufferGeometry();
const starPos = new Float32Array(STAR_COUNT * 3);
const starCol = new Float32Array(STAR_COUNT * 3);
const colorA = new THREE.Color(ACCENT);
const colorB = new THREE.Color(ACCENT2);
const colorC = new THREE.Color(0xffffff);
for (let i = 0; i < STAR_COUNT; i++) {
  const t = Math.random();
  const p = flightCurve.getPointAt(t);
  const spread = 40;
  starPos[i * 3] = p.x + (Math.random() - 0.5) * spread;
  starPos[i * 3 + 1] = p.y + (Math.random() - 0.5) * spread;
  starPos[i * 3 + 2] = p.z + (Math.random() - 0.5) * spread;
  const mix = Math.random();
  const c = mix < 0.08 ? colorA : mix < 0.14 ? colorB : colorC;
  starCol[i * 3] = c.r; starCol[i * 3 + 1] = c.g; starCol[i * 3 + 2] = c.b;
}
starGeo.setAttribute("position", new THREE.BufferAttribute(starPos, 3));
starGeo.setAttribute("color", new THREE.BufferAttribute(starCol, 3));
const starMat = new THREE.PointsMaterial({ size: 0.16, vertexColors: true, transparent: true, opacity: 0.85, sizeAttenuation: true });
const stars = new THREE.Points(starGeo, starMat);
scene.add(stars);

/* --- glow sprite texture (radial gradient canvas) --- */
function makeGlowTexture(hex) {
  const size = 128;
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const ctx2d = c.getContext("2d");
  const grd = ctx2d.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  const col = new THREE.Color(hex);
  const rgb = `${Math.floor(col.r * 255)},${Math.floor(col.g * 255)},${Math.floor(col.b * 255)}`;
  grd.addColorStop(0, `rgba(${rgb},0.9)`);
  grd.addColorStop(0.4, `rgba(${rgb},0.35)`);
  grd.addColorStop(1, `rgba(${rgb},0)`);
  ctx2d.fillStyle = grd;
  ctx2d.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(c);
}
const glowTexA = makeGlowTexture(ACCENT);
const glowTexB = makeGlowTexture(ACCENT2);

/* --- waypoint markers, one per content panel --- */
const panelIds = ["bio", "career", "skills", "projects", "missions", "contact"];
const markers = [];
panelIds.forEach((id, i) => {
  const t = (i + 1) / (panelIds.length + 1);
  const pos = flightCurve.getPointAt(Math.min(t, 0.98));
  const color = i % 2 === 0 ? ACCENT : ACCENT2;

  const geo = new THREE.IcosahedronGeometry(2.2, 1);
  const wire = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color, wireframe: true, transparent: true, opacity: 0.55 }));
  wire.position.copy(pos);
  wire.position.x += (Math.random() - 0.5) * 6;
  wire.position.y += (Math.random() - 0.5) * 4;
  scene.add(wire);

  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: i % 2 === 0 ? glowTexA : glowTexB, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  glow.scale.set(14, 14, 1);
  glow.position.copy(wire.position);
  scene.add(glow);

  markers.push({ mesh: wire, glow, t, spin: 0.1 + Math.random() * 0.15 });
});

/* --- resize --- */
addEventListener("resize", () => {
  camera.aspect = vw() / vh();
  camera.updateProjectionMatrix();
  renderer.setSize(vw(), vh());
});

/* ---------------- SCROLL-DRIVEN FLIGHT ---------------- */
let scrollFrac = 0;      // raw scroll fraction 0..1
let smoothT = 0;         // eased curve parameter used for the camera
const MAX_T = 0.93;      // leave a little runway so we never hit the curve's end

function updateScrollFrac() {
  const doc = document.documentElement;
  const max = doc.scrollHeight - innerHeight;
  scrollFrac = max > 0 ? Math.min(1, Math.max(0, scrollY / max)) : 0;
}
addEventListener("scroll", updateScrollFrac, { passive: true });
updateScrollFrac();

const mouse = { x: 0, y: 0 };
addEventListener("mousemove", (e) => {
  mouse.x = (e.clientX / innerWidth - 0.5) * 2;
  mouse.y = (e.clientY / innerHeight - 0.5) * 2;
});

const clock = new THREE.Clock();
function animate() {
  const dt = clock.getDelta();
  const elapsed = clock.elapsedTime;

  smoothT += (scrollFrac * MAX_T - smoothT) * Math.min(1, dt * 2.2);

  const camPos = flightCurve.getPointAt(Math.min(Math.max(smoothT, 0), 0.999));
  const lookT = Math.min(smoothT + 0.02, 0.999);
  const lookPos = flightCurve.getPointAt(Math.max(lookT, 0.001));

  camera.position.copy(camPos);
  camera.position.x += Math.sin(elapsed * 0.15) * 0.4 + mouse.x * 0.6;
  camera.position.y += Math.cos(elapsed * 0.12) * 0.3 + mouse.y * 0.4;
  camera.lookAt(lookPos);

  stars.rotation.y += dt * 0.004;

  markers.forEach(m => {
    m.mesh.rotation.x += dt * m.spin;
    m.mesh.rotation.y += dt * m.spin * 0.7;
  });

  renderer.render(scene, camera);
  requestAnimationFrame(animate);
}

/* ---------------- LOADER ---------------- */
const loader = document.getElementById("loader");
const loaderPct = document.getElementById("loaderPct");
let pct = 0;
const loadTimer = setInterval(() => {
  pct = Math.min(100, pct + Math.random() * 22 + 10);
  loaderPct.textContent = Math.floor(pct) + "%";
  if (pct >= 100) {
    clearInterval(loadTimer);
    setTimeout(() => {
      loader.classList.add("done");
      animate();
    }, 300);
  }
}, 160);

/* ---------------- PROGRESS BAR ---------------- */
const progressFill = document.getElementById("progressFill");
function updateProgressBar() {
  progressFill.style.height = (scrollFrac * 100) + "%";
}
addEventListener("scroll", updateProgressBar, { passive: true });
updateProgressBar();

/* ---------------- SECTION LABEL + QUICK NAV ---------------- */
const sectionName = document.getElementById("sectionName");
const navLinks = document.querySelectorAll(".quick-nav a, .section-dropdown a");
const sections = document.querySelectorAll(".panel[data-section]");

const sectionObserver = new IntersectionObserver((entries) => {
  entries.forEach(entry => {
    if (entry.isIntersecting) {
      const id = entry.target.dataset.section;
      sectionName.textContent = id;
      navLinks.forEach(l => l.classList.toggle("active", l.dataset.target === id));
    }
  });
}, { rootMargin: "-45% 0px -50% 0px" });
sections.forEach(s => sectionObserver.observe(s));

/* ---------------- SECTION DROPDOWN (mobile + desktop nav menu) ---------------- */
const sectionLabel = document.getElementById("sectionLabel");
const sectionDropdown = document.getElementById("sectionDropdown");

function closeSectionDropdown() {
  sectionDropdown.classList.remove("open");
  sectionLabel.setAttribute("aria-expanded", "false");
}
sectionLabel.addEventListener("click", (e) => {
  e.stopPropagation();
  const isOpen = sectionDropdown.classList.toggle("open");
  sectionLabel.setAttribute("aria-expanded", isOpen ? "true" : "false");
});
sectionDropdown.querySelectorAll("a").forEach(a => a.addEventListener("click", closeSectionDropdown));
document.addEventListener("click", (e) => {
  if (!sectionDropdown.contains(e.target) && e.target !== sectionLabel) closeSectionDropdown();
});
document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeSectionDropdown(); });

/* ---------------- PANEL REVEAL ---------------- */
const revealObserver = new IntersectionObserver((entries) => {
  entries.forEach(entry => {
    if (entry.isIntersecting) {
      entry.target.classList.add("in");
      revealObserver.unobserve(entry.target);
    }
  });
}, { threshold: 0.2 });
document.querySelectorAll(".panel-inner").forEach(p => revealObserver.observe(p));

/* ---------------- SKILL BAR FILL ---------------- */
const skillObserver = new IntersectionObserver((entries) => {
  entries.forEach(entry => {
    if (entry.isIntersecting) {
      entry.target.classList.add("filled");
      skillObserver.unobserve(entry.target);
    }
  });
}, { threshold: 0.4 });
document.querySelectorAll(".skill-row").forEach(r => skillObserver.observe(r));

/* ---------------- SMOOTH ANCHOR SCROLL ---------------- */
document.querySelectorAll('a[href^="#"]').forEach(a => {
  a.addEventListener("click", (e) => {
    const target = document.querySelector(a.getAttribute("href"));
    if (target) {
      e.preventDefault();
      target.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  });
});

/* ---------------- CONTACT FORM (sends via our own /api/contact) ---------------- */
// The Web3Forms key lives server-side only (Cloudflare Worker secret) —
// never in this file, never in the repo. See worker.js.
const contactForm = document.getElementById("contactForm");
const formNote = document.getElementById("formNote");
const formSubmitBtn = contactForm.querySelector('button[type="submit"]');

contactForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const data = new FormData(contactForm);
  const name = data.get("name") || "";
  const email = data.get("email") || "";
  const message = data.get("message") || "";

  const mailtoFallback = () => {
    const subject = encodeURIComponent(`Portfolio contact from ${name}`);
    const body = encodeURIComponent(`Name: ${name}\nEmail: ${email}\n\n${message}`);
    window.location.href = `mailto:fpmasum7@gmail.com?subject=${subject}&body=${body}`;
    formNote.textContent = "Opening your email client...";
  };

  formSubmitBtn.disabled = true;
  formNote.textContent = "Sending...";
  try {
    const res = await fetch("/api/contact", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, email, message })
    });
    const result = await res.json();
    if (res.ok && result.success) {
      formNote.textContent = "Message sent — thanks! I'll get back to you soon.";
      contactForm.reset();
    } else {
      throw new Error(result.message || "Send failed");
    }
  } catch (err) {
    formNote.textContent = "Couldn't send automatically — opening your email client instead.";
    mailtoFallback();
  } finally {
    formSubmitBtn.disabled = false;
  }
});

/* ---------------- BOOK A CALL (Calendly popup) ---------------- */
document.querySelectorAll(".calendly-trigger").forEach(btn => {
  btn.addEventListener("click", (e) => {
    e.preventDefault();
    if (window.Calendly) {
      window.Calendly.initPopupWidget({ url: "https://calendly.com/fpmasum7/30min" });
    } else {
      window.open("https://calendly.com/fpmasum7/30min", "_blank", "noopener");
    }
  });
});
