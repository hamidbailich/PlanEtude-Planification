// ===== STATE =====
let state = {
  objectives: [],   // { id, title, subject, deadline }
  tasks: [],        // { id, objectiveId, title, date, duration, completed }
  currentWeekOffset: 0
};

// ===== PERSISTENCE =====
function save() {
  localStorage.setItem('planEtude', JSON.stringify(state));
}

function load() {
  const raw = localStorage.getItem('planEtude');
  if (raw) state = JSON.parse(raw);
}

// ===== UTILS =====
function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2);
}

function today() {
  return new Date().toISOString().slice(0, 10);
}

function getWeekDates(offset = 0) {
  const now = new Date();
  const day = now.getDay(); // 0=Sun
  const monday = new Date(now);
  monday.setDate(now.getDate() - ((day + 6) % 7) + offset * 7);
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    return d.toISOString().slice(0, 10);
  });
}

function formatDate(iso) {
  if (!iso) return '';
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
}

const DAY_NAMES = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];

function getObjectiveById(id) {
  return state.objectives.find(o => o.id === id);
}

function getTasksForObjective(objId) {
  return state.tasks.filter(t => t.objectiveId === objId);
}

function getProgress(objId) {
  const tasks = getTasksForObjective(objId);
  if (!tasks.length) return 0;
  return Math.round((tasks.filter(t => t.completed).length / tasks.length) * 100);
}

// ===== NAVIGATION =====
document.querySelectorAll('.nav-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
    btn.classList.add('active');
    document.getElementById('view-' + btn.dataset.view).classList.add('active');
    renderAll();
  });
});

// ===== RENDER ALL =====
function renderAll() {
  renderDashboard();
  renderObjectives();
  renderPlanning();
  renderProgress();
}

// ===== DASHBOARD =====
function renderDashboard() {
  const totalTasks = state.tasks.length;
  const doneTasks = state.tasks.filter(t => t.completed).length;
  const globalPct = totalTasks ? Math.round((doneTasks / totalTasks) * 100) : 0;

  document.getElementById('stat-objectives').textContent = state.objectives.length;
  document.getElementById('stat-tasks-done').textContent = doneTasks;
  document.getElementById('stat-tasks-total').textContent = totalTasks;
  document.getElementById('stat-progress').textContent = globalPct + '%';

  // Today tasks
  const todayTasks = state.tasks.filter(t => t.date === today());
  const todayList = document.getElementById('today-tasks');
  if (!todayTasks.length) {
    todayList.innerHTML = '<li class="empty-state">Aucune tâche planifiée aujourd\'hui.</li>';
  } else {
    todayList.innerHTML = todayTasks.map(t => {
      const obj = getObjectiveById(t.objectiveId);
      return `<li class="task-item ${t.completed ? 'completed' : ''}">
        <input type="checkbox" id="dt-${t.id}" ${t.completed ? 'checked' : ''} onchange="toggleTask('${t.id}')"/>
        <label for="dt-${t.id}">${t.title}</label>
        ${obj ? `<span class="task-badge">${obj.subject || obj.title}</span>` : ''}
        ${t.duration ? `<span class="task-duration">${t.duration} min</span>` : ''}
      </li>`;
    }).join('');
  }

  // Progress per objective
  const progList = document.getElementById('dashboard-progress-list');
  if (!state.objectives.length) {
    progList.innerHTML = '<p class="empty-state">Aucun objectif défini.</p>';
    return;
  }
  progList.innerHTML = state.objectives.map(obj => {
    const pct = getProgress(obj.id);
    return `<div style="margin-bottom:1rem">
      <div style="display:flex;justify-content:space-between;font-size:.88rem;margin-bottom:.3rem">
        <span>${obj.title}</span><span style="color:var(--primary);font-weight:700">${pct}%</span>
      </div>
      <div class="progress-bar-wrap">
        <div class="progress-bar ${pct === 100 ? 'done' : ''}" style="width:${pct}%"></div>
      </div>
    </div>`;
  }).join('');
}

// ===== OBJECTIVES =====
document.getElementById('objective-form').addEventListener('submit', e => {
  e.preventDefault();
  const title = document.getElementById('obj-title').value.trim();
  const subject = document.getElementById('obj-subject').value.trim();
  const deadline = document.getElementById('obj-deadline').value;
  if (!title) return;
  state.objectives.push({ id: uid(), title, subject, deadline });
  save();
  e.target.reset();
  renderAll();
});

function renderObjectives() {
  const container = document.getElementById('objectives-list');
  if (!state.objectives.length) {
    container.innerHTML = '<p class="empty-state" style="padding:.5rem 0">Aucun objectif pour l\'instant. Commence par en créer un !</p>';
    return;
  }
  container.innerHTML = state.objectives.map(obj => {
    const tasks = getTasksForObjective(obj.id);
    const pct = getProgress(obj.id);
    return `<div class="objective-card">
      <div class="objective-header">
        <div>
          <div class="objective-title">${obj.title}</div>
          <div class="objective-meta">
            ${obj.subject ? `📖 ${obj.subject}` : ''}
            ${obj.deadline ? ` · 🗓 Échéance : ${formatDate(obj.deadline)}` : ''}
          </div>
        </div>
        <div class="objective-actions">
          <button class="btn-danger" onclick="deleteObjective('${obj.id}')">Supprimer</button>
        </div>
      </div>
      <div class="progress-bar-wrap">
        <div class="progress-bar ${pct === 100 ? 'done' : ''}" style="width:${pct}%"></div>
      </div>
      <div class="progress-label">${pct}% complété · ${tasks.filter(t=>t.completed).length}/${tasks.length} tâches</div>
      <ul class="task-list">
        ${tasks.length ? tasks.map(t => `
          <li class="task-item ${t.completed ? 'completed' : ''}">
            <input type="checkbox" id="t-${t.id}" ${t.completed ? 'checked' : ''} onchange="toggleTask('${t.id}')"/>
            <label for="t-${t.id}">${t.title}</label>
            ${t.date ? `<span class="task-badge">📅 ${formatDate(t.date)}</span>` : ''}
            ${t.duration ? `<span class="task-duration">${t.duration} min</span>` : ''}
            <button class="btn-danger" onclick="deleteTask('${t.id}')">✕</button>
          </li>`).join('') : '<li class="empty-state">Aucune tâche. Ajoutes-en une !</li>'}
      </ul>
      <button class="add-task-btn" onclick="openTaskModal('${obj.id}')">+ Ajouter une tâche</button>
    </div>`;
  }).join('');
}

function deleteObjective(id) {
  if (!confirm('Supprimer cet objectif et toutes ses tâches ?')) return;
  state.objectives = state.objectives.filter(o => o.id !== id);
  state.tasks = state.tasks.filter(t => t.objectiveId !== id);
  save();
  renderAll();
}

// ===== TASKS =====
let modalTargetObjectiveId = null;
let modalTargetDate = null;

function openTaskModal(objectiveId = null, date = null) {
  modalTargetObjectiveId = objectiveId;
  modalTargetDate = date;

  // Populate objective select
  const sel = document.getElementById('task-objective');
  sel.innerHTML = state.objectives.map(o =>
    `<option value="${o.id}" ${o.id === objectiveId ? 'selected' : ''}>${o.title}</option>`
  ).join('');

  document.getElementById('task-date').value = date || today();
  document.getElementById('task-title').value = '';
  document.getElementById('task-duration').value = '';

  document.getElementById('modal-task').classList.remove('hidden');
  document.getElementById('modal-overlay').classList.remove('hidden');
  document.getElementById('task-title').focus();
}

function closeTaskModal() {
  document.getElementById('modal-task').classList.add('hidden');
  document.getElementById('modal-overlay').classList.add('hidden');
}

document.getElementById('modal-cancel').addEventListener('click', closeTaskModal);
document.getElementById('modal-overlay').addEventListener('click', closeTaskModal);

document.getElementById('task-form').addEventListener('submit', e => {
  e.preventDefault();
  const title = document.getElementById('task-title').value.trim();
  const objectiveId = document.getElementById('task-objective').value;
  const date = document.getElementById('task-date').value;
  const duration = parseInt(document.getElementById('task-duration').value) || null;
  if (!title || !objectiveId) return;
  state.tasks.push({ id: uid(), objectiveId, title, date, duration, completed: false });
  save();
  closeTaskModal();
  renderAll();
});

function toggleTask(id) {
  const task = state.tasks.find(t => t.id === id);
  if (task) { task.completed = !task.completed; save(); renderAll(); }
}

function deleteTask(id) {
  state.tasks = state.tasks.filter(t => t.id !== id);
  save();
  renderAll();
}

// ===== PLANNING =====
function renderPlanning() {
  const dates = getWeekDates(state.currentWeekOffset);
  const todayStr = today();

  // Week label
  document.getElementById('week-label').textContent =
    `${formatDate(dates[0])} – ${formatDate(dates[6])}`;

  const grid = document.getElementById('week-grid');
  grid.innerHTML = dates.map((date, i) => {
    const dayTasks = state.tasks.filter(t => t.date === date);
    const isToday = date === todayStr;
    const dayNum = new Date(date).getDate();

    return `<div class="day-col ${isToday ? 'today' : ''}">
      <div class="day-header">${DAY_NAMES[i]}</div>
      <div class="day-date">${dayNum}</div>
      <ul class="day-tasks">
        ${dayTasks.map(t => `
          <li class="day-task-item ${t.completed ? 'completed' : ''}" onclick="toggleTask('${t.id}')" title="${t.title}">
            ${t.completed ? '✓' : '·'} ${t.title.length > 18 ? t.title.slice(0,18)+'…' : t.title}
          </li>`).join('')}
      </ul>
      <button class="day-add-btn" onclick="openTaskModal(null, '${date}')">+ Ajouter</button>
    </div>`;
  }).join('');
}

document.getElementById('prev-week').addEventListener('click', () => {
  state.currentWeekOffset--;
  renderPlanning();
});

document.getElementById('next-week').addEventListener('click', () => {
  state.currentWeekOffset++;
  renderPlanning();
});

// ===== PROGRESS =====
function renderProgress() {
  const container = document.getElementById('progress-list');
  if (!state.objectives.length) {
    container.innerHTML = '<p class="empty-state">Aucun objectif défini.</p>';
    return;
  }
  container.innerHTML = state.objectives.map(obj => {
    const tasks = getTasksForObjective(obj.id);
    const done = tasks.filter(t => t.completed).length;
    const pct = getProgress(obj.id);
    return `<div class="progress-obj-card">
      <div class="progress-obj-title">
        <span>${obj.title} ${obj.subject ? `<small style="color:var(--gray-400);font-weight:400">· ${obj.subject}</small>` : ''}</span>
        <span class="progress-percent">${pct}%</span>
      </div>
      <div class="progress-bar-wrap">
        <div class="progress-bar ${pct === 100 ? 'done' : ''}" style="width:${pct}%"></div>
      </div>
      <div class="progress-tasks-summary">
        ${done} / ${tasks.length} tâches complétées
        ${obj.deadline ? ` · Échéance : ${formatDate(obj.deadline)}` : ''}
        ${pct === 100 ? ' 🎉 Objectif atteint !' : ''}
      </div>
    </div>`;
  }).join('');
}

// ===== INIT =====
load();
renderAll();
