const KEY = 'stillroom-v1';
const LABELS = { focus: 'TIME TO FOCUS', short: 'TAKE A BREATHER', long: 'A LONGER PAUSE', stopwatch: 'STOPWATCH' };
const $ = (id) => document.getElementById(id);
const initial = { mode: 'focus', remaining: 25 * 60, runningUntil: null, focusDuration: 25, customMinutes: 90, preset: '25', stopwatchElapsed: 0, stopwatchStartedAt: null, tasks: [], notes: '', completed: 0, focusMinutes: 0, focusSeconds: 0, focusStartedAt: null, focusSegmentSeconds: 0, history: [], day: new Date().toLocaleDateString('en-CA') };
let saved;
try { saved = JSON.parse(localStorage.getItem(KEY)); } catch { saved = null; }
let state = { ...initial, ...(saved && typeof saved === 'object' ? saved : {}) };
if (!state.previousMode || state.previousMode === 'stopwatch') state.previousMode = 'focus';
if (saved && !Object.hasOwn(saved, 'focusSeconds')) state.focusSeconds = (Number(saved.focusMinutes) || 0) * 60;
if (!LABELS[state.mode]) state.mode = 'focus';
state.focusDuration = Math.min(600, Math.max(1, Number(state.focusDuration) || 25));
state.customMinutes = Math.min(600, Math.max(1, Number(state.customMinutes) || 90));
if (!['25', '50', 'custom'].includes(state.preset)) state.preset = '25';
const breakMinutes = () => Math.max(1, Math.round(state.focusDuration / 5));
const duration = (mode) => ({ focus: state.focusDuration * 60, short: breakMinutes() * 60, long: Math.max(15, breakMinutes() * 3) * 60 })[mode];
if (!Array.isArray(state.tasks)) state.tasks = [];
if (!Array.isArray(state.history)) state.history = [];
if (state.runningUntil && state.mode === 'focus' && !state.focusStartedAt) {
  state.focusStartedAt = Date.now(); state.focusSegmentSeconds = Math.max(0, Math.ceil((state.runningUntil - Date.now()) / 1000));
}
if (state.day !== initial.day) { state.day = initial.day; state.completed = 0; state.focusMinutes = 0; }
const save = () => localStorage.setItem(KEY, JSON.stringify(state));
const format = (seconds) => `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
const formatStopwatch = (seconds) => `${String(Math.floor(seconds / 3600)).padStart(2, '0')}:${String(Math.floor(seconds / 60) % 60).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
const stopwatchSeconds = () => Math.floor((state.stopwatchElapsed + (state.stopwatchStartedAt ? Date.now() - state.stopwatchStartedAt : 0)) / 1000);
function pauseStopwatch() {
  if (!state.stopwatchStartedAt) return;
  state.stopwatchElapsed += Date.now() - state.stopwatchStartedAt;
  state.stopwatchStartedAt = null;
}
function logEvent(type, text) {
  state.history.unshift({ type, text, at: Date.now() });
  state.history = state.history.slice(0, 150);
  save(); renderHistory();
}
function captureFocusTime() {
  if (state.mode !== 'focus' || !state.focusStartedAt) return;
  const elapsed = Math.min(state.focusSegmentSeconds || duration('focus'), Math.max(0, Math.floor((Date.now() - state.focusStartedAt) / 1000)));
  state.focusSeconds += elapsed;
  state.focusStartedAt = null;
  state.focusSegmentSeconds = 0;
  if (elapsed >= 5) logEvent('focus', elapsed < 60 ? `Focused for ${elapsed} sec` : `Focused for ${Math.round(elapsed / 60)} min`);
  save(); renderHistory();
}
function focusTimeNow() {
  const live = state.focusStartedAt ? Math.min(state.focusSegmentSeconds, Math.max(0, Math.floor((Date.now() - state.focusStartedAt) / 1000))) : 0;
  return state.focusSeconds + live;
}
function renderHistory() {
  const seconds = focusTimeNow();
  $('history-time').textContent = seconds < 60 ? `${seconds}s` : `${Math.floor(seconds / 3600) ? `${Math.floor(seconds / 3600)}h ` : ''}${Math.floor(seconds % 3600 / 60)}m`;
  $('history-done').textContent = state.history.filter((item) => item.type === 'task').length;
  const list = $('history-list'); list.replaceChildren();
  if (!state.history.length) { const empty = document.createElement('p'); empty.textContent = 'Your focus sessions and finished tasks will appear here.'; list.append(empty); return; }
  state.history.slice(0, 10).forEach((item) => {
    const row = document.createElement('div'); row.className = 'history-item';
    const icon = document.createElement('span'); icon.textContent = item.type === 'task' ? '✓' : '◷';
    const label = document.createElement('span'); label.textContent = item.text;
    const date = document.createElement('time'); date.dateTime = new Date(item.at).toISOString(); date.textContent = new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }).format(item.at);
    row.append(icon, label, date); list.append(row);
  });
}

function sound() {
  try {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;
    const ctx = new AudioContextClass();
    [0, .18].forEach((delay) => {
      const osc = ctx.createOscillator(), gain = ctx.createGain();
      osc.type = 'sine'; osc.frequency.value = delay ? 660 : 523.25;
      gain.gain.setValueAtTime(.0001, ctx.currentTime + delay);
      gain.gain.exponentialRampToValueAtTime(.09, ctx.currentTime + delay + .02);
      gain.gain.exponentialRampToValueAtTime(.0001, ctx.currentTime + delay + .55);
      osc.connect(gain).connect(ctx.destination);
      osc.start(ctx.currentTime + delay); osc.stop(ctx.currentTime + delay + .56);
    });
    setTimeout(() => ctx.close(), 1100);
  } catch { /* Sound is optional. */ }
}

function renderTimer() {
  const isStopwatch = state.mode === 'stopwatch';
  document.body.classList.toggle('stopwatch-mode', isStopwatch);
  const remaining = isStopwatch ? stopwatchSeconds() : Math.max(0, Math.min(duration(state.mode), Math.ceil(state.remaining)));
  const display = isStopwatch ? formatStopwatch(remaining) : format(remaining);
  $('timer-display').textContent = display;
  $('timer-mode-label').textContent = LABELS[state.mode];
  document.title = `${display} | Stillroom`;
  $('timer-subtitle').textContent = state.runningUntil ? 'Just this moment, just this task.' : state.mode === 'focus' ? "You've got this. Start whenever." : 'Take your time. You earned it.';
  const running = isStopwatch ? !!state.stopwatchStartedAt : !!state.runningUntil;
  if (isStopwatch) $('timer-subtitle').textContent = 'Count up from zero.';
  $('session-label').textContent = running ? 'Session in progress' : 'Ready when you are';
  $('start-label').textContent = running ? 'Pause timer' : isStopwatch ? (state.stopwatchElapsed ? 'Keep going' : 'Start stopwatch') : state.remaining < duration(state.mode) ? 'Keep going' : state.mode === 'focus' ? 'Start focusing' : 'Start break';
  $('start-icon').textContent = running ? 'Ⅱ' : '▶';
  $('progress-ring').style.strokeDashoffset = isStopwatch ? '779.115' : String(779.115 * (1 - remaining / duration(state.mode)));
  $('skip-timer').hidden = isStopwatch;
  document.querySelector('.duration-settings').hidden = isStopwatch;
  $('break-preview').textContent = `Break: ${breakMinutes()} min`;
  document.querySelectorAll('.mode').forEach((button) => {
    const active = button.dataset.mode === state.mode;
    button.classList.toggle('active', active);
    button.setAttribute('aria-pressed', String(active));
  });
  $('cycle-label').textContent = `${state.completed} session${state.completed === 1 ? '' : 's'} completed`;
  $('focus-count').textContent = state.completed;
  $('focus-minutes').textContent = state.focusMinutes;
  const seconds = focusTimeNow();
  $('history-time').textContent = seconds < 60 ? `${seconds}s` : `${Math.floor(seconds / 3600) ? `${Math.floor(seconds / 3600)}h ` : ''}${Math.floor(seconds % 3600 / 60)}m`;
}

function tick() {
  if (state.runningUntil) {
    state.remaining = Math.max(0, Math.ceil((state.runningUntil - Date.now()) / 1000));
    if (state.remaining === 0) {
      const finishedMode = state.mode;
      if (finishedMode === 'focus') {
        captureFocusTime(); state.completed += 1; state.focusMinutes += state.focusDuration;
        logEvent('session', 'Completed a pomodoro session');
      }
      state.mode = finishedMode === 'focus' ? (state.completed % 4 === 0 ? 'long' : 'short') : 'focus';
      state.remaining = duration(state.mode);
      state.runningUntil = null;
      sound(); save(); renderTasks();
    }
  }
  renderTimer();
}

document.querySelectorAll('.mode').forEach((button) => button.addEventListener('click', () => {
  if (button.dataset.mode === state.mode) return;
  const previous = state.mode;
  if (state.runningUntil) state.remaining = Math.max(0, Math.ceil((state.runningUntil - Date.now()) / 1000));
  captureFocusTime();
  pauseStopwatch();
  if (button.dataset.mode === 'stopwatch') state.previousMode = previous;
  state.mode = button.dataset.mode; state.runningUntil = null;
  if (state.mode !== 'stopwatch' && !(previous === 'stopwatch' && state.mode === state.previousMode)) state.remaining = duration(state.mode);
  save(); renderTimer(); renderTasks();
}));
$('start-timer').addEventListener('click', () => {
  if (state.mode === 'stopwatch') {
    if (state.stopwatchStartedAt) pauseStopwatch();
    else state.stopwatchStartedAt = Date.now();
    save(); renderTimer(); return;
  }
  if (state.runningUntil) { state.remaining = Math.max(0, Math.ceil((state.runningUntil - Date.now()) / 1000)); captureFocusTime(); state.runningUntil = null; }
  else {
    state.runningUntil = Date.now() + state.remaining * 1000;
    if (state.mode === 'focus') { state.focusStartedAt = Date.now(); state.focusSegmentSeconds = state.remaining; }
  }
  save(); renderTimer(); renderTasks();
});
$('reset-timer').addEventListener('click', () => { if (state.mode === 'stopwatch') { state.stopwatchElapsed = 0; state.stopwatchStartedAt = null; } else { captureFocusTime(); state.runningUntil = null; state.remaining = duration(state.mode); } save(); renderTimer(); renderTasks(); });
$('skip-timer').addEventListener('click', () => { if (state.mode === 'stopwatch') return; captureFocusTime(); state.mode = state.mode === 'focus' ? 'short' : 'focus'; state.runningUntil = null; state.remaining = duration(state.mode); save(); renderTimer(); renderTasks(); });

function setStudyPlan(minutes, preset) {
  if (state.runningUntil) {
    state.remaining = Math.max(0, Math.ceil((state.runningUntil - Date.now()) / 1000));
    captureFocusTime(); state.runningUntil = null;
  }
  state.focusDuration = minutes;
  state.preset = preset;
  if (state.mode !== 'stopwatch') state.remaining = duration(state.mode);
  save(); renderTimer(); renderTasks();
}
$('focus-preset').value = state.preset;
$('custom-minutes').value = state.customMinutes;
function showCustomDuration() { document.querySelector('.custom-duration').hidden = $('focus-preset').value !== 'custom'; }
showCustomDuration();
$('focus-preset').addEventListener('change', () => {
  showCustomDuration();
  setStudyPlan($('focus-preset').value === 'custom' ? state.customMinutes : Number($('focus-preset').value), $('focus-preset').value);
});
$('custom-minutes').addEventListener('change', () => {
  const value = Math.min(600, Math.max(1, Math.round(Number($('custom-minutes').value) || 1)));
  $('custom-minutes').value = value;
  state.customMinutes = value;
  setStudyPlan(value, 'custom');
});

function renderTasks() {
  const list = $('task-list'); list.replaceChildren();
  state.tasks.forEach((task) => {
    const row = document.createElement('div'); row.className = `task-item${task.done ? ' completed' : ''}`;
    const checkbox = document.createElement('input'); checkbox.type = 'checkbox'; checkbox.checked = !!task.done; checkbox.setAttribute('aria-label', `Complete ${task.text}`);
    checkbox.addEventListener('change', () => { task.done = checkbox.checked; if (task.done) logEvent('task', `Finished: ${task.text}`); save(); renderTasks(); });
    const label = document.createElement('span'); label.className = 'task-text'; label.textContent = task.text;
    const remove = document.createElement('button'); remove.className = 'delete-task'; remove.type = 'button'; remove.textContent = '×'; remove.setAttribute('aria-label', `Delete ${task.text}`);
    remove.disabled = !!state.runningUntil;
    remove.addEventListener('click', () => { if (state.runningUntil) return; state.tasks = state.tasks.filter((entry) => entry.id !== task.id); save(); renderTasks(); });
    row.append(checkbox, label, remove); list.append(row);
  });
  if (!state.tasks.length) { const empty = document.createElement('div'); empty.className = 'empty-tasks'; empty.textContent = 'A clear mind starts with one small thing.'; list.append(empty); }
  const remaining = state.tasks.filter((task) => !task.done).length;
  const tasksCard = document.querySelector('.tasks-card');
  tasksCard.classList.toggle('session-running', !!state.runningUntil && state.mode === 'focus');
  $('task-progress').value = state.tasks.length - remaining;
  $('task-progress').max = Math.max(1, state.tasks.length);
  $('task-progress').setAttribute('aria-label', `${state.tasks.length - remaining} of ${state.tasks.length} tasks complete`);
  $('task-count').textContent = state.tasks.length;
  $('tasks-remaining').textContent = state.tasks.length ? `${remaining} thing${remaining === 1 ? '' : 's'} left to do` : 'Nothing on your list yet';
  $('clear-completed').hidden = !state.tasks.some((task) => task.done);
  $('task-input').disabled = !!state.runningUntil;
  $('task-input').placeholder = state.runningUntil ? 'Pause the timer to edit tasks' : 'What are you working on?';
  $('task-form').querySelector('button').disabled = !!state.runningUntil;
  $('clear-completed').disabled = !!state.runningUntil;
  tasksCard.classList.toggle('tasks-locked', !!state.runningUntil);
}
$('task-form').addEventListener('submit', (event) => {
  event.preventDefault(); if (state.runningUntil) return; const input = $('task-input'), value = input.value.trim(); if (!value) return;
  state.tasks.push({ id: crypto.randomUUID(), text: value, done: false }); input.value = ''; save(); renderTasks(); input.focus();
});
$('clear-completed').addEventListener('click', () => { if (state.runningUntil) return; state.tasks = state.tasks.filter((task) => !task.done); save(); renderTasks(); });
$('notes-input').value = state.notes;
$('notes-input').addEventListener('input', (event) => { state.notes = event.target.value; save(); $('notes-status').textContent = 'Saved'; });
$('today-date').textContent = new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric', year: 'numeric' }).format(new Date());
const viewButton = $('focus-view-toggle');
function updateFocusView(active) {
  document.body.classList.toggle('focus-view', active);
  viewButton.innerHTML = '<svg class="icon" aria-hidden="true"><use href="#i-expand"/></svg><span>' + (active ? 'Exit focus view' : 'Focus view') + '</span>';
  viewButton.setAttribute('aria-label', active ? 'Exit fullscreen focus mode' : 'Enter fullscreen focus mode');
}
viewButton.addEventListener('click', async () => {
  if (document.body.classList.contains('focus-view')) {
    updateFocusView(false);
    if (document.fullscreenElement) await document.exitFullscreen().catch(() => {});
  } else {
    updateFocusView(true);
    await document.documentElement.requestFullscreen?.().catch(() => {});
  }
});
document.addEventListener('fullscreenchange', () => {
  if (!document.fullscreenElement && document.body.classList.contains('focus-view')) updateFocusView(false);
});
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && document.body.classList.contains('focus-view') && !document.fullscreenElement) updateFocusView(false);
  if (event.repeat || event.altKey || event.ctrlKey || event.metaKey || event.isComposing) return;
  const target = event.target;
  if (target instanceof HTMLElement && (target.isContentEditable || target.closest('input, textarea, select'))) return;
  if (event.key.toLowerCase() === 't') {
    event.preventDefault();
    document.querySelector(`.mode[data-mode="${state.mode === 'stopwatch' ? state.previousMode : 'stopwatch'}"]`).click();
  } else if (event.code === 'Space') {
    if (target instanceof HTMLElement && target.closest('button, a')) return;
    event.preventDefault(); $('start-timer').click();
  }
});
tick(); renderTasks(); renderHistory(); save(); setInterval(tick, 250);
