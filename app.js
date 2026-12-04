// BloomFocus - Logic & Web Audio Generator
const MODES = {
  pomodoro: { time: 25 * 60, label: "Temps de focus ✨" },
  shortBreak: { time: 5 * 60, label: "Petite pause thé 🍵" },
  longBreak: { time: 15 * 60, label: "Grande pause détente 🌸" }
};

let currentMode = 'pomodoro';
let timeLeft = MODES[currentMode].time;
let totalTime = MODES[currentMode].time;
let timerId = null;
let isRunning = false;

// Audio context for ambient sounds
let audioCtx = null;
let ambientSource = null;
let ambientGain = null;
let currentAmbient = 'none';

// DOM Elements
const timeDisplay = document.getElementById('timeDisplay');
const currentModeLabel = document.getElementById('currentModeLabel');
const startBtn = document.getElementById('startBtn');
const resetBtn = document.getElementById('resetBtn');
const modeButtons = document.querySelectorAll('.mode-btn');
const themeButtons = document.querySelectorAll('.theme-btn');
const ambientButtons = document.querySelectorAll('.chip');
const progressCircle = document.getElementById('progressCircle');

// Tasks & Stats elements
const taskForm = document.getElementById('taskForm');
const taskInput = document.getElementById('taskInput');
const taskList = document.getElementById('taskList');
const taskCounter = document.getElementById('taskCounter');
const sessionsCompletedElem = document.getElementById('sessionsCompleted');
const minutesFocusedElem = document.getElementById('minutesFocused');

// Local Storage Keys
const STORAGE_TASKS = 'bloom_tasks';
const STORAGE_STATS = 'bloom_stats';
const STORAGE_THEME = 'bloom_theme';

let tasks = JSON.parse(localStorage.getItem(STORAGE_TASKS)) || [
  { id: 1, text: "Organiser ma semaine d'études 🌸", done: true },
  { id: 2, text: "Avancer sur mon projet Machine Learning 💻", done: false },
  { id: 3, text: "Boire un grand verre d'eau 💧", done: false }
];

let stats = JSON.parse(localStorage.getItem(STORAGE_STATS)) || {
  sessions: 0,
  minutes: 0
};

// Init Theme
const savedTheme = localStorage.getItem(STORAGE_THEME) || 'rose';
setTheme(savedTheme);

function setTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  localStorage.setItem(STORAGE_THEME, theme);
  themeButtons.forEach(btn => {
    btn.classList.toggle('active', btn.dataset.setTheme === theme);
  });
}

// Timer Functions
function updateDisplay() {
  const minutes = Math.floor(timeLeft / 60);
  const seconds = timeLeft % 60;
  timeDisplay.textContent = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;

  // Update browser tab title
  document.title = `${timeDisplay.textContent} • BloomFocus 🌸`;

  // Update circular progress (circumference is ~283 for r=45)
  const offset = 283 - (timeLeft / totalTime) * 283;
  progressCircle.style.strokeDashoffset = offset;
}

function startTimer() {
  if (isRunning) {
    // Pause
    clearInterval(timerId);
    isRunning = false;
    startBtn.textContent = 'Reprendre ✨';
    return;
  }

  isRunning = true;
  startBtn.textContent = 'Pause ⏸️';

  timerId = setInterval(() => {
    if (timeLeft > 0) {
      timeLeft--;
      updateDisplay();
    } else {
      clearInterval(timerId);
      isRunning = false;
      startBtn.textContent = 'Démarrer ✨';
      handleTimerComplete();
    }
  }, 1000);
}

function handleTimerComplete() {
  // Beep notification
  playGentleChime();

  if (currentMode === 'pomodoro') {
    stats.sessions += 1;
    stats.minutes += Math.round(MODES.pomodoro.time / 60);
    saveStats();
    alert("Bravo ! Session de focus terminée avec succès 🌸 ! Prends une pause bien méritée 🍵");
    switchMode('shortBreak');
  } else {
    alert("Pause terminée ! Prête à reprendre le travail ? ✨");
    switchMode('pomodoro');
  }
}

function resetTimer() {
  clearInterval(timerId);
  isRunning = false;
  startBtn.textContent = 'Démarrer ✨';
  timeLeft = MODES[currentMode].time;
  totalTime = MODES[currentMode].time;
  updateDisplay();
}

function switchMode(mode) {
  currentMode = mode;
  totalTime = MODES[mode].time;
  timeLeft = totalTime;
  currentModeLabel.textContent = MODES[mode].label;

  modeButtons.forEach(btn => {
    btn.classList.toggle('active', btn.dataset.mode === mode);
  });

  resetTimer();
}

// Chime synthesizer
function playGentleChime() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(587.33, ctx.currentTime); // D5
    osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.4); // A5
    gain.gain.setValueAtTime(0.2, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 1.2);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 1.2);
  } catch (e) {
    console.log("Audio non disponible", e);
  }
}

// Ambient Sound Generator (Rain & White/Pink noise in pure Web Audio)
function setAmbient(type) {
  currentAmbient = type;
  ambientButtons.forEach(btn => {
    btn.classList.toggle('active', btn.dataset.ambient === type);
  });

  if (ambientSource) {
    try {
      ambientSource.stop();
      ambientSource.disconnect();
    } catch(e) {}
    ambientSource = null;
  }

  if (type === 'none') return;

  if (!audioCtx) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume();
  }

  const bufferSize = 2 * audioCtx.sampleRate;
  const noiseBuffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
  const output = noiseBuffer.getChannelData(0);

  if (type === 'rain') {
    // Pink noise / rain simulation
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      output[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.04;
      b6 = white * 0.115926;
    }
  } else if (type === 'cafe') {
    // Low frequency warm cafe rumble
    let lastOut = 0.0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      output[i] = (lastOut + (0.02 * white)) / 1.02;
      lastOut = output[i];
      output[i] *= 1.8;
    }
  }

  ambientSource = audioCtx.createBufferSource();
  ambientSource.buffer = noiseBuffer;
  ambientSource.loop = true;

  ambientGain = audioCtx.createGain();
  ambientGain.gain.setValueAtTime(0.12, audioCtx.currentTime);

  ambientSource.connect(ambientGain);
  ambientGain.connect(audioCtx.destination);
  ambientSource.start();
}

// Tasks Management
function renderTasks() {
  taskList.innerHTML = '';
  tasks.forEach(task => {
    const li = document.createElement('li');
    li.className = `task-item ${task.done ? 'done' : ''}`;
    li.innerHTML = `
      <label style="display:flex; align-items:center; cursor:pointer; flex:1;">
        <input type="checkbox" ${task.done ? 'checked' : ''} data-id="${task.id}">
        <span>${escapeHtml(task.text)}</span>
      </label>
      <button class="task-del-btn" data-id="${task.id}">×</button>
    `;
    taskList.appendChild(li);
  });

  const doneCount = tasks.filter(t => t.done).length;
  taskCounter.textContent = `${doneCount} / ${tasks.length}`;
  localStorage.setItem(STORAGE_TASKS, JSON.stringify(tasks));
}

function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

taskForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const text = taskInput.value.trim();
  if (!text) return;
  tasks.push({ id: Date.now(), text, done: false });
  taskInput.value = '';
  renderTasks();
});

taskList.addEventListener('click', (e) => {
  const id = Number(e.target.dataset.id);
  if (!id) return;

  if (e.target.matches('input[type="checkbox"]')) {
    const task = tasks.find(t => t.id === id);
    if (task) task.done = e.target.checked;
    renderTasks();
  } else if (e.target.matches('.task-del-btn')) {
    tasks = tasks.filter(t => t.id !== id);
    renderTasks();
  }
});

// Stats
function saveStats() {
  localStorage.setItem(STORAGE_STATS, JSON.stringify(stats));
  renderStats();
}

function renderStats() {
  sessionsCompletedElem.textContent = stats.sessions;
  minutesFocusedElem.textContent = stats.minutes;
}

// Event Listeners
startBtn.addEventListener('click', startTimer);
resetBtn.addEventListener('click', resetTimer);

modeButtons.forEach(btn => {
  btn.addEventListener('click', () => switchMode(btn.dataset.mode));
});

themeButtons.forEach(btn => {
  btn.addEventListener('click', () => setTheme(btn.dataset.setTheme));
});

ambientButtons.forEach(btn => {
  btn.addEventListener('click', () => setAmbient(btn.dataset.ambient));
});

// Initial Render
updateDisplay();
renderTasks();
renderStats();
