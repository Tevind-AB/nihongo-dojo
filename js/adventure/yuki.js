// Äventyr: Snökvinnans natt (雪女の夜). För vuxna – sensuellt och antytt, aldrig grafiskt.
// Alla karaktärer är vuxna. Scenbilderna är bara miljöer (inga verkliga personer).
// Övar: priser (8000 – undantaget はっせん), klockan (じゅうじ, ろくじ), relativ tid, hiragana.

export default {
  id: 'yuki',
  title: 'Snökvinnans natt',
  jp: '雪女の夜',
  icon: '雪',
  color: '#9d174d',
  adult: true,
  blurb: 'En snöstorm, ett ensamt värdshus i bergen och en värdinna vars händer är kalla som is. Förstå henne – och natten blir varm.',
  money: '円',
  meter: { icon: '🔥', label: 'Oyukis värme', max: 7 },
  startMon: 20000,
  start: 'storm',
  nodes: {
    storm: {
      type: 'scene',
      scene: 'snow-53.webp',
      lines: [
        'Snön kom utan förvarning. Vägen över passet är borta, vinden river i kläderna och mörkret faller.',
        'Då ser du ett ljus mellan träden: ett gammalt värdshus, halvt begravt i snö, med rök som ringlar ur taket.',
        'Dörren glider upp innan du hinner knacka. En kvinna i vit kimono står i öppningen. Hennes hy är blek som månsken, håret svart som natten, och när hennes fingrar snuddar vid din hand är de kalla som is.',
        { who: '❄️ Oyuki', jp: 'さむい でしょう。どうぞ、はいって。', sv: 'Du måste frysa. Varsågod, kom in.' },
      ],
      next: 'price',
    },
    price: {
      type: 'ask',
      scene: 'snow-60.webp',
      lines: [
        'Värmen från eldstaden slår emot dig. Hon tar din våta rock och låter blicken dröja lite för länge.',
        { who: '❄️ Oyuki', jp: 'いっぱく、はっせん えん です。', sv: 'En natt kostar åttatusen yen.' },
      ],
      ask: { type: 'number', n: 8000, level: 2, unit: '円', prompt: 'Vad kostar en natt? (lyssna)' },
      success: { to: 'tea', effects: { mon: -8000, trust: 1 }, note: 'はっせん = 8000 (inte はちせん). Hon ler när du lägger fram exakt rätt summa – det är länge sedan en gäst lyssnade så noga.' },
      fail: { to: 'tea', effects: { mon: -3000 }, note: 'Hon sa はっせん – 8000. Du räknade fel, och hon får påminna dig. Leendet blir lite svalare.' },
    },
    tea: {
      type: 'ask',
      scene: 'snow-59.webp',
      lines: [
        'Hon häller upp te och sätter sig mittemot dig vid elden, så nära att knäna nästan nuddar. Utanför ylar stormen.',
        { who: '❄️ Oyuki', jp: 'きのう から ゆき が ふって いる の。', sv: 'Det har snöat sedan igår.' },
      ],
      ask: { type: 'item', challenge: 'relative', key: 'day:-1', level: 1, prompt: 'Sedan när har det snöat?' },
      success: { to: 'look', effects: { trust: 1 }, note: 'きのう – igår. "Du förstår mig," säger hon tyst, nästan förvånat.' },
      fail: { to: 'look', note: 'きのう betyder igår. Hon tittar ut i snön, som om du inte var där.' },
    },
    look: {
      type: 'scene',
      scene: 'snow-59.webp',
      lines: ['Elden sprakar. Hon betraktar dig över tekoppens kant, och du märker att hennes te inte ångar – det har frusit till is i koppen.'],
      choices: [
        { label: 'Lägg din hand över hennes för att värma den', to: 'hands', effects: { trust: 1 } },
        { label: '"Ditt te har frusit …"', to: 'noticed' },
        { label: 'Låtsas inte se och prata om vädret', to: 'window' },
      ],
    },
    hands: {
      type: 'scene',
      scene: 'snow-59.webp',
      lines: [
        'Hennes hand är iskall under din. Hon drar den inte undan. I stället vänder hon handflatan uppåt och flätar sakta in sina fingrar i dina.',
        { who: '❄️ Oyuki', jp: 'あたたかい …', sv: 'Så varm …' },
      ],
      next: 'window',
    },
    noticed: {
      type: 'scene',
      scene: 'snow-59.webp',
      lines: ['Hon ställer ifrån sig koppen med ett litet skratt. – Det är kallt här uppe i bergen, säger hon. Men hennes ögon säger att du har sett något du inte borde.'],
      next: 'window',
    },
    window: {
      type: 'ask',
      scene: 'snow-52.webp',
      lines: [
        'Hon reser sig och andas mot det immiga fönstret. Med ett finger skriver hon två tecken i frosten: ゆき.',
        'Det är hennes namn – och ordet för snö. Det sista tecknet glittrar som is.',
      ],
      ask: { type: 'item', challenge: 'hiragana', key: 'き', level: 1, prompt: 'Hur låter det sista tecknet?' },
      success: { to: 'bath', effects: { trust: 1 }, note: 'き = ki. ゆき – Yuki, snö. "O-yuki," säger du, och hon ler som om ingen sagt hennes namn på hundra år.' },
      fail: { to: 'bath', note: 'き läses ki – ゆき, snö. Hon suddar ut namnet med handflatan.' },
    },
    bath: {
      type: 'ask',
      scene: 'snow-61.webp',
      lines: [
        'Hon visar dig till ditt rum. På vägen pekar hon ut mot en stenmur där ångan stiger mot de fallande flingorna – en varm källa under bar himmel.',
        { who: '❄️ Oyuki', jp: 'おふろ は じゅうじ から。', sv: 'Badet är öppet från klockan tio.' },
      ],
      ask: { type: 'item', challenge: 'time', key: 'h10', level: 2, prompt: 'När öppnar badet? (lyssna)' },
      success: { to: 'onsen', effects: { flag: 'rightTime' }, note: 'じゅうじ = klockan tio.' },
      fail: { to: 'lateBath', note: 'Hon sa じゅうじ – klockan tio.' },
    },
    lateBath: {
      type: 'scene',
      scene: 'view-48.webp',
      lines: ['Du somnar på tatamin och vaknar med ett ryck långt efter tio. När du kommer ut till badet är ångan nästan borta och stenarna täckta av rimfrost. Någon har varit här och väntat – det syns på de små fotspåren i snön, som tar slut mitt i ingenting.'],
      effects: { trust: -1 },
      next: 'onsenLate',
    },
    onsenLate: {
      type: 'scene',
      scene: 'snow-52.webp',
      lines: ['Du sjunker ner i det heta vattnet ensam. Efter en lång stund hör du steg i snön. Hon står vid kanten, insvept i en tunn yukata, och ser på dig med svårläst blick.'],
      next: 'join',
    },
    onsen: {
      type: 'scene',
      scene: 'snow-52.webp',
      lines: [
        'Klockan tio. Vattnet är nästan för hett, och snöflingorna fräser när de landar på ytan. Du lutar huvudet mot stenen och blundar.',
        'När du öppnar ögonen står hon vid kanten. Yukatan är tunn som papper, håret utsläppt och tungt av smälta flingor.',
      ],
      next: 'join',
    },
    join: {
      type: 'scene',
      scene: 'snow-57.webp',
      lines: [{ who: '❄️ Oyuki', jp: 'いっしょ に はいって も いい?', sv: 'Får jag komma i tillsammans med dig?' }],
      choices: [
        { label: '"Ja … gärna."', to: 'together', effects: { trust: 2 } },
        { label: 'Vänd bort blicken och svara att du snart är klar', to: 'shy' },
      ],
    },
    shy: {
      type: 'scene',
      scene: 'snow-57.webp',
      lines: ['Hon nickar och sätter sig på kanten med bara fötterna i vattnet. Ni pratar länge om ingenting. När hon till slut går lämnar hon en hårnål av is efter sig på stenen – den smälter inte i värmen.'],
      next: 'dawn',
    },
    together: {
      type: 'scene',
      scene: 'snow-52.webp',
      lines: [
        'Yukatan glider ner över hennes axlar och landar i snön. Hon kliver ner i vattnet, och där hennes hud möter värmen stiger små moln av ånga, som om hon vore gjord av vinter.',
        'Hon glider närmare tills ni sitter axel mot axel. Hennes kind är sval mot din hals. Hennes läppar, när de till slut hittar dina, är kalla – i ett ögonblick – och sedan inte alls.',
        'Snön faller tätare. Du minns att hennes hand vilade mot ditt bröst, precis där hjärtat slog, som om hon lyssnade efter något hon glömt.',
        'Resten av natten blir en virvel av ånga, viskningar och lakan som prasslar i mörkret. Lampan slocknar. Ingen av er tänder den igen.',
      ],
      effects: { flag: 'night' },
      next: 'dawn',
    },
    dawn: {
      type: 'ask',
      scene: 'snow-54.webp',
      lines: [
        'Strax före gryningen vaknar du av att det är kallt i rummet. Hon sitter på knä vid fönstret och tittar ut mot bergen, med ryggen mot dig.',
        { who: '❄️ Oyuki', jp: 'あさ の ろくじ に、わたし は きえる。', sv: 'Klockan sex på morgonen försvinner jag.' },
      ],
      ask: { type: 'item', challenge: 'time', key: 'h6', level: 2, prompt: 'När försvinner hon? (lyssna)' },
      success: { to: 'secret', effects: { trust: 1 }, note: 'ろくじ = klockan sex. Ni har bara en stund kvar.' },
      fail: { to: 'secret', note: 'Hon sa ろくじ – klockan sex. Du tror att du har mer tid än du har.' },
    },
    secret: {
      type: 'scene',
      scene: 'snow-54.webp',
      lines: [
        'Hon berättar det du redan anat. Hon är yuki-onna, snökvinnan. I hundratals år har hon låtit vandrare som gått vilse frysa till is. Men inte dig.',
        'Hon böjer sig fram så nära att hennes andedräkt rimfrostar dina ögonfransar.',
        { who: '❄️ Oyuki', jp: 'だれ に も いわない で。やくそく。', sv: 'Berätta det inte för någon. Lova.' },
      ],
      choices: [
        { label: '"Jag lovar."', to: 'leave', effects: { trust: 1, flag: 'promised' } },
        { label: '"Ingen skulle ändå tro mig."', to: 'leave' },
      ],
    },
    leave: {
      type: 'ask',
      scene: 'snow-55.webp',
      lines: [{ who: '❄️ Oyuki', jp: 'あした、かえる の?', sv: 'Ska du åka hem imorgon?' }],
      ask: { type: 'item', challenge: 'relative', key: 'day:1', level: 2, prompt: 'Vad frågar hon? (lyssna)' },
      success: { to: 'return', effects: { trust: 1 }, note: 'あした – imorgon. Du förstod frågan, och hon ser att du inte vill gå.' },
      fail: { to: 'return', effects: { trust: -1 }, note: 'Hon frågade om du åker hem あした – imorgon. Ditt svar blev fel, och hon drar sig undan en aning.' },
    },
    return: {
      type: 'ask',
      scene: 'snow-55.webp',
      lines: [
        'Himlen ljusnar. Hennes konturer börjar bli genomskinliga, som frost på glas.',
        { who: '❄️ Oyuki', jp: 'いつ また くる?', sv: 'När kommer du tillbaka?' },
        'Du vill svara på japanska, så att hon verkligen förstår.',
      ],
      ask: { type: 'item', challenge: 'relative', key: 'year:1', level: 3, prompt: 'Svara "nästa år" på japanska (romaji eller かな)' },
      success: { to: 'ending', effects: { trust: 1 }, note: 'らいねん – nästa år. "Nästa vinter, då," viskar hon. "Jag väntar."' },
      fail: { to: 'ending', note: 'Nästa år heter らいねん. Hon hinner inte höra hela ditt svar.' },
    },
    ending: {
      type: 'branch',
      branches: [
        { if: { trustGte: 7, flag: 'night' }, to: 'endWarm' },
        { if: { trustGte: 3 }, to: 'endPromise' },
      ],
      next: 'endFrozen',
    },
    endWarm: {
      type: 'end',
      ending: 'warm',
      scene: 'snow-58.webp',
      title: '🔥 En varm vinter',
      lines: [
        'Hon kysser dig en sista gång – och den här gången är hennes läppar varma.',
        'När solen når fönstret är hon borta. På kudden ligger en hårnål av is formad som en snökristall. Den smälter inte, inte ens i din hand.',
        { who: '❄️ Oyuki', jp: 'らいねん の ふゆ に。', sv: 'Till nästa vinter.' },
        'Du vet var vägen över passet går nu. Och du vet att du kommer att gå den igen.',
      ],
      effects: { item: '氷のかんざし' },
    },
    endPromise: {
      type: 'end',
      ending: 'promise',
      scene: 'snow-56.webp',
      title: '❄️ Ett löfte i snön',
      lines: [
        'Hon lägger en sval hand mot din kind, länge, som för att minnas den. Sedan blåser vinden genom rummet och hon är borta.',
        'Värdshuset står kvar, tomt och kallt. Bara dina fotspår leder därifrån – och ett par mindre, som tar slut vid dörren.',
      ],
    },
    endFrozen: {
      type: 'end',
      ending: 'frozen',
      scene: 'view-48.webp',
      title: '🧊 Frusen',
      lines: [
        'Du vaknar i en snödriva vid vägkanten med frost i håret. Inget värdshus. Ingen eld. Bara stormen som har lagt sig.',
        'Du lever – det är mer än de flesta vandrare kan säga efter en natt med yuki-onna. Men du kommer aldrig riktigt att bli varm igen.',
      ],
      effects: { monSet: 0 },
    },
  },
};
