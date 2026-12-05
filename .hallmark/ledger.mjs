import { createRequire } from 'node:module';
const require = createRequire('/usr/local/lib/node_modules/');
const puppeteer = require('puppeteer-core');

const browser = await puppeteer.launch({
    executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    headless: 'new',
});
const page = await browser.newPage();
await page.setViewport({ width: 1280, height: 800 });
await page.goto('http://localhost:4321/', { waitUntil: 'networkidle0' });
await page.evaluate(() => window.scrollTo(0, document.querySelector('.logbook').offsetTop - 90));
await new Promise((r) => setTimeout(r, 300));
await page.hover('.cv-post-item:nth-child(4) a');
await new Promise((r) => setTimeout(r, 500));
const box = await page.evaluate(() => document.querySelector('[data-box-count]').textContent);
await page.screenshot({ path: '.hallmark/after/ledger.png' });
console.log(JSON.stringify({ box }));
await browser.close();
