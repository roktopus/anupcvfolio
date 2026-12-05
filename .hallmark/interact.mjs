import { createRequire } from 'node:module';
const require = createRequire('/usr/local/lib/node_modules/');
const puppeteer = require('puppeteer-core');

const browser = await puppeteer.launch({
    executablePath: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    headless: 'new',
});
const page = await browser.newPage();
await page.setViewport({ width: 1280, height: 800 });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
await page.goto('http://localhost:4321/', { waitUntil: 'networkidle0' });
const box = () =>
    page.evaluate(() => ({
        title: document.querySelector('[data-box-title]')?.textContent,
        count: document.querySelector('[data-box-count]')?.textContent,
        hiker: document.querySelector('#ridge-main .hiker')?.style.transform,
        focused: document.activeElement?.getAttribute('aria-label')?.slice(0, 40),
    }));
const log = {};
log.start = await box();
await page.evaluate(() => document.querySelector('#ridge-main .fort[tabindex="0"]').focus());
await page.keyboard.press('ArrowLeft');
await page.keyboard.press('ArrowLeft');
log.afterArrows = await box();
await page.keyboard.press('Home');
log.home = await box();
await page.click('[data-box-step="1"]');
log.newerClick = await box();
await page.hover('#ridge-main .fort[data-i="7"]');
await new Promise((r) => setTimeout(r, 500));
log.hover7 = await box();
await page.screenshot({ path: '.hallmark/after/home-walk.png' });

await page.click('[data-topic="Music"]');
log.dimmed = await page.evaluate(() => document.querySelectorAll('#ridge-main .fort[data-dim]').length);
log.visibleItems = await page.evaluate(() => document.querySelectorAll('.cv-post-item:not([hidden])').length);

await page.keyboard.press('Escape');
await page.evaluate(() => document.body.focus());
await page.keyboard.down('Meta');
await page.keyboard.press('k');
await page.keyboard.up('Meta');
log.finderOpen = await page.evaluate(() => document.querySelector('[data-finder]').open);
await page.keyboard.type('guitar');
log.finderResults = await page.evaluate(() =>
    [...document.querySelectorAll('.finder-item')].filter((o) => !o.parentElement.hidden).map((o) => o.querySelector('.finder-title').textContent)
);
await page.screenshot({ path: '.hallmark/after/finder.png' });
await page.keyboard.press('ArrowDown');
await Promise.all([page.waitForNavigation({ waitUntil: 'networkidle0' }), page.keyboard.press('Enter')]);
log.navigatedTo = page.url();
log.errors = errors;
console.log(JSON.stringify(log, null, 1));
await browser.close();
