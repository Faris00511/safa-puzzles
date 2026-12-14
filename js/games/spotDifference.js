import { sound } from '../sound.js';
import { store, showToast } from '../store.js';
import { SHAPE_PALETTE, SHAPE_TYPES, INNER_MARKS, renderGeometricSVG } from '../shapes.js';

function randItem(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function randOther(arr, current) {
  const filtered = arr.filter((x) => x !== current);
  return randItem(filtered);
}

const ROTATABLE_SHAPES = ['triangle', 'semicircle', 'arch'];

function makeRandomPiece() {
  const shape = randItem(SHAPE_TYPES);
  const colorObj = randItem(SHAPE_PALETTE);
  const rotation = ROTATABLE_SHAPES.includes(shape) ? randItem([0, 90, 180, 270]) : 0;
  const inner = randItem(INNER_MARKS);
  const hollow = Math.random() < 0.25;
  const cornerDot = Math.random() < 0.2;
  return {
    shape,
    color: colorObj.fill,
    rotation,
    inner,
    hollow,
    scale: 1,
    cornerDot,
  };
}

function mutatePiece(original, difficulty) {
  const copy = { ...original };
  const possibleMutations = ['color', 'shape', 'inner', 'hollow', 'cornerDot'];
  if (ROTATABLE_SHAPES.includes(original.shape)) {
    possibleMutations.push('rotation');
    if (difficulty !== 'easy') possibleMutations.push('rotation'); // subtle & fun
  }
  if (difficulty === 'hard') {
    possibleMutations.push('scale');
  }

  const kind = randItem(possibleMutations);
  let label = '';

  switch (kind) {
    case 'color': {
      const colors = SHAPE_PALETTE.map((c) => c.fill);
      copy.color = randOther(colors, original.color);
      label = 'تغيّر اللون';
      break;
    }
    case 'shape': {
      copy.shape = randOther(SHAPE_TYPES, original.shape);
      if (!ROTATABLE_SHAPES.includes(copy.shape)) copy.rotation = 0;
      label = 'اختلاف الشكل';
      break;
    }
    case 'rotation': {
      copy.rotation = (original.rotation + randItem([90, 180, 270])) % 360;
      label = 'دوران الشكل';
      break;
    }
    case 'inner': {
      copy.inner = randOther(INNER_MARKS, original.inner);
      label = 'الرمز الداخلي';
      break;
    }
    case 'hollow': {
      copy.hollow = !original.hollow;
      label = 'مفرّغ / ممتلئ';
      break;
    }
    case 'cornerDot': {
      copy.cornerDot = !original.cornerDot;
      label = 'نقطة الزاوية';
      break;
    }
    case 'scale': {
      copy.scale = 0.72;
      label = 'تغيّر الحجم';
      break;
    }
  }

  return { piece: copy, label };
}

function generateCompareBoard(difficulty) {
  const gridSize = difficulty === 'easy' ? 4 : difficulty === 'medium' ? 5 : 6;
  const diffCount = difficulty === 'easy' ? 4 : difficulty === 'medium' ? 6 : 7;
  const total = gridSize * gridSize;

  const boardA = Array.from({ length: total }, () => makeRandomPiece());
  const boardB = boardA.map((p) => ({ ...p }));

  // Pick distinct indices for differences
  const indices = new Set();
  while (indices.size < diffCount) {
    indices.add(Math.floor(Math.random() * total));
  }

  const diffs = [];
  for (const idx of indices) {
    const mutated = mutatePiece(boardA[idx], difficulty);
    boardB[idx] = mutated.piece;
    diffs.push({ index: idx, label: mutated.label, found: false });
  }

  return { gridSize, boardA, boardB, diffs };
}

function generateOddOneOut(difficulty) {
  const gridSize = difficulty === 'easy' ? 3 : difficulty === 'medium' ? 4 : 5;
  const total = gridSize * gridSize;
  const base = makeRandomPiece();
  // Ensure base is rotatable half the time for crisp visual scanning
  if (Math.random() < 0.5) {
    base.shape = randItem(ROTATABLE_SHAPES);
    base.rotation = randItem([0, 90, 180, 270]);
  }
  const oddIndex = Math.floor(Math.random() * total);
  const mutated = mutatePiece(base, difficulty);
  const cells = Array.from({ length: total }, (_, i) => (i === oddIndex ? mutated.piece : { ...base }));
  return { gridSize, cells, oddIndex, reason: mutated.label };
}

function formatClock(sec) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function mountSpotDifference(container) {
  const state = {
    mode: 'compare', // compare | odd
    difficulty: 'medium',
    puzzle: null,
    oddPuzzle: null,
    oddStreak: 0,
    elapsed: 0,
    mistakes: 0,
    hintsUsed: 0,
    hintIndex: null,
    completed: false,
    timerId: null,
  };

  function stopTimer() {
    if (state.timerId) {
      clearInterval(state.timerId);
      state.timerId = null;
    }
  }

  function startTimer() {
    stopTimer();
    state.elapsed = 0;
    state.timerId = setInterval(() => {
      if (state.completed) return;
      state.elapsed += 1;
      const el = container.querySelector('#spot-clock');
      if (el) el.textContent = formatClock(state.elapsed);
    }, 1000);
  }

  function newRound() {
    state.mistakes = 0;
    state.hintsUsed = 0;
    state.hintIndex = null;
    state.completed = false;
    if (state.mode === 'compare') {
      state.puzzle = generateCompareBoard(state.difficulty);
      startTimer();
    } else {
      stopTimer();
      state.oddPuzzle = generateOddOneOut(state.difficulty);
    }
    render();
  }

  function handleCompareTap(idx) {
    if (state.completed) return;
    const diff = state.puzzle.diffs.find((d) => d.index === idx);

    if (diff) {
      if (diff.found) return;
      diff.found = true;
      if (state.hintIndex === idx) state.hintIndex = null;
      sound.correct();

      const allFound = state.puzzle.diffs.every((d) => d.found);
      if (allFound) {
        state.completed = true;
        stopTimer();
        sound.win();
        store.recordSpotWin(state.elapsed);
        showToast(`أحسنت! اكتشفت جميع الاختلافات في ${formatClock(state.elapsed)}`);
      }
      render();
    } else {
      state.mistakes += 1;
      sound.wrong();
      container.querySelectorAll(`.spot-cell[data-idx="${idx}"]`).forEach((cell) => {
        cell.classList.remove('wrong-tap');
        void cell.offsetWidth;
        cell.classList.add('wrong-tap');
      });
      const mEl = container.querySelector('#spot-mistakes');
      if (mEl) mEl.textContent = String(state.mistakes);
    }
  }

  function handleOddTap(idx) {
    if (idx === state.oddPuzzle.oddIndex) {
      sound.correct();
      state.oddStreak += 1;
      if (state.oddStreak % 3 === 0) {
        store.recordSpotWin(12);
        showToast(`سلسلة ملاحظة قوية! ${state.oddStreak} جولات متتالية`);
      }
      const cells = container.querySelectorAll('.odd-cell');
      if (cells[idx]) cells[idx].classList.add('found');
      setTimeout(() => {
        state.oddPuzzle = generateOddOneOut(state.difficulty);
        render();
      }, 360);
    } else {
      sound.wrong();
      state.oddStreak = 0;
      state.mistakes += 1;
      const cells = container.querySelectorAll('.odd-cell');
      if (cells[idx]) {
        cells[idx].classList.remove('wrong-tap');
        void cells[idx].offsetWidth;
        cells[idx].classList.add('wrong-tap');
      }
      const sEl = container.querySelector('#odd-streak');
      if (sEl) sEl.textContent = '0';
    }
  }

  function triggerHint() {
    if (state.mode !== 'compare' || state.completed) return;
    const unfound = state.puzzle.diffs.find((d) => !d.found);
    if (!unfound) return;
    sound.click();
    state.hintsUsed += 1;
    state.hintIndex = unfound.index;
    render();
  }

  function render() {
    const isCompare = state.mode === 'compare';
    const foundCount = isCompare ? state.puzzle.diffs.filter((d) => d.found).length : 0;
    const totalDiffs = isCompare ? state.puzzle.diffs.length : 1;
    const svgSize = state.difficulty === 'hard' ? 48 : state.difficulty === 'medium' ? 56 : 64;

    container.innerHTML = `
      <div class="game-header">
        <div class="game-title-group">
          <span class="tag tag-ochre">دقة الملاحظة · التركيز البصري</span>
          <h1>أوجد الاختلاف بين الأشكال</h1>
          <p>${isCompare ? 'قارن بين اللوحتين واضغط على أي شكل مختلف (في اللون، الاتجاه، الرمز الداخلي، أو النوع).' : 'التقط الشكل الوحيد المختلف بين جميع الأشكال المتطابقة بأسرع ما يمكنك.'}</p>
        </div>

        <div class="game-controls-bar">
          <div class="segmented" role="group" aria-label="نوع التحدي">
            <button data-spot-mode="compare" class="${isCompare ? 'active' : ''}">مقارنة لوحتين</button>
            <button data-spot-mode="odd" class="${!isCompare ? 'active' : ''}">الشكل الدخيل</button>
          </div>
          <div class="segmented" role="group" aria-label="الصعوبة">
            <button data-spot-diff="easy" class="${state.difficulty === 'easy' ? 'active' : ''}">سهل</button>
            <button data-spot-diff="medium" class="${state.difficulty === 'medium' ? 'active' : ''}">متوسط</button>
            <button data-spot-diff="hard" class="${state.difficulty === 'hard' ? 'active' : ''}">خبير</button>
          </div>
          ${isCompare ? `<button id="btn-spot-hint" class="btn btn-sm" ${state.completed ? 'disabled' : ''}>تلميح</button>` : ''}
          <button id="btn-spot-new" class="btn btn-primary btn-sm">لوحة جديدة</button>
        </div>
      </div>

      ${isCompare ? `
        <div class="spot-layout">
          <div class="hud-strip">
            <div class="hud-box">
              <span class="hud-label">الاختلافات المكتشفة</span>
              <span class="hud-value">${foundCount} / ${totalDiffs}</span>
            </div>
            <div class="hud-box">
              <span class="hud-label">الوقت</span>
              <span id="spot-clock" class="hud-value">${formatClock(state.elapsed)}</span>
            </div>
            <div class="hud-box">
              <span class="hud-label">محاولات خاطئة</span>
              <span id="spot-mistakes" class="hud-value">${state.mistakes}</span>
            </div>
            <div class="hud-box">
              <span class="hud-label">جولات مكتملة</span>
              <span class="hud-value">${store.state.stats.spotRoundsCleared}</span>
            </div>
          </div>

          <div class="spot-progress-dots">
            ${state.puzzle.diffs.map((d, i) => `
              <span class="diff-pill ${d.found ? 'found' : ''}">
                ${d.found ? `✓ ${d.label}` : `اختلاف ${i + 1}`}
              </span>
            `).join('')}
          </div>

          ${state.completed ? `
            <div class="card result-panel" style="max-width:100%;margin:0;">
              <span class="tag tag-emerald">ملاحظة حادّة!</span>
              <h2>وجدت جميع الاختلافات الـ ${totalDiffs} في <span class="mono">${formatClock(state.elapsed)}</span></h2>
              <p style="color:var(--ink-muted);margin:0 0 18px;">
                أخطاء: ${state.mistakes} · تلميحات مستخدمة: ${state.hintsUsed}
              </p>
              <div style="display:flex;justify-content:center;gap:10px;flex-wrap:wrap;">
                <button id="btn-spot-next" class="btn btn-primary btn-lg">اللوحة التالية</button>
                <button data-nav="sudoku" class="btn">جرب تحدي السودوكو ←</button>
              </div>
            </div>
          ` : ''}

          <div class="spot-boards-grid">
            <div class="spot-board-card">
              <div class="spot-board-label">
                <span>اللوحة الأصلية (أ)</span>
                <span class="tag tag-cobalt">${state.puzzle.gridSize}×${state.puzzle.gridSize}</span>
              </div>
              <div class="spot-grid" style="grid-template-columns: repeat(${state.puzzle.gridSize}, 1fr);">
                ${state.puzzle.boardA.map((piece, idx) => {
                  const diff = state.puzzle.diffs.find((d) => d.index === idx);
                  const cls = [
                    'spot-cell',
                    diff?.found ? 'found' : '',
                    state.hintIndex === idx ? 'hinted' : '',
                  ].join(' ');
                  return `<button class="${cls}" data-idx="${idx}" aria-label="خلية ${idx + 1} لوحة أ">${renderGeometricSVG(piece, svgSize)}</button>`;
                }).join('')}
              </div>
            </div>

            <div class="spot-board-card">
              <div class="spot-board-label">
                <span>لوحة المقارنة (ب)</span>
                <span class="tag tag-ochre">${totalDiffs - foundCount} متبقي</span>
              </div>
              <div class="spot-grid" style="grid-template-columns: repeat(${state.puzzle.gridSize}, 1fr);">
                ${state.puzzle.boardB.map((piece, idx) => {
                  const diff = state.puzzle.diffs.find((d) => d.index === idx);
                  const cls = [
                    'spot-cell',
                    diff?.found ? 'found' : '',
                    state.hintIndex === idx ? 'hinted' : '',
                  ].join(' ');
                  return `<button class="${cls}" data-idx="${idx}" aria-label="خلية ${idx + 1} لوحة ب">${renderGeometricSVG(piece, svgSize)}</button>`;
                }).join('')}
              </div>
            </div>
          </div>
        </div>
      ` : `
        <div class="spot-layout" style="max-width:560px;margin:0 auto;">
          <div class="hud-strip">
            <div class="hud-box">
              <span class="hud-label">سلسلة النجاح</span>
              <span id="odd-streak" class="hud-value">${state.oddStreak}</span>
            </div>
            <div class="hud-box">
              <span class="hud-label">حجم الشبكة</span>
              <span class="hud-value">${state.oddPuzzle.gridSize}×${state.oddPuzzle.gridSize}</span>
            </div>
          </div>

          <div class="spot-board-card">
            <div class="spot-board-label">
              <span>اضغط على الشكل الوحيد المختلف</span>
              <span class="tag tag-ochre">تركيز فوري</span>
            </div>
            <div class="spot-grid" style="grid-template-columns: repeat(${state.oddPuzzle.gridSize}, 1fr);">
              ${state.oddPuzzle.cells.map((piece, idx) => `
                <button class="spot-cell odd-cell" data-odd-idx="${idx}" aria-label="شكل ${idx + 1}">
                  ${renderGeometricSVG(piece, 66)}
                </button>
              `).join('')}
            </div>
          </div>
        </div>
      `}
    `;

    // Bind events
    container.querySelectorAll('[data-spot-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.mode = btn.dataset.spotMode;
        sound.click();
        newRound();
      });
    });

    container.querySelectorAll('[data-spot-diff]').forEach((btn) => {
      btn.addEventListener('click', () => {
        state.difficulty = btn.dataset.spotDiff;
        sound.click();
        newRound();
      });
    });

    const newBtn = container.querySelector('#btn-spot-new');
    if (newBtn) newBtn.addEventListener('click', () => { sound.click(); newRound(); });

    const nextBtn = container.querySelector('#btn-spot-next');
    if (nextBtn) nextBtn.addEventListener('click', () => { sound.click(); newRound(); });

    const hintBtn = container.querySelector('#btn-spot-hint');
    if (hintBtn) hintBtn.addEventListener('click', triggerHint);

    container.querySelectorAll('.spot-cell[data-idx]').forEach((cell) => {
      cell.addEventListener('click', () => handleCompareTap(Number(cell.dataset.idx)));
    });

    container.querySelectorAll('.odd-cell[data-odd-idx]').forEach((cell) => {
      cell.addEventListener('click', () => handleOddTap(Number(cell.dataset.oddIdx)));
    });
  }

  newRound();

  return () => {
    stopTimer();
  };
}
