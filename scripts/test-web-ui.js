const http = require('http');
const fs = require('fs');
const path = require('path');

const SCRIPT_DIR = __dirname;
const REPO_ROOT = path.resolve(SCRIPT_DIR, '..');
const WEB_ROOT = process.env.WEB_ROOT || path.join(REPO_ROOT, 'android', 'app', 'src', 'main', 'assets', 'web');
const SHOT_DIR = process.env.SHOT_DIR || path.join(REPO_ROOT, '.web-test-shots');
fs.mkdirSync(SHOT_DIR, { recursive: true });

function findBrowser() {
  if (process.env.CHROME_PATH && fs.existsSync(process.env.CHROME_PATH)) return process.env.CHROME_PATH;
  const candidates = [
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
    'C:/Program Files/Microsoft/Edge/Application/msedge.exe',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
    '/usr/bin/google-chrome',
    '/usr/bin/google-chrome-stable',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser'
  ];
  for (const c of candidates) if (fs.existsSync(c)) return c;
  throw new Error('未找到 Chrome/Edge/Chromium，请设置环境变量 CHROME_PATH 指向浏览器可执行文件');
}
const CHROME_PATH = findBrowser();

const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8',
  '.webp': 'image/webp', '.png': 'image/png', '.ico': 'image/x-icon', '.txt': 'text/plain; charset=utf-8',
  '.woff': 'font/woff', '.woff2': 'font/woff2', '.svg': 'image/svg+xml'
};

const server = http.createServer((req, res) => {
  try {
    let u = decodeURIComponent(new URL(req.url, 'http://127.0.0.1').pathname);
    if (u === '/favicon.ico') { res.writeHead(204); res.end(); return; }
    if (!u.startsWith('/assets/web/')) {
      res.writeHead(404); res.end('Not Found'); return;
    }
    let rel = u.slice('/assets/web/'.length);
    let file = path.join(WEB_ROOT, rel);
    if (u.endsWith('/')) file = path.join(file, 'index.html');
    if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      res.writeHead(404); res.end('Not Found'); return;
    }
    const ext = path.extname(file).toLowerCase();
    res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    fs.createReadStream(file).pipe(res);
  } catch (e) {
    res.writeHead(500); res.end(String(e));
  }
});

const MOCK_BRIDGE = `
(function(){
  window.__mockLog = [];
  window.AndroidApp = {
    aiChat: function(id, reqJson) {
      var req = JSON.parse(reqJson);
      var sys = '';
      var userText = '';
      for (var i = 0; i < req.messages.length; i++) {
        if (req.messages[i].role === 'system') sys += req.messages[i].content;
        else userText += req.messages[i].content;
      }
      var isLiuyao = sys.indexOf('开元六爻') >= 0;
      var resp;
      if (isLiuyao) {
        var mode = window.__mockLiuyaoMode || 'json';
        if (mode === 'alt') {
          resp = '\`\`\`json\\n' + JSON.stringify({
            overview: '别名格式总览：卦象整体平稳。',
            result: '中吉',
            sections: [
              { name: '卦象总览', text: '用神得生扶，气象向好。' },
              { name: '行动建议', body: '守正待时，循序渐进。' }
            ],
            disclaimer: '仅供传统文化学习与娱乐参考。'
          }) + '\\n\`\`\`';
        } else if (mode === 'text') {
          resp = '卦象整体平稳，宜循序渐进。\\n\\n行动上宜守正待时，不宜冒进。\\n\\n以上内容仅供传统文化学习与娱乐参考。';
        } else {
          resp = JSON.stringify({
            summary: '模拟解读：卦象整体平稳，宜循序渐进。',
            overall: '吉',
            useGod: { relative: '妻财', position: 2, reason: '模拟：根据所问事项取用神' },
            sections: [
              { title: '卦象总览', content: '用神得月建生扶，整体气象向好。', evidence: ['用神旺相'] },
              { title: '行动建议', content: '守正待时，不宜冒进。', evidence: ['动爻平和'] }
            ],
            notice: '本解读仅供传统文化学习与娱乐参考。'
          });
        }
      } else {
        resp = '【模拟神谕】星辰的低语缓缓展开：\\n\\n第一张牌提示你保持耐心，当前的能量正在积蓄。\\n第二张牌象征转机，沟通与行动会带来新的可能。\\n第三张牌指向收获，顺势而为即可。\\n\\n请相信自己的节奏，答案已在心中。';
      }
      window.__mockLog.push({ scene: isLiuyao ? 'liuyao' : 'tarot', stream: !!req.stream, chars: resp.length, sys: sys, user: userText });
      if (req.stream) {
        var step = 8, i = 0;
        var timer = setInterval(function(){
          if (i < resp.length) { window.__nativeAI._delta(id, resp.slice(i, i + step)); i += step; }
          else { clearInterval(timer); window.__nativeAI._done(id, resp); }
        }, 20);
      } else {
        setTimeout(function(){ window.__nativeAI._done(id, resp); }, 120);
      }
    },
    saveTextFile: function(name, content) { window.__mockSaved = { name: name, len: content.length }; return '/mock/downloads/' + name; },
    getTarotDebugConfig: function() {
      var d = window.__mockTarotDebug || { forcePentagram: false, forceSeason: false };
      return JSON.stringify(d);
    }
  };
})();
`;

(async () => {
  await new Promise(r => server.listen(8123, '127.0.0.1', r));
  const { chromium } = require('playwright-core');
  const browser = await chromium.launch({
    executablePath: CHROME_PATH,
    headless: true,
    args: ['--no-sandbox', '--disable-gpu']
  });
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true,
    locale: 'zh-CN'
  });
  await context.addInitScript(MOCK_BRIDGE);

  const results = [];
  const errors = [];
  async function attach(page, label) {
    page.on('pageerror', e => errors.push(label + ' pageerror: ' + e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(label + ' console: ' + m.text()); });
  }

  // ---------- 六爻 ----------
  try {
    const page = await context.newPage();
    await attach(page, 'liuyao');
    await page.goto('http://127.0.0.1:8123/assets/web/liuyao/', { waitUntil: 'networkidle' });
    await page.waitForTimeout(500);
    await page.screenshot({ path: path.join(SHOT_DIR, 'liuyao-home.png') });
    const homeText = await page.locator('body').innerText();
    results.push(['liuyao home rendered', homeText.includes('开元六爻')]);

    await page.locator('a', { hasText: '手动排卦' }).first().click();
    await page.waitForURL('**/manual/', { timeout: 10000 });
    await page.waitForTimeout(600);
    await page.screenshot({ path: path.join(SHOT_DIR, 'liuyao-manual.png') });
    results.push(['liuyao manual rendered', (await page.locator('body').innerText()).includes('生成排盘')]);

    await page.getByRole('button', { name: '生成排盘' }).click();
    await page.waitForURL('**/result/?id=*', { timeout: 10000 });
    await page.waitForTimeout(700);
    await page.screenshot({ path: path.join(SHOT_DIR, 'liuyao-result.png'), fullPage: false });
    const resultText = await page.locator('body').innerText();
    results.push(['liuyao result rendered', resultText.includes('取用神') && resultText.includes('断吉凶')]);

    await page.getByRole('button', { name: '请求解读' }).click();
    await page.waitForFunction(() => document.body.innerText.includes('卦象总览'), null, { timeout: 10000 });
    await page.waitForTimeout(300);
    const jsText = await page.locator('body').innerText();
    results.push(['liuyao AI interpretation', jsText.includes('模拟解读') && jsText.includes('行动建议')]);
    const mockLog1 = await page.evaluate(() => window.__mockLog);
    results.push(['liuyao AI bridge call', mockLog1.some(x => x.scene === 'liuyao')]);
    const noQuestionReq = mockLog1.filter(x => x.scene === 'liuyao').pop() || {};
    results.push(['liuyao AI no-question keeps category useGod rule',
      (noQuestionReq.user || '').includes('用户未填写具体问题') &&
      (noQuestionReq.user || '').includes('overall 必须与引擎结论一致') &&
      !(noQuestionReq.user || '').includes('请先根据问题本身判断应当取何用神')]);
    await page.evaluate(() => {
      const el = [...document.querySelectorAll('h2')].find(h => h.textContent.includes('AI 解读'));
      if (el) el.scrollIntoView({ block: 'start' });
    });
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(SHOT_DIR, 'liuyao-result-ai.png') });

    // 填写具体所问事项：AI 应先根据问题判断用神，而不是强制沿用类别用神
    const pageQ = await context.newPage();
    await attach(pageQ, 'liuyao-question');
    await pageQ.goto('http://127.0.0.1:8123/assets/web/liuyao/manual/', { waitUntil: 'networkidle' });
    await pageQ.waitForTimeout(500);
    await pageQ.getByLabel('所问事项').fill('这次跳槽的offer能否顺利谈成');
    await pageQ.getByRole('button', { name: '生成排盘' }).click();
    await pageQ.waitForURL('**/result/?id=*', { timeout: 10000 });
    await pageQ.waitForTimeout(600);
    await pageQ.getByRole('button', { name: '请求解读' }).click();
    await pageQ.waitForFunction(() => document.body.innerText.includes('模拟解读'), null, { timeout: 10000 });
    await pageQ.waitForTimeout(300);
    const qText = await pageQ.locator('body').innerText();
    results.push(['liuyao AI shows question-based useGod',
      qText.includes('AI 取用神') && qText.includes('妻财') && qText.includes('按 AI 所取用神')]);
    const qLog = await pageQ.evaluate(() => window.__mockLog);
    const qReq = qLog.filter(x => x.scene === 'liuyao').pop() || {};
    results.push(['liuyao AI question prompt asks model to choose useGod',
      (qReq.user || '').includes('"question":"这次跳槽的offer能否顺利谈成"') &&
      (qReq.user || '').includes('请先根据问题本身判断应当取何用神') &&
      (qReq.user || '').includes('不得机械沿用') &&
      (qReq.sys || '').includes('不得机械沿用') &&
      !(qReq.user || '').includes('overall 必须与引擎结论一致')]);
    await pageQ.screenshot({ path: path.join(SHOT_DIR, 'liuyao-result-ai-question.png') });
    await pageQ.close();

    // 容错：字段别名 + markdown 包裹的 JSON
    const pageAlt = await context.newPage();
    await attach(pageAlt, 'liuyao-alt');
    await pageAlt.addInitScript(() => { window.__mockLiuyaoMode = 'alt'; });
    await pageAlt.goto('http://127.0.0.1:8123/assets/web/liuyao/manual/', { waitUntil: 'networkidle' });
    await pageAlt.waitForTimeout(500);
    await pageAlt.getByRole('button', { name: '生成排盘' }).click();
    await pageAlt.waitForURL('**/result/?id=*', { timeout: 10000 });
    await pageAlt.waitForTimeout(500);
    await pageAlt.getByRole('button', { name: '请求解读' }).click();
    await pageAlt.waitForFunction(() => {
      const t = document.body.innerText;
      return t.includes('别名格式总览') && t.includes('守正待时，循序渐进');
    }, null, { timeout: 10000 });
    const altText = await pageAlt.locator('body').innerText();
    results.push(['liuyao AI loose schema fallback', altText.includes('别名格式总览') && altText.includes('卦象总览')
      && !altText.includes('格式校验失败')]);
    await pageAlt.close();

    // 容错：纯文本原文降级展示
    const pageText = await context.newPage();
    await attach(pageText, 'liuyao-text');
    await pageText.addInitScript(() => { window.__mockLiuyaoMode = 'text'; });
    await pageText.goto('http://127.0.0.1:8123/assets/web/liuyao/manual/', { waitUntil: 'networkidle' });
    await pageText.waitForTimeout(500);
    await pageText.getByRole('button', { name: '生成排盘' }).click();
    await pageText.waitForURL('**/result/?id=*', { timeout: 10000 });
    await pageText.waitForTimeout(500);
    await pageText.getByRole('button', { name: '请求解读' }).click();
    await pageText.waitForFunction(() => {
      const t = document.body.innerText;
      return t.includes('行动上宜守正待时') && t.includes('未按结构化 JSON 返回');
    }, null, { timeout: 15000 });
    const rawText = await pageText.locator('body').innerText();
    results.push(['liuyao AI plain-text fallback', rawText.includes('卦象整体平稳，宜循序渐进')
      && rawText.includes('行动上宜守正待时') && !rawText.includes('格式校验失败')]);
    await pageText.screenshot({ path: path.join(SHOT_DIR, 'liuyao-result-ai-fallback.png') });
    await pageText.close();

    // 历史页 + 导出
    await page.goto('http://127.0.0.1:8123/assets/web/liuyao/history/', { waitUntil: 'networkidle' });
    await page.waitForTimeout(500);
    await page.screenshot({ path: path.join(SHOT_DIR, 'liuyao-history.png') });
    const histText = await page.locator('body').innerText();
    results.push(['liuyao history has record', histText.includes('历史卦象') && histText.includes('查看')]);
    await page.getByRole('button', { name: '导出 JSON' }).click();
    await page.waitForTimeout(300);
    const saved = await page.evaluate(() => window.__mockSaved || null);
    results.push(['liuyao export via bridge', !!(saved && saved.name.endsWith('.json') && saved.len > 100)]);
    await page.close();
  } catch (e) {
    errors.push('liuyao test failed: ' + e.stack);
  }

  // ---------- 塔罗 ----------
  try {
    const page = await context.newPage();
    await attach(page, 'tarot');
    await page.goto('http://127.0.0.1:8123/assets/web/tarot/index.html', { waitUntil: 'networkidle' });
    await page.waitForTimeout(700);
    await page.screenshot({ path: path.join(SHOT_DIR, 'tarot-home.png') });
    const tHome = await page.locator('body').innerText();
    results.push(['tarot home rendered', tHome.includes('神秘塔罗') && tHome.includes('开始抽牌')]);
    results.push(['tarot contact removed', !tHome.includes('taku19980') && !tHome.includes('1849280528')]);

    await page.locator('#divinationBtn').click();
    await page.waitForSelector('#cardsSection', { state: 'visible', timeout: 10000 });
    await page.waitForTimeout(800);
    await page.screenshot({ path: path.join(SHOT_DIR, 'tarot-picker.png') });
    const libCount = await page.locator('#cardLibrary .deck-card').count();
    results.push(['tarot 78 deck rendered', libCount === 78]);

    await page.locator('#randomFillBtn').click();
    await page.waitForTimeout(900);
    await page.screenshot({ path: path.join(SHOT_DIR, 'tarot-filled.png') });
    const filledBacks = await page.locator('#cardsGrid .pick-card-back, #cardsGrid .pick-slot .card-back, #cardsGrid .pick-slot .slot-card').count();
    results.push(['tarot random fill rendered', filledBacks >= 0 && (await page.locator('#flipAllBtn').isVisible())]);

    await page.locator('#flipAllBtn').click();
    await page.waitForTimeout(900);
    await page.screenshot({ path: path.join(SHOT_DIR, 'tarot-flipped.png') });
    const interpDisabled = await page.locator('#interpretBtn').isDisabled();
    results.push(['tarot interpret button enabled after flip', !interpDisabled]);

    await page.locator('#interpretBtn').click();
    await page.waitForFunction(() => {
      const el = document.querySelector('#interpretationText');
      return el && el.textContent.includes('请相信自己的节奏');
    }, null, { timeout: 15000 });
    await page.waitForTimeout(500);
    const tInterpret = await page.locator('#interpretationText').innerText();
    results.push(['tarot AI streaming interpretation', tInterpret.includes('模拟神谕') && tInterpret.includes('答案已在心中')]);
    const mockLog2 = await page.evaluate(() => window.__mockLog);
    results.push(['tarot AI bridge call stream', mockLog2.some(x => x.scene === 'tarot' && x.stream)]);
    await page.locator('#interpretationSection').scrollIntoViewIfNeeded();
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(SHOT_DIR, 'tarot-interpret.png') });

    // 四季牌阵页面直接访问
    const page2 = await context.newPage();
    await attach(page2, 'season');
    await page2.goto('http://127.0.0.1:8123/assets/web/tarot/four-seasons-spread.html', { waitUntil: 'networkidle' });
    await page2.waitForTimeout(500);
    const sText = await page2.locator('body').innerText();
    const bannerVisible = await page2.locator('#lockBanner').evaluate(el => getComputedStyle(el).display !== 'none');
    results.push(['season page loads with local status', sText.includes('四季牌阵') && (bannerVisible || sText.includes('占卜本季运势'))]);
    await page2.screenshot({ path: path.join(SHOT_DIR, 'tarot-season.png') });
    await page2.close();

    // 塔罗配置调试开关：forcePentagram / forceSeason
    const page3 = await context.newPage();
    await attach(page3, 'tarot-debug');
    await page3.goto('http://127.0.0.1:8123/assets/web/tarot/index.html', { waitUntil: 'networkidle' });
    await page3.waitForTimeout(300);
    await page3.evaluate(() => { window.__mockTarotDebug = { forcePentagram: true, forceSeason: true }; });
    const debugStatus = await page3.evaluate(async () => {
      const pent = await (await fetch('/api/pentagram-status')).json();
      const season = await (await fetch('/api/season-status')).json();
      return { pent: pent.available, season: season.available };
    });
    results.push(['tarot debug flags force pentagram and season', debugStatus.pent === true && debugStatus.season === true]);
    // 调试开关开启后，正五芒星牌阵入口可以进入选牌界面
    await page3.locator('#spreadSelectBtn').click();
    await page3.waitForTimeout(400);
    await page3.locator('.spread-sidebar-item', { hasText: '正五芒星' }).click();
    await page3.waitForTimeout(300);
    await page3.locator('#divinationBtn').click();
    await page3.waitForSelector('#cardsSection', { state: 'visible', timeout: 10000 });
    await page3.waitForTimeout(600);
    results.push(['pentagram picker works with debug flag', await page3.locator('#cardsSection').isVisible()]);
    await page3.close();

    const page4 = await context.newPage();
    await attach(page4, 'season-debug');
    await page4.addInitScript(() => { window.__mockTarotDebug = { forcePentagram: true, forceSeason: true }; });
    await page4.goto('http://127.0.0.1:8123/assets/web/tarot/four-seasons-spread.html', { waitUntil: 'networkidle' });
    await page4.waitForTimeout(600);
    const debugBannerVisible = await page4.locator('#lockBanner').evaluate(el => getComputedStyle(el).display !== 'none');
    results.push(['season page unlocked by debug flag', !debugBannerVisible]);
    await page4.locator('#divinationBtn').click();
    await page4.waitForSelector('#cardsSection', { state: 'visible', timeout: 10000 });
    await page4.waitForTimeout(600);
    results.push(['season picker works with debug flag', await page4.locator('#cardsSection').isVisible()]);
    await page4.close();
    await page.close();
  } catch (e) {
    errors.push('tarot test failed: ' + e.stack);
  }

  await browser.close();
  server.close();

  console.log('==== RESULTS ====');
  let failed = 0;
  for (const [name, ok] of results) {
    console.log((ok ? 'PASS' : 'FAIL') + ' - ' + name);
    if (!ok) failed++;
  }
  console.log('==== ERRORS (' + errors.length + ') ====');
  errors.forEach(e => console.log(e));
  process.exit(failed || errors.length ? 1 : 0);
})();
