// Card designs that ship with the app. A card can bring more of its own in the vault.
// Team designs use colors and simple drawings only, no team logos.
const line = (d, color, w) => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const shape = (d, color) => `<path d="${d}" fill="${color}"/>`;
const ring = (x, y, r, color, w) => `<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="${color}" stroke-width="${w}"/>`;
const wave = (y, a, len, color) => {
  let d = `M-20 540V${y}`;
  for (let x = -20; x < 880; x += len) d += `q${len / 4} ${-a} ${len / 2} 0t${len / 2} 0`;
  return shape(d + "V540Z", color);
};
const stitches = (x0, dir, color) => {
  let s = line(`M${x0} 300q${dir * 90} 120 0 250`, color, 4);
  for (let i = 0; i < 9; i++) {
    const t = (i + 0.5) / 9, x = x0 + dir * 180 * t * (1 - t), y = 300 + 240 * t + 10 * t * t;
    s += line(`M${x - 15} ${y - 9}L${x} ${y}L${x + 15} ${y - 9}`, color, 5);
  }
  return s;
};
const yards = () => {
  let s = "";
  for (let x = 38; x < 856; x += 78) {
    s += line(`M${x} 312V540`, "rgba(255,255,255,.55)", 5);
    for (let k = 1; k < 5; k++) s += line(`M${x + k * 15.6} 334v12M${x + k * 15.6} 506v12`, "rgba(255,255,255,.45)", 3);
  }
  return s;
};
const colors = (c1, c2, c3, c4, c5, c6) => ({ "--c1": c1, "--c2": c2, "--c3": c3, "--c4": c4, "--c5": c5, "--c6": c6 });

export const THEMES = [
  ...[["clear", "Original"], ["midnight", "Midnight"], ["sunset", "Sunset"], ["redwood", "Redwood"],
    ["holo", "Hologram"], ["gold", "Gold"], ["shelf", "Bookshelf"], ["datedue", "Date due"]].map(([id, name]) => ({ id, name, group: "Designs" })),
  { id: "sharks", name: "Sharks", group: "Teams",
    vars: { "--plate": "linear-gradient(#0b1418, #00545c 62%)", "--band": "#006d75", "--edge": "#2fa3aa", "--name": "#bfe6e8", "--main": "#fff", "--text": "#fff", "--label": "#fff", "--label-edge": "#04262a", ...colors("#ea7200", "#0b1418", "#fff", "#7ccfd3", "#d5f0f1", "#ea7200") },
    art: shape("M318 480C372 446 420 392 440 326C486 350 506 402 498 480Z", "#8fa7ad") + shape("M440 326C486 350 506 402 498 480H470C474 402 464 360 440 326Z", "#5f7980") + wave(446, 26, 120, "#00868f") + wave(482, 22, 150, "#006d75") + wave(516, 16, 110, "#00454b") },
  { id: "lakers", name: "Lakers", group: "Teams",
    vars: { "--plate": "linear-gradient(120deg, #6b2fa0, #45196f)", "--band": "#fdb927", "--edge": "#f0c35a", "--name": "#552583", "--main": "#3f1868", "--text": "#2c0f4b", "--label": "#fff", "--label-edge": "#2c0f4b", ...colors("#fff", "#552583", "#2c0f4b", "#8353b3", "#fff1c9", "#fff") },
    art: ring(428, 540, 172, "rgba(253,185,39,.75)", 9) + ring(428, 540, 66, "rgba(253,185,39,.75)", 9) + line("M-20 316H876M30 316V540M826 316V540", "rgba(253,185,39,.6)", 7) },
  { id: "warriors", name: "Golden State", group: "Teams",
    vars: { "--plate": "linear-gradient(#1d428a, #2c5bb5)", "--band": "#1d428a", "--edge": "#ffc72c", "--name": "#ffe08a", "--main": "#fff", "--text": "#fff", "--label": "#fff", "--label-edge": "#0d2350", ...colors("#ffc72c", "#5f86cf", "#fff", "#8fabdf", "#c8d7f2", "#ffc72c") },
    art: shape("M206 318h26V540h-26zM624 318h26V540h-26zM206 372h26v8h-26z", "#ffc72c") + line("M-60 340Q120 470 219 322Q428 600 637 322Q736 470 916 340", "#ffc72c", 7) +
      Array.from({ length: 23 }, (_, i) => { const x = 238 + i * 17.3, t = (x - 219) / 418; return line(`M${x} ${322 + 556 * t * (1 - t)}V474`, "rgba(255,199,44,.55)", 2.5); }).join("") + shape("M0 470h856v14H0z", "#ffc72c") + wave(514, 14, 130, "#12306a") },
  { id: "niners", name: "49ers", group: "Teams",
    vars: { "--plate": "linear-gradient(#aa0000, #7d0000)", "--band": "#c2a565", "--edge": "#d6bd85", "--name": "#5c0000", "--main": "#8a0000", "--text": "#3b0000", "--label": "#fff", "--label-edge": "#4a0000", ...colors("#fff", "#aa0000", "#5c0000", "#8a5a34", "#efe0bb", "#fff") }, art: yards() },
  { id: "giants", name: "Giants", group: "Teams",
    vars: { "--plate": "linear-gradient(#262321, #100f0e)", "--band": "#f7efdc", "--edge": "#fd5a1e", "--name": "#4d463d", "--main": "#d8430b", "--label": "#fff3dc", "--label-edge": "#000", ...colors("#fd5a1e", "#27251f", "#000", "#8b7f6d", "#e4d3ae", "#fd5a1e") },
    art: stitches(300, 1, "#fd5a1e") + stitches(556, -1, "#fd5a1e") },
  { id: "dodgers", name: "Dodgers", group: "Teams",
    vars: { "--plate": "linear-gradient(#005a9c, #00427a)", "--band": "#fff", "--edge": "#7fb2db", "--name": "#5b6a75", "--main": "#005a9c", "--label": "#fff", "--label-edge": "#002c55", ...colors("#d7263d", "#005a9c", "#003263", "#5d97c5", "#c4dcef", "#d7263d") },
    art: stitches(300, 1, "#e84a5f") + stitches(556, -1, "#e84a5f") },
  { id: "as", name: "A's", group: "Teams",
    vars: { "--plate": "linear-gradient(#0b5a42, #003831)", "--band": "#efb21e", "--edge": "#e8c25d", "--name": "#1d5a45", "--main": "#003831", "--text": "#00281f", "--label": "#fff", "--label-edge": "#00281f", ...colors("#fff", "#00523f", "#00281f", "#5a8a5a", "#fbe6ae", "#fff") },
    art: shape("M428 328L620 540H236Z", "#a9713f") + shape("M428 368L560 512L540 540H316L296 512Z", "#1c7a55") + line("M428 540L120 200M428 540L736 200", "rgba(255,255,255,.35)", 5) + [[428, 336], [604, 526], [252, 526]].map(([x, y]) => `<rect x="${x - 11}" y="${y - 11}" width="22" height="22" fill="#fff" transform="rotate(45 ${x} ${y})"/>`).join("") },
  { id: "quakes", name: "Earthquakes", group: "Teams",
    vars: { "--plate": "linear-gradient(#15181c, #0a0c0e)", "--band": "#0067b1", "--edge": "#3c93d2", "--name": "#cfe5f6", "--main": "#fff", "--text": "#fff", "--label": "#fff", "--label-edge": "#04121f", ...colors("#e2231a", "#0a0c0e", "#fff", "#7db7e2", "#d5e9f8", "#e2231a") },
    art: line("M-10 426H120l14-26 16 60 18-104 22 164 24-190 24 176 20-120 18 74 16-34H420l12-20 16 50 18-96 22 150 22-176 24 158 18-92 16 40H700l12-22 14 44 16-70 18 96 16-48H870", "#2f8fd6", 6) },
];
