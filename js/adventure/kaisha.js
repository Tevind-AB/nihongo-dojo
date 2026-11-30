// Äventyr: Första dagen i Tokyo (初出勤). Ett samtalskapitel för lektion 1–2:
// presentera sig, こちらこそ, どちらから来ましたか, わたしも, あの方はどなたですか,
// 〜の社員, お土産 och だれのかさですか. Frågorna kommer ur utmaningarna Samtal och Partiklar.
// Japanskan i scenerna skrivs med kana där kanji kan läsas på två sätt (何, 方).

export default {
  id: 'kaisha',
  title: 'Första dagen i Tokyo',
  jp: '初出勤',
  icon: '話',
  color: '#db2777',
  blurb: 'Nytt jobb på spelföretaget 三天堂 i Shibuya. Presentera dig, lär känna kollegorna – och gör ett gott intryck på Tanaka Yui.',
  money: '円',
  meter: { icon: '🤝', label: 'Intryck', max: 9 },
  startMon: 5000,
  start: 'arrive',
  nodes: {
    arrive: {
      type: 'scene',
      scene: 'city-21.webp',
      lines: [
        'Shibuya, kvart i nio en måndagsmorgon. Tusentals människor korsar gatan samtidigt, och ingen krockar.',
        'Det är din första dag på spelföretaget 三天堂 (さんてんどう). I väskan har du en ask svensk choklad – en お土産 till de nya kollegorna.',
        'Receptionen ligger på tolfte våningen. Bakom disken sitter en man i perfekt struken kostym.',
      ],
      next: 'reception',
    },
    reception: {
      type: 'ask',
      scene: 'city-21.webp',
      lines: [{ who: '🧑‍💼 受付', jp: 'しつれい ですが、おなまえ は？', sv: 'Ursäkta, men vad heter du?' }],
      ask: { type: 'item', challenge: 'kaiwa', key: 'hajime:shitsurei', level: 1, prompt: 'Vad svarar du?' },
      success: { to: 'lobby', effects: { trust: 1 }, note: 'Han bockar och skriver ut en besöksbricka: テディ様.' },
      fail: { to: 'rimu', note: 'Bara namnet + です – och aldrig さん om dig själv. Receptionisten ser osäker ut och bläddrar i sina papper …' },
    },
    rimu: {
      type: 'ask',
      scene: 'city-21.webp',
      lines: [{ who: '🧑‍💼 受付', jp: 'リム さん ですか。', sv: 'Är du Rim?' }],
      ask: { type: 'item', challenge: 'kaiwa', key: 'hajime:rimu', level: 2, prompt: 'Han har hört fel. Vad svarar du? (lyssna)' },
      success: { to: 'lobby', note: 'いいえ、テディです。Han rättar brickan med en djup bugning.' },
      fail: { to: 'lobby', note: 'Rätt svar: いいえ、テディです。Du får en bricka där det står リム. Den får duga.' },
    },
    lobby: {
      type: 'ask',
      scene: 'city-23.webp',
      lines: [
        'Hissen öppnas mot ett kontor med utsikt över Tokyo Tower. Din chef, Satō, kommer emot dig med ett leende.',
        { who: '🧑‍💼 佐藤さん', jp: 'おはよう ございます。', sv: 'God morgon.' },
      ],
      ask: { type: 'item', challenge: 'kaiwa', key: 'hajime:ohayo', level: 2, prompt: 'Han hälsar. Vad svarar du? (lyssna)' },
      success: { to: 'intro', effects: { trust: 1 }, note: 'おはようございます – ni har ju träffats på intervjun, så inte はじめまして.' },
      fail: { to: 'intro', note: 'Han sa おはようございます (god morgon) – svara likadant.' },
    },
    intro: {
      type: 'ask',
      scene: 'city-23.webp',
      lines: [
        'Satō leder dig till en kvinna vid fönstret. Hon har håret i en slarvig knut, en penna bakom örat och tre skärmar fulla av kod.',
        { who: '🧑‍💼 佐藤さん', jp: 'たなか さん、こちら は テディ さん です。', sv: 'Tanaka, det här är Teddy.' },
      ],
      ask: { type: 'item', challenge: 'kaiwa', key: 'hajime:kochira', level: 1, prompt: 'Du blir presenterad. Vad säger du?' },
      success: { to: 'yui', effects: { trust: 1 }, note: 'Hon vänder sig om och ler. Inget さん om dig själv – snyggt.' },
      fail: { to: 'yui', note: 'Presentera dig: はじめまして。テディです。よろしくお願いします。Hon ser lite förvirrad ut, men ler ändå.' },
    },
    yui: {
      type: 'scene',
      scene: 'city-23.webp',
      lines: [
        { who: '👩‍💻 田中ゆい', jp: 'たなか ゆい です。こちらこそ よろしく おねがい します。', sv: 'Jag heter Tanaka Yui. Detsamma, jag ser fram emot det.' },
        'こちらこそ – "detsamma från min sida". Hon säger det med en liten bugning och en blick som dröjer en sekund längre än nödvändigt.',
      ],
      choices: [
        { label: 'Ge henne chokladen direkt', to: 'gift', effects: { trust: 1 } },
        { label: 'Spara chokladen till senare', to: 'country' },
      ],
    },
    gift: {
      type: 'ask',
      scene: 'city-23.webp',
      lines: [
        'Du tar fram asken: "あのう、これ、どうぞ。"',
        { who: '👩‍💻 田中ゆい', jp: 'これ は なん です か。', sv: 'Vad är det här?' },
      ],
      ask: { type: 'item', challenge: 'kaiwa', key: 'omiyage:nandesuka', level: 1, prompt: 'Vad svarar du?' },
      success: { to: 'country', effects: { trust: 1, item: 'chokladask (öppnad)' }, note: 'スウェーデンの お土産 – hon öppnar den direkt och stoppar en bit i munnen. "おいしい！"' },
      fail: { to: 'country', note: 'Land の お土産: スウェーデンのお土産です. Hon tar asken ändå, lite tveksamt.' },
    },
    country: {
      type: 'ask',
      scene: 'city-23.webp',
      lines: [{ who: '👩‍💻 田中ゆい', jp: 'どちら から きました か。', sv: 'Var kommer du ifrån?' }],
      ask: { type: 'item', challenge: 'kaiwa', key: 'hajime:dochirakara', level: 2, prompt: 'Vad frågar hon? Svara! (lyssna)' },
      success: { to: 'team', effects: { trust: 1 }, note: 'スウェーデンから来ました。"Sverige! Jag har alltid velat se norrsken", säger hon.' },
      fail: { to: 'team', note: 'Hon frågade var du kommer ifrån: スウェーデンから来ました (から = från).' },
    },
    team: {
      type: 'ask',
      scene: 'city-23.webp',
      lines: [{ who: '👩‍💻 田中ゆい', jp: 'わたし は エンジニア です。あなた も エンジニア です か。', sv: 'Jag är ingenjör. Är du också ingenjör?' }],
      ask: { type: 'item', challenge: 'kaiwa', key: 'mo:watashimo', level: 2, prompt: 'Du är också ingenjör. Vad svarar du? (lyssna)' },
      success: { to: 'lunch', effects: { trust: 1, flag: 'sameTeam' }, note: 'わたしも – "jag också". Hon drar fram stolen bredvid sin egen. Ni ska jobba i samma team.' },
      fail: { to: 'lunch', note: 'Rätt svar: はい、わたしも エンジニアです。あなた blir わたし när du svarar.' },
    },
    lunch: {
      type: 'ask',
      scene: 'food-19.webp',
      lines: [
        'Lunch i personalmatsalen: ramen för 600 yen. Satō pekar diskret mot en kvinna vid kaffeautomaten. På hennes namnbricka står ジョアン · 三天堂.',
        { who: '🧑‍💼 佐藤さん', jp: 'あの かた は どなた です か。', sv: 'Vem är den där personen?' },
      ],
      effects: { mon: -600 },
      ask: { type: 'item', challenge: 'kaiwa', key: 'hito:joan-donata', level: 1, prompt: 'Satō testar dig. Vem är hon?' },
      success: { to: 'kim', effects: { trust: 1 }, note: '三天堂の社員 – med företagsnamn är det alltid 社員, aldrig 会社員.' },
      fail: { to: 'kim', note: 'ジョアンさんです。三天堂の社員です。Med företagsnamn: 〜の社員.' },
    },
    kim: {
      type: 'ask',
      scene: 'food-19.webp',
      lines: [
        'Yui lutar sig fram och viskar. Vid nästa bord sitter en man med en Samsung-hoodie.',
        { who: '👩‍💻 田中ゆい', jp: 'あの ひと は だれ です か。', sv: 'Vem är den där killen?' },
      ],
      ask: { type: 'item', challenge: 'kaiwa', key: 'hito:kim-dare', level: 2, prompt: 'Det är Kim från Samsung. Vad svarar du? (lyssna)' },
      success: { to: 'note', effects: { trust: 1 }, note: 'キムさんです。SAMSUNGの社員です。Yui fnissar: "スパイ？" (spion?)' },
      fail: { to: 'note', note: 'キムさんです。SAMSUNGの社員です。あの人はだれ är den vardagliga varianten av あの方はどなた.' },
    },
    note: {
      type: 'ask',
      scene: 'anime-27.webp',
      lines: [
        'På eftermiddagen ligger en gul lapp på ditt tangentbord, med en ritad katt i hörnet. Ett tecken saknas – kaffet har runnit över det.',
      ],
      ask: { type: 'item', challenge: 'grammar', key: 'wamo:わたしは エンジニアです。あなたも エンジニアですか。', level: 1, prompt: 'Vilket tecken har kaffet dränkt?' },
      success: { to: 'rain', effects: { trust: 1 }, note: 'も = också. Under katten står: "よろしくね！ ゆい".' },
      fail: { to: 'rain', note: 'Det var も – "också". Under katten står: "よろしくね！ ゆい".' },
    },
    rain: {
      type: 'ask',
      scene: 'people-37.webp',
      lines: [
        'Klockan sex öser regnet ner över Shibuya. Vid dörren står Yui utan jacka och håller upp ett svart paraply som någon har glömt i paraplyställningen. Det är ditt.',
        { who: '👩‍💻 田中ゆい', jp: 'この かさ は だれ の です か。', sv: 'Vems är det här paraplyet?' },
      ],
      ask: { type: 'item', challenge: 'kaiwa', key: 'kore:kasa-watashi', level: 2, prompt: 'Det är ditt paraply. Vad svarar du? (lyssna)' },
      success: { to: 'share', effects: { flag: 'umbrella' }, note: 'わたしのです – "det är mitt". (わたしです hade betytt "det är jag".)' },
      fail: { to: 'wet', note: 'Rätt svar: わたしのです. Yui tror att det är någon annans och ställer tillbaka det.' },
    },
    share: {
      type: 'scene',
      scene: 'people-37.webp',
      lines: ['Hon räcker dig paraplyet. Regnet trummar. Stationen ligger tio minuter bort.'],
      choices: [
        { label: '"いっしょに？" – Föreslå att ni delar det', to: 'evening', effects: { trust: 2 } },
        { label: 'Ge henne paraplyet och spring själv', to: 'evening', effects: { trust: 1 } },
      ],
    },
    wet: {
      type: 'scene',
      scene: 'city-22.webp',
      lines: ['Ni springer båda genom regnet till stationen. Du är genomblöt när du kommer fram.'],
      next: 'evening',
    },
    evening: {
      type: 'branch',
      branches: [
        { if: { trustGte: 8 }, to: 'endIzakaya' },
        { if: { trustGte: 4 }, to: 'endColleague' },
      ],
      next: 'endLost',
    },
    endIzakaya: {
      type: 'end',
      ending: 'izakaya',
      scene: 'food-18.webp',
      title: '🏮 Izakaya med Yui',
      lines: [
        'Vid stationen stannar hon. "ちょっと のみに いきません か？" – ska vi ta en drink?',
        'Det blir en liten izakaya under järnvägsbron: grillspett, kall öl och skratt tills sista tåget går. Hon lär dig säga かんぱい ordentligt. Du lär henne säga "skål".',
        { who: '👩‍💻 田中ゆい', jp: 'これ から おせわ に なります ね、テディ さん。', sv: 'Jag kommer att behöva din hjälp framöver, Teddy.' },
        'Det låter som en artighetsfras. Men hon blinkar när hon säger det.',
      ],
      effects: { mon: -3000 },
    },
    endColleague: {
      type: 'end',
      ending: 'colleague',
      scene: 'city-22.webp',
      title: '🤝 En bra första dag',
      lines: [
        'Vid spärrarna bugar Yui lätt. "また あした！" – vi ses imorgon.',
        'Det gick bra. Inte perfekt – men alla vet vad du heter, var du kommer ifrån och att du har med dig god choklad.',
      ],
    },
    endLost: {
      type: 'end',
      ending: 'lost',
      scene: 'city-22.webp',
      title: '🚕 Vilse i Shinjuku',
      lines: [
        'Du tar fel tåg och kliver av i Shinjuku, mitt i natten, i regnet. Taxin hem kostar mer än lunchen.',
        'På kontoret kallar de dig fortfarande リムさん. Men imorgon är en ny dag – och nu vet du vad du ska säga.',
      ],
      effects: { mon: -4000 },
    },
  },
};
