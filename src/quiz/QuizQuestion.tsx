import { useEffect, useRef, useState } from 'react';
import { useSheetStore } from '../store/sheetStore';
import { Grid } from '../grid/Grid';
import { FormulaBar } from '../grid/FormulaBar';
import { Toolbar } from '../grid/Toolbar';
import { Markdown } from '../components/Markdown';
import { stepStatus } from '../components/StepCard';
import { parseA1 } from '../engine/address';
import { QUIZ_STEP, type QuizQuestion as Question } from './questions';

interface Props {
  question: Question;
  number: number;
  total: number;
  score: number;
  /** Einde van de vraag, op de klok van performance.now(). */
  deadline: number;
  limitMs: number;
  /** Eén keer aangeroepen: opgelost (true), overgeslagen of tijd om (false). */
  onDone: (solved: boolean) => void;
}

function Timer({ deadline, limitMs, onExpire }: { deadline: number; limitMs: number; onExpire: () => void }) {
  const [left, setLeft] = useState(() => deadline - performance.now());
  const expire = useRef(onExpire);
  expire.current = onExpire;
  useEffect(() => {
    const t = setInterval(() => {
      const ms = deadline - performance.now();
      setLeft(ms);
      if (ms <= 0) {
        clearInterval(t);
        expire.current();
      }
    }, 100);
    return () => clearInterval(t);
  }, [deadline]);
  const frac = Math.min(1, Math.max(0, left / limitMs));
  return (
    <div className={`quiz-timer${frac < 0.2 ? ' low' : ''}`} role="timer" aria-label="Resterende tijd">
      <div className="quiz-timer-bar">
        <div className="quiz-timer-fill" style={{ width: `${frac * 100}%` }} />
      </div>
      <span className="quiz-timer-num">{Math.max(0, Math.ceil(left / 1000))} s</span>
    </div>
  );
}

/** Eén quizvraag: het gewone werkblad met de opgave ernaast en een aflopende klok. */
export function QuizQuestion({ question, number, total, score, deadline, limitMs, onDone }: Props) {
  const ex = question.exercise;
  const loaded = useSheetStore((s) => s.exercise);
  const result = useSheetStore((s) => s.stepResults[QUIZ_STEP]);
  const ready = loaded?.id === ex.id;
  const done = useRef(false);
  const finish = (solved: boolean) => {
    if (done.current) return;
    done.current = true;
    onDone(solved);
  };

  useEffect(() => {
    if (!loaded || loaded.id !== ex.id) {
      const store = useSheetStore.getState();
      store.loadExercise(ex);
      // De antwoordcel is meteen geselecteerd, zodat de student direct kan typen.
      store.select(parseA1(question.answerCell));
    }
  }, [ex, loaded, question.answerCell]);
  useEffect(() => () => useSheetStore.getState().unload(), []);
  useEffect(() => {
    if (ready) document.querySelector<HTMLElement>('.grid-scroll')?.focus();
  }, [ready]);

  const solved = ready && !!result?.ok;
  useEffect(() => {
    if (solved) finish(true);
  });

  const status = ready ? stepStatus(result) : 'todo';
  return (
    <div className="exercise-page quiz-play">
      <header className="ex-header">
        <h1>
          Vraag {number} van {total}
        </h1>
        <Timer deadline={deadline} limitMs={limitMs} onExpire={() => finish(false)} />
        <span className="quiz-score">{score} punten</span>
      </header>
      <div className="ex-body">
        <aside className="panel quiz-panel">
          <div className="quiz-question-text">
            <Markdown text={ex.steps[0].text} />
          </div>
          {(status === 'wrong' || status === 'partial') && result && (
            <ul className="feedback">
              {result.results
                .filter((r) => !r.ok)
                .map((r, i) => (
                  <li key={i} className={r.partial ? 'partial' : 'wrong'}>
                    {r.message}
                  </li>
                ))}
            </ul>
          )}
          <p className="quiz-tip">Typ je formule en druk op Enter. Zodra het antwoord juist is, ga je vanzelf verder.</p>
          <button className="link" onClick={() => finish(false)}>
            Vraag overslaan (0 punten)
          </button>
        </aside>
        <main className="workbench">
          {ready && (
            <>
              <Toolbar />
              <FormulaBar />
              <Grid />
            </>
          )}
        </main>
      </div>
    </div>
  );
}
