import { sound } from '../sound.js';
import { store, showToast } from '../store.js';

function randInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function shuffle(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function makeDistractors(answer) {
  const set = new Set([answer]);
  const offsets = [-10, -5, -3, -2, -1, 1, 2, 3, 5, 10, -4, 4, 6, -6, 12, -12];
  let guard = 0;
  while (set.size < 4 && guard < 60) {
    guard++;
    const delta = offsets[randInt(0, offsets.length - 1)];
    const candidate = answer + delta;
    if (candidate >= 0 && candidate !== answer) {
      set.add(candidate);
    }
  }
  while (set.size < 4) {
    set.add(answer + set.size + 1);
  }
  return shuffle([...set]);
}

function generateMathPuzzle(difficulty) {
  let typePool;
  if (difficulty === 'easy') {
    typePool = ['add', 'sub', 'mul', 'div', 'missing_add'];
  } else if (difficulty === 'medium') {
    typePool = ['add2', 'sub2', 'mul', 'div', 'missing_mul', 'two_step', 'percent'];
  } else {
    typePool = ['mul_hard', 'two_step_hard', 'missing_mul', 'algebra', 'square', 'percent_hard'];
  }

  const kind = typePool[randInt(0, typePool.length - 1)];
  let expr = '';
  let prompt = 'أوجد الناتج السريع';
  let answer = 0;
  let badge = 'حساب ذهني';

  switch (kind) {
    case 'add': {
      const a = randInt(8, 39);
      const b = randInt(6, 29);
      answer = a + b;
      expr = `${a} + ${b} = ?`;
      break;
    }
    case 'add2': {
      const a = randInt(24, 89);
      const b = randInt(17, 68);
      answer = a + b;
      expr = `${a} + ${b} = ?`;
      break;
    }
    case 'sub': {
      const a = randInt(25, 79);
      const b = randInt(7, a - 5);
      answer = a - b;
      expr = `${a} − ${b} = ?`;
      break;
    }
    case 'sub2': {
      const a = randInt(54, 145);
      const b = randInt(18, a - 12);
      answer = a - b;
      expr = `${a} − ${b} = ?`;
      break;
    }
    case 'mul': {
      const a = randInt(3, 12);
      const b = randInt(3, 9);
      answer = a * b;
      expr = `${a} × ${b} = ?`;
      break;
    }
    case 'mul_hard': {
      const a = randInt(11, 19);
      const b = randInt(4, 9);
      answer = a * b;
      expr = `${a} × ${b} = ?`;
      break;
    }
    case 'div': {
      const b = randInt(3, 12);
      const q = randInt(3, 12);
      const a = b * q;
      answer = q;
      expr = `${a} ÷ ${b} = ?`;
      break;
    }
    case 'missing_add': {
      const a = randInt(9, 35);
      const x = randInt(7, 30);
      const sum = a + x;
      answer = x;
      prompt = 'ما الرقم المفقود في المعادلة؟';
      badge = 'رقم مفقود';
      expr = `${a} + <span class="blank-slot">?</span> = ${sum}`;
      break;
    }
    case 'missing_mul': {
      const a = randInt(4, 12);
      const x = randInt(3, 12);
      answer = x;
      prompt = 'أكمل الرقم الناقص';
      badge = 'رقم مفقود';
      expr = `${a} × <span class="blank-slot">?</span> = ${a * x}`;
      break;
    }
    case 'two_step': {
      const a = randInt(3, 9);
      const b = randInt(3, 8);
      const c = randInt(5, 22);
      const plus = Math.random() > 0.4;
      answer = plus ? a * b + c : Math.max(2, a * b - c);
      const realC = plus ? c : a * b - answer;
      prompt = 'تذكّر أولوية الضرب أولاً';
      badge = 'خطوتان';
      expr = `(${a} × ${b}) ${plus ? '+' : '−'} ${realC} = ?`;
      break;
    }
    case 'two_step_hard': {
      const a = randInt(6, 14);
      const b = randInt(4, 9);
      const c = randInt(11, 35);
      const plus = Math.random() > 0.5;
      answer = plus ? a * b + c : a * b - c;
      if (answer < 0) {
        answer = a * b + c;
        expr = `${a} × ${b} + ${c} = ?`;
      } else {
        expr = `${a} × ${b} ${plus ? '+' : '−'} ${c} = ?`;
      }
      prompt = 'احسب بترتيب العمليات';
      badge = 'تحدي مركّب';
      break;
    }
    case 'percent': {
      const pcts = [10, 20, 25, 50];
      const p = pcts[randInt(0, pcts.length - 1)];
      const mult = p === 25 ? 4 : p === 20 ? 5 : p === 50 ? 2 : 10;
      const base = mult * randInt(2, 12);
      answer = (base * p) / 100;
      prompt = `كم يساوي ${p}% من ${base}؟`;
      badge = 'نسبة مئوية';
      expr = `${p}% × ${base} = ?`;
      break;
    }
    case 'percent_hard': {
      const pcts = [15, 25, 30, 40, 75];
      const p = pcts[randInt(0, pcts.length - 1)];
      const base = p === 15 ? 20 * randInt(2, 8) : p === 25 || p === 75 ? 4 * randInt(4, 24) : 10 * randInt(3, 14);
      answer = (base * p) / 100;
      prompt = `احسب النسبة الذهنية بدقة`;
      badge = 'نسبة مئوية';
      expr = `${p}% × ${base} = ?`;
      break;
    }
    case 'algebra': {
      const m = randInt(2, 6);
      const x = randInt(3, 14);
      const k = randInt(4, 25);
      const rhs = m * x + k;
      answer = x;
      prompt = 'أوجد قيمة المجهول (x) في المعادلة';
      badge = 'جبر سريع';
      expr = `${m}x + ${k} = ${rhs}`;
      break;
    }
    case 'square': {
      const n = randInt(6, 15);
      const k = randInt(4, 25);
      answer = n * n - k;
      prompt = 'مربع العدد مطروحاً منه الرقم';
      badge = 'تربيع ذهني';
      expr = `${n}² − ${k} = ?`;
      break;
    }
  }

  return {
    expr,
    plainExpr: expr.replace(/<[^>]+>/g, '?'),
    prompt,
    badge,
    answer,
    options: makeDistractors(answer),
  };
}

export function mountMathBlitz(container) {
  const state = {
    phase: 'ready', // ready | playing | finished
    difficulty: 'medium',
    duration: 60,
    inputMode: 'choices', // choices | typing
    timeLeft: 60,
    score: 0,
    correctCount: 0,
    wrongCount: 0,
    streak: 0,
    bestStreak: 0,
    current: null,
    mistakes: [],
    timerId: null,
    locked: false,
  };

  function clearTimer() {
    if (state.timerId) {
      clearInterval(state.timerId);
      state.timerId = null;
    }
  }

  function startSession() {
    clearTimer();
    sound.click();
    state.phase = 'playing';
    state.timeLeft = state.duration;
    state.score = 0;
    state.correctCount = 0;
    state.wrongCount = 0;
    state.streak = 0;
    state.bestStreak = 0;
    state.mistakes = [];
    state.locked = false;
    state.current = generateMathPuzzle(state.difficulty);

    render();
    focusTypingIfNeeded();

    state.timerId = setInterval(() => {
      state.timeLeft -= 1;
      if (state.timeLeft <= 10 && state.timeLeft > 0) {
        sound.tick();
      }
      updateTimerDOM();
      if (state.timeLeft <= 0) {
        finishSession();
      }
    }, 1000);
  }

  function finishSession() {
    clearTimer();
    state.phase = 'finished';
    const total = state.correctCount + state.wrongCount;
    const elapsedSeconds = Math.max(1, state.duration - state.timeLeft);
    if (total > 0) {
      store.recordMathSession(state.score, state.correctCount, total, elapsedSeconds);
    }
    sound.win();
    if (total > 0) {
      showToast('تم تحديث إحصائياتك الحقيقية في الصفحة الرئيسية!');
    }
    render();
  }

  function updateTimerDOM() {
    const valEl = container.querySelector('#math-timer-val');
    const barEl = container.querySelector('#math-timer-bar');
    if (valEl) {
      valEl.textContent = `${state.timeLeft}s`;
      valEl.classList.toggle('urgent', state.timeLeft <= 10);
    }
    if (barEl) {
      const pct = Math.max(0, (state.timeLeft / state.duration) * 100);
      barEl.style.width = `${pct}%`;
      barEl.classList.toggle('warn', pct <= 40 && pct > 18);
      barEl.classList.toggle('danger', pct <= 18);
    }
  }

  function submitAnswer(chosenVal, btnEl = null) {
    if (state.phase !== 'playing' || state.locked) return;
    const num = Number(chosenVal);
    if (Number.isNaN(num)) return;

    const isCorrect = num === state.current.answer;
    const cardEl = container.querySelector('#math-card');

    if (isCorrect) {
      sound.correct();
      state.correctCount += 1;
      state.streak += 1;
      if (state.streak > state.bestStreak) state.bestStreak = state.streak;
      const mult = state.streak >= 8 ? 3 : state.streak >= 4 ? 2 : 1;
      state.score += 10 * mult;
      if (btnEl) btnEl.classList.add('correct');
      if (cardEl) cardEl.classList.add('feedback-flash');
    } else {
      sound.wrong();
      state.wrongCount += 1;
      state.streak = 0;
      state.mistakes.push({
        expr: state.current.plainExpr,
        yours: num,
        correct: state.current.answer,
      });
      if (btnEl) btnEl.classList.add('wrong');
      if (cardEl) cardEl.classList.add('shake-error');
    }

    state.locked = true;
    setTimeout(() => {
      if (state.phase !== 'playing') return;
      state.locked = false;
      state.current = generateMathPuzzle(state.difficulty);
      render();
      focusTypingIfNeeded();
    }, isCorrect ? 180 : 320);
  }

  function focusTypingIfNeeded() {
    if (state.phase === 'playing' && state.inputMode === 'typing') {
      const inp = container.querySelector('#math-type-input');
      if (inp) inp.focus();
    }
  }

  function onKeyDown(e) {
    if (state.phase !== 'playing') return;
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (state.inputMode === 'choices') {
      let idx = ['1', '2', '3', '4'].indexOf(e.key);
      if (idx === -1) idx = ['١', '٢', '٣', '٤'].indexOf(e.key);
      if (idx === -1) idx = ['Digit1', 'Digit2', 'Digit3', 'Digit4'].indexOf(e.code);
      if (idx === -1) idx = ['Numpad1', 'Numpad2', 'Numpad3', 'Numpad4'].indexOf(e.code);
      if (idx !== -1 && state.current?.options[idx] !== undefined) {
        const btn = container.querySelectorAll('.math-option-btn')[idx];
        submitAnswer(state.current.options[idx], btn);
      }
    }
  }

  window.addEventListener('keydown', onKeyDown);

  function render() {
    const totalAnswered = state.correctCount + state.wrongCount;
    const accuracy = totalAnswered > 0 ? Math.round((state.correctCount / totalAnswered) * 100) : 100;
    const mult = state.streak >= 8 ? 3 : state.streak >= 4 ? 2 : 1;
    const pct = Math.max(0, (state.timeLeft / state.duration) * 100);

    container.innerHTML = `
      <div class="game-header">
        <div class="game-title-group">
          <span class="tag tag-terracotta">تحدي الدقيقة · سرعة البديهة</span>
          <h1>سباق الألغاز الرياضية</h1>
          <p>اكسر الخمول الذهني بحل أكبر عدد من المسائل خلال وقت محدد بدون آلة حاسبة.</p>
        </div>

        <div class="game-controls-bar">
          <div class="segmented" role="group" aria-label="مستوى الصعوبة">
            <button data-diff="easy" class="${state.difficulty === 'easy' ? 'active' : ''}">سهل</button>
            <button data-diff="medium" class="${state.difficulty === 'medium' ? 'active' : ''}">متوسط</button>
            <button data-diff="hard" class="${state.difficulty === 'hard' ? 'active' : ''}">متقدم</button>
          </div>
          <div class="segmented" role="group" aria-label="المدة الزمنية">
            <button data-dur="30" class="${state.duration === 30 ? 'active' : ''}">30 ث</button>
            <button data-dur="60" class="${state.duration === 60 ? 'active' : ''}">60 ث</button>
            <button data-dur="90" class="${state.duration === 90 ? 'active' : ''}">90 ث</button>
          </div>
          <div class="segmented" role="group" aria-label="طريقة الإجابة">
            <button data-mode="choices" class="${state.inputMode === 'choices' ? 'active' : ''}">خيارات</button>
            <button data-mode="typing" class="${state.inputMode === 'typing' ? 'active' : ''}">كتابة</button>
          </div>
        </div>
      </div>

      <div class="math-arena">
        ${state.phase === 'ready' ? `
          <div class="card math-question-card">
            <span class="tag tag-emerald">أفضل نتيجة لك: ${store.state.stats.mathBestScore} نقطة</span>
            <h2 style="font-family:var(--font-display);font-size:1.7rem;margin:16px 0 8px;">جاهز لدقيقة تركيز كاملة؟</h2>
            <p style="color:var(--ink-muted);max-width:46ch;margin:0 auto 22px;">
              لديك <strong>${state.duration} ثانية</strong> لحل ألغاز رياضية متتالية (جمع، ضرب، أرقام مفقودة، ونسب ذهنية). كل ٤ إجابات متتالية تضاعف نقاطك!
            </p>
            <div style="display:flex;justify-content:center;gap:12px;flex-wrap:wrap;">
              <button id="btn-math-start" class="btn btn-primary btn-lg">ابدأ سباق الـ ${state.duration} ثانية</button>
            </div>
            <p style="font-size:0.8rem;color:var(--ink-subtle);margin-top:16px;">
              تلميح: في وضع الخيارات يمكنك استخدام أرقام لوحة المفاتيح (1 – 4) لسرعة مضاعفة.
            </p>
          </div>
        ` : ''}

        ${state.phase === 'playing' ? `
          <div class="hud-strip">
            <div class="hud-box">
              <span class="hud-label">الوقت المتبقي</span>
              <span id="math-timer-val" class="hud-value ${state.timeLeft <= 10 ? 'urgent' : ''}">${state.timeLeft}s</span>
            </div>
            <div class="hud-box">
              <span class="hud-label">النقاط</span>
              <span class="hud-value">${state.score}</span>
            </div>
            <div class="hud-box">
              <span class="hud-label">سلسلة صحيحة</span>
              <span class="hud-value">${state.streak} ${mult > 1 ? `<small style="font-size:0.85rem;color:var(--accent-terracotta);">×${mult}</small>` : ''}</span>
            </div>
            <div class="hud-box">
              <span class="hud-label">الدقة</span>
              <span class="hud-value">${accuracy}%</span>
            </div>
          </div>

          <div class="timer-bar-track">
            <div id="math-timer-bar" class="timer-bar-fill ${pct <= 18 ? 'danger' : pct <= 40 ? 'warn' : ''}" style="width:${pct}%"></div>
          </div>

          <div id="math-card" class="card math-question-card">
            <div class="math-badge-row">
              <span class="tag tag-cobalt">${state.current.badge}</span>
              <button id="btn-math-stop" class="btn btn-ghost btn-sm">إنهاء الجولة</button>
            </div>
            <div class="math-prompt-ar">${state.current.prompt}</div>
            <div class="math-expression">${state.current.expr}</div>

            ${state.inputMode === 'choices' ? `
              <div class="math-options-grid">
                ${state.current.options.map((opt, idx) => `
                  <button class="math-option-btn" data-opt="${opt}">
                    <span class="key-hint">${idx + 1}</span>
                    ${opt}
                  </button>
                `).join('')}
              </div>
            ` : `
              <form id="math-type-form" class="math-input-row">
                <input id="math-type-input" class="math-text-input" type="number" inputmode="numeric" autocomplete="off" placeholder="؟" required />
                <button type="submit" class="btn btn-primary btn-lg">تحقق</button>
              </form>
            `}
          </div>
        ` : ''}

        ${state.phase === 'finished' ? `
          <div class="card result-panel">
            <span class="tag tag-emerald">انتهى الوقت · أحسنت!</span>
            <h2>ملخص جولة الـ ${state.duration} ثانية</h2>
            <p style="color:var(--ink-muted);margin:0;">
              ${state.correctCount >= 18 ? 'سرعة استثنائية! ذهنك في قمة اليقظة.' : state.correctCount >= 10 ? 'أداء ممتاز ومتزن! جرب رفع الصعوبة في الجولة القادمة.' : 'بداية رائعة لتحفيز الحساب الذهني، جولة أخرى ستضاعف سرعتك.'}
            </p>

            <div class="result-stats-row">
              <div class="result-stat">
                <strong>${state.score}</strong>
                <span>إجمالي النقاط</span>
              </div>
              <div class="result-stat">
                <strong>${state.correctCount} / ${totalAnswered}</strong>
                <span>إجابات صحيحة (${accuracy}%)</span>
              </div>
              <div class="result-stat">
                <strong>${state.bestStreak}</strong>
                <span>أطول سلسلة متتالية</span>
              </div>
            </div>

            ${state.mistakes.length > 0 ? `
              <div style="text-align:right;background:var(--bg-paper);border:1.5px solid var(--border-soft);border-radius:var(--radius-md);padding:14px;margin-bottom:20px;">
                <strong style="display:block;margin-bottom:8px;font-size:0.9rem;">مراجعة سريعة للأخطاء (${state.mistakes.length}):</strong>
                <div style="display:flex;flex-direction:column;gap:6px;font-size:0.88rem;">
                  ${state.mistakes.slice(0, 5).map((m) => `
                    <div style="display:flex;justify-content:space-between;align-items:center;padding:5px 8px;background:var(--surface-card);border-radius:6px;">
                      <span class="mono">${m.expr}</span>
                      <span>إجابتك <strong style="color:var(--accent-terracotta);">${m.yours}</strong> ← الصحيح <strong style="color:var(--accent-emerald);">${m.correct}</strong></span>
                    </div>
                  `).join('')}
                </div>
              </div>
            ` : ''}

            <div style="display:flex;justify-content:center;gap:10px;flex-wrap:wrap;">
              <button id="btn-math-restart" class="btn btn-primary btn-lg">جولة جديدة الآن</button>
              <button data-nav="spot" class="btn">انتقل إلى أوجد الاختلاف ←</button>
            </div>
          </div>
        ` : ''}
      </div>
    `;

    // Bind controls
    container.querySelectorAll('[data-diff]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.difficulty = btn.dataset.diff;
        if (state.phase === 'playing') startSession();
        else render();
      });
    });

    container.querySelectorAll('[data-dur]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.duration = Number(btn.dataset.dur);
        state.timeLeft = state.duration;
        if (state.phase === 'playing') startSession();
        else render();
      });
    });

    container.querySelectorAll('[data-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.inputMode = btn.dataset.mode;
        render();
        focusTypingIfNeeded();
      });
    });

    const startBtn = container.querySelector('#btn-math-start');
    if (startBtn) startBtn.addEventListener('click', startSession);

    const restartBtn = container.querySelector('#btn-math-restart');
    if (restartBtn) restartBtn.addEventListener('click', startSession);

    const stopBtn = container.querySelector('#btn-math-stop');
    if (stopBtn) stopBtn.addEventListener('click', finishSession);

    container.querySelectorAll('.math-option-btn').forEach((btn) => {
      btn.addEventListener('click', () => submitAnswer(btn.dataset.opt, btn));
    });

    const form = container.querySelector('#math-type-form');
    if (form) {
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        const inp = container.querySelector('#math-type-input');
        if (inp && inp.value.trim() !== '') {
          submitAnswer(inp.value.trim());
        }
      });
    }
  }

  render();

  return () => {
    clearTimer();
    window.removeEventListener('keydown', onKeyDown);
  };
}
