import { sound } from '../sound.js';
import { store, showToast } from '../store.js';

// =========================================================
// Sudoku Generator & Unique-Solution Verifier
// =========================================================
function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function isValidPlacement(board, row, col, num) {
  for (let i = 0; i < 9; i++) {
    if (board[row * 9 + i] === num) return false;
    if (board[i * 9 + col] === num) return false;
  }
  const br = Math.floor(row / 3) * 3;
  const bc = Math.floor(col / 3) * 3;
  for (let r = br; r < br + 3; r++) {
    for (let c = bc; c < bc + 3; c++) {
      if (board[r * 9 + c] === num) return false;
    }
  }
  return true;
}

function fillBoard(board) {
  const idx = board.indexOf(0);
  if (idx === -1) return true;
  const row = Math.floor(idx / 9);
  const col = idx % 9;
  const nums = shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9]);
  for (const num of nums) {
    if (isValidPlacement(board, row, col, num)) {
      board[idx] = num;
      if (fillBoard(board)) return true;
      board[idx] = 0;
    }
  }
  return false;
}

function countSolutions(board, limit = 2) {
  let bestIdx = -1;
  let bestCandidates = null;

  for (let i = 0; i < 81; i++) {
    if (board[i] !== 0) continue;
    const row = Math.floor(i / 9);
    const col = i % 9;
    const cands = [];
    for (let n = 1; n <= 9; n++) {
      if (isValidPlacement(board, row, col, n)) cands.push(n);
    }
    if (cands.length === 0) return 0;
    if (!bestCandidates || cands.length < bestCandidates.length) {
      bestIdx = i;
      bestCandidates = cands;
      if (cands.length === 1) break;
    }
  }

  if (bestIdx === -1) return 1;

  let count = 0;
  for (const n of bestCandidates) {
    board[bestIdx] = n;
    count += countSolutions(board, limit - count);
    board[bestIdx] = 0;
    if (count >= limit) return count;
  }
  return count;
}

function generateSudoku(difficulty) {
  const solution = new Array(81).fill(0);
  fillBoard(solution);

  const puzzle = [...solution];
  const targetBlanks = difficulty === 'easy' ? 36 : difficulty === 'medium' ? 46 : 53;
  const order = shuffle(Array.from({ length: 81 }, (_, i) => i));

  let removed = 0;
  for (const idx of order) {
    if (removed >= targetBlanks) break;
    const backup = puzzle[idx];
    puzzle[idx] = 0;
    const copy = [...puzzle];
    if (countSolutions(copy, 2) === 1) {
      removed++;
    } else {
      puzzle[idx] = backup;
    }
  }

  return { puzzle, solution };
}

function formatTime(sec) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function mountSudoku(container) {
  const saved = store.state.savedSudoku;
  const state = {
    difficulty: saved?.difficulty || 'easy',
    puzzle: saved?.puzzle || [],
    solution: saved?.solution || [],
    board: saved?.board || [],
    notes: saved?.notes || Array.from({ length: 81 }, () => []),
    selected: saved?.selected ?? 40,
    notesMode: false,
    checkMistakes: saved?.checkMistakes ?? false, // OFF by default per user preference
    highlightSame: saved?.highlightSame ?? true,  // ON by default, toggleable
    mistakes: saved?.mistakes || 0,
    hintsUsed: saved?.hintsUsed || 0,
    elapsed: saved?.elapsed || 0,
    history: [],
    completed: false,
    timerId: null,
  };

  function persist() {
    if (state.completed) return;
    store.saveSudokuProgress({
      difficulty: state.difficulty,
      puzzle: state.puzzle,
      solution: state.solution,
      board: state.board,
      notes: state.notes,
      selected: state.selected,
      checkMistakes: state.checkMistakes,
      highlightSame: state.highlightSame,
      mistakes: state.mistakes,
      hintsUsed: state.hintsUsed,
      elapsed: state.elapsed,
    });
  }

  function stopTimer() {
    if (state.timerId) {
      clearInterval(state.timerId);
      state.timerId = null;
    }
  }

  function startTimer() {
    stopTimer();
    state.timerId = setInterval(() => {
      if (state.completed) return;
      state.elapsed += 1;
      const el = container.querySelector('#sudoku-clock');
      if (el) el.textContent = formatTime(state.elapsed);
      if (state.elapsed % 5 === 0) persist();
    }, 1000);
  }

  function startNewGame(diff = state.difficulty) {
    state.difficulty = diff;
    const { puzzle, solution } = generateSudoku(diff);
    state.puzzle = puzzle;
    state.solution = solution;
    state.board = [...puzzle];
    state.notes = Array.from({ length: 81 }, () => []);
    state.selected = puzzle.indexOf(0);
    if (state.selected === -1) state.selected = 0;
    state.notesMode = false;
    state.mistakes = 0;
    state.hintsUsed = 0;
    state.elapsed = 0;
    state.history = [];
    state.completed = false;
    persist();
    startTimer();
    render();
  }

  function pushHistory() {
    state.history.push({
      board: [...state.board],
      notes: state.notes.map((n) => [...n]),
    });
    if (state.history.length > 40) state.history.shift();
  }

  function clearPeerNotes(idx, num) {
    const row = Math.floor(idx / 9);
    const col = idx % 9;
    const br = Math.floor(row / 3) * 3;
    const bc = Math.floor(col / 3) * 3;
    for (let i = 0; i < 81; i++) {
      const r = Math.floor(i / 9);
      const c = i % 9;
      const inBox = r >= br && r < br + 3 && c >= bc && c < bc + 3;
      if (r === row || c === col || inBox) {
        state.notes[i] = state.notes[i].filter((n) => n !== num);
      }
    }
  }

  function checkCompletion() {
    for (let i = 0; i < 81; i++) {
      if (state.board[i] !== state.solution[i]) return false;
    }
    return true;
  }

  function enterDigit(num) {
    if (state.completed) return;
    const idx = state.selected;
    if (idx < 0 || idx >= 81) return;
    if (state.puzzle[idx] !== 0) {
      sound.click();
      return;
    }

    pushHistory();

    if (state.notesMode) {
      sound.click();
      if (state.board[idx] !== 0) state.board[idx] = 0;
      const list = state.notes[idx];
      if (list.includes(num)) {
        state.notes[idx] = list.filter((n) => n !== num);
      } else {
        state.notes[idx] = [...list, num].sort((a, b) => a - b);
      }
      persist();
      render();
      return;
    }

    state.board[idx] = num;
    state.notes[idx] = [];
    clearPeerNotes(idx, num);

    const isRight = num === state.solution[idx];

    if (checkCompletion()) {
      state.completed = true;
      stopTimer();
      sound.win();
      store.recordSudokuWin(state.difficulty, state.elapsed);
      showToast('إنجاز رائع! أكملت شبكة السودوكو بنجاح');
    } else if (state.checkMistakes) {
      if (isRight) {
        sound.correct();
      } else {
        state.mistakes += 1;
        sound.wrong();
      }
      persist();
    } else {
      // Silent neutral feedback when mistake checking is OFF
      sound.click();
      persist();
    }

    render();
  }

  function eraseCell() {
    if (state.completed) return;
    const idx = state.selected;
    if (state.puzzle[idx] !== 0) return;
    if (state.board[idx] === 0 && state.notes[idx].length === 0) return;
    pushHistory();
    state.board[idx] = 0;
    state.notes[idx] = [];
    sound.click();
    persist();
    render();
  }

  function undo() {
    if (state.completed || state.history.length === 0) return;
    const prev = state.history.pop();
    state.board = prev.board;
    state.notes = prev.notes;
    sound.click();
    persist();
    render();
  }

  function giveHint() {
    if (state.completed) return;
    let target = state.selected;
    if (state.board[target] === state.solution[target]) {
      target = state.board.findIndex((v, i) => v !== state.solution[i]);
    }
    if (target === -1) return;

    pushHistory();
    state.selected = target;
    const ans = state.solution[target];
    state.board[target] = ans;
    state.notes[target] = [];
    state.hintsUsed += 1;
    clearPeerNotes(target, ans);
    sound.correct();

    if (checkCompletion()) {
      state.completed = true;
      stopTimer();
      sound.win();
      store.recordSudokuWin(state.difficulty, state.elapsed);
      showToast('أكملت شبكة السودوكو!');
    } else {
      persist();
    }
    render();
  }

  function toggleMistakeCheck() {
    state.checkMistakes = !state.checkMistakes;
    sound.click();
    persist();
    render();
  }

  function toggleHighlightSame() {
    state.highlightSame = !state.highlightSame;
    sound.click();
    persist();
    render();
  }

  function parseKeyDigit(e) {
    if (e.metaKey || e.ctrlKey || e.altKey) return null;
    const k = e.key || '';
    if (k >= '1' && k <= '9') return Number(k);
    const arabicDigits = '٠١٢٣٤٥٦٧٨٩';
    const persianDigits = '۰۱۲۳۴۵۶۷۸۹';
    const arIdx = arabicDigits.indexOf(k);
    if (arIdx >= 1 && arIdx <= 9) return arIdx;
    const faIdx = persianDigits.indexOf(k);
    if (faIdx >= 1 && faIdx <= 9) return faIdx;

    const code = e.code || '';
    if (/^Digit[1-9]$/.test(code)) return Number(code.slice(5));
    if (/^Numpad[1-9]$/.test(code)) return Number(code.slice(6));
    return null;
  }

  function onKeyDown(e) {
    if (state.completed) return;
    if (e.target && ['INPUT', 'TEXTAREA'].includes(e.target.tagName)) return;

    const digit = parseKeyDigit(e);
    if (digit !== null) {
      e.preventDefault();
      enterDigit(digit);
      return;
    }
    if (
      e.key === 'Backspace' ||
      e.key === 'Delete' ||
      e.key === '0' ||
      e.key === '٠' ||
      e.key === '۰' ||
      (!e.metaKey && !e.ctrlKey && (e.code === 'Digit0' || e.code === 'Numpad0'))
    ) {
      e.preventDefault();
      eraseCell();
      return;
    }
    if (!e.metaKey && !e.ctrlKey && (e.key.toLowerCase() === 'n' || e.code === 'KeyN')) {
      e.preventDefault();
      state.notesMode = !state.notesMode;
      sound.click();
      render();
      return;
    }
    if ((e.ctrlKey || e.metaKey) && (e.key.toLowerCase() === 'z' || e.code === 'KeyZ')) {
      e.preventDefault();
      undo();
      return;
    }

    const row = Math.floor(state.selected / 9);
    const col = state.selected % 9;
    if (e.key === 'ArrowUp') { e.preventDefault(); state.selected = ((row + 8) % 9) * 9 + col; render(); }
    else if (e.key === 'ArrowDown') { e.preventDefault(); state.selected = ((row + 1) % 9) * 9 + col; render(); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); state.selected = row * 9 + ((col + 8) % 9); render(); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); state.selected = row * 9 + ((col + 1) % 9); render(); }
  }

  window.addEventListener('keydown', onKeyDown);

  function render() {
    const selRow = Math.floor(state.selected / 9);
    const selCol = state.selected % 9;
    const selBoxR = Math.floor(selRow / 3);
    const selBoxC = Math.floor(selCol / 3);
    const selVal = state.board[state.selected];
    const emptyLeft = state.board.filter((v) => v === 0).length;
    const fullButWrong = !state.completed && emptyLeft === 0;

    container.innerHTML = `
      <div class="game-header">
        <div class="game-title-group">
          <span class="tag tag-emerald">التركيز العميق · المنطق الاستنتاجي</span>
          <h1>سودوكو الكلاسيكية</h1>
          <p>املأ كل صف وعمود ومربع ٣×٣ بالأرقام من ١ إلى ٩ بدون تكرار باستخدام لوحة المفاتيح.</p>
        </div>

        <div class="game-controls-bar">
          <div class="segmented" role="group" aria-label="مستوى السودوكو">
            <button data-sud-diff="easy" class="${state.difficulty === 'easy' ? 'active' : ''}">سهل</button>
            <button data-sud-diff="medium" class="${state.difficulty === 'medium' ? 'active' : ''}">متوسط</button>
            <button data-sud-diff="hard" class="${state.difficulty === 'hard' ? 'active' : ''}">خبير</button>
          </div>
          <button id="btn-sud-new" class="btn btn-primary btn-sm">شبكة جديدة</button>
        </div>
      </div>

      ${state.completed ? `
        <div class="card result-panel" style="margin-bottom:24px;">
          <span class="tag tag-emerald">أكملت السودوكو!</span>
          <h2>تركيز مذهل · الوقت <span class="mono">${formatTime(state.elapsed)}</span></h2>
          <div class="result-stats-row">
            <div class="result-stat">
              <strong>${state.difficulty === 'easy' ? 'سهل' : state.difficulty === 'medium' ? 'متوسط' : 'خبير'}</strong>
              <span>المستوى</span>
            </div>
            <div class="result-stat">
              <strong>${state.hintsUsed}</strong>
              <span>التلميحات</span>
            </div>
            <div class="result-stat">
              <strong>${store.state.stats.sudokuSolved}</strong>
              <span>إجمالي الشبكات المحلولة</span>
            </div>
          </div>
          <div style="display:flex;justify-content:center;gap:10px;flex-wrap:wrap;">
            <button id="btn-sud-play-again" class="btn btn-primary btn-lg">العب شبكة جديدة</button>
            <button data-nav="clever" class="btn">انتقل إلى منطق كليفر ←</button>
          </div>
        </div>
      ` : ''}

      <div class="sudoku-layout">
        <div class="sudoku-board-wrap">
          <div class="sudoku-grid" role="grid" aria-label="لوحة سودوكو">
            ${state.board.map((val, idx) => {
              const r = Math.floor(idx / 9);
              const c = idx % 9;
              const isGiven = state.puzzle[idx] !== 0;
              const isSelected = idx === state.selected;
              const isPeer = !isSelected && (r === selRow || c === selCol || (Math.floor(r / 3) === selBoxR && Math.floor(c / 3) === selBoxC));
              const isSame = state.highlightSame && !isSelected && selVal !== 0 && val === selVal;
              // Only highlight conflicts when checkMistakes is explicitly enabled
              const isConflict = state.checkMistakes && val !== 0 && !isGiven && val !== state.solution[idx];

              const classes = [
                'sudoku-cell',
                isGiven ? 'given' : '',
                isPeer ? 'peer' : '',
                isSame ? 'same-num' : '',
                isSelected ? 'selected' : '',
                isConflict ? 'conflict' : '',
              ].filter(Boolean).join(' ');

              let inner = '';
              if (val !== 0) {
                inner = String(val);
              } else if (state.notes[idx].length > 0) {
                inner = `<div class="sudoku-notes">${[1,2,3,4,5,6,7,8,9].map((n) => `<span>${state.notes[idx].includes(n) ? n : ''}</span>`).join('')}</div>`;
              }

              return `<button class="${classes}" data-cell="${idx}" data-row="${r}" data-col="${c}" aria-label="صف ${r + 1} عمود ${c + 1} قيمة ${val || 'فارغ'}">${inner}</button>`;
            }).join('')}
          </div>
        </div>

        <aside class="sudoku-side">
          <div class="sudoku-compact-hud">
            <div class="hud-box hud-box-compact">
              <span class="hud-label">الوقت</span>
              <span id="sudoku-clock" class="hud-value">${formatTime(state.elapsed)}</span>
            </div>
            <div class="hud-box hud-box-compact">
              <span class="hud-label">خانات فارغة</span>
              <span class="hud-value">${emptyLeft}</span>
            </div>
            ${state.checkMistakes ? `
              <div class="hud-box hud-box-compact" style="grid-column: span 2;">
                <span class="hud-label">الأخطاء المرصودة</span>
                <span class="hud-value" style="${state.mistakes > 0 ? 'color:var(--accent-terracotta);' : ''}">${state.mistakes}</span>
              </div>
            ` : ''}
          </div>

          <button id="sud-toggle-mistakes" class="sudoku-mistake-toggle ${state.checkMistakes ? 'on' : ''}">
            <span>كشف الأخطاء</span>
            <span class="toggle-pill">${state.checkMistakes ? 'مفعّل' : 'متوقف'}</span>
          </button>

          <button id="sud-toggle-same" class="sudoku-mistake-toggle ${state.highlightSame ? 'on-ochre' : ''}">
            <span>تمييز الرقم المتشابه</span>
            <span class="toggle-pill">${state.highlightSame ? 'مفعّل' : 'متوقف'}</span>
          </button>

          <div class="sudoku-mobile-numpad" aria-label="أرقام اللمس للجوال">
            ${[1,2,3,4,5,6,7,8,9].map((n) => `<button class="mobile-num-btn" data-mobile-num="${n}">${n}</button>`).join('')}
          </div>

          <div class="sudoku-tools-grid">
            <button id="sud-undo" class="sudoku-tool-btn" ${state.history.length === 0 ? 'disabled' : ''}>
              <span>↶</span>
              <span>تراجع</span>
            </button>
            <button id="sud-erase" class="sudoku-tool-btn">
              <span>⌫</span>
              <span>مسح</span>
            </button>
            <button id="sud-notes" class="sudoku-tool-btn ${state.notesMode ? 'active' : ''}">
              <span>✎</span>
              <span>ملاحظات ${state.notesMode ? '✓' : ''}</span>
            </button>
            <button id="sud-hint" class="sudoku-tool-btn">
              <span>✦</span>
              <span>تلميح</span>
            </button>
          </div>

          ${fullButWrong ? `
            <div class="card-flat" style="padding:11px 13px;font-size:0.82rem;border-color:var(--accent-ochre);background:var(--accent-ochre-soft);">
              اكتملت الخانات لكن يوجد رقم متعارض — راجع اللوحة أو فعّل <strong>كشف الأخطاء</strong> لمعرفته.
            </div>
          ` : ''}

          <div class="card-flat" style="padding:12px 14px;font-size:0.8rem;color:var(--ink-muted);line-height:1.6;">
            <strong style="color:var(--ink);display:block;margin-bottom:4px;">التحكم بالكيبورد:</strong>
            • الأرقام <span class="mono">1-9</span> للكتابة<br/>
            • الأسهم للتنقل بين الخانات<br/>
            • <span class="mono">N</span> للملاحظات · <span class="mono">Backspace</span> للمسح
          </div>
        </aside>
      </div>
    `;

    // Bind events
    container.querySelectorAll('[data-sud-diff]').forEach((btn) => {
      btn.addEventListener('click', () => {
        sound.click();
        startNewGame(btn.dataset.sudDiff);
      });
    });

    const newBtn = container.querySelector('#btn-sud-new');
    if (newBtn) newBtn.addEventListener('click', () => { sound.click(); startNewGame(state.difficulty); });

    const againBtn = container.querySelector('#btn-sud-play-again');
    if (againBtn) againBtn.addEventListener('click', () => { sound.click(); startNewGame(state.difficulty); });

    container.querySelectorAll('.sudoku-cell').forEach((cell) => {
      cell.addEventListener('click', () => {
        state.selected = Number(cell.dataset.cell);
        sound.click();
        render();
      });
    });

    container.querySelectorAll('.mobile-num-btn').forEach((btn) => {
      btn.addEventListener('click', () => enterDigit(Number(btn.dataset.mobileNum)));
    });

    container.querySelector('#sud-toggle-mistakes')?.addEventListener('click', toggleMistakeCheck);
    container.querySelector('#sud-toggle-same')?.addEventListener('click', toggleHighlightSame);
    container.querySelector('#sud-undo')?.addEventListener('click', undo);
    container.querySelector('#sud-erase')?.addEventListener('click', eraseCell);
    container.querySelector('#sud-notes')?.addEventListener('click', () => {
      state.notesMode = !state.notesMode;
      sound.click();
      render();
    });
    container.querySelector('#sud-hint')?.addEventListener('click', giveHint);
  }

  // Initialize from saved or generate fresh
  if (state.board.length === 81 && state.solution.length === 81) {
    startTimer();
    render();
  } else {
    startNewGame('easy');
  }

  return () => {
    stopTimer();
    window.removeEventListener('keydown', onKeyDown);
  };
}
