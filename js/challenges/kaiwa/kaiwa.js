// Utmaning: samtal (会話). Någon säger något – du väljer rätt svar.
//
// Byggd på lektion 1–2: presentera sig, yrke och nationalitet, も, あの方はどなたですか,
// 会社の社員, ålder, これ/それ, だれの/なんの, お土産 och お世話になります.
// "Du" heter テディ och kommer från Sverige.
//
// Felalternativen är medvetet nästan rätt: さん om sig själv, はい + じゃありません,
// 会社員 med företagsnamn, も när svaret är nej, それ i stället för これ …

import { pick, shuffle } from '../../engine/random.js';
import { speechAvailable } from '../../engine/speech.js';
import { MASTERED_BOX } from '../../engine/progress.js';
import { jpText, kanaText, hasRuby } from '../ruby.js';

// who: den som pratar · ctx: situationen (visas ovanför) · line: repliken · sv: översättning
// answer: rätt svar · wrong: tre nästan-rätt · note: varför
const DATA = {
  hajime: [
    { id: 'hajimemashite', who: '👩 田中さん', line: 'はじめまして。[田中|たなか]です。どうぞ よろしく。', sv: 'Trevligt att träffas. Jag heter Tanaka. Hoppas vi kommer överens.', answer: 'はじめまして。テディです。どうぞ よろしく。', svA: 'Trevligt att träffas. Jag heter Teddy. Hoppas vi kommer överens.', wrong: ['はじめまして。テディさんです。どうぞ よろしく。', 'こちらこそ。テディじゃ ありません。', 'おはようございます。テディですか。'], note: 'Säg aldrig さん om dig själv.' },
    { id: 'kochirakoso', who: '👩 田中さん', line: 'よろしく お[願|ねが]いします。', sv: 'Jag ser fram emot att jobba med dig.', answer: 'こちらこそ よろしく お[願|ねが]いします。', svA: 'Detsamma, jag ser fram emot det.', wrong: ['はい、よろしくです。', 'いいえ、よろしく じゃ ありません。', 'はじめまして、こちらです。'], note: 'こちらこそ returnerar artigheten: "detsamma från min sida".' },
    { id: 'shitsurei', who: '🧑‍💼 受付', line: '[失礼|しつれい]ですが、お[名前|なまえ]は？', sv: 'Ursäkta, men vad heter du?', answer: 'テディです。', svA: 'Teddy.', wrong: ['テディさんです。', 'はい、お[名前|なまえ]です。', '[失礼|しつれい]です。'], note: 'Svara med bara ditt namn + です. Inget さん om dig själv.' },
    { id: 'rimu', who: '🧑‍💼 受付', ctx: 'Receptionisten har hört fel namn.', line: 'リムさんですか。', sv: 'Är du Rim?', answer: 'いいえ、テディです。', svA: 'Nej, jag heter Teddy.', wrong: ['はい、テディです。', 'いいえ、リムです。', 'はい、リムさんじゃ ありません。'], note: 'いいえ + det rätta namnet.' },
    { id: 'okuni', who: '👩 田中さん', line: 'お[国|くに]は どちらですか。', sv: 'Vilket land kommer du från?', answer: 'スウェーデンです。', svA: 'Sverige.', wrong: ['はい、スウェーデンです。', 'スウェーデン[人|じん]さんです。', 'スウェーデンの です。'], note: 'En fråga med frågeord besvaras aldrig med はい/いいえ.' },
    { id: 'nanijin', who: '👩 田中さん', line: 'なにじんですか。', sv: 'Vilken nationalitet har du?', answer: 'スウェーデン[人|じん]です。', svA: 'Jag är svensk.', wrong: ['スウェーデン[語|ご]です。', 'はい、スウェーデン[人|じん]です。', 'スウェーデンの [人|ひと]ですか。'], note: 'Land + 人 (じん) = nationalitet. 語 (ご) är språket.' },
    { id: 'dochirakara', who: '👩 田中さん', line: 'どちらから [来|き]ましたか。', sv: 'Var kommer du ifrån?', answer: 'スウェーデンから [来|き]ました。', svA: 'Jag kommer från Sverige.', wrong: ['スウェーデンに [来|き]ました。', 'スウェーデン[人|じん]から [来|き]ました。', 'はい、スウェーデンです。'], note: 'から = från. に [来|き]ました betyder "kom till".' },
    { id: 'ohayo', who: '🧑‍💼 佐藤さん', ctx: 'Klockan är nio på morgonen, du kommer till kontoret.', line: 'おはようございます。', sv: 'God morgon.', answer: 'おはようございます。', svA: 'God morgon.', wrong: ['こんばんは。', 'はじめまして。', 'おやすみなさい。'], note: 'Du har träffat honom förut, så inte はじめまして.' },
    { id: 'kochira', who: '🧑‍💼 佐藤さん', ctx: 'Satō presenterar dig för Tanaka.', line: '[田中|たなか]さん、こちらは テディさんです。', sv: 'Tanaka, det här är Teddy.', answer: 'はじめまして。テディです。よろしく お[願|ねが]いします。', svA: 'Trevligt att träffas. Jag heter Teddy. Jag ser fram emot att jobba med dig.', wrong: ['こちらこそ。テディさんです。', 'はい、こちらです。', 'テディさんじゃ ありません。'], note: 'こちらは〜さんです = "det här är …". Svara med en egen presentation.' },
    { id: 'shigoto', who: '👩 田中さん', ctx: 'I övningen är du ingenjör.', line: 'お[仕事|しごと]は？', sv: 'Vad jobbar du med?', answer: 'エンジニアです。', svA: 'Jag är ingenjör.', wrong: ['エンジニアさんです。', 'はい、[仕事|しごと]です。', 'エンジニアの です。'], note: 'Yrke + です.' },
    { id: 'oikutsu', who: '👩 田中さん', ctx: 'I övningen är du 35 år.', line: 'おいくつですか。', sv: 'Hur gammal är du?', answer: '35[歳|さい]です。', svA: 'Jag är 35 år.', wrong: ['35[人|にん]です。', 'はい、35[歳|さい]です。', '53[歳|さい]です。'], note: 'おいくつ = artigt "hur gammal". Ålder = siffra + 歳 (さい).' },
    { id: 'gakusei', who: '👩 田中さん', ctx: 'Du är inte student – du är företagsanställd.', line: '[学生|がくせい]ですか。', sv: 'Är du student?', answer: 'いいえ、[学生|がくせい]じゃ ありません。[会社員|かいしゃいん]です。', svA: 'Nej, jag är inte student. Jag är företagsanställd.', wrong: ['はい、[学生|がくせい]じゃ ありません。', 'いいえ、[学生|がくせい]です。', 'いいえ、[会社員|かいしゃいん]じゃ ありません。'], note: 'いいえ + じゃありません. はい och じゃありません hör inte ihop.' },
  ],
  hito: [
    { id: 'johnson-jin', who: '🧑‍🏫 先生', ctx: '🇺🇸 ジョンソンさん · アメリカ人 · 会社員', line: 'ジョンソンさんは アメリカ[人|じん]ですか。', sv: 'Är Johnson amerikan?', answer: 'はい、アメリカ[人|じん]です。', svA: 'Ja, han är amerikan.', wrong: ['いいえ、アメリカ[人|じん]です。', 'はい、アメリカです。', 'はい、アメリカ[人|じん]じゃ ありません。'], note: 'はい + samma sak igen.' },
    { id: 'johnson-isha', who: '🧑‍🏫 先生', ctx: '🇺🇸 ジョンソンさん · アメリカ人 · 会社員', line: 'ジョンソンさんは [医者|いしゃ]ですか。', sv: 'Är Johnson läkare?', answer: 'いいえ、[医者|いしゃ]じゃ ありません。[会社員|かいしゃいん]です。', svA: 'Nej, han är inte läkare. Han är företagsanställd.', wrong: ['はい、[医者|いしゃ]じゃ ありません。', 'いいえ、[医者|いしゃ]です。', 'いいえ、[会社員|かいしゃいん]じゃ ありません。'], note: 'いいえ、〜じゃありません。+ det rätta.' },
    { id: 'tanaka-ginko', who: '🧑‍🏫 先生', ctx: '🇯🇵 田中さん · 日本人 · 銀行員', line: '[田中|たなか]さんは [銀行員|ぎんこういん]ですか。', sv: 'Är Tanaka bankanställd?', answer: 'はい、[銀行員|ぎんこういん]です。', svA: 'Ja, hon är bankanställd.', wrong: ['はい、[銀行|ぎんこう]です。', 'いいえ、[銀行員|ぎんこういん]です。', 'はい、[銀行員|ぎんこういん]じゃ ないです。'], note: '銀行 = bank, 銀行員 = bankanställd.' },
    { id: 'jones-jin', who: '🧑‍🏫 先生', ctx: '🇬🇧 ジョーンズさん · イギリス人 · 先生', line: 'ジョーンズさんは アメリカ[人|じん]ですか。', sv: 'Är Jones amerikan?', answer: 'いいえ、イギリス[人|じん]です。', svA: 'Nej, han är britt.', wrong: ['はい、イギリス[人|じん]です。', 'いいえ、アメリカ[人|じん]です。', 'いいえ、イギリスです。'], note: 'Man kan svara いいえ + det rätta direkt.' },
    { id: 'sophia-sensei', who: '🧑‍🏫 先生', ctx: '🇮🇹 ソフィアさん · イタリア人 · 学生', line: 'ソフィアさんは [先生|せんせい]ですか。', sv: 'Är Sophia lärare?', answer: 'いいえ、[先生|せんせい]じゃ ないです。[学生|がくせい]です。', svA: 'Nej, hon är inte lärare. Hon är student.', wrong: ['はい、[先生|せんせい]じゃ ないです。', 'いいえ、[学生|がくせい]じゃ ないです。', 'いいえ、[先生|せんせい]です。'], note: 'じゃないです = vardagligt じゃありません.' },
    { id: 'muller-jin', who: '🧑‍🏫 先生', ctx: '🇩🇪 ミュラーさん · ドイツ人 · 研究者', line: 'ミュラーさんは なにじんですか。', sv: 'Vilken nationalitet har Müller?', answer: 'ドイツ[人|じん]です。', svA: 'Han är tysk.', wrong: ['ドイツ[語|ご]です。', 'はい、ドイツ[人|じん]です。', '[研究者|けんきゅうしゃ]です。'], note: 'なにじん → land + 人.' },
    { id: 'muller-shigoto', who: '🧑‍🏫 先生', ctx: '🇩🇪 ミュラーさん · ドイツ人 · 研究者', line: 'ミュラーさんの お[仕事|しごと]は？', sv: 'Vad jobbar Müller med?', answer: '[研究者|けんきゅうしゃ]です。', svA: 'Han är forskare.', wrong: ['ドイツ[人|じん]です。', 'はい、[研究者|けんきゅうしゃ]です。', '[大学|だいがく]です。'], note: '研究者 (けんきゅうしゃ) = forskare.' },
    { id: 'lee-chigau', who: '🧑‍🏫 先生', ctx: '🇨🇳 リーさん · 中国人 · 医者', line: 'リーさんは [先生|せんせい]ですか。', sv: 'Är Lee lärare?', answer: 'いいえ、[違|ちが]います。[医者|いしゃ]です。', svA: 'Nej, det stämmer inte. Hon är läkare.', wrong: ['はい、[違|ちが]います。', 'いいえ、[先生|せんせい]です。', 'いいえ、[医者|いしゃ]じゃ ありません。'], note: 'いいえ、違います = nej, det stämmer inte.' },
    { id: 'joan-donata', who: '🧑‍💼 佐藤さん', ctx: '🇧🇷 ジョアンさん · 三天堂の社員 · 43歳', line: 'あの[方|かた]は どなたですか。', sv: 'Vem är den där personen?', answer: 'ジョアンさんです。[三天堂|さんてんどう]の [社員|しゃいん]です。', svA: 'Det är Joan. Hon jobbar på Santendo.', wrong: ['ジョアンさんです。[三天堂|さんてんどう]の [会社員|かいしゃいん]です。', 'ジョアンさんです。[三天堂|さんてんどう]は [社員|しゃいん]です。', 'ジョアンさんの です。[三天堂|さんてんどう]の [社員|しゃいん]です。'], note: 'Med företagsnamn: 〜の社員, aldrig 〜の会社員.' },
    { id: 'kim-dare', who: '👦 友達', ctx: '🇰🇷 キムさん · 韓国人 · SAMSUNGの社員', line: 'あの[人|ひと]は だれですか。', sv: 'Vem är den där?', answer: 'キムさんです。SAMSUNGの [社員|しゃいん]です。', svA: 'Det är Kim. Han jobbar på Samsung.', wrong: ['キムさんです。SAMSUNGの [会社員|かいしゃいん]です。', 'キムさんです。SAMSUNGも [社員|しゃいん]です。', 'だれです。キムさんです。'], note: 'あの人はだれ = vardagligt, あの方はどなた = artigt.' },
    { id: 'marco-donata', who: '🧑‍🏫 先生', ctx: '🇮🇹 マルコさん · パスタ病院の医者', line: 'あの[方|かた]は どなたですか。', sv: 'Vem är den där personen?', answer: 'マルコさんです。パスタ[病院|びょういん]の [医者|いしゃ]です。', svA: 'Det är Marco. Han är läkare på Pasta-sjukhuset.', wrong: ['マルコさんです。パスタ[病院|びょういん]は [医者|いしゃ]です。', 'マルコさんです。[医者|いしゃ]の パスタ[病院|びょういん]です。', 'マルコさんの です。パスタ[病院|びょういん]です。'], note: 'Arbetsplats の yrke: パスタ病院の医者.' },
    { id: 'joan-age', who: '🧑‍🏫 先生', ctx: '🇧🇷 ジョアンさん · 43歳', line: 'ジョアンさんは おいくつですか。', sv: 'Hur gammal är Joan?', answer: '43[歳|さい]です。', svA: 'Hon är 43.', wrong: ['34[歳|さい]です。', '43[人|にん]です。', 'はい、43[歳|さい]です。'], note: 'よんじゅうさんさい.' },
    { id: 'olivia-age', who: '🧑‍🏫 先生', ctx: '👧 オリビアちゃん · 9歳', line: 'オリビアちゃんは [何歳|なんさい]ですか。', sv: 'Hur gammal är Olivia?', answer: '9[歳|さい]です。', svA: 'Hon är nio.', wrong: ['7[歳|さい]です。', '9[人|にん]です。', 'はい、9[歳|さい]です。'], note: 'きゅうさい. ちゃん används för små barn.' },
  ],
  mo: [
    { id: 'joan-kaisha', who: '🧑‍🏫 先生', ctx: 'ジョンソンさん = 会社員 · ジョアンさん = 会社員', line: 'ジョンソンさんは [会社員|かいしゃいん]です。ジョアンさんも [会社員|かいしゃいん]ですか。', sv: 'Johnson är företagsanställd. Är Joan också det?', answer: 'はい、ジョアンさんも [会社員|かいしゃいん]です。', svA: 'Ja, Joan är också företagsanställd.', wrong: ['はい、ジョアンさんも [会社員|かいしゃいん]じゃ ありません。', 'いいえ、ジョアンさんも [会社員|かいしゃいん]です。', 'はい、ジョアンさんの [会社員|かいしゃいん]です。'], note: 'Ja-svaret upprepar も.' },
    { id: 'joan-america', who: '🧑‍🏫 先生', ctx: 'ジョンソンさん = 🇺🇸 · ジョアンさん = 🇧🇷', line: 'ジョンソンさんは アメリカ[人|じん]です。ジョアンさんも アメリカ[人|じん]ですか。', sv: 'Johnson är amerikan. Är Joan också det?', answer: 'いいえ、ジョアンさんは アメリカ[人|じん]じゃ ありません。', svA: 'Nej, Joan är inte amerikan.', wrong: ['いいえ、ジョアンさんも アメリカ[人|じん]じゃ ありません。', 'はい、ジョアンさんも アメリカ[人|じん]です。', 'いいえ、ジョアンさんも アメリカ[人|じん]です。'], note: 'Nej-svaret byter も mot は (Johnson ÄR ju amerikan).' },
    { id: 'kim-ginko', who: '🧑‍🏫 先生', ctx: '田中さん = 銀行員 · キムさん = SAMSUNGの社員', line: '[田中|たなか]さんは [銀行員|ぎんこういん]です。キムさんも [銀行員|ぎんこういん]ですか。', sv: 'Tanaka är bankanställd. Är Kim också det?', answer: 'いいえ、キムさんは [銀行員|ぎんこういん]じゃ ありません。', svA: 'Nej, Kim är inte bankanställd.', wrong: ['いいえ、キムさんも [銀行員|ぎんこういん]じゃ ありません。', 'はい、キムさんも [銀行員|ぎんこういん]です。', 'いいえ、キムさんは [銀行員|ぎんこういん]です。'], note: 'いいえ → は + じゃありません.' },
    { id: 'rachel-gakusei', who: '🧑‍🏫 先生', ctx: 'ソフィアさん = 学生 · レイチェルさん = 学生', line: 'ソフィアさんは [学生|がくせい]です。レイチェルさんも [学生|がくせい]ですか。', sv: 'Sophia är student. Är Rachel också det?', answer: 'はい、レイチェルさんも [学生|がくせい]です。', svA: 'Ja, Rachel är också student.', wrong: ['はい、レイチェルさんは [学生|がくせい]じゃ ないです。', 'いいえ、レイチェルさんも [学生|がくせい]です。', 'はい、ソフィアさんの [学生|がくせい]です。'], note: 'はい → も.' },
    { id: 'smith-doitsu', who: '🧑‍🏫 先生', ctx: 'ミュラーさん = 🇩🇪 · スミスさん = 🇺🇸', line: 'ミュラーさんは ドイツ[人|じん]です。スミスさんも ドイツ[人|じん]ですか。', sv: 'Müller är tysk. Är Smith också det?', answer: 'いいえ、ドイツ[人|じん]じゃ ないです。', svA: 'Nej, han är inte tysk.', wrong: ['はい、ドイツ[人|じん]じゃ ないです。', 'いいえ、スミスさんも ドイツ[人|じん]です。', 'いいえ、ドイツじゃ ないです。'], note: 'Ämnet kan utelämnas när det är tydligt.' },
    { id: 'watashimo', who: '👩 田中さん', ctx: 'Du är också ingenjör.', line: 'わたしは エンジニアです。あなたも エンジニアですか。', sv: 'Jag är ingenjör. Är du också det?', answer: 'はい、わたしも エンジニアです。', svA: 'Ja, jag är också ingenjör.', wrong: ['はい、あなたも エンジニアです。', 'はい、わたしは エンジニアじゃ ありません。', 'いいえ、わたしも エンジニアです。'], note: 'あなた blir わたし när du svarar.' },
  ],
  kore: [
    { id: 'camera', who: '👩 田中さん', ctx: 'Du håller en kamera.', line: 'それは [何|なん]ですか。', sv: 'Vad är det där?', answer: 'これは カメラです。', svA: 'Det här är en kamera.', wrong: ['それは カメラです。', 'あれは カメラです。', 'この カメラです。'], note: 'Det som är それ för henne är これ för dig.' },
    { id: 'hon-hai', who: '👩 田中さん', ctx: 'Hon pekar på boken i din hand.', line: 'それは [本|ほん]ですか。', sv: 'Är det där en bok?', answer: 'はい、そうです。', svA: 'Ja, det stämmer.', wrong: ['はい、そうじゃ ありません。', 'いいえ、そうです。', 'はい、それです。'], note: 'はい、そうです = ja, det stämmer.' },
    { id: 'hon-iie', who: '👩 田中さん', ctx: 'Hon pekar på din anteckningsbok.', line: 'それは [本|ほん]ですか。', sv: 'Är det där en bok?', answer: 'いいえ、そうじゃ ありません。ノートです。', svA: 'Nej, det är det inte. Det är en anteckningsbok.', wrong: ['はい、そうじゃ ありません。ノートです。', 'いいえ、[本|ほん]です。', 'いいえ、そうです。ノートです。'], note: 'いいえ、そうじゃありません + det rätta.' },
    { id: 'rachel-kaban', who: '👩 田中さん', ctx: 'Väskan är Rachels.', line: 'これは だれの かばんですか。', sv: 'Vems väska är det här?', answer: 'レイチェルさんの かばんです。', svA: 'Det är Rachels väska.', wrong: ['レイチェルさんは かばんです。', 'レイチェルさんも かばんです。', 'かばんの レイチェルさんです。'], note: 'だれの → person の sak.' },
    { id: 'kuruma-zasshi', who: '👩 田中さん', ctx: 'Tidskriften handlar om bilar.', line: 'それは [何|なん]の [雑誌|ざっし]ですか。', sv: 'Vad är det för tidskrift?', answer: '[車|くるま]の [雑誌|ざっし]です。', svA: 'Det är en biltidning.', wrong: ['[車|くるま]は [雑誌|ざっし]です。', '[雑誌|ざっし]の [車|くるま]です。', 'わたしの [車|くるま]です。'], note: 'なんの → ämne の sak.' },
    { id: 'kasa-watashi', who: '👩 田中さん', ctx: 'Paraplyet är ditt.', line: 'この かさは だれのですか。', sv: 'Vems är det här paraplyet?', answer: 'わたしのです。', svA: 'Det är mitt.', wrong: ['わたしです。', 'あなたのです。', 'わたしは かさです。'], note: 'わたしの (です) = mitt. わたしです = "det är jag".' },
    { id: 'kasa-chigau', who: '👩 田中さん', ctx: 'Paraplyet är inte Johnsons.', line: 'この かさは ジョンソンさんのですか。', sv: 'Är det här paraplyet Johnsons?', answer: 'いいえ、[違|ちが]います。', svA: 'Nej, det stämmer inte.', wrong: ['はい、[違|ちが]います。', 'いいえ、ジョンソンさんのです。', 'いいえ、そうです。'], note: '違います = det stämmer inte.' },
    { id: 'brazil-coffee', who: '👩 田中さん', ctx: 'Det är brasilianskt kaffe i din kopp.', line: 'それは [何|なん]ですか。', sv: 'Vad är det där?', answer: 'これですか。ブラジルの コーヒーです。', svA: 'Det här? Det är brasilianskt kaffe.', wrong: ['あれですか。ブラジルの コーヒーです。', 'これですか。コーヒーの ブラジルです。', 'それですか。ブラジルは コーヒーです。'], note: 'これですか = "det här?" – det är ju nära dig.' },
    { id: 'nihongo-cd', who: '👩 田中さん', ctx: 'En cd med japanska.', line: 'これは [何|なん]の CDですか。', sv: 'Vad är det här för cd?', answer: '[日本語|にほんご]の CDです。', svA: 'En cd på japanska.', wrong: ['[日本人|にほんじん]の CDです。', '[日本語|にほんご]は CDです。', 'CDの [日本語|にほんご]です。'], note: '日本語 = japanska, 日本人 = japan.' },
    { id: 'suzuki-jisho', who: '👩 田中さん', ctx: 'Ordboken är Suzukis, inte din.', line: 'それは あなたの [辞書|じしょ]ですか。', sv: 'Är det där din ordbok?', answer: 'いいえ、わたしのじゃ ありません。[鈴木|すずき]さんのです。', svA: 'Nej, den är inte min. Den är Suzukis.', wrong: ['いいえ、あなたのじゃ ありません。', 'はい、[鈴木|すずき]さんのです。', 'いいえ、[鈴木|すずき]さんじゃ ありません。'], note: 'あなたの blir わたしの när du svarar.' },
  ],
  omiyage: [
    { id: 'nandesuka', who: '🧑‍💼 山田さん', ctx: 'Du har just gett Yamada choklad från Sverige.', line: 'これは [何|なん]ですか。', sv: 'Vad är det här?', answer: 'チョコレートです。スウェーデンの お[土産|みやげ]です。', svA: 'Det är choklad. En present från Sverige.', wrong: ['チョコレートです。お[土産|みやげ]の スウェーデンです。', 'チョコレートですか。スウェーデンです。', 'これは チョコレートじゃ ありません。'], note: 'Land の お土産 = present från landet.' },
    { id: 'osewa', who: '🧑‍💼 山田さん', ctx: 'Första dagen hos nya kollegor.', line: 'テディさん、おはようございます。', sv: 'God morgon, Teddy.', answer: 'おはようございます。これから お[世話|せわ]に なります。', svA: 'God morgon. Tack på förhand för all hjälp.', wrong: ['おはようございます。こちらこそ。', 'はじめまして。お[世話|せわ]です。', 'こんばんは。お[世話|せわ]に なります。'], note: 'お世話になります säger man när en ny relation börjar.' },
    { id: 'osewa-reply', who: '👨 となりの人', ctx: 'En ny granne presenterar sig.', line: 'これから お[世話|せわ]に なります。よろしく お[願|ねが]いします。', sv: 'Tack på förhand för all hjälp. Jag ser fram emot det.', answer: 'こちらこそ よろしく お[願|ねが]いします。', svA: 'Detsamma, jag ser fram emot det.', wrong: ['はい、お[世話|せわ]です。', 'いいえ、よろしく。', 'こちらは よろしくです。'], note: 'こちらこそ returnerar artigheten.' },
    { id: 'douzo', who: '🧑‍💼 山田さん', ctx: 'Yamada ger dig något.', line: 'あのう、これ、どうぞ。', sv: 'Öh, här, varsågod.', answer: 'どうも ありがとう ございます。', svA: 'Tack så mycket.', wrong: ['どうぞ。', 'こちらこそ。', 'はじめまして。'], note: 'あのう = "öh …" (lite tveksamt, artigt).' },
    { id: 'kagi', who: '👩 田中さん', ctx: 'Hon håller upp en nyckel – det är din!', line: 'あのう、これは だれの かぎですか。', sv: 'Ursäkta, vems nyckel är det här?', answer: 'あ、わたしのです。ありがとう ございます。', svA: 'Åh, den är min. Tack!', wrong: ['あ、あなたのです。', 'あ、わたしです。', 'はい、かぎです。'], note: 'わたしのです = den är min.' },
  ],
};

export const GROUPS = [
  { id: 'hajime', label: 'Presentera dig (L1)' },
  { id: 'hito', label: 'Vem är det? Yrke, land, ålder (L1)' },
  { id: 'mo', label: 'Också? – も (L1)' },
  { id: 'kore', label: 'Vad är det här? Vems? (L2)' },
  { id: 'omiyage', label: 'Presenter och artighet (L2)' },
];
const GROUP_LABEL = Object.fromEntries(GROUPS.map((g) => [g.id, g.label]));

export const ITEMS = GROUPS.flatMap((g) => DATA[g.id].map((d) => ({ ...d, key: `${g.id}:${d.id}`, group: g.id, word: jpText(d.line) })));

const MODES = [
  { value: 'reply', label: 'Läs och svara' },
  { value: 'listen', label: '🔊 Lyssna och svara', requires: 'speech' },
  { value: 'meaning', label: '🔊 Vad sa hen? (svenska)', requires: 'speech' },
  { value: 'mixed', label: 'Blandat' },
];

const ruby = (s, furigana) => ({ label: jpText(s), sub: furigana && hasRuby(s) ? kanaText(s) : undefined, lang: 'ja' });

function question({ item, items, options }) {
  let mode = options.mode;
  if (mode === 'mixed') mode = pick(MODES.filter((m) => m.value !== 'mixed' && (m.requires !== 'speech' || speechAvailable()))).value;
  if (mode !== 'reply' && !speechAvailable()) mode = 'reply';
  const furigana = options.furigana !== false;
  const context = [item.who, item.ctx].filter(Boolean).join(' · ');
  const base = {
    label: jpText(item.line),
    say: kanaText(item.answer),
    answerLabel: `→ ${jpText(item.answer)}  (${item.svA})`,
    explain: `${item.note}  「${jpText(item.line)}」 = ${item.sv}`,
  };

  if (mode === 'meaning') {
    const others = shuffle((items.length >= 4 ? items : ITEMS).filter((o) => o.sv !== item.sv && jpText(o.line) !== jpText(item.line)));
    const seen = new Set([item.sv]);
    const wrong = others.filter((o) => !seen.has(o.sv) && seen.add(o.sv)).slice(0, 3);
    return {
      ...base,
      say: kanaText(item.line),
      instruction: 'Lyssna – vad sa hen?',
      prompt: { text: '🔊', audio: true, speak: kanaText(item.line), autoSpeak: true, context: item.who },
      input: { type: 'choice', choices: shuffle([item, ...wrong]).map((o) => ({ value: o.key, label: o.sv })) },
      check: (v) => v === item.key,
      answerLabel: `${jpText(item.line)} = ${item.sv}`,
    };
  }

  const listen = mode === 'listen';
  const choices = shuffle([item.answer, ...item.wrong]).map((s) => ({ value: s, ...ruby(s, furigana) }));
  return {
    ...base,
    instruction: listen ? 'Lyssna – vad svarar du?' : 'Vad svarar du?',
    prompt: listen
      ? { text: '🔊', audio: true, speak: kanaText(item.line), autoSpeak: true, context }
      : { text: jpText(item.line), lang: 'ja', sub: furigana && hasRuby(item.line) ? kanaText(item.line) : undefined, speak: kanaText(item.line), autoSpeak: true, context },
    input: { type: 'choice', choices },
    check: (v) => v === item.answer,
  };
}

export default {
  id: 'kaiwa',
  title: 'Samtal',
  subtitle: 'はじめまして',
  icon: '話',
  color: '#db2777',
  description: 'Någon säger något – vad svarar du? Presentera dig, yrke och land, も, あの方はどなたですか, これ/それ och だれの från lektion 1–2. Läs, lyssna eller förstå.',
  groupLabels: GROUP_LABEL,
  options: [
    {
      key: 'groups',
      label: 'Samtal',
      type: 'multi',
      default: ['hajime', 'hito', 'mo'],
      choices: GROUPS.map((g) => ({ value: g.id, label: g.label, hint: String(DATA[g.id].length) })),
      presets: [
        { label: 'Lektion 1', value: ['hajime', 'hito', 'mo'] },
        { label: 'Lektion 2', value: ['kore', 'omiyage'] },
        { label: 'Alla', value: GROUPS.map((g) => g.id) },
      ],
    },
    { key: 'mode', label: 'Övningstyp', type: 'single', default: 'reply', choices: MODES },
    { key: 'furigana', label: 'Visa läsning (kana) under kanji', type: 'toggle', default: true },
  ],
  allItems: () => ITEMS.map((i) => ({ ...i, label: jpText(i.line), sub: i.sv })),
  items: (o) => ITEMS.filter((i) => o.groups.includes(i.group)),
  question,
  achievements: [
    {
      id: 'kaiwa-l1',
      icon: '🤝',
      title: 'はじめまして',
      desc: 'Bemästra alla samtal från lektion 1.',
      test: ({ state }) => {
        const m = state.challenges.kaiwa?.mastery ?? {};
        return ITEMS.filter((i) => ['hajime', 'hito', 'mo'].includes(i.group)).every((i) => (m[i.key]?.box ?? 0) >= MASTERED_BOX);
      },
    },
  ],
};
