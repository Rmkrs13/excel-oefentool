import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { useSearchParams } from 'react-router-dom';
import { quizApi, QuizError, sessionStore } from '../quiz/api';
import { MAX_NAME } from '../quiz/logic';
import { QUIZ_BY_ID } from '../quiz/questions';
import { QuizQuestion } from '../quiz/QuizQuestion';
import { Board } from '../quiz/Board';
import type { PlayerState } from '../quiz/types';

interface Session {
  code: string;
  pid: string;
}
/** Toestand van de server plus het moment (performance.now) waarop ze binnenkwam. */
interface Snapshot {
  state: PlayerState;
  at: number;
}
interface LastResult {
  ok: boolean;
  points: number;
  solution: string;
}

const session = sessionStore<Session>('excel-oefen:v1:quiz');
const LOBBY_POLL = 2000;
const SLOW_POLL = 5000;

function Countdown({ until, label }: { until: number; label: string }) {
  const [, tick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => tick((n) => n + 1), 100);
    return () => clearInterval(t);
  }, []);
  return (
    <div className="quiz-countdown">
      <div className="quiz-countdown-num">{Math.max(1, Math.ceil((until - performance.now()) / 1000))}</div>
      <p>{label}</p>
    </div>
  );
}

function ordinal(n: number): string {
  return n === 1 ? '1ste' : `${n}de`;
}

export function QuizPage() {
  const [params] = useSearchParams();
  const [sess, setSess] = useState<Session | null>(() => session.load());
  const [snap, setSnap] = useState<Snapshot | null>(null);
  const [last, setLast] = useState<LastResult | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [, rerender] = useState(0);
  const busy = useRef(false);

  const leave = useCallback((message: string | null) => {
    session.save(null);
    setSess(null);
    setSnap(null);
    setLast(null);
    setNotice(message);
  }, []);

  const apply = useCallback((state: PlayerState) => setSnap({ state, at: performance.now() }), []);

  /** Peiling: tijdens een lopende vraag de klok niet verzetten, enkel overgangen overnemen. */
  const poll = useCallback(
    async (s: Session) => {
      try {
        const state = await quizApi.state(s.code, s.pid);
        setSnap((prev) => {
          // Een peiling die een net ingestuurd antwoord kruiste, is verouderd.
          if (prev && state.index < prev.state.index) return prev;
          const same =prev && prev.state.status === state.status && prev.state.index === state.index && state.status === 'running' && !state.board;
          return same ? prev : { state, at: performance.now() };
        });
      } catch (e) {
        if (e instanceof QuizError && e.code === 'gone') leave(e.message);
      }
    },
    [leave],
  );

  const status = snap?.state.status;
  useEffect(() => {
    if (!sess) return;
    void poll(sess);
    if (status === 'ended') return; // eindstand: niets meer te peilen
    const t = setInterval(() => void poll(sess), status === 'lobby' || status === undefined ? LOBBY_POLL : SLOW_POLL);
    return () => clearInterval(t);
  }, [sess, status, poll]);

  // Opnieuw tekenen op het moment dat de volgende vraag begint.
  const state = snap?.state ?? null;
  const startsAt = snap && state && state.startsInMs !== null ? snap.at + state.startsInMs : null;
  useEffect(() => {
    if (startsAt === null) return;
    const wait = startsAt - performance.now();
    if (wait <= 0) return;
    const t = setTimeout(() => rerender((n) => n + 1), wait + 20);
    return () => clearTimeout(t);
  }, [startsAt]);

  const submit = useCallback(
    async (index: number, solved: boolean, solution: string) => {
      if (!sess || busy.current) return;
      busy.current = true;
      try {
        for (let attempt = 0; ; attempt++) {
          try {
            const next = await quizApi.answer(sess.code, sess.pid, index, solved);
            if (next.result) setLast({ ok: next.result.ok, points: next.result.points, solution });
            apply(next);
            return;
          } catch (e) {
            if (e instanceof QuizError && e.code === 'gone') return leave(e.message);
            if (attempt >= 3) return void poll(sess);
            await new Promise((r) => setTimeout(r, 1000));
          }
        }
      } finally {
        busy.current = false;
      }
    },
    [sess, apply, leave, poll],
  );

  if (!sess) {
    return (
      <JoinForm
        initialCode={params.get('code') ?? ''}
        notice={notice}
        onJoined={(s, st) => {
          session.save(s);
          setNotice(null);
          setSess(s);
          apply(st);
        }}
      />
    );
  }
  if (!state || !snap) return <div className="page quiz-center">Laden…</div>;

  const total = state.questions.length;
  const stop = (
    <button className="link quiz-leave" onClick={() => leave(null)}>
      Quiz verlaten
    </button>
  );

  if (state.status === 'lobby') {
    return (
      <div className="page quiz-center">
        <h1>Je doet mee, {state.name}!</h1>
        <p className="quiz-big">Wacht tot de leerkracht de quiz start.</p>
        <p className="muted">
          {total} korte vragen, {state.timeLimit} seconden per vraag. Hoe sneller je juist antwoordt, hoe meer punten.
          {state.players > 1 ? ` Er zijn al ${state.players} spelers.` : ''}
        </p>
        <div className="quiz-spinner" aria-hidden="true" />
        {stop}
      </div>
    );
  }

  const finished = state.index >= total;
  if (state.status === 'ended' || finished) {
    const ended = state.status === 'ended';
    return (
      <div className="page quiz-center">
        <h1>{ended ? 'De quiz is afgelopen' : 'Klaar!'}</h1>
        <p className="quiz-big">
          {state.score} punten{state.rank ? ` · ${ordinal(state.rank)} van ${state.players}` : ''}
        </p>
        {last && !ended && <ResultLine last={last} />}
        {!ended && <p className="muted">De anderen zijn nog bezig. Het klassement wordt automatisch bijgewerkt.</p>}
        {state.board && <Board entries={state.board} total={total} me={state.id} limit={10} final={ended} />}
        {ended ? (
          <button className="quiz-btn" onClick={() => leave(null)}>
            Sluiten
          </button>
        ) : (
          stop
        )}
      </div>
    );
  }

  // De quiz loopt en de speler heeft nog vragen te gaan.
  if (startsAt !== null && performance.now() < startsAt) {
    return (
      <div className="page quiz-center">
        {last ? (
          <>
            <ResultLine last={last} big />
            <p className="quiz-big">
              {state.score} punten{state.rank ? ` · ${ordinal(state.rank)} van ${state.players}` : ''}
            </p>
            <Countdown until={startsAt} label={`Vraag ${state.index + 1} van ${total} komt eraan`} />
          </>
        ) : (
          <Countdown until={startsAt} label="Maak je klaar!" />
        )}
      </div>
    );
  }

  const question = QUIZ_BY_ID.get(state.questions[state.index]);
  if (!question || startsAt === null) {
    // Onbekende vraag (verouderde pagina): overslaan in plaats van vast te lopen.
    if (startsAt !== null) void submit(state.index, false, '');
    return <div className="page quiz-center">Laden…</div>;
  }
  const limitMs = state.timeLimit * 1000;
  return (
    <QuizQuestion
      key={state.index}
      question={question}
      number={state.index + 1}
      total={total}
      score={state.score}
      deadline={startsAt + limitMs}
      limitMs={limitMs}
      onDone={(solved) => void submit(state.index, solved, question.solution)}
    />
  );
}

function ResultLine({ last, big }: { last: LastResult; big?: boolean }) {
  return (
    <div className={`quiz-result ${last.ok ? 'ok' : 'wrong'}${big ? ' big' : ''}`}>
      <strong>{last.ok ? `Juist! +${last.points}` : 'Niet opgelost'}</strong>
      {!last.ok && last.solution && (
        <span>
          Oplossing: <code>{last.solution}</code>
        </span>
      )}
    </div>
  );
}

function JoinForm({ initialCode, notice, onJoined }: { initialCode: string; notice: string | null; onJoined: (s: Session, state: PlayerState) => void }) {
  const [code, setCode] = useState(initialCode.replace(/\D/g, '').slice(0, 6));
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(notice);
  const [loading, setLoading] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (loading) return;
    if (code.length !== 6) return setError('De code bestaat uit zes cijfers.');
    if (!name.trim()) return setError('Vul een naam in.');
    setLoading(true);
    setError(null);
    try {
      const res = await quizApi.join(code, name);
      onJoined({ code, pid: res.pid }, res.state);
    } catch (err) {
      setError(err instanceof QuizError ? err.message : 'Er ging iets mis.');
      setLoading(false);
    }
  };

  return (
    <div className="page quiz-center">
      <h1>Excel-quiz</h1>
      <p className="muted">Vul de code in die op het scherm staat en kies een naam.</p>
      <form className="quiz-join" onSubmit={submit}>
        <label htmlFor="quiz-code">Code</label>
        <input
          id="quiz-code"
          className="quiz-code-input"
          inputMode="numeric"
          autoComplete="off"
          placeholder="000000"
          value={code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
          autoFocus={!code}
        />
        <label htmlFor="quiz-name">Naam</label>
        <input id="quiz-name" autoComplete="off" maxLength={MAX_NAME} value={name} onChange={(e) => setName(e.target.value)} autoFocus={!!code} />
        {error && <p className="quiz-error">{error}</p>}
        <button className="quiz-btn" type="submit" disabled={loading}>
          {loading ? 'Even geduld…' : 'Meedoen'}
        </button>
      </form>
    </div>
  );
}
