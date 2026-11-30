// Kana-data. Format per post: "hiragana,katakana,romaji[,alternativa stavningar...]"
// "-" betyder att tecknet saknas i det skriftsystemet (t.ex. utökad katakana).

export const GROUP_LABELS = {
  basic: 'Grundtecken',
  dakuten: 'Dakuten ゛゜',
  yoon: 'Kombinationer (yōon)',
  ext: 'Utökad katakana',
};

const ROWS = [
  ['basic', 'a', 'あ,ア,a い,イ,i う,ウ,u え,エ,e お,オ,o'],
  ['basic', 'k', 'か,カ,ka き,キ,ki く,ク,ku け,ケ,ke こ,コ,ko'],
  ['basic', 's', 'さ,サ,sa し,シ,shi,si す,ス,su せ,セ,se そ,ソ,so'],
  ['basic', 't', 'た,タ,ta ち,チ,chi,ti つ,ツ,tsu,tu て,テ,te と,ト,to'],
  ['basic', 'n', 'な,ナ,na に,ニ,ni ぬ,ヌ,nu ね,ネ,ne の,ノ,no'],
  ['basic', 'h', 'は,ハ,ha ひ,ヒ,hi ふ,フ,fu,hu へ,ヘ,he ほ,ホ,ho'],
  ['basic', 'm', 'ま,マ,ma み,ミ,mi む,ム,mu め,メ,me も,モ,mo'],
  ['basic', 'y', 'や,ヤ,ya ゆ,ユ,yu よ,ヨ,yo'],
  ['basic', 'r', 'ら,ラ,ra り,リ,ri る,ル,ru れ,レ,re ろ,ロ,ro'],
  ['basic', 'w', 'わ,ワ,wa を,ヲ,wo,o ん,ン,n,nn'],

  ['dakuten', 'g', 'が,ガ,ga ぎ,ギ,gi ぐ,グ,gu げ,ゲ,ge ご,ゴ,go'],
  ['dakuten', 'z', 'ざ,ザ,za じ,ジ,ji,zi ず,ズ,zu ぜ,ゼ,ze ぞ,ゾ,zo'],
  ['dakuten', 'd', 'だ,ダ,da ぢ,ヂ,ji,di,dji づ,ヅ,zu,du,dzu で,デ,de ど,ド,do'],
  ['dakuten', 'b', 'ば,バ,ba び,ビ,bi ぶ,ブ,bu べ,ベ,be ぼ,ボ,bo'],
  ['dakuten', 'p', 'ぱ,パ,pa ぴ,ピ,pi ぷ,プ,pu ぺ,ペ,pe ぽ,ポ,po'],

  ['yoon', 'ky', 'きゃ,キャ,kya きゅ,キュ,kyu きょ,キョ,kyo'],
  ['yoon', 'sh', 'しゃ,シャ,sha,sya しゅ,シュ,shu,syu しょ,ショ,sho,syo'],
  ['yoon', 'ch', 'ちゃ,チャ,cha,tya,cya ちゅ,チュ,chu,tyu,cyu ちょ,チョ,cho,tyo,cyo'],
  ['yoon', 'ny', 'にゃ,ニャ,nya にゅ,ニュ,nyu にょ,ニョ,nyo'],
  ['yoon', 'hy', 'ひゃ,ヒャ,hya ひゅ,ヒュ,hyu ひょ,ヒョ,hyo'],
  ['yoon', 'my', 'みゃ,ミャ,mya みゅ,ミュ,myu みょ,ミョ,myo'],
  ['yoon', 'ry', 'りゃ,リャ,rya りゅ,リュ,ryu りょ,リョ,ryo'],
  ['yoon', 'gy', 'ぎゃ,ギャ,gya ぎゅ,ギュ,gyu ぎょ,ギョ,gyo'],
  ['yoon', 'j', 'じゃ,ジャ,ja,zya,jya じゅ,ジュ,ju,zyu,jyu じょ,ジョ,jo,zyo,jyo'],
  ['yoon', 'by', 'びゃ,ビャ,bya びゅ,ビュ,byu びょ,ビョ,byo'],
  ['yoon', 'py', 'ぴゃ,ピャ,pya ぴゅ,ピュ,pyu ぴょ,ピョ,pyo'],

  ['ext', 'f', '-,ファ,fa -,フィ,fi -,フェ,fe -,フォ,fo'],
  ['ext', 'v', '-,ヴァ,va -,ヴィ,vi -,ヴ,vu -,ヴェ,ve -,ヴォ,vo'],
  ['ext', 'ti', '-,ティ,ti -,ディ,di -,トゥ,tu -,ドゥ,du -,デュ,dyu'],
  ['ext', 'wi', '-,ウィ,wi -,ウェ,we -,ウォ,wo'],
  ['ext', 'she', '-,シェ,she -,ジェ,je -,チェ,che'],
];

/** Förtydliganden när samma romaji kan skrivas med flera tecken. */
const NOTES = { ぢ: 'd-raden', づ: 'd-raden', ヂ: 'd-raden', ヅ: 'd-raden', ウォ: 'utökad', ドゥ: 'utökad', トゥ: 'utökad' };

export const KANA = ROWS.flatMap(([group, row, list]) =>
  list.split(' ').map((entry) => {
    const [hira, kata, romaji, ...alts] = entry.split(',');
    return {
      group,
      row,
      hira: hira === '-' ? null : hira,
      kata: kata === '-' ? null : kata,
      romaji,
      accept: [romaji, ...alts],
    };
  }),
).map((k) => ({ ...k, noteHira: NOTES[k.hira], noteKata: NOTES[k.kata] }));

/** Tecken som är lätta att blanda ihop – används som extra kluriga svarsalternativ. */
export const CONFUSABLES = [
  ['ぬ', 'め', 'あ', 'お'],
  ['ね', 'れ', 'わ'],
  ['さ', 'ち', 'き'],
  ['る', 'ろ'],
  ['は', 'ほ', 'ま'],
  ['い', 'り', 'こ', 'に'],
  ['う', 'つ', 'ら'],
  ['く', 'へ'],
  ['し', 'つ', 'も'],
  ['た', 'な'],
  ['シ', 'ツ', 'ン', 'ソ'],
  ['ク', 'ケ', 'タ', 'ワ'],
  ['ウ', 'ワ', 'フ', 'ラ', 'ヲ'],
  ['コ', 'ユ', 'ロ'],
  ['ノ', 'メ', 'ナ'],
  ['チ', 'テ', 'ナ'],
  ['ヌ', 'ス', 'マ', 'ア'],
  ['ル', 'レ'],
  ['セ', 'サ', 'ヤ'],
  ['エ', 'ニ', 'ユ'],
  ['カ', 'ガ', 'ヤ'],
];
