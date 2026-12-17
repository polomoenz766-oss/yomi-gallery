'use strict';

const PER_PAGE = 24;
const FAV_KEY = 'yomi.favorites';
const PROGRESS_KEY = 'yomi.progress';
const MODE_KEY = 'yomi.readerMode';

const state = {
  query: '',
  filters: new Set(),
  sort: 'recent',
  page: 1,
  view: 'home',
  activeTag: '',
  favorites: new Set(),
  progress: {},
  reader: { id: 0, page: 1, mode: 'paged' }
};

let readerObserver = null;

const app = document.getElementById('app');
const searchInput = document.getElementById('search-input');
const filtersBar = document.getElementById('filters-bar');

const SORTS = {
  recent: function (a, b) { return b.uploaded.localeCompare(a.uploaded); },
  popular: function (a, b) { return b.favorites - a.favorites; },
  title: function (a, b) { return a.title.localeCompare(b.title, 'fr'); },
  pages: function (a, b) { return b.pages - a.pages; }
};

function buildTagIndex() {
  const index = new Map();
  const kinds = [
    ['tags', 'Tag'],
    ['parody', 'Parodie'],
    ['language', 'Langue'],
    ['artist', 'Artiste'],
    ['group', 'Groupe'],
    ['characters', 'Personnage']
  ];
  LIBRARY.forEach(function (e) {
    kinds.forEach(function (k) {
      const values = Array.isArray(e[k[0]]) ? e[k[0]] : [e[k[0]]];
      values.forEach(function (v) {
        if (!v) return;
        const key = String(v).toLowerCase();
        if (!index.has(key)) index.set(key, { label: String(v), kind: k[1], ids: new Set() });
        index.get(key).ids.add(e.id);
      });
    });
  });
  return index;
}

const TAG_INDEX = buildTagIndex();

function escapeHtml(text) {
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function debounce(fn, ms) {
  let timer = 0;
  return function () {
    clearTimeout(timer);
    timer = setTimeout(fn, ms);
  };
}

function formatCount(n) {
  if (n < 1000) return String(n);
  return (Math.round(n / 100) / 10).toLocaleString('fr-FR') + 'k';
}

function formatDate(iso) {
  return new Date(iso).toLocaleDateString('fr-FR');
}

function init() {
  try { state.favorites = new Set(JSON.parse(localStorage.getItem(FAV_KEY) || '[]')); }
  catch (e) { state.favorites = new Set(); }
  try { state.progress = JSON.parse(localStorage.getItem(PROGRESS_KEY) || '{}'); }
  catch (e) { state.progress = {}; }
  state.reader.mode = localStorage.getItem(MODE_KEY) === 'continuous' ? 'continuous' : 'paged';
  searchInput.value = state.query;
  searchInput.addEventListener('input', debounce(function () {
    state.query = searchInput.value.trim().toLowerCase();
    state.page = 1;
    if (state.view === 'detail' || state.view === 'reader' || state.view === 'tag') location.hash = '#/';
    else refresh();
  }, 150));
  app.addEventListener('click', onAppClick);
  app.addEventListener('change', function (event) {
    if (event.target.id === 'sort') {
      state.sort = event.target.value;
      state.page = 1;
      render();
    }
  });
  filtersBar.addEventListener('click', onFiltersClick);
  document.addEventListener('keydown', onKeydown);
  window.addEventListener('hashchange', route);
  route();
}

function onAppClick(event) {
  const chip = event.target.closest('[data-tag]');
  if (chip) {
    event.preventDefault();
    addFilter(chip.dataset.tag);
    return;
  }
  const fav = event.target.closest('[data-fav]');
  if (fav) {
    event.preventDefault();
    toggleFavorite(Number(fav.dataset.fav));
    return;
  }
  const goto = event.target.closest('[data-goto]');
  if (goto && !goto.disabled) {
    state.page = Number(goto.dataset.goto);
    render();
    window.scrollTo(0, 0);
  }
}

function addFilter(tag) {
  state.filters.add(tag);
  state.page = 1;
  state.view = 'home';
  if (location.hash && location.hash !== '#/') location.hash = '#/';
  else { renderFilters(); render(); }
}

function onFiltersClick(event) {
  const clear = event.target.closest('[data-clear]');
  if (clear) {
    state.filters.clear();
    state.page = 1;
    refresh();
    return;
  }
  const untag = event.target.closest('[data-untag]');
  if (untag) {
    state.filters.delete(untag.dataset.untag);
    state.page = 1;
    refresh();
  }
}

function toggleFavorite(id) {
  if (state.favorites.has(id)) state.favorites.delete(id);
  else state.favorites.add(id);
  try { localStorage.setItem(FAV_KEY, JSON.stringify(Array.from(state.favorites))); } catch (e) {}
  if (state.view === 'detail') renderDetail(id);
  else if (state.view === 'favorites') render();
  else {
    const selector = '[data-fav="' + id + '"]';
    const active = state.favorites.has(id);
    document.querySelectorAll(selector).forEach(function (b) { b.classList.toggle('active', active); });
  }
}

function refresh() {
  renderFilters();
  if (state.view === 'home' || state.view === 'favorites') render();
}

function route() {
  const hash = location.hash || '#/';
  let m = hash.match(/^#\/g\/(\d+)\/read(?:\/(\d+))?$/);
  if (m) {
    openReader(Number(m[1]), m[2] ? Number(m[2]) : null);
    window.scrollTo(0, 0);
    return;
  }
  m = hash.match(/^#\/g\/(\d+)$/);
  if (m) {
    renderDetail(Number(m[1]));
    window.scrollTo(0, 0);
    return;
  }
  m = hash.match(/^#\/tag\/(.+)$/);
  if (m) {
    let tag = m[1];
    try { tag = decodeURIComponent(tag); } catch (e) {}
    renderTag(tag.toLowerCase());
    window.scrollTo(0, 0);
    return;
  }
  state.view = hash === '#/favorites' ? 'favorites' : 'home';
  render();
  window.scrollTo(0, 0);
}

function filtered() {
  let source = LIBRARY;
  if (state.view === 'favorites') {
    source = LIBRARY.filter(function (e) { return state.favorites.has(e.id); });
  } else if (state.view === 'tag') {
    source = LIBRARY.filter(function (e) { return state.activeTag && e.tagSet.has(state.activeTag); });
  }
  const tokens = state.query ? state.query.split(/\s+/).filter(Boolean) : [];
  const filters = state.filters;
  return source.filter(function (e) {
    for (let i = 0; i < tokens.length; i++) {
      const tok = tokens[i];
      if (tok.charAt(0) === '-' && tok.length > 1) {
        if (e.haystack.indexOf(tok.slice(1)) !== -1) return false;
      } else if (e.haystack.indexOf(tok) === -1) {
        return false;
      }
    }
    for (const f of filters) {
      if (!e.tagSet.has(f)) return false;
    }
    return true;
  }).sort(SORTS[state.sort] || SORTS.recent);
}

function renderTag(tag) {
  state.view = 'tag';
  state.activeTag = tag;
  state.page = 1;
  render();
}

function tagHeaderHtml() {
  const info = TAG_INDEX.get(state.activeTag);
  const label = info ? info.label : state.activeTag;
  const kind = info ? info.kind : 'Tag';
  return '<div class="tag-head"><span class="tag-kind">' + escapeHtml(kind) + '</span>' +
    '<h2>' + escapeHtml(label) + '</h2>' +
    '<a class="btn" href="#/">← Toutes les galeries</a></div>';
}

function renderFilters() {
  const chips = [];
  state.filters.forEach(function (tag) {
    chips.push('<button class="chip active" data-untag="' + escapeHtml(tag) + '">' + escapeHtml(tag) + ' ×</button>');
  });
  if (state.query) chips.push('<span class="chip static">recherche : ' + escapeHtml(state.query) + '</span>');
  if (chips.length) chips.push('<button class="chip clear" data-clear>Tout effacer</button>');
  filtersBar.innerHTML = chips.length ? '<div class="filters-inner">' + chips.join('') + '</div>' : '';
}

function render() {
  renderFilters();
  const list = filtered();
  const totalPages = Math.max(1, Math.ceil(list.length / PER_PAGE));
  state.page = Math.min(Math.max(1, state.page), totalPages);
  const slice = list.slice((state.page - 1) * PER_PAGE, state.page * PER_PAGE);
  const parts = [];
  if (state.view === 'tag') parts.push(tagHeaderHtml());
  parts.push('<div class="toolbar"><span class="count">' + list.length + ' résultat(s)</span>' + sortSelect() + '</div>');
  if (!slice.length) {
    parts.push('<div class="empty"><p>Aucun résultat.</p><p class="muted">Modifie la recherche ou les filtres, ou ajoute des favoris.</p></div>');
  } else {
    parts.push('<div class="grid">');
    for (const e of slice) parts.push(cardHtml(e));
    parts.push('</div>');
    parts.push(paginationHtml(totalPages));
  }
  app.innerHTML = parts.join('');
}

function sortSelect() {
  const options = [
    ['recent', 'Récents'],
    ['popular', 'Populaires'],
    ['title', 'Titre A–Z'],
    ['pages', 'Pages']
  ];
  return '<label class="sort">Trier <select id="sort">' +
    options.map(function (o) {
      return '<option value="' + o[0] + '"' + (state.sort === o[0] ? ' selected' : '') + '>' + o[1] + '</option>';
    }).join('') +
    '</select></label>';
}

function cardHtml(e) {
  const isFav = state.favorites.has(e.id);
  const chips = e.tags.slice(0, 3).map(function (t) {
    return '<button class="chip" data-tag="' + escapeHtml(t.toLowerCase()) + '">' + escapeHtml(t) + '</button>';
  }).join('');
  return '<a class="card" href="#/g/' + e.id + '">' +
    '<div class="cover"><img loading="lazy" src="' + coverImage(e) + '" alt="' + escapeHtml(e.title) + '">' +
    '<button class="fav' + (isFav ? ' active' : '') + '" data-fav="' + e.id + '" title="Favori">♥</button></div>' +
    '<div class="caption"><h3>' + escapeHtml(e.title) + '</h3>' +
    '<div class="chips">' + chips + '</div>' +
    '<div class="meta"><span>' + formatDate(e.uploaded) + '</span><span>♥ ' + formatCount(e.favorites) + ' · ' + e.pages + ' pages</span></div>' +
    '</div></a>';
}

function paginationHtml(totalPages) {
  if (totalPages === 1) return '';
  const cur = state.page;
  const nums = [];
  const push = function (n) {
    nums.push('<button class="page-num' + (n === cur ? ' current' : '') + '" data-goto="' + n + '">' + n + '</button>');
  };
  if (cur > 3) {
    push(1);
    if (cur > 4) nums.push('<span class="dots">…</span>');
  }
  for (let n = Math.max(1, cur - 2); n <= Math.min(totalPages, cur + 2); n++) push(n);
  if (cur < totalPages - 2) {
    if (cur < totalPages - 3) nums.push('<span class="dots">…</span>');
    push(totalPages);
  }
  return '<div class="pagination">' +
    '<button class="page-num" data-goto="' + Math.max(1, cur - 1) + '"' + (cur === 1 ? ' disabled' : '') + '>‹</button>' +
    nums.join('') +
    '<button class="page-num" data-goto="' + Math.min(totalPages, cur + 1) + '"' + (cur === totalPages ? ' disabled' : '') + '>›</button>' +
    '</div>';
}

function renderDetail(id) {
  const e = LIBRARY_BY_ID.get(id);
  if (!e) {
    location.hash = '#/';
    return;
  }
  state.view = 'detail';
  renderFilters();
  const isFav = state.favorites.has(e.id);
  const metaRows = [
    ['Pages', String(e.pages)],
    ['Ajouté', formatDate(e.uploaded)],
    ['Favoris', formatCount(e.favorites)]
  ].map(function (r) {
    return '<div class="row"><dt>' + r[0] + '</dt><dd>' + escapeHtml(r[1]) + '</dd></div>';
  }).join('');
  const charRow = e.characters.length
    ? '<div class="row"><dt>Personnages</dt><dd>' + chipsHtml(e.characters) + '</dd></div>'
    : '';
  app.innerHTML = '<div class="detail">' +
    '<div class="detail-head">' +
    '<img class="detail-cover" src="' + coverImage(e) + '" alt="' + escapeHtml(e.title) + '">' +
    '<div class="detail-info"><h2>' + escapeHtml(e.title) + '</h2>' +
    '<div class="actions"><a class="btn primary" href="#/g/' + e.id + '/read">Lire</a>' +
    '<button class="btn fav-btn' + (isFav ? ' active' : '') + '" data-fav="' + e.id + '">♥ ' + (isFav ? 'Dans les favoris' : 'Ajouter aux favoris') + '</button></div>' +
    '<dl class="meta-table">' +
    '<div class="row"><dt>Artiste</dt><dd>' + chipsHtml([e.artist]) + '</dd></div>' +
    charRow +
    metaRows +
    '</dl>' +
    '<div class="tag-section"><h4>Tags</h4><div class="chips">' + chipsHtml(e.tags) + '</div></div>' +
    '<div class="tag-section"><h4>Groupes</h4><div class="chips">' + (e.group ? chipsHtml([e.group]) : '<span class="muted">—</span>') + '</div></div>' +
    '<div class="tag-section"><h4>Parodies</h4><div class="chips">' + chipsHtml([e.parody]) + '</div></div>' +
    '<div class="tag-section"><h4>Langues</h4><div class="chips">' + chipsHtml([e.language]) + '</div></div>' +
    '</div></div>' +
    '<h3 class="pages-title">Pages (' + e.pages + ')</h3>' +
    '<div class="thumbs">' + thumbsHtml(e) + '</div>' +
    relatedHtml(e) +
    '</div>';
}

function chipsHtml(values) {
  return values.map(function (v) {
    return '<a class="chip" href="#/tag/' + encodeURIComponent(String(v).toLowerCase()) + '">' + escapeHtml(v) + '</a>';
  }).join('');
}

function relatedHtml(e) {
  const scored = [];
  LIBRARY.forEach(function (o) {
    if (o.id === e.id) return;
    let shared = 0;
    e.tagSet.forEach(function (t) { if (o.tagSet.has(t)) shared++; });
    if (shared > 0) scored.push({ entry: o, shared: shared });
  });
  scored.sort(function (a, b) {
    return b.shared - a.shared || b.entry.favorites - a.entry.favorites;
  });
  const picks = scored.slice(0, 6).map(function (s) { return s.entry; });
  if (!picks.length) return '';
  return '<section class="related"><h3 class="pages-title">Galeries similaires</h3>' +
    '<div class="grid">' + picks.map(cardHtml).join('') + '</div></section>';
}

function thumbsHtml(e) {
  const out = [];
  for (let n = 1; n <= e.pages; n++) {
    out.push('<a class="thumb" href="#/g/' + e.id + '/read/' + n + '"><img loading="lazy" src="' + pageImage(e, n) + '" alt="Page ' + n + '"><span>' + n + '</span></a>');
  }
  return out.join('');
}

function openReader(id, page) {
  const e = LIBRARY_BY_ID.get(id);
  if (!e) {
    location.hash = '#/';
    return;
  }
  state.view = 'reader';
  state.reader.id = id;
  const saved = Number(state.progress[id]) || 1;
  const requested = page || saved;
  state.reader.page = Math.min(Math.max(1, requested), e.pages);
  renderFilters();
  renderReader(e);
}

function renderReader(e) {
  if (readerObserver) {
    readerObserver.disconnect();
    readerObserver = null;
  }
  const r = state.reader;
  app.innerHTML = '<div class="reader">' +
    '<div class="reader-bar">' +
    '<a class="btn" href="#/g/' + e.id + '">← Retour</a>' +
    '<span class="reader-title">' + escapeHtml(e.title) + '</span>' +
    '<span class="reader-indicator" id="reader-indicator">' + r.page + ' / ' + e.pages + '</span>' +
    '<button class="btn" id="mode-toggle">' + (r.mode === 'paged' ? 'Défilement continu' : 'Page par page') + '</button>' +
    '</div>' +
    (r.mode === 'paged'
      ? '<div class="stage" id="stage">' +
        '<button class="zone left" id="prev" aria-label="Page précédente">‹</button>' +
        '<img id="page-img" src="' + pageImage(e, r.page) + '" alt="Page ' + r.page + '">' +
        '<button class="zone right" id="next" aria-label="Page suivante">›</button>' +
        '</div>'
      : '<div class="stack" id="stack">' +
        Array.from({ length: e.pages }, function (_, i) {
          return '<img loading="lazy" data-page="' + (i + 1) + '" src="' + pageImage(e, i + 1) + '" alt="Page ' + (i + 1) + '">';
        }).join('') +
        '</div>') +
    '</div>';
  document.getElementById('mode-toggle').addEventListener('click', toggleMode);
  if (r.mode === 'paged') {
    document.getElementById('prev').disabled = r.page === 1;
    document.getElementById('prev').addEventListener('click', function () { goPage(-1); });
    document.getElementById('next').addEventListener('click', function () { goPage(1); });
  } else {
    setupObserver(e);
  }
}

function toggleMode() {
  state.reader.mode = state.reader.mode === 'paged' ? 'continuous' : 'paged';
  try { localStorage.setItem(MODE_KEY, state.reader.mode); } catch (e) {}
  const e = LIBRARY_BY_ID.get(state.reader.id);
  renderReader(e);
  window.scrollTo(0, 0);
}

function goPage(delta) {
  const e = LIBRARY_BY_ID.get(state.reader.id);
  const next = state.reader.page + delta;
  if (next < 1) return;
  if (next > e.pages) {
    location.hash = '#/g/' + e.id;
    return;
  }
  state.reader.page = next;
  saveProgress(e);
  const img = document.getElementById('page-img');
  img.src = pageImage(e, next);
  img.alt = 'Page ' + next;
  document.getElementById('reader-indicator').textContent = next + ' / ' + e.pages;
  document.getElementById('prev').disabled = next === 1;
  window.scrollTo(0, 0);
}

function saveProgress(e) {
  state.progress[e.id] = state.reader.page;
  try { localStorage.setItem(PROGRESS_KEY, JSON.stringify(state.progress)); } catch (err) {}
}

function setupObserver(entry) {
  const indicator = document.getElementById('reader-indicator');
  readerObserver = new IntersectionObserver(function (observations) {
    observations.forEach(function (ob) {
      if (!ob.isIntersecting) return;
      const n = Number(ob.target.dataset.page);
      state.reader.page = n;
      indicator.textContent = n + ' / ' + entry.pages;
      saveProgress(entry);
    });
  }, { rootMargin: '-40% 0px -40% 0px' });
  document.querySelectorAll('#stack img').forEach(function (img) { readerObserver.observe(img); });
}

function onKeydown(event) {
  if (state.view !== 'reader' || state.reader.mode !== 'paged') return;
  if (event.key === 'ArrowRight') {
    event.preventDefault();
    goPage(1);
  } else if (event.key === 'ArrowLeft') {
    event.preventDefault();
    goPage(-1);
  }
}

init();
