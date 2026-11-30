// Normalisering av svar så att små skillnader i hur man skriver inte räknas som fel.

/** Generell text: trimmar, gemener, tar bort mellanslag, full-width → vanliga tecken. */
export function normText(s) {
  return String(s ?? '').normalize('NFKC').trim().toLowerCase().replace(/\s+/g, '');
}

/**
 * Romaji för ord/fraser: tolererar macron (ū), dubbelvokaler (uu/ou) och mellanslag.
 * "Jūni", "juuni" och "ju ni" blir alla "juni".
 */
export function normRomaji(s) {
  return String(s ?? '')
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[āâ]/g, 'a')
    .replace(/[īî]/g, 'i')
    .replace(/[ūû]/g, 'u')
    .replace(/[ēê]/g, 'e')
    .replace(/[ōô]/g, 'o')
    .replace(/[^a-z]/g, '')
    .replace(/uu/g, 'u')
    .replace(/ou/g, 'o')
    .replace(/oo/g, 'o');
}

/** Katakana → hiragana (för att jämföra kana-svar oavsett skriftsystem). */
export function toHiragana(s) {
  return s.replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));
}

export const hasKana = (s) => /[぀-ヿ]/.test(String(s ?? ''));

export function normKana(s) {
  return toHiragana(String(s ?? '').normalize('NFKC').replace(/[\s、。・]/g, ''));
}

/** Siffror: tar bort mellanslag, kommatecken, punkter. Full-width siffror (１２３) funkar. */
export function normDigits(s) {
  return String(s ?? '').normalize('NFKC').replace(/[\s,.'_]/g, '');
}
