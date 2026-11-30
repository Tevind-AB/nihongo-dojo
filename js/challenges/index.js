// Registret över alla utmaningar. Ny utmaning = ny fil + en rad här.

import hiragana from './hiragana.js';
import katakana from './katakana.js';
import numbers from './numbers/numbers.js';
import time from './time/time.js';
import vocab from './vocab/vocab.js';
import relative from './relative/relative.js';
import grammar from './grammar/grammar.js';
import kaiwa from './kaiwa/kaiwa.js';
import { CORE_ACHIEVEMENTS } from '../engine/achievements.js';
import { PLAN_ACHIEVEMENTS } from '../engine/plan.js';
import { ADVENTURE_ACHIEVEMENTS } from '../adventure/index.js';

export const CHALLENGES = [hiragana, katakana, numbers, time, relative, vocab, grammar, kaiwa];

export const getChallenge = (id) => CHALLENGES.find((c) => c.id === id);

export const allAchievements = () => [...CORE_ACHIEVEMENTS, ...PLAN_ACHIEVEMENTS, ...ADVENTURE_ACHIEVEMENTS, ...CHALLENGES.flatMap((c) => c.achievements ?? [])];
