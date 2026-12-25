// API 地址（自动读取当前域名，无需修改）
const API_BASE = window.location.origin;

// 所有可在侧边栏选择的牌阵配置（四季牌阵走右上角独立入口，不在此列表里）
// icon / name / desc 同时用于"当前牌阵"展示卡片与侧边栏列表
// positions 与后端 tarot-data.js 的 getSpreadPositions 保持一致，用于空槽位提示
const SPREADS = [
  {
    key: 'single', icon: '🌙', name: '单张牌', desc: '快速洞察当下',
    positions: ['当前状况']
  },
  {
    key: 'three', icon: '⭐', name: '时间三张', desc: '过去·现在·未来',
    positions: ['过去', '现在', '未来']
  },
  {
    key: 'choice', icon: '⚖️', name: '选择二选一', desc: '二选一，看清两条路',
    positions: ['现在的状态', '选择A的现状', '选择A的未来发展', '选择B的现状', '选择B的未来发展']
  },
  {
    key: 'cross', icon: '➕', name: '大十字', desc: '剖析问题成因与解法',
    positions: ['影响问题的因素（左）', '影响问题的因素（右）', '产生问题的原因', '问题的解决方向或方案', '结果（精灵的指引 · Indicator）']
  },
  {
    key: 'loveCross', icon: '💕', name: '爱情十字', desc: '梳理现有恋情的启发',
    positions: ['指引牌', '你的心理状况', '现状', '结果', '人、事、物的发展情况', '对方态度']
  },
  {
    key: 'futureLover', icon: '💘', name: '未来恋人', desc: '预见下一段缘分的样子',
    positions: ['指引牌', '他/她是什么类型', '他/她已经出现了吗', '遇到的阻力', '相处模式', '怎样才能遇到他/她']
  },
  {
    key: 'fullMoon', icon: '🌝', name: '满月之旅', desc: '爱情ICU·复合与去留指引',
    positions: ['男方指示牌', '这段感情预示的结果', '女方指示牌', '男方心里的不安', '女方心里的不安', '双方做过了什么/做错了什么', '未来应该做什么', '需要思考什么/不理智的是什么', '自己的状态']
  },
  {
    key: 'celtic', icon: '🌟', name: '凯尔特十字', desc: '全面深度解析',
    positions: ['当前状况', '挑战/阻碍', '远因/基础', '近因/过去', '可能的结果/未来', '你的态度', '外部影响', '希望与恐惧', '建议', '最终结果']
  },
  {
    key: 'pentagram', icon: '⛤', name: '正五芒星', desc: '揭示事件的真相·23:00-2:00开放',
    positions: ['约束', '处理态度', '引发的问题', '事件结果', '启示（精灵的祝福 · Indicator）']
  }
];

let selectedSpread = 'three';
let isLoading = false;        // 进入选牌前的准备锁
let isInterpreting = false;   // AI解读请求锁
let countdownTimer = null;    // 倒计时定时器
let lastPickerState = null;   // 选牌组件最近一次状态

// 四季牌阵今天是否开放：不在此处缓存，改为点击悬浮按钮时实时查询
// （需求是"点击后核实时间"，缓存的状态可能因为页面停留太久而过期）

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

// 倒计时函数：传入 resetTime 时间戳，在 elementId 元素里实时更新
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
    const hours   = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;
    const pad = n => String(n).padStart(2, '0');
    const el = document.getElementById(elementId);
    if (el) el.textContent = `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
  }

  update();
  countdownTimer = setInterval(update, 1000);
}

// ============================================================
// 手动盲抽组件：78张暗牌 + 拖拽入阵 + 翻牌揭示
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

// 隐藏并清理上一轮 AI 解读区域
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

function getSpreadByKey(key) {
  return SPREADS.find(s => s.key === key) || SPREADS[1];
}

// 加载牌库并切换到指定牌阵的选牌界面
async function startPickerForSpread(spread) {
  await picker.loadCards();
  clearInterpretation();
  picker.setSpread(spread.key, spread.positions, {
    title: `${spread.icon} ${spread.name} · ${spread.desc}`
  });
  const section = document.getElementById('cardsSection');
  section.style.display = 'block';
  section.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

// ============================================================
// 四季牌阵悬浮入口：点击时实时向后端核验"今天是不是二分二至"
// 是 → 跳转到独立的 /four-seasons-spread 占卜页
// 否 → 弹窗提示下次开放时间，不跳转
// ============================================================
document.getElementById('seasonFloatBtn').addEventListener('click', async () => {
  const btn = document.getElementById('seasonFloatBtn');
  if (btn.disabled) return;
  btn.disabled = true;

  try {
    const res = await fetch(`${API_BASE}/api/season-status`);
    const data = await res.json();

    if (data.available) {
      window.location.href = 'four-seasons-spread.html';
      return; // 即将跳转页面，不需要再恢复按钮状态
    }

    const next = data.next;
    window.showTarotToast(next
      ? `四季牌阵今天还没开放，下次开放时间为 ${next.date}（${next.label}）`
      : '四季牌阵今天还没开放，仅限春分、夏至、秋分、冬至这四天', 4000);
  } catch (err) {
    console.error('查询四季牌阵状态失败:', err);
    window.showTarotToast('查询四季牌阵状态失败，请稍后重试', 3000);
  } finally {
    btn.disabled = false;
  }
});

// ============================================================
// 牌阵选择：左上角按钮打开侧边栏，侧边栏里选一个牌阵后
// 主页面"当前牌阵"展示卡片随之切换，无需刷新页面
// ============================================================

// 渲染"当前牌阵"展示卡片（只读展示，真正的切换入口是侧边栏）
function renderCurrentSpreadCard() {
  const spread = getSpreadByKey(selectedSpread);
  const card = document.getElementById('currentSpreadCard');
  card.innerHTML = `
    <span class="current-spread-icon">${spread.icon}</span>
    <span class="current-spread-name">${spread.name}</span>
    <span class="current-spread-desc">${spread.desc}</span>
  `;
}

// 渲染侧边栏里的牌阵列表（每次打开时重新渲染，确保高亮当前选中项）
function renderSpreadSidebarList() {
  const list = document.getElementById('spreadSidebarList');
  list.innerHTML = '';

  SPREADS.forEach(spread => {
    const item = document.createElement('button');
    item.type = 'button';
    item.className = 'spread-sidebar-item' + (spread.key === selectedSpread ? ' active' : '');
    item.innerHTML = `
      <span class="spread-sidebar-item-icon">${spread.icon}</span>
      <span class="spread-sidebar-item-text">
        <span class="spread-sidebar-item-name">${spread.name}</span>
        <span class="spread-sidebar-item-desc">${spread.desc}</span>
      </span>
    `;
    item.addEventListener('click', () => {
      const changed = selectedSpread !== spread.key;
      selectedSpread = spread.key;
      renderCurrentSpreadCard();
      closeSpreadSidebar();

      // 选牌界面已经打开时，切换牌阵后立即重置换牌盘
      const section = document.getElementById('cardsSection');
      if (changed && section.style.display === 'block') {
        clearInterpretation();
        picker.setSpread(spread.key, spread.positions, {
          title: `${spread.icon} ${spread.name} · ${spread.desc}`
        });
      }
    });
    list.appendChild(item);
  });
}

function openSpreadSidebar() {
  renderSpreadSidebarList();
  document.getElementById('spreadSidebarOverlay').classList.add('open');
  document.getElementById('spreadSidebar').classList.add('open');
  document.getElementById('spreadSidebar').setAttribute('aria-hidden', 'false');
}

function closeSpreadSidebar() {
  document.getElementById('spreadSidebarOverlay').classList.remove('open');
  document.getElementById('spreadSidebar').classList.remove('open');
  document.getElementById('spreadSidebar').setAttribute('aria-hidden', 'true');
}

document.getElementById('spreadSelectBtn').addEventListener('click', openSpreadSidebar);
document.getElementById('spreadSidebarClose').addEventListener('click', closeSpreadSidebar);
document.getElementById('spreadSidebarOverlay').addEventListener('click', closeSpreadSidebar);

// Esc 关闭牌阵选择侧边栏，并把焦点还给触发按钮
document.addEventListener('keydown', e => {
  if (e.key !== 'Escape') return;
  const sidebar = document.getElementById('spreadSidebar');
  if (!sidebar || !sidebar.classList.contains('open')) return;
  e.preventDefault();
  closeSpreadSidebar();
  const trigger = document.getElementById('spreadSelectBtn');
  if (trigger) trigger.focus();
});

// 字数统计
const questionInput = document.getElementById('questionInput');
const charCount = document.getElementById('charCount');
questionInput.addEventListener('input', () => {
  charCount.textContent = questionInput.value.length;
});

// ============================================================
// 第一步：进入手动选牌模式（不调用AI，不消耗AI配额）
// ============================================================
document.getElementById('divinationBtn').addEventListener('click', async () => {
  if (isLoading) return;

  // 正五芒星：进入选牌前先检查当前是否处于开放时段
  if (selectedSpread === 'pentagram') {
    try {
      const res = await fetch(`${API_BASE}/api/pentagram-status`);
      const data = await res.json();
      if (!data.available) {
        window.showTarotToast('正五芒星牌阵只在午夜时分（北京时间 23:00 ~ 次日 02:00）开放，现在还不是这个时段，请在午夜再来 🌙', 4000);
        return;
      }
    } catch (err) {
      console.error('查询正五芒星开放状态失败:', err);
      window.showTarotToast('查询牌阵开放状态失败，请稍后重试', 3000);
      return;
    }
  }

  const section = document.getElementById('cardsSection');
  if (section.style.display === 'block' && lastPickerState && lastPickerState.spreadType === selectedSpread) {
    section.scrollIntoView({ behavior: 'smooth', block: 'start' });
    return;
  }

  isLoading = true;
  const btn = document.getElementById('divinationBtn');
  btn.disabled = true;
  btn.querySelector('.btn-text').textContent = '✨ 正在准备牌库...';

  try {
    await startPickerForSpread(getSpreadByKey(selectedSpread));
  } catch (err) {
    console.error(err);
    window.showTarotToast(err.message || '牌库加载失败，请刷新页面重试', 4000);
  } finally {
    isLoading = false;
    btn.disabled = false;
    btn.querySelector('.btn-text').textContent = '🃏 开始抽牌';
  }
});

// ============================================================
// 渲染工具
// ============================================================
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
// 第二步：点击"召唤神谕"才会调用AI模型进行解读（消耗AI配额）
// ============================================================
document.getElementById('interpretBtn').addEventListener('click', async () => {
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
        spreadType: state.spreadType
      })
    });

    // 单独处理限流：次数已用完（429）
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

    // 读取 SSE 流式输出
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

// 重置（回到最初状态，清除倒计时与牌阵）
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
renderCurrentSpreadCard();
syncInterpretButton();
