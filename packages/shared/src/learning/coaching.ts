import { CATEGORY_INFO, type LearningCategory } from './taxonomy.js';

// Only authored questions reach the system prompt. Never interpolate a learner's goal.
const questions = {
  articles: [
    'Tell me about a café you like. What makes the place special?',
    'You get to open a bookshop anywhere in the world. What does the shop look like, and who comes in?',
  ],
  prepositions: [
    'I’m free this weekend. Where and when should we meet?',
    'You’re moving abroad for a year. What are you looking forward to, and what are you worried about?',
  ],
  verb_tenses: [
    'What were you doing when you last got a surprise call?',
    'Think of a plan that fell through. What had you arranged, and what happened instead?',
  ],
  subject_verb_agreement: [
    'What does your best friend do on Sundays? What do you two usually do together?',
    'How does each person on a good team contribute when deadlines get tight?',
  ],
  conditionals: [
    'Imagine you had a free train ticket. Where would you go?',
    'You turned down a job abroad last year. How might your life be different now if you’d taken it?',
  ],
  word_order: [
    'What do you usually do first in the morning?',
    'How often do you genuinely switch off after work, and what usually gets in the way?',
  ],
  sentence_structure: [
    'Tell me about something you enjoy doing and why you like it.',
    'What’s a decision you stand by even though it cost you something?',
  ],
  comparatives: [
    'Which is better for a holiday, the beach or the mountains? Why?',
    'How does the pressure of working for yourself compare with working for a large company?',
  ],
  passive_voice: [
    'How is your favourite local dish made?',
    'Imagine a public project has been cancelled. What should have been done differently?',
  ],
  modal_verbs: [
    'I can’t find my keys anywhere. Where do you think they might be?',
    'A friend missed a flight despite arriving early. What might have happened?',
  ],
  relative_clauses: [
    'Can you describe someone who makes you laugh?',
    'Tell me about a place you’d recommend to someone who hates crowds.',
  ],
  reported_speech: [
    'What did a friend tell you the last time you spoke?',
    'What’s a piece of advice someone gave you that you initially ignored?',
  ],
  inversion: [
    'Tell me about a time you only understood something much later.',
    'When did you finally realise a plan was falling apart? Start with “Only then” if you like.',
  ],
  cleft_sentences: [
    'What did you enjoy most about your last trip?',
    'Think of a disagreement. What was it that really bothered you?',
  ],
  participle_clauses: [
    'What did you notice as you walked into a new place?',
    'Picture yourself arriving late at a tense meeting. Set the scene for me in one sentence.',
  ],
} satisfies Partial<Record<LearningCategory, readonly [string, string]>>;

export function hasCoachingQuestion(category: LearningCategory): boolean {
  return Object.hasOwn(questions, category);
}

export function coachingQuestion(focus: string, advanced: boolean) {
  const category = (Object.keys(questions) as (keyof typeof questions)[]).find(
    (key) => CATEGORY_INFO[key].label === focus,
  );
  return category ? questions[category][advanced ? 1 : 0] : undefined;
}
