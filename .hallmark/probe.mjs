// usage: node .hallmark/probe.mjs <url> "<js expression>" [width] [height]
import { createRequire } from 'node:module';
const require = createRequire('/usr/local/lib/node_modules/');
const puppeteer = require('puppeteer-core');

const [url, expr, w = '1280', h = '800'] = process.argv.slice(2);
const browser = await puppeteer.launch({
    executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    headless: 'new',
});
const page = await browser.newPage();
await page.setViewport({ width: Number(w), height: Number(h) });
await page.goto(url, { waitUntil: 'networkidle0', timeout: 60000 });
console.log(JSON.stringify(await page.evaluate(expr), null, 1));
await browser.close();
