// ../pub-game-store/native/i18n/locales.js
// reconstructed from the esbuild bundle in eboot.bin
// MODIFIED: European Portuguese. Only English, French, European Portuguese, Spanish and Japanese remain.


  var NBSP = "\xA0";
  var NNBSP = "\u202F";
  var SOURCE_LOCALE = "en";
  var LOCALES = [
    {
      code: "en",
      name: "English",
      group: ",",
      decimal: ".",
      percent: "{n}%",
      date: "{MMM} {d}, {y}",
      months: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"],
      list: [", ", ", and ", " and "]
    },
    {
      code: "es",
      name: "Espa\xF1ol",
      group: ".",
      decimal: ",",
      minGroup: 2,
      percent: `{n}${NBSP}%`,
      date: "{d} {MMM} {y}",
      months: ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sept", "oct", "nov", "dic"],
      list: [", ", " y ", " y "]
    },
    {
      code: "fr",
      name: "Fran\xE7ais",
      group: NNBSP,
      decimal: ",",
      percent: `{n}${NNBSP}%`,
      date: "{d} {MMM} {y}",
      months: ["janv.", "f\xE9vr.", "mars", "avr.", "mai", "juin", "juil.", "ao\xFBt", "sept.", "oct.", "nov.", "d\xE9c."],
      list: [", ", " et ", " et "]
    },
    {
      code: "pt-PT",
      name: "Portugu\xEAs (Portugal)",
      group: NBSP,
      decimal: ",",
      percent: "{n}%",
      date: "{d} de {MMM} de {y}",
      months: ["jan.", "fev.", "mar.", "abr.", "mai.", "jun.", "jul.", "ago.", "set.", "out.", "nov.", "dez."],
      list: [", ", " e ", " e "]
    },
    {
      code: "ja",
      name: "\u65E5\u672C\u8A9E",
      group: ",",
      decimal: ".",
      percent: "{n}%",
      date: "{y}\u5E74{M}\u6708{d}\u65E5",
      list: ["\u3001", "\u3001", "\u3001"]
    }
  ];
  var byCode = new Map(LOCALES.map((locale2) => [locale2.code, locale2]));
  var localeData = (code) => byCode.get(code) ?? byCode.get(SOURCE_LOCALE);
  var isSupported = (code) => byCode.has(code);
  var isRTL = (code) => Boolean(byCode.get(code)?.rtl);
  function matchLocale(tag) {
    if (!tag) return null;
    const [language] = tag.replace(/_/g, "-").split("-");
    const exact = LOCALES.find((locale2) => locale2.code.toLowerCase() === tag.toLowerCase().replace(/_/g, "-"));
    if (exact) return exact.code;
    return LOCALES.find((locale2) => locale2.code.split("-")[0] === language.toLowerCase())?.code ?? null;
  }

export { LOCALES, SOURCE_LOCALE, isRTL, isSupported, localeData, matchLocale };
