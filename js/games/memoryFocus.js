import { sound } from '../sound.js';
import { store, showToast } from '../store.js';

const STROOP_COLORS = [
  { id: 'emerald', name: 'أخضر', hex: '#0E6B58' },
  { id: 'terracotta', name: 'أحمر', hex: '#D14925' },
  { id: 'cobalt', name: 'أزرق', hex: '#1E4D7B' },
  { id: 'ochre', name: 'أصفر', hex: '#C88310' },
];

export function mountMemoryFocus(container) {
  const state = {
    mode: 'matrix', // matrix | stroop
    // Memory matrix state
    level: 1,
    gridSize: 3,
    targetSet: new Set(),
    pickedSet: new Set(),
    phase: 'idle', // idle | showing | recalling | failed | cleared
    // Stroop state
    stroopRunning: false,
    stroopTime: 45,
    stroopScore: 0,
    stroopWord: null,
    stroopInk: null,
    stroopFinished: false,
    timers: [],
  };

  function clearAllTimers() {
    state.timers.forEach((id) => {
      clearTimeout(id);
      clearInterval(id);
    });
    state.timers = [];
  }

  function startMemoryLevel(lvl = state.level) {
    clearAllTimers();
    state.level = lvl;
    state.gridSize = lvl <= 2 ? 3 : lvl <= 5 ? 4 : 5;
    const total = state.gridSize * state.gridSize;
    const count = Math.min(total - 2, 2 + lvl);
    const targets = new Set();
    while (targets.size < count) {
      targets.add(Math.floor(Math.random() * total));
    }
    state.targetSet = targets;
    state.pickedSet = new Set();
    state.phase = 'showing';
    sound.click();
    render();

    const showMs = Math.max(950, 1650 - lvl * 70);
    const tid = setTimeout(() => {
      state.phase = 'recalling';
      render();
    }, showMs);
    state.timers.push(tid);
  }

  function pickMemoryTile(idx) {
    if (state.phase !== 'recalling') return;
    if (state.pickedSet.has(idx)) return;

    if (state.targetSet.has(idx)) {
      state.pickedSet.add(idx);
      sound.correct();
      if (state.pickedSet.size === state.targetSet.size) {
        state.phase = 'cleared';
        store.recordMemoryProgress(state.level);
        sound.win();
        render();
        const tid = setTimeout(() => startMemoryLevel(state.level + 1), 950);
        state.timers.push(tid);
      } else {
        render();
      }
    } else {
      sound.wrong();
      state.phase = 'failed';
      state.wrongPick = idx;
      render();
    }
  }

  // Stroop game
  function nextStroopPrompt() {
    const word = STROOP_COLORS[Math.floor(Math.random() * STROOP_COLORS.length)];
    // 80% incongruent to train true anti-autopilot focus
    let ink;
    if (Math.random() < 0.8) {
      const others = STROOP_COLORS.filter((c) => c.id !== word.id);
      ink = others[Math.floor(Math.random() * others.length)];
    } else {
      ink = word;
    }
    state.stroopWord = word;
    state.stroopInk = ink;
  }

  function startStroop() {
    clearAllTimers();
    state.stroopRunning = true;
    state.stroopFinished = false;
    state.stroopTime = 45;
    state.stroopScore = 0;
    nextStroopPrompt();
    sound.click();
    render();

    const iid = setInterval(() => {
      state.stroopTime -= 1;
      const el = container.querySelector('#stroop-timer');
      if (el) el.textContent = `${state.stroopTime}s`;
      if (state.stroopTime <= 0) {
        clearAllTimers();
        state.stroopRunning = false;
        state.stroopFinished = true;
        sound.win();
        store.recordMemoryProgress(Math.max(1, Math.floor(state.stroopScore / 5)));
        showToast('تم رفع مؤشر التركيز والانتباه!');
        render();
      }
    }, 1000);
    state.timers.push(iid);
  }

  function answerStroop(colorId) {
    if (!state.stroopRunning) return;
    if (colorId === state.stroopInk.id) {
      sound.correct();
      state.stroopScore += 1;
    } else {
      sound.wrong();
      state.stroopScore = Math.max(0, state.stroopScore - 1);
    }
    nextStroopPrompt();
    render();
  }

  function render() {
    const isMatrix = state.mode === 'matrix';
    const totalCells = state.gridSize * state.gridSize;

    container.innerHTML = `
      <div class="game-header">
        <div class="game-title-group">
          <span class="tag tag-cobalt">مضاد التشتّت · الذاكرة العاملة</span>
          <h1>تدريب الذاكرة وكسر التلقائية</h1>
          <p>${isMatrix ? 'احفظ مواقع المربعات المضيئة لثوانٍ ثم أعد تحديدها — تمرين مباشر للذاكرة العاملة.' : 'تحدي ستروب الشهير: اختر <strong>لون الحبر</strong> وتجاهل الكلمة المكتوبة لتدريب قوة التحكم الذهني.'}</p>
        </div>

        <div class="game-controls-bar">
          <div class="segmented" role="group" aria-label="نوع التمرين">
            <button data-mem-mode="matrix" class="${isMatrix ? 'active' : ''}">مصفوفة الذاكرة</button>
            <button data-mem-mode="stroop" class="${!isMatrix ? 'active' : ''}">تحدي ستروب (٤٥ ث)</button>
          </div>
        </div>
      </div>

      ${isMatrix ? `
        <div style="max-width:560px;margin:0 auto;">
          <div class="hud-strip">
            <div class="hud-box">
              <span class="hud-label">المستوى الحالي</span>
              <span class="hud-value">${state.level}</span>
            </div>
            <div class="hud-box">
              <span class="hud-label">مربعات للحفظ</span>
              <span class="hud-value">${state.targetSet.size || 3}</span>
            </div>
            <div class="hud-box">
              <span class="hud-label">أعلى مستوى</span>
              <span class="hud-value">${store.state.stats.memoryBestLevel}</span>
            </div>
          </div>

          <div class="card" style="padding:24px;text-align:center;">
            <p style="font-weight:700;margin:0 0 8px;">
              ${state.phase === 'idle' ? 'اضغط ابدأ لمشاهدة النمط البصري'
                : state.phase === 'showing' ? 'ركّز واحفظ المربعات الزرقاء...'
                : state.phase === 'recalling' ? `حدّد المربعات التي ظهرت (${state.pickedSet.size} / ${state.targetSet.size})`
                : state.phase === 'cleared' ? 'ممتاز! جاري الانتقال للمستوى التالي...'
                : 'أخطأت مربعاً — لا بأس، حاول مجدداً!'}
            </p>

            <div class="memory-grid" style="grid-template-columns: repeat(${state.gridSize}, 1fr);">
              ${Array.from({ length: totalCells }, (_, idx) => {
                let cls = 'mem-tile';
                if (state.phase === 'showing' && state.targetSet.has(idx)) cls += ' lit';
                else if ((state.phase === 'recalling' || state.phase === 'cleared') && state.pickedSet.has(idx)) cls += ' hit';
                else if (state.phase === 'failed') {
                  if (idx === state.wrongPick) cls += ' miss';
                  else if (state.targetSet.has(idx)) cls += ' lit';
                }
                return `<button class="${cls}" data-mem-tile="${idx}" aria-label="مربع ${idx + 1}"></button>`;
              }).join('')}
            </div>

            ${state.phase === 'idle' || state.phase === 'failed' ? `
              <button id="btn-mem-start" class="btn btn-primary btn-lg" style="margin-top:12px;">
                ${state.phase === 'failed' ? 'إعادة المحاولة من المستوى 1' : 'ابدأ التمرين'}
              </button>
            ` : ''}
          </div>
        </div>
      ` : `
        <div style="max-width:600px;margin:0 auto;">
          <div class="hud-strip">
            <div class="hud-box">
              <span class="hud-label">الوقت</span>
              <span id="stroop-timer" class="hud-value">${state.stroopTime}s</span>
            </div>
            <div class="hud-box">
              <span class="hud-label">النقاط</span>
              <span class="hud-value">${state.stroopScore}</span>
            </div>
          </div>

          <div class="card" style="padding:26px;text-align:center;">
            ${!state.stroopRunning && !state.stroopFinished ? `
              <h2 style="font-family:var(--font-display);margin:0 0 8px;">اختر لون الحبر، لا تقرأ الكلمة!</h2>
              <p style="color:var(--ink-muted);margin:0 0 20px;">إذا ظهرت كلمة «أحمر» مكتوبة باللون الأزرق، اضغط على زر <strong>أزرق</strong>.</p>
              <button id="btn-stroop-start" class="btn btn-primary btn-lg">ابدأ تحدي الـ 45 ثانية</button>
            ` : ''}

            ${state.stroopRunning ? `
              <span class="tag tag-terracotta">ما هو لون الحبر؟</span>
              <div class="stroop-word-box">
                <div class="stroop-word" style="color:${state.stroopInk.hex};">${state.stroopWord.name}</div>
              </div>
              <div class="math-options-grid">
                ${STROOP_COLORS.map((c) => `
                  <button class="btn btn-lg" data-stroop-ans="${c.id}" style="justify-content:center;">
                    <span style="width:14px;height:14px;border-radius:50%;background:${c.hex};border:1.5px solid var(--ink);display:inline-block;"></span>
                    ${c.name}
                  </button>
                `).join('')}
              </div>
            ` : ''}

            ${state.stroopFinished ? `
              <span class="tag tag-emerald">انتهى التمرين!</span>
              <h2 style="font-family:var(--font-display);margin:10px 0;">حققت ${state.stroopScore} استجابة صائبة</h2>
              <p style="color:var(--ink-muted);margin:0 0 20px;">تمرين ستروب يُعد من أقوى تمارين كبح التشتّت وتقوية الفص الجبهي.</p>
              <button id="btn-stroop-start" class="btn btn-primary btn-lg">جولة أخرى</button>
            ` : ''}
          </div>
        </div>
      `}
    `;

    container.querySelectorAll('[data-mem-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        clearAllTimers();
        state.mode = btn.dataset.memMode;
        state.phase = 'idle';
        state.stroopRunning = false;
        state.stroopFinished = false;
        sound.click();
        render();
      });
    });

    container.querySelector('#btn-mem-start')?.addEventListener('click', () => startMemoryLevel(1));
    container.querySelectorAll('[data-mem-tile]').forEach((btn) => {
      btn.addEventListener('click', () => pickMemoryTile(Number(btn.dataset.memTile)));
    });

    container.querySelector('#btn-stroop-start')?.addEventListener('click', startStroop);
    container.querySelectorAll('[data-stroop-ans]').forEach((btn) => {
      btn.addEventListener('click', () => answerStroop(btn.dataset.stroopAns));
    });
  }

  render();
  return () => clearAllTimers();
}
