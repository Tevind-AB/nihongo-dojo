// Boss-strid: en kedja av japanska monster. Rätt svar gör skada (snabbt och kombos gör mer),
// fel svar låter bossen slå tillbaka. När bossen är nästan besegrad blir den rasande och
// man får bara några sekunder per fråga. Ren logik – inget DOM här, så den går att testa.

export const BOSSES = [
  { id: 'kappa', name: 'Kappa', jp: '河童', icon: '🐸', taunt: 'Kappa vill brottas!' },
  { id: 'kitsune', name: 'Kitsune', jp: '狐', icon: '🦊', taunt: 'Kitsune försöker lura dig …' },
  { id: 'tengu', name: 'Tengu', jp: '天狗', icon: '👺', taunt: 'Tengu svävar ner från berget!' },
  { id: 'yurei', name: 'Yūrei', jp: '幽霊', icon: '👻', taunt: 'Det blir kallt i rummet …' },
  { id: 'oni', name: 'Oni', jp: '鬼', icon: '👹', taunt: 'Oni höjer sin järnklubba!' },
  { id: 'ryu', name: 'Ryū', jp: '竜', icon: '🐉', taunt: 'Draken vaknar!' },
];

export const PLAYER_HP = 5;
const BASE_HP = 100;
const HP_GROWTH = 30; // per besegrad boss
const RAGE_AT = 0.35; // andel kvar när bossen blir rasande
const DEFEAT_BONUS = 300;

export class BossFight {
  constructor() {
    this.stage = 0; // antal besegrade
    this.spawn();
  }

  spawn() {
    const base = BOSSES[this.stage % BOSSES.length];
    const round = Math.floor(this.stage / BOSSES.length); // efter draken börjar kedjan om, starkare
    this.boss = { ...base, title: round ? `${base.name} ${'+'.repeat(round)}` : base.name };
    this.maxHp = BASE_HP + this.stage * HP_GROWTH;
    this.hp = this.maxHp;
  }

  get enraged() {
    return this.hp > 0 && this.hp <= this.maxHp * RAGE_AT;
  }

  /** Sekunder man har på sig när bossen är rasande (annars ingen gräns). */
  timeLimit(inputType) {
    if (!this.enraged) return null;
    return inputType === 'text' ? 12_000 : 7_000;
  }

  /**
   * Rätt svar. speed: 0–1 (1 = blixtsnabbt), multiplier: kombon från sessionen.
   * Returnerar { damage, crit, defeated, bonus, next }.
   */
  hit({ speed = 0, multiplier = 1 } = {}) {
    const crit = multiplier >= 2 || speed >= 0.75;
    let damage = Math.round((18 + 12 * speed) * multiplier * (crit ? 1.5 : 1));
    damage = Math.max(1, Math.min(damage, this.hp));
    this.hp -= damage;
    if (this.hp > 0) return { damage, crit, defeated: false, bonus: 0, next: null };
    const defeated = this.boss;
    const bonus = DEFEAT_BONUS * (this.stage + 1);
    this.stage++;
    this.spawn();
    return { damage, crit, defeated, bonus, next: this.boss };
  }

  /** Fel svar eller för långsamt: bossen slår. Rasande boss slår hårdare men aldrig mer än 2. */
  strike() {
    return { damage: this.enraged ? 2 : 1 };
  }
}
