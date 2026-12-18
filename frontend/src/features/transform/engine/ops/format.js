/**
 * Letter-case operations. All of them understand non-English letters.
 */
const CATEGORY = 'Wielkość liter';

const WORD_FIRST_LETTER_RE = /(?<![\p{L}\p{N}_'’])\p{L}/gu;
// Start of text, after sentence punctuation, or after an empty line.
const SENTENCE_START_RE = /(^|[.!?…]["'”’)\]]*\s+|(?<!\n)\n[ \t]*\n\s*)(["'„“‘([]*)(\p{L})/gu;

const uppercase = {
  name: 'uppercase',
  label: 'WIELKIE LITERY',
  category: CATEGORY,
  description: 'ZAMIENIA WSZYSTKIE LITERY NA WIELKIE.',
  keywords: ['capitals', 'caps', 'upper', 'capital letters'],
  parameters: [],
  example: { input: 'Witaj Świecie, zażółć gęślą' },
  run: (text) => text.toUpperCase(),
};

const lowercase = {
  name: 'lowercase',
  label: 'MAŁE LITERY',
  category: CATEGORY,
  description: 'zamienia wszystkie litery na małe.',
  keywords: ['small letters', 'lower', 'no caps'],
  parameters: [],
  example: { input: 'Witaj Świecie, ZAŻÓŁĆ GĘŚLĄ' },
  run: (text) => text.toLowerCase(),
};

const titleCase = {
  name: 'title_case',
  label: 'Każde Słowo Wielką',
  category: CATEGORY,
  description: 'Zaczyna Każde Słowo Wielką Literą.',
  keywords: ['capitalize words', 'headline', 'names', 'proper case'],
  parameters: [
    {
      name: 'lowercase_rest',
      type: 'boolean',
      default: true,
      description: 'Pozostałe litery zamień na małe (wyłącz, aby NASA zostało NASA)',
    },
  ],
  example: { input: "szybki brązowy lis nie łapie żółwia" },
  run: (text, p) =>
    (p.lowercase_rest ? text.toLowerCase() : text).replace(WORD_FIRST_LETTER_RE, (ch) => ch.toUpperCase()),
};

const sentenceCase = {
  name: 'sentence_case',
  label: 'JAK W ZDANIU',
  category: CATEGORY,
  description: 'Zaczyna każde zdanie wielką literą.',
  keywords: ['capitalize sentences', 'fix caps lock', 'normal case'],
  parameters: [
    {
      name: 'lowercase_rest',
      type: 'boolean',
      default: true,
      description: 'Pozostałe litery zamień na małe (wyłącz, aby zachować nazwy własne i skróty)',
    },
  ],
  example: { input: 'WITAJ ŚWIECIE. żółw też tu jest! czy to działa?' },
  run: (text, p) =>
    (p.lowercase_rest ? text.toLowerCase() : text).replace(
      SENTENCE_START_RE,
      (_, before, opening, letter) => `${before}${opening}${letter.toUpperCase()}`
    ),
};

export const FORMAT_OPERATIONS = [uppercase, lowercase, titleCase, sentenceCase];
