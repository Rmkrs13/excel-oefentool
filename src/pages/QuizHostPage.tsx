import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { LESSONS } from '../exercises';
import { quizApi, QuizError, sessionStore } from '../quiz/api';
import { MAX_QUESTIONS, TIME_LIMITS } from '../quiz/logic';
import { QUIZ_QUESTIONS } from '../quiz/questions';
import { Board, Podium } from '../quiz/Board';
import type { BoardEntry, HostState } from '../quiz/types';

interface HostSession {
  code: string;
  hostToken: string;
}

const hostSession = sessionStore<HostSession>('excel-oefen:v1:quiz-host');
/** Hetzelfde wachtwoord (en dezelfde opslag) als de statistiekpagina. */
const KEY_STORAGE = 'excel-oefen:v1:stats-key';
const POLL = 2000;

function loadKey(): string {
  try {
    return localStorage.getItem(KEY_STORAGE) ?? '';
  } catch {
    return '';
  }
}
function saveKey(key: string) {
  try {
    localStorage.setItem(KEY_STORAGE, key);
  } catch {
    /* negeren */
  }
}

function shuffled<T>(list: T[]): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** Leerkrachtscherm van de quiz: vragen kiezen, code tonen, starten en het klassement volgen. */
export function QuizHostPage() {
  const [sess, setSess] = useState<HostSession | null>(() => hostSession.load());
  const [state, setState] = useState<HostState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmEnd, setConfirmEnd] = useState(false);

  const close = useCallback((message: string | null = null) => {
    hostSession.save(null);
    setSess(null);
    setState(null);
    setConfirmEnd(false);
    setError(message);
  }, []);

  const run = useCallback(
    async (fn: () => Promise<HostState>) => {
      try {
        setState(await fn());
        setError(null);
      } catch (e) {
        if (e instanceof QuizError && (e.code === 'gone' || e.code === 'auth')) close(e.message);
        else if (e instanceof QuizError && e.code !== 'network') setError(e.message);
      }
    },
    [close],
  );

  const status = state?.status;
  useEffect(() => {
    if (!sess) return;
    void run(() => quizApi.host(sess.code, sess.hostToken));
    if (status === 'ended') return;
    const t = setInterval(() => void run(() => quizApi.host(sess.code, sess.hostToken)), POLL);
    return () => clearInterval(t);
  }, [sess, status, run]);

  if (!sess) {
    return (
      <Setup
        notice={error}
        onCreated={(s) => {
          hostSession.save(s);
          setError(null);
          setSess(s);
        }}
      />
    );
  }
  if (!state) return <div className="page quiz-host">Laden…</div>;

  const total = state.questions.length;
  const players = state.board.length;
  const kick = (e: BoardEntry) => void run(() => quizApi.kick(sess.code, sess.hostToken, e.id));
  const joinUrl = `${location.host}/quiz`;

  if (state.status === 'lobby') {
    return (
      <div className="page quiz-host">
        <p className="quiz-host-step">
          Surf naar <strong>{joinUrl}</strong> en vul deze code in:
        </p>
        <div className="quiz-code">{state.code.slice(0, 3)} {state.code.slice(3)}</div>
        <p className="muted">
          {total} {total === 1 ? 'vraag' : 'vragen'} · {state.timeLimit} seconden per vraag
        </p>
        <div className="quiz-lobby">
          {players === 0 && <span className="muted">Wachten op spelers…</span>}
          {state.board.map((e) => (
            <button key={e.id} className="quiz-chip" onClick={() => kick(e)} title="Klik om te verwijderen">
              {e.name}
            </button>
          ))}
        </div>
        {error && <p className="quiz-error">{error}</p>}
        <div className="quiz-host-actions">
          <button className="quiz-btn big" disabled={players === 0} onClick={() => void run(() => quizApi.start(sess.code, sess.hostToken))}>
            Start{players > 0 ? ` met ${players} ${players === 1 ? 'speler' : 'spelers'}` : ''}
          </button>
          <button className="link" onClick={() => close()}>
            Annuleren
          </button>
        </div>
      </div>
    );
  }

  if (state.status === 'running') {
    const finished = state.board.filter((e) => e.finished).length;
    return (
      <div className="page quiz-host">
        <div className="quiz-host-head">
          <h1>Klassement</h1>
          <span className="muted">
            Code {state.code} · {finished}/{players} klaar
          </span>
        </div>
        {players > 0 && finished === players && <p className="quiz-all-done">Iedereen is klaar. Beëindig de quiz om de eindstand te tonen.</p>}
        <Board entries={state.board} total={total} onKick={kick} />
        {error && <p className="quiz-error">{error}</p>}
        <div className="quiz-host-actions">
          {confirmEnd || finished === players ? (
            <>
              <button className="quiz-btn big" onClick={() => void run(() => quizApi.end(sess.code, sess.hostToken))}>
                {finished === players ? 'Toon de eindstand' : 'Ja, nu beëindigen'}
              </button>
              {finished !== players && (
                <button className="link" onClick={() => setConfirmEnd(false)}>
                  Verder spelen
                </button>
              )}
            </>
          ) : (
            <button className="quiz-btn secondary" onClick={() => setConfirmEnd(true)}>
              Quiz beëindigen
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="page quiz-host">
      <div className="quiz-host-head">
        <h1>Eindstand</h1>
      </div>
      <Podium entries={state.board} />
      <Board entries={state.board} total={total} final />
      <div className="quiz-host-actions">
        <button className="quiz-btn" onClick={() => close()}>
          Nieuwe quiz
        </button>
      </div>
    </div>
  );
}

function Setup({ notice, onCreated }: { notice: string | null; onCreated: (s: HostSession) => void }) {
  const [password, setPassword] = useState(loadKey);
  const [selected, setSelected] = useState<Set<string>>(() => new Set());
  const [timeLimit, setTimeLimit] = useState(60);
  const [random, setRandom] = useState(false);
  const [error, setError] = useState<string | null>(notice);
  const [loading, setLoading] = useState(false);

  const groups = useMemo(
    () =>
      LESSONS.map((l) => ({ id: l.id, title: l.title, questions: QUIZ_QUESTIONS.filter((q) => q.lesson === l.id) })).filter((g) => g.questions.length > 0),
    [],
  );

  const toggle = (ids: string[], on: boolean) => {
    const next = new Set(selected);
    for (const id of ids) {
      if (on) next.add(id);
      else next.delete(id);
    }
    setSelected(next);
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (loading) return;
    const ordered = QUIZ_QUESTIONS.filter((q) => selected.has(q.id)).map((q) => q.id);
    if (ordered.length === 0) return setError('Kies minstens één vraag.');
    if (ordered.length > MAX_QUESTIONS) return setError(`Kies hoogstens ${MAX_QUESTIONS} vragen.`);
    setLoading(true);
    setError(null);
    try {
      const res = await quizApi.create(password, random ? shuffled(ordered) : ordered, timeLimit);
      saveKey(password);
      onCreated(res);
    } catch (err) {
      setError(err instanceof QuizError ? err.message : 'Er ging iets mis.');
      setLoading(false);
    }
  };

  return (
    <div className="page quiz-setup">
      <h1>Quiz aanmaken</h1>
      <p className="muted">
        Kies de vragen. Daarna krijg je een code die de studenten invullen op <strong>{location.host}/quiz</strong>. Elke vraag is één korte formule; wie
        sneller juist antwoordt, krijgt meer punten.
      </p>
      <form onSubmit={submit}>
        {groups.map((g) => {
          const ids = g.questions.map((q) => q.id);
          const count = ids.filter((id) => selected.has(id)).length;
          return (
            <fieldset key={g.id} className="quiz-group">
              <legend>
                <label>
                  <input
                    type="checkbox"
                    checked={count === ids.length}
                    ref={(el) => {
                      if (el) el.indeterminate = count > 0 && count < ids.length;
                    }}
                    onChange={(e) => toggle(ids, e.target.checked)}
                  />
                  {g.title} <span className="muted">({count}/{ids.length})</span>
                </label>
              </legend>
              <div className="quiz-options">
                {g.questions.map((q) => (
                  <label key={q.id} title={q.solution}>
                    <input type="checkbox" checked={selected.has(q.id)} onChange={(e) => toggle([q.id], e.target.checked)} />
                    {q.title}
                  </label>
                ))}
              </div>
            </fieldset>
          );
        })}
        <div className="quiz-settings">
          <label>
            Tijd per vraag
            <select value={timeLimit} onChange={(e) => setTimeLimit(Number(e.target.value))}>
              {TIME_LIMITS.map((t) => (
                <option key={t} value={t}>
                  {t} seconden
                </option>
              ))}
            </select>
          </label>
          <label>
            <input type="checkbox" checked={random} onChange={(e) => setRandom(e.target.checked)} />
            Willekeurige volgorde
          </label>
          <label>
            Wachtwoord
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" />
          </label>
        </div>
        {error && <p className="quiz-error">{error}</p>}
        <button className="quiz-btn big" type="submit" disabled={loading}>
          {loading ? 'Even geduld…' : `Quiz aanmaken (${selected.size} ${selected.size === 1 ? 'vraag' : 'vragen'})`}
        </button>
      </form>
    </div>
  );
}
