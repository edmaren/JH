// The store's catalog, read live from javierhelicon.com by its HTML (state/javierhelicon.js). Cover URLs are
// reused from disk as titles arrive. The lists are made in steps while the store runs, and each step
// announces itself (subscribe) so the screens draw what arrived:
//   1. page 1 of the PS5 and PS4 categories: the newest 20 of each, with their covers, so the first
//      screen has something to show at once;
//   2. the two full lists (every name and address, no covers), so the search finds any game;
//   3. the remaining pages of both categories, which add every cover and the site's own order (newest
//      first);
//   4. a genre's pages when the player picks that genre (the genre of a game is in no list).
// A game's own page (description, screenshots, download blocks) is read when it opens (loadDetail).
// The native thread runs one request at a time, so the player's own requests go first (net-turn.js):
// the steps run as background work that gives its turn up and is fired again.

import { Http, Image } from '@ps5-react/core';
import { formatDate2, formatNumber2, t } from '../i18n/core.js';
import { GENRES, SITE, categoryUrl, lastPage, lastPageOf, parseCategory, parseGame, parseGameCover, parseList, platformOf, searchUrl } from './javierhelicon.js';
import { turnBegin, turnEnd } from './net-turn.js';
import { releaseSets, volumeInfo } from './release-sets.js';
import { loadList, saveList } from './saved.js';

  var log = (message) => console.log(`[catalog] ${message}`);
  var USER_AGENT = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/158.0.0.0 Safari/537.36";
  var MAX_LIST_BYTES = 4 * 1024 * 1024;
  var MAX_PAGE_BYTES = 2 * 1024 * 1024;
  var PAGE_SIZE = 20;
  var NEVER = Number.MAX_SAFE_INTEGER;
  // The site answers 429 to a request that follows another too soon: a page every PAGE_DELAY_MS, and a
  // wait of RATE_WAIT_MS (longer each time) when it says so anyway.
  var PAGE_DELAY_MS = 900;
  var RATE_WAIT_MS = 15e3;
  var sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  // The games listed, in the order they were first seen; the lookup by id (the page's slug, which
  // the favorites, the downloads and the screens keep); and what each game's page said.
  var games = [];
  var byId = /* @__PURE__ */ new Map();
  var COVER_FILE = "covers.json";
  var isCoverUrl = (value) => typeof value === "string" && /^https?:\/\/[^\s]+$/i.test(value);
  var coverUrls = new Map(Object.entries(loadList(COVER_FILE, "catalog covers")).filter(([, url]) => isCoverUrl(url)));
  var coverSave = null;
  function setCover(game, cover) {
    if (!isCoverUrl(cover)) return;
    if (game.art.cover !== cover) game.art = { ...game.art, cover };
    if (coverUrls.get(game.id) === cover) return;
    coverUrls.set(game.id, cover);
    // Keep partial progress without rewriting the entire index for every page.
    coverSave ??= setTimeout(() => {
      coverSave = null;
      saveList(COVER_FILE, "catalog covers", Object.fromEntries(coverUrls));
    }, 5000);
  }
  var details = /* @__PURE__ */ new Map();
  var NONE = Object.freeze([]);
  var listeners = /* @__PURE__ */ new Set();
  var announced = 0;
  function subscribe(listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  }
  // Told at most about once a second and a half: a page of the site adds a few games at a time, and
  // a list of eight thousand is not sorted and drawn again for each.
  var ANNOUNCE_MS = 1500;
  var pending = null;
  function announce(now = false) {
    if (now) {
      clearTimeout(pending);
      pending = null;
      for (const listener of [...listeners]) listener();
      return;
    }
    if (pending) return;
    const wait = Math.max(0, ANNOUNCE_MS - (Date.now() - announced));
    pending = setTimeout(() => {
      pending = null;
      announced = Date.now();
      for (const listener of [...listeners]) listener();
    }, wait);
  }
  var fold = (text) => text.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
  var PLATFORM_SUFFIX = /-(?:ps5|ps4)(?:-[a-z0-9-]*)?$/;
  var titleOfSlug = (slug) => slug.replace(PLATFORM_SUFFIX, "").split("-").filter(Boolean).map((word) => word[0].toUpperCase() + word.slice(1)).join(" ");
  // What a game page reads through, whether it was listed or only named by a favorite or a download.
  var Entry = {
    get releases() {
      return details.get(this.id)?.releases ?? NONE;
    },
    get about() {
      return details.get(this.id)?.about ?? NONE;
    },
    get shots() {
      return details.get(this.id)?.shots ?? NONE;
    },
    get shortDescription() {
      return this.about[0] ?? "";
    },
    get titleId() {
      return details.get(this.id)?.data?.id ?? this.id;
    }
  };
  function makeGame({ slug, title, url, cover, platform }) {
    const game = Object.create(Entry);
    Object.assign(game, {
      id: slug,
      title,
      url: url || `${SITE}/${slug}/`,
      platform,
      platforms: [platform],
      art: cover ? { cover } : {},
      genres: [],
      features: [],
      providers: ["javierhelicon"],
      direct: false,
      developer: "",
      publisher: "",
      releaseDate: "",
      year: null,
      sizeGb: null,
      recommendations: 0,
      rank: NEVER,
      haystack: fold(title)
    });
    return game;
  }
  // Puts a game the site named into the lists: a new one is made; a known one gains what it lacked
  // (a cover, its place in the site's order). Only PS5 and PS4 games are kept.
  function take({ slug, title, url, cover }, rank = NEVER) {
    const platform = platformOf(slug);
    if (!platform) return null;
    let game = byId.get(slug);
    if (!game) {
      game = makeGame({ slug, title, url, cover: coverUrls.get(slug), platform });
      byId.set(slug, game);
      games.push(game);
    } else if (game.unlisted) {
      game.unlisted = false;
      game.title = title;
      game.haystack = fold(title);
      games.push(game);
    }
    setCover(game, cover);
    if (rank < game.rank) game.rank = rank;
    return game;
  }
  // The place of a game the site gave in a feed page: the same rank for the same place of either
  // console, the PS5 one first, so both consoles' newest alternate in the newest-first order.
  var rankOf = (platform, page, index) => ((page - 1) * PAGE_SIZE + index) * 2 + (platform === "ps5" ? 0 : 1);
  // The queue of steps; a step leaves it when it has been read.
  var firstSteps = () => [
    { kind: "feed", slug: "ps5", page: 1 },
    { kind: "feed", slug: "ps4", page: 1 },
    { kind: "list", slug: "list-game-ps5" },
    { kind: "list", slug: "list-all-game-ps4" }
  ];
  var queue = firstSteps();
  var coverQueue = new Map();
  var checkedCovers = new Set();
  var COVER_BURST = 3;
  var coverBurst = 0;
  function prioritizeCovers(visibleGames) {
    const next = new Map();
    for (const game of visibleGames) {
      if (game.art.cover || checkedCovers.has(game.id)) continue;
      next.set(game.id, coverQueue.get(game.id) ?? { kind: "cover", slug: game.id, game });
    }
    coverQueue = next;
  }
  var lastKnown = {};
  var genreState = /* @__PURE__ */ new Map();
  async function fetchText(url, signal, maxBytes = MAX_PAGE_BYTES) {
    const response = await Http.request(url, { headers: { Accept: "text/html,application/xhtml+xml", "User-Agent": USER_AGENT }, maxBytes, ...signal ? { signal } : {} });
    if (!response.ok) throw new Error(`HTTP ${response.status} for ${url}`);
    return response.text();
  }
  function enqueueFeedPages(slug, last) {
    if (lastKnown[slug]) return;
    lastKnown[slug] = last;
    for (let page = 2; page <= last; page++) queue.push({ kind: "feed", slug, page });
  }
  async function runStep(step, signal) {
    if (step.kind === "cover") {
      setCover(step.game, parseGameCover(await fetchText(step.game.url, signal)));
      return;
    }
    if (step.kind === "list") {
      const items = parseList(await fetchText(`${SITE}/${step.slug}/`, signal, MAX_LIST_BYTES));
      for (const item of items) take(item);
      log(`${step.slug}: ${items.length} names`);
      return;
    }
    const html = await fetchText(categoryUrl(step.slug, step.page), signal);
    const items = parseCategory(html);
    if (step.kind === "feed") {
      items.forEach((item, index) => take(item, rankOf(platformOf(item.slug), step.page, index)));
      if (step.page === 1) enqueueFeedPages(step.slug, lastPage(html, step.slug));
      return;
    }
    const genre = GENRES.find((entry) => entry.slug === step.slug);
    items.forEach((item, index) => {
      const game = take(item);
      if (game && genre && !game.genres.includes(genre.name)) game.genres = [...game.genres, genre.name];
    });
    const state = genreState.get(step.slug);
    if (state && step.page === 1) {
      state.last = lastPage(html, step.slug);
      const at = queue.findIndex((queued) => queued.kind !== "genre");
      for (let page = 2; page <= state.last; page++) queue.splice(at < 0 ? queue.length : at, 0, { kind: "genre", slug: step.slug, page });
    }
  }
  var leave = (step) => {
    if (step.kind === "cover") {
      checkedCovers.add(step.slug);
      coverQueue.delete(step.slug);
      return;
    }
    const at = queue.indexOf(step);
    if (at >= 0) queue.splice(at, 1);
  };
  // Runs the queue until it is empty or the signal (a download taking its turn) cancels it; a step
  // that fails is tried again twice and then given up, so one bad page never stops the rest.
  async function runCatalog(signal) {
    // Nothing reached the screen and nothing is left to try (the site did not answer): start over.
    if (!queue.length && !games.length) {
      lastKnown = {};
      queue = firstSteps();
      announce(true);
    }
    while (!signal?.aborted) {
      const next = queue[0];
      const startup = next?.kind === "list" || (next?.kind === "feed" && next.page === 1);
      const cover = !startup && (!next || coverBurst < COVER_BURST)
        ? [...coverQueue.values()].find(({ game }) => !game.art.cover)
        : null;
      const step = cover || next;
      if (!step) break;
      try {
        await runStep(step, signal);
        leave(step);
        coverBurst = cover ? Math.min(coverBurst + 1, COVER_BURST) : 0;
        announce();
        await sleep(PAGE_DELAY_MS);
      } catch (error2) {
        if (signal?.aborted) return;
        log(`${step.kind} ${step.slug}${step.page ? ` p${step.page}` : ""}: ${error2.message}`);
        if (/HTTP 429/.test(error2.message)) {
          // Too many requests: not a failure of the page, so it waits longer each time and asks again.
          step.limited = (step.limited ?? 0) + 1;
          await sleep(RATE_WAIT_MS * Math.min(step.limited, 4));
          continue;
        }
        step.failures = (step.failures ?? 0) + 1;
        if (step.failures >= 3) leave(step);
        else await sleep(2000 * step.failures);
      }
    }
    if (!queue.length) announce(true);
  }
  var catalogDone = () => queue.length === 0;
  // "ready" once a game can be shown; "loading" while the first steps still run; "failed" when they
  // all gave up with nothing (the next run starts over).
  var catalogStatus = () => games.length > 0 ? "ready" : queue.length > 0 ? "loading" : "failed";
  // A genre's pages go in front of the rest of the queue the first time the player picks it.
  function ensureGenres(names) {
    for (const name of names) {
      const genre = GENRES.find((entry) => entry.name === name);
      if (!genre || genreState.has(genre.slug)) continue;
      genreState.set(genre.slug, { last: 1 });
      queue.unshift({ kind: "genre", slug: genre.slug, page: 1 });
    }
  }
  var genreLoading = (name) => {
    const genre = GENRES.find((entry) => entry.name === name);
    return Boolean(genre) && queue.some((step) => step.kind === "genre" && step.slug === genre.slug);
  };
  // The site's own search (/?s=...), asked when the player searches: its results join the lists, so a
  // game the steps above have not reached yet is found at once. The results are kept for the term.
  var remote = { term: "", ids: /* @__PURE__ */ new Set() };
  async function searchRemote(term, signal) {
    const needle = term.trim();
    if (needle.length < 2 || remote.term === needle) return;
    const ids = /* @__PURE__ */ new Set();
    turnBegin();
    try {
      const first = await fetchText(searchUrl(needle), signal);
      const lastSearch = Math.min(lastPageOf(first), 5);
      let html = first;
      for (let page = 1; page <= lastSearch; page++) {
        if (page > 1) html = await fetchText(searchUrl(needle, page), signal);
        for (const item of parseCategory(html)) {
          const game = take(item);
          if (game) ids.add(game.id);
        }
      }
      remote = { term: needle, ids };
    } catch (error2) {
      log(`search "${needle}": ${error2.message}`);
    } finally {
      turnEnd();
    }
    announce(true);
  }
  function searchGames(query) {
    const needle = fold(query.trim());
    if (!needle) return games;
    return games.filter((game) => game.haystack.includes(needle) || (remote.term && fold(remote.term) === needle && remote.ids.has(game.id)));
  }
  // A game's own page: its table, description, screenshots and download blocks. The player asked for
  // it, so it takes the turn from the background steps.
  async function loadDetail(game, signal) {
    const known = details.get(game.id);
    if (known?.state === "loading" || known?.state === "done") return;
    details.set(game.id, { state: "loading", data: null });
    turnBegin();
    try {
      const html = await fetchText(game.url, signal);
      const data = parseGame(html);
      details.set(game.id, {
        state: "done",
        data,
        releases: releasesOf(game, data.releases),
        about: Object.freeze((data.description ?? "").split(/\n{2,}/).filter(Boolean)),
        shots: Object.freeze(data.screenshots.map((url) => ({ url, thumb: url.replace(/\/s\d+\//, "/s320/") })))
      });
      if (data.title) {
        game.title = data.title;
        game.haystack = fold(data.title);
      }
      if (!game.art.cover) setCover(game, data.cover);
      if (data.release && /^\d{4}$/.test(data.release)) game.year = Number(data.release);
      const wanted = (data.genre ?? "").toLowerCase();
      const genre = GENRES.find((entry) => entry.name.toLowerCase() === wanted || entry.slug === wanted);
      if (genre && !game.genres.includes(genre.name)) game.genres = [...game.genres, genre.name];
      game.language = data.language;
      rememberGame(game.id);
    } catch (error2) {
      details.set(game.id, { state: "error", data: null, message: error2.message });
      log(`${game.id}: ${error2.message}`);
    } finally {
      turnEnd();
    }
    announce(true);
  }
  var detailState = (game) => details.get(game.id)?.state ?? "idle";
  var retryDetail = (game) => {
    if (details.get(game.id)?.state === "error") details.delete(game.id);
  };
  // The name the source picker shows for a link's host; any other host shows its own name.
  var PROVIDERS = [
    [/(^|\.)javierhelicon\.(net|com)$/, "javierhelicon"], [/(^|\.)akirabox\.(com|to)$/, "AkiraBox"], [/(^|\.)1fichier\.com$/, "1fichier"],
    [/(^|\.)filecrypt\.(cc|co)$/, "Filecrypt"], [/(^|\.)mediafire\.com$/, "MediaFire"], [/(^|\.)rootz\.so$/, "Rootz"],
    [/(^|\.)vik1?ngfile\.(com|site)$/, "VikingFile"], [/(^|\.)datanodes\.(to|co)$/, "DataNodes"], [/(^|\.)filekeeper\.net$/, "FileKeeper"],
    [/(^|\.)buzzheavier\.com$/, "Buzzheavier"], [/(^|\.)gofile\.io$/, "gofile.io"], [/(^|\.)mega\.(nz|io)$/, "Mega"], [/(^|\.)archive\.org$/, "Archive.org"]
  ];
  function providerOf(url) {
    const host = /^https?:\/\/([^/:?#]+)/i.exec(url)?.[1]?.toLowerCase().replace(/^www\./, "") ?? "";
    return PROVIDERS.find(([pattern]) => pattern.test(host))?.[1] ?? host;
  }
  // The download blocks of a game's page, as the queue and the source picker read releases: one per
  // link, because each link is a different host to try. A link at javierhelicon is a page of the
  // site that only the console's browser opens; one that names its host (filecrypt, akirabox,
  // 1fichier ...) is that host's page. Either way the file's link is taken from the browser
  // (state/browser-links.js). A group such as "Fix 5.05" and the archive's password go in the label.
  var fileNameOf = (game, block, number) => {
    const base = `${game.title.replace(/[^A-Za-z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 80) || "game"}-${block.id ?? "javierhelicon"}-${number + 1}`;
    return `${base}.binary`;
  };
  function releasesOf(game, blocks) {
    const out = [];
    for (const [record, block] of blocks.entries()) {
      const named = block.heading ?? [block.id, block.region].filter(Boolean).join(" \u2013 ");
      for (const link of block.links) {
        if (link.kind !== "download") continue;
        const group = link.group && !/^(?:game|link)\b/i.test(link.group) ? link.group : null;
        const number = out.length;
        const volume = volumeInfo(link.label, link.url) ?? volumeInfo(group);
        out.push({
          id: `${number}`,
          // The queue names the download's file from this, and the format is not known until the bytes
          // arrive: ".binary" is how a source of unknown format downloads (the queue then renames it by
          // what it finds). The title id is what the browser capture looks for in the file's link.
          filename: fileNameOf(game, block, number),
          titleId: block.id ?? void 0,
          provider: providerOf(link.url),
          label: [volume ? volume.base : group, named, block.version, block.firmware, link.site && !volume ? link.label : null, block.password ? `Password: ${block.password}` : null].filter(Boolean).join(" \u00b7 ") || game.title,
          record: `${game.id}/${record}`,
          volume: volume ? `part${volume.number}` : "",
          version: block.version ?? void 0,
          sizeBytes: volume ? null : sizeBytesOf(block.size),
          // What the extraction asks for when the archive has a password (the page's "Password:" line).
          ...block.password ? { archivePassword: block.password } : {},
          browserUrl: link.url,
          requiresBrowser: true,
          source: "javierhelicon"
        });
      }
    }
    return releaseSets(out);
  }
  // "22GB (Dump)", "16 GB", "700 MB" -> bytes; null when the block names no size.
  function sizeBytesOf(value) {
    const match = /([\d.,]+)\s*(TB|GB|MB|KB)\b/i.exec(String(value ?? ""));
    if (!match) return void 0;
    const number = Number(match[1].replace(",", "."));
    if (!Number.isFinite(number) || number <= 0) return void 0;
    const unit = { TB: 1e12, GB: 1e9, MB: 1e6, KB: 1e3 }[match[2].toUpperCase()];
    return Math.round(number * unit);
  }
  // What a card needs of the games the player opened or kept as favorites (id -> {title, cover}), saved
  // on the console: the lists arrive page by page after the app opens, so a game from last time
  // ("Recently viewed", favorites, downloads) would show with no cover until its page was reached.
  var REMEMBER_LIMIT = 300;
  var remembered = (() => {
    try {
      const saved = loadList("games.json", "remembered games");
      return saved && typeof saved === "object" && !Array.isArray(saved) ? saved : {};
    } catch {
      return {};
    }
  })();
  function rememberGame(id) {
    const game = byId.get(id);
    if (!game || !game.art.cover) return;
    const known = remembered[id];
    if (known && known.title === game.title && known.cover === game.art.cover) return;
    delete remembered[id];
    remembered[id] = { title: game.title, cover: game.art.cover };
    for (const old of Object.keys(remembered).slice(0, Math.max(0, Object.keys(remembered).length - REMEMBER_LIMIT))) delete remembered[old];
    saveList("games.json", "remembered games", remembered);
  }
  // A game a favorite or a download names before the lists reached it: made from its address (and what
  // was remembered of it), and its page fills in the rest when it opens.
  function stub(id) {
    const platform = platformOf(id);
    if (!platform) return void 0;
    const kept = remembered[id];
    const game = makeGame({ slug: id, title: kept?.title ?? titleOfSlug(id), url: `${SITE}/${id}/`, cover: coverUrls.get(id) ?? kept?.cover, platform });
    game.unlisted = true;
    byId.set(id, game);
    return game;
  }
  var getGame = (id) => byId.get(id) ?? stub(id);
  var listedId = (id) => id;
  var isHidden = () => false;
  var editionsOf = (game) => [game];
  var genres = GENRES.map((genre) => genre.name);
  var genreLabel = (genre) => optionLabel({ label: `genre.${slugOf(genre)}`, name: genre });
  function slugOf(value) {
    const words = value.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
    return words.map((word, i) => i ? word[0].toUpperCase() + word.slice(1) : word).join("");
  }
  var SORTS = [
    // The site's own order: the newest posts first; a game only the lists named comes after them.
    { id: "newest", compare: (a, b) => a.rank - b.rank || a.title.localeCompare(b.title) },
    { id: "title", compare: (a, b) => a.title.localeCompare(b.title) }
  ];
  var sortLabel = (id) => t(`sort.${id}`);
  var sortGames = (list, id) => [...list].sort((SORTS.find((sort) => sort.id === id) ?? SORTS[0]).compare);
  var addedAt = (game) => game.rank === NEVER ? "" : String(NEVER - game.rank).padStart(16, "0");
  // The newest games that have a cover, for the screens that show a few.
  var showcase = (list, count) => list.filter((game) => game.art.cover).slice(0, count);
  // The newest games that have a cover, in the site's own order (its first pages come first).
  var newestGames = (count) => games.filter((game) => game.art.cover && game.rank !== NEVER).sort((a, b) => a.rank - b.rank).slice(0, count);
  var FACETS = [
    {
      key: "platform",
      any: true,
      options: [{ value: "ps5", name: "PS5" }, { value: "ps4", name: "PS4" }],
      has: (game, value) => game.platform === value
    },
    {
      key: "genre",
      options: GENRES.map((genre) => ({ value: genre.name, label: `genre.${slugOf(genre.name)}`, name: genre.name })),
      has: (game, value) => game.genres.includes(value)
    }
  ];
  function optionLabel(option) {
    if (!option.label) return option.name;
    const text = t(option.label);
    return text === option.label ? option.name : text;
  }
  var facetTitle = (key) => t(`filters.facet.${key}`);
  var facetLabel = (key, value) => {
    const option = FACETS.find((facet) => facet.key === key).options.find((candidate) => candidate.value === value);
    return option ? optionLabel(option) : value;
  };
  var NO_FILTERS = { ...Object.fromEntries(FACETS.map((facet) => [facet.key, []])), wishlist: false };
  var activeCount = (filters) => FACETS.reduce((sum, facet) => sum + filters[facet.key].length, Number(filters.wishlist));
  var toggleValue = (list, value) => list.includes(value) ? list.filter((item) => item !== value) : [...list, value];
  var passes = (game, facet, picked) => !picked.length || (facet.any ? picked.some((value) => facet.has(game, value)) : picked.every((value) => facet.has(game, value)));
  function matching({ filters, query, wishlist }) {
    const pool = games;
    const found = query.trim() ? new Set(searchGames(query)) : null;
    return pool.filter((game) => (!found || found.has(game)) && FACETS.every((facet) => passes(game, facet, filters[facet.key])) && (!filters.wishlist || wishlist.includes(game.id)));
  }
  var filterGames = (state) => matching(state);
  // Number each facet and corresponding games, but don't re-filter the catalog for every possibility.
  function facetSummary({ filters, query, wishlist }) {
    const counts = Object.fromEntries(FACETS.map((facet) => [facet.key, Object.fromEntries(facet.options.map(({ value }) => [value, 0]))]));
    const favorites = filters.wishlist ? new Set(wishlist) : null;
    const pool = games;
    const found = query.trim() ? new Set(searchGames(query)) : null;
    let total = 0;
    for (const game of pool) {
      if (found && !found.has(game)) continue;
      if (favorites && !favorites.has(game.id)) continue;
      // A failed OR facet can be ignored for its own counts; an AND facet cannot.
      let failed = -1;
      for (let index = 0; index < FACETS.length; index++) {
        if (passes(game, FACETS[index], filters[FACETS[index].key])) continue;
        if (failed !== -1) {
          failed = -2;
          break;
        }
        failed = index;
      }
      if (failed === -2) continue;
      if (failed === -1) total++;
      for (let index = 0; index < FACETS.length; index++) {
        const facet = FACETS[index];
        if (failed !== -1 && (failed !== index || !facet.any)) continue;
        for (const { value } of facet.options) if (facet.has(game, value)) counts[facet.key][value]++;
      }
    }
    return { total, counts };
  }
  var summaryOf = (game) => game.about.find((text) => text.length > 80) ?? game.shortDescription;
  // The loaded games that share a genre with this one, the newest first.
  function relatedGames(game, limit = 6) {
    const shared = (other) => other.genres.filter((genre) => game.genres.includes(genre)).length;
    return games.filter((other) => other.id !== game.id && other.art.cover && shared(other) > 0).sort((a, b) => shared(b) - shared(a) || a.rank - b.rank).slice(0, limit);
  }
  // Downloads art to the disk cache ahead of the screens that show it.
  function warmCovers() {
    Image.warm([...sortGames(games, "newest").filter((game) => game.art.cover).slice(0, 80).map((game) => game.art.cover)]);
  }
  var formatDate3 = (iso) => iso ? formatDate2(iso) : "—";
  function formatCount(n) {
    const short = (value) => formatNumber2(value, { maximumFractionDigits: 1 });
    if (n >= 1e6) return t("units.millions", { n: short(n / 1e6) });
    if (n >= 1e3) return t("units.thousands", { n: short(n / 1e3) });
    return formatNumber2(n);
  }

export { FACETS, NO_FILTERS, SORTS, activeCount, addedAt, catalogDone, catalogStatus, editionsOf, ensureGenres, facetLabel, facetSummary, facetTitle, filterGames, formatCount, formatDate3, genreLabel, genreLoading, genres, getGame, rememberGame, detailState, isHidden, listedId, loadDetail, optionLabel, prioritizeCovers, relatedGames, retryDetail, runCatalog, searchGames, searchRemote, newestGames, showcase, sortGames, sortLabel, subscribe, summaryOf, toggleValue, warmCovers };
