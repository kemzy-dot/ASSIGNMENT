/* =========================================================
   My Lists - To-Do List App (HTML/CSS/JS only)
   ========================================================= */

/* ---------------- Constants ---------------- */
const STORAGE_KEY = 'todoListsApp_v1';
const THEME_KEY = 'todoListsTheme';

const SIZES = [
  { value: 'title',       label: 'Title' },
  { value: 'subtitle',    label: 'Sub-Title' },
  { value: 'heading',     label: 'Heading' },
  { value: 'subheading',  label: 'Sub-Heading' },
  { value: 'section',     label: 'Section' },
  { value: 'subsection',  label: 'Sub-Section' },
  { value: 'body',        label: 'Body' }
];
const SIZE_CLASS = {
  title:      'sz-title',
  subtitle:   'sz-subtitle',
  heading:    'sz-heading',
  subheading: 'sz-subheading',
  section:    'sz-section',
  subsection: 'sz-subsection',
  body:       'sz-body'
};

/* ---------------- State ---------------- */
let data = loadData();
let selectedId = null;
let editingItemId = null;
let drag = null;

function makeId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

function loadData() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.lists)) {
        parsed.lists.forEach(list => {
          list.id = list.id || makeId();
          list.items = Array.isArray(list.items) ? list.items : [];
          list.items.forEach(item => {
            item.id = item.id || makeId();
            item.size = SIZE_CLASS[item.size] ? item.size : 'body';
          });
        });
        return parsed;
      }
    }
  } catch (e) { /* corrupted data -> start fresh */ }
  return { lists: [] };
}

function saveData() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

function getSelected() {
  return data.lists.find(l => l.id === selectedId) || null;
}

/* ---------------- Theme ---------------- */
function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  document.getElementById('themeLabel').textContent = theme === 'dark' ? 'Dark' : 'Light';
  document.getElementById('themeToggle').querySelector('.theme-icon').textContent =
    theme === 'dark' ? '☀️' : '🌙';
}

function initTheme() {
  const saved = localStorage.getItem(THEME_KEY);
  applyTheme(saved === 'dark' ? 'dark' : 'light');
}

document.getElementById('themeToggle').addEventListener('click', () => {
  const next = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
  applyTheme(next);
  localStorage.setItem(THEME_KEY, next);
});

/* ---------------- Render: lists ---------------- */
function renderAll() {
  renderLists();
  renderItems();
}

function renderLists() {
  const ul = document.getElementById('listsContainer');
  const emptyMsg = document.getElementById('listsEmptyMsg');
  ul.innerHTML = '';
  emptyMsg.hidden = data.lists.length > 0;

  data.lists.forEach(list => {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'list-card' + (list.id === selectedId ? ' active' : '');
    card.title = 'Open list';

    const dot = document.createElement('span');
    dot.className = 'list-dot';

    const name = document.createElement('span');
    name.className = 'list-name';
    name.textContent = list.name;

    const count = document.createElement('span');
    count.className = 'list-count';
    count.textContent = String(list.items.length);

    card.append(dot, name, count);
    card.addEventListener('click', () => selectList(list.id));
    ul.appendChild(card);
  });
}
/* ---------------- Render: items ---------------- */
function renderItems() {
  const listView = document.getElementById('listView');
  const emptyState = document.getElementById('emptyListState');
  const current = getSelected();

  if (!current) {
    listView.hidden = true;
    emptyState.hidden = false;
    document.getElementById('itemsList').innerHTML = '';
    return;
  }

  emptyState.hidden = true;
  listView.hidden = false;

  document.getElementById('listTitle').textContent = current.name;
  const total = current.items.length;
  const done = current.items.filter(i => i.done).length;
  document.getElementById('itemCount').textContent =
    total + (total === 1 ? ' item' : ' items') + (done ? ' · ' + done + ' done' : '');

  const ul = document.getElementById('itemsList');
  ul.innerHTML = '';

  if (total === 0) {
    const empty = document.createElement('li');
    empty.className = 'items-empty';
    const p = document.createElement('p');
    p.textContent = 'No tasks yet — add your first one above!';
    empty.appendChild(p);
    ul.appendChild(empty);
    return;
  }

  current.items.forEach(item => ul.appendChild(buildItemEl(item)));
}

function buildItemEl(item) {
  const li = document.createElement('li');
  li.className = 'todo-item' + (item.done ? ' done' : '');
  li.dataset.id = item.id;
  if (drag && drag.id === item.id) li.classList.add('dragging');

  /* drag handle */
  const handle = document.createElement('button');
  handle.type = 'button';
  handle.className = 'drag-handle';
  handle.title = 'Drag to reorder';
  handle.textContent = '⠿';
  handle.addEventListener('pointerdown', ev => startDrag(ev, item.id));

  /* checkbox */
  const cbLabel = document.createElement('label');
  cbLabel.className = 'cb';
  const cbIn = document.createElement('input');
  cbIn.type = 'checkbox';
  cbIn.className = 'cb-input';
  cbIn.checked = !!item.done;
  cbIn.addEventListener('change', () => toggleItem(item.id));
  const cbMark = document.createElement('span');
  cbMark.className = 'cb-mark';
  cbLabel.append(cbIn, cbMark);

  /* body: text or edit-input */
  const body = document.createElement('div');
  body.className = 'item-body';

  if (editingItemId === item.id) {
    const edit = document.createElement('input');
    edit.type = 'text';
    edit.className = 'edit-input';
    edit.value = item.text;
    edit.maxLength = 120;
    const commit = () => commitEdit(item.id, edit.value);
    edit.addEventListener('keydown', ev => {
      if (ev.key === 'Enter') commit();
      else if (ev.key === 'Escape') { editingItemId = null; renderItems(); }
    });
    edit.addEventListener('blur', commit);
    body.appendChild(edit);
  } else {
    const text = document.createElement('div');
    text.className = 'item-text ' + (SIZE_CLASS[item.size] || 'sz-body');
    text.textContent = item.text;
    text.addEventListener('dblclick', () => startEdit(item.id));
    body.appendChild(text);
  }

  li.append(handle, cbLabel, body);
  return li;
}
/* ---------------- Task actions ---------------- */
function addItem() {
  const input = document.getElementById('newItemInput');
  const sizeSel = document.getElementById('newItemSize');
  const text = input.value.trim();
  const current = getSelected();
  if (!text || !current) return;
  current.items.push({ id: makeId(), text, done: false, size: sizeSel.value || 'body' });
  input.value = '';
  input.focus();
  saveData();
  renderItems();
}

function toggleItem(id) {
  const it = getSelected()?.items.find(x => x.id === id);
  if (!it) return;
  it.done = !it.done;
  saveData();
  renderItems();
}

function setItemSize(id, size) {
  const it = getSelected()?.items.find(x => x.id === id);
  if (!it || !SIZE_CLASS[size]) return;
  it.size = size;
  saveData();
  renderItems();
}

function startEdit(id) {
  editingItemId = id;
  renderItems();
  const ed = document.querySelector('.edit-input');
  if (ed) { ed.focus(); ed.select(); }
}

function commitEdit(id, value) {
  const it = getSelected()?.items.find(x => x.id === id);
  value = (value || '').trim();
  if (it && value) it.text = value;
  editingItemId = null;
  saveData();
  renderItems();
}

function deleteItem(id) {
  const current = getSelected();
  if (!current) return;
  current.items = current.items.filter(x => x.id !== id);
  saveData();
  renderItems();
}

function clearCompleted() {
  const current = getSelected();
  if (!current) return;
  current.items = current.items.filter(i => !i.done);
  saveData();
  renderItems();
}

/* ---------------- List actions ---------------- */
function selectList(id) {
  selectedId = id;
  editingItemId = null;
  drag = null;
  renderAll();
  if (window.innerWidth <= 760) setListsOpen(false);
}

function createList(name) {
  name = (name || '').trim();
  if (!name) return;
  const list = { id: makeId(), name, items: [] };
  data.lists.push(list);
  selectedId = list.id;
  saveData();
  renderAll();
  document.getElementById('newItemInput').focus();
}

function renameList(name) {
  const current = getSelected();
  name = (name || '').trim();
  if (!current || !name) return;
  current.name = name;
  saveData();
  renderLists();
}

function deleteList() {
  const current = getSelected();
  if (!current) return;
  if (!confirm('Delete this list ("' + current.name + '") and all of its items?')) return;
  const idx = data.lists.findIndex(l => l.id === selectedId);
  if (idx > -1) data.lists.splice(idx, 1);
  editingItemId = null;
  drag = null;
  selectedId = data.lists.length ? data.lists[0].id : null;
  saveData();
  renderAll();
}
/* ---------------- Drag to reorder ---------------- */
function startDrag(e, id) {
  if (!getSelected() || !e.isTrusted) return;
  e.preventDefault();
  drag = { id };
  document.addEventListener('pointermove', onDragMove);
  document.addEventListener('pointerup', endDrag);
  document.addEventListener('pointercancel', endDrag);
  document.body.classList.add('dragging-active');
}

function onDragMove(ev) {
  if (!drag) return;
  const current = getSelected();
  if (!current) { endDrag(); return; }

  const container = document.getElementById('itemsList');
  const els = Array.from(container.querySelectorAll('li.todo-item'));
  const thisEl = els.find(el => el.dataset.id === drag.id);
  if (!thisEl) return;

  els.forEach(el => el.classList.remove('dragging'));
  thisEl.classList.add('dragging');

  const idx = els.indexOf(thisEl);
  const prev = idx > 0 ? els[idx - 1] : null;
  const next = idx < els.length - 1 ? els[idx + 1] : null;
  let moved = false;

  if (prev) {
    const r = prev.getBoundingClientRect();
    if (ev.clientY < r.top + r.height / 2) { container.insertBefore(thisEl, prev); moved = true; }
  }
  if (!moved && next) {
    const r = next.getBoundingClientRect();
    if (ev.clientY > r.top + r.height / 2) { container.insertBefore(next, thisEl); moved = true; }
  }

  if (moved) {
    const ids = Array.from(container.children).map(el => el.dataset.id);
    current.items.sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id));
    saveData();
  }

  /* autoscroll near viewport edges */
  const edge = 64;
  if (ev.clientY < edge) window.scrollBy(0, -16);
  else if (ev.clientY > window.innerHeight - edge) window.scrollBy(0, 16);
}

function endDrag() {
  document.removeEventListener('pointermove', onDragMove);
  document.removeEventListener('pointerup', endDrag);
  document.removeEventListener('pointercancel', endDrag);
  drag = null;
  document.body.classList.remove('dragging-active');
  renderItems();
}

/* ---------------- Mobile drawer ---------------- */
const backdropEl = document.getElementById('backdrop');
function setListsOpen(open) {
  document.body.classList.toggle('lists-open', open);
  backdropEl.hidden = !open;
}
document.getElementById('btnToggleLists').addEventListener('click', () => {
  const open = document.body.classList.toggle('lists-open');
  backdropEl.hidden = !open;
});
backdropEl.addEventListener('click', () => setListsOpen(false));

/* ---------------- Modal ---------------- */
const modalEl = document.getElementById('modalOverlay');
const modalTitleEl = document.getElementById('modalTitle');
const modalInputEl = document.getElementById('modalInput');
const modalOkEl = document.getElementById('modalOk');
const modalCancelEl = document.getElementById('modalCancel');
let pendingOk = null;

function openModal(title, initial, onOk) {
  modalTitleEl.textContent = title;
  modalInputEl.value = initial;
  modalEl.hidden = false;
  pendingOk = onOk;
  setTimeout(() => { modalInputEl.focus(); modalInputEl.select(); }, 30);
}

modalCancelEl.addEventListener('click', () => { modalEl.hidden = true; pendingOk = null; });
modalOkEl.addEventListener('click', () => {
  const val = modalInputEl.value.trim();
  if (!val) { modalInputEl.classList.add('err'); return; }
  modalEl.hidden = true;
  const cb = pendingOk; pendingOk = null;
  if (cb) cb(val);
});
modalInputEl.addEventListener('keydown', e => {
  if (e.key === 'Enter') modalOkEl.click();
  if (e.key === 'Escape') modalCancelEl.click();
});
modalInputEl.addEventListener('input', () => modalInputEl.classList.remove('err'));

/* ---------------- Wire toolbar ---------------- */
document.getElementById('btnNewList').addEventListener('click', () => openModal('Create a new list', '', createList));
document.getElementById('btnRename').addEventListener('click', () => {
  const cur = getSelected();
  if (cur) openModal('Rename list', cur.name, renameList);
});
document.getElementById('btnDeleteList').addEventListener('click', deleteList);
document.getElementById('btnClearDone').addEventListener('click', clearCompleted);
document.getElementById('addItemForm').addEventListener('submit', e => { e.preventDefault(); addItem(); });

/* ---------------- Init ---------------- */
initTheme();
setListsOpen(false);
if (data.lists.length) selectedId = data.lists[0].id;
renderAll();
