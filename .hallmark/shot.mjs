// usage: node .hallmark/shot.mjs <url> <out.png> [width] [height] [full] [light]
import { createRequire } from 'node:module';
const require = createRequire('/usr/local/lib/node_modules/');
const puppeteer = require('puppeteer-core');

const [url, out, w = '1280', h = '800', full = '', light = ''] = process.argv.slice(2);
const browser = await puppeteer.launch({
    executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    headless: 'new',
});
const page = await browser.newPage();
await page.setViewport({ width: Number(w), height: Number(h) });
if (light) {
    await page.evaluateOnNewDocument(() => localStorage.setItem('theme', 'light'));
}
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
await page.goto(url, { waitUntil: 'networkidle0', timeout: 60000 });
await page.evaluate(() => document.fonts.ready);
await new Promise((r) => setTimeout(r, 400));
await page.screenshot({ path: out, fullPage: full === 'full' });
const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
console.log(JSON.stringify({ out, overflow, errors }));
await browser.close();
