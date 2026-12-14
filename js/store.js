// Persistent local state for Safaa Brain Studio
const STORAGE_KEY = 'safaa_brain_studio_v1';

function todayKey() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function yesterdayKey() {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

const DEFAULT_STATE = {
  version: 2,
  theme: 'light',
  sound: true,
  streak: 0,
  lastActiveDate: null,
  daily: {
    date: todayKey(),
    mathDone: false,
    spotDone: false,
    sudokuDone: false,
    cleverDone: false,
    memoryDone: false,
  },
  stats: {
    mathBestScore: 0,
    mathSessions: 0,
    mathTotalCorrect: 0,
    mathTotalAnswered: 0,
    mathTotalSeconds: 0,
    mathBestPerMin: 0,
    spotRoundsCleared: 0,
    spotBestSeconds: null,
    sudokuSolved: 0,
    sudokuBestSeconds: null,
    cleverSolved: 0,
    cleverAttempted: 0,
    memoryBestLevel: 0,
  },
  savedSudoku: null,
};

function mergeParsedState(parsed) {
  if (!parsed || typeof parsed !== 'object') return structuredClone(DEFAULT_STATE);
  const merged = {
    ...structuredClone(DEFAULT_STATE),
    ...parsed,
    version: 2,
    daily: { ...DEFAULT_STATE.daily, ...(parsed.daily || {}) },
    stats: { ...DEFAULT_STATE.stats, ...(parsed.stats || {}) },
  };
  delete merged.skills;
  if (merged.stats.cleverSolved > merged.stats.cleverAttempted) {
    merged.stats.cleverAttempted = merged.stats.cleverSolved;
  }
  if (merged.daily.date !== todayKey()) {
    merged.daily = {
      date: todayKey(),
      mathDone: false,
      spotDone: false,
      sudokuDone: false,
      cleverDone: false,
      memoryDone: false,
    };
  }
  return merged;
}

function progressWeight(st) {
  const s = st?.stats || {};
  return (
    (s.mathSessions || 0) * 10 +
    (s.mathTotalAnswered || 0) +
    (s.spotRoundsCleared || 0) * 10 +
    (s.sudokuSolved || 0) * 20 +
    (s.cleverAttempted || 0) * 5 +
    (s.memoryBestLevel || 0) * 5 +
    (st?.savedSudoku ? 3 : 0)
  );
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(DEFAULT_STATE);
    return mergeParsedState(JSON.parse(raw));
  } catch {
    return structuredClone(DEFAULT_STATE);
  }
}

function isLocalApiHost() {
  if (typeof window === 'undefined') return false;
  const h = window.location.hostname;
  return h === 'localhost' || h === '127.0.0.1';
}

class Store {
  constructor() {
    this.state = loadState();
    this.listeners = new Set();
  }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  _save(syncRemote = true) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state));
    } catch {
      // Ignore storage quota issues
    }
    if (syncRemote && isLocalApiHost() && typeof fetch === 'function') {
      fetch('/api/state', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(this.state),
        keepalive: true,
      }).catch(() => {});
    }
    this.listeners.forEach((fn) => fn(this.state));
  }

  async hydrateFromServer() {
    if (!isLocalApiHost() || typeof fetch !== 'function') return;
    try {
      const res = await fetch('/api/state', { cache: 'no-store' });
      if (!res.ok) return;
      const json = await res.json();
      if (json?.state) {
        const remote = mergeParsedState(json.state);
        const localW = progressWeight(this.state);
        const remoteW = progressWeight(remote);
        if (remoteW >= localW) {
          this.state = remote;
          this._save(false);
        } else {
          // Local browser has newer progress (e.g. from Chrome/Safari) -> push to disk!
          this._save(true);
        }
      } else if (progressWeight(this.state) > 0) {
        this._save(true);
      }
    } catch {
      // Offline / static file fallback
    }
  }

  touchActivity() {
    const today = todayKey();
    if (this.state.lastActiveDate !== today) {
      if (this.state.lastActiveDate === yesterdayKey()) {
        this.state.streak += 1;
      } else {
        this.state.streak = 1;
      }
      this.state.lastActiveDate = today;
    }
    if (this.state.daily.date !== today) {
      this.state.daily = {
        date: today,
        mathDone: false,
        spotDone: false,
        sudokuDone: false,
        cleverDone: false,
        memoryDone: false,
      };
    }
  }

  setTheme(theme) {
    this.state.theme = theme;
    this._save();
  }

  setSound(enabled) {
    this.state.sound = Boolean(enabled);
    this._save();
  }

  recordMathSession(score, correctCount = 0, totalAnswered = 0, durationSeconds = 60) {
    this.touchActivity();
    this.state.daily.mathDone = true;
    this.state.stats.mathSessions += 1;
    this.state.stats.mathTotalCorrect += correctCount;
    this.state.stats.mathTotalAnswered += totalAnswered;
    const secs = Math.max(1, durationSeconds);
    this.state.stats.mathTotalSeconds += secs;

    const perMin = Math.round((correctCount / secs) * 60);
    if (perMin > this.state.stats.mathBestPerMin) {
      this.state.stats.mathBestPerMin = perMin;
    }
    if (score > this.state.stats.mathBestScore) {
      this.state.stats.mathBestScore = score;
    }
    this._save();
  }

  recordSpotWin(seconds) {
    this.touchActivity();
    this.state.daily.spotDone = true;
    this.state.stats.spotRoundsCleared += 1;
    if (seconds > 0 && (this.state.stats.spotBestSeconds === null || seconds < this.state.stats.spotBestSeconds)) {
      this.state.stats.spotBestSeconds = seconds;
    }
    this._save();
  }

  recordSudokuWin(difficulty, elapsedSeconds = null) {
    this.touchActivity();
    this.state.daily.sudokuDone = true;
    this.state.stats.sudokuSolved += 1;
    if (
      elapsedSeconds !== null &&
      elapsedSeconds > 0 &&
      (this.state.stats.sudokuBestSeconds === null || elapsedSeconds < this.state.stats.sudokuBestSeconds)
    ) {
      this.state.stats.sudokuBestSeconds = elapsedSeconds;
    }
    this.state.savedSudoku = null;
    this._save();
  }

  saveSudokuProgress(snapshot) {
    this.state.savedSudoku = snapshot;
    this._save();
  }

  recordCleverAttempt(isCorrect) {
    this.touchActivity();
    this.state.stats.cleverAttempted += 1;
    if (isCorrect) {
      this.state.daily.cleverDone = true;
      this.state.stats.cleverSolved += 1;
    }
    this._save();
  }

  recordCleverCorrect() {
    this.recordCleverAttempt(true);
  }

  recordMemoryProgress(level) {
    this.touchActivity();
    this.state.daily.memoryDone = true;
    if (level > this.state.stats.memoryBestLevel) {
      this.state.stats.memoryBestLevel = level;
    }
    this._save();
  }

  exportSyncCode() {
    const clone = JSON.parse(JSON.stringify(this.state));
    // Compact Sudoku arrays (81-char strings) and omit empty notes so code is tiny & paste-safe on iOS
    if (clone.savedSudoku) {
      const s = clone.savedSudoku;
      if (Array.isArray(s.puzzle)) s.puzzle = s.puzzle.join('');
      if (Array.isArray(s.solution)) s.solution = s.solution.join('');
      if (Array.isArray(s.board)) s.board = s.board.join('');
      if (Array.isArray(s.notes)) {
        const compactNotes = {};
        s.notes.forEach((arr, idx) => {
          if (arr && arr.length > 0) compactNotes[idx] = arr;
        });
        s.notes = compactNotes;
      }
    }
    const json = JSON.stringify(clone);
    const bytes = new TextEncoder().encode(json);
    let bin = '';
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  importSyncCode(rawInput) {
    try {
      let token = String(rawInput || '').trim();
      const idx = token.indexOf('#sync=');
      if (idx !== -1) {
        token = token.slice(idx + 6).split('&')[0];
      }
      // Strip any spaces, newlines, or invisible iOS/Arabic directional characters
      token = token.replace(/[^A-Za-z0-9\-_+=]/g, '');
      if (!token) return false;

      token = token.replace(/-/g, '+').replace(/_/g, '/');
      while (token.length % 4 !== 0) token += '=';
      const bin = atob(token);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      const json = new TextDecoder().decode(bytes);
      const parsed = JSON.parse(json);

      // Expand compacted Sudoku strings & notes back to arrays
      if (parsed.savedSudoku) {
        const s = parsed.savedSudoku;
        if (typeof s.puzzle === 'string' && s.puzzle.length === 81) {
          s.puzzle = s.puzzle.split('').map(Number);
        }
        if (typeof s.solution === 'string' && s.solution.length === 81) {
          s.solution = s.solution.split('').map(Number);
        }
        if (typeof s.board === 'string' && s.board.length === 81) {
          s.board = s.board.split('').map(Number);
        }
        if (s.notes && !Array.isArray(s.notes)) {
          const expanded = Array.from({ length: 81 }, () => []);
          for (const [k, v] of Object.entries(s.notes)) {
            const pos = Number(k);
            if (pos >= 0 && pos < 81 && Array.isArray(v)) expanded[pos] = v;
          }
          s.notes = expanded;
        }
      }

      this.state = mergeParsedState(parsed);
      this._save(true);
      return true;
    } catch {
      return false;
    }
  }

  getRealStats() {
    const st = this.state.stats;
    const mathAccuracy =
      st.mathTotalAnswered > 0
        ? Math.round((st.mathTotalCorrect / st.mathTotalAnswered) * 100)
        : null;
    const mathSpeedPerMin =
      st.mathTotalSeconds > 0
        ? Math.round((st.mathTotalCorrect / st.mathTotalSeconds) * 60)
        : null;
    const cleverAccuracy =
      st.cleverAttempted > 0
        ? Math.round((st.cleverSolved / st.cleverAttempted) * 100)
        : null;

    const totalCompleted =
      st.mathSessions +
      st.spotRoundsCleared +
      st.sudokuSolved +
      st.cleverSolved +
      (st.memoryBestLevel > 0 ? 1 : 0);

    // Honest 0-100 progress per section derived purely from real completed play (0 when unplayed)
    const mathPct = st.mathSessions === 0 ? 0 : Math.min(100, Math.round((mathAccuracy || 0) * 0.5 + Math.min(50, (st.mathBestPerMin || mathSpeedPerMin || 0) * 2.5)));
    const spotPct = Math.min(100, st.spotRoundsCleared * 20);
    const sudokuPct = Math.min(100, st.sudokuSolved * 25);
    const cleverMemoryPct = Math.min(100, st.cleverSolved * 10 + st.memoryBestLevel * 8);

    const overallScore =
      totalCompleted === 0
        ? 0
        : Math.round((mathPct + spotPct + sudokuPct + cleverMemoryPct) / 4);

    return {
      totalCompleted,
      overallScore,
      mathAccuracy,
      mathSpeedPerMin,
      cleverAccuracy,
      bars: {
        math: mathPct,
        spot: spotPct,
        sudoku: sudokuPct,
        cleverMemory: cleverMemoryPct,
      },
    };
  }

  getClarityRank(score, totalCompleted) {
    if (totalCompleted === 0) {
      return {
        title: 'بانتظار أول تمرين',
        desc: 'لا توجد نتائج مسجّلة بعد — تُحسب أرقامك هنا بدقة فور إنهاء أول جولة.',
      };
    }
    if (score >= 80) return { title: 'أداء متقدّم ومنضبط', desc: 'نتائجك الحقيقية ممتازة عبر أغلب التمارين.' };
    if (score >= 45) return { title: 'تقدّم حقيقي ملحوظ', desc: 'أرقامك في تصاعد؛ جرّب إكمال باقي الأقسام لرفع المعدل.' };
    return { title: 'بداية موفّقة', desc: 'تم تسجيل نشاطك بنجاح، استمر لبناء سجل أداء متكامل.' };
  }
}

export const store = new Store();

export function showToast(message) {
  const root = document.getElementById('toast-root');
  if (!root) return;
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = message;
  root.appendChild(el);
  setTimeout(() => {
    el.style.opacity = '0';
    el.style.transform = 'translateY(6px)';
    el.style.transition = 'opacity 0.2s ease, transform 0.2s ease';
    setTimeout(() => el.remove(), 220);
  }, 2400);
}
