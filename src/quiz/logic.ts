import type { AnswerRec, BoardEntry, GameMeta, PlayerDoc } from './types';

/** Aftellen (3, 2, 1) tussen 'Start' en de eerste vraag. */
export const COUNTDOWN_MS = 3000;
/** Pauze na elke vraag, waarin de speler zijn punten en de oplossing ziet. */
export const PAUSE_MS = 4000;
/** Speling voor netwerkvertraging: een antwoord dat net na de tijd binnenkomt telt nog. */
export const GRACE_MS = 3000;

export const MAX_POINTS = 1000;
export const MIN_POINTS = 500;
export const MAX_QUESTIONS = 30;
export const MAX_PLAYERS = 200;
export const MAX_NAME = 20;
export const TIME_LIMITS = [30, 45, 60, 90, 120];

const CODE_RE = /^\d{6}$/;
const QUESTION_RE = /^[a-z0-9-]{1,40}$/;

export function isCode(code: unknown): code is string {
  return typeof code === 'string' && CODE_RE.test(code);
}

export function makeCode(random: () => number = Math.random): string {
  return String(Math.floor(random() * 1_000_000)).padStart(6, '0');
}

/** Naam opschonen: witruimte samenvoegen en inkorten. Lege string = ongeldig. */
export function cleanName(name: unknown): string {
  if (typeof name !== 'string') return '';
  return name.replace(/\s+/g, ' ').trim().slice(0, MAX_NAME).trim();
}

export function validQuestions(list: unknown): string[] | null {
  if (!Array.isArray(list) || list.length === 0 || list.length > MAX_QUESTIONS) return null;
  if (!list.every((q) => typeof q === 'string' && QUESTION_RE.test(q))) return null;
  if (new Set(list).size !== list.length) return null;
  return list as string[];
}

/** Juist antwoord: 1000 punten bij een onmiddellijk antwoord, lineair dalend tot 500 op het einde van de tijd. */
export function pointsFor(ms: number, limitMs: number): number {
  const frac = Math.min(1, Math.max(0, ms / limitMs));
  return Math.round(MAX_POINTS - (MAX_POINTS - MIN_POINTS) * frac);
}

/** Servertijd waarop de huidige vraag van de speler begon (of zal beginnen). */
export function questionStart(meta: GameMeta, player: PlayerDoc): number | null {
  return player.qStart ?? meta.startedAt;
}

export type AnswerOutcome = { player: PlayerDoc; record: AnswerRec } | { error: 'stale' | 'early' };

/**
 * Verwerkt het antwoord op vraag `index`. De tijd wordt op de server gemeten: de client meldt
 * alleen of de vraag opgelost is. 'stale' = deze vraag is al beantwoord (dubbel verzoek).
 */
export function applyAnswer(meta: GameMeta, player: PlayerDoc, index: number, solved: boolean, now: number): AnswerOutcome {
  if (index !== player.answers.length || index >= meta.questions.length) return { error: 'stale' };
  const start = questionStart(meta, player);
  if (start === null || now < start) return { error: 'early' };
  const limitMs = meta.timeLimit * 1000;
  const elapsed = now - start;
  const ok = solved && elapsed <= limitMs + GRACE_MS;
  const ms = Math.min(elapsed, limitMs);
  const record: AnswerRec = { ok, ms, points: ok ? pointsFor(ms, limitMs) : 0 };
  return {
    record,
    player: { ...player, answers: [...player.answers, record], score: player.score + record.points, qStart: now + PAUSE_MS },
  };
}

/** Klassement: hoogste score eerst; bij gelijke score wie het snelst was. */
export function buildBoard(players: PlayerDoc[], total: number): BoardEntry[] {
  return players
    .map((p) => ({
      id: p.id,
      name: p.name,
      score: p.score,
      answered: p.answers.length,
      correct: p.answers.filter((a) => a.ok).length,
      finished: p.answers.length >= total,
      ms: p.answers.reduce((sum, a) => sum + (a.ok ? a.ms : 0), 0),
    }))
    .sort((a, b) => b.score - a.score || a.ms - b.ms || a.name.localeCompare(b.name, 'nl'));
}

export function rankOf(board: BoardEntry[], id: string): number | null {
  const i = board.findIndex((e) => e.id === id);
  return i < 0 ? null : i + 1;
}
