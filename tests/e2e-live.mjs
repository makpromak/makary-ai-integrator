import fs from 'node:fs/promises';
import http from 'node:http';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { chromium } from '/Users/makarij/.npm/_npx/e41f203b7505f1fb/node_modules/playwright/index.mjs';

const CHROME_PATH = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const SCREENSHOT_DIR = '/Users/makarij/teamwork_projects/makary_ai_integrator/reports/screenshots';

const PAGES = [
  { key: 'makary_pro', url: 'https://makary.pro/' },
  { key: 'makary_articles', url: 'https://makary.pro/articles/' },
  { key: 'makary_article', url: 'https://makary.pro/articles/geo-prodvizhenie-github-ii-agenty/' },
  { key: 'github_showcase', url: 'https://makpromak.github.io/makary-ai-integrator/' },
];

const VIEWPORTS = [
  { name: 'desktop_1440', width: 1440, height: 900 },
  { name: 'mobile_390', width: 390, height: 844 },
  { name: 'mobile_320', width: 320, height: 568 },
];

function getEn0Ipv4() {
  const ifaces = os.networkInterfaces();
  const en0 = ifaces.en0 || [];
  return en0.find((x) => x.family === 'IPv4' && !x.internal)?.address || null;
}

async function startEn0ConnectProxy(localAddress) {
  const server = http.createServer((req, res) => {
    res.writeHead(405, { 'Content-Type': 'text/plain' });
    res.end('CONNECT tunnel only');
  });

  server.on('connect', (req, clientSocket, head) => {
    const [host, portStr] = req.url.split(':');
    const port = Number(portStr) || 443;
    const upstream = net.connect(
      { host, port, localAddress, family: 4 },
      () => {
        clientSocket.write('HTTP/1.1 200 Connection Established\r\n\r\n');
        if (head?.length) upstream.write(head);
        upstream.pipe(clientSocket);
        clientSocket.pipe(upstream);
      }
    );
    upstream.on('error', () => clientSocket.destroy());
    clientSocket.on('error', () => upstream.destroy());
  });

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  return {
    proxyUrl: `http://127.0.0.1:${port}`,
    close: () => new Promise((resolve) => server.close(resolve)),
  };
}

async function probeDirectConnectivity() {
  const browser = await chromium.launch({
    executablePath: CHROME_PATH,
    headless: true,
  });
  try {
    const page = await browser.newPage();
    const res = await page.goto('https://makary.pro/', { waitUntil: 'domcontentloaded', timeout: 10000 });
    return { ok: res?.status() === 200, error: null };
  } catch (err) {
    return { ok: false, error: err.message };
  } finally {
    await browser.close();
  }
}

async function loadAllImages(page) {
  await page.evaluate(async () => {
    document.querySelectorAll('img[loading="lazy"]').forEach((img) => {
      img.setAttribute('loading', 'eager');
    });
    const step = Math.max(400, Math.floor(window.innerHeight * 0.8));
    for (let y = 0; y <= document.body.scrollHeight; y += step) {
      window.scrollTo(0, y);
      await new Promise((r) => setTimeout(r, 60));
    }
    window.scrollTo(0, 0);
    await Promise.all(
      [...document.querySelectorAll('img')].map((img) =>
        img.complete
          ? Promise.resolve()
          : new Promise((res) => {
              img.addEventListener('load', res, { once: true });
              img.addEventListener('error', res, { once: true });
              setTimeout(res, 5000);
            })
      )
    );
  });
  await page.waitForTimeout(200);
}

async function checkPageAtViewport(context, pageSpec, viewport, failures) {
  const page = await context.newPage();
  await page.setViewportSize({ width: viewport.width, height: viewport.height });

  const consoleErrors = [];
  const pageErrors = [];
  const failedRequests = [];
  const cspViolations = [];

  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      const loc = msg.location();
      consoleErrors.push(loc?.url ? `${msg.text()} [${loc.url}]` : msg.text());
    }
  });
  page.on('pageerror', (err) => {
    pageErrors.push(err.message);
  });
  page.on('requestfailed', (req) => {
    failedRequests.push(`${req.method()} ${req.url()} -> ${req.failure()?.errorText || 'failed'}`);
  });
  page.on('response', (res) => {
    if (res.status() >= 400) {
      failedRequests.push(`${res.status()} ${res.url()}`);
    }
  });

  await page.addInitScript(() => {
    window.__cspViolations = [];
    document.addEventListener('securitypolicyviolation', (e) => {
      window.__cspViolations.push(`${e.violatedDirective}: ${e.blockedURI || e.sourceFile}`);
    });
  });

  const resp = await page.goto(pageSpec.url, { waitUntil: 'networkidle', timeout: 30000 });
  const status = resp?.status() || 0;
  if (status !== 200) {
    failures.push(`${pageSpec.url} [${viewport.name}] HTTP status ${status} !== 200`);
  }

  if (pageSpec.key === 'github_showcase') {
    await page.waitForFunction(
      () => {
        const el = document.querySelector('#results-count');
        return el && !el.textContent.includes('Загрузка индекса');
      },
      { timeout: 15000 }
    );
  }

  await loadAllImages(page);

  const layout = await page.evaluate(() => {
    const iw = window.innerWidth;
    const sw = document.documentElement.scrollWidth;
    const offenders = [];
    if (sw > iw) {
      for (const el of document.querySelectorAll('*')) {
        const r = el.getBoundingClientRect();
        if (r.width > 0 && (r.right > iw + 0.5 || r.left < -0.5)) {
          offenders.push({
            tag: el.tagName,
            className: typeof el.className === 'string' ? el.className : '',
            left: Math.round(r.left),
            right: Math.round(r.right),
            width: Math.round(r.width),
          });
        }
      }
    }
    const imgs = [...document.querySelectorAll('img')].map((img) => ({
      src: img.getAttribute('src') || '',
      complete: img.complete,
      naturalWidth: img.naturalWidth,
      naturalHeight: img.naturalHeight,
    }));
    const brokenImgs = imgs.filter((i) => !i.complete || i.naturalWidth === 0);
    return {
      scrollWidth: sw,
      innerWidth: iw,
      offenders: offenders.slice(0, 10),
      imgCount: imgs.length,
      brokenImgs,
      cspViolations: window.__cspViolations || [],
    };
  });

  cspViolations.push(...layout.cspViolations);

  if (consoleErrors.length > 0) {
    failures.push(`${pageSpec.url} [${viewport.name}] console.error (${consoleErrors.length}): ${consoleErrors.join('; ')}`);
  }
  if (pageErrors.length > 0) {
    failures.push(`${pageSpec.url} [${viewport.name}] pageerror (${pageErrors.length}): ${pageErrors.join('; ')}`);
  }
  if (failedRequests.length > 0) {
    failures.push(`${pageSpec.url} [${viewport.name}] HTTP>=400/failed (${failedRequests.length}): ${failedRequests.join('; ')}`);
  }
  if (cspViolations.length > 0) {
    failures.push(`${pageSpec.url} [${viewport.name}] CSP violations (${cspViolations.length}): ${cspViolations.join('; ')}`);
  }
  if (layout.scrollWidth > layout.innerWidth) {
    failures.push(
      `${pageSpec.url} [${viewport.name}] horizontal overflow: scrollWidth=${layout.scrollWidth} > innerWidth=${layout.innerWidth} (offenders: ${JSON.stringify(layout.offenders)})`
    );
  }
  if (layout.brokenImgs.length > 0) {
    failures.push(`${pageSpec.url} [${viewport.name}] broken images (${layout.brokenImgs.length}): ${JSON.stringify(layout.brokenImgs)}`);
  }

  let screenshotSaved = null;
  const screenshotMap = {
    'makary_pro:desktop_1440': 'makary_pro_desktop_1440.png',
    'makary_pro:mobile_390': 'makary_pro_mobile_390.png',
    'makary_article:desktop_1440': 'makary_pro_article_desktop.png',
    'github_showcase:desktop_1440': 'github_showcase_desktop_1440.png',
    'github_showcase:mobile_390': 'github_showcase_mobile_390.png',
  };
  const shotFile = screenshotMap[`${pageSpec.key}:${viewport.name}`];
  if (shotFile) {
    const shotPath = path.join(SCREENSHOT_DIR, shotFile);
    await page.screenshot({ path: shotPath, fullPage: true });
    screenshotSaved = shotPath;
  }

  await page.close();
  return {
    page: pageSpec.url,
    viewport: viewport.name,
    status,
    scrollWidth: layout.scrollWidth,
    innerWidth: layout.innerWidth,
    overflow: layout.scrollWidth > layout.innerWidth,
    offenders: layout.offenders,
    imgCount: layout.imgCount,
    brokenImgCount: layout.brokenImgs.length,
    consoleErrors,
    pageErrors,
    failedRequests,
    cspViolations,
    screenshotSaved,
  };
}

async function testMakaryProInteractions(context, failures) {
  const page = await context.newPage();
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('https://makary.pro/', { waitUntil: 'networkidle', timeout: 30000 });

  const initialCount = await page.locator('#cases-grid .case-card:not([hidden])').count();
  if (initialCount !== 14) {
    failures.push(`makary.pro segmented filter: expected 14 initial cards, got ${initialCount}`);
  }

  const filter1c = page.locator('.segmented-control button[data-cat="1c-152fz"]');
  await filter1c.click();
  const pressed1c = await filter1c.getAttribute('aria-pressed');
  const pressedAll = await page.locator('.segmented-control button[data-cat="all"]').getAttribute('aria-pressed');
  const filteredCount = await page.locator('#cases-grid .case-card:not([hidden])').count();
  if (pressed1c !== 'true' || pressedAll !== 'false' || !(filteredCount > 0 && filteredCount < 14)) {
    failures.push(`makary.pro segmented filter failed: pressed1c=${pressed1c}, pressedAll=${pressedAll}, filteredCount=${filteredCount}`);
  }

  await page.locator('.segmented-control button[data-cat="all"]').click();
  const restoredCount = await page.locator('#cases-grid .case-card:not([hidden])').count();
  if (restoredCount !== 14) {
    failures.push(`makary.pro segmented filter restore failed: got ${restoredCount}`);
  }

  await page.locator('.case-inspect-btn[data-case="righthall"]').click();
  const dialogOpen = await page.locator('#case-dialog').evaluate((d) => d.open);
  const dialogTitle = (await page.locator('#cd-title').textContent())?.trim() || '';
  if (!dialogOpen || !dialogTitle.includes('RIGHTHALL')) {
    failures.push(`makary.pro case dialog open failed: open=${dialogOpen}, title=${dialogTitle}`);
  }

  await page.keyboard.press('Escape');
  const dialogClosed = await page.locator('#case-dialog').evaluate((d) => !d.open);
  if (!dialogClosed) {
    failures.push('makary.pro case dialog failed to close on Escape');
  }

  await page.fill('#lead-business', 'ООО Альфа Логистика');
  await page.selectOption('#lead-domain', 'Интеграция 1С / ERP / CRM и 152-ФЗ');
  await page.selectOption('#lead-scale', 'Системное внедрение под ключ');
  await page.fill('#lead-task', 'Починить обмены 1С с сайтом и настроить аудит звонков');
  await page.click('#lead-form button[type="submit"]');

  const previewHidden = await page.locator('#lead-preview').evaluate((el) => el.hidden);
  const tgHref = (await page.locator('#lead-tg-link').getAttribute('href')) || '';
  const decodedText = tgHref.includes('?text=') ? decodeURIComponent(tgHref.split('?text=')[1]) : '';
  const tgHrefOk =
    tgHref.startsWith('https://t.me/makaryyoutube?text=') &&
    decodedText.includes('ООО Альфа Логистика') &&
    decodedText.includes('Починить обмены 1С');
  if (previewHidden || !tgHrefOk) {
    failures.push(`makary.pro Telegram lead builder failed: previewHidden=${previewHidden}, tgHref=${tgHref}`);
  }

  await page.click('#lead-copy-btn');
  const clipboardText = await page.evaluate(() => navigator.clipboard.readText());
  const textareaVal = await page.locator('#lead-message').inputValue();
  const clipboardMatches = clipboardText === textareaVal && textareaVal.length > 0;
  if (!clipboardMatches) {
    failures.push('makary.pro Telegram lead copy button did not copy brief to clipboard');
  }

  await page.close();
  return {
    segmentedFilter: { initialCount, filtered1cCount: filteredCount, restoredCount },
    caseDialog: { openedTitle: dialogTitle, closedOnEscape: dialogClosed },
    telegramLeadBuilder: { tgHrefPrefixOk: tgHrefOk, clipboardMatches },
  };
}

async function testGithubShowcaseInteractions(context, failures) {
  const page = await context.newPage();
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto('https://makpromak.github.io/makary-ai-integrator/', { waitUntil: 'networkidle', timeout: 30000 });

  await page.waitForFunction(
    () => {
      const el = document.querySelector('#results-count');
      return el && !el.textContent.includes('Загрузка индекса');
    },
    { timeout: 15000 }
  );

  const queries = ['1С', 'GEO', 'звонки', 'RIGHTHALL'];
  const searchResults = {};
  for (const q of queries) {
    await page.fill('#search-input', q);
    const count = await page.locator('#cards-grid .item-card[data-item-id]').count();
    searchResults[q] = count;
    if (count === 0) {
      failures.push(`GitHub Showcase search "${q}" returned 0 results`);
    }
  }
  await page.fill('#search-input', '');

  await page.click('#copy-install-btn');
  const copiedSkillCmd = await page.evaluate(() => navigator.clipboard.readText());
  const copyStatus = (await page.locator('#copy-status').textContent())?.trim() || '';
  if (!copiedSkillCmd.includes('https://makpromak.github.io/makary-ai-integrator/kit/install.md')) {
    failures.push(`GitHub Showcase Skill Kit copy failed: "${copiedSkillCmd}"`);
  }

  const tgCtaCount = await page.locator('a[href^="https://t.me/makaryyoutube"]').count();
  if (tgCtaCount === 0) {
    failures.push('GitHub Showcase missing https://t.me/makaryyoutube CTA link');
  }

  await page.close();
  return {
    searchResults,
    skillKitCopy: { copiedSkillCmd, copyStatus },
    telegramCtaCount: tgCtaCount,
  };
}

async function main() {
  await fs.mkdir(SCREENSHOT_DIR, { recursive: true });

  const directProbe = await probeDirectConnectivity();
  let proxy = null;
  let transportMode = 'direct';

  if (!directProbe.ok) {
    const en0Ip = getEn0Ipv4();
    if (!en0Ip) {
      throw new Error(`Direct Chrome failed (${directProbe.error}) and no en0 IPv4 interface available`);
    }
    proxy = await startEn0ConnectProxy(en0Ip);
    transportMode = `en0-ipv4-connect-tunnel (${en0Ip}; direct Chrome failed: ${directProbe.error})`;
  }

  const launchArgs = proxy ? [`--proxy-server=${proxy.proxyUrl}`] : [];
  const browser = await chromium.launch({
    executablePath: CHROME_PATH,
    headless: true,
    args: launchArgs,
  });

  const failures = [];
  try {
    const context = await browser.newContext({
      permissions: ['clipboard-read', 'clipboard-write'],
    });

    const matrix = [];
    for (const pageSpec of PAGES) {
      for (const viewport of VIEWPORTS) {
        const result = await checkPageAtViewport(context, pageSpec, viewport, failures);
        matrix.push(result);
      }
    }

    const makaryInteractions = await testMakaryProInteractions(context, failures);
    const githubInteractions = await testGithubShowcaseInteractions(context, failures);

    const summary = {
      status: failures.length === 0 ? 'PASS' : 'FAIL',
      transportMode,
      timestamp: new Date().toISOString(),
      failures,
      matrix,
      interactions: {
        makaryPro: makaryInteractions,
        githubShowcase: githubInteractions,
      },
    };

    console.log(JSON.stringify(summary, null, 2));
    if (failures.length > 0) {
      process.exitCode = 1;
    }
  } finally {
    await browser.close();
    if (proxy) await proxy.close();
  }
}

main().catch((err) => {
  console.error('E2E_FATAL:', err);
  process.exit(1);
});
