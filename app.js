// ── Config ────────────────────────────────────────────────────────────────────
const CLIENT_ID = '542919553677-e1ukb7uh9d64eem46e15vq6g1m4m5qpl.apps.googleusercontent.com';
const SCOPES = 'https://www.googleapis.com/auth/drive.file';
const DRIVE_FILE_NAME = 'timeflow-data.json';
const COLORS = ['#2d5be3','#e8360d','#1a7f4b','#d4900a','#7c3aed','#0891b2','#be185d','#65a30d'];
const EMOJIS = ['📚','🎮','📖','🏃','🎵','💼','🎨','🍳','💻','✈️','🧘','🏋️','📝','🎬','🌱','⭐','🔧','🎯'];

const defaultData = {
  activities: [
    { id: 1, name: 'Estudio',   icon: '📚', color: '#2d5be3', totalSeconds: 0 },
    { id: 2, name: 'Juego',     icon: '🎮', color: '#e8360d', totalSeconds: 0 },
    { id: 3, name: 'Lectura',   icon: '📖', color: '#1a7f4b', totalSeconds: 0 },
    { id: 4, name: 'Ejercicio', icon: '🏃', color: '#d4900a', totalSeconds: 0 },
  ],
  sessions: [],
};

// ── State ─────────────────────────────────────────────────────────────────────
let state = {
  dark: localStorage.getItem('tf_dark') === '1',
  tab: 0,
  activities: [...defaultData.activities],
  sessions: [],
  running: false,
  elapsed: 0,
  selectedActivity: null,
  driveStatus: 'idle', // idle | connecting | synced | syncing | error
  driveError: '',
  fileId: null,
  accessToken: null,
  showSummary: false,
  summaryMode: 'day',
  showEdit: false,
  editMode: 'new',
  editActivity: null,
  editName: '',
  editIcon: '⭐',
  editColor: COLORS[0],
};

let timerInterval = null;
let timerStart = null;

// ── Helpers ───────────────────────────────────────────────────────────────────
const fmt = s => {
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
  return `${pad(h)}:${pad(m)}:${pad(sec)}`;
};
const fmtH = s => `${(s / 3600).toFixed(1)}h`;
const pad = n => String(n).padStart(2, '0');
const todayKey  = () => new Date().toISOString().split('T')[0];
const monthKey  = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth()+1)}`; };
const yearKey   = () => `${new Date().getFullYear()}`;

// ── Google OAuth ──────────────────────────────────────────────────────────────
function loadGapi() {
  return new Promise(res => {
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client';
    s.onload = res;
    document.head.appendChild(s);
  });
}

async function signIn() {
  await loadGapi();
  return new Promise((resolve, reject) => {
    const client = google.accounts.oauth2.initTokenClient({
      client_id: CLIENT_ID,
      scope: SCOPES,
      callback: (resp) => {
        if (resp.error) { reject(resp); return; }
        state.accessToken = resp.access_token;
        resolve(resp.access_token);
      },
    });
    client.requestAccessToken();
  });
}

// ── Google Drive API ──────────────────────────────────────────────────────────
async function driveRequest(url, options = {}) {
  const resp = await fetch(url, {
    ...options,
    headers: {
      'Authorization': `Bearer ${state.accessToken}`,
      ...(options.headers || {}),
    },
  });
  if (!resp.ok) throw new Error(`Drive error: ${resp.status}`);
  return resp;
}

async function findFile() {
  const q = encodeURIComponent(`name='${DRIVE_FILE_NAME}' and trashed=false`);
  const r = await driveRequest(`https://www.googleapis.com/drive/v3/files?q=${q}&fields=files(id,name)`);
  const data = await r.json();
  return data.files && data.files.length > 0 ? data.files[0].id : null;
}

async function createFile(content) {
  const meta = { name: DRIVE_FILE_NAME, mimeType: 'application/json' };
  const form = new FormData();
  form.append('metadata', new Blob([JSON.stringify(meta)], { type: 'application/json' }));
  form.append('file', new Blob([JSON.stringify(content)], { type: 'application/json' }));
  const r = await driveRequest(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id',
    { method: 'POST', body: form }
  );
  const data = await r.json();
  return data.id;
}

async function readFile(fileId) {
  const r = await driveRequest(`https://www.googleapis.com/drive/v3/files/${fileId}?alt=media`);
  return r.json();
}

async function updateFile(fileId, content) {
  await driveRequest(
    `https://www.googleapis.com/upload/drive/v3/files/${fileId}?uploadType=media`,
    { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(content) }
  );
}

async function saveToDrive() {
  if (!state.fileId || !state.accessToken) return;
  state.driveStatus = 'syncing';
  render();
  try {
    await updateFile(state.fileId, { activities: state.activities, sessions: state.sessions });
    state.driveStatus = 'synced';
  } catch {
    state.driveStatus = 'error';
    state.driveError = 'Error al guardar en Drive';
  }
  render();
}

// ── Connect flow ──────────────────────────────────────────────────────────────
async function connect() {
  state.driveStatus = 'connecting';
  render();
  try {
    await signIn();
    let fileId = await findFile();
    if (!fileId) {
      fileId = await createFile(defaultData);
      state.activities = [...defaultData.activities];
      state.sessions = [];
    } else {
      const data = await readFile(fileId);
      state.activities = data.activities || defaultData.activities;
      state.sessions   = data.sessions   || [];
    }
    state.fileId = fileId;
    state.driveStatus = 'synced';
  } catch (e) {
    state.driveStatus = 'error';
    state.driveError  = 'No se pudo conectar con Drive';
  }
  render();
}

// ── Timer ─────────────────────────────────────────────────────────────────────
function startStop() {
  if (state.running) {
    clearInterval(timerInterval);
    state.running = false;
  } else {
    timerStart = Date.now() - state.elapsed * 1000;
    timerInterval = setInterval(() => {
      state.elapsed = Math.floor((Date.now() - timerStart) / 1000);
      document.getElementById('timer-display').textContent = fmt(state.elapsed);
    }, 500);
    state.running = true;
  }
  render();
}

function reset() {
  clearInterval(timerInterval);
  state.running = false;
  state.elapsed = 0;
  state.selectedActivity = null;
  render();
}

async function saveSession() {
  if (!state.selectedActivity || state.elapsed === 0) return;
  const newSession = {
    activityId: state.selectedActivity,
    date: todayKey(), month: monthKey(), year: yearKey(),
    seconds: state.elapsed,
  };
  state.sessions = [...state.sessions, newSession];
  state.activities = state.activities.map(a =>
    a.id === state.selectedActivity
      ? { ...a, totalSeconds: a.totalSeconds + state.elapsed }
      : a
  );
  reset();
  await saveToDrive();
}

// ── Activities ────────────────────────────────────────────────────────────────
async function deleteActivity(id) {
  state.activities = state.activities.filter(a => a.id !== id);
  state.sessions   = state.sessions.filter(s => s.activityId !== id);
  if (state.selectedActivity === id) state.selectedActivity = null;
  render();
  await saveToDrive();
}

async function saveEdit() {
  if (!state.editName.trim()) return;
  if (state.editMode === 'edit' && state.editActivity) {
    state.activities = state.activities.map(a =>
      a.id === state.editActivity.id
        ? { ...a, name: state.editName.trim(), icon: state.editIcon, color: state.editColor }
        : a
    );
  } else {
    state.activities = [
      ...state.activities,
      { id: Date.now(), name: state.editName.trim(), icon: state.editIcon, color: state.editColor, totalSeconds: 0 },
    ];
  }
  state.showEdit = false;
  render();
  await saveToDrive();
}

// ── Summary ───────────────────────────────────────────────────────────────────
function getSummary() {
  const filtered = state.sessions.filter(s =>
    state.summaryMode === 'day'   ? s.date  === todayKey()  :
    state.summaryMode === 'month' ? s.month === monthKey()  : s.year === yearKey()
  );
  const map = {};
  for (const s of filtered) map[s.activityId] = (map[s.activityId] || 0) + s.seconds;
  return state.activities
    .map(a => ({ ...a, periodSeconds: map[a.id] || 0 }))
    .filter(a => a.periodSeconds > 0)
    .sort((a, b) => b.periodSeconds - a.periodSeconds);
}

// ── Render ────────────────────────────────────────────────────────────────────
function render() {
  const app = document.getElementById('app');
  if (state.dark) document.documentElement.setAttribute('data-dark', '');
  else document.documentElement.removeAttribute('data-dark');

  const driveInfo = {
    connecting: { cls: 'connecting', dot: true,  label: 'Conectando...' },
    syncing:    { cls: 'syncing',    dot: true,  label: 'Guardando...' },
    synced:     { cls: 'synced',     dot: false, label: 'Sincronizado ✓' },
    error:      { cls: 'error',      dot: false, label: 'Error Drive' },
    idle:       { cls: 'connecting', dot: true,  label: 'Iniciando...' },
  }[state.driveStatus];

  const isConnected = state.driveStatus === 'synced' || state.driveStatus === 'syncing';

  // Summary data
  const summaryData  = getSummary();
  const totalSummary = summaryData.reduce((a, b) => a + b.periodSeconds, 0);

  app.innerHTML = `
    <!-- Header -->
    <header class="header">
      <div class="header-inner">
        <div class="logo">
          <div class="logo-dot"></div>
          TimeFlow
        </div>
        ${isConnected ? `
        <div class="tabs">
          <button class="tab-btn ${state.tab===0?'active':''}" onclick="setTab(0)">Cronómetro</button>
          <button class="tab-btn ${state.tab===1?'active':''}" onclick="setTab(1)">Actividades</button>
        </div>` : '<div></div>'}
        <div class="header-right">
          <div class="drive-badge ${driveInfo.cls}">
            ${driveInfo.dot ? '<div class="dot-pulse"></div>' : ''}
            <span>${driveInfo.label}</span>
          </div>
          <button class="theme-btn" onclick="toggleDark()">${state.dark ? '☀️' : '🌙'}</button>
        </div>
      </div>
    </header>

    <!-- Error banner -->
    ${state.driveStatus === 'error' ? `
    <div class="error-banner">
      <span>⚠️ ${state.driveError}</span>
      <button class="error-close" onclick="clearError()">✕</button>
    </div>` : ''}

    <!-- Auth screen -->
    ${!isConnected ? `
    <div class="auth-screen">
      <div class="auth-icon">⏱</div>
      <h1 class="auth-title">Bienvenido a TimeFlow</h1>
      <p class="auth-desc">Conecta tu Google Drive para sincronizar tu tiempo entre todos tus dispositivos.</p>
      <button class="google-btn" onclick="connect()">
        <svg class="google-logo" viewBox="0 0 24 24">
          <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/>
          <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
          <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
          <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
        </svg>
        Conectar con Google Drive
      </button>
      ${state.driveStatus === 'error' ? `<p style="color:var(--accent2);font-size:13px;margin-top:8px;">${state.driveError}</p>` : ''}
    </div>` : `

    <!-- Main content -->
    <main class="content">

      ${state.tab === 0 ? `
      <!-- ══ TAB 0: Cronómetro ══ -->
      <div class="timer-card">
        <div id="timer-display" class="timer-display ${state.running?'running':''}">${fmt(state.elapsed)}</div>
        ${state.running ? `<div class="running-badge"><div class="dot-pulse"></div> Midiendo tiempo</div>` : ''}
      </div>

      <div class="btn-row">
        <button class="btn btn-primary ${state.running?'stop':''}" onclick="startStop()">
          ${state.running ? '⏸ Pausar' : state.elapsed > 0 ? '▶ Continuar' : '▶ Iniciar'}
        </button>
        <button class="btn btn-secondary" onclick="reset()">
          <span class="btn-icon">↺</span>
        </button>
      </div>

      <div class="selector-card">
        <div class="card-label">Asignar a actividad</div>
        <div class="activity-chips">
          ${state.activities.map(a => `
            <button class="chip ${state.selectedActivity===a.id?'selected':''}"
              style="--chip-color:${a.color}"
              onclick="selectActivity(${a.id})">
              ${a.icon} ${a.name}
            </button>
          `).join('')}
        </div>
      </div>

      <button class="btn btn-save"
        onclick="saveSession()"
        ${!state.selectedActivity || state.elapsed===0 || state.driveStatus==='syncing' ? 'disabled' : ''}>
        ${state.driveStatus==='syncing' ? '☁️ Guardando en Drive...' : '💾 Guardar sesión en Drive'}
      </button>

      ` : `

      <!-- ══ TAB 1: Actividades ══ -->
      <div class="section-header">
        <h2 class="section-title">Actividades</h2>
        <div class="header-actions">
          <button class="btn-sm" onclick="openSummary()">📊 Resumen</button>
          <button class="btn-sm accent" onclick="openNew()">+ Nueva</button>
        </div>
      </div>

      <div class="activity-list">
        ${state.activities.length === 0 ? `
        <div class="empty-state">
          <div class="empty-icon">🌱</div>
          <div class="empty-title">Sin actividades</div>
          <div class="empty-desc">Crea tu primera actividad</div>
        </div>` :
        state.activities.map(a => `
          <div class="activity-item">
            <div class="activity-icon-wrap" style="background:${a.color}22;border:1.5px solid ${a.color}44">
              ${a.icon}
            </div>
            <div class="activity-info">
              <div class="activity-name">${a.name}</div>
              <div class="activity-time">${fmt(a.totalSeconds)} acumuladas</div>
            </div>
            <div class="activity-hours" style="color:${a.color}">${fmtH(a.totalSeconds)}</div>
            <div class="item-actions">
              <button class="btn-icon-sm" onclick="openEdit(${a.id})">✏️</button>
              <button class="btn-icon-sm danger" onclick="deleteActivity(${a.id})">🗑</button>
            </div>
          </div>
        `).join('')}
      </div>
      `}

    </main>

    <!-- ══ Summary Modal ══ -->
    ${state.showSummary ? `
    <div class="modal-backdrop" onclick="closeSummary()">
      <div class="modal" onclick="event.stopPropagation()">
        <div class="modal-header">
          <div class="modal-title">📊 Resumen de Tiempo</div>
          <button class="modal-close" onclick="closeSummary()">✕</button>
        </div>
        <div class="period-tabs">
          <button class="period-btn ${state.summaryMode==='day'?'active':''}" onclick="setPeriod('day')">📅 Hoy</button>
          <button class="period-btn ${state.summaryMode==='month'?'active':''}" onclick="setPeriod('month')">🗓 Mes</button>
          <button class="period-btn ${state.summaryMode==='year'?'active':''}" onclick="setPeriod('year')">📆 Año</button>
        </div>
        ${totalSummary > 0 ? `
        <div class="total-banner">
          <span class="total-label">Total acumulado</span>
          <span class="total-value">${fmt(totalSummary)}</span>
        </div>` : ''}
        ${summaryData.length === 0 ? `
        <div class="empty-state">
          <div class="empty-icon">📭</div>
          <div class="empty-title">Sin registros</div>
          <div class="empty-desc">No hay datos para este período</div>
        </div>` : `
        <div class="summary-list">
          ${summaryData.map(a => {
            const pct = totalSummary > 0 ? (a.periodSeconds / totalSummary * 100).toFixed(0) : 0;
            return `
            <div class="summary-item">
              <div class="summary-item-header">
                <div class="summary-name">${a.icon} ${a.name}</div>
                <div class="summary-time" style="color:${a.color}">${fmt(a.periodSeconds)} <span style="color:var(--muted);font-size:11px">(${pct}%)</span></div>
              </div>
              <div class="bar-track">
                <div class="bar-fill" style="width:${pct}%;background:${a.color}"></div>
              </div>
            </div>`;
          }).join('')}
        </div>`}
      </div>
    </div>` : ''}

    <!-- ══ Edit Modal ══ -->
    ${state.showEdit ? `
    <div class="modal-backdrop" onclick="closeEdit()">
      <div class="modal" onclick="event.stopPropagation()">
        <div class="modal-header">
          <div class="modal-title">${state.editMode==='edit' ? '✏️ Editar actividad' : '✨ Nueva actividad'}</div>
          <button class="modal-close" onclick="closeEdit()">✕</button>
        </div>
        <div class="form-group">
          <label class="form-label">Nombre</label>
          <input class="form-input" value="${state.editName}" oninput="state.editName=this.value" placeholder="Ej: Meditación" />
        </div>
        <div class="form-group">
          <label class="form-label">Emoji</label>
          <div class="emoji-grid">
            ${EMOJIS.map(e => `
              <button class="emoji-btn ${state.editIcon===e?'selected':''}" onclick="state.editIcon='${e}';render()">${e}</button>
            `).join('')}
          </div>
        </div>
        <div class="form-group">
          <label class="form-label">Color</label>
          <div class="color-grid">
            ${COLORS.map(c => `
              <button class="color-btn ${state.editColor===c?'selected':''}" style="background:${c}" onclick="state.editColor='${c}';render()"></button>
            `).join('')}
          </div>
        </div>
        <div class="modal-actions">
          <button class="btn-cancel" onclick="closeEdit()">Cancelar</button>
          <button class="btn-confirm" onclick="saveEdit()">
            ${state.driveStatus==='syncing' ? 'Guardando...' : 'Guardar'}
          </button>
        </div>
      </div>
    </div>` : ''}
    `}
  `;
}

// ── Event handlers (global) ───────────────────────────────────────────────────
window.setTab           = t => { state.tab = t; render(); };
window.toggleDark       = () => { state.dark = !state.dark; localStorage.setItem('tf_dark', state.dark?'1':'0'); render(); };
window.connect          = connect;
window.startStop        = startStop;
window.reset            = reset;
window.saveSession      = saveSession;
window.selectActivity   = id => { state.selectedActivity = state.selectedActivity===id ? null : id; render(); };
window.deleteActivity   = deleteActivity;
window.openSummary      = () => { state.showSummary = true; render(); };
window.closeSummary     = () => { state.showSummary = false; render(); };
window.setPeriod        = m => { state.summaryMode = m; render(); };
window.openNew          = () => { state.showEdit=true; state.editMode='new'; state.editActivity=null; state.editName=''; state.editIcon='⭐'; state.editColor=COLORS[0]; render(); };
window.openEdit         = id => { const a=state.activities.find(x=>x.id===id); state.showEdit=true; state.editMode='edit'; state.editActivity=a; state.editName=a.name; state.editIcon=a.icon; state.editColor=a.color; render(); };
window.closeEdit        = () => { state.showEdit=false; render(); };
window.saveEdit         = saveEdit;
window.clearError       = () => { state.driveStatus='idle'; render(); };
window.state            = state;

// ── Service Worker ────────────────────────────────────────────────────────────
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('/sw.js').catch(() => {});
}

// ── Init ──────────────────────────────────────────────────────────────────────
render();
