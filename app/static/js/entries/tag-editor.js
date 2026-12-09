(function () {
  "use strict";
  const word = /[\p{L}\p{N}_]/u;
  const states = new WeakMap();
  const MAX_RESULTS = 6;

  function state(text) {
    if (!text || text.name !== "memo") return null;
    const toolbar = text.parentElement.querySelector('[data-tag-toolbar]');
    if (!toolbar) return null;
    if (!states.has(text)) states.set(text, {
      text,
      toolbar,
      tags: JSON.parse(toolbar.dataset.tags || '[]'),
      recent: JSON.parse(toolbar.dataset.recentTags || '[]'),
      active: null,
      index: -1,
    });
    return states.get(text);
  }

  function token(text) {
    if (text.selectionStart !== text.selectionEnd) return null;
    let start = text.selectionStart, end = start;
    while (start && word.test(text.value[start - 1])) start--;
    if (!start || text.value[start - 1] !== '#') return null;
    while (end < text.value.length && word.test(text.value[end])) end++;
    return {start: start - 1, end, prefix: text.value.slice(start, text.selectionStart).toLowerCase()};
  }

  function syncScroll(results) {
    const more = results.closest('[data-tag-toolbar]').querySelector('[data-tag-more]');
    if (!more) return;
    const overflow = results.scrollWidth - results.clientWidth;
    more.hidden = results.hidden || overflow <= 1 || results.scrollLeft >= overflow - 1;
  }

  function orderedNames(s, matches) {
    if (s.active.prefix) return matches.slice(0, MAX_RESULTS);
    const seen = new Set();
    const names = [];
    for (const name of s.recent.concat(matches)) {
      if (seen.has(name)) continue;
      seen.add(name);
      names.push(name);
      if (names.length === MAX_RESULTS) break;
    }
    return names;
  }

  function render(s) {
    s.active = token(s.text);
    s.index = -1;
    s.toolbar.querySelector('[data-insert-tag]').hidden = !!s.active;
    const results = s.toolbar.querySelector('[data-tag-results]');
    results.replaceChildren();
    results.hidden = true;
    if (!s.active) return syncScroll(results);
    const matches = s.tags.filter(name => name.startsWith(s.active.prefix));
    const names = orderedNames(s, matches);
    results.hidden = names.length === 0;
    names.forEach(name => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'entry-tag-action snap-start';
      button.textContent = '#' + name;
      button.addEventListener('click', () => {
        const active = token(s.text);
        if (!active) return;
        const suffix = s.text.value.slice(active.end);
        insert(s, '#' + name + (/^\s/.test(suffix) ? '' : ' '), active.start, active.end);
      });
      results.append(button);
    });
    results.scrollLeft = 0;
    syncScroll(results);
  }

  function insert(s, value, start, end) {
    const text = s.text;
    const next = text.value.slice(0, start) + value + text.value.slice(end);
    if (next.length > Number(text.dataset.boundedMaxChars) || next.split('\n').length > Number(text.dataset.boundedMaxLines)) return;
    text.focus({preventScroll: true});
    text.setRangeText(value, start, end, 'end');
    text.dispatchEvent(new Event('input', {bubbles: true}));
    render(s);
  }

  document.addEventListener('pointerdown', event => {
    if (event.target.closest('[data-tag-toolbar] button')) event.preventDefault();
  });

  document.addEventListener('click', event => {
    const more = event.target.closest('[data-tag-more]');
    if (more) {
      const results = more.parentElement.querySelector('[data-tag-results]');
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      results.scrollBy({left: results.clientWidth * 0.8, behavior: reduced ? 'auto' : 'smooth'});
      return;
    }
    const button = event.target.closest('[data-insert-tag]');
    if (button) {
      const s = state(button.closest('.entry-notes').querySelector('textarea'));
      if (!s) return;
      s.text.focus({preventScroll: true});
      if (token(s.text)) return render(s);
      const start = s.text.selectionStart;
      insert(s, (start && !/\s/.test(s.text.value[start - 1]) ? ' ' : '') + '#', start, s.text.selectionEnd);
    } else {
      const s = state(event.target);
      if (s) render(s);
    }
  });

  document.addEventListener('focusin', event => {
    const s = state(event.target);
    if (s) render(s);
  });

  ['input', 'keyup', 'compositionend'].forEach(type => document.addEventListener(type, event => {
    const s = state(event.target);
    if (type === 'keyup' && ['ArrowDown', 'ArrowUp', 'Enter', 'Escape'].includes(event.key)) return;
    if (s && !event.isComposing) render(s);
  }));

  document.addEventListener('keydown', event => {
    const s = state(event.target);
    if (!s || !s.active || event.isComposing) return;
    const results = s.toolbar.querySelector('[data-tag-results]');
    const buttons = [...results.children];
    if (event.key === 'Escape') {
      event.preventDefault(); event.stopPropagation();
      s.active = null;
      results.replaceChildren();
      results.hidden = true;
      s.toolbar.querySelector('[data-insert-tag]').hidden = false;
      syncScroll(results);
    } else if (['ArrowDown', 'ArrowUp'].includes(event.key) && buttons.length) {
      event.preventDefault();
      s.index = (s.index + (event.key === 'ArrowDown' ? 1 : -1) + buttons.length) % buttons.length;
      buttons.forEach((b, i) => b.classList.toggle('entry-tag-action--highlighted', i === s.index));
      buttons[s.index].scrollIntoView({inline: 'nearest', block: 'nearest'});
    } else if (event.key === 'Enter' && s.index >= 0) {
      event.preventDefault(); buttons[s.index].click();
    }
  });

  document.addEventListener('scroll', event => {
    if (event.target.matches && event.target.matches('[data-tag-results]')) syncScroll(event.target);
  }, true);

  window.addEventListener('resize', () => {
    document.querySelectorAll('[data-tag-results]').forEach(syncScroll);
  });
})();
