// ========== STORAGE ==========
function load(key, fallback) {
    try {
        const data = localStorage.getItem('focusflow_' + key);
        return data ? JSON.parse(data) : fallback;
    } catch {
        return fallback;
    }
}

function save(key, data) {
    localStorage.setItem('focusflow_' + key, JSON.stringify(data));
}

// ========== TAB NAVIGATION ==========
const tabs = document.querySelectorAll('.tab');
const panels = document.querySelectorAll('.panel');

tabs.forEach(tab => {
    tab.addEventListener('click', () => {
        tabs.forEach(t => t.classList.remove('active'));
        panels.forEach(p => p.classList.remove('active'));
        tab.classList.add('active');
        document.getElementById(tab.dataset.tab).classList.add('active');
    });
});

// ========== TASKS MODULE ==========
let tasks = load('tasks', []);

const taskInput = document.getElementById('task-input');
const taskAddBtn = document.getElementById('task-add');
const taskList = document.getElementById('task-list');
const taskDoneList = document.getElementById('task-done-list');
const taskClearDone = document.getElementById('task-clear-done');

function renderTasks() {
    const pending = tasks.filter(t => !t.done);
    const done = tasks.filter(t => t.done);

    taskList.innerHTML = pending.length === 0
        ? '<li class="empty-state">Nenhuma tarefa ainda. Adicione uma!</li>'
        : '';
    taskDoneList.innerHTML = '';

    pending.forEach(t => taskList.appendChild(createTaskEl(t)));
    done.forEach(t => taskDoneList.appendChild(createTaskEl(t)));
    save('tasks', tasks);
}

function createTaskEl(task) {
    const li = document.createElement('li');
    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.checked = task.done;
    cb.addEventListener('change', () => {
        task.done = cb.checked;
        renderTasks();
    });

    const span = document.createElement('span');
    span.className = 'item-text';
    span.textContent = task.text;

    const del = document.createElement('button');
    del.className = 'item-delete';
    del.textContent = '×';
    del.addEventListener('click', () => {
        tasks = tasks.filter(t => t.id !== task.id);
        renderTasks();
    });

    li.append(cb, span, del);
    return li;
}

function addTask() {
    const text = taskInput.value.trim();
    if (!text) return;
    tasks.push({ id: Date.now(), text, done: false, createdAt: new Date().toISOString() });
    taskInput.value = '';
    taskInput.focus();
    renderTasks();
}

taskAddBtn.addEventListener('click', addTask);
taskInput.addEventListener('keydown', e => { if (e.key === 'Enter') addTask(); });
taskClearDone.addEventListener('click', () => {
    tasks = tasks.filter(t => !t.done);
    renderTasks();
});

renderTasks();

// ========== HABITS MODULE ==========
let habits = load('habits', []);

const habitInput = document.getElementById('habit-input');
const habitAddBtn = document.getElementById('habit-add');
const habitList = document.getElementById('habit-list');
const habitProgress = document.getElementById('habit-progress');
const habitProgressText = document.getElementById('habit-progress-text');

function getTodayStr() {
    return new Date().toISOString().slice(0, 10);
}

function resetHabitsIfNewDay() {
    const today = getTodayStr();
    let changed = false;
    habits.forEach(h => {
        if (h.lastChecked !== today && h.checkedToday) {
            // Yesterday was checked, streak continues
            h.checkedToday = false;
            changed = true;
        }
        if (h.lastChecked && h.lastChecked !== today) {
            // Check if streak should break (missed a day)
            const last = new Date(h.lastChecked);
            const now = new Date(today);
            const diffDays = Math.floor((now - last) / (1000 * 60 * 60 * 24));
            if (diffDays > 1 && !h.checkedToday) {
                h.streak = 0;
                changed = true;
            }
        }
    });
    if (changed) save('habits', habits);
}

function renderHabits() {
    resetHabitsIfNewDay();
    const today = getTodayStr();
    const total = habits.length;
    const checked = habits.filter(h => h.lastChecked === today && h.checkedToday).length;
    const pct = total > 0 ? (checked / total) * 100 : 0;

    habitProgress.style.width = pct + '%';
    habitProgressText.textContent = `${checked} de ${total} hábitos hoje`;

    habitList.innerHTML = habits.length === 0
        ? '<li class="empty-state">Adicione seus hábitos diários!</li>'
        : '';

    habits.forEach(h => {
        const li = document.createElement('li');

        const cb = document.createElement('input');
        cb.type = 'checkbox';
        cb.checked = h.lastChecked === today && h.checkedToday;
        cb.addEventListener('change', () => {
            h.checkedToday = cb.checked;
            if (cb.checked) {
                if (h.lastChecked !== today) {
                    h.streak = (h.streak || 0) + 1;
                }
                h.lastChecked = today;
            } else {
                h.streak = Math.max(0, (h.streak || 0) - 1);
                h.checkedToday = false;
            }
            renderHabits();
        });

        const span = document.createElement('span');
        span.className = 'item-text';
        span.textContent = h.name;

        const streak = document.createElement('span');
        streak.className = 'habit-streak' + ((h.streak || 0) > 3 ? ' fire' : '');
        streak.textContent = (h.streak || 0) > 0
            ? ((h.streak > 3 ? '🔥 ' : '⚡ ') + h.streak + ' dias')
            : '';

        const del = document.createElement('button');
        del.className = 'item-delete';
        del.textContent = '×';
        del.addEventListener('click', () => {
            habits = habits.filter(x => x.id !== h.id);
            renderHabits();
        });

        li.append(cb, span, streak, del);
        habitList.appendChild(li);
    });

    save('habits', habits);
}

function addHabit() {
    const name = habitInput.value.trim();
    if (!name) return;
    habits.push({ id: Date.now(), name, streak: 0, lastChecked: null, checkedToday: false });
    habitInput.value = '';
    habitInput.focus();
    renderHabits();
}

habitAddBtn.addEventListener('click', addHabit);
habitInput.addEventListener('keydown', e => { if (e.key === 'Enter') addHabit(); });

renderHabits();

// ========== POMODORO MODULE ==========
let pomoState = load('pomodoro', {
    focusMin: 25, breakMin: 5, longBreakMin: 15,
    completedToday: 0, lastDate: getTodayStr(), cycleCount: 0
});

// Reset daily counter
if (pomoState.lastDate !== getTodayStr()) {
    pomoState.completedToday = 0;
    pomoState.lastDate = getTodayStr();
    save('pomodoro', pomoState);
}

const pomoTimer = document.getElementById('pomo-timer');
const pomoModeLabel = document.getElementById('pomo-mode-label');
const pomoRing = document.getElementById('pomo-ring');
const pomoCount = document.getElementById('pomo-count');
const pomoStartBtn = document.getElementById('pomo-start');
const pomoPauseBtn = document.getElementById('pomo-pause');
const pomoResetBtn = document.getElementById('pomo-reset');
const pomoFocusInput = document.getElementById('pomo-focus-min');
const pomoBreakInput = document.getElementById('pomo-break-min');
const pomoLongInput = document.getElementById('pomo-long-min');

let pomoInterval = null;
let pomoSeconds = pomoState.focusMin * 60;
let pomoTotalSeconds = pomoSeconds;
let pomoRunning = false;
let pomoMode = 'focus'; // 'focus', 'break', 'longbreak'

const RING_CIRCUMFERENCE = 2 * Math.PI * 90; // ~565.48

pomoFocusInput.value = pomoState.focusMin;
pomoBreakInput.value = pomoState.breakMin;
pomoLongInput.value = pomoState.longBreakMin;
pomoCount.textContent = pomoState.completedToday;

function updatePomoDisplay() {
    const min = Math.floor(pomoSeconds / 60).toString().padStart(2, '0');
    const sec = (pomoSeconds % 60).toString().padStart(2, '0');
    pomoTimer.textContent = `${min}:${sec}`;

    const progress = pomoTotalSeconds > 0 ? (pomoSeconds / pomoTotalSeconds) : 0;
    const offset = RING_CIRCUMFERENCE * (1 - progress);
    pomoRing.style.strokeDasharray = RING_CIRCUMFERENCE;
    pomoRing.style.strokeDashoffset = offset;
}

function pomoBeep() {
    try {
        const ctx = new (window.AudioContext || window.webkitAudioContext)();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.frequency.value = 800;
        gain.gain.value = 0.3;
        osc.start();
        osc.stop(ctx.currentTime + 0.3);
        setTimeout(() => {
            const osc2 = ctx.createOscillator();
            const gain2 = ctx.createGain();
            osc2.connect(gain2);
            gain2.connect(ctx.destination);
            osc2.frequency.value = 1000;
            gain2.gain.value = 0.3;
            osc2.start();
            osc2.stop(ctx.currentTime + 0.3);
        }, 350);
    } catch {}
}

function pomoTick() {
    if (pomoSeconds <= 0) {
        clearInterval(pomoInterval);
        pomoInterval = null;
        pomoRunning = false;
        pomoBeep();

        if (pomoMode === 'focus') {
            pomoState.completedToday++;
            pomoState.cycleCount++;
            pomoCount.textContent = pomoState.completedToday;
            save('pomodoro', pomoState);

            // Decide next mode
            if (pomoState.cycleCount % 4 === 0) {
                switchPomoMode('longbreak');
            } else {
                switchPomoMode('break');
            }
        } else {
            switchPomoMode('focus');
        }

        pomoStartBtn.disabled = false;
        pomoPauseBtn.disabled = true;
        return;
    }
    pomoSeconds--;
    updatePomoDisplay();
}

function switchPomoMode(mode) {
    pomoMode = mode;
    if (mode === 'focus') {
        pomoSeconds = parseInt(pomoFocusInput.value) * 60 || 25 * 60;
        pomoModeLabel.textContent = 'Foco';
        pomoRing.style.stroke = 'var(--accent)';
    } else if (mode === 'break') {
        pomoSeconds = parseInt(pomoBreakInput.value) * 60 || 5 * 60;
        pomoModeLabel.textContent = 'Pausa';
        pomoRing.style.stroke = '#4ecdc4';
    } else {
        pomoSeconds = parseInt(pomoLongInput.value) * 60 || 15 * 60;
        pomoModeLabel.textContent = 'Pausa Longa';
        pomoRing.style.stroke = '#f9ca24';
    }
    pomoTotalSeconds = pomoSeconds;
    updatePomoDisplay();
}

pomoStartBtn.addEventListener('click', () => {
    if (pomoRunning) return;
    pomoRunning = true;
    pomoStartBtn.disabled = true;
    pomoPauseBtn.disabled = false;
    pomoInterval = setInterval(pomoTick, 1000);
});

pomoPauseBtn.addEventListener('click', () => {
    if (!pomoRunning) return;
    pomoRunning = false;
    clearInterval(pomoInterval);
    pomoInterval = null;
    pomoStartBtn.disabled = false;
    pomoPauseBtn.disabled = true;
});

pomoResetBtn.addEventListener('click', () => {
    pomoRunning = false;
    clearInterval(pomoInterval);
    pomoInterval = null;
    switchPomoMode('focus');
    pomoState.cycleCount = 0;
    pomoStartBtn.disabled = false;
    pomoPauseBtn.disabled = true;
});

// Save settings on change
[pomoFocusInput, pomoBreakInput, pomoLongInput].forEach(input => {
    input.addEventListener('change', () => {
        pomoState.focusMin = parseInt(pomoFocusInput.value) || 25;
        pomoState.breakMin = parseInt(pomoBreakInput.value) || 5;
        pomoState.longBreakMin = parseInt(pomoLongInput.value) || 15;
        save('pomodoro', pomoState);
        if (!pomoRunning) switchPomoMode(pomoMode);
    });
});

updatePomoDisplay();

// ========== DUMP MODULE ==========
let thoughts = load('thoughts', []);

const dumpInput = document.getElementById('dump-input');
const dumpSaveBtn = document.getElementById('dump-save');
const dumpList = document.getElementById('dump-list');

function renderThoughts() {
    dumpList.innerHTML = thoughts.length === 0
        ? '<li class="empty-state">Sem pensamentos salvos. Joga aqui o que vier!</li>'
        : '';

    thoughts.forEach(t => {
        const li = document.createElement('li');
        li.className = 'dump-note';

        const header = document.createElement('div');
        header.className = 'dump-note-header';

        const time = document.createElement('span');
        time.className = 'dump-note-time';
        const d = new Date(t.createdAt);
        time.textContent = d.toLocaleDateString('pt-BR') + ' ' + d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

        const del = document.createElement('button');
        del.className = 'item-delete';
        del.style.opacity = '1';
        del.textContent = '×';
        del.addEventListener('click', () => {
            thoughts = thoughts.filter(x => x.id !== t.id);
            renderThoughts();
        });

        header.append(time, del);

        const text = document.createElement('div');
        text.className = 'dump-note-text';
        text.textContent = t.text;

        li.append(header, text);
        dumpList.appendChild(li);
    });

    save('thoughts', thoughts);
}

function addThought() {
    const text = dumpInput.value.trim();
    if (!text) return;
    thoughts.unshift({ id: Date.now(), text, createdAt: new Date().toISOString() });
    dumpInput.value = '';
    dumpInput.focus();
    renderThoughts();
}

dumpSaveBtn.addEventListener('click', addThought);
dumpInput.addEventListener('keydown', e => {
    if (e.key === 'Enter' && e.ctrlKey) addThought();
});

renderThoughts();

// ========== REVIEW MODULE (REVISÃO ESPAÇADA) ==========
const REVIEW_INTERVALS = [1, 3, 7, 14, 30]; // dias entre revisões

let reviews = load('reviews', []);

const reviewInput = document.getElementById('review-input');
const reviewAddBtn = document.getElementById('review-add');
const reviewDueList = document.getElementById('review-due-list');
const reviewUpcomingList = document.getElementById('review-upcoming-list');
const reviewDueCount = document.getElementById('review-due-count');
const reviewTotalCount = document.getElementById('review-total-count');

function getReviewNextDate(card) {
    if (card.level >= REVIEW_INTERVALS.length) return null; // dominado
    const last = new Date(card.lastReviewed);
    const next = new Date(last);
    next.setDate(next.getDate() + REVIEW_INTERVALS[card.level]);
    return next.toISOString().slice(0, 10);
}

function isReviewDue(card) {
    if (card.level >= REVIEW_INTERVALS.length) return false;
    const nextDate = getReviewNextDate(card);
    return nextDate && nextDate <= getTodayStr();
}

function renderReviews() {
    const due = reviews.filter(c => isReviewDue(c));
    const mastered = reviews.filter(c => c.level >= REVIEW_INTERVALS.length);
    const upcoming = reviews.filter(c => !isReviewDue(c) && c.level < REVIEW_INTERVALS.length);

    upcoming.sort((a, b) => {
        const dateA = getReviewNextDate(a) || '9999';
        const dateB = getReviewNextDate(b) || '9999';
        return dateA.localeCompare(dateB);
    });

    reviewDueCount.textContent = due.length;
    reviewTotalCount.textContent = reviews.length;

    reviewDueList.innerHTML = due.length === 0
        ? '<li class="empty-state">Nada para revisar agora. Tudo em dia!</li>'
        : '';
    due.forEach(card => reviewDueList.appendChild(createReviewCardEl(card, true)));

    reviewUpcomingList.innerHTML = '';
    if (upcoming.length === 0 && mastered.length === 0) {
        reviewUpcomingList.innerHTML = '<li class="empty-state">Adicione matérias que você estudou!</li>';
    }
    upcoming.forEach(card => reviewUpcomingList.appendChild(createReviewCardEl(card, false)));
    mastered.forEach(card => reviewUpcomingList.appendChild(createReviewCardEl(card, false)));

    save('reviews', reviews);
}

function createReviewCardEl(card, isDue) {
    const li = document.createElement('li');
    li.className = 'review-card';

    const header = document.createElement('div');
    header.className = 'review-card-header';

    const title = document.createElement('span');
    title.className = 'review-card-title';
    title.textContent = card.title;

    const del = document.createElement('button');
    del.className = 'item-delete';
    del.style.opacity = '1';
    del.textContent = '×';
    del.addEventListener('click', () => {
        reviews = reviews.filter(c => c.id !== card.id);
        renderReviews();
    });

    header.append(title, del);

    const meta = document.createElement('div');
    meta.className = 'review-card-meta';

    const levelDots = document.createElement('div');
    levelDots.className = 'review-card-level';
    for (let i = 0; i < REVIEW_INTERVALS.length; i++) {
        const dot = document.createElement('span');
        dot.className = 'review-level-dot';
        if (card.level >= REVIEW_INTERVALS.length) {
            dot.classList.add('mastered');
        } else if (i < card.level) {
            dot.classList.add('filled');
        }
        levelDots.appendChild(dot);
    }

    const dateInfo = document.createElement('span');
    dateInfo.className = 'review-card-date';

    if (card.level >= REVIEW_INTERVALS.length) {
        const badge = document.createElement('span');
        badge.className = 'review-mastered-badge';
        badge.textContent = '✓ Dominado!';
        meta.append(levelDots, badge);
    } else if (isDue) {
        dateInfo.textContent = 'Revisar agora!';
        dateInfo.style.color = 'var(--accent)';
        dateInfo.style.fontWeight = '600';
        meta.append(levelDots, dateInfo);
    } else {
        const nextDate = getReviewNextDate(card);
        if (nextDate) {
            const d = new Date(nextDate + 'T00:00:00');
            const todayDate = new Date(getTodayStr() + 'T00:00:00');
            const diffDays = Math.round((d - todayDate) / (1000 * 60 * 60 * 24));
            if (diffDays === 1) {
                dateInfo.textContent = 'Amanhã';
            } else {
                dateInfo.textContent = `Em ${diffDays} dias`;
            }
        }
        meta.append(levelDots, dateInfo);
    }

    li.append(header, meta);

    if (isDue) {
        const actions = document.createElement('div');
        actions.className = 'review-card-actions';

        const btnHard = document.createElement('button');
        btnHard.className = 'btn-review btn-review-hard';
        btnHard.textContent = 'Difícil (repetir)';
        btnHard.addEventListener('click', () => {
            card.level = 0;
            card.lastReviewed = new Date().toISOString();
            renderReviews();
        });

        const btnOk = document.createElement('button');
        btnOk.className = 'btn-review';
        btnOk.textContent = 'Lembrei!';
        btnOk.addEventListener('click', () => {
            card.level = Math.min(card.level + 1, REVIEW_INTERVALS.length);
            card.lastReviewed = new Date().toISOString();
            renderReviews();
        });

        actions.append(btnHard, btnOk);
        li.appendChild(actions);
    }

    return li;
}

function addReview() {
    const title = reviewInput.value.trim();
    if (!title) return;
    reviews.push({
        id: Date.now(),
        title,
        level: 0,
        lastReviewed: new Date().toISOString(),
        createdAt: new Date().toISOString()
    });
    reviewInput.value = '';
    reviewInput.focus();
    renderReviews();
}

reviewAddBtn.addEventListener('click', addReview);
reviewInput.addEventListener('keydown', e => { if (e.key === 'Enter') addReview(); });

renderReviews();
