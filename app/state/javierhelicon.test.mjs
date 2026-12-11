import test from 'node:test';
import assert from 'node:assert/strict';
import {GENRES, categoryUrl, decodeBase64, lastPage, lastPageOf, searchUrl, parseCategory, parseGame, parseList, parseRelease, platformOf} from './javierhelicon.js';

const b64 = (text) => Buffer.from(text, 'utf8').toString('base64');

test('a list page gives every game its address, its slug and its name', () => {
  const html = '<ul><li class="listing-item"><a class="title" href="https://javierhelicon.com/zuma-ps4-pkg/">Zuma</a></li>'
    + '<li class="listing-item"><a class="title" href="https://javierhelicon.com/%ed%95%98-ps4-pkg/">하 &amp; Co</a></li></ul>';
  assert.deepEqual(parseList(html), [
    {url: 'https://javierhelicon.com/zuma-ps4-pkg/', slug: 'zuma-ps4-pkg', title: 'Zuma'},
    {url: 'https://javierhelicon.com/%ed%95%98-ps4-pkg/', slug: '하-ps4-pkg', title: '하 & Co'},
  ]);
});

test('base64 comes back as UTF-8 text, with multi-byte characters whole', () => {
  const text = 'Ñandú – 日本語 😀';
  assert.equal(decodeBase64(b64(text)), text);
});

test('a download block gives its heading, id, region, version, size, firmware, languages and links', () => {
  const html = '<p>Deadzone Rogue (v01.001.022) &#8211; BP 4.xx &#8211; PPSA26767 &#8211; FPKG</p><p>REGION: USA</p><p>FW REQUIRED: 4.xx and beyond. (BackPort)</p>'
    + '<p>LINK: <a href="https://javierhelicon.net/archives/53039">Here</a></p><p>SIZE: 16GB (FPKG)</p><p>BY: Pippo26442999</p>'
    + '<p>Tested with: <a href="https://javierhelicon.net/archives/53037">Here</a></p>'
    + '<p>(<a href="https://javierhelicon.com/guide-download-game/">Guide Download</a>)</p>';
  assert.deepEqual(parseRelease(b64(html), 'PPSA26767 &#8211; USA (FPKG)'), {
    id: 'PPSA26767', heading: 'PPSA26767 – USA (FPKG)', tag: 'FPKG', region: 'USA', version: 'v01.001.022', size: '16GB (FPKG)',
    firmware: '4.xx and beyond. (BackPort)', languages: null, password: null, by: 'Pippo26442999',
    links: [{label: 'Here', url: 'https://javierhelicon.net/archives/53039', kind: 'download', group: 'LINK', site: true}, {label: 'Here', url: 'https://javierhelicon.net/archives/53037', kind: 'tested', group: 'Tested with', site: true}],
  });
});

test('a game page gives its table, cover, description, screenshots and every download block', () => {
  const cell = (text) => `<td><div><span>${text}</span></div></td>`;
  const block = (heading, body) => `${heading} Link Download <div class="su-spoiler-content"><div class="secure-data" data-payload="${b64(body)}">x</div></div></div>`;
  const html = '<meta property="og:image" content="https://javierhelicon.com/c.jpg" /><h1 class="post-title"> Mega </h1>'
    + `<table><tr>${cell('NAME')}${cell('MEGA LAN')}</tr><tr>${cell('LANGUAGE')}${cell('Multi')}</tr>`
    + `<tr>${cell('RELEASE')}${cell('2022')}</tr><tr>${cell('GENRE')}${cell('Adventure')}</tr></table>`
    + block('PPSA25391 &#8211; USA (@one)', '<p>Game (v1.0) : <a href="https://javierhelicon.net/archives/1">Akia</a></p>')
    + block('PPSA25391 &#8211; USA (FPKG)', '<p>REGION: USA</p><p>LINK: <a href="https://javierhelicon.net/archives/2">Here</a></p><p>SIZE: 16GB (FPKG)</p>')
    + '<blockquote><p>First paragraph.</p><p>Face Enemies<br />\n&bull; Fight them.</p></blockquote>'
    + '<a href="https://blogger.googleusercontent.com/img/s1600/a.jpg"><img src="https://blogger.googleusercontent.com/img/s320/a.jpg"></a>'
    + '<a href="https://blogger.googleusercontent.com/img/s1600/b.jpg"><img src="https://blogger.googleusercontent.com/img/s1600/b.jpg"></a>'
    + '<img src="https://ads.example/banner.png">';
  const game = parseGame(html);
  assert.equal(game.title, 'MEGA LAN');
  assert.equal(game.cover, 'https://javierhelicon.com/c.jpg');
  assert.deepEqual([game.language, game.release, game.genre, game.id], ['Multi', '2022', 'Adventure', 'PPSA25391']);
  assert.deepEqual(game.releases.map((release) => [release.tag, release.size, release.links.map((link) => link.url.split('/').pop())]),
    [['@one', null, ['1']], ['FPKG', '16GB (FPKG)', ['2']]]);
  assert.equal(game.description, 'First paragraph.\n\nFace Enemies\n• Fight them.');
  assert.deepEqual(game.screenshots, ['https://blogger.googleusercontent.com/img/s1600/a.jpg', 'https://blogger.googleusercontent.com/img/s1600/b.jpg']);
});

test('a page with no download block still gives its title and no releases', () => {
  const game = parseGame('<h1>Plain</h1>');
  assert.equal(game.title, 'Plain');
  assert.deepEqual([game.id, game.releases, game.screenshots, game.description], [null, [], [], null]);
});

test('a category page gives each game its name, address and cover, and the last page it links to', () => {
  const post = (slug, name, img) => `<div class="post bar hentry"> <h2 class="post-title entry-title"> <a href="https://javierhelicon.com/${slug}/">${name}</a> </h2>`
    + `<div class="post-body entry-content"><a href="https://javierhelicon.com/${slug}/"><span><img width="155px" height="190px" src="${img}"></span></a></div></div>`;
  const html = '<div class="blog-posts hfeed">' + post('relayer-ps5', 'Relayer', 'https://javierhelicon.com/a.jpg') + post('zuma-ps4-pkg', 'Zuma &amp; Co', 'https://javierhelicon.com/b.jpg')
    + '</div><a href="https://javierhelicon.com/category/ps5/page/2/">2</a><a href="https://javierhelicon.com/category/ps5/page/80/">80</a>';
  assert.deepEqual(parseCategory(html), [
    {url: 'https://javierhelicon.com/relayer-ps5/', slug: 'relayer-ps5', title: 'Relayer', cover: 'https://javierhelicon.com/a.jpg'},
    {url: 'https://javierhelicon.com/zuma-ps4-pkg/', slug: 'zuma-ps4-pkg', title: 'Zuma & Co', cover: 'https://javierhelicon.com/b.jpg'},
  ]);
  assert.equal(lastPage(html, 'ps5'), 80);
  assert.equal(lastPage('<p>one page</p>', 'ps5'), 1);
});

test('the console of a game comes from the ending of its address', () => {
  assert.deepEqual(['a-ps5', 'a-ps4-pkg', 'a-ps4', 'a-ps3'].map(platformOf), ['ps5', 'ps4', 'ps4', null]);
});

test('the addresses of a category and of a search follow the site', () => {
  assert.equal(categoryUrl('ps5'), 'https://javierhelicon.com/category/ps5/');
  assert.equal(categoryUrl('racing', 3), 'https://javierhelicon.com/category/racing/page/3/');
  assert.equal(searchUrl('castlevania symphony'), 'https://javierhelicon.com/?s=castlevania+symphony');
  assert.equal(searchUrl('  Tom & Jerry: ñandú '), 'https://javierhelicon.com/?s=Tom+%26+Jerry%3A+%C3%B1and%C3%BA');
  assert.equal(searchUrl('dead', 2), 'https://javierhelicon.com/page/2/?s=dead');
  assert.equal(GENRES.length, 11);
});

test('the last page of a search comes from its /page/N/ links', () => {
  assert.equal(lastPageOf('<a href="https://javierhelicon.com/page/2/?s=dead">2</a><a href="https://javierhelicon.com/page/10/?s=dead">10</a>'), 10);
  assert.equal(lastPageOf('<p>three results</p>'), 1);
});

test('a block whose links go straight to the hosts keeps every group, link and the password', () => {
  const html = '<p>CUSA13434 &#8211; USA</p>'
    + '<p>Game : Lets &#8211; <a href="https://filecrypt.cc/Container/EE94167B8D.html">Mediafire</a> &#8211; <a href="https://akirabox.com/Z9dz/file">Akia </a>&#8211; <a href="https://1fichier.com/?3wq1">1File</a></p>'
    + '<p>Fix 5.05 : Lets &#8211; <a href="https://akirabox.com/EL73/file">Akia </a></p><p>Password: javierhelicon.com</p><p>Languages : Eng, Jpn</p>'
    + '<p>(<a href="https://javierhelicon.com/guide-download-game/">Guide Download</a>)</p>';
  const release = parseRelease(b64(html));
  assert.deepEqual([release.id, release.region, release.password, release.languages, release.version], ['CUSA13434', 'USA', 'javierhelicon.com', 'Eng, Jpn', null]);
  assert.deepEqual(release.links.map((link) => [link.group, link.label, link.url.split('/')[2], link.site]), [
    ['Game', 'Mediafire', 'filecrypt.cc', false], ['Game', 'Akia', 'akirabox.com', false], ['Game', '1File', '1fichier.com', false], ['Fix 5.05', 'Akia', 'akirabox.com', false],
  ]);
});

test('one address under several host names is one link, with the names in its label', () => {
  const html = '<p>Game : Lets &#8211; <a href="https://javierhelicon.net/archives/38412">Rootz</a> &#8211; <a href="https://javierhelicon.net/archives/38412">Mediafire</a>'
    + ' &#8211; <a href="https://javierhelicon.net/archives/38412">Rootz</a> &#8211; <a href="https://akirabox.com/x/file">Akia</a></p>';
  assert.deepEqual(parseRelease(b64(html)).links.map((link) => [link.label, link.url.split('/')[2]]), [['Rootz \u2013 Mediafire', 'javierhelicon.net'], ['Akia', 'akirabox.com']]);
});
