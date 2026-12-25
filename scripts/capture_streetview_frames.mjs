#!/usr/bin/env node
/**
 * Capture and store individual Google Street View reference frames on disk
 * (references/streetview/frames/<id>.jpg) and update references/streetview/manifest.json
 * with actual snapped pano coordinates, heading, address label, and capture date.
 *
 * Usage:
 *   node scripts/capture_streetview_frames.mjs --limit 5
 *   node scripts/capture_streetview_frames.mjs --street "Hlavná"
 *   node scripts/capture_streetview_frames.mjs --all --concurrency 2
 */

import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
// Use globally installed Playwright
const playwrightPath = '/home/twd/.nvm/versions/node/v22.14.0/lib/node_modules/playwright';
const { chromium } = require(playwrightPath);

const ROOT = '/home/twd/dev/gta-gajary';
const MANIFEST_PATH = path.join(ROOT, 'references/streetview/manifest.json');
const FRAMES_DIR = path.join(ROOT, 'references/streetview/frames');

const args = process.argv.slice(2);
const getArg = (flag, fallback = null) => {
  const i = args.indexOf(flag);
  return i >= 0 && args[i + 1] ? args[i + 1] : fallback;
};
const streetFilter = getArg('--street', null);
const limit = parseInt(getArg('--limit', '0'), 10) || 0;
const stride = parseInt(getArg('--stride', '1'), 10) || 1;
const force = args.includes('--force');

const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));
fs.mkdirSync(FRAMES_DIR, { recursive: true });

let todo = manifest.frames.filter((fr, idx) => {
  if (streetFilter && fr.street.toLowerCase() !== streetFilter.toLowerCase()) return false;
  if (stride > 1 && idx % stride !== 0) return false;
  if (!force && fr.capture && fr.capture.status === 'ok' && fr.capture.file && fs.existsSync(path.join(ROOT, fr.capture.file))) {
    return false;
  }
  return true;
});
if (limit > 0) todo = todo.slice(0, limit);

console.log(`Capturing ${todo.length} Street View frame(s)...`);
if (todo.length === 0) process.exit(0);

const browser = await chromium.launch({
  headless: true,
  args: ['--no-sandbox'],
});

const context = await browser.newContext({
  viewport: { width: 1280, height: 720 },
  locale: 'sk-SK',
});

const page = await context.newPage();

async function handleConsentIfPresent() {
  const url = page.url();
  if (!url.includes('consent.google')) return false;
  const clicked = await page.evaluate(() => {
    const btns = Array.from(document.querySelectorAll('button, input[type="submit"]'));
    const match = btns.find((el) => {
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) return false;
      const txt = (el.textContent || el.getAttribute('aria-label') || el.getAttribute('value') || '').trim();
      return /Prijať všetko|Odmietnuť všetko|Accept all|Reject all/i.test(txt);
    });
    if (match) {
      match.click();
      return true;
    }
    return false;
  });
  if (clicked) {
    await page.waitForNavigation({ waitUntil: 'domcontentloaded', timeout: 15000 }).catch(() => {});
    await page.waitForTimeout(2000);
  }
  return clicked;
}

function parsePanoUrl(u) {
  // Example: /maps/@48.4657812,16.9253821,3a,90y,118.4h,90t/data=...
  const m = u.match(/@(-?\d+\.\d+),(-?\d+\.\d+),3a,(\d+(?:\.\d+)?)y,(\d+(?:\.\d+)?)h,(\d+(?:\.\d+)?)t/);
  if (!m) return null;
  const panoIdMatch = u.match(/!1s([^!]+)/);
  return {
    lat: parseFloat(m[1]),
    lon: parseFloat(m[2]),
    fov: parseFloat(m[3]),
    heading: parseFloat(m[4]),
    pitch: parseFloat(m[5]) - 90,
    panoId: panoIdMatch ? panoIdMatch[1] : null,
  };
}

let okCount = 0;
let missCount = 0;

for (let i = 0; i < todo.length; i++) {
  const fr = todo[i];
  const relFile = `references/streetview/frames/${fr.id}.jpg`;
  const absFile = path.join(ROOT, relFile);

  try {
    await page.goto(fr.url, { waitUntil: 'domcontentloaded', timeout: 25000 });
    await page.waitForTimeout(1500);
    if (page.url().includes('consent.google')) {
      await handleConsentIfPresent();
      // Consent form automatically redirects to fr.url — just wait for Maps URL!
      await page.waitForURL(/google\.com\/maps/, { timeout: 20000 }).catch(() => {});
    }

    // Check for CAPTCHA / sorry page — NEVER bypass
    if (page.url().includes('/sorry/') || (await page.locator('iframe[src*="recaptcha"]').count()) > 0) {
      console.error('STOPPED: Anti-bot / CAPTCHA gate detected. Stopping capture cleanly.');
      break;
    }

    // Wait for Street View pano URL & canvas to finish painting
    await page.waitForFunction(() => location.href.includes(',3a,'), { timeout: 12000 }).catch(() => {});
    await page.waitForTimeout(3500);
    const finalUrl = page.url();
    const parsed = parsePanoUrl(finalUrl);

    // Check if Google says "No Street View available"
    const bodyText = await page.evaluate(() => document.body.innerText || '');
    const noPano =
      !parsed ||
      bodyText.includes('Nie sú tu k dispozícii žiadne snímky') ||
      bodyText.includes('No Street View');

    if (noPano) {
      fr.capture = {
        status: 'no_pano',
        capturedAt: new Date().toISOString(),
        finalUrl,
      };
      missCount++;
      console.log(`[${i + 1}/${todo.length}] ${fr.id} (${fr.street}) -> NO PANO`);
    } else {
      // Extract address & capture date from the top-left Street View overlay card
      const metaInfo = await page.evaluate(() => {
        const text = (document.body.innerText || '').split('\n').map((s) => s.trim()).filter(Boolean);
        const dateLine = text.find((t) => /^\d{1,2}\/\d{4}$/.test(t) || /^(jan|feb|mar|apr|máj|jún|júl|aug|sep|okt|nov|dec)/i.test(t)) || '';
        const addrLine = text.find((t) => t.includes('Gajary') || /\d+\s+[A-ZÁČĎÉÍĹĽŇÓÔŔŠŤÚÝŽ]/.test(t)) || '';
        return { address: addrLine, date: dateLine };
      });

      // Hide clutter widgets subtly only? Better: keep clean full-viewport screenshot including mini address/date for provenance!
      await page.screenshot({ path: absFile, type: 'jpeg', quality: 82 });

      // Calculate snap distance in metres from requested point
      const dLat = (parsed.lat - fr.req.lat) * 111320;
      const dLon = (parsed.lon - fr.req.lon) * 111320 * Math.cos((fr.req.lat * Math.PI) / 180);
      const snapDistM = Math.round(Math.hypot(dLat, dLon) * 10) / 10;

      fr.capture = {
        status: 'ok',
        file: relFile,
        lat: parsed.lat,
        lon: parsed.lon,
        heading: parsed.heading,
        fov: parsed.fov,
        panoId: parsed.panoId,
        snapDistM,
        address: metaInfo.address,
        date: metaInfo.date,
        capturedAt: new Date().toISOString(),
      };
      okCount++;
      console.log(
        `[${i + 1}/${todo.length}] ${fr.id} (${fr.street}) -> OK snap=${snapDistM}m hdg=${parsed.heading}° date=${metaInfo.date} "${metaInfo.address}"`
      );
    }
  } catch (err) {
    fr.capture = {
      status: 'error',
      error: String(err.message || err),
      capturedAt: new Date().toISOString(),
    };
    missCount++;
    console.log(`[${i + 1}/${todo.length}] ${fr.id} -> ERROR: ${err.message}`);
  }

  // Save manifest after every frame so progress is never lost!
  fs.writeFileSync(MANIFEST_PATH, JSON.stringify(manifest, null, 1), 'utf8');
}

await browser.close();
console.log(`Done! Captured OK: ${okCount}, No-pano/Err: ${missCount}`);
