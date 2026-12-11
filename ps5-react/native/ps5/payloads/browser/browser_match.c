// Adapted from Orbit Store 1.0.1 and 1.3.5 by saawant12 (https://github.com/saawant12/orbit-store-ps5).
// SPDX-License-Identifier: GPL-3.0-or-later
// Read-only browser capture; original corresponding source is recorded in README.md.
#include "browser_match.h"
#include "browser_scan.h"
#include <stdio.h>
#include <string.h>
_Static_assert(sizeof(((BrowserMatch *)0)->url) <= PROBE_MATCH_MAX, "Scanner overlap must cover encoded filenames");
static bool boundary(unsigned char c) {
    return c == 0 || c == ' ' || c == '\t' || c == '\r' || c == '\n' ||
           c == '"' || c == '\'' || c == '<' || c == '>';
}
static int hex(unsigned char c) {
    if (c >= '0' && c <= '9') return c - '0';
    if (c >= 'a' && c <= 'f') return c - 'a' + 10;
    if (c >= 'A' && c <= 'F') return c - 'A' + 10;
    return -1;
}
/* One URL character at *position, in ASCII (step 1) or UTF-16LE (step 2). Vikingfile's verified
 * link is already in the network process once the verification passes, but as JSON, before a
 * click on the page's Download button (and its advertisements) makes a navigation URL of it
 * (Orbit Store 1.3.5). A captured link comes out of live browser memory, so its escapes are
 * whichever the page used: JSON's "\/" for a path slash and "\uXXXX" for a character such as a
 * query's "&". Both are decoded once; any other escape is not a download address. */
static bool next_url_char(const unsigned char *bytes, size_t length, size_t step,
                          size_t *position, unsigned char *out) {
    if (*position > length || length - *position < step) return false;
    unsigned char c = bytes[*position];
    if (step == 2 && bytes[*position + 1]) return false;
    *position += step;
    if (c == '\\') {
        if (length - *position < step || (step == 2 && bytes[*position + 1])) return false;
        if (bytes[*position] == '/') {
            *position += step;
            c = '/';
        } else if (bytes[*position] == 'u') {
            unsigned value = 0;
            for (size_t i = 0; i < 4; i++) {
                const size_t at = *position + (i + 1) * step;
                if (at > length || length - at < step || (step == 2 && bytes[at + 1])) return false;
                const int digit = hex(bytes[at]);
                if (digit < 0) return false;
                value = value * 16 + (unsigned)digit;
            }
            if (value > 126) return false; /* Only printable ASCII continues a link. */
            *position += 5 * step;
            c = (unsigned char)value;
        } else return false;
    }
    *out = c;
    return true;
}
/* How much of `filename` a Vikingfile link's name part (after "<10-character id>/") spells so far,
 * %XX escapes decoded and a literal '+' read as the space a form encoding makes of it; -1 once the
 * name departs from it. */
static long spelled(const char *filename, const char *name, size_t length, size_t *agreed) {
    size_t at = 0;
    if (agreed) *agreed = 0;
    for (size_t i = 0; i < length; i++, at++) {
        unsigned char c = (unsigned char)name[i];
        if (c == '%') {
            if (length - i < 3 || hex((unsigned char)name[i + 1]) < 0 || hex((unsigned char)name[i + 2]) < 0) return -1;
            c = (unsigned char)(hex((unsigned char)name[i + 1]) * 16 + hex((unsigned char)name[i + 2]));
            i += 2;
        }
        const unsigned char want = (unsigned char)filename[at];
        if (!want || (c != want && !(c == '+' && want == ' '))) return -1;
        if (agreed) *agreed = at + 1;
    }
    return (long)at;
}
/* The name part of a Vikingfile candidate, after the prefix and "<10-character id>/", if it has one. */
static const char *name_part(const char *candidate, size_t plen, size_t end, size_t *length) {
    if (end < plen + 11 || candidate[plen + 10] != '/') return NULL;
    *length = end - plen - 11;
    return candidate + plen + 11;
}
static uint64_t fingerprint(const char *text) {
    uint64_t hash = 1469598103934665603ULL; /* FNV-1a */
    for (; *text; text++) hash = (hash ^ (unsigned char)*text) * 1099511628211ULL;
    return hash;
}
static bool stale(const BrowserMatch *match, uint64_t print) {
    for (size_t i = 0; i < match->stale_count; i++)
        if (match->stale[i] == print) return true;
    return false;
}
static bool rejected(const BrowserMatch *match, const char *candidate) {
    for (size_t i = 0; i < match->rejected_count; i++)
        if (!strcmp(match->rejected[i], candidate)) return true;
    return false;
}

/* Post mode. A downloadgameps3 post lists its host links as plain `href` attributes, or, for the
 * "secure" ones, as pieces the page's own script joins on a click: data-d1 + data-d2 + data-d3 +
 * data-path, data-d1 + data-d2 + data-path, or data-domain + data-path. The browser's network
 * process holds the post as the REST API's JSON (quotes as \", slashes as \/) or as plain HTML, in
 * ASCII or UTF-16LE; the pieces are joined here the way that script does. Only links on a known
 * host (browser_capture_post_url) are kept. */
typedef struct { const unsigned char *bytes; size_t length, step, at; } Cursor;
static int cursor_raw(Cursor *c) {
    if (c->at > c->length || c->length - c->at < c->step) return -1;
    if (c->step == 2 && c->bytes[c->at + 1]) return -1;
    const int value = c->bytes[c->at];
    c->at += c->step;
    return value;
}
static bool literal(Cursor *c, const char *text) {
    Cursor probe = *c;
    for (; *text; text++)
        if (cursor_raw(&probe) != (unsigned char)*text) return false;
    *c = probe;
    return true;
}
static void skip_space(Cursor *c) {
    for (;;) {
        Cursor probe = *c;
        const int v = cursor_raw(&probe);
        if (v != ' ' && v != '\t' && v != '\r' && v != '\n') return;
        *c = probe;
    }
}
static bool open_quote(Cursor *c) { return literal(c, "\"") || literal(c, "\\\""); }
/* An attribute value up to its closing quote, JSON escapes decoded once; false on anything that is
 * not printable ASCII or does not fit. */
static bool attribute_value(Cursor *c, char *out, size_t cap) {
    size_t size = 0;
    for (;;) {
        int v = cursor_raw(c);
        if (v < 0) return false;
        if (v == '"') break;
        if (v == '\\') {
            const int next = cursor_raw(c);
            if (next == '"') break;
            if (next == '/') v = '/';
            else if (next == 'u') {
                unsigned value = 0;
                for (int i = 0; i < 4; i++) {
                    const int raw = cursor_raw(c);
                    const int digit = raw < 0 ? -1 : hex((unsigned char)raw);
                    if (digit < 0) return false;
                    value = value * 16 + (unsigned)digit;
                }
                if (value < 33 || value > 126) return false;
                v = (int)value;
            } else return false;
        }
        if (v < 33 || v > 126 || size + 1 >= cap) return false;
        out[size++] = (char)v;
    }
    out[size] = 0;
    return true;
}
/* The text of the link whose tag the cursor is in (just past its last attribute): what follows the
 * tag's '>' up to the next '<', as the page shows it ("Akia &#8211; Part.01" reads "Akia - Part.01").
 * Entities are read for the dashes, '&' and quotes; anything else outside printable ASCII is left out. */
static void anchor_text(Cursor c, char *out, size_t cap) {
    out[0] = 0;
    int v, seen = 0;
    while ((v = cursor_raw(&c)) != '>') {
        if (v < 0 || v == '<' || ++seen > 400) return; /* not inside a tag after all */
    }
    size_t size = 0;
    for (int taken = 0; taken < 240 && size + 1 < cap; taken++) {
        v = cursor_raw(&c);
        if (v < 0 || v == '<') break;
        if (v == '\\') { /* JSON's \/ and \u escapes in the text: only the slash matters here */
            const int next = cursor_raw(&c);
            if (next == 'u') { /* \u00e9: a character outside ASCII, left out with its four digits */
                for (int i = 0; i < 4; i++) (void)cursor_raw(&c);
                continue;
            }
            if (next != '/') continue;
            v = '/';
        }
        if (v == '&') {
            char entity[10];
            size_t length = 0;
            int end;
            while (length + 1 < sizeof entity && (end = cursor_raw(&c)) >= 0 && end != ';' && end != '<') entity[length++] = (char)end;
            entity[length] = 0;
            if (!strcmp(entity, "#8211") || !strcmp(entity, "#8212") || !strcmp(entity, "ndash") || !strcmp(entity, "mdash")) v = '-';
            else if (!strcmp(entity, "amp") || !strcmp(entity, "#038")) v = '&';
            else if (!strcmp(entity, "#8217") || !strcmp(entity, "#039") || !strcmp(entity, "apos")) v = '\'';
            else if (!strcmp(entity, "quot") || !strcmp(entity, "#8220") || !strcmp(entity, "#8221")) v = '"';
            else continue;
        }
        if (v == '\n' || v == '\r' || v == '\t') v = ' ';
        if (v < 32 || v > 126) continue;
        if (v == ' ' && (size == 0 || out[size - 1] == ' ')) continue;
        out[size++] = (char)v;
    }
    while (size && out[size - 1] == ' ') size--;
    out[size] = 0;
}
static void post_link(BrowserMatch *match, const char *url, const char *label) {
    if (!browser_capture_post_url(url) || rejected(match, url)) return;
    const uint64_t print = fingerprint(url);
    for (unsigned i = 0; i < match->collected_count; i++)
        if (match->seen[i] == print) return;
    /* An entry is the link, then (after 0x1f) its text; entries are told apart by 0x1e. */
    const size_t size = strlen(url), named = label && *label ? strlen(label) + 1 : 0;
    if (match->collected_count >= BROWSER_POST_LINKS_MAX ||
        match->collected_length + (match->collected_length ? 1 : 0) + size + named + 1 > sizeof match->collected) return;
    if (match->collected_length) match->collected[match->collected_length++] = 0x1e;
    memcpy(match->collected + match->collected_length, url, size);
    match->collected_length += size;
    if (named) {
        match->collected[match->collected_length++] = 0x1f;
        memcpy(match->collected + match->collected_length, label, named - 1);
        match->collected_length += named - 1;
    }
    match->collected[match->collected_length] = 0;
    match->seen[match->collected_count++] = print;
}
/* The `data-` attributes that follow, in any order, up to five; joined as the page's script does. */
static void secure_link(BrowserMatch *match, Cursor *c) {
    static const char *const names[] = {"data-d1=", "data-d2=", "data-d3=", "data-domain=", "data-path="};
    char value[5][512] = {{0}};
    for (int count = 0; count < 5; count++) {
        int which = -1;
        for (int i = 0; i < 5 && which < 0; i++)
            if (literal(c, names[i])) which = i;
        if (which < 0) break;
        if (!open_quote(c) || !attribute_value(c, value[which], sizeof value[which])) return;
        skip_space(c);
    }
    char url[sizeof match->url];
    const int joined = value[0][0] ? snprintf(url, sizeof url, "%s%s%s%s", value[0], value[1], value[2], value[4])
                     : value[3][0] ? snprintf(url, sizeof url, "%s%s", value[3], value[4]) : -1;
    if (joined > 0 && (size_t)joined < sizeof url) {
        char label[BROWSER_POST_LABEL_MAX];
        anchor_text(*c, label, sizeof label);
        post_link(match, url, label);
    }
    memset(url, 0, sizeof url);
}
/* The links in bytes [from, to) of one reading of the memory. */
static void post_window(BrowserMatch *match, const unsigned char *bytes, size_t step, size_t from, size_t to) {
    for (size_t i = from; i + 8 * step <= to; i++) {
        if (bytes[i] != 'd' && bytes[i] != 'h') continue;
        if (i >= from + step) {
            const unsigned char before = bytes[i - step];
            if ((before >= '0' && before <= '9') || (before >= 'a' && before <= 'z') ||
                (before >= 'A' && before <= 'Z') || before == '-') continue;
        }
        Cursor c = {bytes, to, step, i};
        if (bytes[i] == 'h') {
            if (!literal(&c, "href=") || !open_quote(&c)) continue;
            char url[sizeof match->url];
            if (attribute_value(&c, url, sizeof url)) {
                char label[BROWSER_POST_LABEL_MAX];
                anchor_text(c, label, sizeof label);
                post_link(match, url, label);
            }
            memset(url, 0, sizeof url);
        } else if (literal(&c, "data-d1=") || literal(&c, "data-domain=")) {
            c.at = i;
            secure_link(match, &c);
        }
    }
}
/* The post's number, then not another digit: "post-55004" must not match post 550040. */
static bool post_number(Cursor *c, const char *number) {
    if (!literal(c, number)) return false;
    Cursor next = *c;
    const int v = cursor_raw(&next);
    return v < '0' || v > '9';
}
/* Post mode is bound to one post, named by `match->filename` (its number): the memory holds the
 * pages of every post the browser opened, and the links of the others are not this one's. A post
 * marks its body as <div id="post-N" class="post-content post-N ..."> in the page and as "id":N in the
 * REST JSON, and its links follow within a few thousand bytes (POST_WINDOW, inside the scanner's
 * overlap, so a body cut by a block's edge is whole in the next). Every copy of the post in memory
 * gives the same links, so no baseline is needed and a page already open is read at once. */
#define POST_WINDOW 6000
bool browser_post_scan(BrowserMatch *match, const unsigned char *bytes, size_t length) {
    if (match->baseline || !match->filename || !*match->filename) return false;
    for (size_t step = 1; step <= 2; step++) {
        for (size_t i = 0; (4 * step) <= length && i <= length - 4 * step; i++) {
            Cursor c = {bytes, length, step, i};
            const bool marker = bytes[i] == 'p' ? literal(&c, "post-") && post_number(&c, match->filename)
                              : bytes[i] == '"' ? literal(&c, "\"id\":") && post_number(&c, match->filename) : false;
            if (!marker) continue;
            const size_t end = length - i > POST_WINDOW * step ? i + POST_WINDOW * step : length;
            post_window(match, bytes, step, i, end);
        }
    }
    return false; /* A post lists several links: the caller reads them after a whole pass. */
}
/* Reads one candidate URL after `prefix` and hands it to the mode's validator. */
static bool scan_prefix(BrowserMatch *match, const unsigned char *bytes, size_t length,
                        const char *prefix, bool anchor) {
    /* A page names no file, so it is unbound: an old one from an earlier vault is passed over. */
    const size_t plen = strlen(prefix);
    for (size_t step = 1; step <= 2; step++) {
        for (size_t i = 0; (plen + 1) * step <= length && i <= length - (plen + 1) * step; i++) {
            if (bytes[i] != 'h' || (i >= step && !boundary(bytes[i - step]))) continue;
            size_t position = i;
            bool valid = true;
            for (size_t j = 0; j < plen; j++) {
                unsigned char c;
                if (!next_url_char(bytes, length, step, &position, &c) ||
                    c != (unsigned char)prefix[j]) { valid = false; break; }
            }
            if (!valid) continue;
            char candidate[sizeof match->url];
            memcpy(candidate, prefix, plen);
            for (size_t j = plen; j < sizeof candidate; j++) {
                unsigned char c;
                if (!next_url_char(bytes, length, step, &position, &c)) break;
                /* Vikingfile's JSON can carry a file name with its spaces as they are (or " "),
                 * not as %20: a space where the expected name has one continues the link, kept as
                 * %20 so it stays a valid address; anywhere else it still ends it. */
                const bool viking = !anchor && !match->page && *match->filename;
                size_t named = 0;
                const char *name = viking ? name_part(candidate, plen, j, &named) : NULL;
                if (c == ' ' && name && j + 3 < sizeof candidate) {
                    const long at = spelled(match->filename, name, named, NULL);
                    if (at >= 0 && match->filename[at] == ' ') {
                        memcpy(candidate + j, "%20", 3);
                        j += 2;
                        continue;
                    }
                }
                if (boundary(c)) {
                    candidate[j] = 0;
                    /* A link that spelled a good part of the name, then broke off from it. */
                    size_t agreed = 0;
                    if (name) (void)spelled(match->filename, name, named, &agreed);
                    if (agreed >= 8 && !browser_capture_url(match->filename, candidate)) match->near_misses++;
                    const int hit = anchor ? browser_capture_anchor_url(match->filename, candidate)
                                           : match->page ? (browser_capture_page_url(candidate) ? BROWSER_CAPTURE_UNBOUND : 0)
                                           : !browser_capture_url(match->filename, candidate) ? 0
                                           : *match->filename ? BROWSER_CAPTURE_BOUND : BROWSER_CAPTURE_UNBOUND;
                    const bool unbound = hit == BROWSER_CAPTURE_UNBOUND;
                    if (hit) {
                        const uint64_t print = unbound ? fingerprint(candidate) : 0;
                        if (match->baseline) {
                            if (unbound && match->stale && !stale(match, print)) {
                                if (match->stale_count < BROWSER_CAPTURE_STALE_MAX) match->stale[match->stale_count++] = print;
                                else match->stale_full = true;
                            }
                        } else if (!(unbound && match->stale && stale(match, print)) && !rejected(match, candidate)) {
                            memcpy(match->url, candidate, j + 1);
                            return true;
                        }
                    }
                    if (c != '\'') break; /* Apostrophe may be inside an unescaped path. */
                }
                if (c < 33 || c > 126) break;
                candidate[j] = (char)c;
            }
        }
    }
    return false;
}
bool browser_match(void *context, const unsigned char *bytes, size_t length) {
    BrowserMatch *match = context;
    if (match->post) return browser_post_scan(match, bytes, length);
    if (match->anchor) return match->prefix && scan_prefix(match, bytes, length, match->prefix, true);
    /* Vikingfile's two routes are both scanned: a link page may hand out either one. */
    const char *const *prefixes = match->page ? browser_capture_page_prefixes : browser_capture_prefixes;
    for (size_t which = 0; which < 2; which++)
        if (scan_prefix(match, bytes, length, prefixes[which], false)) return true;
    return false;
}
