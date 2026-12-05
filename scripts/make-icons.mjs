// Renders the SVG logo into PNG icons (PWA, Apple touch, favicon) and logo.png.
// Usage: node scripts/make-icons.mjs [extra-output-dir]
import { chromium } from "playwright";
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const mark = fs.readFileSync(path.join(root, "public/logo-mark.svg"), "utf8");
const full = fs.readFileSync(path.join(root, "public/logo.svg"), "utf8");
const extra = process.argv[2];

const browser = await chromium.launch({ executablePath: process.env.CHROME || "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const page = await browser.newPage();

async function render(svg, w, h, out, { bg = "transparent", pad = 0 } = {}) {
  await page.setViewportSize({ width: w, height: h });
  await page.setContent(`<html><body style="margin:0;background:${bg};display:flex;align-items:center;justify-content:center;width:${w}px;height:${h}px">
    <div style="width:${w - pad * 2}px;height:${h - pad * 2}px">${svg.replace("<svg ", '<svg width="100%" height="100%" ')}</div></body></html>`);
  await page.screenshot({ path: out, omitBackground: bg === "transparent" });
  console.log("wrote", out);
}

const icons = path.join(root, "public/icons");
fs.mkdirSync(icons, { recursive: true });
await render(mark, 192, 192, path.join(icons, "icon-192.png"));
await render(mark, 512, 512, path.join(icons, "icon-512.png"));
// Maskable: full-bleed blue with the mark inside the safe zone.
await render(mark, 512, 512, path.join(icons, "maskable-512.png"), { bg: "#1739A8", pad: 64 });
await render(mark, 180, 180, path.join(root, "src/app/apple-icon.png"), { bg: "#FFFFFF", pad: 0 });
await render(mark, 48, 48, path.join(icons, "favicon-48.png"));
await render(full, 900, 216, path.join(icons, "logo.png"), { bg: "#FFFFFF", pad: 24 });
if (extra) {
  fs.mkdirSync(extra, { recursive: true });
  await render(full, 1200, 288, path.join(extra, "logo.png"), { bg: "#FFFFFF", pad: 32 });
  await render(mark, 512, 512, path.join(extra, "logo-mark.png"));
}
await browser.close();
