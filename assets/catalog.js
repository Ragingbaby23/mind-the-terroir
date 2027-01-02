// Filters the server-rendered list. Every row is already in the page.
(() => {
  const form = document.getElementById('filters'), list = document.getElementById('list');
  const rows = [...list.children], count = document.getElementById('count');
  const more = document.getElementById('more'), clear = document.getElementById('clear');
  const none = document.getElementById('none'), STEP = 40;
  const field = name => form.elements[name];
  const names = ['q', 'roaster', 'origin', 'process', 'flavour', 'sort'];
  const note = document.getElementById('flavour-note');
  const plain = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const text = new Map(rows.map(r => [r, plain(r.dataset.q)]));
  const num = (r, key, missing) => r.dataset[key] === '' ? missing : +r.dataset[key];
  const sorts = {
    name: (a, b) => a.dataset.n.localeCompare(b.dataset.n),
    low: (a, b) => num(a, 'p', Infinity) - num(b, 'p', Infinity),
    high: (a, b) => num(b, 'p', -1) - num(a, 'p', -1),
    score: (a, b) => num(b, 's', -1) - num(a, 's', -1),
    new: (a, b) => ('new' in b.dataset) - ('new' in a.dataset),
  };
  const has = (r, key, name) => !field(name).value || r.dataset[key].split('|').includes(field(name).value);
  let limit = STEP;

  function read() {
    const p = new URLSearchParams(location.search);
    names.forEach(n => { field(n).value = p.get(n) || ''; if (field(n).selectedIndex === -1) field(n).value = ''; });
  }
  function apply(save) {
    const words = plain(field('q').value).split(/\s+/).filter(Boolean);
    const roaster = field('roaster').value, sort = sorts[field('sort').value];
    const hit = rows.filter(r => (!roaster || r.dataset.r === roaster)
      && has(r, 'o', 'origin') && has(r, 'g', 'process') && has(r, 'f', 'flavour') && words.every(w => text.get(r).includes(w)));
    // Infinity - Infinity is NaN, which would break the comparator.
    if (sort) hit.sort((a, b) => sort(a, b) || 0);
    const shown = new Set(hit.slice(0, limit));
    rows.forEach(r => { r.hidden = !shown.has(r); });
    list.append(...hit);
    count.textContent = hit.length === 1 ? form.dataset.one : form.dataset.many.replace('{n}', hit.length);
    more.hidden = hit.length <= limit;
    note.hidden = !field('flavour').value;
    none.hidden = hit.length > 0;
    clear.hidden = !names.some(n => field(n).value);
    if (!save) return;
    const p = new URLSearchParams();
    names.forEach(n => { if (field(n).value) p.set(n, field(n).value); });
    history.replaceState(null, '', p.size ? '?' + p : location.pathname);
    langs();
  }
  // Keep the filters when the reader switches language.
  function langs() {
    document.querySelectorAll('.lang a').forEach(a => { a.search = location.search; });
  }
  form.addEventListener('input', () => { limit = STEP; apply(true); });
  form.addEventListener('submit', e => { e.preventDefault(); apply(true); });
  clear.addEventListener('click', () => { names.forEach(n => { field(n).value = ''; }); limit = STEP; apply(true); field('q').focus(); });
  more.addEventListener('click', () => {
    const next = limit; limit += STEP; apply(false);
    const link = [...list.children].filter(r => !r.hidden)[next]?.querySelector('a');
    link?.focus({ preventScroll: true });
  });
  addEventListener('popstate', () => { read(); apply(false); });
  addEventListener('pageshow', () => { read(); apply(false); langs(); });
})();
