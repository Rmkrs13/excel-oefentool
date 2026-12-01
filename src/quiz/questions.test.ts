import { describe, expect, it } from 'vitest';
import { QUIZ_QUESTIONS, QUIZ_STEP } from './questions';
import { solve } from '../exercises/exercises.test';
import { validQuestions } from './logic';

describe('quizvragen', () => {
  it('hebben unieke, geldige ids', () => {
    const ids = QUIZ_QUESTIONS.map((q) => q.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(validQuestions(ids)).toEqual(ids);
  });

  for (const q of QUIZ_QUESTIONS) {
    it(`${q.id}: leeg is niet juist, de modeloplossing wel`, () => {
      expect(q.exercise.ephemeral).toBe(true);
      expect(q.exercise.steps.map((s) => s.id)).toEqual([QUIZ_STEP]);
      const empty = solve(q.exercise, {}, [])[0].r;
      expect(empty.ok).toBe(false);
      expect(empty.touched).toBe(false);
      const solved = solve(q.exercise, { [q.answerCell]: { raw: q.solution } }, [])[0].r;
      expect(solved.results.filter((r) => !r.ok).map((r) => r.message)).toEqual([]);
    });
  }

  it('aanvaardt geen getypt antwoord zonder formule', () => {
    const som = QUIZ_QUESTIONS.find((q) => q.id === 'l1-som')!;
    expect(solve(som.exercise, { B7: { raw: '55' } }, [])[0].r.ok).toBe(false);
    const links = QUIZ_QUESTIONS.find((q) => q.id === 'l3-links')!;
    expect(solve(links.exercise, { B2: { raw: 'Pee' } }, [])[0].r.ok).toBe(false);
  });
});
