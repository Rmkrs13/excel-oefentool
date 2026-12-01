import type { HostState, PlayerState, QuizErrorBody } from './types';

export class QuizError extends Error {
  code: string;
  constructor(code: string, message: string) {
    super(message);
    this.code = code;
  }
}

async function call<T>(action: string, body: Record<string, unknown>): Promise<T> {
  let res: Response;
  try {
    res = await fetch('/api/quiz', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, ...body }),
      cache: 'no-store',
    });
  } catch {
    throw new QuizError('network', 'Geen verbinding met de server.');
  }
  let data: unknown = null;
  try {
    data = await res.json();
  } catch {
    /* geen JSON: hieronder afgehandeld */
  }
  if (!res.ok || data === null) {
    const err = data as QuizErrorBody | null;
    throw new QuizError(err?.error ?? 'server', err?.message ?? 'De quizserver is niet bereikbaar.');
  }
  return data as T;
}

export const quizApi = {
  create: (password: string, questions: string[], timeLimit: number) => call<{ code: string; hostToken: string }>('create', { password, questions, timeLimit }),
  host: (code: string, hostToken: string) => call<HostState>('host', { code, hostToken }),
  start: (code: string, hostToken: string) => call<HostState>('start', { code, hostToken }),
  end: (code: string, hostToken: string) => call<HostState>('end', { code, hostToken }),
  kick: (code: string, hostToken: string, id: string) => call<HostState>('kick', { code, hostToken, id }),
  join: (code: string, name: string) => call<{ pid: string; state: PlayerState }>('join', { code, name }),
  state: (code: string, pid: string) => call<PlayerState>('state', { code, pid }),
  answer: (code: string, pid: string, index: number, solved: boolean) => call<PlayerState>('answer', { code, pid, index, solved }),
};

/** Bewaart een kleine sessie in localStorage, zodat herladen het spel niet verliest. */
export function sessionStore<T>(key: string) {
  return {
    load(): T | null {
      try {
        const raw = localStorage.getItem(key);
        return raw ? (JSON.parse(raw) as T) : null;
      } catch {
        return null;
      }
    },
    save(value: T | null) {
      try {
        if (value) localStorage.setItem(key, JSON.stringify(value));
        else localStorage.removeItem(key);
      } catch {
        /* negeren */
      }
    },
  };
}
