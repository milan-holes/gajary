/**
 * The views of scripts/streetview_views.py in the game, for comparing them with Street View. Asks nothing of Google.
 *
 *     node scripts/streetview_game.mjs <folder> <place> [http://127.0.0.1:5173/]
 *
 * Needs a running `npm run dev`. Same place, height (2.5 m), direction and angle as the picture; midday, clear sky, summer.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';

const [folder, place, url = 'http://127.0.0.1:5173/'] = process.argv.slice(2);
if (!folder || !place) throw new Error('node scripts/streetview_game.mjs <folder> <place> [url]');
const views = JSON.parse(readFileSync(`${folder}/${place}-views.json`, 'utf8'));
const pixel = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');
const installed = '/opt/pw-browsers/chromium';
const browser = await chromium.launch({
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
  ...(!existsSync(chromium.executablePath()) && existsSync(installed) ? { executablePath: installed } : {}),
});
try {
  const page = await browser.newPage({ viewport: { width: 640, height: 440 }, reducedMotion: 'reduce' });
  page.on('pageerror', (e) => console.error('Error in the game:', e.message));
  await page.route((u) => u.hostname !== new URL(url).hostname, (r) => r.fulfill({ contentType: 'image/png', body: pixel, headers: { 'access-control-allow-origin': '*' } }));
  // The game keeps to itself and runs by the clock: for this it is handed out and stands still
  await page.route('**/src/main.ts*', async (r) => {
    const answer = await r.fetch();
    const body = (await answer.text()).replace('new GtaGajaryGame();', 'window.game = new GtaGajaryGame();').replace('requestAnimationFrame(this.animate);', '');
    await r.fulfill({ response: answer, body });
  });
  await page.addInitScript((town) => {
    localStorage.setItem('gta-gajary-settings', JSON.stringify({ quality: 'high', weather: 'clear', lang: 'sk', langPicked: true, satellite: false, town, day: 200, spawn: 'x' }));
    Element.prototype.requestPointerLock = () => Promise.reject(new Error('not here'));
    let time = 0;
    window.pass = (seconds) => { for (let t = 0; t < seconds; t += 1 / 30) window.game.updateSimulation(1 / 30, (time += 1 / 30)); };
  }, place);
  await page.goto(url);
  await page.waitForFunction(() => { const b = document.getElementById('btn-play'); return b && !b.disabled; }, null, { timeout: 60000 });
  await page.evaluate(() => { document.getElementById('btn-play').click(); window.pass(0.1); window.game.dayNight.set(12.5); });
  for (const [i, v] of views.entries()) {
    const data = await page.evaluate((v) => {
      const { game: g } = window, { world: w, camera: c } = g, s = g.playerPeds.state;
      const dx = v.tx - v.x, dz = v.tz - v.z, l = Math.hypot(dx, dz);
      // The player stands behind the camera, so that the streets there are loaded
      const x = v.x - (dx / l) * 3, z = v.z - (dz / l) * 3;
      Object.assign(s, { x, z, y: w.floorHeight(x, z) });
      window.pass(0.3);
      const y = w.floorHeight(v.x, v.z) + 2.5;
      c.position.set(v.x, y, v.z);
      // Google's 80 degrees are horizontal: 60 upright at 640 by 440
      Object.assign(c, { fov: 60, near: 0.05 });
      c.updateProjectionMatrix();
      c.lookAt(v.x + (dx / l) * 40, y + Math.tan((v.pitch * Math.PI) / 180) * 40, v.z + (dz / l) * 40);
      c.updateMatrixWorld();
      w.cull(v.x, v.z, true);
      g.renderer.render(g.scene, c);
      return g.renderer.domElement.toDataURL('image/png');
    }, v);
    writeFileSync(`${folder}/game-${place}-${v.pano}-${Math.round(v.tx)}-${Math.round(v.tz)}.png`, Buffer.from(data.split(',')[1], 'base64'));
    console.log(i, v.name);
  }
} finally {
  await browser.close();
}
