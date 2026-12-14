import { sound } from '../sound.js';
import { store } from '../store.js';
import { SHAPE_PALETTE, renderGeometricSVG } from '../shapes.js';

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function randInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function pieceKey(p) {
  return `${p.shape}|${p.color}|${p.rotation}|${p.inner}|${p.hollow}`;
}

// 1. 3x3 Raven's / Clever Visual Matrix Puzzle
function generateMatrixPuzzle() {
  const ruleType = randInt(0, 2);
  const colors = shuffle(SHAPE_PALETTE.map((c) => c.fill)).slice(0, 3);
  const shapes = shuffle(['circle', 'square', 'triangle', 'diamond', 'hexagon', 'cross']).slice(0, 3);
  const inners = shuffle(['none', 'dot', 'ring', 'slash']).slice(0, 3);

  const cells = [];
  let explanation = '';

  if (ruleType === 0) {
    // Latin square: each row contains all 3 shapes AND all 3 colors shifted
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        cells.push({
          shape: shapes[(r + c) % 3],
          color: colors[(r + 2 * c) % 3],
          rotation: 0,
          inner: inners[r],
          hollow: false,
          scale: 1,
          cornerDot: false,
        });
      }
    }
    explanation = 'كل صف يحتوي على الأشكال الثلاثة والألوان الثلاثة دون تكرار، مع ثبات الرمز الداخلي لكل صف.';
  } else if (ruleType === 1) {
    // Progressive 90-degree clockwise rotation across columns + distinct shape per row
    const rotShapes = shuffle(['triangle', 'semicircle', 'arch']);
    const startRot = randInt(0, 3) * 90;
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        cells.push({
          shape: rotShapes[r],
          color: colors[c],
          rotation: (startRot + c * 90 + r * 90) % 360,
          inner: c === 1 ? 'dot' : 'none',
          hollow: r === 2,
          scale: 1,
          cornerDot: false,
        });
      }
    }
    explanation = 'في كل خطوة أفقية يدور الشكل ٩٠ درجة باتجاه عقارب الساعة، ولكل عمود لون ثابت ولكل صف نمط تعبئة ثابت.';
  } else {
    // Column dictates shape, Row dictates color, Diagonal dictates hollow
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) {
        cells.push({
          shape: shapes[c],
          color: colors[r],
          rotation: 0,
          inner: inners[(r + c) % 3],
          hollow: r === c,
          scale: 1,
          cornerDot: false,
        });
      }
    }
    explanation = 'كل عمود يحدد الشكل، وكل صف يحدد اللون، بينما الخانات على القطر الرئيسي تكون مفرّغة.';
  }

  const answer = cells[8];
  const distractors = [];
  const used = new Set([pieceKey(answer)]);

  const mutations = [
    { ...answer, color: colors.find((c) => c !== answer.color) },
    { ...answer, shape: shapes.find((s) => s !== answer.shape) || 'diamond' },
    { ...answer, hollow: !answer.hollow },
    { ...answer, rotation: (answer.rotation + 90) % 360 },
    { ...answer, inner: inners.find((i) => i !== answer.inner) || 'ring' },
    { ...answer, rotation: (answer.rotation + 180) % 360, color: colors.find((c) => c !== answer.color) },
  ];

  for (const m of shuffle(mutations)) {
    const k = pieceKey(m);
    if (!used.has(k)) {
      used.add(k);
      distractors.push(m);
      if (distractors.length === 3) break;
    }
  }

  const options = shuffle([answer, ...distractors]);
  const correctIndex = options.findIndex((o) => pieceKey(o) === pieceKey(answer));

  return {
    type: 'matrix',
    badge: 'مصفوفة الأشكال · كليفر',
    prompt: 'اكتشف القاعدة المنطقية في المصفوفة واختر الشكل الذي يُكمل علامة الاستفهام:',
    cells: cells.slice(0, 8),
    options,
    correctIndex,
    explanation,
  };
}

// 2. Number Sequence IQ Puzzle
function generateSequencePuzzle() {
  const pattern = randInt(0, 4);
  let seq = [];
  let answer = 0;
  let explanation = '';

  if (pattern === 0) {
    // Increasing step: +d, +(d+k), +(d+2k)...
    let cur = randInt(2, 12);
    let step = randInt(2, 5);
    const inc = randInt(2, 4);
    seq.push(cur);
    for (let i = 0; i < 4; i++) {
      cur += step;
      seq.push(cur);
      step += inc;
    }
    answer = cur + step;
    explanation = `الفرق بين كل رقمين يزيد بمقدار ${inc} في كل خطوة (الزيادة التالية +${step}).`;
  } else if (pattern === 1) {
    // Double + offset
    let cur = randInt(2, 6);
    const offset = randInt(1, 3);
    seq.push(cur);
    for (let i = 0; i < 4; i++) {
      cur = cur * 2 + offset;
      seq.push(cur);
    }
    answer = cur * 2 + offset;
    explanation = `كل رقم يساوي ضعف الرقم السابق مضافاً إليه ${offset}.`;
  } else if (pattern === 2) {
    // Alternating +a, -b
    let cur = randInt(12, 28);
    const up = randInt(6, 12);
    const down = randInt(2, 5);
    seq.push(cur);
    for (let i = 0; i < 4; i++) {
      cur += i % 2 === 0 ? up : -down;
      seq.push(cur);
    }
    answer = cur + up;
    explanation = `نمط متناوب: نجمع ${up} ثم نطرح ${down} بالتناوب.`;
  } else if (pattern === 3) {
    // Fibonacci-style sum of previous two
    const a = randInt(2, 6);
    const b = randInt(3, 8);
    seq = [a, b];
    for (let i = 0; i < 3; i++) {
      seq.push(seq[seq.length - 1] + seq[seq.length - 2]);
    }
    answer = seq[seq.length - 1] + seq[seq.length - 2];
    explanation = 'كل رقم هو مجموع الرقمين السابقين له مباشرة (متتالية فيبوناتشي).';
  } else {
    // Squares + offset
    const offset = randInt(1, 5);
    const start = randInt(2, 5);
    for (let i = 0; i < 5; i++) {
      const n = start + i;
      seq.push(n * n + offset);
    }
    const nextN = start + 5;
    answer = nextN * nextN + offset;
    explanation = `مربعات الأعداد المتتالية مضافاً لكل منها ${offset} (${nextN}² + ${offset} = ${answer}).`;
  }

  const optSet = new Set([answer]);
  const deltas = [-6, -4, -3, -2, -1, 1, 2, 3, 4, 6, 8, -8];
  while (optSet.size < 4) {
    const cand = answer + deltas[randInt(0, deltas.length - 1)];
    if (cand > 0) optSet.add(cand);
  }
  const options = shuffle([...optSet]);

  return {
    type: 'sequence',
    badge: 'متتالية منطقية',
    prompt: 'ما الرقم الذي يجب أن يحل مكان علامة الاستفهام في التسلسل التالي؟',
    seq,
    options,
    correctIndex: options.indexOf(answer),
    explanation,
  };
}

// 3. Visual Analogy (A -> B :: C -> ?)
function generateAnalogyPuzzle() {
  const colors = shuffle(SHAPE_PALETTE.map((c) => c.fill));
  const shapes = shuffle(['triangle', 'semicircle', 'arch']);
  const a = {
    shape: shapes[0],
    color: colors[0],
    rotation: 0,
    inner: 'none',
    hollow: false,
    scale: 1,
    cornerDot: false,
  };
  const c = {
    shape: shapes[1],
    color: colors[1],
    rotation: 90,
    inner: 'none',
    hollow: false,
    scale: 1,
    cornerDot: false,
  };

  const rule = randInt(0, 2);
  let b, answer, explanation;
  if (rule === 0) {
    b = { ...a, rotation: 180, hollow: true };
    answer = { ...c, rotation: 270, hollow: true };
    explanation = 'التحول يقلب الشكل ١٨٠ درجة ويحوّله من ممتلئ إلى مفرّغ.';
  } else if (rule === 1) {
    b = { ...a, rotation: 90, inner: 'dot' };
    answer = { ...c, rotation: 180, inner: 'dot' };
    explanation = 'التحول يدير الشكل ٩٠ درجة باتجاه عقارب الساعة ويضيف نقطة في المركز.';
  } else {
    b = { ...a, hollow: true, cornerDot: true };
    answer = { ...c, hollow: true, cornerDot: true };
    explanation = 'التحول يفرّغ الشكل من الداخل ويضيف نقطة حمراء في الزاوية.';
  }

  const distractors = [
    { ...answer, hollow: !answer.hollow },
    { ...answer, rotation: (answer.rotation + 90) % 360 },
    { ...answer, color: colors[2] },
  ];
  const options = shuffle([answer, ...distractors]);
  const correctIndex = options.findIndex((o) => pieceKey(o) === pieceKey(answer));

  return {
    type: 'analogy',
    badge: 'قياس بصري · منطق',
    prompt: 'بنفس العلاقة التي تحوّل بها الشكل الأول إلى الثاني، كيف يتحوّل الشكل الثالث؟',
    a, b, c,
    options,
    correctIndex,
    explanation,
  };
}

function nextCleverPuzzle(filter) {
  if (filter === 'matrix') return generateMatrixPuzzle();
  if (filter === 'sequence') return generateSequencePuzzle();
  if (filter === 'analogy') return generateAnalogyPuzzle();
  const r = Math.random();
  if (r < 0.45) return generateMatrixPuzzle();
  if (r < 0.78) return generateSequencePuzzle();
  return generateAnalogyPuzzle();
}

export function mountPatternLogic(container) {
  const state = {
    filter: 'all', // all | matrix | sequence | analogy
    puzzle: nextCleverPuzzle('all'),
    selectedIdx: null,
    streak: 0,
    solvedSession: 0,
  };

  function choose(idx) {
    if (state.selectedIdx !== null) return;
    state.selectedIdx = idx;
    if (idx === state.puzzle.correctIndex) {
      sound.correct();
      state.streak += 1;
      state.solvedSession += 1;
      store.recordCleverAttempt(true);
    } else {
      sound.wrong();
      state.streak = 0;
      store.recordCleverAttempt(false);
    }
    render();
  }

  function loadNext() {
    sound.click();
    state.selectedIdx = null;
    state.puzzle = nextCleverPuzzle(state.filter);
    render();
  }

  function render() {
    const p = state.puzzle;
    const answered = state.selectedIdx !== null;
    const wasCorrect = state.selectedIdx === p.correctIndex;

    container.innerHTML = `
      <div class="game-header">
        <div class="game-title-group">
          <span class="tag tag-cobalt">بأسلوب كليفر · ذكاء بصري ومنطقي</span>
          <h1>ألغاز كليفر للأنماط والمنطق</h1>
          <p>مصفوفات أشكال، متتاليات عددية، وقياسات بصرية مع شرح فوري للقاعدة المنطقية بعد كل لغز.</p>
        </div>

        <div class="game-controls-bar">
          <div class="segmented" role="group" aria-label="نوع اللغز">
            <button data-clv-filter="all" class="${state.filter === 'all' ? 'active' : ''}">منوّع</button>
            <button data-clv-filter="matrix" class="${state.filter === 'matrix' ? 'active' : ''}">مصفوفات ٣×٣</button>
            <button data-clv-filter="sequence" class="${state.filter === 'sequence' ? 'active' : ''}">متتاليات</button>
            <button data-clv-filter="analogy" class="${state.filter === 'analogy' ? 'active' : ''}">قياس بصري</button>
          </div>
        </div>
      </div>

      <div class="clever-stage">
        <div class="hud-strip" style="margin-bottom:0;">
          <div class="hud-box">
            <span class="hud-label">سلسلة ذكية</span>
            <span class="hud-value">${state.streak}</span>
          </div>
          <div class="hud-box">
            <span class="hud-label">حلول هذه الجلسة</span>
            <span class="hud-value">${state.solvedSession}</span>
          </div>
          <div class="hud-box">
            <span class="hud-label">إجمالي الألغاز المحلولة</span>
            <span class="hud-value">${store.state.stats.cleverSolved}</span>
          </div>
        </div>

        <div class="card clever-puzzle-box">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
            <span class="tag tag-cobalt">${p.badge}</span>
            <button id="btn-clv-skip" class="btn btn-ghost btn-sm">تخطي اللغز</button>
          </div>
          <p style="font-size:1.05rem;font-weight:600;margin:0 0 12px;">${p.prompt}</p>

          ${p.type === 'matrix' ? `
            <div class="matrix-3x3">
              ${p.cells.map((cell) => `<div class="matrix-cell">${renderGeometricSVG(cell, 72)}</div>`).join('')}
              <div class="matrix-cell missing">
                ${answered ? renderGeometricSVG(p.options[p.correctIndex], 72) : '?'}
              </div>
            </div>
          ` : ''}

          ${p.type === 'sequence' ? `
            <div class="sequence-row">
              ${p.seq.map((num) => `<div class="seq-chip">${num}</div>`).join('')}
              <div class="seq-chip missing">${answered ? p.options[p.correctIndex] : '?'}</div>
            </div>
          ` : ''}

          ${p.type === 'analogy' ? `
            <div class="sequence-row" style="gap:14px;">
              <div class="matrix-cell" style="width:94px;">${renderGeometricSVG(p.a, 70)}</div>
              <span style="font-size:1.5rem;font-weight:700;">→</span>
              <div class="matrix-cell" style="width:94px;">${renderGeometricSVG(p.b, 70)}</div>
              <span style="font-size:1.2rem;color:var(--ink-muted);margin:0 6px;">::</span>
              <div class="matrix-cell" style="width:94px;">${renderGeometricSVG(p.c, 70)}</div>
              <span style="font-size:1.5rem;font-weight:700;">→</span>
              <div class="matrix-cell missing" style="width:94px;">
                ${answered ? renderGeometricSVG(p.options[p.correctIndex], 70) : '?'}
              </div>
            </div>
          ` : ''}

          <div class="clever-choices">
            ${p.options.map((opt, idx) => {
              let cls = 'clever-choice-btn';
              if (answered) {
                if (idx === p.correctIndex) cls += ' correct';
                else if (idx === state.selectedIdx) cls += ' wrong';
              }
              return `
                <button class="${cls}" data-clv-opt="${idx}" ${answered ? 'disabled' : ''}>
                  ${p.type === 'sequence' ? opt : renderGeometricSVG(opt, 66)}
                </button>
              `;
            }).join('')}
          </div>

          ${answered ? `
            <div class="explanation-box">
              <div>
                <strong style="color:${wasCorrect ? 'var(--accent-emerald)' : 'var(--accent-terracotta)'};display:block;margin-bottom:4px;">
                  ${wasCorrect ? '✓ إجابة دقيقة!' : '✗ ليست هذه — إليك القاعدة:'}
                </strong>
                <span style="font-size:0.92rem;color:var(--ink-muted);">${p.explanation}</span>
              </div>
              <button id="btn-clv-next" class="btn btn-primary" style="flex-shrink:0;">اللغز التالي ←</button>
            </div>
          ` : ''}
        </div>
      </div>
    `;

    container.querySelectorAll('[data-clv-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.filter = btn.dataset.clvFilter;
        loadNext();
      });
    });

    container.querySelectorAll('[data-clv-opt]').forEach((btn) => {
      btn.addEventListener('click', () => choose(Number(btn.dataset.clvOpt)));
    });

    container.querySelector('#btn-clv-next')?.addEventListener('click', loadNext);
    container.querySelector('#btn-clv-skip')?.addEventListener('click', loadNext);
  }

  render();
  return () => {};
}
