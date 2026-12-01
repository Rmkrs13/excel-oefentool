import type { BoardEntry } from './types';

interface Props {
  entries: BoardEntry[];
  total: number;
  /** Publiek id van de speler zelf: die rij wordt gemarkeerd. */
  me?: string;
  /** Leerkracht: speler verwijderen. */
  onKick?: (entry: BoardEntry) => void;
  limit?: number;
  /** Eindstand: toon voor iedereen het aantal juiste antwoorden in plaats van de voortgang. */
  final?: boolean;
}

/** Klassement: rang, naam, voortgang en score. */
export function Board({ entries, total, me, onKick, limit, final }: Props) {
  if (entries.length === 0) return <p className="muted">Nog geen spelers.</p>;
  const shown = limit ? entries.slice(0, limit) : entries;
  const mine = me ? entries.findIndex((e) => e.id === me) : -1;
  const rows = shown.map((e, i) => ({ e, rank: i + 1 }));
  // Staat de speler zelf buiten de getoonde top, dan komt zijn rij er onderaan bij.
  if (limit && mine >= limit) rows.push({ e: entries[mine], rank: mine + 1 });
  return (
    <ol className="quiz-board">
      {rows.map(({ e, rank }) => (
        <li key={e.id} className={`quiz-board-row${e.id === me ? ' me' : ''}${rank <= 3 ? ` top${rank}` : ''}`}>
          <span className="quiz-rank">{rank}</span>
          <span className="quiz-name">{e.name}</span>
          <span className="quiz-progress" title={`${e.correct} van ${total} juist`}>
            {e.finished || final ? `${e.correct}/${total} juist` : `vraag ${Math.min(e.answered + 1, total)}/${total}`}
          </span>
          <span className="quiz-points">{e.score}</span>
          {onKick && (
            <button className="quiz-kick" onClick={() => onKick(e)} title={`${e.name} verwijderen`} aria-label={`${e.name} verwijderen`}>
              ×
            </button>
          )}
        </li>
      ))}
    </ol>
  );
}

/** Podium voor de top drie, voor op het grote scherm. */
export function Podium({ entries }: { entries: BoardEntry[] }) {
  const top = entries.slice(0, 3);
  if (top.length === 0) return null;
  // Volgorde op het scherm: 2de, 1ste, 3de.
  const order = [top[1], top[0], top[2]].filter((e): e is BoardEntry => !!e);
  return (
    <div className="quiz-podium">
      {order.map((e) => {
        const place = top.indexOf(e) + 1;
        return (
          <div key={e.id} className={`quiz-podium-step place${place}`}>
            <div className="quiz-podium-name">{e.name}</div>
            <div className="quiz-podium-score">{e.score}</div>
            <div className="quiz-podium-block">{place}</div>
          </div>
        );
      })}
    </div>
  );
}
