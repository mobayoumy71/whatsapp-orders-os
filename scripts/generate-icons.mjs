// Generates Android launcher icons + splash screens for «احسبلي» from the
// original cartoon chat-bubble logo drawn below (no trademark artwork).
// Runs automatically after `npx cap sync` via the "capacitor:sync:after"
// npm script, so GitHub Actions produces branded icons with no workflow change.
import sharp from "sharp";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const res = path.join(root, "android", "app", "src", "main", "res");
const LOGO_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
<defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0e9f6e"/><stop offset="1" stop-color="#075e46"/></linearGradient>
<linearGradient id="bub" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4be38a"/><stop offset="1" stop-color="#1fbf63"/></linearGradient></defs>
<rect width="512" height="512" rx="112" fill="url(#bg)"/>
<circle cx="96" cy="92" r="46" fill="#ffffff" opacity="0.12"/><circle cx="440" cy="430" r="70" fill="#ffffff" opacity="0.10"/>
<!-- original cartoon chat-bubble character -->
<path d="M256 74c-96 0-172 68-172 152 0 34 13 65 35 90L96 402l92-22c21 9 44 14 68 14 96 0 172-68 172-152S352 74 256 74Z" fill="url(#bub)" stroke="#064e3a" stroke-width="14" stroke-linejoin="round"/>
<ellipse cx="196" cy="128" rx="62" ry="30" fill="#ffffff" opacity="0.35" transform="rotate(-18 196 128)"/>
<circle cx="198" cy="214" r="17" fill="#123528"/><circle cx="300" cy="214" r="17" fill="#123528"/>
<circle cx="204" cy="208" r="6" fill="#fff"/><circle cx="306" cy="208" r="6" fill="#fff"/>
<path d="M206 272c18 24 82 24 100 0" fill="none" stroke="#123528" stroke-width="14" stroke-linecap="round"/>
<circle cx="156" cy="262" r="20" fill="#ffb3a7" opacity="0.85"/><circle cx="348" cy="262" r="20" fill="#ffb3a7" opacity="0.85"/>
<!-- arm holding order paper -->
<path d="M382 300c34 8 52 28 54 52" fill="none" stroke="#064e3a" stroke-width="26" stroke-linecap="round"/>
<g transform="translate(-16,-14) rotate(8 386 386)">
<rect x="322" y="318" width="128" height="150" rx="14" fill="#ffffff" stroke="#d7e5dc" stroke-width="6"/>
<path d="M344 352h84M344 382h84M344 412h52" stroke="#9db8aa" stroke-width="11" stroke-linecap="round"/>
<path d="M342 438l14 14 26-30" fill="none" stroke="#0b7a55" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/>
<circle cx="418" cy="438" r="15" fill="#ffd34d" stroke="#d99a16" stroke-width="5"/>
</g>
<!-- pencil -->
<g transform="translate(-14,-10) rotate(38 452 330)">
<rect x="436" y="252" width="30" height="118" rx="8" fill="#ffc93c" stroke="#c47f0a" stroke-width="6"/>
<path d="M436 370h30l-15 38Z" fill="#ffe3b3" stroke="#c47f0a" stroke-width="6" stroke-linejoin="round"/>
<path d="M444 392h14l-7 16Z" fill="#333"/>
<rect x="436" y="252" width="30" height="24" rx="8" fill="#ff8fa3" stroke="#c47f0a" stroke-width="6"/>
</g>
</svg>`;
// Foreground variant: transparent background, character inset for adaptive-icon safe zone.
const FG_SVG = LOGO_SVG
  .replace(/<rect width="512"[^/]*\/>/, "")
  .replace(/<circle cx="96"[^/]*\/><circle cx="440"[^/]*\/>/, "");

const mipmaps = { "mipmap-mdpi": 48, "mipmap-hdpi": 72, "mipmap-xhdpi": 96, "mipmap-xxhdpi": 144, "mipmap-xxxhdpi": 192 };
const splashes = {
  "drawable": [480, 320], "drawable-land-mdpi": [480, 320], "drawable-land-hdpi": [800, 480],
  "drawable-land-xhdpi": [1280, 720], "drawable-land-xxhdpi": [1600, 960], "drawable-land-xxxhdpi": [1920, 1280],
  "drawable-port-mdpi": [320, 480], "drawable-port-hdpi": [480, 800], "drawable-port-xhdpi": [720, 1280],
  "drawable-port-xxhdpi": [960, 1600], "drawable-port-xxxhdpi": [1280, 1920]
};
async function png(svg, w, h, out) {
  await mkdir(path.dirname(out), { recursive: true });
  await sharp(Buffer.from(svg), { density: 300 }).resize(w, h).png().toFile(out);
  console.log("wrote", path.relative(root, out), w + "x" + h);
}
for (const [dir, size] of Object.entries(mipmaps)) {
  await png(LOGO_SVG, size, size, path.join(res, dir, "ic_launcher.png"));
  await png(LOGO_SVG, size, size, path.join(res, dir, "ic_launcher_round.png"));
  const fg = Math.round(size * 2.25); // 108dp foreground canvas
  // pad character into adaptive-icon safe zone
  const inner = Math.round(fg * 0.72), pad = Math.round((fg - inner) / 2);
  const buf = await sharp(Buffer.from(FG_SVG), { density: 300 }).resize(inner, inner).png().toBuffer();
  await mkdir(path.join(res, dir), { recursive: true });
  await sharp({ create: { width: fg, height: fg, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite([{ input: buf, left: pad, top: pad }]).png()
    .toFile(path.join(res, dir, "ic_launcher_foreground.png"));
  console.log("wrote", path.join("android/app/src/main/res", dir, "ic_launcher_foreground.png"), fg + "x" + fg);
}
for (const [dir, [w, h]] of Object.entries(splashes)) {
  const logoSize = Math.round(Math.min(w, h) * 0.62);
  const logo = await sharp(Buffer.from(LOGO_SVG), { density: 300 }).resize(logoSize, logoSize).png().toBuffer();
  await mkdir(path.join(res, dir), { recursive: true });
  await sharp({ create: { width: w, height: h, channels: 4, background: { r: 7, g: 94, b: 70, alpha: 1 } } })
    .composite([{ input: logo, left: Math.round((w - logoSize) / 2), top: Math.round((h - logoSize) / 2) }])
    .png().toFile(path.join(res, dir, "splash.png"));
  console.log("wrote", path.join("android/app/src/main/res", dir, "splash.png"), w + "x" + h);
}
// Adaptive icon background colour to match the logo green.
await mkdir(path.join(res, "values"), { recursive: true });
await writeFile(path.join(res, "values", "ic_launcher_background.xml"),
  '<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">#075E46</color>\n</resources>\n');
try {
  const stringsPath = path.join(res, "values", "strings.xml");
  const { readFile } = await import("node:fs/promises");
  let strings = await readFile(stringsPath, "utf8");
  strings = strings.replace(/(<string name="app_name">)[^<]*(<\/string>)/, "$1احسبلي$2")
                   .replace(/(<string name="title_activity_main">)[^<]*(<\/string>)/, "$1احسبلي$2");
  await writeFile(stringsPath, strings);
  console.log("app_name set to احسبلي");
} catch (e) { console.warn("strings.xml not updated:", e.message); }
console.log("Icons generated for احسبلي.");
