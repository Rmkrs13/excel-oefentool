import { describe, expect, it } from 'vitest';
import { applyAnswer, buildBoard, cleanName, GRACE_MS, isCode, makeCode, PAUSE_MS, pointsFor, rankOf, validQuestions } from './logic';
import type { GameMeta, PlayerDoc } from './types';

const meta: GameMeta = {
  code: '123456',
  hostToken: 'h',
  questions: ['a', 'b'],
  timeLimit: 60,
  status: 'running',
  createdAt: 0,
  startedAt: 1000,
  endedAt: null,
};
const player = (over: Partial<PlayerDoc> = {}): PlayerDoc => ({ id: 'p1', name: 'Emma', joinedAt: 0, qStart: null, answers: [], score: 0, ...over });

describe('quizlogica', () => {
  it('maakt codes van zes cijfers', () => {
    expect(makeCode(() => 0)).toBe('000000');
    expect(makeCode(() => 0.999999)).toBe('999999');
    expect(isCode(makeCode())).toBe(true);
    expect(isCode('12345')).toBe(false);
    expect(isCode(123456)).toBe(false);
  });

  it('schoont namen op', () => {
    expect(cleanName('  Emma   P. ')).toBe('Emma P.');
    expect(cleanName('   ')).toBe('');
    expect(cleanName(5)).toBe('');
    expect(cleanName('x'.repeat(50))).toHaveLength(20);
  });

  it('valideert de vragenlijst', () => {
    expect(validQuestions(['l1-som', 'l2-als'])).toEqual(['l1-som', 'l2-als']);
    expect(validQuestions([])).toBeNull();
    expect(validQuestions(['a', 'a'])).toBeNull();
    expect(validQuestions(['../x'])).toBeNull();
    expect(validQuestions('a')).toBeNull();
  });

  it('geeft meer punten voor een sneller antwoord', () => {
    expect(pointsFor(0, 60000)).toBe(1000);
    expect(pointsFor(30000, 60000)).toBe(750);
    expect(pointsFor(60000, 60000)).toBe(500);
    expect(pointsFor(90000, 60000)).toBe(500);
  });

  it('meet de tijd vanaf de start van het spel en daarna vanaf de vorige vraag', () => {
    const first = applyAnswer(meta, player(), 0, true, 1000 + 30000);
    if ('error' in first) throw new Error(first.error);
    expect(first.record).toEqual({ ok: true, ms: 30000, points: 750 });
    expect(first.player.qStart).toBe(31000 + PAUSE_MS);

    const second = applyAnswer(meta, first.player, 1, true, first.player.qStart! + 6000);
    if ('error' in second) throw new Error(second.error);
    expect(second.record.points).toBe(950);
    expect(second.player.score).toBe(1700);
  });

  it('geeft geen punten bij overslaan of te laat', () => {
    const skipped = applyAnswer(meta, player(), 0, false, 5000);
    expect('record' in skipped && skipped.record.points).toBe(0);
    const late = applyAnswer(meta, player(), 0, true, 1000 + 60000 + GRACE_MS + 1);
    expect('record' in late && late.record.ok).toBe(false);
    const justInTime = applyAnswer(meta, player(), 0, true, 1000 + 60000 + GRACE_MS);
    expect('record' in justInTime && justInTime.record.points).toBe(500);
  });

  it('weigert dubbele en te vroege antwoorden', () => {
    expect(applyAnswer(meta, player(), 1, true, 5000)).toEqual({ error: 'stale' });
    expect(applyAnswer(meta, player(), 0, true, 500)).toEqual({ error: 'early' });
    const done = player({ answers: [{ ok: true, ms: 1, points: 1000 }, { ok: true, ms: 1, points: 1000 }] });
    expect(applyAnswer(meta, done, 2, true, 5000)).toEqual({ error: 'stale' });
  });

  it('sorteert het klassement op score en daarna op tijd', () => {
    const a = player({ id: 'a', name: 'A', score: 900, answers: [{ ok: true, ms: 12000, points: 900 }] });
    const b = player({ id: 'b', name: 'B', score: 900, answers: [{ ok: true, ms: 8000, points: 900 }] });
    const c = player({ id: 'c', name: 'C', score: 1900, answers: [{ ok: true, ms: 5000, points: 950 }, { ok: true, ms: 5000, points: 950 }] });
    const board = buildBoard([a, b, c], 2);
    expect(board.map((e) => e.id)).toEqual(['c', 'b', 'a']);
    expect(board[0].finished).toBe(true);
    expect(board[1].finished).toBe(false);
    expect(rankOf(board, 'a')).toBe(3);
    expect(rankOf(board, 'x')).toBeNull();
  });
});
