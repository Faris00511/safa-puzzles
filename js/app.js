import { store } from './store.js';
import { sound } from './sound.js';
import { mountMathBlitz } from './games/mathBlitz.js';
import { mountSpotDifference } from './games/spotDifference.js';
import { mountSudoku } from './games/sudoku.js';
import { mountPatternLogic } from './games/patternLogic.js';
import { mountMemoryFocus } from './games/memoryFocus.js';

let currentRoute = 'home';
let unmountCurrent = null;

function formatShortTime(sec) {
  if (sec === null || sec === undefined) return '—';
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function renderHome(container) {
  const s = store.state;
  const real = store.getRealStats();
  const rank = store.getClarityRank(real.overallScore, real.totalCompleted);
  const dailyCount = [s.daily.mathDone, s.daily.spotDone, s.daily.sudokuDone].filter(Boolean).length;
  const circumference = 2 * Math.PI * 50;
  const dashOffset = circumference * (1 - real.overallScore / 100);

  const mathDetail = s.stats.mathSessions > 0
    ? `${s.stats.mathBestPerMin || real.mathSpeedPerMin || 0} مسألة/دقيقة · دقة ${real.mathAccuracy ?? 0}%`
    : 'لم تُلعب بعد';
  const spotDetail = s.stats.spotRoundsCleared > 0
    ? `${s.stats.spotRoundsCleared} لوحات · أسرع وقت ${formatShortTime(s.stats.spotBestSeconds)}`
    : 'لم تُلعب بعد';
  const sudokuDetail = s.stats.sudokuSolved > 0
    ? `${s.stats.sudokuSolved} شبكة · أسرع وقت ${formatShortTime(s.stats.sudokuBestSeconds)}`
    : 'لم تُحل شبكة بعد';
  const cleverMemDetail = (s.stats.cleverSolved > 0 || s.stats.memoryBestLevel > 0)
    ? `${s.stats.cleverSolved} ألغاز كليفر${real.cleverAccuracy !== null ? ` (${real.cleverAccuracy}%)` : ''} · ذاكرة م${s.stats.memoryBestLevel}`
    : 'لم تُلعب بعد';

  container.innerHTML = `
    <!-- Asymmetric Editorial Hero + Real Performance Stats -->
    <section class="home-hero-grid">
      <div class="card hero-editorial">
        <div>
          <div class="hero-eyebrow">بديل واعٍ للتمرير العشوائي</div>
          <h1 class="hero-title">أعِد ضبط تركيزك، <em>وداعاً للتعفن الدماغي.</em></h1>
          <p class="hero-lead">
            مختبر ألغاز يومي مستوحى من أفضل تمارين تنشيط العقل: دقيقة رياضيات خاطفة، مقارنة أشكال هندسية دقيقة، سودوكو كلاسيكية، وألغاز منطق وأنماط بأسلوب كليفر.
          </p>

          <div class="daily-detox-strip">
            <div class="detox-strip-head">
              <span>جرعة الصفاء اليومية (٣ تمارين أساسية)</span>
              <span class="mono" style="color:var(--accent-emerald);">${dailyCount} / 3</span>
            </div>
            <div class="detox-steps">
              <button class="detox-step ${s.daily.mathDone ? 'done' : ''}" data-nav="math">
                <span class="detox-check">${s.daily.mathDone ? '✓' : '1'}</span>
                <span>دقيقة رياضيات</span>
              </button>
              <button class="detox-step ${s.daily.spotDone ? 'done' : ''}" data-nav="spot">
                <span class="detox-check">${s.daily.spotDone ? '✓' : '2'}</span>
                <span>أوجد الاختلاف</span>
              </button>
              <button class="detox-step ${s.daily.sudokuDone ? 'done' : ''}" data-nav="sudoku">
                <span class="detox-check">${s.daily.sudokuDone ? '✓' : '3'}</span>
                <span>جولة سودوكو</span>
              </button>
            </div>
          </div>
        </div>

        <div class="hero-cta-row">
          <button class="btn btn-primary btn-lg" data-nav="math">ابدأ تحدي الدقيقة الرياضية ←</button>
          <button class="btn btn-lg" data-nav="sudoku">
            ${s.savedSudoku ? 'تابع لعبة السودوكو المحفوظة' : 'افتح قسم السودوكو'}
          </button>
        </div>
      </div>

      <!-- Real Performance Summary Card -->
      <aside class="card clarity-card">
        <div class="clarity-header">
          <div>
            <h2>إحصائياتك الحقيقية</h2>
            <p>أرقام فعلية تُسجَّل بعد كل تمرين تنهيه</p>
          </div>
          <span class="tag tag-emerald"><span class="mono">${real.totalCompleted}</span> تمرين</span>
        </div>

        <div class="clarity-gauge-wrap">
          <div class="clarity-ring" aria-label="مستوى التقدم العام ${real.overallScore} بالمئة">
            <svg width="122" height="122" viewBox="0 0 122 122">
              <circle cx="61" cy="61" r="50" fill="none" stroke="var(--surface-recessed)" stroke-width="11" />
              <circle cx="61" cy="61" r="50" fill="none" stroke="var(--accent-emerald)" stroke-width="11"
                stroke-linecap="round"
                stroke-dasharray="${circumference.toFixed(1)}"
                stroke-dashoffset="${dashOffset.toFixed(1)}" />
            </svg>
            <div class="clarity-ring-label">
              <span class="clarity-score-num">${real.overallScore}%</span>
              <span class="clarity-score-sub">التقدم العام</span>
            </div>
          </div>

          <div class="clarity-rank">
            <strong>${rank.title}</strong>
            <span>${rank.desc}</span>
          </div>
        </div>

        <div class="pillar-list">
          <div class="pillar-row">
            <div class="pillar-meta">
              <span>سباق الرياضيات</span>
              <span class="stat-metric-val">${mathDetail}</span>
            </div>
            <div class="pillar-track"><div class="pillar-fill" style="width:${real.bars.math}%;background:var(--accent-terracotta);"></div></div>
          </div>
          <div class="pillar-row">
            <div class="pillar-meta">
              <span>أوجد الاختلاف</span>
              <span class="stat-metric-val">${spotDetail}</span>
            </div>
            <div class="pillar-track"><div class="pillar-fill" style="width:${real.bars.spot}%;background:var(--accent-ochre);"></div></div>
          </div>
          <div class="pillar-row">
            <div class="pillar-meta">
              <span>سودوكو</span>
              <span class="stat-metric-val">${sudokuDetail}</span>
            </div>
            <div class="pillar-track"><div class="pillar-fill" style="width:${real.bars.sudoku}%;background:var(--accent-emerald);"></div></div>
          </div>
          <div class="pillar-row">
            <div class="pillar-meta">
              <span>كليفر والذاكرة</span>
              <span class="stat-metric-val">${cleverMemDetail}</span>
            </div>
            <div class="pillar-track"><div class="pillar-fill" style="width:${real.bars.cleverMemory}%;background:var(--accent-cobalt);"></div></div>
          </div>
        </div>
      </aside>
    </section>

    <!-- Bento Puzzle Directory -->
    <div class="section-heading">
      <div>
        <h2>ميدان الألغاز</h2>
        <p>خمسة أقسام مصمّمة لتنشيط مناطق مختلفة من الدماغ دون إرهاق بصري</p>
      </div>
    </div>

    <section class="bento-grid">
      <!-- 1. Math Blitz 60s -->
      <button class="game-tile tile-span-7" data-nav="math">
        <div class="tile-top">
          <div class="tile-body">
            <span class="tag tag-terracotta">مؤقّت ٦٠ ثانية</span>
            <h3>سباق الألغاز الرياضية</h3>
            <p>مسائل حساب ذهني، أرقام مفقودة، ونسب سريعة تحت ضغط دقيقة واحدة مع مضاعفة نقاط السلاسل المتتالية.</p>
          </div>
          <div class="tile-preview" aria-hidden="true">
            <svg width="96" height="74" viewBox="0 0 96 74" fill="none">
              <rect x="4" y="4" width="88" height="24" rx="5" fill="var(--surface-card)" stroke="var(--ink)" stroke-width="1.8"/>
              <text x="48" y="21" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-weight="700" font-size="13" fill="var(--ink)">9 × ? = 72</text>
              <rect x="4" y="36" width="40" height="32" rx="5" fill="var(--accent-emerald)" stroke="var(--ink)" stroke-width="1.8"/>
              <text x="24" y="57" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-weight="700" font-size="15" fill="#FFF">8</text>
              <rect x="52" y="36" width="40" height="32" rx="5" fill="var(--surface-card)" stroke="var(--ink)" stroke-width="1.8"/>
              <text x="72" y="57" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-weight="700" font-size="15" fill="var(--ink)">7</text>
            </svg>
          </div>
        </div>
        <div class="tile-footer">
          <span class="tile-stat">أفضل نتيجة: <strong class="mono">${s.stats.mathBestScore}</strong> نقطة · ${s.stats.mathSessions} جولات</span>
          <span class="tile-go" style="color:var(--accent-terracotta);">ابدأ الدقيقة ←</span>
        </div>
      </button>

      <!-- 2. Spot the Difference -->
      <button class="game-tile tile-span-5" data-nav="spot">
        <div class="tile-top">
          <div class="tile-body">
            <span class="tag tag-ochre">مقارنة أشكال هندسية</span>
            <h3>أوجد الاختلاف</h3>
            <p>لوحتان متقابلتان من الأشكال المتداخلة؛ التقط فروق اللون والدوران والرموز الداخلية، أو جرب «الشكل الدخيل».</p>
          </div>
          <div class="tile-preview" aria-hidden="true">
            <svg width="78" height="74" viewBox="0 0 78 74" fill="none">
              <rect x="3" y="8" width="32" height="58" rx="5" fill="var(--surface-card)" stroke="var(--ink)" stroke-width="1.6"/>
              <rect x="43" y="8" width="32" height="58" rx="5" fill="var(--surface-card)" stroke="var(--ink)" stroke-width="1.6"/>
              <circle cx="19" cy="24" r="8" fill="var(--accent-emerald)" stroke="var(--ink)" stroke-width="1.6"/>
              <circle cx="59" cy="24" r="8" fill="var(--accent-emerald)" stroke="var(--ink)" stroke-width="1.6"/>
              <polygon points="19,42 28,58 10,58" fill="var(--accent-ochre)" stroke="var(--ink)" stroke-width="1.6"/>
              <polygon points="19,58 28,42 10,42" transform="translate(40 0)" fill="var(--accent-terracotta)" stroke="var(--ink)" stroke-width="1.6"/>
            </svg>
          </div>
        </div>
        <div class="tile-footer">
          <span class="tile-stat">جولات مكتملة: <strong class="mono">${s.stats.spotRoundsCleared}</strong></span>
          <span class="tile-go" style="color:var(--accent-ochre);">قارن الآن ←</span>
        </div>
      </button>

      <!-- 3. Sudoku Full Section -->
      <button class="game-tile tile-span-6" data-nav="sudoku">
        <div class="tile-top">
          <div class="tile-body">
            <span class="tag tag-emerald">${s.savedSudoku ? 'جولة قيد اللعب' : 'قسم مخصص كامل'}</span>
            <h3>سودوكو الكلاسيكية ٩×٩</h3>
            <p>مولّد شبكات سودوكو بحل وحيد مضمون في ٣ مستويات، مع وضع الملاحظات، التراجع، التلميح الذكي، وحفظ تلقائي.</p>
          </div>
          <div class="tile-preview" aria-hidden="true">
            <svg width="84" height="84" viewBox="0 0 84 84" fill="none">
              <rect x="3" y="3" width="78" height="78" rx="5" fill="var(--surface-card)" stroke="var(--ink)" stroke-width="2"/>
              <line x1="29" y1="3" x2="29" y2="81" stroke="var(--ink)" stroke-width="1.5"/>
              <line x1="55" y1="3" x2="55" y2="81" stroke="var(--ink)" stroke-width="1.5"/>
              <line x1="3" y1="29" x2="81" y2="29" stroke="var(--ink)" stroke-width="1.5"/>
              <line x1="3" y1="55" x2="81" y2="55" stroke="var(--ink)" stroke-width="1.5"/>
              <rect x="30" y="30" width="24" height="24" fill="var(--accent-emerald-soft)"/>
              <text x="16" y="21" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-weight="700" font-size="14" fill="var(--ink)">5</text>
              <text x="68" y="21" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-weight="700" font-size="14" fill="var(--ink)">9</text>
              <text x="42" y="47" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-weight="700" font-size="14" fill="var(--accent-emerald)">7</text>
              <text x="16" y="73" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-weight="700" font-size="14" fill="var(--accent-cobalt)">3</text>
              <text x="68" y="73" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-weight="700" font-size="14" fill="var(--ink)">2</text>
            </svg>
          </div>
        </div>
        <div class="tile-footer">
          <span class="tile-stat">شبكات محلولة: <strong class="mono">${s.stats.sudokuSolved}</strong></span>
          <span class="tile-go" style="color:var(--accent-emerald);">${s.savedSudoku ? 'أكمل اللعب ←' : 'ابدأ السودوكو ←'}</span>
        </div>
      </button>

      <!-- 4. Clever Logic Patterns -->
      <button class="game-tile tile-span-6" data-nav="clever">
        <div class="tile-top">
          <div class="tile-body">
            <span class="tag tag-cobalt">بأسلوب تطبيق كليفر</span>
            <h3>ألغاز كليفر للمنطق والأنماط</h3>
            <p>مصفوفات أشكال ٣×٣، متتاليات عددية ذكية، وقياسات بصرية تكشف لك القاعدة المنطقية بعد كل محاولة.</p>
          </div>
          <div class="tile-preview" aria-hidden="true">
            <svg width="84" height="84" viewBox="0 0 84 84" fill="none">
              <rect x="4" y="4" width="34" height="34" rx="5" fill="var(--surface-card)" stroke="var(--ink)" stroke-width="1.6"/>
              <rect x="46" y="4" width="34" height="34" rx="5" fill="var(--surface-card)" stroke="var(--ink)" stroke-width="1.6"/>
              <rect x="4" y="46" width="34" height="34" rx="5" fill="var(--surface-card)" stroke="var(--ink)" stroke-width="1.6"/>
              <rect x="46" y="46" width="34" height="34" rx="5" fill="var(--accent-ochre-soft)" stroke="var(--accent-ochre)" stroke-width="1.8" stroke-dasharray="4 3"/>
              <circle cx="21" cy="21" r="9" fill="var(--accent-cobalt)" stroke="var(--ink)" stroke-width="1.5"/>
              <rect x="54" y="12" width="18" height="18" rx="3" fill="var(--accent-terracotta)" stroke="var(--ink)" stroke-width="1.5"/>
              <polygon points="21,54 31,72 11,72" fill="var(--accent-emerald)" stroke="var(--ink)" stroke-width="1.5"/>
              <text x="63" y="69" text-anchor="middle" font-family="IBM Plex Mono, monospace" font-weight="700" font-size="18" fill="var(--accent-ochre)">?</text>
            </svg>
          </div>
        </div>
        <div class="tile-footer">
          <span class="tile-stat">ألغاز محلولة: <strong class="mono">${s.stats.cleverSolved}</strong></span>
          <span class="tile-go" style="color:var(--accent-cobalt);">تحدّ ذكاءك ←</span>
        </div>
      </button>

      <!-- 5. Focus Memory & Stroop -->
      <button class="game-tile tile-span-12" style="grid-column: span 12;" data-nav="memory">
        <div class="tile-top" style="margin-bottom:0;">
          <div class="tile-body">
            <span class="tag tag-cobalt">مضاد التشتّت السريع</span>
            <h3>تدريب الذاكرة البصرية وتحدي ستروب</h3>
            <p style="max-width:70ch;">تمرينان مدعومان بعلم الأعصاب لتقوية الذاكرة العاملة وكبح التلقائية الذهنية الناتجة عن الفيديوهات القصيرة: مصفوفة الذاكرة المتصاعدة + اختبار ستروب لتضارب الكلمة واللون.</p>
          </div>
          <div style="display:flex;align-items:center;gap:14px;flex-shrink:0;">
            <span class="tile-stat">أعلى مستوى ذاكرة: <strong class="mono">${s.stats.memoryBestLevel}</strong></span>
            <span class="btn btn-cobalt btn-sm">ادخل التمرين ←</span>
          </div>
        </div>
      </button>
    </section>
  `;
}

const ROUTES = {
  home: (c) => { renderHome(c); return () => {}; },
  math: mountMathBlitz,
  spot: mountSpotDifference,
  sudoku: mountSudoku,
  clever: mountPatternLogic,
  memory: mountMemoryFocus,
};

function syncChrome() {
  const s = store.state;
  document.documentElement.setAttribute('data-theme', s.theme);
  sound.setEnabled(s.sound);

  const streakEl = document.getElementById('header-streak');
  if (streakEl) streakEl.textContent = String(s.streak);

  document.getElementById('icon-sound-on')?.classList.toggle('hidden', !s.sound);
  document.getElementById('icon-sound-off')?.classList.toggle('hidden', s.sound);
  document.getElementById('icon-moon')?.classList.toggle('hidden', s.theme === 'dark');
  document.getElementById('icon-sun')?.classList.toggle('hidden', s.theme !== 'dark');

  document.querySelectorAll('[data-nav]').forEach((el) => {
    if (el.classList.contains('nav-pill')) {
      el.classList.toggle('active', el.dataset.nav === currentRoute);
    }
  });
}

function navigate(route, updateHash = true) {
  const target = ROUTES[route] ? route : 'home';
  if (unmountCurrent) {
    unmountCurrent();
    unmountCurrent = null;
  }
  currentRoute = target;
  if (updateHash && window.location.hash !== `#${target}`) {
    window.history.replaceState(null, '', `#${target}`);
  }
  const view = document.getElementById('app-view');
  unmountCurrent = ROUTES[target](view);
  syncChrome();
  window.scrollTo({ top: 0, behavior: 'instant' });
}

// Global delegated click for any [data-nav] button
document.addEventListener('click', (e) => {
  const navBtn = e.target.closest('[data-nav]');
  if (navBtn) {
    sound.click();
    navigate(navBtn.dataset.nav);
  }
});

// Theme & Sound toggles
document.getElementById('btn-theme')?.addEventListener('click', () => {
  const next = store.state.theme === 'dark' ? 'light' : 'dark';
  store.setTheme(next);
  sound.click();
  syncChrome();
});

document.getElementById('btn-sound')?.addEventListener('click', () => {
  const next = !store.state.sound;
  store.setSound(next);
  syncChrome();
  if (next) sound.click();
});

store.subscribe(() => {
  syncChrome();
});

window.addEventListener('hashchange', () => {
  const hashRoute = window.location.hash.replace('#', '') || 'home';
  if (hashRoute !== currentRoute) {
    navigate(hashRoute, false);
  }
});

// Boot
const initialRoute = window.location.hash.replace('#', '') || 'home';
syncChrome();
navigate(initialRoute, false);

// Sync shared progress from local disk file so App + Safari + Chrome stay unified
store.hydrateFromServer().then(() => {
  syncChrome();
  if (currentRoute === 'home') {
    const view = document.getElementById('app-view');
    if (view) renderHome(view);
  }
});
