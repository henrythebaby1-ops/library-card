import { showScene, hideScene, pauseScene, redrawScene } from "./scenes.js?v=3";
import { THEMES } from "./themes.js?v=3";

const $ = (id) => document.getElementById(id);
const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch {} },
};

/* ---------- Day / dark mode ---------- */
function showMode(mode) {
  document.documentElement.dataset.mode = mode;
  $("mode").setAttribute("aria-label", mode === "dark" ? "Switch to day mode" : "Switch to dark mode");
  document.querySelector('meta[name="theme-color"]').content = mode === "dark" ? "#0b181d" : "#dfe8ea";
}
showMode(document.documentElement.dataset.mode || "day");
$("mode").onclick = () => {
  const next = document.documentElement.dataset.mode === "dark" ? "day" : "dark";
  store.set("mode", next);
  showMode(next);
  redrawScene();
};

/* ---------- Saved on this device: the sign-in key (non-extractable, never the password)
   and the background photo or video ---------- */
function db(mode, fn) {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open("library-card", 2);
    open.onupgradeneeded = () => {
      if (!open.result.objectStoreNames.contains("keys")) open.result.createObjectStore("keys");
    };
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const tx = open.result.transaction("keys", mode);
      const req = fn(tx.objectStore("keys"));
      tx.oncomplete = () => { open.result.close(); resolve(req.result); };
      tx.onerror = tx.onabort = () => { open.result.close(); reject(tx.error); };
    };
  });
}
const loadKey = () => db("readonly", (s) => s.get("card")).catch(() => null);
const saveKey = (key) => db("readwrite", (s) => s.put(key, "card"));
const loadMedia = () => db("readonly", (s) => s.get("background")).catch(() => null);
const saveMedia = (file) => db("readwrite", (s) => s.put(file, "background"));
const forgetKey = () => db("readwrite", (s) => s.delete("card"));

/* ---------- Vault ---------- */
const bytes = (b64) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
async function deriveKey(password, vault) {
  const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey(
    { name: "PBKDF2", hash: "SHA-256", salt: bytes(vault.salt), iterations: vault.iterations },
    base, { name: "AES-GCM", length: 256 }, false, ["decrypt"]);
}
async function openVault(key, vault) {
  const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: bytes(vault.iv) }, key, bytes(vault.data));
  return JSON.parse(new TextDecoder().decode(plain));
}
async function fetchVault() {
  const res = await fetch("vault.json", { cache: "no-cache" });
  if (!res.ok) throw new Error("vault " + res.status);
  return res.json();
}

/* ---------- Codabar ---------- */
const CODABAR = {
  0: "0000011", 1: "0000110", 2: "0001001", 3: "1100000", 4: "0010010", 5: "1000010", 6: "0100001",
  7: "0100100", 8: "0110000", 9: "1001000", A: "0011010", B: "0101001", C: "0001011", D: "0001110",
};
function barcode(text) {
  const WIDE = 2.5;
  let x = 0, path = "";
  for (const ch of text) {
    [...CODABAR[ch]].forEach((bit, i) => {
      const w = bit === "1" ? WIDE : 1;
      if (i % 2 === 0) path += `M${x} 0h${w}v1h-${w}z`;
      x += w;
    });
    x += 1;
  }
  return { path, width: x - 1 };
}

/* ---------- Card ---------- */
const THICKNESS = 7;

function buildCard(card) {
  const svg = (inner, cls = "") => `<svg class="${cls}" viewBox="0 0 856 540" aria-hidden="true">${inner}</svg>`;
  const { path, width } = barcode(card.code);
  const scale = 445 / width;
  const code = `<rect class="code-bg" x="165" y="49" width="526" height="126" rx="5"/>` +
    `<path class="code" transform="translate(205.5 58) scale(${scale} 70)" d="${path}"/>` +
    `<text x="428" y="163" font-size="31" text-anchor="middle" textLength="246">${card.number}</text>`;
  const el = $("card");
  el.innerHTML =
    `<div class="plate" data-z="1"></div><div class="plate" data-z="-1"></div>` +
    Array.from({ length: THICKNESS }, () => `<div class="edge"></div>`).join("") +
    `<div class="print labels" data-z="1.02">${svg(card.labels)}</div>` +
    `<div class="print" data-z="1.04"><div class="band"></div>${svg(card.front)}</div>` +
    `<div class="print" data-z="-1.04"><div class="band"></div>${svg(code + card.back)}</div>` +
    `<div class="glare" data-z="1.1"></div><div class="glare" data-z="-1.1"></div>`;
  const half = THICKNESS / 2;
  el.querySelectorAll("[data-z]").forEach((n) => {
    const z = Number(n.dataset.z);
    n.style.transform = (z < 0 ? "rotateY(180deg) " : "") + `translateZ(${Math.abs(z) * half + (Math.abs(z) - 1) * 10}px)`;
  });
  el.querySelectorAll(".edge").forEach((n, i) => { n.style.transform = `translateZ(${-half + i * (THICKNESS / (THICKNESS - 1))}px)`; });

  const quiet = 12;
  $("scan-code").innerHTML =
    `<svg viewBox="${-quiet} 0 ${width + quiet * 2} 1" preserveAspectRatio="none" role="img" aria-label="Barcode ${card.number}"><path d="${path}"/></svg>`;
  $("scan-number").textContent = card.number;
  $("library-link").href = card.link;
}

let themes = THEMES;
const picture = (art) => art ? `<svg viewBox="0 0 856 540" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${art}</svg>` : "";
function dress(el, theme) {
  el.removeAttribute("style");
  el.dataset.card = theme.id;
  for (const [name, value] of Object.entries(theme.vars || {})) el.style.setProperty(name, value);
}
function setTheme(theme) {
  const card = $("card");
  dress(card, theme);
  card.querySelectorAll(".plate").forEach((p) => { p.innerHTML = picture(theme.art); });
  const labels = card.querySelector(".labels");
  if (theme.mark) labels.dataset.mark = theme.mark; else delete labels.dataset.mark;
  labels.querySelectorAll("path").forEach((p) => p.classList.toggle("marked", !!theme.mark && p.dataset.place === theme.mark));
  paint();
}
function showGroup(group) {
  $("theme-groups").querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", b.textContent === group));
  $("theme-row").querySelectorAll(".theme").forEach((t) => { t.hidden = t.dataset.group !== group; });
  $("theme-row").scrollLeft = 0;
}
function chooseTheme(theme) {
  setTheme(theme);
  store.set("card-theme", theme.id);
}
function buildThemes(card) {
  themes = [...THEMES, ...(card.themes || []).map((t) => ({ ...t, group: "Libraries" }))];
  const saved = store.get("card-theme");
  const current = themes.find((t) => t.id === saved) || themes[0];
  const groups = ["Designs", "Libraries", "Teams"].filter((g) => themes.some((t) => t.group === g));
  $("theme-groups").innerHTML = groups.map((g) => `<button type="button">${g}</button>`).join("");
  $("theme-groups").onclick = (e) => { if (e.target.closest("button")) showGroup(e.target.textContent); };
  $("theme-row").innerHTML = themes.map((t) =>
    `<label class="theme" data-group="${t.group}"><input type="radio" name="theme" value="${t.id}"${t === current ? " checked" : ""}>` +
    `<b class="swatch">${picture(t.art)}<b class="band"></b><i></i></b><span>${t.name}</span></label>`).join("");
  $("theme-row").querySelectorAll(".swatch").forEach((s, n) => dress(s, themes[n]));
  $("theme-row").onchange = (e) => chooseTheme(themes.find((t) => t.id === e.target.value));
  showGroup(current.group);
  setTheme(current);
}

/* ---------- Backgrounds ---------- */
// "clip" backgrounds are looping videos in media/; "scene" ones are drawn live by scenes.js.
const BACKGROUNDS = [
  { id: "plain", name: "Plain" },
  { id: "rain", name: "Rain", scene: true }, { id: "snow", name: "Snowfall", scene: true },
  { id: "snowforest", name: "Snowy woods", clip: "snow" }, { id: "cabin", name: "Snowy cabin", clip: "cabin" },
  { id: "aurora", name: "Aurora", scene: true }, { id: "ocean", name: "Ocean", clip: "ocean" },
  { id: "stream", name: "Forest stream", clip: "stream" }, { id: "fire", name: "Fireplace", clip: "fire" },
  { id: "library", name: "Library", clip: "library" }, { id: "media", name: "Photo or video" },
];
let background = BACKGROUNDS[0], media = null, mediaUrl = "";

function setSource(el, src, poster = "") {
  if (el.getAttribute("src") === src) return;
  if (el.tagName === "VIDEO") { if (poster) el.poster = poster; else el.removeAttribute("poster"); }
  el.src = src;
}
function showBackground(id) {
  const photo = $("bg-photo"), video = $("bg-video");
  let bg = BACKGROUNDS.find((b) => b.id === id) || BACKGROUNDS[0];
  if (bg.id === "media" && !media) bg = BACKGROUNDS[0];
  if (!bg.scene) hideScene();
  else if (!showScene(bg.id, $("scene"), calm.matches)) {
    $("bg-note").textContent = "This browser can't show animated backgrounds.";
    bg = BACKGROUNDS[0];
  }
  background = bg;
  const own = bg.id === "media";
  if (own && !mediaUrl) mediaUrl = URL.createObjectURL(media);
  const isVideo = !!bg.clip || (own && media.type.startsWith("video/"));
  $("scene").hidden = !bg.scene;
  photo.hidden = !own || isVideo;
  video.hidden = !isVideo;
  if (own && !isVideo) setSource(photo, mediaUrl);
  if (isVideo) {
    if (own) setSource(video, mediaUrl); else setSource(video, `media/${bg.clip}.mp4`, `media/${bg.clip}.jpg`);
    if (!calm.matches) video.play().catch(() => {});
  } else video.pause();
  document.body.classList.toggle("pictured", bg.id !== "plain");
  $("bg-change").hidden = !own;
  $("blur").hidden = bg.id === "plain";
  document.querySelector(`#bg-row [value="${bg.id}"]`).checked = true;
}
function setBlur(on) {
  document.body.classList.toggle("blurred", on);
  $("blur").setAttribute("aria-pressed", on);
}
$("blur").onclick = () => {
  const on = !document.body.classList.contains("blurred");
  store.set("blur", on ? "on" : "off");
  setBlur(on);
};
async function pickMedia(file) {
  $("bg-file").value = "";
  if (!file) return;
  if (!/^(image|video)\//.test(file.type)) {
    $("bg-note").textContent = "That file isn't a photo or video.";
    return;
  }
  if (mediaUrl) URL.revokeObjectURL(mediaUrl);
  media = file; mediaUrl = "";
  $("bg-note").textContent = "";
  showBackground("media");
  store.set("background", "media");
  try { await saveMedia(file); }
  catch { $("bg-note").textContent = "This file is too big to save, so you'll need to choose it again next time."; }
}
function mediaFailed() {
  if (background.id === "media") $("bg-note").textContent = "This browser can't open that file. Try a JPG photo or an MP4 video.";
  else if (background.clip) $("bg-note").textContent = "That background couldn't load. Check your connection and try again.";
  else return;
  $("bg-video").removeAttribute("src");
  showBackground("plain");
}
$("bg-photo").onerror = $("bg-video").onerror = mediaFailed;
$("bg-file").onchange = (e) => pickMedia(e.target.files[0]);
$("bg-change").onclick = () => $("bg-file").click();

async function buildBackgrounds() {
  $("bg-row").innerHTML = BACKGROUNDS.map(({ id, name }) =>
    `<label class="theme"><input type="radio" name="background" value="${id}"><b class="bg-swatch" data-pic="${id}"></b><span>${name}</span></label>`).join("");
  $("bg-row").onchange = (e) => {
    const id = e.target.value;
    $("bg-note").textContent = "";
    if (id === "media" && !media) {
      showBackground(background.id);
      $("bg-file").click();
      return;
    }
    store.set("background", id);
    showBackground(id);
  };
  media = await loadMedia();
  setBlur(store.get("blur") === "on");
  showBackground(store.get("background"));
}
function quietBackground() {
  const quiet = document.hidden || $("scanner").open;
  pauseScene(quiet);
  if ($("bg-video").hidden || calm.matches) return;
  if (quiet) $("bg-video").pause(); else $("bg-video").play().catch(() => {});
}
document.addEventListener("visibilitychange", quietBackground);

const tabs = [$("tab-themes"), $("tab-bgs")];
function openTab(tab) {
  for (const t of tabs) {
    const on = t === tab;
    t.setAttribute("aria-selected", on);
    t.tabIndex = on ? 0 : -1;
    $(t.getAttribute("aria-controls")).hidden = !on;
  }
}
tabs.forEach((t, i) => {
  t.onclick = () => openTab(t);
  t.onkeydown = (e) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    openTab(tabs[1 - i]);
    tabs[1 - i].focus();
  };
});

/* ---------- My library: nearest branch, worked out on this device ---------- */
let branches = [];
function miles(a, b) {
  const rad = Math.PI / 180, dLat = (b.lat - a.lat) * rad, dLng = (b.lng - a.lng) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 7917.6 * Math.asin(Math.sqrt(h));
}
const away = (d) => d < 0.1 ? "Right here" : `${d < 10 ? d.toFixed(1) : Math.round(d).toLocaleString()} miles away`;
function say(title, ...lines) {
  const strong = document.createElement("strong");
  strong.textContent = title;
  $("finder-result").replaceChildren(strong, ...lines.map((text) => {
    const line = document.createElement("div");
    line.textContent = text;
    return line;
  }));
}
function showBranch(branch, distance, next) {
  const theme = themes.find((t) => t.mark === branch.mark);
  if (theme) {
    chooseTheme(theme);
    $("theme-row").querySelector(`[value="${theme.id}"]`).checked = true;
    showGroup(theme.group);
  }
  say(branch.name, ...(distance === undefined ? [] : [away(distance)]), branch.address, ...(theme ? ["Your card now has this library's design."] : []));
  $("finder-directions").hidden = false;
  $("finder-directions").href = "https://www.google.com/maps/dir/?api=1&destination=" + encodeURIComponent(`${branch.name}, ${branch.address}`);
  $("finder-next").hidden = !next;
  if (next) {
    $("finder-next").textContent = `Next closest: ${next.branch.name}, ${next.distance.toFixed(1)} mi`;
    $("finder-next").onclick = () => { $("finder-city").value = ""; showBranch(next.branch, next.distance); $("finder-retry").hidden = false; };
  }
}
let search = 0;
function findNearest() {
  const id = ++search;
  $("finder-city").value = "";
  for (const el of ["finder-directions", "finder-next", "finder-retry"]) $(el).hidden = true;
  say("Finding you…", "If your browser asks, allow location.");
  const fail = (title, text) => { if (id === search) { say(title, text); $("finder-retry").hidden = false; } };
  if (!navigator.geolocation) return fail("Location isn't available", "Pick your city below instead.");
  navigator.geolocation.getCurrentPosition(({ coords }) => {
    if (id !== search || !$("finder").open) return; // a city was picked, or the window was closed
    const here = { lat: coords.latitude, lng: coords.longitude };
    const near = branches.map((branch) => ({ branch, distance: miles(here, branch) })).sort((a, b) => a.distance - b.distance);
    showBranch(near[0].branch, near[0].distance, near[1]);
  }, (err) => {
    if (err.code === 1) fail("Location is turned off", "Allow location for this site in your browser settings, or pick your city below.");
    else fail("Couldn't find you", "Try again, or pick your city below.");
  }, { timeout: 15000, maximumAge: 60000 });
}
function buildFinder(card) {
  branches = card.branches || [];
  $("locate").hidden = !branches.length;
  $("finder-city").replaceChildren(new Option("Choose a city", ""), ...(card.cities || []).map(([city, mark]) => new Option(city, mark)));
}
$("locate").onclick = () => { $("finder").showModal(); findNearest(); };
$("finder-retry").onclick = findNearest;
$("finder-city").onchange = (e) => {
  const branch = branches.find((b) => b.mark === e.target.value);
  if (!branch) return;
  search++;
  showBranch(branch);
  $("finder-retry").hidden = false;
};
$("finder-close").onclick = () => $("finder").close();
// The close event arrives late, so ignore it if the window is already open again.
$("finder").addEventListener("close", () => { if (!$("finder").open) search++; });

/* ---------- 3D motion ---------- */
const calm = matchMedia("(prefers-reduced-motion: reduce)");
const REST = { x: 7, y: -16 };
const pose = { x: REST.x, y: REST.y, vx: 0, vy: 0, target: null };
let frame = 0, last = 0;

function paint() {
  const card = $("card");
  card.style.transform = `rotateX(${pose.x}deg) rotateY(${pose.y}deg)`;
  const turn = Math.sin((pose.y * Math.PI) / 180);
  card.style.setProperty("--glare", `${50 + turn * 75 + pose.x * 0.6}%`);
  const wide = Math.max(0.16, Math.abs(Math.cos((pose.y * Math.PI) / 180)));
  $("shadow").style.transform = `translateY(calc(var(--w) * .37)) scaleX(${wide})`;
}
function advance(dt) {
  if (pose.target) {
    for (const a of ["x", "y"]) {
      const v = "v" + a;
      pose[v] += ((pose.target[a] - pose[a]) * 90 - pose[v] * 15) * dt;
      pose[a] += pose[v] * dt;
    }
    if (Math.abs(pose.target.x - pose.x) + Math.abs(pose.target.y - pose.y) < 0.05 && Math.abs(pose.vx) + Math.abs(pose.vy) < 0.5) {
      Object.assign(pose, pose.target, { vx: 0, vy: 0, target: null });
    }
  } else {
    const drag = Math.exp(-3 * dt);
    pose.vx *= drag; pose.vy *= drag;
    pose.y += pose.vy * dt;
    pose.x = Math.max(-80, Math.min(80, pose.x + pose.vx * dt));
  }
}
function step(now) {
  // Small fixed steps keep the speed right even when frames are slow.
  let left = Math.min(0.5, Math.max(0, (now - last) / 1000));
  last = now;
  for (; left > 0; left -= 0.01) advance(Math.min(0.01, left));
  paint();
  const moving = pose.target || Math.abs(pose.vx) + Math.abs(pose.vy) > 1;
  frame = moving ? requestAnimationFrame(step) : 0;
}
function run() { if (!frame) { last = performance.now(); frame = requestAnimationFrame(step); } }
function halt() { cancelAnimationFrame(frame); frame = 0; pose.vx = pose.vy = 0; pose.target = null; }
function go(x, y) {
  if (calm.matches) { halt(); pose.x = x; pose.y = y; paint(); return; }
  pose.target = { x, y };
  run();
}
function flip() {
  const from = pose.target ? pose.target.y : pose.y;
  const side = Math.round((from - REST.y) / 180);
  go(REST.x, (side + 1) * 180 + REST.y);
}

const stage = $("stage");
let grab = null;
stage.addEventListener("pointerdown", (e) => {
  if (grab || e.button) return;
  // A tap during a flip should flip again from where the flip was heading.
  grab = { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp, moved: 0, target: pose.target };
  halt();
  stage.setPointerCapture(e.pointerId);
});
stage.addEventListener("pointermove", (e) => {
  if (!grab || e.pointerId !== grab.id) return;
  const dx = e.clientX - grab.x, dy = e.clientY - grab.y;
  const dt = Math.max(1, e.timeStamp - grab.t) / 1000;
  grab.moved += Math.abs(dx) + Math.abs(dy);
  Object.assign(grab, { x: e.clientX, y: e.clientY, t: e.timeStamp });
  pose.y += dx * 0.45;
  pose.x = Math.max(-80, Math.min(80, pose.x - dy * 0.35));
  pose.vy = Math.max(-700, Math.min(700, (dx * 0.45) / dt));
  pose.vx = Math.max(-400, Math.min(400, (-dy * 0.35) / dt));
  paint();
});
function release(e) {
  if (!grab || e.pointerId !== grab.id) return;
  const { moved, t, target } = grab;
  grab = null;
  if (e.type === "pointerup" && moved < 6) { pose.target = target; flip(); return; }
  if (calm.matches || e.timeStamp - t > 80) pose.vx = pose.vy = 0;
  run();
}
stage.addEventListener("pointerup", release);
stage.addEventListener("pointercancel", release);
stage.addEventListener("keydown", (e) => {
  const at = pose.target || pose;
  const moves = { ArrowLeft: [0, -20], ArrowRight: [0, 20], ArrowUp: [15, 0], ArrowDown: [-15, 0] };
  if (moves[e.key]) go(Math.max(-80, Math.min(80, at.x + moves[e.key][0])), at.y + moves[e.key][1]);
  else if (["f", "F", " ", "Enter"].includes(e.key)) flip();
  else return;
  e.preventDefault();
});
$("flip").onclick = flip;

/* ---------- Full screen: just the card. iPhones can't make a page truly full screen,
   so there the menus are hidden and the card fills the page. ---------- */
const inSolo = () => document.body.classList.contains("solo");
function setSolo(on) {
  if (on === inSolo()) return;
  document.body.classList.toggle("solo", on);
  $("solo").setAttribute("aria-label", on ? "Leave full screen" : "Show only the card, full screen");
  if (on) { scrollTo(0, 0); document.documentElement.requestFullscreen?.().catch(() => {}); }
  else if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
}
$("solo").onclick = () => setSolo(!inSolo());
document.addEventListener("fullscreenchange", () => { if (!document.fullscreenElement) setSolo(false); });
document.addEventListener("keydown", (e) => { if (e.key === "Escape") setSolo(false); });

/* ---------- Scan screen ---------- */
let wake = null;
async function keepAwake() {
  try {
    const lock = await navigator.wakeLock?.request("screen");
    if ($("scanner").open) wake = lock; else lock?.release();
  } catch {}
}
$("scan").onclick = () => { $("scanner").showModal(); $("scan-close").focus(); keepAwake(); quietBackground(); };
$("scan-close").onclick = () => $("scanner").close();
$("scanner").addEventListener("close", () => { wake?.release(); wake = null; quietBackground(); $("copy").textContent = "Copy number"; });
document.addEventListener("visibilitychange", () => { if (!document.hidden && $("scanner").open) keepAwake(); });
$("copy").onclick = async () => {
  try { await navigator.clipboard.writeText($("scan-number").textContent); $("copy").textContent = "Copied"; }
  catch { $("copy").textContent = "Couldn't copy"; }
};

/* ---------- Sign in ---------- */
function showCard(card) {
  buildCard(card);
  buildThemes(card);
  buildBackgrounds();
  buildFinder(card);
  $("lock").hidden = true;
  $("viewer").hidden = false;
  $("signout").hidden = false;
  if (!calm.matches) { pose.y = REST.y - 180; pose.x = 24; }
  paint();
  go(REST.x, REST.y);
}
function showLock(message = "") {
  $("viewer").hidden = true;
  $("signout").hidden = true;
  $("lock").hidden = false;
  $("lock-error").textContent = message;
  $("password").focus();
}
$("reveal").onclick = () => {
  const show = $("password").type === "password";
  $("password").type = show ? "text" : "password";
  $("reveal").textContent = show ? "Hide" : "Show";
  $("reveal").setAttribute("aria-pressed", show);
};
$("lock-form").onsubmit = async (e) => {
  e.preventDefault();
  const button = $("unlock");
  button.disabled = true;
  button.textContent = "Checking…";
  $("lock-error").textContent = "";
  try {
    const vault = await fetchVault().catch(() => { throw new Error("offline"); });
    const key = await deriveKey($("password").value, vault);
    const card = await openVault(key, vault);
    $("password").value = "";
    await saveKey(key).catch(() => {});
    navigator.storage?.persist?.().catch(() => {});
    showCard(card);
  } catch (err) {
    showLock(err.message === "offline"
      ? "Couldn't load the card. Check your connection and try again."
      : "That password isn't right. Try again.");
    $("password").select();
  } finally {
    button.disabled = false;
    button.textContent = "Unlock card";
  }
};
$("signout").onclick = async () => {
  if (!confirm("Sign out on this device? You'll need the password to see the card again.")) return;
  try { await forgetKey(); } catch { alert("Couldn't sign out. Clear this site's data in your browser instead."); return; }
  location.reload();
};

(async function start() {
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
  const key = await loadKey();
  if (!key) return showLock();
  let vault;
  try { vault = await fetchVault(); }
  catch { return showLock("Couldn't load the card. Check your connection and reload the page."); }
  try { showCard(await openVault(key, vault)); }
  catch { showLock("The card or its password was updated. Enter the current password."); }
})();
