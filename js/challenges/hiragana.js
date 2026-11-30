import { makeKanaChallenge } from './kana/kana-challenge.js';

export default makeKanaChallenge({
  id: 'hiragana',
  script: 'hira',
  title: 'Hiragana',
  subtitle: 'ひらがな',
  icon: 'あ',
  color: '#e8577a',
  description: 'Grundalfabetet för japanska ord och grammatik. Börja med de 46 grundtecknen.',
  groups: ['basic', 'dakuten', 'yoon'],
});
