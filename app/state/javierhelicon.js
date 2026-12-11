// Reads javierhelicon.com by its HTML: the lists of games (one page per console) and the page of one game.
// Pure functions over text, so they run the same on the console and in the tests; the fetching and
// the caching are somewhere else. A list holds only a name and an address; the page of a game holds
// the rest, and its download block is a base64 payload (data-payload) with the title id, the region,
// the version and the links, which lead to javierhelicon.com/.net, opened in the built-in browser.

const ENTITIES = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", ndash: "–", mdash: "—", hellip: "…", rsquo: "’", lsquo: "‘", rdquo: "”", ldquo: "“", bull: "•", middot: "·", copy: "©", reg: "®", trade: "™", eacute: "é", egrave: "è", aacute: "á", iacute: "í", oacute: "ó", uacute: "ú", ntilde: "ñ", uuml: "ü", ouml: "ö", auml: "ä" };

export function decodeEntities(text) {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (whole, name) => {
    if (name[0] === "#") {
      const code = name[1] === "x" || name[1] === "X" ? parseInt(name.slice(2), 16) : parseInt(name.slice(1), 10);
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : whole;
    }
    return ENTITIES[name.toLowerCase()] ?? whole;
  });
}

const stripTags = (html) => decodeEntities(html.replace(/<[^>]*>/g, " ")).replace(/\s+/g, " ").trim();

const BASE64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

// base64 -> UTF-8 text, without atob/Buffer: the console's JavaScript is not guaranteed to have them.
export function decodeBase64(text) {
  const bytes = [];
  let bits = 0, value = 0;
  for (const char of text.replace(/[\s=]/g, "")) {
    const index = BASE64.indexOf(char);
    if (index < 0) continue;
    value = ((value << 6) | index) & 0xffffff;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      bytes.push((value >> bits) & 0xff);
    }
  }
  let out = "";
  for (let i = 0; i < bytes.length; ) {
    const b = bytes[i++];
    if (b < 0x80) out += String.fromCharCode(b);
    else if (b >= 0xc0 && b < 0xe0) out += String.fromCharCode(((b & 0x1f) << 6) | (bytes[i++] & 0x3f));
    else if (b >= 0xe0 && b < 0xf0) out += String.fromCharCode(((b & 0x0f) << 12) | ((bytes[i++] & 0x3f) << 6) | (bytes[i++] & 0x3f));
    else if (b >= 0xf0) out += String.fromCodePoint(((b & 0x07) << 18) | ((bytes[i++] & 0x3f) << 12) | ((bytes[i++] & 0x3f) << 6) | (bytes[i++] & 0x3f));
  }
  return out;
}

// A list page: every <li class="listing-item"><a class="title" href="...">Name</a></li>.
export function parseList(html) {
  const games = [];
  const pattern = /<li class="listing-item"><a class="title" href="([^"]+)"[^>]*>([^<]*)<\/a>/g;
  for (let match; (match = pattern.exec(html)); ) {
    const url = decodeEntities(match[1]);
    let slug = url.replace(/\/+$/, "").split("/").pop() ?? "";
    try {
      slug = decodeURIComponent(slug);
    } catch {
      // keep the slug as written
    }
    const title = stripTags(match[2]);
    if (slug && title) games.push({ url, slug, title });
  }
  return games;
}

const ID = /\b([A-Z]{4}\d{5})\b/;
const ARCHIVE = /^https?:\/\/(?:www\.)?javierhelicon\.(?:net|com)\/archives\/\d+/i;
const GUIDE = /javierhelicon\.(?:net|com)\/guide-/i;

// One download block of a game's page: its payload (the paragraphs the site writes in the spoiler)
// and the heading above it, "PPSA26767 - USA (@uploader)", "(FPKG)" or "(Dump)". A game can have
// several blocks, one per uploader and kind of release. A link is either a page of the site at
// javierhelicon.net/archives/N (which only the console's browser opens) or, in some games, a host's
// own address (filecrypt.cc, akirabox.com, 1fichier.com ...); each keeps the group its paragraph names
// ("Game", "Fix 5.05", "LINK"). The guides are left out, and "Tested with" links are marked as such.
export function parseRelease(payload, heading = "") {
  const html = decodeBase64(payload);
  const paragraphs = (html.match(/<p>[\s\S]*?<\/p>/g) ?? []).map((paragraph) => ({
    text: stripTags(paragraph),
    links: [...paragraph.matchAll(/<a [^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g)].map((match) => ({ url: decodeEntities(match[1]), label: stripTags(match[2]) }))
  }));
  const links = [];
  for (const { text, links: found } of paragraphs) {
    const colon = text.indexOf(":");
    const group = colon > 0 ? text.slice(0, colon).trim() : null;
    for (const { url, label } of found) {
      if (!/^https?:\/\//i.test(url) || GUIDE.test(url)) continue;
      const kind = /^Tested with/i.test(text) ? "tested" : "download";
      // The same address under several host names (Rootz, Mediafire, Akia ... all at one /archives/N
      // page) is one link: the names join into its label.
      const same = links.find((link) => link.url === url && link.kind === kind && link.group === group);
      if (same) {
        if (label && !same.label.split(" \u2013 ").includes(label)) same.label = [same.label, label].filter(Boolean).join(" \u2013 ");
        continue;
      }
      links.push({ label, url, kind, group, site: ARCHIVE.test(url) });
    }
  }
  const find = (pattern) => paragraphs.map(({ text }) => pattern.exec(text)?.[1]?.trim()).find(Boolean) ?? null;
  const headingText = stripTags(heading);
  const id = ID.exec(headingText)?.[1] ?? ID.exec(paragraphs.map(({ text }) => text).join(" "))?.[1] ?? null;
  const tag = /\(([^)]*)\)\s*$/.exec(headingText)?.[1] ?? null;
  const region = find(/^REGION:\s*(.+)$/i) ?? (id ? find(new RegExp(`^${id}\\s*[–-]\\s*(.+)$`)) : null);
  const gameLine = paragraphs.find(({ text }) => /^Game\b/i.test(text))?.text ?? paragraphs.find(({ text }) => /\(v[\d.]+\)/i.test(text))?.text ?? "";
  return {
    id,
    heading: headingText || null,
    tag,
    region,
    version: /\((v?[\d.]+(?:\/[^)]*)?)\)/i.exec(gameLine)?.[1] ?? null,
    size: find(/^SIZE:\s*(.+)$/i),
    firmware: find(/^FW REQUIRED:\s*(.+)$/i) ?? find(/^(Works on\b.*)$/i),
    languages: find(/^(?:Screen )?Languages?\s*:\s*(.+)$/i),
    password: find(/^Password:\s*(.+)$/i),
    by: find(/^BY:\s*(.+)$/i),
    links
  };
}

// The text that stands right above a download block: the last heading line before its spoiler.
function headingBefore(html, index) {
  const before = stripTags(html.slice(Math.max(0, index - 1500), index).replace(/<script[\s\S]*?<\/script>/g, " "));
  const matches = [...before.matchAll(/[A-Z]{4}\d{5}\s*[–-][^\n]*?(?=\s*Link Download|$)/g)];
  return matches.length ? matches[matches.length - 1][0].trim() : "";
}

export function parseGameCover(html) {
  const cover = /<meta property="og:image" content="([^"]+)"/.exec(html)?.[1];
  return cover ? decodeEntities(cover) : null;
}

// A game's page: the table (NAME, LANGUAGE, RELEASE, GENRE), the cover, the description and every
// download block (releases), in the order of the page.
export function parseGame(html) {
  const title = stripTags(/<h1[^>]*>([\s\S]*?)<\/h1>/.exec(html)?.[1] ?? "");
  const cover = parseGameCover(html);
  const fields = {};
  const cells = [...html.matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((match) => stripTags(match[1]));
  for (let i = 0; i + 1 < cells.length; i++) {
    const key = cells[i].toUpperCase();
    if (["NAME", "LANGUAGE", "RELEASE", "GENRE"].includes(key) && fields[key] === undefined) fields[key] = cells[i + 1];
  }
  const releases = [...html.matchAll(/data-payload="([^"]+)"/g)].map((match) => parseRelease(match[1], headingBefore(html, match.index)));
  const quote = /<blockquote[^>]*>([\s\S]*?)<\/blockquote>/.exec(html)?.[1] ?? "";
  const description = quote
    ? quote.split(/<\/p>/i).map((paragraph) => decodeEntities(paragraph.replace(/<br\s*\/?>/gi, "\n").replace(/<[^>]*>/g, " ")).split("\n").map((line) => line.replace(/\s+/g, " ").trim()).filter(Boolean).join("\n")).filter(Boolean).join("\n\n") || null
    : null;
  // The screenshots follow the description: <a href="full size"><img src="..."></a>, hosted by blogger.
  const afterQuote = quote ? html.slice(html.indexOf("</blockquote>"), html.indexOf("</blockquote>") + 12000) : "";
  const screenshots = [];
  for (const match of afterQuote.matchAll(/(?:<a [^>]*href="([^"]+)"[^>]*>\s*)?<img[^>]*?\ssrc="([^"]+)"/g)) {
    const url = decodeEntities(/blogger\.googleusercontent\.com/.test(match[1] ?? "") ? match[1] : match[2]);
    if (/blogger\.googleusercontent\.com/.test(url) && !screenshots.includes(url)) screenshots.push(url);
  }
  return {
    title: fields.NAME || title,
    cover,
    language: fields.LANGUAGE ?? null,
    release: fields.RELEASE ?? null,
    genre: fields.GENRE ?? null,
    id: releases.find((release) => release.id)?.id ?? null,
    description,
    screenshots,
    releases
  };
}

// A category page (/category/ps5/, /category/ps4/, /category/racing/ ... and /page/N/ of each), 20 games
// a page, newest first: every <div class="post bar hentry"> holds the name, the address and the cover.
export function parseCategory(html) {
  const games = [];
  const pattern = /<h2 class="post-title entry-title">\s*<a href="([^"]+)"[^>]*>([\s\S]*?)<\/a>[\s\S]*?(?:<img[^>]*\ssrc="([^"]+)")?[^>]*>?[\s\S]*?(?=<div class="post bar hentry">|<div class="blog-pager|$)/g;
  for (let match; (match = pattern.exec(html)); ) {
    const url = decodeEntities(match[1]);
    let slug = url.replace(/\/+$/, "").split("/").pop() ?? "";
    try {
      slug = decodeURIComponent(slug);
    } catch {
      // keep the slug as written
    }
    const cover = /<img[^>]*\ssrc="([^"]+)"/.exec(match[0])?.[1] ?? null;
    const title = stripTags(match[2]);
    if (slug && title) games.push({ url, slug, title, cover: cover ? decodeEntities(cover) : null });
  }
  return games;
}

// The last page number a category page links to (1 when it links to none).
export function lastPage(html, category) {
  const pattern = new RegExp(`/category/${category}/page/(\\d+)/`, "g");
  let last = 1;
  for (let match; (match = pattern.exec(html)); ) last = Math.max(last, Number(match[1]));
  return last;
}

// The console a game belongs to, by the ending its address has: "-ps5", or "-ps4-pkg" / "-ps4".
export function platformOf(slug) {
  if (/-ps5(?:-|$)/.test(slug)) return "ps5";
  if (/-ps4(?:-|$)/.test(slug)) return "ps4";
  return null;
}

export const SITE = "https://javierhelicon.com";

// The genres the site's sidebar lists, each with the slug its /category/<slug>/ page uses.
export const GENRES = [
  { name: "Action", slug: "action" },
  { name: "Adventure", slug: "adventure" },
  { name: "Fighting", slug: "fighting" },
  { name: "Puzzle", slug: "puzzle" },
  { name: "Music", slug: "music" },
  { name: "Racing", slug: "racing" },
  { name: "Shooter", slug: "shooter" },
  { name: "RPG", slug: "rpg" },
  { name: "Sports", slug: "sport" },
  { name: "Strategy", slug: "strategy" },
  { name: "Simulation", slug: "simulation" }
];

// The address of a category's page (1 is the category itself): /category/ps5/, /category/ps5/page/2/.
export const categoryUrl = (slug, page = 1) => `${SITE}/category/${slug}/${page > 1 ? `page/${page}/` : ""}`;

// The address of a search's page: /?s=castlevania+symphony, /page/2/?s=castlevania+symphony. The site
// writes a space as "+", and the rest of the text percent-encoded.
export const searchUrl = (query, page = 1) => `${SITE}/${page > 1 ? `page/${page}/` : ""}?s=${encodeURIComponent(query.trim()).replace(/%20/g, "+")}`;

// The last page a search or category page links to through /page/N/ (1 when it links to none).
export function lastPageOf(html) {
  let last = 1;
  for (const match of html.matchAll(/href="[^"]*\/page\/(\d+)\/[^"]*"/g)) last = Math.max(last, Number(match[1]));
  return last;
}
