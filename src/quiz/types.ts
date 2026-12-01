/** Gedeelde types voor de quizmodus (client en Netlify Function). */

export type GameStatus = 'lobby' | 'running' | 'ended';

/** Eén spel, bewaard als blob `meta/<code>.json`. */
export interface GameMeta {
  code: string;
  /** Geheim van de leerkracht: nodig om te starten, te stoppen en spelers te verwijderen. */
  hostToken: string;
  /** Ids van de quizvragen, in speelvolgorde. */
  questions: string[];
  /** Tijd per vraag in seconden. */
  timeLimit: number;
  status: GameStatus;
  createdAt: number;
  /** Servertijd waarop de eerste vraag begint (na het aftellen). */
  startedAt: number | null;
  endedAt: number | null;
}

export interface AnswerRec {
  ok: boolean;
  /** Tijd over de vraag in ms (servertijd). */
  ms: number;
  points: number;
}

/** Eén speler, bewaard als blob `players/<code>/<pid>.json`; pid is het geheim van de speler. */
export interface PlayerDoc {
  /** Publiek id (voor het klassement en om te verwijderen). */
  id: string;
  name: string;
  joinedAt: number;
  /** Servertijd waarop de huidige vraag begon; null = bij de start van het spel. */
  qStart: number | null;
  answers: AnswerRec[];
  score: number;
}

export interface BoardEntry {
  id: string;
  name: string;
  score: number;
  answered: number;
  correct: number;
  finished: boolean;
  /** Totale tijd over de juist opgeloste vragen. */
  ms: number;
}

/** Wat een speler van het spel te zien krijgt. */
export interface PlayerState {
  status: GameStatus;
  id: string;
  name: string;
  questions: string[];
  timeLimit: number;
  /** Index van de vraag waar de speler aan toe is (= aantal beantwoorde vragen). */
  index: number;
  score: number;
  /** Over hoeveel ms de huidige vraag begint; negatief = al bezig. Null in de lobby. */
  startsInMs: number | null;
  players: number;
  rank: number | null;
  /** Klassement: enkel als de speler klaar is of de quiz afgelopen is. */
  board: BoardEntry[] | null;
  /** Resultaat van het zonet ingestuurde antwoord. */
  result?: { ok: boolean; points: number } | null;
}

export interface HostState {
  code: string;
  status: GameStatus;
  questions: string[];
  timeLimit: number;
  startsInMs: number | null;
  board: BoardEntry[];
}

export interface QuizErrorBody {
  error: string;
  message: string;
}
