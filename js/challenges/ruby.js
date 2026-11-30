// Japanska meningar med läsning inbakad: "[先生|せんせい]です" visas som 先生です och läses
// upp som せんせいです. Då kan talmotorn aldrig läsa fel (何 = なん/なに, 方 = かた/ほう …).

const RUBY = /\[([^|\]]+)\|([^\]]+)\]/g;

/** Det man ser: kanji. */
export const jpText = (s) => s.replace(RUBY, '$1');
/** Det man hör, och furigana: bara kana. */
export const kanaText = (s) => s.replace(RUBY, '$2');
/** Har meningen kanji med läsning? (Då är en kana-rad under den till hjälp.) */
export const hasRuby = (s) => /\[[^|\]]+\|/.test(s);
