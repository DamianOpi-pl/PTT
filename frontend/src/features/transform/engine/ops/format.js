/**
 * Letter-case operations. All of them understand non-English letters.
 */
const CATEGORY = 'Format';

const WORD_FIRST_LETTER_RE = /(?<![\p{L}\p{N}_'’])\p{L}/gu;
// Start of text, after sentence punctuation, or after an empty line.
const SENTENCE_START_RE = /(^|[.!?…]["'”’)\]]*\s+|(?<!\n)\n[ \t]*\n\s*)(["'„“‘([]*)(\p{L})/gu;

const uppercase = {
  name: 'uppercase',
  label: 'UPPERCASE',
  category: CATEGORY,
  description: 'CHANGES ALL LETTERS TO CAPITALS.',
  keywords: ['capitals', 'caps', 'upper', 'capital letters'],
  parameters: [],
  example: { input: 'Hello World, zażółć gęślą' },
  run: (text) => text.toUpperCase(),
};

const lowercase = {
  name: 'lowercase',
  label: 'LOWERCASE',
  category: CATEGORY,
  description: 'changes all letters to small letters.',
  keywords: ['small letters', 'lower', 'no caps'],
  parameters: [],
  example: { input: 'Hello World, ZAŻÓŁĆ GĘŚLĄ' },
  run: (text) => text.toLowerCase(),
};

const titleCase = {
  name: 'title_case',
  label: 'TITLE CASE',
  category: CATEGORY,
  description: 'Starts Every Word With A Capital Letter.',
  keywords: ['capitalize words', 'headline', 'names', 'proper case'],
  parameters: [
    {
      name: 'lowercase_rest',
      type: 'boolean',
      default: true,
      description: 'Make the other letters small (turn off to keep NASA as NASA)',
    },
  ],
  example: { input: "the quick brown fox doesn't łapie żółwia" },
  run: (text, p) =>
    (p.lowercase_rest ? text.toLowerCase() : text).replace(WORD_FIRST_LETTER_RE, (ch) => ch.toUpperCase()),
};

const sentenceCase = {
  name: 'sentence_case',
  label: 'SENTENCE CASE',
  category: CATEGORY,
  description: 'Starts every sentence with a capital letter.',
  keywords: ['capitalize sentences', 'fix caps lock', 'normal case'],
  parameters: [
    {
      name: 'lowercase_rest',
      type: 'boolean',
      default: true,
      description: 'Make the other letters small (turn off to keep names and acronyms)',
    },
  ],
  example: { input: 'HELLO WORLD. żółw też tu jest! is it working?' },
  run: (text, p) =>
    (p.lowercase_rest ? text.toLowerCase() : text).replace(
      SENTENCE_START_RE,
      (_, before, opening, letter) => `${before}${opening}${letter.toUpperCase()}`
    ),
};

export const FORMAT_OPERATIONS = [uppercase, lowercase, titleCase, sentenceCase];
