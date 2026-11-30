// Utmaning: partiklar och småord (文法). Lucktext: en mening med （　） och flerval.
//
// En rad per mening:   svar | mening med ＿ | svenska | förklaring   (avgränsare: " | ")
//   - flera rätta svar skrivs med / (へ/に) – de andra rätta tas aldrig med som felalternativ.
//   - (Inom parentes) i början av svenskan = situationen, t.ex. vem som håller saken.
//   - [漢字|かな] = kanji med läsning (se ruby.js).

import { pick, shuffle } from '../../engine/random.js';
import { speechAvailable } from '../../engine/speech.js';
import { MASTERED_BOX } from '../../engine/progress.js';
import { jpText, kanaText, hasRuby } from '../ruby.js';

const NONE = '×';
const label = (v) => (v === NONE ? '– (ingen)' : v);

export const GROUPS = [
  {
    id: 'wamo',
    label: 'は och も (L1)',
    choices: ['は', 'も', 'の', 'か'],
    rows: `
は | わたし＿ テディです。 | Jag heter Teddy. | は markerar ämnet: "när det gäller mig …"
は | わたし＿ スウェーデン[人|じん]です。 | Jag är svensk. | N は N です.
は | スミスさん＿ [学生|がくせい]じゃ ありません。 | Smith är inte student. | N は N じゃありません.
は | あの[方|かた]＿ どなたですか。 | Vem är den där personen? | Ämnet (den där personen) + は.
は | [仕事|しごと]＿ [何|なん]ですか。 | Vad har du för jobb? | しごと は なんですか.
は | [名前|なまえ]＿ [何|なん]ですか。 | Vad heter du? | なまえ は なんですか.
も | [田中|たなか]さんは [銀行員|ぎんこういん]です。キムさん＿ 銀行員です。 | Tanaka är bankanställd. Kim är också bankanställd. | も = också. Den ersätter は.
も | ミラーさんは [会社員|かいしゃいん]です。わたし＿ 会社員です。 | Miller är företagsanställd. Jag är också företagsanställd. | も = också.
も | ジョンソンさんは アメリカ[人|じん]です。ジョアンさん＿ アメリカ人ですか。 | Johnson är amerikan. Är Joan också amerikan? | Frågan "också?" tar も.
は | いいえ、ジョアンさん＿ アメリカ[人|じん]じゃ ありません。 | (Johnson är amerikan. Är Joan också det?) Nej, Joan är inte amerikan. | Svaret är nej → は (Johnson ÄR amerikan, så "inte heller" stämmer inte).
も | わたしは エンジニアです。あなた＿ エンジニアですか。 | Jag är ingenjör. Är du också ingenjör? | も = också.
も | はい、わたし＿ エンジニアです。 | (Svar på "Är du också ingenjör?") Ja, jag är också ingenjör. | Ja-svaret upprepar も.
は | リーさんは [医者|いしゃ]です。ソフィアさん＿ 医者じゃ ありません。 | Lee är läkare. Sophia är inte läkare. | Lee ÄR läkare, så "inte heller" (も) blir fel – は.
も | ソフィアさんは [学生|がくせい]です。レイチェルさん＿ 学生です。 | Sophia är student. Rachel är också student. | も = också.`,
  },
  {
    id: 'no',
    label: 'の – N の N (L1–L2)',
    choices: ['の', 'は', 'も', 'か'],
    rows: `
の | ジョンソンさんは Orange＿ [社員|しゃいん]です。 | Johnson är anställd på Orange. | Företag の 社員 (aldrig 会社員 med företagsnamn).
の | キムさんは SAMSUNG＿ [社員|しゃいん]です。 | Kim är anställd på Samsung. | Företag の 社員.
の | マルコさんは パスタ[病院|びょういん]＿ [医者|いしゃ]です。 | Marco är läkare på Pasta-sjukhuset. | Arbetsplats の yrke.
の | ジョアンさんは [三天堂|さんてんどう]＿ [社員|しゃいん]です。 | Joan är anställd på Santendo. | Företag の 社員.
の | それは わたし＿ [本|ほん]です。 | Det där är min bok. | わたしの = min.
の | これは [車|くるま]＿ [本|ほん]です。 | Det här är en bok om bilar. | N の N = vad boken handlar om.
の | これは [日本語|にほんご]＿ [辞書|じしょ]です。 | Det här är en japansk ordbok. | Innehåll: 日本語の辞書.
の | この かさは ジョンソンさん＿ですか。 | Är det här paraplyet Johnsons? | Person の (です) = personens.
の | [東京|とうきょう][大学|だいがく]＿ [学生|がくせい]です。 | Jag är student vid Tokyos universitet. | Skola の 学生.
の | ブラジル＿ コーヒーです。 | Det är brasilianskt kaffe. | Ursprung: ブラジルの コーヒー.`,
  },
  {
    id: 'end',
    label: 'か・ね・よ i slutet',
    choices: ['か', 'ね', 'よ'],
    rows: `
か | ジョンソンさんは [会社員|かいしゃいん]です＿。 | Är Johnson företagsanställd? | か i slutet gör meningen till en fråga.
か | あの[方|かた]は どなたです＿。 | Vem är den där personen? | Frågeord + か.
か | おいくつです＿。 | Hur gammal är du? | Fråga → か.
か | これは あなたの かさです＿。 | Är det här ditt paraply? | Fråga → か.
ね | [今日|きょう]は さむいです＿。 | Kallt idag, eller hur? | ね söker medhåll: "eller hur?"
ね | [日本語|にほんご]は おもしろいです＿。 | Japanska är kul, eller hur? | ね = "eller hur?"
よ | それは わたしの かさです＿。 | Det där är mitt paraply, ska du veta! | よ upplyser: "ska du veta".
よ | あしたは [日曜日|にちようび]です＿。 | Imorgon är det söndag, ska du veta. | よ = ny information till den andra.`,
  },
  {
    id: 'basic',
    label: 'が・に・で・を・と・へ',
    choices: ['を', 'で', 'に', 'へ', 'と', 'が', 'から', NONE],
    rows: `
を | まいあさ コーヒー＿ のみます。 | Jag dricker kaffe varje morgon. | を = objektet (det man dricker). Uttalas "o".
で | カフェ＿ [日本語|にほんご]を べんきょうします。 | Jag pluggar japanska på ett kafé. | で = platsen där något görs.
に | 6[時|じ]＿ おきます。 | Jag går upp klockan sex. | に med klockslag.
に | [日曜日|にちようび]＿ [東京|とうきょう]へ いきます。 | På söndag åker jag till Tokyo. | に med veckodagar.
${NONE} | あした＿ えいがを みます。 | Imorgon ser jag en film. | Ingen partikel med relativ tid (あした, きょう, まいにち).
${NONE} | [毎晩|まいばん]＿ テレビを みます。 | Jag tittar på tv varje kväll. | まい〜 tar ingen partikel.
と | [友達|ともだち]＿ えいがを みます。 | Jag ser en film med en vän. | と = tillsammans med.
で | [電車|でんしゃ]＿ [会社|かいしゃ]へ いきます。 | Jag åker tåg till jobbet. | で = med (fordon, verktyg).
へ/に | [東京|とうきょう]＿ いきます。 | Jag åker till Tokyo. | へ = riktning, に = mål – båda fungerar med いきます.
が | あそこに ねこ＿ います。 | Där borta finns en katt. | が = det som finns (います/あります).
が | わたしは すし＿ すきです。 | Jag gillar sushi. | すき tar が.
が | [日本語|にほんご]＿ わかります。 | Jag förstår japanska. | わかります tar が.
に | [母|はは]＿ てがみを かきます。 | Jag skriver ett brev till mamma. | に = mottagaren.
から | スウェーデン＿ [来|き]ました。 | Jag kommer från Sverige. | から = från.
と | パン＿ たまごを たべます。 | Jag äter bröd och ägg. | と = och (mellan substantiv).`,
  },
  {
    id: 'kosoado',
    label: 'これ・この・あれ … (L2)',
    choices: ['これ', 'それ', 'あれ', 'この', 'その', 'あの'],
    rows: `
これ | ＿は カメラです。 | (Du håller en kamera.) Det här är en kamera. | これ = nära mig. Står ensamt (+ は).
それ | ＿は [何|なん]ですか。 | (Saken ligger hos den du pratar med.) Vad är det där? | それ = nära dig.
あれ | ＿は [病院|びょういん]です。 | (Byggnaden långt borta.) Det där borta är ett sjukhus. | あれ = långt från oss båda.
この | ＿ かさは わたしのです。 | (Paraplyet i din hand.) Det här paraplyet är mitt. | この + substantiv. この står aldrig ensamt.
その | ＿ かばんは だれのですか。 | (Väskan hos den du pratar med.) Vems är den där väskan? | その + substantiv.
あの | ＿ [方|かた]は どなたですか。 | (Personen där borta.) Vem är den där personen? | あの + substantiv.
それ | ＿は だれの [時計|とけい]ですか。 | (Klockan hos den du pratar med.) Vems klocka är det där? | Inget substantiv direkt efter → それ.
あの | ＿ [車|くるま]は [先生|せんせい]のです。 | (Bilen där borta.) Den där bilen är lärarens. | あの + 車.
これ | ＿は わたしの [名刺|めいし]です。 | (Du håller fram ett visitkort.) Det här är mitt visitkort. | これ = nära mig.
これ | A: それは [何|なん]ですか。 B: ＿ですか。ブラジルの コーヒーです。 | A: Vad är det där? B: Det här? Det är brasilianskt kaffe. | Det som är "それ" för den andra är "これ" för dig.
その | ＿ [新聞|しんぶん]は あなたのですか。 | (Tidningen hos den du pratar med.) Är den där tidningen din? | その + substantiv.
この | ＿ [本|ほん]は [車|くるま]の 本です。 | (Boken i din hand.) Den här boken handlar om bilar. | この + 本.`,
  },
  {
    id: 'qword',
    label: 'Frågeord: なん・だれ・どなた …',
    choices: ['なん', 'だれ', 'どなた', 'おいくつ', 'だれの', 'なんの', 'なにじん'],
    rows: `
なん | それは ＿ですか。……カードです。 | Vad är det där? – Ett kort. | なん = vad.
だれ | あの[人|ひと]は ＿ですか。……キムさんです。 | Vem är den där personen? – Det är Kim. | あの人 → だれ (vardagligt).
どなた | あの[方|かた]は ＿ですか。……[加藤|かとう]さんです。 | Vem är den där personen? (artigt) – Det är Katō. | あの方 → どなた (artigt).
おいくつ/なんさい | [山田|やまだ]さんは ＿ですか。……28[歳|さい]です。 | Hur gammal är Yamada? – 28 år. | おいくつ (artigt) eller なんさい.
なんの | これは ＿ [本|ほん]ですか。……[車|くるま]の 本です。 | Vad är det här för bok? – En bok om bilar. | なんの = vad för slags.
だれの | これは ＿ [時計|とけい]ですか。……[田中|たなか]さんのです。 | Vems klocka är det här? – Tanakas. | だれの = vems.
なにじん | ミュラーさんは ＿ですか。……ドイツ[人|じん]です。 | Vilken nationalitet har Müller? – Han är tysk. | なにじん = vilket land + 人.
なん | [仕事|しごと]は ＿ですか。……エンジニアです。 | Vad har du för jobb? – Ingenjör. | なん = vad.
だれの | この かさは ＿ですか。……わたしのです。 | Vems är det här paraplyet? – Mitt. | だれの (です) = vems.
なんの | それは ＿ CDですか。……[韓国語|かんこくご]の CDです。 | Vad är det för cd? – En cd på koreanska. | なんの = vad för slags.`,
  },
];

const GROUP_LABEL = Object.fromEntries(GROUPS.map((g) => [g.id, g.label]));

export const ITEMS = GROUPS.flatMap((g) =>
  g.rows
    .trim()
    .split('\n')
    .map((row) => {
      // Avgränsaren är " | " med mellanslag – [漢字|かな] har inga.
      const [ans, sentence, sv, note] = row.split(' | ').map((s) => s.trim());
      const answers = ans.split('/');
      const full = sentence.replace('＿', answers[0] === NONE ? '' : answers[0]);
      return { key: `${g.id}:${jpText(full)}`, group: g.id, answers, sentence, sv, note, full, word: jpText(full) };
    }),
);

const blank = (s) => s.replace('＿', '（　）');

/** Felalternativ: andra partiklar ur gruppens uppsättning, aldrig ett annat rätt svar. */
export function choicesFor(item) {
  const set = GROUPS.find((g) => g.id === item.group).choices;
  const wrong = shuffle(set.filter((c) => !item.answers.includes(c))).slice(0, 3);
  return shuffle([item.answers[0], ...wrong]);
}

const MODES = [
  { value: 'read', label: 'Läs och fyll i' },
  { value: 'listen', label: '🔊 Lyssna och fyll i', requires: 'speech' },
  { value: 'mixed', label: 'Blandat' },
];

function question({ item, options }) {
  let mode = options.mode;
  if (mode === 'mixed') mode = pick(MODES.filter((m) => m.value !== 'mixed' && (m.requires !== 'speech' || speechAvailable()))).value;
  if (mode === 'listen' && !speechAvailable()) mode = 'read';

  const listen = mode === 'listen';
  const shown = jpText(blank(item.sentence));
  return {
    label: jpText(item.full),
    say: kanaText(item.full),
    instruction: listen ? 'Lyssna – vad saknas?' : 'Vad saknas?',
    prompt: {
      context: `”${item.sv}”`,
      text: shown,
      lang: 'ja',
      sub: options.furigana !== false && hasRuby(item.sentence) ? kanaText(blank(item.sentence)) : undefined,
      speak: kanaText(item.full),
      autoSpeak: listen,
    },
    input: { type: 'choice', choices: choicesFor(item).map((c) => ({ value: c, label: label(c), lang: 'ja' })) },
    check: (v) => item.answers.includes(v),
    answerLabel: `${jpText(item.full)}  (${item.answers.map(label).join(' / ')})`,
    explain: `${item.note} — ${GROUP_LABEL[item.group]}`,
  };
}

const groupIds = GROUPS.map((g) => g.id);

export default {
  id: 'grammar',
  title: 'Partiklar',
  subtitle: 'は・も・の・か',
  icon: 'は',
  color: '#7c3aed',
  description: 'Lucktext: välj rätt partikel eller småord. は och も, の (Orangeの社員), か・ね・よ, が・に・で・を・と och これ/この från lektion 2.',
  groupLabels: GROUP_LABEL,
  options: [
    {
      key: 'groups',
      label: 'Vad vill du öva?',
      type: 'multi',
      default: ['wamo', 'no'],
      choices: GROUPS.map((g) => ({ value: g.id, label: g.label, hint: String(ITEMS.filter((i) => i.group === g.id).length) })),
      presets: [
        { label: 'Lektion 1', value: ['wamo', 'no', 'end'] },
        { label: 'Lektion 2', value: ['kosoado', 'qword', 'no'] },
        { label: 'Alla', value: groupIds },
      ],
    },
    { key: 'mode', label: 'Övningstyp', type: 'single', default: 'read', choices: MODES },
    { key: 'furigana', label: 'Visa läsning (kana) under kanji', type: 'toggle', default: true },
  ],
  allItems: () => ITEMS.map((i) => ({ ...i, label: jpText(i.full), sub: i.sv })),
  items: (o) => ITEMS.filter((i) => o.groups.includes(i.group)),
  question,
  achievements: [
    {
      id: 'grammar-wamo',
      icon: 'も',
      title: 'Jag också!',
      desc: 'Bemästra alla meningar med は och も.',
      test: ({ state }) => {
        const m = state.challenges.grammar?.mastery ?? {};
        return ITEMS.filter((i) => i.group === 'wamo').every((i) => (m[i.key]?.box ?? 0) >= MASTERED_BOX);
      },
    },
  ],
};
