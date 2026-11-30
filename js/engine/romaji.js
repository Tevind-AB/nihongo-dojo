// Kana → romaji (Hepburn) och tolerant jämförelse av romaji-svar.
// Långa vokaler skrivs som de står i kana (とうきょう → toukyou); normRomaji() jämnar sedan ut
// ou/oo/uu/ō så att "tokyo", "toukyou" och "tōkyō" räknas som samma.

import { toHiragana, normRomaji } from './answer.js';

const BASE = {
  あ: 'a', い: 'i', う: 'u', え: 'e', お: 'o',
  か: 'ka', き: 'ki', く: 'ku', け: 'ke', こ: 'ko',
  さ: 'sa', し: 'shi', す: 'su', せ: 'se', そ: 'so',
  た: 'ta', ち: 'chi', つ: 'tsu', て: 'te', と: 'to',
  な: 'na', に: 'ni', ぬ: 'nu', ね: 'ne', の: 'no',
  は: 'ha', ひ: 'hi', ふ: 'fu', へ: 'he', ほ: 'ho',
  ま: 'ma', み: 'mi', む: 'mu', め: 'me', も: 'mo',
  や: 'ya', ゆ: 'yu', よ: 'yo',
  ら: 'ra', り: 'ri', る: 'ru', れ: 're', ろ: 'ro',
  わ: 'wa', を: 'o', ん: 'n',
  が: 'ga', ぎ: 'gi', ぐ: 'gu', げ: 'ge', ご: 'go',
  ざ: 'za', じ: 'ji', ず: 'zu', ぜ: 'ze', ぞ: 'zo',
  だ: 'da', ぢ: 'ji', づ: 'zu', で: 'de', ど: 'do',
  ば: 'ba', び: 'bi', ぶ: 'bu', べ: 'be', ぼ: 'bo',
  ぱ: 'pa', ぴ: 'pi', ぷ: 'pu', ぺ: 'pe', ぽ: 'po',
  ゔ: 'vu', ぁ: 'a', ぃ: 'i', ぅ: 'u', ぇ: 'e', ぉ: 'o', ゃ: 'ya', ゅ: 'yu', ょ: 'yo',
};
const YOON = { ゃ: 'a', ゅ: 'u', ょ: 'o' };
const YOON_STEM = { き: 'ky', し: 'sh', ち: 'ch', に: 'ny', ひ: 'hy', み: 'my', り: 'ry', ぎ: 'gy', じ: 'j', ぢ: 'j', び: 'by', ぴ: 'py' };
// Utökade katakanaljud (efter omvandling till hiragana): ふぁ fa, てぃ ti, うぃ wi …
const SMALL_VOWEL = { ぁ: 'a', ぃ: 'i', ぅ: 'u', ぇ: 'e', ぉ: 'o' };
const EXT_STEM = { ふ: 'f', て: 't', で: 'd', う: 'w', し: 'sh', じ: 'j', ち: 'ch', ゔ: 'v', と: 't', ど: 'd' };

export function kanaToRomaji(input) {
  const s = toHiragana(String(input ?? ''));
  let out = '';
  let geminate = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    const next = s[i + 1];
    let syl;
    if (c === 'っ') {
      geminate = true;
      continue;
    }
    if (c === 'ー') {
      const v = out.match(/[aeiou]$/);
      out += v ? v[0] : '';
      continue;
    }
    if (YOON[next] && YOON_STEM[c]) {
      syl = YOON_STEM[c] + YOON[next];
      i++;
    } else if (SMALL_VOWEL[next] && EXT_STEM[c]) {
      syl = EXT_STEM[c] + SMALL_VOWEL[next];
      i++;
    } else {
      syl = BASE[c] ?? c;
    }
    if (geminate) {
      out += syl.startsWith('ch') ? 't' : syl[0];
      geminate = false;
    }
    out += syl;
  }
  return out;
}

/** Gör vanliga alternativa stavningar (Kunrei/wāpuro) till Hepburn: si→shi, tu→tsu, zya→ja … */
function hepburnize(s) {
  return s
    .toLowerCase()
    .replace(/sy([auo])/g, 'sh$1')
    .replace(/(?:ty|cy)([auo])/g, 'ch$1')
    .replace(/(?:zy|jy)([auo])/g, 'j$1')
    .replace(/si/g, 'shi')
    .replace(/ti/g, 'chi')
    .replace(/tu/g, 'tsu')
    .replace(/hu/g, 'fu')
    .replace(/zi/g, 'ji')
    .replace(/shhi/g, 'shi')
    .replace(/chhi/g, 'chi')
    .replace(/tssu/g, 'tsu')
    .replace(/nn/g, 'n');
}

/** Långa vokaler skrivna enkelt godkänns också (koohii = kōhī = kohi). */
const loose = (s) => s.replace(/nn/g, 'n').replace(/([aeiou])\1+/g, '$1');

/** Stämmer ett romaji-svar med kana-ordet? */
export function romajiMatches(given, kana) {
  const target = loose(normRomaji(kanaToRomaji(kana)));
  return loose(normRomaji(given)) === target || loose(normRomaji(hepburnize(given))) === target;
}
