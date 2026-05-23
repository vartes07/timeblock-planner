/* ============================================================
   TIMEBLOCK PLANNER — script.js
   Vanilla JS · localStorage · No frameworks
   ============================================================ */

// ===== CONSTANTS =====
const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const DAY_SHORT = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'];

// Planner starts at 5 AM, ends at 11 PM (18 slots)
const START_HOUR = 5;
const END_HOUR = 23;
const TOTAL_HOURS = END_HOUR - START_HOUR;

// Slot height in px — must match CSS variable --slot-height
const SLOT_HEIGHT = 54;

// ===== STATE =====
let blocks = [];         // Array of block objects
let contextTarget = null; // Currently right-clicked block id

// ===== DOM REFERENCES =====
const modalOverlay  = document.getElementById('modalOverlay');
const modal         = document.getElementById('modal');
const modalTitle    = document.getElementById('modalTitle');
const blockForm     = document.getElementById('blockForm');
const openModalBtn  = document.getElementById('openModalBtn');
const closeModalBtn = document.getElementById('closeModalBtn');
const cancelBtn     = document.getElementById('cancelBtn');
const submitBtn     = document.getElementById('submitBtn');
const contextMenu   = document.getElementById('contextMenu');
const ctxEdit       = document.getElementById('ctxEdit');
const ctxDelete     = document.getElementById('ctxDelete');
const timeGutter    = document.getElementById('timeGutter');
const dayColumns    = document.getElementById('dayColumns');
const weekLabel     = document.getElementById('weekLabel');

// Form fields
const editId        = document.getElementById('editId');
const blockTitle    = document.getElementById('blockTitle');
const blockDesc     = document.getElementById('blockDesc');
const blockDay      = document.getElementById('blockDay');
const blockCategory = document.getElementById('blockCategory');
const blockStart    = document.getElementById('blockStart');
const blockEnd      = document.getElementById('blockEnd');
const blockColor    = document.getElementById('blockColor');

// ===== INITIALISE =====
function init() {
  loadFromStorage();
  renderWeekLabel();
  buildTimeGutter();
  buildDayColumns();
  renderAllBlocks();
  drawCurrentTimeLine();
  setInterval(drawCurrentTimeLine, 60000); // update every minute
}

// ===== STORAGE =====
function loadFromStorage() {
  const saved = localStorage.getItem('timeblock_planner_v1');
  if (saved) {
    try { blocks = JSON.parse(saved); }
    catch (e) { blocks = []; }
  }
}

function saveToStorage() {
  localStorage.setItem('timeblock_planner_v1', JSON.stringify(blocks));
}

// ===== WEEK LABEL =====
function renderWeekLabel() {
  const now = new Date();
  // Find Monday of current week
  const day = now.getDay(); // 0=Sun
  const diff = (day === 0) ? -6 : 1 - day;
  const monday = new Date(now);
  monday.setDate(now.getDate() + diff);
  const sunday = new Date(monday);
  sunday.setDate(monday.getDate() + 6);

  const fmt = (d) => d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
  weekLabel.textContent = `${fmt(monday)} – ${fmt(sunday)} ${now.getFullYear()}`;
}

// ===== BUILD TIME GUTTER =====
function buildTimeGutter() {
  timeGutter.innerHTML = '';
  for (let h = START_HOUR; h < END_HOUR; h++) {
    const label = document.createElement('div');
    label.className = 'time-label';
    label.textContent = formatHour(h);
    timeGutter.appendChild(label);
  }
}

function formatHour(h) {
  const suffix = h < 12 ? 'am' : 'pm';
  const display = h % 12 === 0 ? 12 : h % 12;
  return `${display}${suffix}`;
}

// ===== BUILD DAY COLUMNS =====
function buildDayColumns() {
  dayColumns.innerHTML = '';

  const today = new Date();
  const todayDayIndex = (today.getDay() + 6) % 7; // Convert Sun=0 to Mon=0

  DAYS.forEach((dayName, i) => {
    const col = document.createElement('div');
    col.className = 'day-col';
    col.dataset.day = i;

    // --- Header ---
    const header = document.createElement('div');
    header.className = 'day-col-header' + (i === todayDayIndex ? ' today' : '');

    // Calculate the date for this day
    const now = new Date();
    const dayOffset = (now.getDay() + 6) % 7;
    const diff = i - dayOffset;
    const colDate = new Date(now);
    colDate.setDate(now.getDate() + diff);

    const dayNameEl = document.createElement('div');
    dayNameEl.className = 'day-name';
    dayNameEl.textContent = DAY_SHORT[i];

    const dayDateEl = document.createElement('div');
    dayDateEl.className = 'day-date';
    dayDateEl.textContent = colDate.getDate();

    header.appendChild(dayNameEl);
    header.appendChild(dayDateEl);
    col.appendChild(header);

    // --- Slots container ---
    const slotsEl = document.createElement('div');
    slotsEl.className = 'day-slots';
    slotsEl.id = `slots-${i}`;

    // Draw hourly row lines
    for (let h = START_HOUR; h < END_HOUR; h++) {
      const row = document.createElement('div');
      row.className = 'slot-row';
      slotsEl.appendChild(row);
    }

    // Empty hint
    const hint = document.createElement('div');
    hint.className = 'empty-hint';
    hint.innerHTML = `
      <div class="empty-hint-icon">
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
      </div>
      <span class="empty-hint-text">Add block</span>
    `;
    hint.addEventListener('click', () => openModal(null, i));
    slotsEl.appendChild(hint);

    col.appendChild(slotsEl);
    dayColumns.appendChild(col);
  });
}

// ===== RENDER ALL BLOCKS =====
function renderAllBlocks() {
  // Clear existing block elements only (leave slot rows)
  document.querySelectorAll('.time-block').forEach(el => el.remove());
  // Remove current time line (will be re-added)
  document.querySelectorAll('.current-time-line').forEach(el => el.remove());

  blocks.forEach(block => renderBlock(block));
}

function renderBlock(block) {
  const slotsEl = document.getElementById(`slots-${block.day}`);
  if (!slotsEl) return;

  const topPx  = timeToY(block.start);
  const botPx  = timeToY(block.end);
  const height = Math.max(botPx - topPx, 20); // minimum 20px

  const el = document.createElement('div');
  el.className = 'time-block' + (height < 45 ? ' compact' : '');
  el.dataset.id = block.id;

  // Colour
  el.style.background = block.color;
  el.style.borderColor = adjustColor(block.color, 30);
  el.style.top  = `${topPx}px`;
  el.style.height = `${height}px`;

  el.innerHTML = `
    <div class="block-category-badge">${block.category}</div>
    <div class="block-title">${escapeHtml(block.title)}</div>
    <div class="block-time">${formatTime(block.start)} – ${formatTime(block.end)}</div>
    ${block.desc ? `<div class="block-desc">${escapeHtml(block.desc)}</div>` : ''}
  `;

  // Right-click → context menu
  el.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    showContextMenu(e.clientX, e.clientY, block.id);
  });

  // Click → edit
  el.addEventListener('click', () => openModal(block.id));

  slotsEl.appendChild(el);
}

// ===== TIME → PIXEL CONVERSION =====
function timeToY(timeStr) {
  // timeStr = "HH:MM"
  const [h, m] = timeStr.split(':').map(Number);
  const minutesFromStart = (h - START_HOUR) * 60 + m;
  return (minutesFromStart / 60) * SLOT_HEIGHT;
}

// ===== CURRENT TIME LINE =====
function drawCurrentTimeLine() {
  // Remove old line first
  document.querySelectorAll('.current-time-line').forEach(el => el.remove());

  const now = new Date();
  const todayDayIndex = (now.getDay() + 6) % 7; // 0 = Monday
  const h = now.getHours();
  const m = now.getMinutes();

  if (h < START_HOUR || h >= END_HOUR) return;

  const slotsEl = document.getElementById(`slots-${todayDayIndex}`);
  if (!slotsEl) return;

  const topPx = timeToY(`${h.toString().padStart(2,'0')}:${m.toString().padStart(2,'0')}`);
  const line = document.createElement('div');
  line.className = 'current-time-line';
  line.style.top = `${topPx}px`;
  slotsEl.appendChild(line);
}

// ===== MODAL =====
function openModal(blockId = null, preselectedDay = null) {
  blockForm.reset();
  editId.value = '';

  if (blockId) {
    // Edit mode
    const block = blocks.find(b => b.id === blockId);
    if (!block) return;
    modalTitle.textContent = 'Edit Time Block';
    submitBtn.textContent  = 'Save Changes';
    editId.value        = block.id;
    blockTitle.value    = block.title;
    blockDesc.value     = block.desc || '';
    blockDay.value      = block.day;
    blockCategory.value = block.category;
    blockStart.value    = block.start;
    blockEnd.value      = block.end;
    blockColor.value    = block.color;
  } else {
    // Add mode
    modalTitle.textContent = 'Add Time Block';
    submitBtn.textContent  = 'Save Block';
    blockColor.value = '#6366f1';
    if (preselectedDay !== null) blockDay.value = preselectedDay;
  }

  modalOverlay.classList.add('open');
  blockTitle.focus();
}

function closeModal() {
  modalOverlay.classList.remove('open');
}

// ===== FORM SUBMIT =====
blockForm.addEventListener('submit', (e) => {
  e.preventDefault();

  const start = blockStart.value;
  const end   = blockEnd.value;

  // Validate: end must be after start
  if (start >= end) {
    alert('End time must be after start time.');
    return;
  }

  const id = editId.value || generateId();

  const block = {
    id,
    title:    blockTitle.value.trim(),
    desc:     blockDesc.value.trim(),
    day:      parseInt(blockDay.value),
    category: blockCategory.value,
    start,
    end,
    color:    blockColor.value,
  };

  if (editId.value) {
    // Update existing
    const idx = blocks.findIndex(b => b.id === editId.value);
    if (idx !== -1) blocks[idx] = block;
  } else {
    // Add new
    blocks.push(block);
  }

  saveToStorage();
  closeModal();
  renderAllBlocks();
  drawCurrentTimeLine();
});

// ===== DELETE =====
function deleteBlock(id) {
  blocks = blocks.filter(b => b.id !== id);
  saveToStorage();
  renderAllBlocks();
  drawCurrentTimeLine();
}

// ===== CONTEXT MENU =====
function showContextMenu(x, y, blockId) {
  contextTarget = blockId;
  contextMenu.style.left = `${x}px`;
  contextMenu.style.top  = `${y}px`;
  contextMenu.classList.add('open');

  // Adjust if off-screen
  requestAnimationFrame(() => {
    const rect = contextMenu.getBoundingClientRect();
    if (rect.right > window.innerWidth)  contextMenu.style.left = `${x - rect.width}px`;
    if (rect.bottom > window.innerHeight) contextMenu.style.top = `${y - rect.height}px`;
  });
}

function hideContextMenu() {
  contextMenu.classList.remove('open');
  contextTarget = null;
}

ctxEdit.addEventListener('click', () => {
  if (contextTarget) openModal(contextTarget);
  hideContextMenu();
});

ctxDelete.addEventListener('click', () => {
  if (contextTarget && confirm('Delete this block?')) deleteBlock(contextTarget);
  hideContextMenu();
});

// Close context menu on any click elsewhere
document.addEventListener('click', (e) => {
  if (!contextMenu.contains(e.target)) hideContextMenu();
});

// ===== MODAL EVENT LISTENERS =====
openModalBtn.addEventListener('click', () => openModal());
closeModalBtn.addEventListener('click', closeModal);
cancelBtn.addEventListener('click', closeModal);

// Close on overlay click (outside modal box)
modalOverlay.addEventListener('click', (e) => {
  if (e.target === modalOverlay) closeModal();
});

// Close on Escape key
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    closeModal();
    hideContextMenu();
  }
});

// ===== UTILITY FUNCTIONS =====

// Generate a unique ID
function generateId() {
  return 'block_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8);
}

// Format "HH:MM" → "9:30 AM"
function formatTime(timeStr) {
  if (!timeStr) return '';
  const [h, m] = timeStr.split(':').map(Number);
  const suffix = h < 12 ? 'AM' : 'PM';
  const display = h % 12 === 0 ? 12 : h % 12;
  return `${display}:${m.toString().padStart(2, '0')} ${suffix}`;
}

// Escape HTML special characters to prevent XSS
function escapeHtml(str) {
  const map = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' };
  return str.replace(/[&<>"']/g, c => map[c]);
}

// Slightly lighten a hex color for border (simple approach)
function adjustColor(hex, amount) {
  let num = parseInt(hex.replace('#', ''), 16);
  let r = Math.min(255, ((num >> 16) & 0xff) + amount);
  let g = Math.min(255, ((num >> 8) & 0xff) + amount);
  let b = Math.min(255, (num & 0xff) + amount);
  return '#' + [r, g, b].map(v => v.toString(16).padStart(2, '0')).join('');
}

// ===== KICK OFF =====
init();