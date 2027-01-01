import { mkdir, readFile } from 'node:fs/promises';
import { chromium } from '@playwright/test';

// Offset each cover horizontally to keep the subject clear of the headline.
const cards = [
  ['news', 'Riot Games<br>News &amp; Esports', '57b7c1ef72f7a4', 360],
  ['feeds', 'Riot Games<br>RSS &amp; Atom Feeds', 'a18b9557d4f151', 140],
  ['jobs', 'Riot Games<br>Jobs &amp; Careers', '94d40519f0d2df', 190],
  ['lol', 'League of<br>Legends', '08d49f26b4aea7', 100],
  ['val', 'VALORANT', '05d5de5fa95abd', 125],
  ['wr', 'Wild Rift', '4fdcf53840e92f', 160],
  ['lor', 'Legends of<br>Runeterra', '1e80003e14172f', 340],
  ['riotgames', 'Riot Games', 'a18b9557d4f151', 280],
  ['tft', 'Teamfight<br>Tactics', 'ee7ea07f5af9e8', 80],
];

const font = await readFile('static/fonts/inter-latin.woff2', 'base64');
await mkdir('static/social', { recursive: true });
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, offline: true });
  for (const [id, title, cover, offset] of cards) {
    const art = await readFile(`static/covers/${cover}.webp`, 'base64');
    const game = !['news', 'feeds', 'jobs'].includes(id);
    await page.setContent(`
      <style>
        @font-face { font-family: Inter; font-weight: 100 900; src: url(data:font/woff2;base64,${font}) }
        body {
          margin: 0; height: 100vh; box-sizing: border-box; padding: 66px 72px 74px;
          display: flex; flex-direction: column; align-items: flex-start;
          font-family: Inter; color: white;
          background:
            linear-gradient(90deg, #10121a 30%, #10121ae6 39%, #10121a00 72%),
            linear-gradient(transparent 46%, #10121a99),
            url(data:image/webp;base64,${art}) ${offset}px center / auto 100% no-repeat #10121a;
        }
        header { font-size: 51px; font-weight: 820; letter-spacing: -.055em }
        header::after { content: ''; display: block; width: 100%; height: 6px; background: #ed3749; margin-top: 9px }
        main { margin-top: auto }
        strong { display: block; font-size: 32px; color: #ff7885; margin-bottom: 20px; letter-spacing: -.025em }
        h1 { font-size: ${id === 'feeds' ? 77 : 88}px; font-weight: 760; line-height: 1.04; letter-spacing: -.055em; margin: 0 }
      </style>
      <header>rito.news</header>
      <main>${game ? '<strong>RSS feeds</strong>' : ''}<h1>${title}</h1></main>
    `);
    await page.evaluate(() => globalThis.document.fonts.ready);
    await page.screenshot({ path: `static/social/${id}.jpg`, quality: 87 });
  }
} finally {
  await browser.close();
}
