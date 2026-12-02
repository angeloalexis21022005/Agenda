(() => {
  // Guarda solo nombres de eventos y mantiene compatibilidad con los datos anteriores.
  const STORAGE_KEY = 'agente-events-v1';
  const form = document.getElementById('event-form');
  const titleInput = document.getElementById('title');
  const list = document.getElementById('event-list');
  const empty = document.getElementById('empty-state');
  const count = document.getElementById('event-count');

  const readEvents = () => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
      return Array.isArray(saved) ? saved.map((event, index) => ({
        id: event.id || `legacy-${index}-${Date.now()}`,
        title: typeof event === 'string' ? event : String(event.title || '')
      })).filter(event => event.title.trim()) : [];
    } catch {
      return [];
    }
  };

  let events = readEvents();
  let draggedId = null;
  const saveEvents = () => localStorage.setItem(STORAGE_KEY, JSON.stringify(events));

  const makeIconButton = (className, label, path) => {
    const button = document.createElement('button');
    button.className = `icon-btn ${className}`;
    button.type = 'button';
    button.setAttribute('aria-label', label);
    button.innerHTML = `<svg viewBox="0 0 24 24" fill="none" aria-hidden="true">${path}</svg>`;
    return button;
  };

  const render = () => {
    list.replaceChildren();
    count.textContent = String(events.length);
    empty.hidden = events.length > 0;

    events.forEach(event => {
      const item = document.createElement('li');
      item.className = 'event-item';
      item.dataset.eventId = event.id;
      item.draggable = true;
      item.addEventListener('dragstart', dragEvent => {
        if (!dragEvent.target.closest('.drag-handle')) {
          dragEvent.preventDefault();
          return;
        }
        draggedId = event.id;
        item.classList.add('is-dragging');
        dragEvent.dataTransfer.effectAllowed = 'move';
        dragEvent.dataTransfer.setData('text/plain', event.id);
      });
      item.addEventListener('dragend', () => {
        draggedId = null;
        item.classList.remove('is-dragging');
        list.querySelectorAll('.drop-target').forEach(row => row.classList.remove('drop-target'));
      });
      item.addEventListener('dragover', dragEvent => {
        dragEvent.preventDefault();
        if (event.id !== draggedId) item.classList.add('drop-target');
      });
      item.addEventListener('dragleave', () => item.classList.remove('drop-target'));
      item.addEventListener('drop', dragEvent => {
        dragEvent.preventDefault();
        item.classList.remove('drop-target');
        reorderEvents(draggedId, event.id);
      });

      const handle = document.createElement('button');
      handle.className = 'drag-handle';
      handle.type = 'button';
      handle.draggable = true;
      handle.setAttribute('aria-label', `Reordenar ${event.title}. Usa las flechas arriba y abajo.`);
      handle.title = 'Arrastra para reordenar';
      handle.innerHTML = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="9" cy="5" r="1.5"/><circle cx="15" cy="5" r="1.5"/><circle cx="9" cy="12" r="1.5"/><circle cx="15" cy="12" r="1.5"/><circle cx="9" cy="19" r="1.5"/><circle cx="15" cy="19" r="1.5"/></svg>';
      handle.addEventListener('keydown', keyEvent => {
        if (keyEvent.key !== 'ArrowUp' && keyEvent.key !== 'ArrowDown') return;
        keyEvent.preventDefault();
        const currentIndex = events.findIndex(current => current.id === event.id);
        const targetIndex = currentIndex + (keyEvent.key === 'ArrowUp' ? -1 : 1);
        if (targetIndex < 0 || targetIndex >= events.length) return;
        [events[currentIndex], events[targetIndex]] = [events[targetIndex], events[currentIndex]];
        saveEvents();
        render();
        list.querySelector(`[data-event-id="${event.id}"] .drag-handle`)?.focus();
      });

      const name = document.createElement('span');
      name.className = 'event-name';
      name.textContent = event.title;

      const actions = document.createElement('div');
      actions.className = 'event-actions';
      const edit = makeIconButton('edit-btn', `Editar ${event.title}`, '<path d="m15 5 4 4M4 20l4.2-.8L19 8.4 15.6 5 4.8 15.8 4 20Z" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>');
      const remove = makeIconButton('delete-btn', `Eliminar ${event.title}`, '<path d="M4 7h16m-10 4v6m4-6v6M6 7l1 14h10l1-14M9 7V4h6v3" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>');
      edit.addEventListener('click', () => beginEdit(event, item));
      remove.addEventListener('click', () => {
        events = events.filter(current => current.id !== event.id);
        saveEvents();
        render();
      });

      actions.append(edit, remove);
      item.append(handle, name, actions);
      list.append(item);
    });
  };

  // Reordena por arrastre y guarda la nueva posición en el almacenamiento local.
  const reorderEvents = (sourceId, targetId) => {
    if (!sourceId || sourceId === targetId) return;
    const sourceIndex = events.findIndex(event => event.id === sourceId);
    const targetIndex = events.findIndex(event => event.id === targetId);
    if (sourceIndex < 0 || targetIndex < 0) return;
    const [movedEvent] = events.splice(sourceIndex, 1);
    events.splice(targetIndex, 0, movedEvent);
    saveEvents();
    render();
  };

  // Reemplaza temporalmente el nombre por un campo de edición dentro del mismo elemento.
  const beginEdit = (event, item) => {
    const input = document.createElement('input');
    input.className = 'edit-input';
    input.type = 'text';
    input.maxLength = 80;
    input.value = event.title;
    input.setAttribute('aria-label', `Editar ${event.title}`);

    const actions = document.createElement('div');
    actions.className = 'event-actions';
    const save = makeIconButton('save-btn', 'Guardar cambios', '<path d="m5 12 4 4L19 6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>');
    const cancel = makeIconButton('cancel-btn', 'Cancelar edición', '<path d="m6 6 12 12M18 6 6 18" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>');
    const saveEdit = () => {
      const title = input.value.trim();
      if (!title) {
        input.setCustomValidity('Escribe el nombre del evento.');
        input.reportValidity();
        return;
      }
      event.title = title;
      saveEvents();
      render();
    };

    save.addEventListener('click', saveEdit);
    cancel.addEventListener('click', render);
    input.addEventListener('keydown', keyEvent => {
      if (keyEvent.key === 'Enter') saveEdit();
      if (keyEvent.key === 'Escape') render();
    });
    item.replaceChildren(input, actions);
    actions.append(save, cancel);
    input.focus();
    input.select();
  };

  form.addEventListener('submit', event => {
    event.preventDefault();
    const title = titleInput.value.trim();
    if (!title) {
      titleInput.setCustomValidity('Escribe el nombre del evento.');
      titleInput.reportValidity();
      return;
    }
    titleInput.setCustomValidity('');
    events.push({
      id: (globalThis.crypto && crypto.randomUUID) ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`,
      title
    });
    saveEvents();
    render();
    form.reset();
    titleInput.focus();
  });

  titleInput.addEventListener('input', () => titleInput.setCustomValidity(''));
  render();
})();


