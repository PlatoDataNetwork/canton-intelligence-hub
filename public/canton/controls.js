/* Progressive enhancement: original selects remain the source of value and change events. */
(() => {
  let closeActive = () => {};
  const enhance = select => {
    if (select.dataset.cipEnhanced || select.multiple || select.closest('nav,.gtranslate_wrapper')) return;
    select.dataset.cipEnhanced = 'true';
    const trigger = document.createElement('button');
    trigger.type = 'button'; trigger.className = 'cip-native-trigger';
    trigger.setAttribute('role', 'combobox'); trigger.setAttribute('aria-haspopup', 'listbox');
    trigger.setAttribute('aria-expanded', 'false');
    trigger.setAttribute('aria-label', select.getAttribute('aria-label') || select.closest('label')?.firstChild?.textContent?.trim() || 'Select option');
    trigger.insertAdjacentHTML('beforeend', '<svg class="cip-field-icon" viewBox="0 0 20 20" aria-hidden="true"><path d="M3 5h14M3 10h14M3 15h14M7 3v4M13 8v4M7 13v4" stroke-width="1.5"/></svg>');
    const text = document.createElement('span'); trigger.append(text);
    trigger.insertAdjacentHTML('beforeend', '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="m5 7 5 5 5-5" stroke-width="1.5"/></svg>');
    select.after(trigger); select.hidden = true;
    const sync = () => { text.textContent = select.selectedOptions[0]?.textContent || ''; trigger.disabled = select.disabled; };
    sync(); select.addEventListener('change', sync);
    trigger.addEventListener('click', () => {
      if (trigger.getAttribute('aria-expanded') === 'true') { closeActive(); return; }
      closeActive();
      const menu = document.createElement('div'); menu.className = 'cip-menu cip-native-menu';
      const searchField = document.createElement('div'); searchField.className = 'cip-search-field';
      searchField.insertAdjacentHTML('beforeend', '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><circle cx="8.5" cy="8.5" r="5.5"/><path d="m13 13 4 4"/></svg>');
      const search = document.createElement('input'); search.className = 'cip-native-search'; search.type = 'search'; search.placeholder = 'Search options…'; search.setAttribute('aria-label', 'Search options');
      search.autocomplete = 'off';
      searchField.append(search);
      const list = document.createElement('div'); list.className = 'cip-native-list'; list.setAttribute('role', 'listbox');
      list.id = 'cip-list-' + Math.random().toString(36).slice(2); trigger.setAttribute('aria-controls', list.id);
      menu.append(searchField, list); document.body.append(menu);
      const rect = trigger.getBoundingClientRect();
      menu.style.width = Math.min(Math.max(rect.width, 220), innerWidth - 16) + 'px';
      menu.style.left = Math.max(8, Math.min(rect.left, innerWidth - menu.offsetWidth - 8)) + 'px';
      const render = () => {
        list.replaceChildren();
        for (const option of select.options) {
          if (option.hidden || !option.text.toLowerCase().includes(search.value.toLowerCase())) continue;
          const row = document.createElement('button'); row.type = 'button'; row.className = 'cip-menu-item cip-native-option'; row.setAttribute('role', 'option'); row.setAttribute('aria-selected', String(option.selected)); row.disabled = option.disabled;
          const label = document.createElement('span'); label.textContent = option.text; row.append(label);
          if (option.selected) { const check = document.createElement('span'); check.dataset.selectedCheck = ''; check.textContent = '✓'; row.append(check); }
          row.addEventListener('click', () => { select.value = option.value; select.dispatchEvent(new Event('change', { bubbles: true })); closeActive(); });
          list.append(row);
        }
        if (!list.children.length) { const empty = document.createElement('div'); empty.className = 'cip-native-empty'; empty.textContent = 'No matching options'; list.append(empty); }
        const below = innerHeight - rect.bottom - 13;
        const above = rect.top - 13;
        const openBelow = below >= Math.min(menu.scrollHeight, 294) || below >= above;
        menu.style.maxHeight = Math.max(0, openBelow ? below : above) + 'px';
        const height = menu.offsetHeight;
        menu.style.top = (openBelow ? rect.bottom + 5 : Math.max(8, rect.top - height - 5)) + 'px';
      };
      render(); trigger.setAttribute('aria-expanded', 'true');
      const outside = event => { if (!menu.contains(event.target) && !trigger.contains(event.target)) closeActive(); };
      const keydown = event => {
        if (event.key === 'Escape') { event.preventDefault(); closeActive(); }
        if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
          event.preventDefault(); const items = [...list.querySelectorAll('button:not(:disabled)')]; const current = items.indexOf(document.activeElement);
          items[(current + (event.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length]?.focus();
        }
        if (event.key === 'Tab') {
          if (document.activeElement === trigger && !event.shiftKey) { event.preventDefault(); search.focus(); }
          else closeActive(false);
        }
      };
      const onScroll = event => { if (!menu.contains(event.target)) closeActive(false); };
      closeActive = (focus = true) => {
        menu.remove(); trigger.setAttribute('aria-expanded', 'false'); trigger.removeAttribute('aria-controls');
        document.removeEventListener('pointerdown', outside); document.removeEventListener('keydown', keydown); window.removeEventListener('resize', closeActive); document.removeEventListener('scroll', onScroll, true);
        if (focus && trigger.isConnected) trigger.focus(); closeActive = () => {};
      };
      search.addEventListener('input', render); document.addEventListener('pointerdown', outside); document.addEventListener('keydown', keydown); window.addEventListener('resize', closeActive); document.addEventListener('scroll', onScroll, true);
    });
  };
  const root = () => document.querySelector('.ci-host') || document.createElement('div');
  const scan = () => {
    root().querySelectorAll('input[type="search"],input[type="text"],input[type="email"],input[type="password"],input[type="number"],input:not([type])').forEach(input => {
      if (input.type === 'search') input.autocomplete = 'off';
      if (input.closest('.cip-search-field,.cip-input-wrap,.feed-search') || input.dataset.cipIcon) return;
      input.dataset.cipIcon = 'true';
      const wrap = document.createElement('span'); wrap.className = 'cip-input-wrap';
      input.before(wrap); wrap.append(input);
      const paths = input.type === 'search' ? '<circle cx="8.5" cy="8.5" r="5.5"/><path d="m13 13 4 4"/>' : input.type === 'email' ? '<rect x="2" y="4" width="16" height="12" rx="2"/><path d="m3 5 7 6 7-6"/>' : input.type === 'password' ? '<rect x="4" y="9" width="12" height="9" rx="2"/><path d="M6 9V6a4 4 0 0 1 8 0v3"/>' : input.type === 'number' ? '<path d="M8 2 6 18M14 2l-2 16M3 7h14M2 13h14"/>' : '<path d="M3 4h14M10 4v13M7 17h6"/>';
      wrap.insertAdjacentHTML('beforeend', '<svg class="cip-field-icon" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">'+paths+'</svg>');
    });
    root().querySelectorAll('form[role="search"]').forEach(form => { form.autocomplete = 'off'; });
    root().querySelectorAll('select').forEach(enhance);
    if (!document.querySelector('.cip-native-trigger[aria-expanded=true]')) closeActive(false);
  };
  new MutationObserver(scan).observe(document.body, { childList: true, subtree: true });
  scan();
})();