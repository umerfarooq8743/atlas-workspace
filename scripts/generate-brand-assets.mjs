// Generates every brand image from scripts/brand/logo.svg so they stay in sync:
//   src/app/icon.svg, favicon.ico, apple-icon.png          (browser tabs, Google results, iOS)
//   public/og-image.png                                    (link previews on WhatsApp, LinkedIn, X…)
//   public/icons/*.png, public/logo.png                    (web app manifest, structured-data logo)
// Run with: npm run brand   (uses Playwright's Chromium to rasterise)
import { chromium } from "@playwright/test";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const logo = readFileSync(join(root, "scripts/brand/logo.svg"), "utf8");
const logoInline = logo.replace(/<title>.*?<\/title>/s, "");
const out = (p) => {
  const full = join(root, p);
  mkdirSync(dirname(full), { recursive: true });
  return full;
};

const browser = await chromium.launch();
const page = await browser.newPage({ deviceScaleFactor: 1 });

async function renderSquare(size, { padding = 0, background = "transparent", radius = true } = {}) {
  const svg = radius ? logoInline : logoInline.replace('rx="9"', 'rx="0"');
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(
    `<html><body style="margin:0;background:${background}"><div style="width:${size}px;height:${size}px;display:grid;place-items:center;box-sizing:border-box;padding:${padding}px">${svg.replace("<svg ", `<svg style="width:100%;height:100%" `)}</div></body></html>`,
  );
  return page.screenshot({ omitBackground: background === "transparent", type: "png" });
}

/** ICO file that embeds PNG images (supported by every modern browser and Google). */
function buildIco(pngs) {
  const header = Buffer.alloc(6 + 16 * pngs.length);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(pngs.length, 4);
  let offset = header.length;
  pngs.forEach(({ size, data }, i) => {
    const e = 6 + i * 16;
    header.writeUInt8(size >= 256 ? 0 : size, e);
    header.writeUInt8(size >= 256 ? 0 : size, e + 1);
    header.writeUInt8(0, e + 2);
    header.writeUInt8(0, e + 3);
    header.writeUInt16LE(1, e + 4);
    header.writeUInt16LE(32, e + 6);
    header.writeUInt32LE(data.length, e + 8);
    header.writeUInt32LE(offset, e + 12);
    offset += data.length;
  });
  return Buffer.concat([header, ...pngs.map((p) => p.data)]);
}

// Favicons and app icons
writeFileSync(out("src/app/icon.svg"), logo);
const icoSizes = [16, 32, 48];
const icoImages = [];
for (const size of icoSizes) icoImages.push({ size, data: await renderSquare(size) });
writeFileSync(out("src/app/favicon.ico"), buildIco(icoImages));
// iOS adds its own rounded corners, so the apple icon is a full-bleed square.
writeFileSync(out("src/app/apple-icon.png"), await renderSquare(180, { radius: false, background: "#0f6e78" }));
writeFileSync(out("public/icons/icon-192.png"), await renderSquare(192));
writeFileSync(out("public/icons/icon-512.png"), await renderSquare(512));
// Maskable icons keep the mark inside the central safe zone (~80%).
writeFileSync(out("public/icons/icon-maskable-512.png"), await renderSquare(512, { padding: 64, background: "#0f6e78", radius: false }));
writeFileSync(out("public/logo.png"), await renderSquare(512));

// Social share image (1200 × 630)
await page.setViewportSize({ width: 1200, height: 630 });
await page.setContent(`<!doctype html><html><head>
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Instrument+Serif:ital@0;1&family=Inter:wght@400;500;600;700&display=block" rel="stylesheet">
<style>
  *{box-sizing:border-box;margin:0}
  body{width:1200px;height:630px;font-family:Inter,system-ui,sans-serif;color:#f0fdfa;overflow:hidden;
    background:radial-gradient(900px 500px at 85% 10%,rgba(20,184,166,.28),transparent 60%),radial-gradient(700px 420px at 0% 100%,rgba(245,184,61,.16),transparent 60%),linear-gradient(135deg,#0b1d2b,#0f2f3a 55%,#0f3d46)}
  .grid{position:absolute;inset:0;background-image:linear-gradient(rgba(255,255,255,.05) 1px,transparent 1px),linear-gradient(90deg,rgba(255,255,255,.05) 1px,transparent 1px);background-size:48px 48px;mask-image:linear-gradient(90deg,#000 30%,transparent 90%)}
  .wrap{position:relative;padding:72px 80px;height:100%;display:flex;flex-direction:column}
  .brand{display:flex;align-items:center;gap:20px}
  .brand svg{width:84px;height:84px;filter:drop-shadow(0 10px 24px rgba(0,0,0,.35))}
  .name{font-size:40px;font-weight:700;letter-spacing:-.02em}.name i{font-family:'Instrument Serif',serif;font-weight:400;font-size:46px;color:#99f6e4;margin-left:6px}
  h1{margin-top:52px;font-family:'Instrument Serif',Georgia,serif;font-weight:400;font-size:82px;line-height:1.02;letter-spacing:-.015em;max-width:900px}
  h1 em{color:#5eead4}
  .chips{margin-top:auto;display:flex;gap:14px;flex-wrap:wrap}
  .chip{padding:12px 22px;border-radius:999px;background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.14);font-size:24px;font-weight:500}
  .chip b{color:#f5b83d}
</style></head><body><div class="grid"></div><div class="wrap">
  <div class="brand">${logoInline}<div class="name">Atlas<i>Workspace</i></div></div>
  <h1>Resumes, notes, banners &amp; <em>60+ tools</em>, private in your browser.</h1>
  <div class="chips"><span class="chip"><b>●</b> No sign-up</span><span class="chip">PDF resume export</span><span class="chip">JSON &amp; developer tools</span><span class="chip">Nothing uploaded</span></div>
</div></body></html>`);
await page.evaluate(() => document.fonts.ready);
await page.waitForTimeout(300);
const og = await page.screenshot({ type: "png" });
// Served from /og-image.png and referenced explicitly in every page's metadata (see src/lib/seo.tsx).
writeFileSync(out("public/og-image.png"), og);

await browser.close();
console.log("Brand assets generated.");
