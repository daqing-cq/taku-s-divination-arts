// 手动盲抽 + 拖拽入阵组件（index.html 与 four-seasons-spread.html 共用）
//
// 设计目标：
// 1. 牌库 78 张全部背面朝上，用户看不到牌面，也不能挑指定牌/指定正逆位；
// 2. 进牌堆前用加密随机数做 Fisher–Yates 洗牌，并为每张牌独立随机正逆位（各 50%），
//    抽 N 张等效于原后端 drawCards(N)：从 78 张中不放回均匀抽取；
// 3. 四季牌阵按花色分堆，每个位置只接受对应花色堆里的牌，
//    等效于原后端 drawSeasonCards() 每个花色各随机抽 1 张；
// 4. 大十字 / 正五芒星第 5 张指示牌仍由前 4 张牌的数字总和推算，
//    重复时视为未获得指示牌（与原 drawIndicatorSpread 一致）；
// 5. 拖入槽位后仍为背面，点击单张或“翻开全部”才揭示牌面；
//    翻开的牌会被锁定，不能再移除、移动或改正逆位。
(function () {
  'use strict';

  const SUIT_META = {
    major: { label: '大阿卡纳', icon: '🌟' },
    wands: { label: '权杖', icon: '🔥' },
    cups: { label: '圣杯', icon: '💧' },
    swords: { label: '宝剑', icon: '⚔️' },
    pentacles: { label: '星币', icon: '🪙' }
  };
  const SUIT_ORDER = ['wands', 'cups', 'swords', 'pentacles', 'major'];
  // 四季牌阵每个位置固定要求的花色（顺序与位置一一对应）
  const SEASON_SUIT_RULES = ['wands', 'cups', 'swords', 'pentacles', 'major'];
  // 第5张为自动推算指示牌的牌阵
  const INDICATOR_SPREADS = { cross: true, pentagram: true };
  // 小阿卡纳起始 id（与后端 tarot-data.js 保持一致）
  const SUIT_START_ID = { wands: 22, cups: 36, swords: 50, pentacles: 64 };
  // 静态资源版本号：更新 CSS/JS/图片后可修改此日期以刷新缓存
  const ASSET_VERSION = '20261223';

  // 全站共用的轻提示（替代原生 alert；供主页面与四季牌阵页面调用）
  let globalToastEl = null;
  let globalToastTimer = null;
  function showGlobalToast(message, duration) {
    if (!globalToastEl) {
      globalToastEl = document.createElement('div');
      globalToastEl.className = 'picker-toast';
      globalToastEl.setAttribute('role', 'status');
      globalToastEl.setAttribute('aria-live', 'polite');
      document.body.appendChild(globalToastEl);
    }
    globalToastEl.textContent = String(message);
    globalToastEl.classList.add('show');
    if (globalToastTimer) clearTimeout(globalToastTimer);
    globalToastTimer = setTimeout(() => {
      if (globalToastEl) globalToastEl.classList.remove('show');
    }, typeof duration === 'number' ? duration : 3000);
  }
  window.showTarotToast = showGlobalToast;

  function escapeHtml(str) {
    if (typeof str !== 'string') return String(str);
    return str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  // 加密安全的 [0, 1) 随机数
  function secureRandom() {
    const buf = new Uint32Array(1);
    crypto.getRandomValues(buf);
    return buf[0] / 0x100000000;
  }

  // Fisher–Yates 均匀洗牌（与后端 shuffle 相同的洗牌逻辑，随机源为加密安全随机数）
  function shuffleInPlace(array) {
    for (let i = array.length - 1; i > 0; i--) {
      const j = Math.floor(secureRandom() * (i + 1));
      [array[i], array[j]] = [array[j], array[i]];
    }
    return array;
  }

  function getCardImageUrl(cardId) {
    const id = Number(cardId);
    if (Number.isInteger(id) && id >= 0 && id <= 77) {
      return `cards/card-${String(id).padStart(2, '0')}.webp?v=${ASSET_VERSION}`;
    }
    return '';
  }

  // ===== 大十字 / 正五芒星 指示牌推算（与后端算法一致） =====
  function getCardNumerologyValue(card) {
    if (card.suit === 'major') return card.id;
    const startId = SUIT_START_ID[card.suit];
    if (startId === undefined) return 0;
    return ((card.id - startId) % 14) + 1;
  }

  function reduceSumToMajorIndex(sum) {
    let n = sum;
    while (n > 21) {
      n = Math.floor(n / 10) + (n % 10);
    }
    return n;
  }

  function createTarotPicker(options) {
    const opts = options || {};
    const boardEl = opts.boardEl || null;
    const libraryEl = opts.libraryEl || null;

    let cards = [];
    let cardById = new Map();
    let loadPromise = null;

    let spreadType = 'three';
    let positions = [];
    let slotRules = [];
    // 槽位：{ card:{id,isReversed}|null, derived:boolean, revealed:boolean, tokenId:number|null }
    let slots = [];
    let indicatorMissed = false;
    let lastBaseSignature = '';

    // 牌堆：每张暗牌 token 预先绑定好隐藏牌面与正逆位
    // tokenId 仅用于 DOM 标识，与 cardId 无直接关系，不在 DOM 上暴露牌面信息
    let deck = [];
    let tokenById = new Map();

    let justPlacedIndex = -1;
    let dragSource = null;       // 槽位之间拖拽（HTML5 DnD）
    let dragGhostEl = null;
    let gesture = null;          // 牌堆上的指针手势（滑动浏览 / 向上拖牌入阵）
    let scrollInertiaRaf = null; // 横向滑动惯性动画
    let keyboardSelectedTokenId = null; // 键盘模式：先聚焦暗牌按 Enter 选择
    let suppressClickUntil = 0;
    let boardGeneration = 0;

    // ===== 工具 =====
    function isIndicatorSpread() {
      return !!INDICATOR_SPREADS[spreadType];
    }

    // 牌阵需要的暗牌位置是否已经全部填满（大十字 / 正五芒星为前 4 个位置）
    function isSelectionComplete() {
      const indicator = isIndicatorSpread();
      const baseCount = indicator ? Math.max(0, slots.length - 1) : slots.length;
      return slots.length > 0 && slots.slice(0, baseCount).every(s => !!s.card);
    }

    function showToast(message) {
      showGlobalToast(message, 2000);
    }

    function shakeSlot(index) {
      if (!boardEl) return;
      const el = boardEl.querySelector(`.pick-slot[data-slot-index="${index}"]`);
      if (!el) return;
      el.classList.remove('shake');
      void el.offsetWidth;
      el.classList.add('shake');
      setTimeout(() => el.classList.remove('shake'), 450);
    }

    // ===== 数据加载 =====
    function loadCards() {
      if (cards.length) return Promise.resolve(cards);
      if (loadPromise) return loadPromise;

      loadPromise = fetch(`${window.location.origin}/api/cards`)
        .then(res => {
          if (!res.ok) throw new Error('牌库加载失败');
          return res.json();
        })
        .then(data => {
          const list = Array.isArray(data && data.cards) ? data.cards : [];
          if (!list.length) throw new Error('牌库数据为空');
          cards = list.map(card => ({
            id: Number(card.id),
            name: card.name,
            nameEn: card.nameEn,
            suit: card.suit,
            image: card.image
          }));
          cardById = new Map(cards.map(card => [card.id, card]));
          return cards;
        })
        .catch(err => {
          loadPromise = null;
          throw err;
        });

      return loadPromise;
    }

    // ===== 洗牌 / 初始化牌堆 =====
    // 每张牌独立随机正逆位（各 50%），再整体 Fisher–Yates 均匀洗牌
    function buildDeck() {
      const tokens = cards.map((card, index) => ({
        tokenId: index,
        cardId: card.id,
        suit: card.suit,
        isReversed: secureRandom() < 0.5,
        used: false
      }));
      shuffleInPlace(tokens);
      // 洗牌后按牌带从左到右的固定位置分配序号 1-78；抽走的牌留空位，不重新编号
      tokens.forEach((token, index) => {
        token.serial = index + 1;
      });
      deck = tokens;
      tokenById = new Map(tokens.map(token => [token.tokenId, token]));
    }

    function setSpread(type, newPositions, config) {
      spreadType = type;
      positions = Array.isArray(newPositions) ? newPositions.slice() : [];
      const ruleList = type === 'season' ? SEASON_SUIT_RULES : null;
      slotRules = positions.map((pos, i) => (ruleList ? ruleList[i] : null));

      const indicator = !!INDICATOR_SPREADS[type];
      slots = positions.map((pos, i) => ({
        card: null,
        derived: indicator && i === positions.length - 1,
        revealed: false,
        tokenId: null
      }));

      indicatorMissed = false;
      lastBaseSignature = '';
      cleanupDrag();
      cleanupGesture();
      stopScrollInertia();
      keyboardSelectedTokenId = null;
      buildDeck();

      if (opts.boardTitleEl && config && config.title) {
        opts.boardTitleEl.innerHTML = config.title;
      }
      afterChange();
    }

    // ===== 指示牌自动推算 =====
    function recomputeDerived() {
      if (!isIndicatorSpread()) {
        indicatorMissed = false;
        lastBaseSignature = '';
        return;
      }

      const baseCount = slots.length - 1; // 前4张为手动抽取
      const derivedSlot = slots[baseCount];
      const baseEntries = slots.slice(0, baseCount);

      if (!derivedSlot || !baseEntries.every(s => !!s.card)) {
        if (derivedSlot) {
          derivedSlot.card = null;
          derivedSlot.revealed = false;
          derivedSlot.tokenId = null;
        }
        indicatorMissed = false;
        lastBaseSignature = '';
        return;
      }

      // 用"前4张牌的集合"识别底牌是否变化：换牌后旧指示牌重新视为未翻开
      const signature = baseEntries.map(s => s.card.id).sort((a, b) => a - b).join(',');
      const setChanged = signature !== lastBaseSignature;
      lastBaseSignature = signature;

      const baseCards = baseEntries.map(s => cardById.get(s.card.id)).filter(Boolean);
      if (baseCards.length !== baseCount) {
        derivedSlot.card = null;
        derivedSlot.revealed = false;
        derivedSlot.tokenId = null;
        indicatorMissed = false;
        return;
      }

      const sum = baseCards.reduce((acc, card) => acc + getCardNumerologyValue(card), 0);
      const majorIndex = reduceSumToMajorIndex(sum);
      const isDuplicate = baseCards.some(card => card.id === majorIndex);

      if (isDuplicate) {
        indicatorMissed = true;
        derivedSlot.card = null;
        derivedSlot.revealed = false;
        derivedSlot.tokenId = null;
        return;
      }

      indicatorMissed = false;
      const existing = derivedSlot.card;
      if (!existing || existing.id !== majorIndex) {
        derivedSlot.card = {
          id: majorIndex,
          isReversed: secureRandom() < 0.5
        };
        derivedSlot.revealed = false;
        derivedSlot.tokenId = null;
      } else if (setChanged) {
        derivedSlot.revealed = false;
      }
    }

    // ===== 放置规则 =====
    // 只检查槽位是否接受该花色（不检查 token 是否已被抽取，供槽位间移动/交换使用）
    function slotAllowsToken(token, slotIndex) {
      const slot = slots[slotIndex];
      if (!slot || slot.derived || slot.revealed || !token) return false;
      const rule = slotRules[slotIndex];
      if (rule && token.suit !== rule) return false;
      return true;
    }

    // 从牌堆抽一张新牌放入槽位时使用：牌必须是牌堆里尚未被抽走的
    function slotAcceptsToken(token, slotIndex) {
      if (!token || token.used) return false;
      return slotAllowsToken(token, slotIndex);
    }

    function canDropAt(slotIndex, src) {
      if (isSelectionComplete()) return false;
      const slot = slots[slotIndex];
      if (!slot || slot.derived || slot.revealed || !src) return false;

      if (src.from === 'library') {
        return slotAcceptsToken(tokenById.get(src.tokenId), slotIndex);
      }

      if (src.from === 'slot') {
        if (src.slotIndex === slotIndex) return false;
        const sourceSlot = slots[src.slotIndex];
        if (!sourceSlot || !sourceSlot.card || sourceSlot.revealed) return false;
        if (!slotAllowsToken(tokenById.get(sourceSlot.tokenId), slotIndex)) return false;
        if (slot.card) {
          // 交换：目标位置的暗牌也要能放进来源位置（四季牌阵花色不同时不允许交换）
          if (!slotAllowsToken(tokenById.get(slot.tokenId), src.slotIndex)) return false;
        }
        return true;
      }

      return false;
    }

    function performDrop(src, slotIndex) {
      if (!canDropAt(slotIndex, src)) {
        if (slots[slotIndex] && slots[slotIndex].derived) {
          showToast('该位置由前 4 张牌自动推算，无需手动放置');
        } else if (slots[slotIndex] && slots[slotIndex].revealed) {
          showToast('这张牌已经翻开，无法替换');
        } else {
          const rule = slotRules[slotIndex];
          showToast(rule ? `这个位置只接受「${SUIT_META[rule].label}」花色的牌` : '这张牌无法放入该位置');
        }
        return false;
      }

      if (src.from === 'library') {
        const token = tokenById.get(src.tokenId);
        // 若目标位置已有未翻开的暗牌，把旧暗牌放回牌堆
        const oldToken = slots[slotIndex].tokenId != null ? tokenById.get(slots[slotIndex].tokenId) : null;
        if (oldToken) oldToken.used = false;

        token.used = true;
        slots[slotIndex].card = { id: token.cardId, isReversed: token.isReversed };
        slots[slotIndex].tokenId = token.tokenId;
        slots[slotIndex].revealed = false;
        keyboardSelectedTokenId = null;
      } else if (src.from === 'slot') {
        const sourceIndex = src.slotIndex;
        const movingCard = slots[sourceIndex].card;
        const movingTokenId = slots[sourceIndex].tokenId;
        const targetCard = slots[slotIndex].card;
        const targetTokenId = slots[slotIndex].tokenId;

        slots[slotIndex].card = movingCard;
        slots[slotIndex].tokenId = movingTokenId;
        slots[slotIndex].revealed = false;

        slots[sourceIndex].card = targetCard || null;
        slots[sourceIndex].tokenId = targetTokenId || null;
        slots[sourceIndex].revealed = false;
      }

      justPlacedIndex = slotIndex;
      afterChange();
      return true;
    }

    // 未翻开的牌可以放回牌堆；翻开的牌或牌阵已填满时锁定
    function removeCard(slotIndex) {
      if (isSelectionComplete()) return;
      const slot = slots[slotIndex];
      if (!slot || !slot.card || slot.derived || slot.revealed) return;
      const token = slot.tokenId != null ? tokenById.get(slot.tokenId) : null;
      if (token) token.used = false;
      slot.card = null;
      slot.tokenId = null;
      slot.revealed = false;
      afterChange();
    }

    // ===== 翻牌揭示 =====
    function getFrontHtml(cardData, isReversed) {
      return `
        <div class="tarot-card${isReversed ? ' reversed' : ''}">
          <img class="card-image" src="${getCardImageUrl(cardData.id)}" alt="${escapeHtml(cardData.name)}" draggable="false">
        </div>`;
    }

    // 牌面图片只在翻开时才写入 DOM，确保未翻开时页面上没有任何牌面信息
    function fillSlotFront(el, slotIndex) {
      const slot = slots[slotIndex];
      if (!slot || !slot.card) return;
      const cardData = cardById.get(slot.card.id);
      if (!cardData) return;
      const front = el.querySelector('.card-front');
      if (front && !front.firstElementChild) {
        front.innerHTML = getFrontHtml(cardData, !!slot.card.isReversed);
      }
    }

    function updateSlotRevealDom(el, slotIndex) {
      const slot = slots[slotIndex];
      if (!slot || !slot.card) return;
      const cardData = cardById.get(slot.card.id);
      fillSlotFront(el, slotIndex);
      el.classList.add('flipped');
      el.classList.remove('just-placed');

      const overlay = el.querySelector('.slot-overlay');
      if (overlay && cardData) {
        overlay.innerHTML = `<span class="slot-card-name">${escapeHtml(cardData.name)}${slot.card.isReversed ? ' · 逆位' : ''}</span>`;
      }
      const controls = el.querySelector('.slot-controls');
      if (controls) controls.remove();
      el.setAttribute('draggable', 'false');
      el.setAttribute('role', 'group');
      if (cardData) {
        el.setAttribute('aria-label', `${positions[slotIndex] || `第${slotIndex + 1}张`}，已翻开：${cardData.name}${slot.card.isReversed ? ' 逆位' : ' 正位'}`);
      }
    }

    function revealSlot(slotIndex) {
      const slot = slots[slotIndex];
      if (!slot || !slot.card || slot.revealed) return false;
      slot.revealed = true;

      const el = boardEl ? boardEl.querySelector(`.pick-slot[data-slot-index="${slotIndex}"]`) : null;
      if (el) updateSlotRevealDom(el, slotIndex);

      updateHint();
      updateFlipAllBtn();
      notify();
      return true;
    }

    function revealAll() {
      const pending = [];
      slots.forEach((slot, i) => {
        if (slot.card && !slot.revealed) {
          slot.revealed = true;
          pending.push(i);
        }
      });
      if (!pending.length) return;

      const gen = boardGeneration;
      pending.forEach((slotIndex, order) => {
        setTimeout(() => {
          if (gen !== boardGeneration) return;
          const el = boardEl ? boardEl.querySelector(`.pick-slot[data-slot-index="${slotIndex}"]`) : null;
          if (el) updateSlotRevealDom(el, slotIndex);
        }, order * 130);
      });

      updateHint();
      updateFlipAllBtn();
      notify();
    }

    // ===== 快捷操作 =====
    // 随机抽牌：从牌堆里随机拿未使用的暗牌补满空位（正逆位已随机决定）
    function fillRandom() {
      if (!cards.length) return;

      for (let i = 0; i < slots.length; i++) {
        const slot = slots[i];
        if (slot.derived || slot.card) continue;

        const rule = slotRules[i];
        const pool = deck.filter(token => {
          if (token.used) return false;
          if (rule && token.suit !== rule) return false;
          return true;
        });
        if (!pool.length) continue;

        const picked = pool[Math.floor(secureRandom() * pool.length)];
        picked.used = true;
        slot.card = { id: picked.cardId, isReversed: picked.isReversed };
        slot.tokenId = picked.tokenId;
        slot.revealed = false;
      }

      keyboardSelectedTokenId = null;
      afterChange();
    }

    // 重新洗牌：清空牌阵并重新生成一副随机顺序 / 随机正逆位的 78 张暗牌
    function clearBoard() {
      slots.forEach(slot => {
        slot.card = null;
        slot.tokenId = null;
        slot.revealed = false;
      });
      indicatorMissed = false;
      lastBaseSignature = '';
      cleanupDrag();
      cleanupGesture();
      stopScrollInertia();
      keyboardSelectedTokenId = null;
      buildDeck();
      afterChange();
    }

    // ===== 拖拽处理 =====
    function createDragGhost() {
      const ghost = document.createElement('div');
      ghost.className = 'picker-drag-ghost';
      ghost.innerHTML = '<span>🔮</span>';
      document.body.appendChild(ghost);
      return ghost;
    }

    function cleanupDrag() {
      if (dragGhostEl) {
        dragGhostEl.remove();
        dragGhostEl = null;
      }
      document.querySelectorAll('.deck-card.dragging').forEach(el => el.classList.remove('dragging'));
      document.querySelectorAll('.pick-slot.dragging-source').forEach(el => el.classList.remove('dragging-source'));
      if (boardEl) {
        boardEl.querySelectorAll('.drag-over').forEach(el => el.classList.remove('drag-over'));
      }
      dragSource = null;
    }

    function handleDragEnd() {
      cleanupDrag();
      suppressClickUntil = Date.now() + 200;
      renderBoard();
      renderLibrary(true);
      updateHint();
    }

    // ===== 横向滑动惯性 & 键盘选牌辅助 =====
    function stopScrollInertia() {
      if (scrollInertiaRaf != null) {
        cancelAnimationFrame(scrollInertiaRaf);
        scrollInertiaRaf = null;
      }
    }

    function startScrollInertia(fanScrollEl, initialVelocity) {
      stopScrollInertia();
      if (!fanScrollEl) return;
      let velocity = Math.max(-2.8, Math.min(2.8, initialVelocity || 0));
      if (Math.abs(velocity) < 0.05) return;

      let lastTime = performance.now();
      const step = now => {
        const dt = Math.min(32, Math.max(1, now - lastTime));
        lastTime = now;
        const before = fanScrollEl.scrollLeft;
        fanScrollEl.scrollLeft += velocity * dt;
        // 到达边界后停止
        if (fanScrollEl.scrollLeft === before) {
          scrollInertiaRaf = null;
          return;
        }
        velocity *= Math.pow(0.94, dt / 16);
        if (Math.abs(velocity) < 0.02) {
          scrollInertiaRaf = null;
          return;
        }
        scrollInertiaRaf = requestAnimationFrame(step);
      };
      scrollInertiaRaf = requestAnimationFrame(step);
    }

    function updateKeyboardSelectionVisual() {
      if (!libraryEl) return;
      libraryEl.querySelectorAll('.deck-card.keyboard-selected').forEach(el => {
        el.classList.remove('keyboard-selected');
        el.setAttribute('aria-pressed', 'false');
      });
      if (keyboardSelectedTokenId == null) return;
      const el = libraryEl.querySelector(`.deck-card[data-token-id="${keyboardSelectedTokenId}"]`);
      if (el) {
        el.classList.add('keyboard-selected');
        el.setAttribute('aria-pressed', 'true');
      }
    }

    function updateBoardAwaiting() {
      if (!boardEl) return;
      const token = keyboardSelectedTokenId != null ? tokenById.get(keyboardSelectedTokenId) : null;
      boardEl.querySelectorAll('.pick-slot').forEach(el => {
        const idx = Number(el.dataset.slotIndex);
        const slot = slots[idx];
        const ok = !!token && !token.used && slot && !slot.card && !slot.derived && !slot.revealed && slotAcceptsToken(token, idx);
        el.classList.toggle('awaiting', !!ok);
      });
    }

    function clearKeyboardSelection(focusCard) {
      if (keyboardSelectedTokenId == null) return;
      const tokenId = keyboardSelectedTokenId;
      keyboardSelectedTokenId = null;
      updateKeyboardSelectionVisual();
      updateBoardAwaiting();
      if (focusCard && libraryEl) {
        const el = libraryEl.querySelector(`.deck-card[data-token-id="${tokenId}"]`);
        if (el) el.focus();
      }
      updateHint();
    }

    function onDeckKeyDown(e, tokenId) {
      if (e.key === 'Escape') {
        if (keyboardSelectedTokenId != null) {
          e.preventDefault();
          clearKeyboardSelection(false);
        }
        return;
      }
      if (e.key !== 'Enter' && e.key !== ' ') return;
      e.preventDefault();

      const token = tokenById.get(tokenId);
      if (!token || token.used) return;
      if (isSelectionComplete()) {
        showToast('牌阵已填满，无法继续选牌');
        return;
      }
      if (keyboardSelectedTokenId === tokenId) {
        clearKeyboardSelection(false);
        return;
      }

      keyboardSelectedTokenId = tokenId;
      updateKeyboardSelectionVisual();
      updateBoardAwaiting();
      updateHint();

      const firstIndex = slots.findIndex((slot, i) =>
        !slot.card && !slot.derived && !slot.revealed && slotAcceptsToken(token, i)
      );
      if (firstIndex !== -1 && boardEl) {
        const slotEl = boardEl.querySelector(`.pick-slot[data-slot-index="${firstIndex}"]`);
        if (slotEl) slotEl.focus();
      }
    }

    function attemptKeyboardPlace(slotIndex) {
      if (keyboardSelectedTokenId == null) return false;
      const token = tokenById.get(keyboardSelectedTokenId);
      const slot = slots[slotIndex];
      if (!token || token.used) {
        clearKeyboardSelection(false);
        return false;
      }
      if (!slot) return false;
      if (slot.derived) {
        showToast('该位置由前 4 张牌自动推算，无需手动放置');
        shakeSlot(slotIndex);
        return false;
      }
      if (slot.revealed) {
        showToast('这张牌已经翻开，无法替换');
        return false;
      }
      if (slot.card) {
        showToast('该位置已经有牌了');
        return false;
      }
      if (!slotAcceptsToken(token, slotIndex)) {
        const rule = slotRules[slotIndex];
        showToast(rule ? `这个位置只接受「${SUIT_META[rule].label}」花色的牌` : '这张牌无法放入该位置');
        shakeSlot(slotIndex);
        return false;
      }

      keyboardSelectedTokenId = null;
      const placed = performDrop({ from: 'library', tokenId: token.tokenId }, slotIndex);
      if (placed && boardEl) {
        const slotEl = boardEl.querySelector(`.pick-slot[data-slot-index="${slotIndex}"]`);
        if (slotEl) slotEl.focus();
      }
      return placed;
    }

    // ===== 牌堆手势：左右滑动浏览 / 向上（含左上、右上）拖动选牌 =====
    function onDeckPointerDown(e, tokenId) {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      const token = tokenById.get(tokenId);
      if (!token || token.used) return;
      if (gesture) cleanupGesture();
      stopScrollInertia();
      if (keyboardSelectedTokenId != null) clearKeyboardSelection(false);

      const cardEl = e.currentTarget;
      const fanScrollEl = cardEl.closest ? cardEl.closest('.deck-fan-scroll') : null;
      if (!fanScrollEl) return;

      gesture = {
        pointerId: e.pointerId,
        tokenId: tokenId,
        cardEl: cardEl,
        fanScrollEl: fanScrollEl,
        startX: e.clientX,
        startY: e.clientY,
        startScrollLeft: fanScrollEl.scrollLeft,
        lastX: e.clientX,
        lastY: e.clientY,
        scrollLastX: e.clientX,
        scrollLastTime: 0,
        scrollVelocity: 0,
        mode: 'pending',
        ghostEl: null,
        autoScrollRaf: null
      };
      cardEl.classList.add('pressing');

      try { cardEl.setPointerCapture(e.pointerId); } catch (err) {}

      window.addEventListener('pointermove', onDeckPointerMove, { passive: false });
      window.addEventListener('pointerup', onDeckPointerUp);
      window.addEventListener('pointercancel', onDeckPointerCancel);
    }

    function onDeckPointerMove(e) {
      if (!gesture || e.pointerId !== gesture.pointerId) return;
      const dx = e.clientX - gesture.startX;
      const dy = e.clientY - gesture.startY;
      const absX = Math.abs(dx);
      const absY = Math.abs(dy);

      gesture.lastX = e.clientX;
      gesture.lastY = e.clientY;

      if (gesture.mode === 'pending') {
        if (absX < 7 && absY < 7) return;

        // 向上（左上 / 右上）拖动：选牌并拖向牌阵
        if (dy < 0 && absY >= 9 && absY >= absX * 0.35) {
          startDeckDrag(e);
        } else if (absX > absY) {
          // 横向滑动：左右浏览牌堆
          gesture.mode = 'scroll';
          gesture.cardEl.classList.remove('pressing');
          gesture.fanScrollEl.classList.add('is-dragging-scroll');
          gesture.scrollLastX = e.clientX;
          gesture.scrollLastTime = performance.now();
          gesture.scrollVelocity = 0;
        } else {
          // 向下等其它方向：不选牌、不滚动
          gesture.mode = 'ignored';
          gesture.cardEl.classList.remove('pressing');
          return;
        }
      }

      if (gesture.mode === 'scroll') {
        e.preventDefault();
        const now = performance.now();
        if (gesture.scrollLastTime) {
          const dt = now - gesture.scrollLastTime;
          if (dt > 0) {
            const instantVelocity = -(e.clientX - gesture.scrollLastX) / dt;
            gesture.scrollVelocity = gesture.scrollVelocity * 0.65 + instantVelocity * 0.35;
          }
        }
        gesture.scrollLastX = e.clientX;
        gesture.scrollLastTime = now;
        gesture.fanScrollEl.scrollLeft = gesture.startScrollLeft - dx;
        return;
      }

      if (gesture.mode === 'drag') {
        e.preventDefault();
        positionDeckGhost(e.clientX, e.clientY);
        updateDeckDragTarget(e.clientX, e.clientY);
      }
    }

    function startDeckDrag(e) {
      gesture.mode = 'drag';
      gesture.cardEl.classList.remove('pressing');
      gesture.cardEl.classList.add('dragging-source');

      const ghost = document.createElement('div');
      ghost.className = 'deck-drag-ghost';
      ghost.innerHTML = '<span>🔮</span>';
      document.body.appendChild(ghost);
      gesture.ghostEl = ghost;

      positionDeckGhost(e.clientX, e.clientY);
      startDeckAutoScroll();
    }

    function positionDeckGhost(x, y) {
      if (!gesture || !gesture.ghostEl) return;
      gesture.ghostEl.style.left = `${x}px`;
      gesture.ghostEl.style.top = `${y}px`;
    }

    function updateDeckDragTarget(x, y) {
      if (!boardEl || !gesture) return;
      const el = document.elementFromPoint(x, y);
      const slotEl = el && el.closest ? el.closest('.pick-slot') : null;
      boardEl.querySelectorAll('.pick-slot.drag-over').forEach(slot => {
        if (slot !== slotEl) slot.classList.remove('drag-over');
      });
      if (!slotEl || !boardEl.contains(slotEl)) return;

      const index = Number(slotEl.dataset.slotIndex);
      if (Number.isInteger(index) && canDropAt(index, { from: 'library', tokenId: gesture.tokenId })) {
        slotEl.classList.add('drag-over');
      } else {
        slotEl.classList.remove('drag-over');
      }
    }

    // 拖动到视口上下边缘时自动滚动页面，方便高牌阵也能向上拖到目标位置
    function startDeckAutoScroll() {
      if (!gesture) return;
      const tick = () => {
        if (!gesture || gesture.mode !== 'drag') return;
        const y = gesture.lastY;
        const margin = 90;
        let speed = 0;
        if (y < margin) {
          speed = -Math.min(26, Math.ceil((margin - y) / 3));
        } else if (y > window.innerHeight - margin) {
          speed = Math.min(26, Math.ceil((y - (window.innerHeight - margin)) / 3));
        }
        if (speed) {
          window.scrollBy(0, speed);
          updateDeckDragTarget(gesture.lastX, gesture.lastY);
        }
        gesture.autoScrollRaf = requestAnimationFrame(tick);
      };
      gesture.autoScrollRaf = requestAnimationFrame(tick);
    }

    function cleanupGesture() {
      if (!gesture) return;
      const g = gesture;
      window.removeEventListener('pointermove', onDeckPointerMove);
      window.removeEventListener('pointerup', onDeckPointerUp);
      window.removeEventListener('pointercancel', onDeckPointerCancel);
      if (g.autoScrollRaf) cancelAnimationFrame(g.autoScrollRaf);
      if (g.ghostEl) g.ghostEl.remove();
      if (g.cardEl && g.cardEl.classList) {
        g.cardEl.classList.remove('pressing', 'dragging-source');
      }
      if (g.fanScrollEl) g.fanScrollEl.classList.remove('is-dragging-scroll');
      if (boardEl) {
        boardEl.querySelectorAll('.pick-slot.drag-over').forEach(slot => slot.classList.remove('drag-over'));
      }
      gesture = null;
    }

    function onDeckPointerUp(e) {
      if (!gesture || e.pointerId !== gesture.pointerId) return;
      const g = gesture;
      const wasDrag = g.mode === 'drag';
      const wasScroll = g.mode === 'scroll';
      const tokenId = g.tokenId;
      const x = e.clientX;
      const y = e.clientY;
      const fanScrollEl = g.fanScrollEl;
      const scrollVelocity = g.scrollVelocity;
      cleanupGesture();

      if (wasScroll) {
        startScrollInertia(fanScrollEl, scrollVelocity);
        return;
      }
      if (!wasDrag) return;

      const el = document.elementFromPoint(x, y);
      const slotEl = el && el.closest ? el.closest('.pick-slot') : null;
      if (slotEl && boardEl && boardEl.contains(slotEl)) {
        const index = Number(slotEl.dataset.slotIndex);
        if (Number.isInteger(index)) {
          performDrop({ from: 'library', tokenId: tokenId }, index);
        }
      }
    }

    function onDeckPointerCancel(e) {
      if (!gesture || e.pointerId !== gesture.pointerId) return;
      cleanupGesture();
    }

    function onSlotDragStart(e, slotIndex) {
      const slot = slots[slotIndex];
      if (!slot || !slot.card || slot.derived || slot.revealed) {
        e.preventDefault();
        return;
      }
      if (e.target && e.target.closest && e.target.closest('.slot-btn')) {
        e.preventDefault();
        return;
      }

      dragSource = { from: 'slot', slotIndex: slotIndex, tokenId: slot.tokenId };
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/plain', `slot:${slotIndex}`);

      dragGhostEl = createDragGhost();
      try {
        e.dataTransfer.setDragImage(dragGhostEl, 44, 74);
      } catch (err) {}

      e.currentTarget.classList.add('dragging-source');
    }

    // ===== 渲染 =====
    function renderDeckToken(token) {
      const el = document.createElement('div');
      const selected = keyboardSelectedTokenId === token.tokenId;
      el.className = 'deck-card'
        + (spreadType === 'season' ? ` suit-${token.suit}` : '')
        + (selected ? ' keyboard-selected' : '');
      el.dataset.tokenId = String(token.tokenId);
      el.setAttribute('draggable', 'false');
      el.setAttribute('role', 'button');
      el.setAttribute('tabindex', '0');
      el.setAttribute('aria-pressed', selected ? 'true' : 'false');
      el.setAttribute('aria-label', `第${token.serial}号盲选暗牌，按回车选择后放入牌阵，或向上拖动到牌阵`);
      el.title = `第${token.serial}号 · 按回车选择 / 左右滑动浏览 · 向上（正上方）拖入牌阵`;
      el.innerHTML = `
        <div class="deck-card-back">
          <span class="deck-card-serial">${token.serial}</span>
          <span class="card-back-icon">🔮</span>
        </div>`;

      el.addEventListener('pointerdown', e => onDeckPointerDown(e, token.tokenId));
      el.addEventListener('keydown', e => onDeckKeyDown(e, token.tokenId));
      el.addEventListener('dragstart', e => e.preventDefault());

      return el;
    }

    // 已抽走的牌在原位置留空，序号一并消失，不重新排列剩余牌
    function renderDeckGap() {
      const el = document.createElement('div');
      el.className = 'deck-card-gap';
      el.setAttribute('aria-hidden', 'true');
      return el;
    }

    // 创建从左到右推开的横向牌带（可左右滑动）
    function createDeckFan(tokens, fanKey) {
      const scroll = document.createElement('div');
      scroll.className = 'deck-fan-scroll';
      scroll.dataset.fanKey = fanKey;

      const fan = document.createElement('div');
      fan.className = 'deck-fan';
      tokens.forEach(token => fan.appendChild(token.used ? renderDeckGap() : renderDeckToken(token)));
      scroll.appendChild(fan);
      return scroll;
    }

    function renderLibrary(preserveScroll) {
      if (!libraryEl) return;
      const scrollTop = preserveScroll ? libraryEl.scrollTop : 0;
      const prevFanScrolls = {};
      if (preserveScroll) {
        libraryEl.querySelectorAll('.deck-fan-scroll').forEach(el => {
          prevFanScrolls[el.dataset.fanKey || 'main'] = el.scrollLeft;
        });
      }

      libraryEl.innerHTML = '';
      if (!cards.length) {
        libraryEl.innerHTML = '<div class="deck-empty">牌堆准备中...</div>';
        return;
      }

      if (spreadType === 'season') {
        SUIT_ORDER.forEach(suit => {
          const all = deck.filter(token => token.suit === suit);
          const remaining = all.filter(token => !token.used);
          const meta = SUIT_META[suit] || { label: suit, icon: '' };

          const group = document.createElement('div');
          group.className = 'deck-group';

          const title = document.createElement('div');
          title.className = 'deck-group-title';
          title.innerHTML = `<span>${meta.icon} ${meta.label}</span><span>剩余 ${remaining.length} / ${all.length}</span>`;
          group.appendChild(title);

          if (all.length) group.appendChild(createDeckFan(all, suit));
          libraryEl.appendChild(group);
        });
      } else if (deck.length) {
        libraryEl.appendChild(createDeckFan(deck, 'main'));
      } else {
        const empty = document.createElement('div');
        empty.className = 'deck-empty';
        empty.textContent = '牌堆已抽空';
        libraryEl.appendChild(empty);
      }

      if (preserveScroll) {
        libraryEl.scrollTop = scrollTop;
        libraryEl.querySelectorAll('.deck-fan-scroll').forEach(el => {
          const key = el.dataset.fanKey || 'main';
          if (prevFanScrolls[key] != null) el.scrollLeft = prevFanScrolls[key];
        });
      }
    }

    function renderBoard() {
      if (!boardEl) return;
      boardGeneration++;
      boardEl.className = `cards-grid layout-${spreadType}`;
      boardEl.innerHTML = '';

      const locked = isSelectionComplete();
      const keyboardToken = keyboardSelectedTokenId != null ? tokenById.get(keyboardSelectedTokenId) : null;

      slots.forEach((slot, i) => {
        const el = document.createElement('div');
        const awaiting = !!keyboardToken &&
          !keyboardToken.used &&
          !slot.card &&
          !slot.derived &&
          !slot.revealed &&
          slotAcceptsToken(keyboardToken, i);

        let cls = `card-slot pick-slot pos-${i} ` + (slot.card ? 'filled' : 'empty');
        if (slot.derived) cls += ' derived';
        if (slot.derived && indicatorMissed && !slot.card) cls += ' derived-missed';
        if (slot.revealed) cls += ' flipped';
        if (awaiting) cls += ' awaiting';
        if (i === justPlacedIndex) cls += ' just-placed';
        el.className = cls;
        el.dataset.slotIndex = String(i);

        const posRaw = positions[i] || `第${i + 1}张`;
        const posLabel = escapeHtml(posRaw);

        if (slot.card && cardById.get(slot.card.id)) {
          const reversed = !!slot.card.isReversed;
          const frontHtml = slot.revealed
            ? getFrontHtml(cardById.get(slot.card.id), reversed)
            : '';
          const cardName = cardById.get(slot.card.id).name;

          el.innerHTML = `
            <div class="card-inner">
              <div class="card-face card-back">
                <span class="card-back-icon">🔮</span>
              </div>
              <div class="card-face card-front">${frontHtml}</div>
            </div>
            <div class="slot-pos-badge">${posLabel}${slot.derived ? ' · 自动' : ''}</div>
            <div class="slot-overlay">
              ${slot.revealed
                ? `<span class="slot-card-name">${escapeHtml(cardName)}${reversed ? ' · 逆位' : ''}</span>`
                : '<span class="slot-flip-hint">🔮 点击翻开</span>'}
            </div>
            ${!slot.revealed && !slot.derived && !locked
              ? '<div class="slot-controls"><button type="button" class="slot-btn slot-remove" title="放回牌堆" aria-label="放回牌堆">✕</button></div>'
              : ''}`;

          const removeBtn = el.querySelector('.slot-remove');
          if (removeBtn) {
            removeBtn.addEventListener('click', e => {
              e.stopPropagation();
              removeCard(i);
            });
          }

          el.setAttribute('tabindex', '0');
          if (slot.revealed) {
            el.setAttribute('role', 'group');
            el.setAttribute('aria-label', `${posRaw}，已翻开：${cardName}${reversed ? ' 逆位' : ' 正位'}`);
          } else {
            el.setAttribute('role', 'button');
            el.setAttribute('aria-label', `${posRaw}，已放入暗牌，按 Enter 翻开`);
          }

          if (!slot.derived && !slot.revealed && !locked) {
            el.setAttribute('draggable', 'true');
            el.addEventListener('dragstart', e => onSlotDragStart(e, i));
            el.addEventListener('dragend', handleDragEnd);
          }
        } else {
          let hintText = '拖入盲牌';
          if (slot.derived) {
            hintText = indicatorMissed ? '未能推算（与已有牌重复）' : '放满前 4 张自动推算';
          } else if (slotRules[i]) {
            const meta = SUIT_META[slotRules[i]];
            hintText = `仅限 ${meta.icon} ${meta.label}`;
          }
          el.innerHTML = `
            <div class="slot-empty">
              <span class="slot-empty-index">${i + 1}</span>
              <span class="slot-empty-pos">${posLabel}</span>
              <span class="slot-empty-hint">${hintText}</span>
            </div>`;

          if (slot.derived) {
            el.setAttribute('role', 'group');
            el.setAttribute('tabindex', '-1');
            el.setAttribute('aria-label', `${posRaw}，${indicatorMissed ? '未能推算指示牌' : '自动推算位置'}`);
          } else {
            const ruleLabel = slotRules[i] ? `，仅限${SUIT_META[slotRules[i]].label}牌` : '';
            el.setAttribute('role', 'button');
            el.setAttribute('tabindex', '0');
            el.setAttribute('aria-label', `${posRaw}，空位${ruleLabel}，按 Enter 放入已选暗牌`);
          }
        }

        // 点击已有未翻开的暗牌 → 翻开
        el.addEventListener('click', e => {
          if (Date.now() < suppressClickUntil) return;
          if (e.target && e.target.closest && e.target.closest('.slot-btn')) return;
          const current = slots[i];
          if (!current) return;
          if (current.card && !current.revealed) revealSlot(i);
        });

        el.addEventListener('keydown', e => {
          if (e.key === 'Escape' && keyboardSelectedTokenId != null) {
            e.preventDefault();
            clearKeyboardSelection(true);
            return;
          }
          if (e.key !== 'Enter' && e.key !== ' ') return;
          const current = slots[i];
          if (!current) return;
          if (current.card) {
            if (!current.revealed) {
              e.preventDefault();
              revealSlot(i);
            }
            return;
          }
          if (keyboardSelectedTokenId != null) {
            e.preventDefault();
            attemptKeyboardPlace(i);
          }
        });

        el.addEventListener('dragover', e => {
          if (!dragSource) return;
          if (!canDropAt(i, dragSource)) return;
          e.preventDefault();
          e.dataTransfer.dropEffect = dragSource.from === 'library' ? 'copy' : 'move';
          el.classList.add('drag-over');
        });
        el.addEventListener('dragleave', e => {
          if (!el.contains(e.relatedTarget)) el.classList.remove('drag-over');
        });
        el.addEventListener('drop', e => {
          e.preventDefault();
          el.classList.remove('drag-over');
          if (!dragSource) return;
          const src = dragSource;
          cleanupDrag();
          performDrop(src, i);
        });

        boardEl.appendChild(el);
      });

      justPlacedIndex = -1;
    }

    function updateHint() {
      if (!opts.hintEl) return;
      const state = getState();

      if (state.ready) {
        opts.hintEl.textContent = state.indicatorMissed
          ? '✨ 四张牌已翻开（本次无额外指示牌），可召唤神谕为你解读'
          : '✨ 命运已然显现，可召唤神谕为你解读';
        opts.hintEl.classList.add('all-flipped');
        return;
      }

      opts.hintEl.classList.remove('all-flipped');

      if (state.complete) {
        opts.hintEl.textContent = `🃏 牌阵已就位，点击卡牌或「翻开全部」揭开命运的面纱（${state.revealedCount}/${state.placedCount}）`;
        return;
      }

      if (keyboardSelectedTokenId != null) {
        const token = tokenById.get(keyboardSelectedTokenId);
        if (token) {
          opts.hintEl.textContent = `⌨️ 已选择第${token.serial}号暗牌：Tab 选择牌阵位置后按 Enter 放入，按 Esc 取消`;
          return;
        }
      }

      if (spreadType === 'season') {
        opts.hintEl.textContent = `🔮 左右滑动浏览牌堆，向上（正上方）拖动对应花色暗牌入阵（已抽 ${state.userFilled}/${state.requiredCount}）`;
      } else if (isIndicatorSpread()) {
        opts.hintEl.textContent = `🔮 左右滑动浏览牌堆，向上（正上方）拖动 4 张暗牌到前 4 个位置（已抽 ${state.userFilled}/4），第 5 张指示牌将自动推算`;
      } else {
        opts.hintEl.textContent = `🔮 左右滑动浏览牌堆，向上（正上方）拖动暗牌到牌阵位置（已抽 ${state.userFilled}/${state.requiredCount}）`;
      }
    }

    function updateIndicatorNote() {
      if (!opts.indicatorNoteEl) return;
      if (indicatorMissed) {
        opts.indicatorNoteEl.textContent = '🌙 本次推算出的指示牌与前4张中的一张重复，未能获得额外的指引/祝福，将仅以这4张牌的因果关系为你解读。';
        opts.indicatorNoteEl.style.display = 'block';
      } else {
        opts.indicatorNoteEl.style.display = 'none';
      }
    }

    function updateUsedCount() {
      if (!opts.usedCountEl) return;
      const state = getState();
      opts.usedCountEl.textContent = `已抽 ${state.userFilled} / ${state.requiredCount} · 余 ${state.remainingCount} 张`;
    }

    function updateFlipAllBtn() {
      if (!opts.flipAllBtn) return;
      const hasUnrevealed = slots.some(slot => slot.card && !slot.revealed);
      opts.flipAllBtn.disabled = !hasUnrevealed;
    }

    // ===== 状态汇总与变更通知 =====
    function getState() {
      const indicator = isIndicatorSpread();
      const baseCount = indicator ? Math.max(0, slots.length - 1) : slots.length;
      const complete = isSelectionComplete();

      const cardList = [];
      for (let i = 0; i < slots.length; i++) {
        const slot = slots[i];
        if (slot.derived) {
          if (complete && !indicatorMissed && slot.card) {
            cardList.push({ id: slot.card.id, isReversed: !!slot.card.isReversed });
          }
        } else if (slot.card) {
          cardList.push({ id: slot.card.id, isReversed: !!slot.card.isReversed });
        }
      }

      const placedSlots = slots.filter(s => !!s.card);
      const revealedCount = placedSlots.filter(s => s.revealed).length;
      const placedCount = placedSlots.length;
      const allRevealed = placedCount > 0 && revealedCount >= placedCount;
      const ready = complete && allRevealed;

      const requiredCount = indicator ? baseCount : slots.length;
      const userFilled = slots.filter(s => !s.derived && s.card).length;
      const remainingCount = deck.filter(t => !t.used).length;

      return {
        spreadType: spreadType,
        complete: complete,
        ready: ready,
        indicatorMissed: indicatorMissed,
        cards: cardList,
        positions: positions.slice(0, cardList.length),
        requiredCount: requiredCount,
        userFilled: userFilled,
        totalSlots: slots.length,
        placedCount: placedCount,
        revealedCount: revealedCount,
        allRevealed: allRevealed,
        remainingCount: remainingCount
      };
    }

    function notify() {
      if (typeof opts.onUpdate === 'function') {
        opts.onUpdate(getState());
      }
    }

    // 牌阵填满后隐藏牌库与选牌操作区（选牌阶段结束，不可再改牌）
    function updateSelectionVisibility() {
      const complete = isSelectionComplete();
      if (libraryEl && libraryEl.closest) {
        const tray = libraryEl.closest('.deck-tray');
        if (tray) tray.hidden = complete;
      }
      if (boardEl && boardEl.parentElement) {
        const actions = boardEl.parentElement.querySelector('.board-actions');
        if (actions) actions.hidden = complete;
      }
    }

    function afterChange() {
      recomputeDerived();
      renderBoard();
      renderLibrary(true);
      updateIndicatorNote();
      updateHint();
      updateUsedCount();
      updateFlipAllBtn();
      updateSelectionVisibility();
      notify();
    }

    // 绑定"随机抽牌" / "重新洗牌" / "翻开全部"
    if (opts.randomFillBtn) opts.randomFillBtn.addEventListener('click', fillRandom);
    if (opts.clearBtn) opts.clearBtn.addEventListener('click', clearBoard);
    if (opts.flipAllBtn) opts.flipAllBtn.addEventListener('click', revealAll);

    // 鼠标滚轮在牌带上也能左右浏览牌堆
    if (libraryEl) {
      libraryEl.addEventListener('wheel', e => {
        const fan = e.target && e.target.closest ? e.target.closest('.deck-fan-scroll') : null;
        if (!fan) return;
        if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
          fan.scrollLeft += e.deltaY;
          e.preventDefault();
        }
      }, { passive: false });
    }

    return {
      loadCards: loadCards,
      setSpread: setSpread,
      getState: getState,
      fillRandom: fillRandom,
      clear: clearBoard,
      revealAll: revealAll
    };
  }

  window.createTarotPicker = createTarotPicker;
})();
