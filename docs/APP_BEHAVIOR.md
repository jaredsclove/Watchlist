# Watchlist: how the app behaves

Current behaviour by area, for when a task touches it. `docs/STATE.md` is the startup document; read this only as needed.
The code wins over this file; report any difference.

A personal TV and film watchlist: a static page on GitHub Pages (`watchlist.html` + classic-script
JS files, no build step) with a Supabase (PostgREST) backend and TMDB for identities and metadata.
Members sign in with an email and a password (accounts are created by the library owner; there is no
public sign-up). Each member's library is theirs alone: the database allows a signed-in member only their
own rows, and nothing to anyone signed out. Collaborative editing of a shared library is not a goal.

- **Views:** TV (Currently Watching, All TV, Coming Soon), Movies (All Movies), Queues (Q1, below), Collections
  (personal collections: shows, seasons and, since S4, films editable there; Remove from a
  collection with Undo; Add to <collection>…, S5), Settings (Manage collections and watch-with
  choices, Collection updates, Backup & Restore; Backup & Restore is the first card, and Account's password form opens
  from "Change password…"). Since S6 every view
  has a hash route (`#/tv/watching` … `#/collections/<id>`, `#/settings`) and browser Back / Forward work.
- **Layout (compact interface):** one app bar holds the title, TV · Movies · Collections and Settings (on phones, a
  non-sticky row of the areas and a gear, no logo); the areas and view tabs are words only (no icons). Then one list
  toolbar (`.list-toolbar`: toggles, Search, scope selects, Filters, + Add, the count), wrapping in page order. The
  status filter (default "All except Skipped") and a collection's Separate / Combined are in the Filters panel; while
  the status filter is on its default, the chip row says "Status: All except Skipped", and another value is a chip and
  counts on Filters. At 1100 px and wider, "Search TMDB to add" sits right after library search (collections too),
  styled the same (field, search icon, size) and kept compact together (about 220 px and 300 px), with an explicit Search
  button; library search filters as you type and has none. TMDB search is sent only by Enter or Search: it fills
  the + Add panel's own search, and adding stays that panel's, confirmed in its preview. Lists are tables from 1100 px, cards
  below it, in two columns between 701 and 1099 px. A collection's title, note, Back and Edit share a compact header; its tabs
  are one scrolling row at every width. In a collection, TMDB adds to the library first, then the existing "Add to collections"
  step opens with that collection preselected: two steps, never atomic, and nothing joins the collection until that button. Backup and its date
  are only in Settings' Backup & Restore; no backup, or 14 days or more, puts ⚠ on the Settings control (with the status
  in its name) and it then opens on that section. Show rows read expand · title · ⋯. On a phone card the chevron starts on
  the card's one left margin, and the season line, progress, labels and actions flow below it from that margin, with progress
  beside the date when it fits; category labels are small pills inside 32 px targets, and Up to date is quiet text. Show
  cards read the next target, then progress and the action on one line when they fit, then (All TV, collections) the
  categories; Currently Watching cards show categories only when expanded. An expanded show's controls share rows, and
  each season's label and actions share a line when they fit. Status is a quiet directly editable
  select; read-only statuses (Seasons lists, Coming Soon) are plain coloured words, To Watch neutral and green kept for
  watched. Skip is a plain outlined button. Desktop progress bars are hidden at 0%, and cells without an action are empty
  (no "—"). Coming Soon shows "Nov 18" under its month headings; All Movies counts "12 films · 0 watched" ("8 of 12 films
  · 0 of 12 watched" when filtered). Priority is edited in the row's ⋯ (shows and films; Seasons lists show it
  only); High shows ★ and Low the word, Normal nothing. The show-row shortcut reads "Mark S4 watched" (Specials or another
  short label by name, "Mark Volume 2 watched"; else "Mark season watched"; its name and tooltip name the season; the
  episode list's offer keeps "Mark Season N watched"), as do an expanded show's season rows, where it sits with Skip in
  one group across the action columns (Match and Delete set apart after them); flat Seasons lists keep "Mark watched".
  Season progress reads "1/3 seasons watched". In show views (Currently Watching, All TV Shows, collections) the desktop
  column is "Action" and Up next has more room.
- **All Movies' layout:** desktop rows read Title | Genres | Groups | Release | Status | Watched | ⋯, with fixed columns so
  dates, statuses and actions line up; long titles wrap. Genres holds the genre, form and network pills (else the original
  label); Groups holds franchises, then collection tags (TMDB, curated and person collections) and watch-with people, in that
  order; nothing sits under the title. Each pill cell is one line, measured after each draw and on resize: the pills that fit,
  then +N (Fewer wraps them all; page memory per row and column); a lone pill too long for its cell ends in an ellipsis. Pills
  keep their colours, labels and filtering; a pill a redraw hides hands focus to its +N. Cards list the genres, then the
  groups, each on its own lines with every pill. Collections' film rows keep their own layout.
- **Film collection tags after a TMDB rename:** each film keeps the collection name TMDB gave when it was added. Films with the
  same TMDB collection id are shown, listed and filtered under one tag, the most recently added film's name. Display only: no
  saved tag changes, and curated and person tags are shown as saved.
- **Planning queues (Q1, item 7):** the app bar's Queues (`#/queues`) shows one of the member's named queues at a time,
  chosen in a selector in their saved order (the last one shown is remembered on this browser). Manage queues, on the page,
  makes, renames and deletes queues (the confirmation names the entry count; the library is never touched) and moves them up
  and down. An entry is a film, a whole show or one season; the same item may be in several queues, once per queue, and a
  queue never holds a whole show beside one of its seasons (several distinct seasons are fine). Entries are reordered by
  dragging the ⠿ handle (mouse or touch; the handle alone takes the gesture, so the page scrolls as usual and Esc cancels), or
  with ↑ / ↓ and the ⋯ menu's Move to top / bottom; every way sends one guarded move with the order the page showed (a
  queue changed elsewhere is refused and read again). Focus stays on the control used, the other move button at an end, the
  moved entry's move control after a drop, the next entry's ⋯ after Remove. Rows read the title (a link that opens the item:
  a season or show in All TV as Shows for that visit, searched, expanded and focused; a film in All Movies), a kind line
  ("Whole show · Up next Season 3", "Season 1 · Mar 4 · Upcoming", "Film · Jul 9, 2023") and a state label (Watched,
  Skipped, Complete, the show's status). Films and seasons offer their ordinary Mark watched; a whole show its status select
  and the show row's own action (Mark E9 watched / Mark S3 watched). Add to queue… is in shows' and films' ⋯ menus, and
  Queue… beside a season in All TV's and a collection's Seasons lists and Coming Soon: one dialog, reading the queues fresh,
  says per queue why the choice can't go there ("Already in this queue (#3)", "The whole show is in this queue", "Has
  Season 2 of this show"), can make a new queue, and adds at the bottom without changing any status (already watched or
  complete items may be added and keep their label). **Completion** is the database's, in the same transaction: a film or
  season going from unwatched to watched leaves every queue; an ended show whose last unwatched regular season is marked
  watched, or whose Show ended is turned on with every regular season watched (at least one regular season, none skipped;
  specials never count), loses its whole-show entries everywhere. Nothing else removes an entry: reads, Refresh shows'
  new seasons, restore, edits, Skip, episode marks (the last episode doesn't complete a season) and unmarking (removed entries
  don't come back). An ongoing show caught up stays. **Matching** keeps the rule: a season moved into a show a queue holds
  whole leaves that queue; a whole-show entry of the show the season emptied is carried to where it went (another show, or the
  film it became), a duplicate merged into the entry already there at its place; Match reports any such queue change.
  Deleting a film, season or show removes its entries. A change made from the queue reads it again once it ends.
- **Games (G1, item 5; `games.js`, `games-data.js`, `db/g1_games.sql`):** the app bar's Games (`#/games`, `#/games/franchises`,
  `#/games/collections`) has three views, drawn as TV's (owner, 2026-11-11): the views are the tab row; TV's toolbar (Search,
  Filters with its count, chips and Clear filters, Sort, + Add game, Refresh, Review, the count); a table of aligned rows on wide
  screens and TV's cards below 1100 px. **Library:** each saved game version (an IGDB record) as a row: the title (opens Details)
  with TV's priority marks (★ before, Low after) and compact scores beside it, "C 83" (critics) and "P 81" (players), coloured as
  TV's, whose source, scale and count ("Critic score: 83 out of 100 · 7 critic reviews on IGDB.") are their accessible names and
  shown on tap or focus; a missing score shows nothing; then TV's ⋯ (Priority, Organize); genres as TV's pills (a pill filters);
  then Platform ("PS5", "PS4 · Playable on PS5") and Release (the date, with TV's Upcoming tag beside it; upcoming dates blue;
  Date TBA faint; "per IGDB" is screen-reader text and a tooltip, Details lists every release; a hold or Store / publisher
  evidence stays visible) as separate columns; status as TV's quiet select (Want to play, Playing, Paused, Finished, Skipped),
  one width for every status so the controls line up. **Layout (owner, 2026-11-12; game collections draw their rows the same
  way):** a long title wraps with its scores beside it; a desktop row shows as many genre pills as fit on one line, measured after
  each draw and on resize, with +N only when some don't fit (+N shows the rest, wrapped, and Fewer folds them; hidden pills are
  out of the Tab order, and a focused pill that gets hidden hands focus to +N); a cell without layout shows every pill. IGDB's
  long genre names have shorter labels wherever a game's genres are shown or filtered ("Hack and slash", "Turn-based
  strategy", "Real-time strategy", "RPG", "Card & board")
  (`games-data.js` `GAME_GENRE_LABELS`; display only, the record keeps IGDB's name). Cards
  stack the platform above the release and list every pill. A game with no release line on the member's platforms says so
  across both columns. The Library's filter summary and order summary share one line, wrapping on narrow screens. Filters:
  Genre and Status: the default is All except Finished and Skipped (Want to play, Playing, Paused; owner, 2026-11-12), then
  All except Skipped, All and each status; Clear filters and the status chip return to the default, and opening a game from a
  queue still uses All. Visibility only. A game set to Finished or Skipped under the default leaves the list (as a hidden status
  always has); focus goes to the next game's ⋯, else the previous one's, else the "No games match" note. **Franchise / release order** (the default of the Library and of each game
  collection; owner, 2026-11-11): after filters and platforms, each saved game sits in one broad franchise (IGDB's
  `franchises`, read from the cache only: the stored spot's record and its parents first, so a relink decides, then the game's own
  record and its parents, since remasters often list none; IGDB's main `franchise` when read, else A to Z then IGDB id; with no
  franchise a series the same way; with neither, or without details after a restore, the game stands alone under its title; the
  rest of the library never decides). Franchises and standalone games are A to Z by name; within a franchise, whole spots by their
  original's release date (unknown last), title and id, each spot's original first, then its remasters and remakes by their own
  date, title and id. A franchise with two or more visible games (counted after filters and platforms) has a small heading
  (rows and cards) and is placed by its name; one alone is an ordinary row placed by its own title, as a standalone game
  (owner, 2026-11-11: 007 First Light before Grand Theft Auto VI), so a group can move when a filter leaves one game or a
  second joins it (focus stays on the game's control). Where a headed franchise ends and games without a heading follow, a
  gap the size of a heading's and a firmer line (`--border2`) close it, in rows and cards (decorative, hidden from assistive
  technology); a heading marks every other boundary, so there is no second gap. Redrawn with the view, so filters move it. Release order, not story chronology; priority and status
  play no part (a status change moves no row). Grouping follows the cache: after a save, Refresh or a reread, never fetched to
  draw. Sort with Title, Release date, Status, Priority, Critic score and Player score (item 13's sort line and
  remembering). **Game length was removed by the owner's decision (2026-11-10):** no estimates, play style, Length sort,
  HowLongToBeat link or time-to-beat reads; a remembered sort that included Length keeps its other fields (the usual order when
  none remain), and `game_settings.play_style` stays as a legacy value, never shown, sent back unchanged on each save and kept in
  backups. **Platforms** (Settings → Games; one row in the database, so they follow the member and are in backups; read once at
  sign-in, so opening Settings reads nothing): a game shows only when a qualifying release on a chosen platform exists; with PS5
  chosen, a released PS4 game counts as "PS4 · Playable on PS5" with its PS4 date unless it is on Sony's PS4-only list
  (`games-data.js`, with the date checked). Hidden games keep their status, priority, collections and queue places and come back
  when a chosen platform has them; a note counts them. **Release rule** (owner, 2026-11-10): a qualifying row (Full Release or
  no status; never beta, alpha, early or advanced access, a compatibility listing, an optimization patch, offline or cancelled)
  with a full date on a chosen platform (North America or Worldwide rows first) is playable on that date, labelled "PS5 · Oct 23,
  2026 · per IGDB"; a month, quarter, year or TBA never becomes playable by its period ending and stays under Coming; Store or
  publisher evidence recorded with research access (Details) confirms availability at the precision it gives ("· Store or
  publisher"). **Not out yet** (⋯, and beside a franchise's Up next; every member) holds that one platform release out of the
  member's Up next while IGDB's row keeps that date and precision; a changed row ends it by itself; "It's out" ends it.
  **Franchises:** following is explicit (a game's ⋯ or + Add game) and saving follows nothing. A followed franchise (an IGDB
  series) is a collapsed row as TV's shows (an expand button; Up next and Coming in aligned columns, labelled on cards): the Up next
  version and its platform line, or Caught up, and the earliest Coming (+N more); expanded, its spots in release order as TV's
  season rows, each version beneath with its platform line and status (or Save), then Stop following. A saved version's status
  is the Library's select and its guarded change (Up next, Caught up and Coming follow at once, the franchise stays open, focus
  stays on it; after Save, focus goes to the new select). With platforms chosen, an expanded franchise lists only versions with
  a release on one (native, PS4 playable on PS5, upcoming and TBA included) and no spot left without one; a note counts the
  hidden versions. Visibility only (owner, 2026-11-11): progress, Up next, Caught up and Coming use every version, so a hidden
  Finished original still completes its spot. Up next is the earliest
  counted spot, by its original's release date, that isn't Finished or skipped and has a playable version: the member's saved
  version first (Playing, Paused, Want to play), else a native release, else one playable through compatibility. A spot is an
  original with its remasters and remakes (separate games, saved and queued on their own; finishing any completes the spot) and
  its plain ports (IGDB records typed Port of that version, joined to its saved entry, their dates kept per platform). A Skipped
  version is passed over alone; "Skip all versions" (undone with "Unskip all versions"; labelled "All versions skipped";
  the `skip_spot` decision) leaves the whole game, every version, out of Up next and Caught up until undone. Their
  accessible names and tooltips name the game with its original's release year, so games sharing a title differ ("Skip all
  versions of God of War (2005)"; "release year unknown" when IGDB has none); the visible label stays "Skip all versions". The page says
  "game" and "versions" rather than "spot" (owner, 2026-11-11): finishing any version counts the game as done. Main-series games count (IGDB's series membership
  Member); spin-offs count once "Count it toward Caught up" is chosen. Coming lists announced releases on a chosen platform for
  counted spots not done, and a native edition coming for any version (a native PS5 release after a finished PS4 version) without
  moving the franchise off Caught up. **Refresh** reads each followed series' membership (new games) and every known record
  (new platform rows, dates, ports), saves the cache, joins new plain ports to saved games (guarded by what was read) and reports
  new titles under Coming and Up next changes; it adds nothing to Want to play or a queue. **Review** lists saved games whose IGDB
  spot changed, or that sit on an ambiguous chain (a remaster of a port); nothing changes until the member picks "Use IGDB's"
  (a guarded relink) or "Keep mine" (kept until IGDB changes again). **Collections:** (their games drawn as Library rows, in Franchise / release order with their own Sort, with the status as a label, Remove, and genres that don't filter) private, hand-made game collections
  (create, rename, delete, add from a game's ⋯, Remove); membership is independent of queues, following and status. **Details:**
  IGDB's release rows (with the ones that don't count named) and the PlayStation Store page when IGDB lists one. **IGDB** is reached only through the `igdb` function
  (`supabase/functions/igdb`): it holds the client secret, answers only members (it asks PostgREST's `stage5_capabilities` with
  the caller's token), and passes an allow-list of read-only queries (a `game_time_to_beats` query from a page opened before game length was removed is
  answered with an empty list, temporarily); the page caches what it reads per member (`game_titles`,
  replaceable, never in backups; `library_game_titles_purge` empties it). **Games research** (members with research access;
  `games-research.js`): Settings → Games → Download games research brief lists what IGDB alone can't settle (announced releases
  on the member's platforms in followed franchises, releases in the last 60 days dated only by IGDB, PS4 games counted through
  Sony's rule, ambiguous relationships, uncounted spin-offs); the owner researches it with Claude (the refresh-catalogs skill)
  and imports the findings file (`watchlist-games-research-findings`, version 1) with Import games findings…. Every finding
  needs title-specific evidence (a PlayStation Store page on playstation.com, or the publisher's official page) checked on or
  before its research date; a file with any finding of the wrong shape is refused whole. Availability and compatibility
  findings become decisions at once (Available at the precision the source gives; or a Not out yet hold carrying the
  evidence, for a release not out yet or a PS4 game Sony's Store lists as PS4 only); relationship and series-role findings are
  kept and offered in Games → Review ("Join it as a port", "Use research's answer", "Count it toward Caught up", "Skip all
  versions", or Dismiss), and an unsaved version already follows a relationship finding in its franchise. A decision that carries
  evidence is research: the database refuses it without research access. Evidence content is Claude's assessment, shown as
  such; the page checks its shape only. **Backups (format 9)** carry the member's own game records: `game_settings`
  (platforms, and the legacy `play_style`), `game_entries` (IGDB id, spot and joined port ids, the title as saved from IGDB, status, priority,
  timestamps), `game_follows` (the IGDB series id and its name as saved), `game_decisions` (kind, IGDB id, platform, basis
  and value: a hold's IGDB date and precision, evidence links and research dates, kept link choices), `game_collections`,
  `game_collection_members`, and each queue entry's `game_entry_id`. IGDB's details stay out: release rows, genres, scores,
  store links and relationships are in the cache only and come back with Refresh. The basis (an
  implementation choice, documented here): the Twitch Developer Services Agreement (12/04/2024), under which IGDB is offered,
  allows Twitch data to be used to benefit the end user, bars sharing it with third parties, and requires deleting it on
  request; a backup is the member's own file of their own choices, and the database copy (cache and records) can be deleted.
  Unresolved: the agreement doesn't say whether its deletion duty reaches files a member has already downloaded, and those
  can't be recalled.
- **Books (BK1, item 6; `books.js`, `books-data.js`, `db/bk1_books.sql`, the `books` function):** the app bar's Books has two views drawn as Games'
  (owner, 2026-11-27): Library (`#/books`: saved books, with Search and Filters: Genre, Status; the default lists everything
  except Finished and Dropped) and Following (`#/books/following`; the old `#/books/series` and `#/books/authors` open it),
  each with + Add book, Refresh books and Review (its count).
  One entry per underlying book: editions, formats and translations are never tracked. Statuses: Want to read, Reading, Paused,
  Finished, Dropped. Catalog data comes from Hardcover (`hardcover.app`) through the `books` function, which holds the
  Hardcover token (a `read:catalog` key of the owner's account, function secret `HARDCOVER_TOKEN`), answers members only and
  sends only fixed read-only queries; the page never holds the token. A book's genres are Hardcover's readers' genre tags
  mapped onto a short list (`BOOK_GENRE_ALIASES`; at most four; others left out). Dates are shown as Hardcover gives them; a
  1 January date carries a small "?" mark (BK1b): its meaning ("often stands for a year-only date") is its accessible name and
  shows on hover, focus or tap (spanning the screen below it at 600 px and narrower); the date isn't changed. A date the member chooses
  (⋯ → Choose a date…) is kept until they change or clear it; official-site dates only ever arrive as suggestions in Review.
  - **The Library's order** (owner, 2026-11-27; `bookLibraryGroups`): the books shown (after Search and Filters) grouped under
    compact headings, not panels: each author A–Z (a book's first-listed author; a book with none under "Unknown author", last),
    then that author's series A–Z, each in series order (numbered positions by number, then unnumbered by title), then
    "Standalone books" (no series placement) by date, undated last. A heading with no book shown isn't drawn. Each saved book
    appears once, by its own saved author and series placement (an author the member credited in Review comes first; a credit they replaced isn't shown); other authors are named beside the title ("with …"). Rows
    show the book's real series number (#3 stays #3 when #1 and #2 are filtered out), genres, date and status; there is no
    other sort. Desktop rows keep genres on one measured line with +N (Games' rule: refitted on resize; +N shows the rest,
    wrapped, and Fewer folds them; focus stays on it); cards (narrower than 1,100 px) list every genre under the same
    headings. Each heading is a disclosure (open at first; the choice is page memory, kept while browsing): an author's hides
    its series and Standalone books, whose own choices are kept for when it reopens; a closed heading shows its count of the
    books currently shown. Collapsing changes the display only. Author, series and book titles are indented one even step
    each; the other columns stay aligned.
  - **Following** lists followed authors (each: official book page and its notice, their series with Next, Add, Skip and
    Add all, their other books, Stop following the author), then "Other series": followed series not shown under a followed
    author (each: Next, the list, automatic adding, Stop following the series). A followed series that is also one of a
    followed author's verified series is shown once, under that author, with its own automatic-adding and Stop following
    controls (the author's card says "Series also followed" when closed). Author and series follows are independent: following
    an author follows none of their series, and stopping one leaves the others. The Library's ⋯ says "Follow the author …" or
    "Follow the series …".
  - **Lists show, never change.** An author's list is Hardcover's Author credits (never translators or narrators), the
    member's manual credits, and the books of the author's verified series: series Hardcover gives the author as primary
    author with at least two books, in which at least half the main books credit them (or the official page lists them).
    Merged records are left out by the queries; translations (an edition language other than English only), collections
    and box sets (Hardcover's flag or the title), partial books, placeholder titles ("Untitled", "<series> #N") and possible
    duplicates (the same title, the same title before a colon, or another record at a series position: the record with more
    readers is shown) go under "Show N hidden records", with the reason. The main views remember which lists show them (page
    memory); + Add book's browse keeps its own, closed on each fresh browse and kept while that browse is redrawn. A book with no edition language is "Language unknown",
    never taken as English; it stays listed when it is announced or holds a series place. A saved book is always shown.
    Nothing hides, merges or changes a saved book.
  - **Series** are in order. Main titles are whole-number positions; the next book is the first main title that isn't
    Finished, Dropped (owner, 2026-11-26: Dropped counts as passed) or skipped (⋯ → Skip in its series, or Skip beside a book
    not saved; a skip decision, kept for a book not saved too). Companions (fractional or unnumbered positions) are listed
    and can be saved and tracked, but are never the next book and never added automatically (owner, 2026-11-26).
  - **Add all** (BK1b, owner's walkthrough): "Add all in series (N)" on a series list and "Add all books (N)" on an author's,
    in Following and + Add book's browse. It saves as Want to read each main title shown with nothing saved at its place
    that isn't skipped or dismissed/removed, and, for an author, their other shown books that aren't a companion anywhere:
    never hidden records (showing them changes nothing) or companions; saved books keep their statuses; each title once. An
    inline confirmation names the count (Cancel returns focus to the button). One write adds them in turn, each refused if
    dismissed or removed meanwhile (counted, never brought back); a failure stops it and says what was added, what failed (or
    wasn't confirmed: it may or may not have been added) and how many weren't tried, after the list is read again. With
    nothing left it says so, and focus stays at that place.
  - **Following** is explicit and adds nothing. A followed series has "Automatically add new titles on refresh" (off unless
    turned on). Following an author whose official site is supported (`KNOWN_BOOK_SITES`: Robert Galbraith, Daniel Silva,
    Karen M. McManus) also saves that site's book-listing page as the member's setting; any author's page can be set or
    changed in Following. A follow's starting catalog (BK1b: the ids of every record of the series, or of the author and their
    series, hidden ones included) is saved with it as a `baseline` decision; a follow without one (made before BK1b) gets it
    from its next refresh, which offers nothing new for that follow that time.
  - **Refresh books** (one button, members alike; owner, 2026-11-26: website checks aren't limited by research access)
    reads Hardcover for each followed author (their books and series) and series, then each official listing page set for a
    followed author or a followed series' author. A title is new for a follow when its record wasn't in the follow's starting
    catalog, however recent (owner's walkthrough: the newest book already listed isn't "new"); open items stay until decided. Author discoveries
    always wait in Review. A followed series with automatic adding on adds a new main title as Want to read only when it is
    a Hardcover record at a whole-number position with an English edition, not excluded or skipped, with no other saved
    record at its place and no open duplicate question; anything else waits in Review. Websites: the shared rule reads the
    listing page's same-site links under the commonest book prefix (three pages or more, as `/strike-books/<book>` or
    `/books/<book>`), or on a flat site every single-level page that isn't a navigation page; a link matching a known title
    (Hardcover's, a saved book's or an alternative title) offers nothing. A followed series' author with a page set has their
    whole Hardcover catalog read for this matching only: a known book keeps its Hardcover identity, and an open website item
    for a title now matching one is closed (counted in the report; no decision changes). For an author followed only through
    a series, only links the page lists under that series' heading are in scope; their other books and standalones are
    counted out of scope until the author is followed; up to five unmatched links' pages are read for their
    title and dated phrase ("Published on …", "Expected Release Date: …", "Coming <date>", "On sale …", "Available on …",
    "Coming in <year>"); a book page with no date that links to its publisher's page has that page read too (two at most); a
    site's front page announcement ("Coming July 14, 2026! In the 26th book of the … series") is read for the supported site
    that has one. The first check of a site offers every unmatched book link for review (marked as a first check); after
    that only new ones. A link whose title names a known title with edition words (paperback, anniversary edition, box set …)
    is left out and counted. When a site's links change wholesale (more than six new, or most of them gone), one "changed a
    lot" item is offered instead, with "Offer its links for review". A page that doesn't look like this author's book list
    (fewer than three links, or fewer than three matching their Hardcover titles) is reported and that author is checked on
    Hardcover only; so is an author with no page set. A site that can't be read is reported; Hardcover's results still count.
    General news feeds are never read (accepted: an announcement may be found later than its first news post). Page text is
    data: only links, titles and dated phrases are taken from it.
  - **Date suggestions** come from a site for a saved book whose shown date is missing, TBA, possibly a placeholder, only a
    year or month, or upcoming, and which the member hasn't dated: "Use this date" saves it as the book's chosen date (with
    its source), "Keep current date" declines that date until the site shows another. A site's "To Be Announced" is offered
    only when it replaces a date the library shows, as "Mark date as TBA"; for a book with no date (or already TBA) it changes
    nothing and isn't offered: an open item of that kind isn't shown or counted, and the next Refresh closes it without
    saving a decision or changing the book. An edition's or news post's date is never used; a long-published book's regional
    date difference is never suggested.
  - **Review** (pending first, then Later) shows each item's source (Hardcover, Official site, Your library), a short
    explanation and its source links: a new title (Add as Want to read, Not interested, Later); a date (Use this date, or Mark
    date as TBA, Keep current date); a credit gap (a verified series' book Hardcover credits to no other author of the series: Credit the
    author instead of one of Hardcover's credits (a wrong credit, such as a publisher: that one credit is no longer shown in
    the member's lists; other co-authors stay), Credit the author as well (a missing author: every Hardcover credit stays
    beside them), or Not theirs. Either saves a manual credit and shows the book under the author, in their author list and
    in the Library, where it moves to that author's group and existing series. A replacement is a decision of its own
    (`replace_credit`), applied only while that credit exists; a credit added earlier without one keeps Hardcover's credits,
    and the book's ⋯ menu offers "Show <author> instead of <credit>" and, once replaced, "Show <credit> again". Hardcover's
    record and the saved book are never changed); a match (a book saved by hand or from a site
    that a Hardcover record with the same title and author now matches: Link to Hardcover, which keeps its status, chosen
    date, skip and placement, or Different books); a possible duplicate (two saved books with the same title or series
    place: Different books, or Remove one copy, which excludes only that copy); a site that changed a lot. A decided item
    leaves; its decision (or the saved book) keeps it from coming back. "Removed and dismissed" lists the excluded titles with
    Allow again.
  - **Removing a book** (⋯ → Remove from library…) excludes its Hardcover record and its title under its authors in the same
    change: no refresh offers it again, from Hardcover or a site, after the cache is emptied or after a restore, until the
    member adds it again (which lifts the exclusions) or allows it again in Review. Not interested does the same for a title
    not saved.
  - **+ Add book** searches Hardcover (Books, Authors, Series); a book result is Add (Want to read), an author or series is
    Browse books (its list, with Add and Skip, adding nothing by itself) and Follow. "Enter a book by hand" saves a title,
    author, optional series and number and optional date; it can be matched to Hardcover later (⋯ → Match to Hardcover…).
    ⋯ → Edit corrects a saved book's title, authors or series place (the member's copy; Hardcover's record isn't changed).
  - **Data:** `book_entries`, `book_follows`, `book_sites`, `book_associations`, `book_decisions` (skip, exclude, keep_date,
    not_same, not_author, and BK1b's baseline: `{ids}`, at most 5,000, 60,000 bytes) and `book_findings` (open review items, pending or later) are the member's, owner-only, written only
    through the `library_book_*` functions (expected values; one saved book per Hardcover id) or a restore, and in backups.
    `book_cache` (Hardcover records and each site's last reading) is replaceable: never in a backup, untouched by restore,
    emptied by `library_book_cache_purge`. Books aren't in queues (owner's scope).
- **Games in queues (G1):** Add to queue… in a game's ⋯; the entry reads "Game · <platform line>" with the status select.
  Adding changes no status; setting a game to Finished takes it out of every queue (the database, in the same transaction); it
  can be queued again for a replay. A game on none of the member's platforms is hidden in the queue ("+N hidden") and keeps its
  numbered place: moving a shown entry puts the shown ones back into the other places in their new order, saved as one guarded
  write of the whole order (`library_queue_set_order`, with the order the page has, hidden entries included). Example: [Dune,
  hidden Switch game, Severance S2, Astro Bot] with Astro Bot to the top is [Astro Bot, hidden, Dune, Severance S2]; Dune to
  the bottom is [Severance S2, hidden, Astro Bot, Dune]. A queue with nothing hidden moves as before (`library_queue_move`).
- **Show ended (UI polish 2):** set in a show's Details, not the expanded show. It is part of Details' draft: Cancel
  discards it, Save sends what changed, the categories (`library_set_metadata_b45`) and then Show ended
  (`library_set_show_state_b45`), each with its own expected values, in one write lane; not one transaction. Save with
  Show ended unchanged sends the categories as before. A refused or unconfirmed categories save sends nothing more. Once
  the categories are saved they become the dialog's baseline, so Save again sends only Show ended. A refused Show ended is
  said ("Categories saved. Show ended wasn't changed: …") and kept as the draft; an unconfirmed one is never called
  unchanged: the list is read again and the dialog says what it shows (saved as chosen, or not yet, with the request
  possibly still completing), or that it isn't known when that read fails.
- **Sorting (item 13, `view-sort.js`):** the toolbar's Sort lists the fields the open view offers, each with its
  starting direction: Currently Watching Title, Series premiere, Next unwatched season premiere, Rating and Priority; All TV
  in Shows the same plus Status; Coming Soon Title, Season premiere, Show rating, Status and Priority; All Movies Title,
  Release date, Status and Priority; a collection by its layout (All media: Title, Premiere or release, Next unwatched
  season premiere, Rating, Status, Priority; TV the same with Series premiere; Movies only as All Movies). The flat Seasons
  presentations (All TV's and a collection's), Queues and the seasons inside an expanded show aren't sorted. Choosing a
  field makes it first; fields already chosen keep their order behind it and break ties (a field chosen again keeps its
  direction). The sort line, shown only while the view has its own sort, lists the fields in order, each with its ↑ or ↓
  (reverses it in place) and ✕ (takes it out), then Reset to default, which clears the whole sort of that view (that
  layout of a collection). The view's usual order is always the last tie-breaker. Games (the Library and each game collection,
  each with its own sort): the usual order is Franchise / release order, named on the sort line while no sort is chosen ("Order:
  Franchise / release order"; Reset to Franchise / release order); a chosen sort lists the whole list without franchise headings;
  deleting a game collection forgets its sort. Sorting happens within each section
  (Currently Watching's In progress and Caught up; Coming Soon within each month, months in date order and TBA last; a
  collection's TV and Movies, or All media); filters still decide what is listed and counts are unchanged. Unknown
  values go last in either direction: no date, TBA, no rating shown, or a field the item doesn't have (a film has no
  rating or up-next season). Series premiere is TMDB's first-air date from the member's TMDB cache (TC1, below; `show-ratings.js`,
  "f"), never a stored season's date: it fills from the show details the page reads (the background queue reads every
  TMDB-matched show missing or a week old; Refresh shows and expanding a show fill it too; a read without a date keeps it
  unknown until the entry is old). Sorting itself never fetches or writes. Next
  unwatched season premiere is the date of the season the row's Up next / Next names (an active earlier-seasons range
  first; skipped seasons passed over; TBA or nothing left is unknown). Rating is the rounded score the row shows; with a
  rating field active and a listed show unrated, the line says "Some shows have no TMDB rating yet." Status
  groups: Watching → To Watch → Watched → Skipped (a Skipped film marked watched is Skipped); Priority High first. Rows
  are sorted at every redraw, so a row can move after a change (focus follows the item). Each view's sort is page memory
  while Watchlist is open; with Settings' "Remember each view’s sort when I reopen Watchlist" on (the default) it is also
  saved per account in this browser (`watchlist_view_sorts`, a collection once per layout) and comes back after a
  reload. Turning it off deletes that account's saved sorts on this browser (the open page keeps its sorts) and views then
  open in their usual order; turning it on saves the open page's. Not in the database or backups.
- **Films' delete (UI polish 2):** in the film's ⋯ menu ("Delete from library…", or "Skip film (built-in catalog)…"),
  with the same question and call as before; no separate ×. Season deletes are unchanged. Film collection tags are
  rounded pills like the categories, still teal.
- **Open Episodes list and phone dialogs (UI polish 2):** checkboxes and episode labels in aligned columns, titles
  wrapping, the air date at the right (under the title on phones), the bulk controls in a group of their own, watched
  episodes quieter. On phones the + Add panel keeps its title and Close on one line and the ways to add on the next
  (labels wrap inside them; item 12), with the search field and its button side by side; dialogs take nearly the whole
  screen, sized to what is visible, with their action buttons kept in view while the body scrolls.
- **Categories (UI polish):** pills in a stable priority, network, franchises, genres, forms (each group in its stored
  order). A desktop row shows one line: the pills that fit its view's character budget (smaller below 1240 px, where the
  show views' column is at its minimum), the first always whole, then a "+N" button that shows the rest inline and reads
  "Fewer" while they are shown (page memory per row, reset on reload; focus stays on it). An unusually long label may wrap.
  Cards list every pill; every pill filters as before. **Genre colours (owner, 2026-11-11):** a genre pill takes one muted
  family colour, the same for TV, films and games (`ui-helpers.js` `GENRE_FAMILIES`, matched loosely so aliases such as
  "Role-playing (RPG)" / "RPG" or "Sci-Fi & Fantasy" agree): rust (Action, Adventure, Shooter, Fighting, Platform, Arcade),
  violet (Science Fiction, Fantasy, Role-playing), rose (Comedy, Romance, Family, Kids), slate blue (Drama, Crime, Mystery,
  Thriller, Horror, Point-and-click, Visual Novel), sage (Puzzle, Strategy, Tactical, Simulator, Card & Board Game, Quiz,
  MOBA), sky (Sport, Racing, Music, Musical, Pinball); History, War, Western, Politics and any unmapped label stay neutral
  gray. Colour supplements the label; network, franchise (amber) and form (teal) pills are unchanged, and the filter chips
  stay neutral. Every family reads at 4.5:1 or more on its pill as rendered, plain, hovered and pressed, in both themes
  (`tests/genre-colors.test.js`).
- **Show rows' Up next / Next (UI refine):** a released season reads by its label alone ("Season 2"); its premiere is
  in its expanded row, its Episodes summary and Coming Soon. An upcoming season keeps its date or TBA text and Upcoming.
  Flat Seasons lists and Coming Soon keep their dates. The column is narrower and wraps, so the action sits beside it.
- **Episode-aware show rows (EP5):** a show row's Up next, Action and Progress describe one target, its up-next season
  as chosen before (Earlier seasons included; marks never choose it). When the row offers an action (Watching, not up to
  date, the season aired) on a TMDB-matched season whose episode list is known, marked or not (since 2026-11-12; a season
  not started reads "Season 2 · Episode 1", "Mark E1 watched" with TMDB's own first number, and "S2 · 0/10 episodes watched"
  without a bar; the background queue reads the list of each Watching show's actionable up-next season, so it needs no
  Episodes opening first): with its next unwatched episode known, "Season 35 · Episode 9" (the
  title below in the same type, while titles are shown by default), "Mark E9 watched" (the same one-episode change,
  ignoring a held key's repeats and, for a second after a row action settles, further presses on that show's row action)
  and "S35 · 8/12 episodes watched" with its bar (episode progress names its season: "S35", or a season's whole name,
  which may wrap); with every listed episode marked, "All listed episodes watched" and the season's Mark S1 watched
  (since 2026-11-17: the ordinary season change, pressed, never automatic; focus stays on the row's action from Mark E10
  to Mark S1 and on to the next season's), or "Unaired episodes remain" instead while a listed episode has a known air
  date after today (the open list's dates, else the cached list's last episode; a missing date doesn't block), withheld
  the same way on that season's expanded row and in its open list; with marks but no numbered list
  known yet, the season, Mark S4 watched and the existing episode progress ("N episodes marked", or N/T from a
  count only while the marks are fewer), a bar only with a known total. Without marks and without a known non-empty list,
  the row keeps the season and Mark S4 watched. Anything else reads as before. While the row shows
  a season's episodes, that season's expanded row has only Episodes, Mark S4 watched and Skip (its premiere is in its
  open list's summary), and the expanded show carries the season progress line; that line leaves the skipped count to
  "Show skipped seasons (N)" (a Skipped show keeps it; an all-skipped show keeps the control's note). Phone cards read Up
  next, progress and action, then the categories on their own line.
  Genres are neutral-gray pills, the same shape and size as the form, franchise and network pills and filter buttons like them.
- **Film collections (TMDB):** a film TMDB places in a collection keeps that identity. Its ⋯ menu offers Check
  collection while the collection's contents are unknown on this page, then Pull rest only when another film can be
  added, "All collection films are already in your library." when none can, nothing for a collection of one, or a
  failed check with Retry. The + Add screen checks the selected film's collection once and shows the same states as
  a note. The lookup is page memory only and every fetch replaces it (Check collection, Pull rest, Refresh
  collections), so a film TMDB adds later is found on the next check or page load.
- **Skipped seasons in an expanded show:** seasons skipped on their own are hidden until "Show skipped seasons (N)",
  beside Details, lists them in season order (with Keep); it then reads "Hide skipped seasons (N)". The control appears
  only when the show has a skipped season; when every season is, a note says "All N seasons are skipped". The choice is
  per show and page memory only (redraws, collapsing and other views keep it; a reload or account change resets it). It is
  the same in Currently Watching, All TV and collections. A show whose own status is Skipped lists every season as
  before. Display only: progress, up next, earlier seasons and the flat Seasons lists use every season.
- **Episode progress (EP1–EP5):** an expanded show's TMDB-matched seasons have an inline Episodes list (from TMDB,
  one open at a time) with a checkbox per episode and one "Mark watched through [Episode N ▾] [Apply]" control above
  it (marks only the unmarked episodes up to N; starts on the first unmarked, keeps the choice). Titles are hidden
  behind a Show title button per episode unless Settings' "Show episode titles by default" is on (per account,
  this browser only; a choice that can't be saved holds for the open page). A season with
  marks reads "N/T episodes watched" (T from the member's TMDB cache of the list, TC1 below; "N episodes marked" when unknown, with
  "· loading the episode list" while the background queue is still reading it, or "· episode list unavailable for now"). An expanded
  season shows the season, that progress and Episodes on one line, with the next-unwatched text on a smaller line below.
  After that progress (EP3), "Next unwatched: E6" names the first listed episode without a mark, with " — Title" only
  while titles are shown by default; it comes from the open list or the cached list and is hidden when the list is
  unknown, empty or fully marked, or the season is watched or skipped. On an expanded season's row and phone card (not the
  flat Seasons lists or Coming Soon), the line ends with a "Mark E6 watched" button (EP4): the same one-episode change as
  that episode's checkbox, without opening the list; it marks only the episode it names (sends nothing if another is
  next by then), ignores a held key's repeats and, for a second after a mark settles, further clicks on that season's
  button. Focus stays on it; when it goes (the last listed episode marked), focus goes to that season's Episodes. The
  list stays the way to mark another episode or undo one. Show-level Watching is unchanged; nothing completes a season automatically (a fully checked list offers
  Mark season watched, or says the season can be marked once its unaired episodes have aired); a watched or skipped season's episodes are locked and its marks kept. The same
  controls are in collections; the flat Seasons lists show progress only; Coming Soon has no episode list.
- **TMDB show ratings (item 2, first part):** a TMDB-matched show's score sits directly after its title (since PR #20;
  its explanation on a line below, PR #21) in show rows and cards (Currently Watching, All TV, collections) as the
  number alone, slightly smaller than the title, "8.2" ("8.2*" under 100 votes), coloured by
  the rounded score (8.0+, 7.0–7.9, below 7.0); blank under 10 votes or without a score or count. Tap or keyboard
  focus shows "TMDB: 8.2 out of 10 · N votes" (also the accessible label). Scores are in the member's TMDB cache (TC1,
  below), filled by the background queue, from show details other paths read (Refresh shows, Add season, Match; a
  preview of a show not in the library stays on that page) and by one read when a show is expanded whose score is
  missing or over 7 days old; drawing a view never fetches.
- **The member's TMDB cache across devices (TC1, `tmdb-cache.js`, `db/tc1_tmdb_cache.sql`):** episode lists, show scores
  and first-air dates are kept in one private table per member (`public.tmdb_tv_cache`, the member's rows only), so
  every device of the member shows the same progress, next episode, Mark E6 watched, ratings and Series premiere sorting
  without reading TMDB itself. It is the provider's data: replaceable, never in a backup, untouched by a restore (rows
  are keyed by TMDB show id and season number, not by library rows, so they stay right for restored seasons), never
  changing a mark, Watched or Skipped. Each view's read brings the cache with the rows and marks; a failed cache read
  leaves what the page holds. While the page is open a background queue reads what is missing or old: lists of seasons
  with marks (in progress: a day; Watched: 30 days) and every TMDB-matched show (a week), 20 TMDB requests a batch, four
  at a time; two tries per item per page load (the second at least 30 seconds later), no retry after a 404, TMDB's
  Retry-After waited for in full (over a minute, or unreadable, which counts as two minutes: the queue stops until a later
  read after that time), and it stops for the load after three such pauses, five failures in a row or two failed saves; a
  batch the database refuses isn't sent again. A list too long for a row (several hundred episodes) is saved without its
  titles, or kept on that page only if still too long. Readings show at once from page memory
  and are saved in batches of up to 40 through the write lane ("The TMDB update", busy state shown; a change attempted
  meanwhile is refused as usual) followed by the reread, only while the page is idle (no click, tap, key or scroll for
  three seconds, no text box focused, no dialog, picker, queue drag or restore preview open, not in Games). A save names the revision the page held before its TMDB request
  started; the database writes it only if that is still the stored revision (revisions are never reused), so a slower
  page or device can't replace a newer row, and the page adopts what is stored. An unknown outcome of a cache save leaves
  no pending-write warning. Rows older than 150 days are ignored by the page and deleted daily by a Cron job (TMDB's API
  terms forbid caching for more than six months); while a Free project is paused nothing runs, so during a long pause
  rows can outlive that deadline until the first run after resuming deletes them. The page opened after TC1 removes the
  signed-in member's old per-device caches (`watchlist-episode-lists`, `watchlist-tmdb-show-ratings`); a page opened
  before it keeps using its own copy until reloaded. Settings ends with Credits (TMDB's logo and notice). Season and episode scores aren't
  shown.
- **Collection updates (item 4, CU1; design `docs/ITEM4_DESIGN.md`):** TV → + Add → Refresh shows checks every show
  with TMDB (Skipped shows only when followed): new seasons, guarded dates, later matching and episode
  lists (the member's TMDB cache), which refresh by airing lifecycle (a season counts as finished on TMDB's Ended/Canceled status, an aired
  finale, or a later regular season having started; a finished season is read again only without a cached list or
  when its count changes; opening a list always reads fresh). Announcements come from a research brief (Settings →
  Collection updates) researched with the private `/refresh-catalogs` skill; its findings file is imported, checked
  and applied under each collection's definition (Manual / Follow / Discover), exclusions and holds. Coverage is
  compared with the checks stored with the brief; insufficient or conflicting evidence stays blocked ("waiting for
  more research"); new titles always wait for the owner. Catalog-governed entries are skip-only; deleting another
  TMDB-matched season lets Refresh shows add it back while TMDB lists it, each time, unless a hold or the owner's decision keeps it out (CU1e). Holds (standing decisions, protected values,
  identity holds) come from the setup file or are added and edited in Settings → Collections and rules (edits in
  place through `library_cu_update_hold`, CU1b; a hold changed meanwhile is refused).
- **Research access (CU2; design `docs/ITEM4_DESIGN.md` §4.6):** per member, off by default, switched in the database only
  (`private.library_members.research_enabled`; `docs/MEMBER_RECOVERY.md`). Without it, Settings' card is "Show updates" (Review
  updates, Skipped shows), review lists TMDB findings only, and no research control or wording shows; ordinary collections,
  Refresh shows and backup and restore are unchanged. It restricts research operations, not a member's own saved data: rows stay
  readable and in backups, and existing holds keep governing TMDB operations. The page follows `stage5_capabilities().research`
  (anything but true hides the controls) and a `research_not_enabled` refusal; the database decides. Review offers "Continue
  applying imported updates", on a click only, for findings an interrupted import left unevaluated (research; new season, date or
  alias; pending with no reason; record still present): the automatic rules (`p_review` false) on a fresh read.
- **Data:** `game_settings`, `game_entries`, `game_follows`, `game_decisions`, `game_collections`, `game_collection_members` and the
  cache `game_titles` (G1), `watch_queues` and `queue_entries` (Q1), `watchlist_items` (seasons and films), `tv_shows`, `custom_collections`,
  `personal_collections`, `collection_memberships`, `watch_with_choices`, `catalog_show_links`,
  `catalog_film_links`, `episode_marks` (watched episodes of TMDB-matched seasons; no dates or titles), and since
  CU1 `update_setup`, `collection_definitions`, `collection_exclusions`, `update_holds`, `record_aliases`,
  `membership_removals`, `show_update_settings`, `update_findings`, `research_briefs`, `research_imports`. The research guard
  (`private.research_write_guard`, CU2) sits on all of those except `membership_removals` and `show_update_settings`.
  Rows are owner-scoped: `user_id` is the signed-in member (`auth.uid()`), never sent
  by the client; membership is `private.library_members`.
- **Writes** go mainly through database functions (the `library_*_b45` family, `org_*`,
  `set_season_watched` / `set_season_skipped`, `library_set_episode_marks`, `library_add_watched_season_marks`,
  `library_cu_sync_show_network`, `delete_tv_season`, `restore_backup`).
  Some take `p_expected` values and refuse a stale write; not every path does, so check each one before relying
  on it. `delete_tv_season` takes the mark count the page showed: a page from before EP1 can't delete a marked season.
- **Backup** is format 10 (thirty-three tables: format 8's twenty-one — format 7's nineteen plus the two queue tables, with
  both orders — plus six game tables and six book tables; queue entries carry `game_entry_id`; no `user_id`; never the IGDB,
  TMDB or book cache). **Restore** converts a file of format 5 to 9 to format 10 first (a format-5 file has no marks, a format-6
  file no collection updates, a format-7 file no queues, a format-8 file no games, a format-9 file no books; the preview says
  what a restore removes) and leaves out any `conversion` or `recovery` section an old file carries, saying so.
  Formats 1 to 4 are refused (`docs/ADMIN_RESTORE.md` has the offline route). It validates the file, checks for identity loss, makes and validates a safety backup,
  then replaces the owner's rows in one database transaction and verifies field by field.

## Writes, reads and focus (since Batch A, `9487ce8`)

- **One write lane** (`write-lane.js`): one change at a time per page, from before its optimistic
  redraw until the reread that reconciles it has finished. While it is held the list's controls look
  unavailable (focus kept) and any other change is refused before anything is shown or sent.
  `api.js sbFetch` refuses a write sent outside the lane.
- **Reads** publish only if no change overlapped them (`readFresh`) and they are the newest of their
  kind; a refused read reads again once the lane is free. A database read (GET) refused with exactly HTTP 401
  PGRST303 "JWT issued at future" (Supabase's hosted API clock lagging after idling; the token is fine) is sent once
  more after two seconds, with the session's headers read again (`api.js dbRead`; signed out or another account in
  the meantime: refused before sending). If that fails too, the view shows its usual load error and Retry. Writes are
  never resent, other 401s are unchanged (a genuine rejection still shows "Your sign-in has ended"), and this error
  alone never shows that notice.
- **One reread path** (`reloadOpenView`): a shown list is read again in place. If that reread fails,
  the list stays, marked out of date, and changes from it (Match included) are refused until a read
  succeeds (Retry).
- **Unconfirmed changes:** not confirmed, never resent, the list read again. A fresh read doesn't prove
  the request finished; a request with no clear answer could still complete after a later restore
  (unchanged from before Batch A; no server-completion detection).
- **Collection membership (S4, S5):** Remove / Undo from a collection and each Add or Undo batch are
  one change each through the lane (`{ list: true }`), using the existing `org_*` functions with the
  ids the view read; the collection is read again inside the lane. History traversal only navigates
  (reads); it never writes, resends, retries or undoes. Accepted (S4–S6): the leave warning
  stays registered through a change's reconciling reread (it over-warns, never under-warns); Back
  with an idle Manage that saved changes starts its collection reread before navigating (a wasted read).
- **One focus rule:** a redraw moves focus only if it was in the list (B6 chain F-1…F-7); a filter-row
  redraw keeps the focused control, its value and caret. Two additions: when the focused season is hidden because it
  is now skipped, focus goes to its show's "Show skipped seasons" control; when a focused "Mark E6 watched" is gone,
  focus goes to its season's Episodes toggle. Deletions and other redraws follow the chain (a show row's action that is
  gone, as after its last listed episode, falls to the show's expand button). A Games screen redraw (each keystroke in Search
  your games) and a Games dialog redraw (+ Add game's search finishing, a save or follow ending) keep a focused text box's
  focus, caret and selection the same way; a text box
  focused anew after a redraw (from the Search button, a Rename) gets its caret at the end.
- **Accepted limitations (Batch A):** after a refused change is rolled back,
  focus doesn't return to the control it started from; focus doesn't follow a pending save across the
  phone/desktop switch; opening another view during a change (a long Refresh shows or movie-tool run
  included) shows "Loading…" until the lane is free; Manage has no Stop waiting; watch-with and
  deletes still send no expected values (the lane and the out-of-date pause cover a stale list).
