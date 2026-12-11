// A downloadgameps3 post lists the host links of a game. The system browser opens the post (and
// passes the site's check itself); the capture payload then reads the links out of the browser's
// memory (native/ps5/payloads/browser/README.md, "Post mode"), and the player picks one here.

import { webURL } from './download-sources.js';
import { releaseSets, volumeInfo } from './release-sets.js';

  var POST_PREFIX = "https://downloadgameps3.net/archives/";
  var POST_HOSTS = ["downloadgameps3.net", "downloadgameps3.com"];
  var MAX_LINKS = 48;
  // https://downloadgameps3.net/archives/<number>
  function isPostURL(url) {
    try {
      const { host, path } = webURL(url);
      return POST_HOSTS.includes(host) && /^\/archives\/\d+\/?$/.test(path.split(/[?#]/)[0]);
    } catch {
      return false;
    }
  }
  // A page lists its own address in its head (the canonical link): it is not one of its links.
  var sameAddress = (a, b) => Boolean(b) && a.replace(/\/$/, "") === b.replace(/\/$/, "");
  // The post's number, which the payload binds its reading to: "55004" in .../archives/55004.
  function postNumber(url) {
    return /^\/archives\/(\d{1,10})\/?$/.exec(webURL(url).path.split(/[?#]/)[0])?.[1] ?? null;
  }
  // The payload's answer: entries told apart by 0x1e, each the https link, then (after 0x1f) the text the
  // post shows for it. Anything else in it is dropped.
  var entries = (text) => String(text || "").split("\x1e").map((entry) => entry.split("\x1f"));
  function parsePostLinks(text, own = "") {
    const links = [];
    for (const [link] of entries(text)) {
      if (!link.startsWith("https://") || links.includes(link) || sameAddress(link, own)) continue;
      try {
        webURL(link);
      } catch {
        continue;
      }
      links.push(link);
      if (links.length === MAX_LINKS) break;
    }
    return links;
  }
  // The text the post shows for each link ("Akia - Part.01"), by link; a link with no text has none.
  function parsePostLabels(text) {
    const labels = {};
    for (const [link, label] of entries(text)) if (label?.trim()) labels[link] = label.trim().slice(0, 60);
    return labels;
  }
  function postArchiveSets(links, labels) {
    const sources = [];
    for (const url of links) {
      if (isPostURL(url)) continue;
      const volume = volumeInfo(labels?.[url], url);
      if (!volume) continue;
      const { host } = webURL(url);
      sources.push({
        id: url,
        record: host.replace(/^www\./, ""),
        browserUrl: url,
        provider: host.replace(/^www\./, ""),
        label: volume.base || host,
        volume: `part${volume.number}`,
        requiresBrowser: true
      });
    }
    const byLink = new Map();
    for (const set of releaseSets(sources)) {
      if (!set.parts || set.parts.length < 2 || set.unavailableReason) continue;
      for (const { sources: [source] } of set.parts) byLink.set(source.browserUrl, set);
    }
    return byLink;
  }
  // What the list's button says: the post's own text for the link, and where it leads.
  function postChoiceLabel(url, label) {
    if (!label) return postLinkLabel(url);
    const { host } = webURL(url);
    const number = isPostURL(url) ? postNumber(url) : null;
    return number ? `${label} \xB7 post ${number}` : `${label} \xB7 ${host.replace(/^www\./, "")}`;
  }
  // "akirabox.to/QN9mEnRM436d/file": what the list shows for a link.
  function postLinkLabel(url) {
    const { host, path } = webURL(url);
    const label = `${host}${path.split(/[?#]/)[0]}`.replace(/\/$/, "");
    return label.length > 60 ? `${label.slice(0, 57)}...` : label;
  }

export { POST_PREFIX, isPostURL, parsePostLabels, parsePostLinks, postArchiveSets, postChoiceLabel, postLinkLabel, postNumber };
