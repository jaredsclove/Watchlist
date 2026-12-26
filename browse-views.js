// ─── Collections and All Movies (cross-media views) ───────────────────────────
// A collection destination (Disney+, Sheridan, 90 Day, True Crime / Docs, …; your
// personal collections, organization.js) shows its member TV shows (with every
// stored season) and films together, and All Movies shows every saved film.
// Membership is the stored list of members only: tags, themes, titles, catalogs and
// TMDB credits add nothing. The loader only reads. All Movies (Stage 4b) has the film
// actions — status, watched, watch-with, Match, delete — by the row's real id
// (row-actions.js, library.js). Since S3 a collection's TV entries have All TV's
// controls (the same functions and guards), and since S4 its films have All Movies'; its
// Remove controls take a show or film out of that collection only (collection-members.js).
// A collection can list TV as
// Shows or Seasons and show TV and films Separate or Combined (remembered per
// collection on this device); Shows and Movies only are A–Z, Seasons is oldest
// first. While one of these is open,
// activeViewId holds its id ('browse:<collection id>');
// its rows live in browseData, apart from derivedData. Defined here
// rather than in config.js so the catalog-refresh workflow's config.js cache
// handling is unaffected.
const ALL_MOVIES_VIEW = { id: 'allmovies', label: 'All Movies', icon: '🎞️', mediaType: 'movie' };
const BROWSE_MEDIA_LABELS = { all: 'All media', tv: 'TV', movie: 'Movies' };
// A collection's TV presentation and grouping, remembered on this device per
// collection (never on entry, only when changed) under its layout key
// (organization.js); separate from All TV's choice.
const BROWSE_PRESENTATIONS = { shows: 'Shows', seasons: 'Seasons' };
const BROWSE_GROUPINGS = { separate: 'Separate', combined: 'Combined' };
const BROWSE_SEASON_VIS_LABELS = { notskipped: 'All (except Skipped)', all: 'All', towatch: 'To watch', watched: 'Watched', skipped: 'Skipped' };
// Collapsible date sections: TBA starts collapsed, Date needs review expanded.
const BROWSE_SECTION_DEFAULTS = { tvTba: false, filmTba: false, allTba: false, tvReview: true, filmReview: true, allReview: true };

// A collection destination from the loaded collections (organization.js).
function browseCollectionOf(id) {
  if (!isBrowseCollectionView(id)) return null;
  const c = (personalCollections || []).find(x => BROWSE_VIEW_PREFIX + x.id === id);
  return c ? browseDestFromCollection(c) : null;
}

// The open collection: as just read by its view, else as loaded at startup.
function currentBrowseDest() {
  return (browseData && browseData.dest) || browseCollectionOf(activeViewId);
}

function isBrowseView(id) {
  return id === ALL_MOVIES_VIEW.id || isBrowseCollectionView(id);
}

// The view tabs of a media area, in order; the first is where the area opens
// (TV → Currently Watching, Movies → All Movies).
function tabViewsFor(mediaType) {
  return [...DERIVED_VIEWS, ALL_MOVIES_VIEW].filter(v => v.mediaType === mediaType);
}

function landingViewFor(mediaType) {
  return tabViewsFor(mediaType)[0] || null;
}

// ─── Classification and projections (pure) ───────────────────────────────────
// A film: an identified movie, or a legacy row labelled 'Film'. An explicit
// media_type 'tv' is never a film, whatever its label; a row that is neither TV
// nor a film is reported, never guessed into either.
function isFilmRow(r) {
  return !!r && (r.media_type === 'movie' || (r.media_type == null && r.season === 'Film'));
}

// One entry per row id.
function uniqueById(rows) {
  const byId = new Map();
  rows.forEach(r => { if (r && r.id != null && !byId.has(r.id)) byId.set(r.id, r); });
  return [...byId.values()];
}

function compareFilms(a, b) {
  return compareTitles(a.title, b.title) || cmpStr(a.id, b.id);
}

// The members of one collection (members: { showIds, filmIds }, organization.js):
// TV shows (one per member show, every stored season in season order, up next,
// and Up to date for a Watching show only) and films, both A–Z. A membership
// whose show or film wasn't read (or isn't a film) is counted in badLinks, never
// guessed or repaired; a member show with no stored season lists nothing.
function deriveBrowseCollection(rows, showsById, members, today) {
  const seasonsByShow = new Map();
  const films = [];
  const rowsById = new Map(uniqueById(rows).map(r => [r.id, r]));
  let badLinks = 0;
  rowsById.forEach(r => {
    if (isTvViewRow(r)) {
      if (!r.show_id || !members.showIds.has(r.show_id) || !showsById.has(r.show_id)) return;
      if (!seasonsByShow.has(r.show_id)) seasonsByShow.set(r.show_id, []);
      seasonsByShow.get(r.show_id).push(r);
    } else if (isFilmRow(r) && members.filmIds.has(r.id)) {
      films.push(r);
    }
  });
  members.showIds.forEach(id => { if (!showsById.has(id)) badLinks++; });
  members.filmIds.forEach(id => { const r = rowsById.get(id); if (!r || !isFilmRow(r)) badLinks++; });
  const shows = [...seasonsByShow.entries()].map(([id, seasons]) => {
    const show = showsById.get(id);
    seasons.sort(compareSeasons);
    const range = resumeRange(show, seasons);
    const resuming = !!range && range.state === 'active';
    const upNext = resuming ? range.sequence[0] : upNextSeason(seasons);
    return {
      key: id,
      show,
      title: show.title,
      seasons,
      upNext,
      upNextReleased: upNext ? isReleasedRow(upNext, today) : false,
      upToDate: show.status === 'watching' && !resuming && isShowUpToDate(seasons, today),
      resume: range,
      endedExit: !resuming && isEndedExit(show, seasons),
      allSkipped: allSeasonsSkipped(seasons) // S3: the same item fields as All TV (derived-views.js deriveAllTv)
    };
  });
  shows.sort((a, b) => compareTitles(a.title, b.title)
    || cmpStr(a.key, b.key));
  return { shows, films: films.sort(compareFilms), badLinks, unclassified: 0 };
}

// Every saved film, whatever tab stores it (the same row, not a copy).
function deriveAllMovies(rows) {
  const films = [];
  let unclassified = 0;
  uniqueById(rows).forEach(r => {
    if (isFilmRow(r)) films.push(r);
    else if (!isTvViewRow(r)) unclassified++;
  });
  return { films: films.sort(compareFilms), unclassified };
}

// ─── Presentation (pure) ──────────────────────────────────────────────────────
// Entries of a collection view: { kind: 'show', item } (a show group), { kind:
// 'season', row, show } or { kind: 'film', row }. A season is titled by its
// parent show, so it sorts and reads like the show it belongs to; its row is not
// changed. TV comes before a film with the same title.
function browseEntryTitle(e) {
  return e.kind === 'film' ? e.row.title : e.kind === 'show' ? e.item.title : e.show.title;
}
function browseEntryId(e) {
  return e.kind === 'show' ? e.item.key : e.row.id;
}
// A–Z: title, TV before film, id.
function compareBrowseAz(a, b) {
  return compareTitles(browseEntryTitle(a), browseEntryTitle(b))
    || (a.kind === 'film') - (b.kind === 'film')
    || cmpStr(browseEntryId(a), browseEntryId(b));
}
// Undated and equal-date ties: title, TV before film, season order (two
// seasons), row id.
function compareBrowseTie(a, b) {
  return compareTitles(browseEntryTitle(a), browseEntryTitle(b))
    || (a.kind === 'film') - (b.kind === 'film')
    || (a.kind === 'season' && b.kind === 'season' ? seasonOrder(a.row, b.row) : 0)
    || cmpStr(a.row.id, b.row.id);
}
// Chronological: classified before sorting. Genuine TBA (text or sentinel, whatever
// a guessed date_sort says), date needs review (no valid date), and dated entries
// oldest first.
function chronoBuckets(entries) {
  const tba = entries.filter(e => isTbaRow(e.row)).sort(compareBrowseTie);
  const review = entries.filter(e => !isTbaRow(e.row) && !isValidDateSort(e.row.date_sort)).sort(compareBrowseTie);
  const dated = entries.filter(e => !isTbaRow(e.row) && isValidDateSort(e.row.date_sort))
    .sort((a, b) => cmpStr(a.row.date_sort, b.row.date_sort) || compareBrowseTie(a, b));
  return { dated, tba, review };
}

// A collection as shown: the filtered shows and films (Search on the show or film
// title, Status on the show or the film's own row, Theme on any stored season of a
// show (on the season itself in Seasons) or the film's own; collection tag and
// watch-with are carried by films only, so while one is set no TV is listed),
// counts, and the sections to draw. opts: { media, presentation, grouping,
// seasonVis, textMatches, fStatus, fTheme, fCollection, fWatchWith }. A show keeps
// all its seasons for progress, up next and expansion.
// Seasons lists TV season entries (narrowed by seasonVis, never films) and puts
// everything chronological; Shows and Movies-only are A–Z. Grouping only chooses
// one interleaved section or one per media: it never changes counts or members.
function deriveBrowsePresentation(base, opts) {
  const withTv = opts.media !== 'movie', withFilms = opts.media !== 'tv';
  const seasons = withTv && opts.presentation === 'seasons';
  const combined = opts.media === 'all' && opts.grouping === 'combined';
  const shows = base.shows.filter(x => opts.textMatches(x.title) && browseShowStatusMatches(x.show, opts.fStatus) && browseStateMatches(x.show, opts)
    && (seasons || themeMatchesShow(x.seasons, opts.fTheme)) && !opts.fCollection && !opts.fWatchWith);
  const films = base.films.filter(r => browseFilmMatches(r, opts));
  const tv = !withTv ? []
    : seasons
      ? shows.flatMap(item => item.seasons.filter(r => allTvSeasonVisible(r, item.show, opts.seasonVis) && themeMatchesRow(r, opts.fTheme))
        .map(row => ({ kind: 'season', row, show: item.show })))
      : shows.map(item => ({ kind: 'show', item }));
  const filmEntries = withFilms ? films.map(row => ({ kind: 'film', row })) : [];
  const counts = {
    shows: !withTv ? 0 : seasons ? new Set(tv.map(e => e.show.id)).size : shows.length,
    entries: !withTv ? 0 : seasons ? tv.length : shows.reduce((n, x) => n + x.seasons.length, 0),
    films: filmEntries.length
  };
  const chrono = seasons; // Seasons is chronological for films too; Shows and Movies-only are A–Z
  const arrange = list => (chrono ? { chrono: true, ...chronoBuckets(list) } : { chrono: false, az: list.slice().sort(compareBrowseAz) });
  const sections = combined
    ? [{ key: 'all', label: 'All media', entries: tv.concat(filmEntries), ...arrange(tv.concat(filmEntries)) }]
    : [
      ...(withTv ? [{ key: 'tv', label: 'TV', entries: tv, ...arrange(tv) }] : []),
      ...(withFilms ? [{ key: 'film', label: 'Movies', entries: filmEntries, ...arrange(filmEntries) }] : [])
    ];
  return { withTv, withFilms, seasons, combined, counts, sections, baseShows: base.shows.length, baseFilms: base.films.length };
}

// The browse views' Status filter: '' (default) everything but Skipped, 'all', or one of
// To Watch / Watching (shows) / Watched (films) / Skipped. A show is matched by its status;
// a film by its view state (a Skipped + Watched pair counts as Skipped).
const BROWSE_STATUS_LABELS = { to_watch: 'To Watch', watching: 'Watching', watched: 'Watched', skipped: 'Skipped' };
function browseShowStatusMatches(show, fStatus) {
  if (fStatus === 'all') return true;
  if (!fStatus) return show.status !== 'skipped';
  return ({ to_watch: 'confirmed', watching: 'watching', skipped: 'skipped' })[fStatus] === show.status;
}
function browseFilmStatusMatches(r, fStatus) {
  const state = filmViewState(r);
  if (fStatus === 'all') return true;
  if (!fStatus) return state !== 'skipped' && state !== 'pair';
  if (fStatus === 'skipped') return state === 'skipped' || state === 'pair';
  return state === fStatus;
}
// Priority and categories (B4/B5), on the show or the film.
function browseStateMatches(rec, f) {
  return priorityMatches(rec.priority, f.fPriority) && categoryMatches(metadataOf(rec), f.cats);
}
// The name shown for a film's TMDB collection. TMDB can rename a collection, and each film keeps the name from when it was
// added, so films with the same collection id all show the most recently added one's name. Display only: nothing is saved.
const tmdbCollectionNamesByRows = new WeakMap(); // rows (one read of the library) → Map(collection id → stored name)
function tmdbCollectionNameOf(r) {
  const rows = browseData && browseData.rows;
  if (!rows || r.tmdb_collection_id == null) return r.tmdb_collection_name;
  let names = tmdbCollectionNamesByRows.get(rows);
  if (!names) {
    const latest = new Map();
    rows.forEach(x => {
      if (x.tmdb_collection_id == null || !x.tmdb_collection_name) return;
      const was = latest.get(x.tmdb_collection_id);
      if (!was || (cmpStr(x.created_at || '', was.created_at || '') || cmpStr(x.id, was.id)) > 0) latest.set(x.tmdb_collection_id, x);
    });
    names = new Map([...latest].map(([id, x]) => [id, x.tmdb_collection_name]));
    tmdbCollectionNamesByRows.set(rows, names);
  }
  return names.get(r.tmdb_collection_id) || r.tmdb_collection_name;
}
// A film's collection tags as shown and filtered: its own TMDB collection's tag by that name, every other tag as saved.
function filmCollectionTags(r) {
  return [...new Set((r.collections || []).map(c => cleanCollectionName(c === r.tmdb_collection_name ? tmdbCollectionNameOf(r) : c)))];
}

// A film by every filter but Watched: Search, Status (its own row), priority,
// categories, the original label, a legacy collection tag (cleaned name, as shown) and a
// watch-with token.
function browseFilmMatches(r, f) {
  return f.textMatches(r.title) && browseFilmStatusMatches(r, f.fStatus) && browseStateMatches(r, f) && themeMatchesRow(r, f.fTheme)
    && (!f.fCollection || filmCollectionTags(r).includes(f.fCollection))
    && (!f.fWatchWith || (r.watch_with || []).includes(f.fWatchWith));
}

// All Movies' Watched filter, on the stored watched flag (not the status).
const BROWSE_WATCH_LABELS = { '': 'Any watched state', unwatched: 'Unwatched only', watched: 'Watched only' };
function browseWatchMatches(r, fWatch) {
  return fWatch === 'unwatched' ? !r.watched : fWatch === 'watched' ? !!r.watched : true;
}

// ─── Filter values of the derived and browse views ───────────────────────────
// A view's filter values are kept for the visit (viewFilterMemory): a redraw (a
// presentation, media or other change, Retry) puts every value back, including
// those of a control the current mode doesn't show, which doesn't filter while
// hidden. A fresh entry starts from the view's defaults; Back puts back the
// values the view had when a collection was opened from it.
const VIEW_FILTER_IDS = ['fSearch', 'fStatus', 'fWatch', 'fTheme', 'fYear', 'fCollection', 'fWatchWith', 'fProgress',
  'fPriority', 'fGenre', 'fForm', 'fFranchise', 'fNetwork', 'fCompany'];

// (The marker checkboxes keep 'on' / ''.)
function currentViewFilters(tag) {
  const values = viewFilterMemory.tag === tag ? { ...viewFilterMemory.values } : {};
  VIEW_FILTER_IDS.forEach(id => { const el = document.getElementById(id); if (el) values[id] = el.value; });
  return values;
}

// Before the filter row is redrawn: whether this is a redraw of the same view
// (or Back), and the values its new controls get.
function viewFilterStart(tag, filtersRowEl, defaults = {}) {
  const restored = takeBackNavFilters(activeViewId);
  const keepState = filtersRowEl.dataset.tab === tag || !!restored;
  return { restored, keepState, values: { ...defaults, ...(restored || (keepState ? currentViewFilters(tag) : {})) } };
}

// Before a loader clears the filter row (reload, Retry, a refresh): the visit keeps the
// controls' current values. Only for this view's own controls, and only once the visit
// has drawn them: a fresh entry (switchView reset the memory) or another view's row keeps nothing.
function holdViewFilters(viewId) {
  const tag = `view:${viewId}`;
  if (viewFilterMemory.tag !== tag || document.getElementById('filtersRow').dataset.tab !== tag) return;
  viewFilterMemory = { tag, values: currentViewFilters(tag) };
}

// After it is drawn: each shown control takes its value (a choice it doesn't offer
// leaves its default), and the visit remembers them all.
function applyViewFilters(tag, values) {
  for (const [id, value] of Object.entries(values)) {
    const el = document.getElementById(id);
    if (!el) continue;
    if (el.tagName === 'SELECT' && ![...el.options].some(o => o.value === value)) continue;
    el.value = value;
  }
  viewFilterMemory = { tag, values: { ...values } };
}

// ─── Navigation ───────────────────────────────────────────────────────────────
// Opens a collection. Back returns to where it was opened from: the same view
// with its filters (D3); moving within the Collections area keeps the first origin.
// It never records the remembered collection (selectCollectionTab does, S2).
function openBrowseCollection(id) {
  if (!browseCollectionOf(id)) { nextCollectionEntryKind = null; return; }
  if (!isCollectionsAreaView(activeViewId)) browseOrigin = collectionsOriginFromHere();
  switchView(id);
}

// Opens a collection as an entry of the given kind (collectionEntry, watchlist.html).
function openCollectionAs(viewId, kind) {
  nextCollectionEntryKind = kind;
  openBrowseCollection(viewId);
}

// A chooser tab (an explicit choice): remembered on this device (O2), then opened.
// The open collection's own tab does nothing.
function selectCollectionTab(collectionId) {
  const viewId = BROWSE_VIEW_PREFIX + collectionId;
  if (activeViewId === viewId) return;
  if (!activeBrowseCollections().some(d => d.collectionId === collectionId)) return;
  recordLastCollection(collectionId);
  openCollectionAs(viewId, 'tab');
}

// ─── The remembered collection (O2, S2) ───────────────────────────────────────
// One device key per signed-in account (auth.js userStorage) holds the id of the collection you last chose. Every storage access is
// guarded (a throwing localStorage getter included). This visit's memory wins over storage
// once a save or removal has failed (diverged), and stands in for it when it can't be read.
// Only a tab choice and the resolution to the remembered collection record it; no fallback does.
const LAST_COLLECTION_KEY = 'watchlist_last_collection';

function readLastCollection() {
  const visit = lastCollectionVisit;
  if (visit.diverged) return visit.id;
  try {
    const v = userStorage.getItem(LAST_COLLECTION_KEY);
    return typeof v === 'string' && v ? v : null;
  } catch (e) {
    return visit.known ? visit.id : null;
  }
}

function recordLastCollection(collectionId) {
  let saved = false;
  try { userStorage.setItem(LAST_COLLECTION_KEY, collectionId); saved = true; } catch (e) { /* this visit only */ }
  lastCollectionVisit = { known: true, id: collectionId, diverged: !saved };
}

function forgetLastCollection() {
  let removed = false;
  try {
    if (localStorage && typeof localStorage.removeItem === 'function') { userStorage.removeItem(LAST_COLLECTION_KEY); removed = true; }
  } catch (e) { /* this visit only */ }
  lastCollectionVisit = { known: true, id: null, diverged: !removed };
}

// A list that can confirm a collection (or every collection) is gone: read completely, with no
// newer failed refresh (organization.js orgCollectionsStale).
function listApplicable() {
  return orgState === 'ready' && !orgCollectionsStale;
}

// The Collections state: which collection opens when nothing is chosen yet. Runs only while
// that state is open, so a late read never navigates away from another area or collection.
function resolveCollectionsDefault() {
  if (!isCollectionsStateView() || orgState !== 'ready') return;
  const list = activeBrowseCollections();
  const applicable = listApplicable();
  if (!list.length) {
    if (applicable) forgetLastCollection(); // "No collections yet." (a stale empty list keeps it)
    return;
  }
  const remembered = readLastCollection();
  if (remembered && list.some(d => d.collectionId === remembered)) {
    recordLastCollection(remembered);
    openCollectionAs(BROWSE_VIEW_PREFIX + remembered, 'remembered');
    return;
  }
  if (remembered) {
    if (!applicable) return; // stale: can't confirm it is gone; the key is kept (Retry or a tab)
    openRememberedFallback(list[0]);
    return;
  }
  openCollectionAs(list[0].id, 'default');
}

// D16: the remembered collection is gone. The first active collection opens (not recorded),
// the key is removed, and a notice says so.
function openRememberedFallback(dest) {
  forgetLastCollection();
  openCollectionAs(dest.id, 'fallback');
  const banner = document.getElementById('banner');
  if (banner) banner.innerHTML = `<div class="banner" role="status">${esc(`Your last collection isn’t available any more; showing ${dest.label}.`)}</div>`;
}

// The Collections state screen: no list, no list loader; the chooser row says what is happening.
function renderCollectionsState() {
  const screen = document.getElementById('settingsScreen');
  if (screen) { screen.style.display = 'none'; screen.innerHTML = ''; }
  ['viewHead', 'filtersRow', 'statsRow', 'tbody', 'cardList'].forEach(id => { const el = document.getElementById(id); if (el) el.innerHTML = ''; });
  SETTINGS_LIST_CONTAINERS.forEach(id => { const el = document.getElementById(id); if (el) el.style.display = 'none'; });
  const filtersRow = document.getElementById('filtersRow');
  if (filtersRow) filtersRow.dataset.tab = '';
  updateCollectionPanel();
}

function browseBack() {
  const origin = browseOrigin || { mediaType: activeMediaType, viewId: null, filters: null };
  const target = origin.viewId || landingViewFor(origin.mediaType).id;
  // S6 (D3): when that view is the entry directly behind, the browser's Back does it (its filters
  // come back from page memory); otherwise it is a new entry, as before.
  if (origin.viewId && typeof routeBehindIs === 'function' && routeBehindIs(target)) { history.back(); return; }
  activeMediaType = origin.mediaType;
  backNavFilters = origin.viewId && origin.filters ? { view: target, values: origin.filters } : null;
  buildMediaSwitch();
  switchView(target);
}

// The filters Back puts back on the view it returns to (once).
function takeBackNavFilters(viewId) {
  if (!backNavFilters || backNavFilters.view !== viewId) return null;
  const values = backNavFilters.values;
  backNavFilters = null;
  return values;
}

// The Collections chooser (S2; it replaced the Browse row and keeps its container and this
// name, which every collections publish calls). Drawn only in the Collections area: your
// active collections as tabs (a complete tabs pattern with manual activation), or a status
// line while they load, can't be read, are absent or there are none. Settings refreshes its
// counts here. On the Collections state a published list resolves the default.
// opts: { hadFocus } focus was in the chooser before the caller changed it; { resolve: false }.
function buildBrowseBar(opts = {}) {
  const bar = document.getElementById('browseBar');
  if (!bar) return;
  if (typeof isSettingsView === 'function' && isSettingsView()) { dropChooserFocusIntent(); bar.innerHTML = ''; updateCollectionPanel(); updateSettingsCounts(); return; }
  if (activeArea !== 'collections') { dropChooserFocusIntent(); bar.innerHTML = ''; updateCollectionPanel(); return; }
  const hadFocus = !!opts.hadFocus || chooserHasFocus();
  const focusedId = hadFocus && document.activeElement ? document.activeElement.id : null;
  bar.innerHTML = collectionsChooserHtml();
  updateCollectionPanel();
  const selected = openCollectionTab();
  if (selected && typeof selected.scrollIntoView === 'function') selected.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  syncCollectionTabOverflow();
  if (hadFocus) {
    const target = chooserFocusTarget(focusedId);
    if (target && typeof target.focus === 'function') { dropChooserFocusIntent(); target.focus(); }
    // Retry redraws the row as "Loading collections…", which has nothing to focus: keep the intent
    // for the answer to this load (S2V2-2).
    else if (orgState === 'loading') armChooserFocusIntent({ seq: orgLoadSeq });
  } else if (chooserFocusIntent) settleChooserFocusIntent();
  if (opts.resolve !== false && isCollectionsStateView()) resolveCollectionsDefault();
}

// Focus that was in the chooser when a Retry's load began, held while nothing could take it. When
// that load answers — its collections published (the selected tab, or Create when there are none),
// or it failed (Retry) — focus returns to the redrawn chooser, but only if it is still lost: not
// after it moved elsewhere, after the page lost focus, after leaving Collections (cleared above),
// or once a newer load (a restore starts one) superseded this one.
// Abandoning it is final: while it is held, focus arriving on any element (a deliberate move;
// the Retry button's own removal moves focus to no element, so it fires nothing), the page losing
// focus or the page being hidden cancels it, even if focus or the page comes back before the
// answer. The listeners exist only while an intent is held.
let chooserFocusIntent = null; // { seq }: the load (orgLoadSeq) it waits for
const CHOOSER_INTENT_CANCELS = [['document', 'focusin'], ['window', 'blur'], ['document', 'visibilitychange']];
function chooserIntentTarget(where) {
  const t = where === 'window' ? window : document;
  return t && typeof t.addEventListener === 'function' && typeof t.removeEventListener === 'function' ? t : null;
}
function cancelChooserFocusIntent(event) {
  if (event && event.type === 'visibilitychange' && document.visibilityState !== 'hidden') return;
  dropChooserFocusIntent();
}
function armChooserFocusIntent(intent) {
  dropChooserFocusIntent();
  chooserFocusIntent = intent;
  CHOOSER_INTENT_CANCELS.forEach(([where, type]) => { const t = chooserIntentTarget(where); if (t) t.addEventListener(type, cancelChooserFocusIntent, true); });
}
function dropChooserFocusIntent() {
  if (!chooserFocusIntent) return;
  chooserFocusIntent = null;
  CHOOSER_INTENT_CANCELS.forEach(([where, type]) => { const t = chooserIntentTarget(where); if (t) t.removeEventListener(type, cancelChooserFocusIntent, true); });
}
function settleChooserFocusIntent() {
  const intent = chooserFocusIntent;
  if (intent.seq !== orgLoadSeq) { dropChooserFocusIntent(); return; }
  const answered = (orgState === 'ready' && orgCollectionsSeq >= intent.seq) || orgState === 'unavailable';
  if (!answered) return;
  dropChooserFocusIntent();
  const active = document.activeElement;
  const lost = !active || active === document.body || active.isConnected === false;
  if (!lost || (typeof documentHasFocus === 'function' && !documentHasFocus())) return;
  const target = chooserFocusTarget(null);
  if (target && typeof target.focus === 'function') target.focus();
}

function collectionsChooserHtml() {
  const status = (text, button = '') => `<p class="collections-state" role="status">${esc(text)}</p>${button}`;
  const retry = handler => ` <button class="btn collections-retry" id="collectionsRetry" onclick="${handler}()">Retry</button>`;
  if (orgState === 'loading') return status('Loading collections…');
  if (orgState !== 'ready') return status('Collections unavailable', retry('loadOrganization'));
  const list = activeBrowseCollections();
  if (!list.length) {
    return listApplicable()
      ? status('No collections yet.', ` <button class="btn btn-link collections-create" id="collectionsCreate" onclick="openSettings(this)">Create one in Settings &amp; Management</button>`)
      : status('Your collections couldn’t be refreshed, so this may be out of date.', retry('retryOrgRefresh'));
  }
  const openId = list.some(d => d.id === activeViewId) ? activeViewId : null;
  const tabs = list.map((d, i) => {
    const selected = d.id === openId;
    const focusable = selected || (!openId && i === 0);
    return `<button type="button" role="tab" class="tab collection-tab${selected ? ' active' : ''}" id="ctab-${esc(d.collectionId)}" aria-controls="mainContent" aria-selected="${selected}" tabindex="${focusable ? 0 : -1}" title="${esc(d.label)}" onclick="selectCollectionTab('${esc(d.collectionId)}')">${esc(d.label)}</button>`;
  }).join('');
  let after = '';
  if (orgCollectionsStale) {
    const remembered = isCollectionsStateView() ? readLastCollection() : null;
    after = remembered && !list.some(d => d.collectionId === remembered)
      ? status('Your last collection couldn’t be checked because your collections may be out of date. Retry, or choose a collection above.', retry('retryOrgRefresh'))
      : ` <span class="browse-stale">Collections may be out of date · <button class="btn" id="collectionsRetry" onclick="retryOrgRefresh()">Retry</button></span>`;
  }
  // One scrolling row. The arrows are for the mouse (tabs-scroll); the keyboard moves with the tabs themselves.
  return `<div class="collection-nav"><button type="button" class="tabs-scroll tabs-left" tabindex="-1" aria-hidden="true" onclick="scrollCollectionTabs(-1)">‹</button><div role="tablist" aria-label="Collections" class="collection-tabs" id="collectionTabs" onkeydown="collectionTabsKeydown(event)" onscroll="syncCollectionTabOverflow()">${tabs}</div><button type="button" class="tabs-scroll tabs-right" tabindex="-1" aria-hidden="true" onclick="scrollCollectionTabs(1)">›</button></div>${after}`;
}

// The row's edges say when there are more tabs that way (styles.css fades them; desktop adds arrows).
function syncCollectionTabOverflow() {
  const tabs = document.getElementById('collectionTabs');
  const nav = tabs && tabs.parentElement;
  if (!nav || !nav.classList) return;
  nav.classList.toggle('can-left', tabs.scrollLeft > 2);
  nav.classList.toggle('can-right', tabs.scrollLeft + tabs.clientWidth < tabs.scrollWidth - 2);
}
function scrollCollectionTabs(direction) {
  const tabs = document.getElementById('collectionTabs');
  if (tabs && typeof tabs.scrollBy === 'function') tabs.scrollBy({ left: direction * tabs.clientWidth * 0.7 });
}
if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') window.addEventListener('resize', syncCollectionTabOverflow);

// The open collection's tab, when it has one (an unavailable collection has none).
function openCollectionTab() {
  return isBrowseCollectionView(activeViewId) && orgState === 'ready' && activeBrowseCollections().some(d => d.id === activeViewId)
    ? document.getElementById(`ctab-${activeViewId.slice(BROWSE_VIEW_PREFIX.length)}`) : null;
}

function chooserHasFocus() {
  return focusedContainerOf(['browseBar']) === 'browseBar' && documentHasFocus();
}

// After a redraw, focus that was in the chooser goes to: Retry again if it was on Retry and Retry is
// drawn again (a repeated failure); the selected tab; the tab with the same id; the first tab (also
// when the focused tab was removed); the chooser's Retry / Create; the visible unavailable message;
// else nowhere.
function chooserFocusTarget(focusedId) {
  const firstTab = (() => { const d = orgState === 'ready' ? activeBrowseCollections()[0] : null; return d ? document.getElementById(`ctab-${d.collectionId}`) : null; })();
  const unavailable = ['collectionUnavailableRow', 'collectionUnavailableCard'].map(id => document.getElementById(id)).find(el => el && isRendered(el)) || null;
  // A Retry that failed again is drawn again: focus stays on it (S2V2-2).
  const retryAgain = focusedId === 'collectionsRetry' ? document.getElementById('collectionsRetry') : null;
  return retryAgain || openCollectionTab() || (focusedId && focusedId.startsWith('ctab-') ? document.getElementById(focusedId) : null) || firstTab
    || document.getElementById('collectionsRetry') || document.getElementById('collectionsCreate') || unavailable;
}

// The tab panel (#mainContent) is labelled by the open collection's tab while it has one;
// otherwise it has no role, so it never names a missing tab.
function updateCollectionPanel() {
  const panel = document.getElementById('mainContent');
  if (!panel) return;
  const tab = openCollectionTab() ? `ctab-${activeViewId.slice(BROWSE_VIEW_PREFIX.length)}` : null;
  if (tab) {
    if (typeof panel.setAttribute === 'function') { panel.setAttribute('role', 'tabpanel'); panel.setAttribute('aria-labelledby', tab); }
  } else if (typeof panel.removeAttribute === 'function') {
    panel.removeAttribute('role');
    panel.removeAttribute('aria-labelledby');
  }
}

// Arrow keys, Home and End move focus among the tabs (roving tabindex); they never open one
// (Enter / Space do, as on any button).
function collectionTabsKeydown(event) {
  if (!event || !['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(event.key)) return;
  const tabs = (orgState === 'ready' ? activeBrowseCollections() : []).map(d => document.getElementById(`ctab-${d.collectionId}`)).filter(Boolean);
  if (!tabs.length) return;
  const at = tabs.findIndex(t => t === event.target || t === document.activeElement);
  const step = event.key === 'ArrowRight' ? 1 : -1;
  const next = event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1 : at < 0 ? 0 : (at + step + tabs.length) % tabs.length;
  if (typeof event.preventDefault === 'function') event.preventDefault();
  tabs.forEach((t, i) => { t.tabIndex = i === next ? 0 : -1; });
  if (typeof tabs[next].focus === 'function') tabs[next].focus();
  // The focused tab is scrolled fully into view within the row (focus() leaves a partly visible one as it is; O-1).
  if (typeof tabs[next].scrollIntoView === 'function') tabs[next].scrollIntoView({ block: 'nearest', inline: 'nearest' });
  syncCollectionTabOverflow();
}

// The view heading is shown only in a browse view. (Restore has no header button since
// S1: it is offered only on Settings, and its entry points refuse elsewhere.)
function updateRestoreVisibility() {
  const head = document.getElementById('viewHead');
  if (head) head.innerHTML = isBrowseView(activeViewId) ? browseHeadHtml() : '';
  updateCollectionAddButton();
}

// A collection's + Add: it opens the picker of saved shows and films (collection-members.js), so it is
// drawn only while the picker may open. Named for its collection; the toolbar stays as it is when
// nothing changed, so focus stays on the button.
function collectionAddButtonHtml() {
  if (!collectionAddAllowed()) return '';
  return `<button type="button" class="btn add-open-btn" id="collectionAddBtn" aria-label="Add to ${esc(currentBrowseDest().label)}" onclick="openAddPicker(this)">+ Add</button>`;
}
function updateCollectionAddButton() {
  const slot = document.getElementById('collectionAddSlot');
  if (!slot) return;
  const shown = !!document.getElementById('collectionAddBtn');
  if (shown !== collectionAddAllowed()) slot.innerHTML = collectionAddButtonHtml();
}

// Re-rendering replaces the controls, so keyboard focus is put back on the
// matching control (same container) when it was in one of these containers.
function focusedContainerOf(ids) {
  const active = document.activeElement;
  if (!active || typeof active.closest !== 'function') return null;
  return ids.find(id => active.closest(`#${id}`)) || null;
}

function refocus(containerId, selector) {
  const el = containerId ? document.getElementById(containerId)?.querySelector(selector) : null;
  if (el && typeof el.focus === 'function') el.focus();
}

function setBrowseMedia(media) {
  if (!isBrowseCollectionView(activeViewId) || !BROWSE_MEDIA_LABELS[media] || media === browseMedia) return;
  const container = focusedContainerOf(['filtersRow']);
  browseMedia = media;
  renderFilters();
  renderBrowseTable(false);
  refocus(container, `[data-media="${media}"]`);
}

// Every fresh entry to a collection: All media, TV seasons All (except Skipped), date sections at
// their defaults, and this collection's remembered Shows/Seasons and grouping.
function enterBrowseCollection(id) {
  const dest = browseCollectionOf(id);
  browseMedia = 'all';
  browseSeasonVis = 'notskipped';
  browseSectionOpen = { ...BROWSE_SECTION_DEFAULTS };
  const layout = readBrowseLayout(dest ? dest.layoutKey : null);
  browsePresentation = layout.presentation;
  browseGrouping = layout.grouping;
  browseLayoutPending = !dest; // S6: opened by its route before the collections were read
}

// Anything missing, unknown or unreadable falls back to Shows + Separate.
function readBrowseLayout(key) {
  const layout = { presentation: 'shows', grouping: 'separate' };
  if (!key) return layout;
  try {
    const saved = JSON.parse(userStorage.getItem(key));
    if (saved && saved.presentation === 'seasons') layout.presentation = 'seasons';
    if (saved && saved.grouping === 'combined') layout.grouping = 'combined';
  } catch (e) { /* storage unavailable or unreadable: defaults */ }
  return layout;
}

function saveBrowseLayout() {
  const dest = currentBrowseDest();
  if (!dest) return;
  try {
    userStorage.setItem(dest.layoutKey, JSON.stringify({ presentation: browsePresentation, grouping: browseGrouping }));
  } catch (e) { /* storage unavailable: this visit only */ }
}

function setBrowsePresentation(mode) {
  if (!isBrowseCollectionView(activeViewId) || !BROWSE_PRESENTATIONS[mode] || mode === browsePresentation) return;
  const container = focusedContainerOf(['filtersRow']);
  browsePresentation = mode;
  saveBrowseLayout();
  renderFilters();
  renderBrowseTable(false);
  refocus(container, `[data-presentation="${mode}"]`);
}

function setBrowseGrouping(grouping) {
  if (!isBrowseCollectionView(activeViewId) || !BROWSE_GROUPINGS[grouping] || grouping === browseGrouping) return;
  const container = focusedContainerOf(['filtersRow']);
  browseGrouping = grouping;
  saveBrowseLayout();
  renderFilters();
  renderBrowseTable(false);
  refocus(container, `[data-grouping="${grouping}"]`);
}

// TV seasons (Seasons only): which season entries to list; never films. Kept for
// the visit across Shows/Seasons and media changes; All on every fresh entry.
function setBrowseSeasonVis(vis) {
  if (!isBrowseCollectionView(activeViewId) || !BROWSE_SEASON_VIS_LABELS[vis]) return;
  browseSeasonVis = vis;
  renderTable();
}

function toggleBrowseSection(name) {
  if (!isBrowseCollectionView(activeViewId) || !(name in BROWSE_SECTION_DEFAULTS)) return;
  const container = focusedContainerOf(['tbody', 'cardList']);
  browseSectionOpen[name] = !browseSectionOpen[name];
  renderBrowseTable(false);
  refocus(container, `[data-section="${name}"]`);
}

function toggleBrowseShow(key) {
  if (!isBrowseView(activeViewId)) return;
  const container = focusedContainerOf(['tbody', 'cardList']);
  if (expandedShows.has(key)) expandedShows.delete(key);
  else { expandedShows.add(key); requestShowRating(tvShowsById.get(key)); }
  renderBrowseTable(false);
  refocus(container, `[data-show-key=${JSON.stringify(String(key))}]`);
}

// ─── Loading ──────────────────────────────────────────────────────────────────
// Every row and every show (and, for a collection, every collection and
// membership), read completely (fetchAllRowsStrict) or not at all. GET only.
// Refetched on every entry and on Retry; filters, media and expansion work on
// the loaded snapshot. A response for an earlier entry is dropped. The reads are
// concurrent, not one transaction: a membership whose show or film wasn't read
// is reported (Read again), never repaired.
// Returns true once the view shows a complete read, false when it failed, null when superseded
// (or a change overlapped it: it reads again once the lane is free, write-lane.js).
// S3: the collection draws from the page's one show list (tvShowsById), so an edit made here or in
// All TV is the same object everywhere and a late read never replaces it.
// A view that already shows a complete list is read in place, as the TV views (derived-views.js
// beginListReread); only a first read shows "Loading…". Focus follows the one focus rule.
async function loadBrowseView() {
  const viewId = activeViewId;
  if (!isBrowseView(viewId)) return null;
  const seq = ++browseLoadSeq;
  const stamp = readStamp();
  const isCollection = isBrowseCollectionView(viewId);
  const inPlace = !!browseData && browseData.loaded;
  if (inPlace) { beginListReread(); showError(''); } // a reread clears the error line, as a first read does
  else {
    const hadFocus = isCollection && listHasFocus();
    browseData = null;
    document.getElementById('statsRow').innerHTML = '';
    // The filter row's view tag stays: Retry (or a refresh) puts this visit's filters back
    // (viewFilterMemory, holding the current controls first); a fresh entry has already reset them (switchView).
    holdViewFilters(viewId);
    document.getElementById('filtersRow').innerHTML = '';
    document.getElementById('viewHead').innerHTML = browseHeadHtml();
    showError('');
    paintBrowseMessage('Loading…', false);
    if (hadFocus) focusListMessage('[data-loading]');
  }
  const showsRead = startShowsRead();
  try {
    const orgRead = orgReadStart();
    const [rows, shows, gov, marks, cuSettings, tmdbCache, collections, memberships] = await Promise.all([fetchAllRowsStrict(TABLE), fetchAllRowsStrict('tv_shows'),
      readGovernance(), readEpisodeMarks(true), readShowUpdateSettings(true), readTmdbCache(), ...(isCollection ? [readPersonalCollections(), fetchAllRowsStrict('collection_memberships')] : [])]);
    requireB45Shape(shows, 'priority');
    requireB45Shape(rows, 'priority');
    publishAllTvShows(showsRead, shows);
    if (seq !== browseLoadSeq || activeViewId !== viewId) return null;
    if (!readFresh(stamp)) { readAgainWhenFree(() => { if (seq === browseLoadSeq && activeViewId === viewId) loadBrowseView(); }); return null; }
    publishGovernance(governanceCovers(gov, rows, shows));
    publishEpisodeMarks(marks); // EP1 (episodes.js)
    publishTmdbCache(tmdbCache); // TC1 (tmdb-cache.js)
    cuPublishShowSettings(cuSettings); // item 4 (collection-updates.js)
    let dest = null, members = null, memberRows = null;
    if (isCollection) {
      const hadFocus = chooserHasFocus();
      const published = publishCollections(collections, orgRead);
      const c = collections.find(x => BROWSE_VIEW_PREFIX + x.id === viewId);
      if (!c || c.archived_at) {
        endListReread(true);
        showUnavailableCollection(viewId, hadFocus);
        return true;
      }
      if (published) buildBrowseBar({ hadFocus });
      dest = browseDestFromCollection(c);
      if (browseLayoutPending) { // S6: its remembered layout, now that its key is known
        const layout = readBrowseLayout(dest.layoutKey);
        browsePresentation = layout.presentation;
        browseGrouping = layout.grouping;
        browseLayoutPending = false;
      }
      members = membersOf(memberships, c.id);
      memberRows = memberships.filter(m => m.collection_id === c.id); // with their ids: Remove names the one it read (S4)
    }
    endListReread(true);
    browseData = { rows, dest, members, memberRows, loaded: true };
    renderFilters();
    renderTable();
    scheduleTmdbWork(rows); // TC1: missing or old TMDB details, in the background
    return true;
  } catch(e) {
    console.error(e);
    if (seq !== browseLoadSeq || activeViewId !== viewId) return null;
    if (inPlace) { endListReread(false, 'loadBrowseView', e); return false; }
    const hadFocus = isCollection && listHasFocus();
    showError(`Couldn't read everything that's saved, so nothing is shown rather than an incomplete list. ${e.message}`);
    paintBrowseMessage('Failed to load.', true);
    if (hadFocus) focusListMessage('[data-retry]');
    return false;
  }
}

// The open collection's own (current) read found it missing or archived (S2). Confirmed gone
// (an applicable list no longer has it active): an automatic remembered entry gets D16; other
// entries stay with the message (no redirect) and forget the key only if it names this one.
function showUnavailableCollection(viewId, hadFocus) {
  const collectionId = viewId.slice(BROWSE_VIEW_PREFIX.length);
  const kind = collectionEntry && collectionEntry.viewId === viewId ? collectionEntry.kind : 'tab';
  const list = orgState === 'ready' ? activeBrowseCollections() : [];
  const confirmed = listApplicable() && !list.some(d => d.id === viewId);
  if (kind === 'remembered' && confirmed) {
    if (list.length) openRememberedFallback(list[0]);
    else { forgetLastCollection(); routeNavMode = 'replace'; try { switchView(COLLECTIONS_VIEW_ID); } finally { routeNavMode = null; } }
    return;
  }
  if (confirmed && (kind === 'tab' || kind === 'return' || kind === 'route') && readLastCollection() === collectionId) forgetLastCollection();
  const others = list.some(d => d.id !== viewId);
  const text = `This collection isn’t available any more.${others ? ' Choose another collection above.' : ''}`;
  const readAgain = kind === 'remembered' ? ` <button class="btn" onclick="loadBrowseView()">Read again</button>` : '';
  const back = browseBackHtml();
  document.getElementById('viewHead').innerHTML = back ? `<div class="browse-head">${back}</div>` : '';
  document.getElementById('tbody').innerHTML = `<tr><td colspan="6" class="loading collection-unavailable" id="collectionUnavailableRow" tabindex="-1" data-unavailable="1">${esc(text)}${readAgain}</td></tr>`;
  document.getElementById('cardList').innerHTML = `<div class="loading collection-unavailable" id="collectionUnavailableCard" tabindex="-1" data-unavailable="1">${esc(text)}${readAgain}</div>`;
  buildBrowseBar({ hadFocus, resolve: false });
}

// In a collection (S3) the loading text can take focus from the page while a reread runs and
// Retry is the focus after a failed one (B6, as derived-views.js paintDerivedMessage); All Movies is unchanged.
function paintBrowseMessage(text, withRetry) {
  const hooks = isBrowseCollectionView(activeViewId);
  const retry = withRetry ? ` <button class="btn"${hooks ? ' data-retry="1"' : ''} onclick="loadBrowseView()">Retry</button>` : '';
  const hook = hooks && !withRetry ? ' tabindex="-1" data-loading="1"' : '';
  document.getElementById('tbody').innerHTML = `<tr><td colspan="${browseColspan()}" class="loading"${hook}>${esc(text)}${retry}</td></tr>`;
  document.getElementById('cardList').innerHTML = `<div class="loading"${hook}>${esc(text)}${retry}</div>`;
}

// ─── Filters ──────────────────────────────────────────────────────────────────
// The heading (title, Back, explanation) sits above the stats; in a collection,
// All media / TV / Movies stays outside the collapsible filter panel on phones.
function browseHeadHtml() {
  const dest = currentBrowseDest();
  if (!isBrowseCollectionView(activeViewId)) {
    // The Movies button names this view; the heading stays for screen readers.
    return `<h2 class="visually-hidden">All Movies</h2>`;
  }
  const back = browseBackHtml();
  if (!dest) return back ? `<div class="browse-head">${back}</div>` : '';
  // S3-D3, as amended by S4: shows and films are edited here; Remove changes only the collection.
  const notes = [dest.note, `Changes here apply everywhere in your library. Remove takes a title out of ${dest.label} only.`].filter(Boolean);
  return `<div class="browse-head">
      <h2 class="browse-title">${esc(dest.label)} — ${BROWSE_MEDIA_LABELS[browseMedia]}</h2>
      <p class="browse-note">${esc(notes.join(' '))}</p>
      <span class="browse-head-actions">${back}<button class="btn btn-link browse-edit-members" onclick="openManage('members', '${esc(dest.collectionId)}', this)">Edit collection</button></span>
    </div>`;
}

// D3: "← Back to <the view the area was entered from>"; no origin, no link.
function browseBackHtml() {
  const viewId = browseOrigin && browseOrigin.viewId;
  const view = viewId ? [...DERIVED_VIEWS, ALL_MOVIES_VIEW].find(v => v.id === viewId) : null;
  return view ? `<button class="btn btn-link browse-back" onclick="browseBack()">← Back to ${esc(view.label)}</button>` : '';
}

// What a browse view's filter choices are drawn from: every loaded show and film
// of the view, whatever is shown, so a choice can always be changed or cleared.
function browseFilterBase() {
  if (!browseData || !browseData.loaded) return { shows: [], films: [] };
  if (!isBrowseCollectionView(activeViewId)) return { shows: [], films: deriveAllMovies(browseData.rows).films };
  if (!browseData.members) return { shows: [], films: [] };
  return deriveBrowseCollection(browseData.rows, tvShowsById, browseData.members, localTodayStr());
}

// Collection tag and watch-with filters for the films' existing labels (offered
// only when some film has one). Watch-with is by token, labelled as the choice is now.
// B10: two labelled fields of the More filters panel ({ tag, watchWith }).
function filmTagFiltersHtml(films) {
  const tags = [...new Set(films.flatMap(filmCollectionTags).filter(Boolean))].sort((a, b) => a.localeCompare(b));
  const tokens = [...new Set(films.flatMap(r => r.watch_with || []).filter(Boolean))]
    .map(t => ({ t, label: watchWithArchived(t) ? `${watchWithLabel(t)} (archived)` : watchWithLabel(t) }))
    .sort((a, b) => a.label.localeCompare(b.label) || cmpStr(a.t, b.t));
  // All Movies: a person collection's tag offers ↻ Refresh beside it (collections-pull.js).
  const allMovies = activeViewId === ALL_MOVIES_VIEW.id;
  const tagSelect = tags.length
    ? `<select id="fCollection" onchange="renderTable()${allMovies ? '; updateCollectionRefreshLink()' : ''}" aria-label="Collection tag">
        <option value="">All collection tags</option>${tags.map(c => `<option value="${esc(c)}">${esc(c)}</option>`).join('')}
      </select>${allMovies ? '<span id="collectionRefreshLink"></span>' : ''}` : '';
  const wwSelect = tokens.length
    ? `<select id="fWatchWith" onchange="renderTable()" aria-label="Watch with">
        <option value="">Watch with: anyone</option>${tokens.map(w => `<option value="${esc(w.t)}">${esc(w.label)}</option>`).join('')}
      </select>` : '';
  return { tag: filterFieldHtml('Collection tag', 'fCollection', allMovies && tagSelect ? `<div class="filter-field-row">${tagSelect}</div>` : tagSelect),
    watchWith: filterFieldHtml('Watch with', 'fWatchWith', wwSelect) };
}

// B10: one filter bar (render.js filterBarHtml). Visible: Search, Status, All Movies' Watched and,
// in a collection's Seasons, the TV seasons choice; everything else in the More filters panel.
function renderBrowseFilters() {
  const filtersRowEl = document.getElementById('filtersRow');
  const tag = `view:${activeViewId}`;
  const dest = isBrowseCollectionView(activeViewId);
  // All Movies opens on Unwatched only; a changed choice is kept for the visit and by Back.
  const { restored, values } = viewFilterStart(tag, filtersRowEl, dest ? {} : { fWatch: 'unwatched' });
  filterPanelStart(tag, restored);
  const base = browseFilterBase();
  const mediaToggle = dest
    ? `<div class="view-toggle" role="group" aria-label="Media">${Object.entries(BROWSE_MEDIA_LABELS).map(([media, label]) =>
        `<button class="view-toggle-btn${browseMedia === media ? ' active' : ''}" data-media="${media}" aria-pressed="${browseMedia === media}" onclick="setBrowseMedia('${media}')">${label}</button>`).join('')}</div>`
    : '';
  // Shows/Seasons (not for Movies only) outside the filters; Separate/Combined (All media only) in the Filters panel.
  const toggleGroup = (label, attr, setter, options, current) =>
    `<div class="view-toggle" role="group" aria-label="${label}">${Object.entries(options).map(([value, text]) =>
      `<button class="view-toggle-btn${current === value ? ' active' : ''}" data-${attr}="${value}" aria-pressed="${current === value}" onclick="${setter}('${value}')">${text}</button>`).join('')}</div>`;
  const layoutToggles = dest && browseMedia !== 'movie'
    ? `<div class="browse-toggles">${toggleGroup('TV presentation', 'presentation', 'setBrowsePresentation', BROWSE_PRESENTATIONS, browsePresentation)}</div>`
    : '';
  const groupingField = dest && browseMedia === 'all'
    ? `<div class="filter-field"><span class="filter-field-label" id="groupingLabel">TV and films</span>${toggleGroup('Grouping', 'grouping', 'setBrowseGrouping', BROWSE_GROUPINGS, browseGrouping)}</div>`
    : '';
  const seasonVisSelect = dest && browseMedia !== 'movie' && browsePresentation === 'seasons'
    ? `<select id="fSeasonVis" class="season-vis-select" onchange="setBrowseSeasonVis(this.value)" aria-label="TV seasons">${Object.entries(BROWSE_SEASON_VIS_LABELS).map(([value, text]) =>
        `<option value="${value}"${browseSeasonVis === value ? ' selected' : ''}>Seasons: ${value === 'notskipped' ? 'Not skipped' : text}</option>`).join('')}</select>`
    : '';
  const watchSelect = dest
    ? ''
    : `<select id="fWatch" onchange="renderTable()" aria-label="Watched">${Object.entries(BROWSE_WATCH_LABELS).map(([value, text]) =>
        `<option value="${value}"${value === 'unwatched' ? ' selected' : ''}>${text}</option>`).join('')}</select>`;
  const themes = base.shows.flatMap(x => x.seasons.map(r => r.theme)).concat(base.films.map(r => r.theme));
  const themeSelect = themeFilterSelectHtml(themes);
  const categoryFields = categoryFilterSelectsHtml(base.shows.map(x => x.show).concat(base.films));
  const statusValues = dest ? ['to_watch', 'watching', 'watched', 'skipped'] : ['to_watch', 'watched', 'skipped'];
  const yearSelect = dest ? '' : yearFilterSelectHtml(base.films); // All Movies (Stage 4b)
  // The films' labels: only while films are shown (a collection's TV only hides them, and they don't filter then).
  const tagFilters = !dest || browseMedia !== 'tv' ? filmTagFiltersHtml(base.films) : { tag: '', watchWith: '' };
  document.getElementById('viewHead').innerHTML = browseHeadHtml();
  // .browse-controls scopes the larger phone touch targets to these views (All TV's toggle is unchanged).
  filtersRowEl.innerHTML = filterBarHtml({
    lead: dest ? `<div class="browse-controls">${mediaToggle}${layoutToggles}</div>` : '',
    search2: tmdbQuickHtml(dest ? (browseMedia === 'all' ? 'mixed' : browseMedia) : 'movie', dest ? currentBrowseDest() : undefined),
    trail: dest ? `<span id="collectionAddSlot" class="collection-add-slot">${collectionAddButtonHtml()}</span>` : libraryAddButtonHtml('movie'),
    line: `${watchSelect}${seasonVisSelect}`,
    cats: [categoryFields],
    marks: [filterFieldHtml('Status', 'fStatus', `
      <select id="fStatus" onchange="renderTable()">
        <option value="">All (except Skipped)</option>
        <option value="all">All statuses</option>
        ${statusValues.map(v => `<option value="${v}">${esc(BROWSE_STATUS_LABELS[v])}</option>`).join('')}
      </select>`), filterFieldHtml('Priority', 'fPriority', priorityFilterSelectHtml()), tagFilters.watchWith],
    more: [groupingField, filterFieldHtml('Year', 'fYear', yearSelect), tagFilters.tag, filterFieldHtml('Original label', 'fTheme', themeSelect)]
  });
  filtersRowEl.dataset.tab = tag;

  const tmdbPanel = document.getElementById('tmdbPanel');
  tmdbPanel.style.display = 'none';
  tmdbPanel.innerHTML = '';

  applyViewFilters(tag, values);
  if (!dest) updateCollectionRefreshLink();
}

// ─── Rendering ────────────────────────────────────────────────────────────────
// The focus is recorded just before the redraw and put back by the B6 chain (the one focus rule,
// derived-views.js). Returns the view's focus listing.
// chain: false for the layout and expansion toggles, which keep their own focus rule (refocus).
function renderBrowseTable(chain = true) {
  if (!browseData || !browseData.loaded) return null;
  const collection = isBrowseCollectionView(activeViewId);
  const rec = chain ? captureListFocus() : null;
  const thead = document.getElementById('tableHead');
  if (thead) thead.innerHTML = collection
    ? `<tr><th>Title</th><th class="col-cats">Categories</th><th class="col-next">Next / Release</th><th>Status</th><th>Action</th><th>Progress</th></tr>`
    : `<tr><th class="col-movie">Title</th><th class="col-genres">Genres</th><th class="col-groups">Groups</th><th class="col-rel">Release</th><th class="col-status">Status</th><th class="col-watch">Watched</th><th class="col-menu"><span class="visually-hidden">More</span></th></tr>`;
  const today = localTodayStr();
  const val = id => document.getElementById(id)?.value || ''; // a control that isn't shown doesn't filter
  const q = val('fSearch').trim().toLowerCase();
  const f = { textMatches: title => !q || (title || '').toLowerCase().includes(q), fStatus: val('fStatus'),
    fTheme: val('fTheme'), fCollection: val('fCollection'), fWatchWith: val('fWatchWith'),
    fPriority: val('fPriority'), cats: categoryFilterValues() };
  const dest = currentBrowseDest();
  let listing = null;
  if (collection) { if (dest) listing = renderBrowseCollection(dest, today, f); }
  else listing = renderAllMovies(today, { ...f, fYear: val('fYear'), fWatch: val('fWatch') });
  renderFilterBarState(); // B10: chips, More filters count (render.js)
  if (rec) applyListFocus(rec, listing);
  if (typeof applyPendingReveal === 'function') applyPendingReveal(); // Q1: a queued item opened from Queues
  return listing;
}

const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

// All Movies has seven columns (its Genres and Groups); collections six.
function browseColspan() {
  return activeViewId === ALL_MOVIES_VIEW.id ? 7 : 6;
}

// empty: the view's empty-state message (S3: focusable by the page only, the focus chain's F-4).
function browseNoteHtml(msg, extra = '', empty = false) {
  const hook = empty ? ' tabindex="-1" data-empty="1"' : '';
  return {
    row: `<tr class="empty-row"><td colspan="${browseColspan()}"${hook}>${esc(msg)}${extra}</td></tr>`,
    card: `<div class="empty-row" style="padding:1rem 0"${hook}>${esc(msg)}${extra}</div>`
  };
}

// name: the section's focus name (S3: a heading the page can focus, the focus chain's F-6).
function browseSectionHtml(label, count, name) {
  const hook = name ? ` tabindex="-1" data-section="${esc(name)}"` : '';
  return {
    row: `<tr class="browse-section-row"><th colspan="6" scope="colgroup"${hook}>${esc(label)} <span class="section-count">${esc(count)}</span></th></tr>`,
    card: `<h3 class="browse-section-card"${hook}>${esc(label)} <span class="section-count">${esc(count)}</span></h3>`
  };
}

// One collection, as chosen by media, TV presentation and grouping: a TV and a
// Movies section (Separate) or one interleaved section (Combined), each A–Z
// (Shows; Movies only) or chronological (Seasons) with TBA and Date needs review
// apart. Counts keep shows, season entries and films apart and don't depend on
// grouping. Status is the show's for TV and the film's own.
// S3 / S4: TV entries carry All TV's controls and films All Movies'. Returns the focus chain's listing
// (B6, derived-views.js): per section its entries (dated), and its TBA and Date needs review parts.
function renderBrowseCollection(dest, today, f) {
  const base = deriveBrowseCollection(browseData.rows, tvShowsById, browseData.members, today);
  const v = deriveBrowsePresentation(base, { media: browseMedia, presentation: browsePresentation, grouping: browseGrouping,
    seasonVis: browseSeasonVis, ...f });
  const { counts } = v;
  const listing = { sections: [] };

  // B8: the counts are in the section headings (no tiles).
  document.getElementById('statsRow').innerHTML = '';

  let html = '', cardHtml = '';
  const add = out => { html += out.row; cardHtml += out.card; };
  if (base.badLinks > 0) {
    // Describes this read, not the data: a show or film can be missing from it because the read was
    // incomplete or something changed meanwhile.
    add(browseNoteHtml(`⚠️ This read didn’t include ${plural(base.badLinks, 'member', 'members')} of this collection, so ${base.badLinks === 1 ? 'it isn’t' : 'they aren’t'} listed. That usually means the read was incomplete or something changed meanwhile; it doesn’t mean anything was deleted. Nothing was changed.`,
      ` <button class="btn" onclick="loadBrowseView()">Read again</button>`));
  }
  if (base.unclassified > 0) {
    add(browseNoteHtml(`⚠️ ${plural(base.unclassified, 'saved entry here is', 'saved entries here are')} neither a TV season nor a film, so ${base.unclassified === 1 ? 'it isn’t' : 'they aren’t'} listed.`));
  }
  if (v.withTv && (f.fCollection || f.fWatchWith)) {
    add(browseNoteHtml('Only films carry collection tags and watch-with choices, so no TV is listed while one of those filters is set.'));
  }
  // Only a choice that narrows by watched or skipped state; the default and All don't need it.
  if (v.seasons && v.withFilms && ['towatch', 'watched', 'skipped'].includes(browseSeasonVis)) {
    add(browseNoteHtml(`TV seasons: ${BROWSE_SEASON_VIS_LABELS[browseSeasonVis]}. Films aren’t filtered by this.`));
  }
  // B8: shows and films as "N of T" when filters narrow them (T: the members read); season
  // entries without a total (the TV seasons choice would make one misleading).
  const ofTotal = (n, t, one, many) => (n === t ? plural(t, one, many) : `${n} of ${plural(t, one, many)}`);
  const showsPart = `${ofTotal(counts.shows, v.baseShows, 'show', 'shows')} · ${plural(counts.entries, 'season entry', 'season entries')}`;
  const filmsPart = ofTotal(counts.films, v.baseFilms, 'film', 'films');
  const countLabel = { tv: `· ${showsPart}`, film: `· ${filmsPart}`, all: `· ${showsPart} · ${filmsPart}` };
  v.sections.forEach(section => {
    add(browseSectionHtml(section.label, countLabel[section.key], section.key));
    const entryHtml = (e, needsReview, part) => browseEntryHtml(e, today, v.combined, needsReview, part);
    if (!section.chrono) {
      const az = sortForView(section.az, compareBrowseAz); // item 13: each section on its own (view-sort.js)
      az.forEach(e => add(entryHtml(e, false, section.key)));
      listing.sections.push({ name: section.key, shown: true, open: true, heading: true, keys: az.map(browseEntryId) });
    } else {
      let lastYear = '';
      section.dated.forEach(e => {
        const year = e.row.date_sort.substring(0, 4);
        if (year !== lastYear) {
          add({ row: `<tr class="year-group"><td colspan="6">${esc(year)}</td></tr>`, card: `<div class="card-year-group">${esc(year)}</div>` });
          lastYear = year;
        }
        add(entryHtml(e, false, section.key));
      });
      listing.sections.push({ name: section.key, shown: true, open: true, heading: true, keys: section.dated.map(browseEntryId) });
      if (section.entries.length > 0 && section.dated.length === 0) add(browseNoteHtml('No dated entries; see below.'));
      [['Tba', 'TBA', section.tba, false], ['Review', 'Date needs review', section.review, true]].forEach(([suffix, label, list, needsReview]) => {
        const name = section.key + suffix;
        listing.sections.push({ name, shown: list.length > 0, open: !!browseSectionOpen[name], heading: true, keys: list.map(browseEntryId) });
        if (!list.length) return;
        add(browseSubsectionHtml(name, label, list.length));
        if (browseSectionOpen[name]) list.forEach(e => add(entryHtml(e, needsReview, name)));
      });
    }
    if (section.entries.length === 0) {
      const msg = section.key === 'tv'
        ? (v.baseShows === 0 ? `No TV shows in ${dest.label}.` : v.seasons ? 'No TV seasons match these filters.' : 'No TV shows match these filters.')
        : section.key === 'film'
          ? (v.baseFilms === 0 ? 'No films in this collection.' : 'No films match these filters.')
          : (v.baseShows + v.baseFilms === 0 ? `Nothing in ${dest.label}.` : 'Nothing matches these filters.');
      add(browseNoteHtml(msg, /match(es)? these filters/.test(msg) ? filterEmptyClearHtml() : '', true));
    }
  });
  document.getElementById('tbody').innerHTML = html;
  document.getElementById('cardList').innerHTML = cardHtml;
  return listing;
}

// part: the focus listing's section the entry is drawn in (its data-row-section).
function browseEntryHtml(e, today, combined, needsReview, part) {
  if (e.kind === 'show') return browseShowHtml(e.item, today, combined, part);
  if (e.kind === 'film') return browseFilmHtml(e.row, today, part);
  return browseSeasonEntryHtml(e, today, combined, part);
}

// A collapsible date section (TBA, Date needs review): a real button, so it can
// be reached and toggled by keyboard; focus returns to it after redrawing.
function browseSubsectionHtml(name, label, count) {
  const open = !!browseSectionOpen[name];
  const btn = `<button class="section-toggle" data-section="${name}" aria-expanded="${open}" onclick="toggleBrowseSection('${name}')"><span class="expand-chevron">${open ? '▾' : '▸'}</span> ${esc(label)} <span class="section-count">${count}</span></button>`;
  return { row: `<tr class="browse-subsection-row"><td colspan="6">${btn}</td></tr>`, card: `<div class="browse-subsection-card">${btn}</div>` };
}

// B8: the count is the films the list holds of every saved film (all statuses, watched or
// not), and the library's watched by the stored flag (UI polish: "12 films · 0 watched"; filtered,
// "8 of 12 films · 0 of 12 watched", so the watched count is never read as the shown ones').
function renderAllMovies(today, f) {
  const { films, unclassified } = deriveAllMovies(browseData.rows);
  const matching = films.filter(r => (!f.fYear || rowYear(r) === f.fYear) && browseFilmMatches(r, f));
  const shown = matching.filter(r => browseWatchMatches(r, f.fWatch));
  const libWatched = films.filter(r => r.watched).length;
  const library = films.length ? ` · ${shown.length === films.length ? libWatched : `${libWatched} of ${films.length}`} watched` : '';
  document.getElementById('statsRow').innerHTML = countLineHtml(countScoped(shown.length, films.length, 'film', 'films') + library);
  let html = '', cardHtml = '';
  const add = out => { html += out.row; cardHtml += out.card; };
  if (unclassified > 0) {
    add(browseNoteHtml(`⚠️ ${plural(unclassified, 'saved entry is', 'saved entries are')} neither a TV season nor a film, so ${unclassified === 1 ? 'it isn’t' : 'they aren’t'} listed.`));
  }
  const sorted = sortForView(shown, compareFilms); // item 13 (view-sort.js)
  sorted.forEach(r => add(allMoviesFilmHtml(r, today, films)));
  if (shown.length === 0) add(browseNoteHtml(films.length === 0 ? 'No films saved yet.' : 'No films match these filters.', films.length ? filterEmptyClearHtml() : ''));
  document.getElementById('tbody').innerHTML = html;
  document.getElementById('cardList').innerHTML = cardHtml;
  fitMoviePillLines(); // before the focus chain puts focus back, so it never lands on a pill this hides
  return { sections: [{ name: 'film', shown: true, open: true, heading: false, keys: sorted.map(r => r.id) }] };
}

// A stored date as text, with what it means: TBA (text or sentinel, whatever the
// guessed date_sort), "date needs review" (no valid date), or Upcoming. Never a
// release year that isn't stored.
function browseDateHtml(r, today) {
  if (isTbaRow(r)) return /TBA/i.test(r.display_date || '') ? esc(r.display_date) : `${esc(r.display_date)} <span class="ro-tag">TBA</span>`;
  if (!isValidDateSort(r.date_sort)) return `${esc(r.display_date)}<span class="review-tag">date needs review</span>`;
  return `${esc(r.display_date)}${r.date_sort > today ? '<span class="upcoming-tag">Upcoming</span>' : ''}`;
}

// A show (S3): All TV's show entry — the status select, the ⋯ with priority, the Mark watched shortcut,
// Up to date, the expand button, and when expanded the show actions, its listed seasons with
// Watched, Skip / Keep, Match (eligible rows) and Delete… (rows that aren't built-in catalog
// entries), and + Add season… (derived-views.js derivedShowHtml, the same functions and guards).
// The collection keeps its own date text and the Combined kind tag. part: its focus section.
// Its expand button is the collection's own (S2's label and toggleBrowseShow, which keeps focus on it),
// with the focus chain's hook (data-primary).
function browseShowHtml(item, today, combined, part) {
  const keyArg = esc(item.key).replace(/'/g, "\\'");
  const expandBtn = isExpanded => `<button class="expand-btn" data-show-key="${esc(item.key)}" aria-expanded="${isExpanded}" aria-label="${isExpanded ? 'Hide' : 'Show'} seasons of ${esc(item.title)}" data-primary="1" onclick="toggleBrowseShow('${keyArg}')"><span class="expand-chevron">${isExpanded ? '▾' : '▸'}</span></button>`;
  return derivedShowHtml(item, today, { section: part || 'tv', kindTag: combined ? '<span class="ro-tag">TV show</span>' : '',
    dateHtml: r => browseDateHtml(r, today), expandBtn });
}

// One TV season entry (Seasons): titled by its show, then its stored label. S3: All TV Seasons'
// controls (derived-views.js allTvSeasonRowHtml) — the show's status as a read-only label (changed
// in Shows), the existing Watched control (release rule unchanged) and Skip / Keep — with the B6
// focus hooks. S4 (O3): Remove show…, which takes the whole show (every season) out of the
// collection. part: its focus section.
function browseSeasonEntryHtml(e, today, combined, part) {
  const { row: r, show } = e;
  const remove = seasonActionHtml('remove', collectionRemoveShowHtml(show, r));
  const item = seasonItemAttrs(r, part || 'tv');
  const dimClass = isOffList(r) ? 'row-skipped' : '';
  const badges = metadataChipsHtml(show, r.id, themeBadgeHtml(rowCatalogOf(r), r.theme, r.id));
  const badgesCell = categoryCellHtml(show, r.id, themeBadgeHtml(rowCatalogOf(r), r.theme, r.id)); // the desktop row's one line; the card lists every pill
  const kindTag = combined ? '<span class="ro-tag">TV</span>' : '';
  const statusHtml = `<span class="status-pill s-${esc(show.status)}" title="Show status — applies to every season of ${esc(show.title)}. Switch to Shows to change it.">${esc(statusOptionLabel(show.status))}</span>`;
  const releaseOpts = { requireReleased: true, today };
  const row = `<tr class="browse-season-row ${dimClass}"${item}>
      <td tabindex="-1" data-primary="1">${priorityMarkHtml(show.priority)}<span class="show-title">${esc(show.title)}</span>${priorityMarkHtml(show.priority, true)}<span class="season-lbl"> · ${esc(r.season)}</span>${episodeProgressHtml(r)}${kindTag}</td>
      <td>${badgesCell}</td>
      <td class="date-cell">${browseDateHtml(r, today)}</td>
      <td>${statusHtml}</td>
      <td>${seasonActionHtml('season-watch', seasonWatchControlHtml(r, releaseOpts, false))}</td>
      <td>${seasonActionHtml('season-control', seasonRowControlHtml(r))} ${queueSeasonButtonHtml(r)} ${remove}</td>
    </tr>`;
  const card = `<div class="item-card ${dimClass}"${item}>
      <div class="card-top">
        <div class="card-title-block" tabindex="-1" data-primary="1">
          <span class="card-title">${priorityMarkHtml(show.priority)}${esc(show.title)}${priorityMarkHtml(show.priority, true)}</span>
          <span class="card-season">${esc(r.season)}${episodeProgressHtml(r)}${kindTag}</span>
        </div>
      </div>
      <div class="card-meta">
        <span class="card-date">${browseDateHtml(r, today)}</span>
        <span class="card-labels">${badges}</span>
      </div>
      <div class="card-actions">${statusHtml} ${seasonActionHtml('season-watch', seasonWatchControlHtml(r, releaseOpts, true))} ${seasonActionHtml('season-control', seasonRowControlHtml(r))} ${queueSeasonButtonHtml(r)} ${remove}</div>
    </div>`;
  return { row, card };
}

// A show's Remove control in a collection (S4): in its expanded actions, or (O3) on one of its
// season entries, where it still takes the whole show out. Named by its whole effect.
function collectionRemoveShowHtml(show, season) {
  const dest = isBrowseCollectionView(activeViewId) ? currentBrowseDest() : null;
  if (!dest || !show) return '';
  const idArg = esc(show.id).replace(/'/g, "\\'");
  const seasonArg = season ? `'${esc(season.id).replace(/'/g, "\\'")}'` : 'null';
  const name = `Remove the show ${show.title} and all its seasons from ${dest.label}`;
  return `<button class="btn btn-link collection-remove" onclick="removeFromCollection('show', '${idArg}', ${seasonArg})" aria-label="${esc(name)}">${esc(season ? 'Remove show…' : `Remove show from ${dest.label}…`)}</button>`;
}

// "Film" beside a title only where a list mixes films with TV (Combined); elsewhere the view or section says it.
function browseFilmNoun() {
  return isBrowseCollectionView(activeViewId) && browseMedia === 'all' && browseGrouping === 'combined' ? ' · Film' : '';
}

// A film in a collection (S4): All Movies' controls — status, Watched and the ⋯ menu (priority,
// watch-with, Categories…, Pull rest, Match) — with the B6 focus hooks. In place of
// All Movies' ×, the menu ends with Remove from <collection>… and the library action named by its
// effect: Delete from library…, or Skip film (built-in catalog)… (none for a Skipped catalog film).
function browseFilmHtml(r, today, part) {
  const dest = currentBrowseDest();
  const policy = editPolicyOf(r);
  const isSkipped = r.status === 'skipped';
  const dimClass = isSkipped ? 'row-skipped' : '';
  const item = ` data-item="${esc(r.id)}" data-row-section="${esc(part || 'film')}"`;
  const badges = metadataChipsHtml(r, r.id, themeBadgeHtml(rowCatalogOf(r), r.theme, r.id));
  const badgesCell = categoryCellHtml(r, r.id, themeBadgeHtml(rowCatalogOf(r), r.theme, r.id)); // the desktop row's one line; the card lists every pill
  const pills = collectionTagPillsHtml(filmCollectionTags(r), r.id) + watchWithPillsHtml(r.watch_with || [], r.id);
  const labelsHtml = pills ? `<div class="ro-labels">${pills}</div>` : '';
  const idArg = esc(r.id).replace(/'/g, "\\'");
  const statusCell = `<span class="state-action" data-action="status">${filmStatusSelectHtml(r)}</span>`;
  const watchBtn = isSkipped ? ''
    : `<span class="state-action" data-action="watch"><button class="watch-btn${r.watched ? ' watched' : ''}" onclick="toggleWatch('${idArg}')">${r.watched ? '✓ Watched' : 'Mark watched'}</button></span>`;
  const libraryAction = filmLibraryActionHtml(r, policy);
  const extra = dest ? `<div class="popover-section-label" style="margin-top:8px">${esc(dest.label)}</div>
        <button class="popover-action" onclick="removeFromCollection('film', '${idArg}', null)" aria-label="${esc(`Remove ${r.title} from ${dest.label}`)}">Remove from ${esc(dest.label)}…</button>`
      + (libraryAction ? `<div class="popover-section-label" style="margin-top:8px">Library</div>${libraryAction}` : '') : '';
  const popover = filmMenuHtml(r, policy, extra);
  const moreBtn = `<button class="more-btn" data-action="more" aria-expanded="false" onclick="toggleMorePopover('${idArg}', this)" title="Priority, watch with, details, collection, TMDB" aria-label="${esc(`More for ${r.title}`)}">⋯</button>`;
  const row = `<tr class="browse-film-row ${dimClass}"${item}>
      <td tabindex="-1" data-primary="1">${priorityMarkHtml(r.priority)}<span class="show-title">${esc(r.title)}</span>${priorityMarkHtml(r.priority, true)}<span class="season-lbl">${browseFilmNoun()}</span>${stateTagsHtml(r, 'film')}${labelsHtml}</td>
      <td>${badgesCell}</td>
      <td class="date-cell">${browseDateHtml(r, today)}</td>
      <td>${statusCell}</td>
      <td>${watchBtn}</td>
      <td class="more-cell">${moreBtn}${popover}</td>
    </tr>`;
  const card = `<div class="item-card ${dimClass}"${item}>
      <div class="card-top">
        <div class="card-title-block" tabindex="-1" data-primary="1">
          <span class="card-title">${priorityMarkHtml(r.priority)}${esc(r.title)}${priorityMarkHtml(r.priority, true)}${stateTagsHtml(r, 'film')}</span>${browseFilmNoun() ? '<span class="card-season">Film</span>' : ''}
        </div>
        <div class="card-row-actions">${moreBtn}</div>
        ${popover}
      </div>
      <div class="card-meta">
        <span class="card-date">${browseDateHtml(r, today)}</span>
        <span class="card-labels">${badges}${pills}</span>
      </div>
      <div class="card-actions">${statusCell} ${isSkipped ? '' : watchBtn}</div>
    </div>`;
  return { row, card };
}

// A film's ⋯ menu (All Movies and, since S4, collections): priority, watch-with, Categories…,
// the rest of its franchise (a TMDB collection and a genre theme) and Match
// (an eligible row); extra: what the view adds at the end.
function filmMenuHtml(r, policy, extra = '') {
  const idArg = esc(r.id).replace(/'/g, "\\'");
  const stateActions = `<div class="popover-section-label" style="margin-top:8px">Details</div><button class="popover-action" onclick="openDetails('film', '${idArg}', this)">Categories…</button>`;
  // Its TMDB collection: Check collection, then Pull rest only when other films can be added (collections-pull.js).
  const pullBtn = r.tmdb_collection_id && filmThemeKindOf(r) === 'genre'
    ? `<div class="film-franchise" data-film-franchise="${esc(r.id)}">${filmCollectionSectionHtml(r)}</div>` : '';
  const matchBtn = policy.matchable
    ? `<div class="popover-section-label" style="margin-top:8px">TMDB</div><button class="popover-action" onclick="openTmdbMatch('${r.id}')">🎯 Match to TMDB</button>` : '';
  return `<div class="more-popover" id="more-popover-${r.id}" style="display:none">
        <div class="popover-section-label">Priority</div>
        <span class="state-action" data-action="priority">${prioritySelectHtml(r, 'film')}</span>
        <div class="popover-section-label" style="margin-top:8px">Watch with</div>
        <div class="ww-options-grid">${watchWithPickerHtml(r.id, r.watch_with || [])}</div>${stateActions}${addToQueueMenuHtml('item', r.id)}${pullBtn}${matchBtn}${extra}
      </div>`;
}

// A film's library action in its ⋯ menu, named by what it does (editPolicyOf): Delete from library, or Skip for a
// built-in catalog film (none once skipped). delRow asks first, as before.
function filmLibraryActionHtml(r, policy) {
  const idArg = esc(r.id).replace(/'/g, "\\'");
  return policy.deleteEffect === 'delete'
    ? `<button class="popover-action popover-danger" onclick="delRow('${idArg}')" aria-label="${esc(`Delete ${r.title} from your library`)}">Delete from library…</button>`
    : policy.deleteEffect === 'skip-film' && r.status !== 'skipped'
      ? `<button class="popover-action" onclick="delRow('${idArg}')" aria-label="${esc(`Skip ${r.title} (built-in catalog film)`)}">Skip film (built-in catalog)…</button>` : '';
}

// ─── All Movies' Genres and Groups ───────────────────────────────────────────
// Genres: the network, genres and forms (in the categories' order), else, while every category is empty and the owner
// hasn't saved Details, the original label. Groups: franchises, then the collection tags (TMDB collections, curated and
// person collections) and the watch-with people. The same pills as before (looks, labels, order, filtering), each a list of HTML.
function moviePillGroups(r) {
  const entries = metadataChipEntries(r);
  const genres = (metadataEmpty(r) && !r.metadata_owner_set) ? [themeBadgeHtml(rowCatalogOf(r), r.theme, r.id)].filter(Boolean)
    : entries.filter(([kind]) => kind !== 'franchises').map(e => metadataChipHtml(e, r.id));
  const groups = entries.filter(([kind]) => kind === 'franchises').map(e => metadataChipHtml(e, r.id))
    .concat(filmCollectionTags(r).map(c => collectionTagPillsHtml([c], r.id)),
      (r.watch_with || []).map(w => watchWithPillsHtml([w], r.id)));
  return { genres, groups };
}
// A desktop cell's one line: every pill and a +N that starts hidden; fitMoviePillLines then shows as many as fit, and +N
// only when some don't (+N shows the rest, wrapped; Fewer folds them again: page memory per row and column, as TV's).
// Without layout (the offline tests) every pill shows.
const MOVIE_PILL_RING = 5; // styles.css .movie-pill-line padding
const MOVIE_PILL_NOUNS = { genres: ['genre', 'genres'], groups: ['group', 'groups'] };
function moviePillLineHtml(pills, rowId, col) {
  if (!pills.length) return '';
  const owner = `${rowId}::${col}`, open = expandedCategoryOwners.has(owner), nouns = MOVIE_PILL_NOUNS[col][1];
  const more = pills.length > 1
    ? `<button type="button" class="meta-more fit-hidden" data-action="${col}-more" aria-expanded="${open}" aria-label="${open ? `Show fewer ${nouns}` : `Show more ${nouns}`}" onclick="event.stopPropagation(); toggleMoviePillLine('${esc(owner).replace(/'/g, "\\'")}')">${open ? 'Fewer' : '+'}</button>` : '';
  return `<div class="movie-pill-line" data-col="${col}">${pills.join('')}${more}</div>`;
}
function toggleMoviePillLine(owner) {
  if (expandedCategoryOwners.has(owner)) expandedCategoryOwners.delete(owner); else expandedCategoryOwners.add(owner);
  renderTable();
}
// Measured after each draw and on resize. The line doesn't wrap: pills that end inside the cell stay; the rest are hidden
// (out of the Tab order) behind +N, giving up one more pill when +N itself wouldn't fit; a first pill too long even alone is
// shortened (pill-shrink) to leave room. Opened (Fewer), every pill shows, wrapped. A focused pill that gets hidden hands
// focus to +N.
function fitMoviePillLines() {
  const box = typeof document !== 'undefined' && document.getElementById('tbody');
  if (!box || typeof box.querySelectorAll !== 'function') return;
  box.querySelectorAll('.movie-pill-line').forEach(fitMoviePillLine);
}
function fitMoviePillLine(line) {
  if (!line.children || !line.classList || !line.offsetHeight) return; // (no layout: as drawn, every pill)
  const more = line.querySelector('.meta-more');
  const pills = [...line.children].filter(el => el !== more);
  if (!pills.length) return;
  const [one, many] = MOVIE_PILL_NOUNS[line.dataset.col] || MOVIE_PILL_NOUNS.genres;
  const open = !!more && more.getAttribute('aria-expanded') === 'true';
  const show = n => pills.forEach((p, i) => p.classList.toggle('fit-hidden', i >= n));
  const end = line.getBoundingClientRect().right - MOVIE_PILL_RING + 0.5; // inside the line's padding (the focus ring's room)
  const fits = el => el.getBoundingClientRect().right <= end;
  const label = n => { const k = pills.length - n; more.textContent = `+${k}`; more.setAttribute('aria-label', `Show ${k} more ${k === 1 ? one : many}`); };
  const focused = document.activeElement;
  line.classList.remove('open'); pills[0].classList.remove('pill-shrink');
  show(pills.length); if (more) more.classList.add('fit-hidden');
  if (pills.every(fits)) return; // all on one line: no +N (nor Fewer)
  if (!more) { pills[0].classList.add('pill-shrink'); return; } // one long pill: shortened
  more.classList.remove('fit-hidden');
  if (open) { line.classList.add('open'); return; } // opened: every pill, wrapped, then Fewer
  let n = 0;
  while (n < pills.length && fits(pills[n])) n++;
  n = Math.max(n, 1);
  show(n); label(n);
  while (n > 1 && !fits(more)) { n--; show(n); label(n); }
  if (!fits(more)) pills[0].classList.add('pill-shrink');
  if (focused && pills.indexOf(focused) >= n) more.focus();
}
let moviePillFrame = 0;
if (typeof window !== 'undefined' && typeof window.addEventListener === 'function' && typeof requestAnimationFrame === 'function') {
  window.addEventListener('resize', () => {
    if (moviePillFrame) return;
    moviePillFrame = requestAnimationFrame(() => { moviePillFrame = 0; if (activeViewId === ALL_MOVIES_VIEW.id) fitMoviePillLines(); });
  });
}

// A film in All Movies (Stage 4b; the focus chain's item since the row menu holds priority): the film actions of the old Movies tab, for every
// film wherever it is stored. Status, Watched and the ⋯ menu (watch-with, the rest
// of its franchise for a film stored with the films, Match for an eligible row, and,
// since the UI-polish batch, its library action: no separate ×). Pills filter the list.
function allMoviesFilmHtml(r, today, films) {
  const policy = editPolicyOf(r);
  const isSkipped = r.status === 'skipped';
  const dimClass = isSkipped ? 'row-skipped' : '';
  const { genres, groups } = moviePillGroups(r);
  const item = ` data-item="${esc(r.id)}" data-row-section="film"`;
  const statusCell = `<span class="state-action" data-action="status">${filmStatusSelectHtml(r)}</span>`;
  const titleHtml = `${priorityMarkHtml(r.priority)}<span class="show-title">${esc(r.title)}</span>${priorityMarkHtml(r.priority, true)}<span class="season-lbl">${browseFilmNoun()}</span>${stateTagsHtml(r, 'film')}`;
  const watchBtn = isSkipped ? ''
    : `<span class="state-action" data-action="watch"><button class="watch-btn${r.watched ? ' watched' : ''}" onclick="toggleWatch('${r.id}')">${r.watched ? '✓ Watched' : 'Mark watched'}</button></span>`;
  const libraryAction = filmLibraryActionHtml(r, policy);
  const popover = filmMenuHtml(r, policy, libraryAction ? `<div class="popover-section-label" style="margin-top:8px">Library</div>${libraryAction}` : '');
  const moreBtn = `<button class="more-btn" data-action="more" aria-expanded="false" onclick="toggleMorePopover('${r.id}', this)" title="Priority, watch with, collection, TMDB, delete" aria-label="${esc(`More for ${r.title}`)}">⋯</button>`;
  const row = `<tr class="browse-film-row ${dimClass}"${item}>
      <td tabindex="-1" data-primary="1">${titleHtml}</td>
      <td class="movie-pills-cell">${moviePillLineHtml(genres, r.id, 'genres')}</td>
      <td class="movie-pills-cell">${moviePillLineHtml(groups, r.id, 'groups')}</td>
      <td class="date-cell">${browseDateHtml(r, today)}</td>
      <td>${statusCell}</td>
      <td>${watchBtn}</td>
      <td class="more-cell">${moreBtn}${popover}</td>
    </tr>`;
  const card = `<div class="item-card movie-card ${dimClass}"${item}>
      <div class="card-top">
        <div class="card-title-block" tabindex="-1" data-primary="1">
          <span class="card-title">${priorityMarkHtml(r.priority)}${esc(r.title)}${priorityMarkHtml(r.priority, true)}${stateTagsHtml(r, 'film')}</span>${browseFilmNoun() ? '<span class="card-season">Film</span>' : ''}
        </div>
        <div class="card-row-actions">
          ${moreBtn}
        </div>
        ${popover}
      </div>
      <div class="card-meta">
        <span class="card-date">${browseDateHtml(r, today)}</span>
        ${genres.length ? `<span class="card-labels movie-card-genres"><span class="visually-hidden">Genres: </span>${genres.join('')}</span>` : ''}
        ${groups.length ? `<span class="card-labels movie-card-groups"><span class="visually-hidden">Groups: </span>${groups.join('')}</span>` : ''}
      </div>
      <div class="card-actions">${statusCell} ${isSkipped ? '' : watchBtn}</div>
    </div>`;
  return { row, card };
}
