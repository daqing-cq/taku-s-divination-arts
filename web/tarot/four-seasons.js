// 四季牌阵独立页面（/four-seasons-spread）专用脚本
// 与主站 app.js 相对独立，避免互相牵连；手动选牌/拖拽/翻牌/AI解读逻辑与主站一致
//
// ⚠️ 安全说明：这里的"锁定状态"只是前端体验层（避免用户白白操作一遍才被拒）。
// 真正的硬性拦截在后端 /api/draw 和 /api/interpret 里已经做了——即便有人绕开前端直接调用接口，
// 服务端发现 spreadType==='season' 且今天不是二分二至时，依然会返回 403。
// 所以这里前端拦截可以做得"友好"，不用担心被绕过。

const API_BASE = window.location.origin;

// 与后端 tarot-data.js 的 getSpreadPositions('season') 保持一致
const SEASON_POSITIONS = [
  '左 · 权杖 · 行动与能量',
  '下 · 圣杯 · 情感状态',
  '右 · 宝剑 · 思维与人际',
  '上 · 星币 · 物质与健康',
  '中 · 大阿卡纳 · 本季关键与灵性成长'
];

let isLoading = false;
let isInterpreting = false;
let countdownTimer = null;
let lastPickerState = null;

// 今天是否为二分二至（页面加载时核验一次；之后每次点按钮前都用这个值拦截）
let seasonLocked = true;
let seasonNextInfo = null;

// 使用 Web Crypto API 生成 [0, 1) 的均匀随机数
function secureRandom() {
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  return buf[0] / 0x100000000;
}

// 生成星星背景
function generateStars() {
  const container = document.getElementById('stars');
  for (let i = 0; i < 150; i++) {
    const star = document.createElement('div');
    star.className = 'star';
    star.style.cssText = `
      left: ${secureRandom() * 100}%;
      top: ${secureRandom() * 100}%;
      --dur: ${2 + secureRandom() * 3}s;
      --delay: ${secureRandom() * 4}s;
      opacity: ${0.2 + secureRandom() * 0.6};
    `;
    container.appendChild(star);
  }
}

// 倒计时（AI解读次数用完时显示）
function startCountdown(resetTime, elementId) {
  if (countdownTimer) clearInterval(countdownTimer);
  function update() {
    const now = Date.now();
    const remainMs = resetTime - now;
    if (remainMs <= 0) {
      clearInterval(countdownTimer);
      countdownTimer = null;
      const el = document.getElementById(elementId);
      if (el) el.textContent = '00:00:00';
      return;
    }
    const totalSeconds = Math.floor(remainMs / 1000);
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;
    const pad = n => String(n).padStart(2, '0');
    const el = document.getElementById(elementId);
    if (el) el.textContent = `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
  }
  update();
  countdownTimer = setInterval(update, 1000);
}

// 统一的"未开放"提示文案
function lockMessage() {
  return seasonNextInfo
    ? `四季牌阵今天还没开放，下次开放时间为 ${seasonNextInfo.date}（${seasonNextInfo.label}）`
    : '四季牌阵今天还没开放，仅限春分、夏至、秋分、冬至这四天';
}

// 更新页面顶部的横幅（未开放时常驻显示，提醒直接进来的人）
function renderLockBanner() {
  const banner = document.getElementById('lockBanner');
  if (seasonLocked) {
    banner.style.display = 'block';
    banner.textContent = `🔒 ${lockMessage()}`;
  } else {
    banner.style.display = 'none';
  }
}

// ============================================================
// 手动盲抽组件：78张暗牌 + 拖拽入阵 + 翻牌揭示（四季牌阵每个槽位限制对应花色）
// ============================================================
const picker = createTarotPicker({
  boardEl: document.getElementById('cardsGrid'),
  libraryEl: document.getElementById('cardLibrary'),
  usedCountEl: document.getElementById('libraryUsedCount'),
  hintEl: document.getElementById('flipHint'),
  indicatorNoteEl: document.getElementById('indicatorNote'),
  boardTitleEl: document.getElementById('boardTitle'),
  randomFillBtn: document.getElementById('randomFillBtn'),
  clearBtn: document.getElementById('clearBoardBtn'),
  flipAllBtn: document.getElementById('flipAllBtn'),
  onUpdate: (state) => {
    lastPickerState = state;
    syncInterpretButton();
  }
});

function syncInterpretButton() {
  const btn = document.getElementById('interpretBtn');
  if (!btn) return;
  const ready = !!(lastPickerState && lastPickerState.ready);
  btn.disabled = !ready || isInterpreting;
  btn.classList.toggle('ready', ready && !isInterpreting);
}

function clearInterpretation() {
  const interpSection = document.getElementById('interpretationSection');
  interpSection.style.display = 'none';
  document.getElementById('interpretationText').textContent = '';
  document.getElementById('resetBtn').style.display = 'none';
  if (countdownTimer) {
    clearInterval(countdownTimer);
    countdownTimer = null;
  }
}

// ============================================================
// 页面加载即核验：防止有人直接在地址栏输入网址绕开首页的悬浮按钮检查
// ============================================================
async function initGuard() {
  try {
    const res = await fetch(`${API_BASE}/api/season-status`);
    const data = await res.json();
    seasonLocked = !data.available;
    seasonNextInfo = data.next || null;
  } catch (err) {
    console.error('查询四季牌阵状态失败:', err);
    // 查询失败时保守处理：当作未开放，不放行（宁可拦错，不可放过）
    seasonLocked = true;
    seasonNextInfo = null;
  }
  renderLockBanner();
}

// 字数统计
const questionInput = document.getElementById('questionInput');
const charCount = document.getElementById('charCount');
questionInput.addEventListener('input', () => {
  charCount.textContent = questionInput.value.length;
});

// ============================================================
// 占卜按钮：每次点击都先看 seasonLocked，未开放就弹窗拦截，不发请求
// ============================================================
document.getElementById('divinationBtn').addEventListener('click', async () => {
  if (seasonLocked) {
    window.showTarotToast(lockMessage(), 4000);
    return;
  }
  if (isLoading) return;

  const section = document.getElementById('cardsSection');
  if (section.style.display === 'block' && lastPickerState && lastPickerState.spreadType === 'season') {
    section.scrollIntoView({ behavior: 'smooth', block: 'start' });
    return;
  }

  isLoading = true;
  const btn = document.getElementById('divinationBtn');
  btn.disabled = true;
  btn.querySelector('.btn-text').textContent = '✨ 正在准备牌库...';

  try {
    await picker.loadCards();
    clearInterpretation();
    picker.setSpread('season', SEASON_POSITIONS, {
      title: '🧭 四季牌阵 · 左权杖 / 下圣杯 / 右宝剑 / 上星币 / 中大阿卡纳'
    });
    section.style.display = 'block';
    section.scrollIntoView({ behavior: 'smooth', block: 'start' });
  } catch (err) {
    console.error(err);
    // 服务端也判定未开放（比如前端状态过期了）：同步锁定状态并用同样的弹窗
    if (err && err.status === 403) {
      seasonLocked = true;
      if (err.next) seasonNextInfo = err.next;
      renderLockBanner();
    }
    window.showTarotToast(err.message || '牌库加载失败，请刷新页面重试', 4000);
  } finally {
    isLoading = false;
    btn.disabled = false;
    btn.querySelector('.btn-text').textContent = '🧭 占卜本季运势';
  }
});

// 渲染工具
function escapeHtml(str) {
  if (typeof str !== 'string') return String(str);
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// ============================================================
// AI 解读按钮：同样先拦一次锁定状态
// ============================================================
document.getElementById('interpretBtn').addEventListener('click', async () => {
  if (seasonLocked) { window.showTarotToast(lockMessage(), 4000); return; }
  if (isInterpreting) return;
  const state = picker.getState();
  if (!state.ready) return;

  isInterpreting = true;

  const interpretBtn = document.getElementById('interpretBtn');
  interpretBtn.disabled = true;
  interpretBtn.classList.remove('ready');
  interpretBtn.textContent = '🔮 神谕降临中...';

  const question = questionInput.value.trim();

  const interpSection = document.getElementById('interpretationSection');
  interpSection.style.display = 'block';
  interpSection.scrollIntoView({ behavior: 'smooth', block: 'start' });

  const interpText = document.getElementById('interpretationText');
  interpText.innerHTML = '<div class="loading-dots"><span></span><span></span><span></span></div>';
  interpText.classList.remove('selectable'); // 新一轮解读开始：先恢复为不可选中

  try {
    const interpretRes = await fetch(`${API_BASE}/api/interpret`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        cards: state.cards,
        positions: state.positions,
        question,
        spreadType: 'season'
      })
    });

    if (interpretRes.status === 429) {
      const errData = await interpretRes.json();
      const safeError = escapeHtml(String(errData.error || '今日次数已用完'));

      interpText.innerHTML = `
        <div style="text-align:center;padding:1.5rem 0;">
          <div style="font-size:2.5rem;margin-bottom:1rem;">🌙</div>
          <div style="color:#d4a843;font-size:1rem;line-height:2.2;">
            你今日的占卜次数已用完<br>
            <span style="font-size:0.85rem;color:#9c8a6e;">${safeError}</span>
          </div>
          <div style="margin-top:1.2rem;">
            <span style="color:#9c8a6e;font-size:0.9rem;">距离下次占卜还剩</span><br>
            <span
              id="countdownDisplay"
              style="
                font-size:2rem;
                font-family:'Courier New',monospace;
                color:#d4a843;
                letter-spacing:0.15em;
                text-shadow:0 0 12px rgba(212,168,67,0.5);
                display:inline-block;
                margin-top:0.4rem;
              "
            >--:--:--</span>
          </div>
        </div>`;

      if (errData.resetTime) {
        startCountdown(errData.resetTime, 'countdownDisplay');
      }

      document.getElementById('resetBtn').style.display = 'inline-block';
      return;
    }

    if (!interpretRes.ok) throw new Error('解读服务异常，请稍后重试');

    interpText.textContent = '';
    interpText.classList.add('selectable'); // AI 解读成功的正文：允许选中复制
    const reader = interpretRes.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop();

      for (const line of lines) {
        if (!line.startsWith('data: ')) continue;
        const data = line.slice(6).trim();
        if (data === '[DONE]') continue;
        try {
          const parsed = JSON.parse(data);
          if (parsed.text) interpText.textContent += parsed.text;
          if (parsed.error) {
            // 流中出错：正文换成失败提示，并取消可选中（只有解读成功的正文允许复制）
            interpText.classList.remove('selectable');
            interpText.textContent = parsed.error;
          }
        } catch {}
      }
    }

    document.getElementById('resetBtn').style.display = 'inline-block';

  } catch (err) {
    console.error(err);
    interpText.classList.remove('selectable'); // 解读失败：失败提示不允许选中复制
    interpText.innerHTML = `
      <div style="text-align:center;padding:1.5rem 0;">
        <div style="font-size:2.5rem;margin-bottom:1rem;">⚠️</div>
        <div style="color:#ff8888;font-size:1rem;line-height:2;">
          星象暂时混沌，占卜未能完成<br>
          <span style="font-size:0.85rem;color:#9c8a6e;">${escapeHtml(String(err.message || ''))}</span>
        </div>
      </div>`;
    document.getElementById('resetBtn').style.display = 'inline-block';

  } finally {
    isInterpreting = false;
    interpretBtn.textContent = '🔮 召唤神谕（AI 解读）';
    syncInterpretButton();
  }
});

// 重置按钮：同样先拦一次（虽然重置本身没有副作用，但保持行为一致）
document.getElementById('resetBtn').addEventListener('click', () => {
  clearInterpretation();
  document.getElementById('cardsSection').style.display = 'none';
  document.getElementById('indicatorNote').style.display = 'none';
  picker.clear();
  lastPickerState = null;
  syncInterpretButton();

  window.scrollTo({ top: 0, behavior: 'smooth' });
});

// 初始化
generateStars();
initGuard();
syncInterpretButton();
