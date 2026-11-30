import { makeKanaChallenge } from './kana/kana-challenge.js';

export default makeKanaChallenge({
  id: 'katakana',
  script: 'kata',
  title: 'Katakana',
  subtitle: 'カタカナ',
  icon: 'ア',
  color: '#8b5cf6',
  description: 'Skriftsystemet för lånord och namn. Inkluderar utökade ljud som ファ och ティ.',
  groups: ['basic', 'dakuten', 'yoon', 'ext'],
});
