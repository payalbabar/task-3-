const STORAGE_KEY = 'practice-tasks';

const form        = document.getElementById('form');
const input       = document.getElementById('text');
const list        = document.getElementById('list');
const messageEl   = document.getElementById('message');
const emptyState  = document.getElementById('empty-state');
const countEl     = document.getElementById('task-count');

// ── Unique-ID generator ────────────────────────────────────────────────────
function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2);
}

// ── Load tasks from localStorage ───────────────────────────────────────────
// Tasks are stored as: [{ id, text }, …]
// Legacy format (plain strings) is migrated automatically.
let tasks = [];
try {
  const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
  if (Array.isArray(raw)) {
    tasks = raw
      .map((item) => {
        if (typeof item === 'string') {
          // migrate legacy plain-string entries
          const t = item.trim();
          return t ? { id: uid(), text: t } : null;
        }
        if (item && typeof item.id === 'string' && typeof item.text === 'string') {
          const t = item.text.trim();
          return t ? { id: item.id, text: t } : null;
        }
        return null;
      })
      .filter(Boolean);
  }
} catch {
  tasks = [];
}

// Which task (by id) is currently being edited, or null.
let editingId = null;
let lastAddedId = null;

// Auto-dismiss timer handle.
let messageTimer = null;

// ── Helpers ────────────────────────────────────────────────────────────────

/** Save tasks array to localStorage. */
function save() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
    return true;
  } catch {
    showMessage('Could not save tasks to local storage.', 'error');
    return false;
  }
}

/** Show a feedback message that auto-dismisses after 3 s. */
function showMessage(text, type) {
  clearTimeout(messageTimer);
  messageEl.textContent = text;
  messageEl.className = 'message ' + type;
  messageTimer = setTimeout(() => {
    messageEl.textContent = '';
    messageEl.className = 'message';
  }, 3000);
}

/** Update the task-count badge in the header. */
function updateCount() {
  if (!countEl) return;
  const n = tasks.length;
  countEl.textContent = n === 1 ? '1 task' : `${n} tasks`;
}

// ── Render ─────────────────────────────────────────────────────────────────

function render() {
  list.replaceChildren();
  emptyState.hidden = tasks.length > 0;
  updateCount();

  tasks.forEach(({ id, text }) => {
    const li = document.createElement('li');
    li.className = 'task-item';
    li.dataset.id = id;

    if (editingId === id) {
      // ── Edit mode ──────────────────────────────────────────────────────
      li.classList.add('editing');

      const editInput = document.createElement('input');
      editInput.type = 'text';
      editInput.className = 'edit-input';
      editInput.value = text;
      editInput.maxLength = 200;
      editInput.setAttribute('aria-label', 'Edit task text');

      const saveBtn = document.createElement('button');
      saveBtn.type = 'button';
      saveBtn.className = 'save-btn';
      saveBtn.textContent = 'Save';
      saveBtn.setAttribute('aria-label', 'Save task');

      const cancelBtn = document.createElement('button');
      cancelBtn.type = 'button';
      cancelBtn.className = 'cancel-btn';
      cancelBtn.textContent = 'Cancel';
      cancelBtn.setAttribute('aria-label', 'Cancel editing');

      /** Commit the edit. */
      function commitEdit() {
        const newText = editInput.value.trim();
        if (!newText) {
          showMessage('Task cannot be empty.', 'error');
          editInput.focus();
          return;
        }
        const task = tasks.find((t) => t.id === id);
        if (task) task.text = newText;
        editingId = null;
        const saved = save();
        render();
        if (saved) showMessage('Task updated!', 'success');
      }

      /** Cancel the edit without saving. */
      function cancelEdit() {
        editingId = null;
        render();
      }

      saveBtn.onclick  = commitEdit;
      cancelBtn.onclick = cancelEdit;

      editInput.onkeydown = (e) => {
        if (e.key === 'Enter')  { e.preventDefault(); commitEdit(); }
        if (e.key === 'Escape') { e.preventDefault(); cancelEdit(); }
      };

      const btnGroup = document.createElement('div');
      btnGroup.className = 'btn-group';
      btnGroup.append(saveBtn, cancelBtn);

      li.append(editInput, btnGroup);

      // Auto-focus the edit input after the DOM updates.
      requestAnimationFrame(() => {
        editInput.focus();
        editInput.select();
      });

    } else {
      // ── View mode ──────────────────────────────────────────────────────
      const taskText = document.createElement('span');
      taskText.className = 'task-text';
      taskText.textContent = text;

      const editBtn = document.createElement('button');
      editBtn.type = 'button';
      editBtn.className = 'edit-btn';
      editBtn.textContent = 'Edit';
      editBtn.setAttribute('aria-label', 'Edit task: ' + text);
      editBtn.onclick = () => {
        editingId = id;
        render();
      };

      const deleteBtn = document.createElement('button');
      deleteBtn.type = 'button';
      deleteBtn.className = 'delete-btn';
      deleteBtn.textContent = 'Delete';
      deleteBtn.setAttribute('aria-label', 'Delete task: ' + text);
      deleteBtn.onclick = () => {
        if (li.classList.contains('task-exit')) return;
        li.classList.add('task-exit');

        let removed = false;
        const finishDelete = () => {
          if (removed) return;
          removed = true;
          tasks = tasks.filter((t) => t.id !== id);
          if (editingId === id) editingId = null;
          const saved = save();
          render();
          if (saved) showMessage('Task deleted.', 'success');
        };

        li.addEventListener('animationend', finishDelete, { once: true });
        setTimeout(finishDelete, 220);
      };

      const btnGroup = document.createElement('div');
      btnGroup.className = 'btn-group';
      btnGroup.append(editBtn, deleteBtn);

      li.append(taskText, btnGroup);

      // Slide-in animation for newly added items.
      if (lastAddedId === id) {
        li.classList.add('task-enter');
        lastAddedId = null;
      }
    }

    list.append(li);
  });
}

// ── Add task ───────────────────────────────────────────────────────────────

form.onsubmit = (e) => {
  e.preventDefault();
  const text = input.value.trim();

  if (!text) {
    showMessage('Please enter a task before adding.', 'error');
    input.value = '';
    input.focus();
    return;
  }

  const newId = uid();
  tasks.push({ id: newId, text });
  lastAddedId = newId;
  const saved = save();
  render();
  input.value = '';
  input.focus();

  if (saved) showMessage('Task added!', 'success');
};

// ── Boot ───────────────────────────────────────────────────────────────────
render();
