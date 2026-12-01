import { getStore } from '@netlify/blobs';
import type { Config } from '@netlify/functions';
import {
  applyAnswer,
  buildBoard,
  cleanName,
  COUNTDOWN_MS,
  isCode,
  makeCode,
  MAX_PLAYERS,
  questionStart,
  rankOf,
  TIME_LIMITS,
  validQuestions,
} from '../../src/quiz/logic';
import type { BoardEntry, GameMeta, HostState, PlayerDoc, PlayerState } from '../../src/quiz/types';

/**
 * Quizmodus: één endpoint met een `action` in de body. Per spel één blob met de instellingen en
 * één blob per speler, zodat spelers elkaars gegevens nooit overschrijven.
 */

type Store = ReturnType<typeof getStore>;

const CHUNK = 25;
const MAX_AGE = 24 * 60 * 60 * 1000;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const HEADERS = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' };

const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers: HEADERS });
const fail = (status: number, error: string, message: string) => json({ error, message }, status);
const GONE = () => fail(404, 'gone', 'Deze quiz bestaat niet (meer). Controleer de code.');

const metaKey = (code: string) => `meta/${code}.json`;
const playerPrefix = (code: string) => `players/${code}/`;
const playerKey = (code: string, pid: string) => `${playerPrefix(code)}${pid}.json`;

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

async function listKeys(store: Store, prefix: string): Promise<string[]> {
  const keys: string[] = [];
  for await (const page of store.list({ prefix, paginate: true })) {
    for (const blob of page.blobs) keys.push(blob.key);
  }
  return keys;
}

async function loadPlayers(store: Store, code: string): Promise<Array<{ key: string; doc: PlayerDoc }>> {
  const keys = await listKeys(store, playerPrefix(code));
  const out: Array<{ key: string; doc: PlayerDoc }> = [];
  for (let i = 0; i < keys.length; i += CHUNK) {
    const slice = keys.slice(i, i + CHUNK);
    const docs = await Promise.all(slice.map((k) => store.get(k, { type: 'json' }) as Promise<PlayerDoc | null>));
    docs.forEach((doc, j) => {
      if (doc) out.push({ key: slice[j], doc });
    });
  }
  return out;
}

async function loadBoard(store: Store, meta: GameMeta): Promise<BoardEntry[]> {
  const players = await loadPlayers(store, meta.code);
  return buildBoard(players.map((p) => p.doc), meta.questions.length);
}

async function removeGame(store: Store, code: string): Promise<void> {
  const keys = await listKeys(store, playerPrefix(code));
  for (let i = 0; i < keys.length; i += CHUNK) await Promise.all(keys.slice(i, i + CHUNK).map((k) => store.delete(k)));
  await store.delete(metaKey(code));
}

/** Spellen ouder dan een dag opruimen (bij het aanmaken van een nieuw spel). */
async function cleanup(store: Store, now: number): Promise<void> {
  try {
    for (const key of await listKeys(store, 'meta/')) {
      const meta = (await store.get(key, { type: 'json' })) as GameMeta | null;
      if (meta && now - meta.createdAt > MAX_AGE) await removeGame(store, meta.code);
    }
  } catch {
    /* opruimen mag het aanmaken niet blokkeren */
  }
}

function playerState(meta: GameMeta, player: PlayerDoc, now: number, board: BoardEntry[] | null, players: number): PlayerState {
  const start = questionStart(meta, player);
  const finished = player.answers.length >= meta.questions.length;
  return {
    status: meta.status,
    id: player.id,
    name: player.name,
    questions: meta.questions,
    timeLimit: meta.timeLimit,
    index: player.answers.length,
    score: player.score,
    startsInMs: meta.status === 'running' && start !== null && !finished ? start - now : null,
    players,
    rank: board ? rankOf(board, player.id) : null,
    board: board && (finished || meta.status === 'ended') ? board : null,
  };
}

function hostState(meta: GameMeta, board: BoardEntry[], now: number): HostState {
  return {
    code: meta.code,
    status: meta.status,
    questions: meta.questions,
    timeLimit: meta.timeLimit,
    startsInMs: meta.status === 'running' && meta.startedAt !== null ? meta.startedAt - now : null,
    board,
  };
}

export default async (req: Request): Promise<Response> => {
  if (req.method !== 'POST') return new Response('Method Not Allowed', { status: 405, headers: { Allow: 'POST' } });

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return fail(400, 'bad', 'Ongeldig verzoek.');
  }
  if (!body || typeof body !== 'object') return fail(400, 'bad', 'Ongeldig verzoek.');

  const now = Date.now();
  const store = getStore({ name: 'quiz', consistency: 'strong' });
  const action = body.action;

  if (action === 'create') {
    const password = process.env.STATS_PASSWORD;
    if (!password) return fail(503, 'config', 'STATS_PASSWORD is niet ingesteld als omgevingsvariabele op Netlify.');
    if (typeof body.password !== 'string' || !timingSafeEqual(body.password, password)) return fail(401, 'auth', 'Verkeerd wachtwoord.');
    const questions = validQuestions(body.questions);
    if (!questions) return fail(400, 'bad', 'Kies minstens één vraag.');
    const timeLimit = TIME_LIMITS.includes(body.timeLimit as number) ? (body.timeLimit as number) : 60;
    await cleanup(store, now);
    for (let attempt = 0; attempt < 10; attempt++) {
      const code = makeCode();
      if (await store.get(metaKey(code))) continue;
      const meta: GameMeta = { code, hostToken: crypto.randomUUID(), questions, timeLimit, status: 'lobby', createdAt: now, startedAt: null, endedAt: null };
      await store.setJSON(metaKey(code), meta);
      return json({ code, hostToken: meta.hostToken });
    }
    return fail(503, 'busy', 'Kon geen vrije code vinden. Probeer opnieuw.');
  }

  // Alle andere acties horen bij een bestaand spel.
  if (!isCode(body.code)) return fail(400, 'code', 'De code bestaat uit zes cijfers.');
  const code = body.code;
  const meta = (await store.get(metaKey(code), { type: 'json' })) as GameMeta | null;
  if (!meta) return GONE();

  if (action === 'host' || action === 'start' || action === 'end' || action === 'kick') {
    if (typeof body.hostToken !== 'string' || !timingSafeEqual(body.hostToken, meta.hostToken)) return fail(401, 'auth', 'Geen toegang tot deze quiz.');
    if (action === 'start' && meta.status === 'lobby') {
      meta.status = 'running';
      meta.startedAt = now + COUNTDOWN_MS;
      await store.setJSON(metaKey(code), meta);
    }
    if (action === 'end' && meta.status !== 'ended') {
      meta.status = 'ended';
      meta.endedAt = now;
      await store.setJSON(metaKey(code), meta);
    }
    const players = await loadPlayers(store, code);
    if (action === 'kick') {
      const target = players.find((p) => p.doc.id === body.id);
      if (target) {
        await store.delete(target.key);
        players.splice(players.indexOf(target), 1);
      }
    }
    return json(hostState(meta, buildBoard(players.map((p) => p.doc), meta.questions.length), now));
  }

  if (action === 'join') {
    if (meta.status === 'ended') return fail(409, 'ended', 'Deze quiz is al afgelopen.');
    const name = cleanName(body.name);
    if (!name) return fail(400, 'name', 'Vul een naam in.');
    const players = await loadPlayers(store, code);
    if (players.length >= MAX_PLAYERS) return fail(409, 'full', 'Deze quiz zit vol.');
    if (players.some((p) => p.doc.name.toLowerCase() === name.toLowerCase())) return fail(409, 'name', 'Deze naam is al gekozen. Neem een andere.');
    const pid = crypto.randomUUID();
    const player: PlayerDoc = {
      id: crypto.randomUUID().slice(0, 8),
      name,
      joinedAt: now,
      // Wie instapt terwijl de quiz al loopt, begint na zijn eigen aftelling.
      qStart: meta.status === 'running' ? Math.max(now + COUNTDOWN_MS, meta.startedAt ?? 0) : null,
      answers: [],
      score: 0,
    };
    await store.setJSON(playerKey(code, pid), player);
    return json({ pid, state: playerState(meta, player, now, null, players.length + 1) });
  }

  if (action === 'state' || action === 'answer') {
    if (typeof body.pid !== 'string' || !UUID_RE.test(body.pid)) return fail(400, 'bad', 'Ongeldig verzoek.');
    const key = playerKey(code, body.pid.toLowerCase());
    let player = (await store.get(key, { type: 'json' })) as PlayerDoc | null;
    if (!player) return fail(404, 'gone', 'Je doet niet (meer) mee aan deze quiz.');

    let result: PlayerState['result'] = null;
    if (action === 'answer' && meta.status === 'running') {
      const outcome = applyAnswer(meta, player, Number(body.index), body.solved === true, now);
      if ('player' in outcome) {
        player = outcome.player;
        await store.setJSON(key, player);
        result = { ok: outcome.record.ok, points: outcome.record.points };
      }
    }

    const finished = player.answers.length >= meta.questions.length;
    // Het klassement kost een blob per speler: enkel ophalen als het getoond wordt.
    if (action === 'answer' || finished || meta.status === 'ended') {
      const board = await loadBoard(store, meta);
      return json({ ...playerState(meta, player, now, board, board.length), result });
    }
    const count = meta.status === 'lobby' ? (await listKeys(store, playerPrefix(code))).length : 0;
    return json({ ...playerState(meta, player, now, null, count), result });
  }

  return fail(400, 'bad', 'Onbekende actie.');
};

export const config: Config = { path: '/api/quiz' };
