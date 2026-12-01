import type { A1, CellData, Check, Exercise } from '../exercises/types';

/**
 * Korte quizvragen: telkens één formule in één cel. Elke vraag is een mini-oefening met één stap,
 * zodat het gewone werkblad en de gewone controles hergebruikt worden.
 */

export const QUIZ_STEP = 'q';

export interface QuizQuestion {
  id: string;
  lesson: 'les1' | 'les2' | 'les3';
  /** Korte naam voor de keuzelijst van de leerkracht. */
  title: string;
  /** Cel waarin het antwoord moet komen (wordt bij de start geselecteerd). */
  answerCell: A1;
  /** Modeloplossing, getoond na de vraag. */
  solution: string;
  exercise: Exercise;
}

type Row = Array<string | number>;

/** Zet rijen om naar cellen vanaf A1; de eerste rij is vet (kolomtitels). */
function table(rows: Row[], extra: Record<A1, string> = {}): Record<A1, CellData> {
  const cells: Record<A1, CellData> = {};
  rows.forEach((row, r) => {
    row.forEach((v, c) => {
      if (v === '') return;
      const a1 = `${String.fromCharCode(65 + c)}${r + 1}`;
      cells[a1] = { raw: typeof v === 'number' ? String(v).replace('.', ',') : v, ...(r === 0 ? { style: { bold: true } } : {}) };
    });
  });
  for (const [a1, raw] of Object.entries(extra)) cells[a1] = { raw, style: { bold: true } };
  return cells;
}

interface Spec {
  id: string;
  lesson: QuizQuestion['lesson'];
  title: string;
  text: string;
  cells: Record<A1, CellData>;
  answerCell: A1;
  solution: string;
  checks: Check[];
  colWidths?: Record<string, number>;
}

function question(s: Spec): QuizQuestion {
  return {
    id: s.id,
    lesson: s.lesson,
    title: s.title,
    answerCell: s.answerCell,
    solution: s.solution,
    exercise: {
      id: `quiz-${s.id}`,
      version: 1,
      title: s.title,
      ephemeral: true,
      sheets: [{ name: 'Blad1', rows: 10, cols: 7, cells: s.cells, colWidths: s.colWidths ?? { A: 14 } }],
      steps: [{ id: QUIZ_STEP, title: s.title, text: s.text, checks: s.checks }],
    },
  };
}

const spelers: Row[] = [['Speler', 'Punten'], ['Emma', 12], ['Noah', 8], ['Lotte', 15], ['Finn', 9], ['Mila', 11]];

export const QUIZ_QUESTIONS: QuizQuestion[] = [
  // ---------- les 1 ----------
  question({
    id: 'l1-som',
    lesson: 'les1',
    title: 'SOM',
    text: 'Bereken in **B7** het totaal aantal punten van de ploeg met **SOM**.',
    cells: table(spelers, { A7: 'Totaal' }),
    answerCell: 'B7',
    solution: '=SOM(B2:B6)',
    checks: [
      { type: 'usesFunction', cell: 'B7', fn: 'SOM' },
      { type: 'value', cell: 'B7', expect: 55 },
    ],
  }),
  question({
    id: 'l1-gemiddelde',
    lesson: 'les1',
    title: 'GEMIDDELDE',
    text: 'Bereken in **B7** de gemiddelde tijd op de 100 meter met **GEMIDDELDE**.',
    cells: table([['Loper', 'Tijd (s)'], ['Emma', 13.2], ['Noah', 14.1], ['Lotte', 12.8], ['Finn', 13.5], ['Mila', 14.4]], { A7: 'Gemiddelde' }),
    answerCell: 'B7',
    solution: '=GEMIDDELDE(B2:B6)',
    checks: [
      { type: 'usesFunction', cell: 'B7', fn: 'GEMIDDELDE' },
      { type: 'value', cell: 'B7', expect: 13.6 },
    ],
  }),
  question({
    id: 'l1-max',
    lesson: 'les1',
    title: 'MAX',
    text: 'Zoek in **B7** de verste sprong met **MAX**.',
    cells: table([['Springer', 'Afstand (m)'], ['Emma', 4.85], ['Noah', 5.12], ['Lotte', 4.6], ['Finn', 5.31], ['Mila', 4.97]], { A7: 'Verste sprong' }),
    answerCell: 'B7',
    solution: '=MAX(B2:B6)',
    checks: [
      { type: 'usesFunction', cell: 'B7', fn: 'MAX' },
      { type: 'value', cell: 'B7', expect: 5.31 },
    ],
  }),
  question({
    id: 'l1-min',
    lesson: 'les1',
    title: 'MIN',
    text: 'Zoek in **B7** de snelste tijd op de 50 meter vrije slag met **MIN**.',
    cells: table([['Zwemmer', 'Tijd (s)'], ['Emma', 34.2], ['Noah', 31.8], ['Lotte', 36.5], ['Finn', 32.4], ['Mila', 33.9]], { A7: 'Snelste tijd' }),
    answerCell: 'B7',
    solution: '=MIN(B2:B6)',
    checks: [
      { type: 'usesFunction', cell: 'B7', fn: 'MIN' },
      { type: 'value', cell: 'B7', expect: 31.8 },
    ],
  }),
  question({
    id: 'l1-mediaan',
    lesson: 'les1',
    title: 'MEDIAAN',
    text: 'Bereken in **B7** de middelste score met **MEDIAAN**.',
    cells: table([['Student', 'Score /20'], ['Emma', 12], ['Noah', 15], ['Lotte', 9], ['Finn', 18], ['Mila', 14]], { A7: 'Mediaan' }),
    answerCell: 'B7',
    solution: '=MEDIAAN(B2:B6)',
    checks: [
      { type: 'usesFunction', cell: 'B7', fn: 'MEDIAAN' },
      { type: 'value', cell: 'B7', expect: 14 },
    ],
  }),
  question({
    id: 'l1-aantalarg',
    lesson: 'les1',
    title: 'AANTALARG',
    text: 'Tel in **D2** hoeveel deelnemers er ingeschreven zijn (A2:A7) met **AANTALARG**.',
    cells: table([['Deelnemer', '', 'Aantal:'], ['Emma'], ['Noah'], ['Lotte'], ['Finn'], ['Mila'], ['Lars']]),
    answerCell: 'D2',
    solution: '=AANTALARG(A2:A7)',
    checks: [
      { type: 'usesFunction', cell: 'D2', fn: 'AANTALARG' },
      { type: 'value', cell: 'D2', expect: 6 },
    ],
  }),
  question({
    id: 'l1-afronden',
    lesson: 'les1',
    title: 'AFRONDEN met GEMIDDELDE genest',
    text: 'Bereken in **B7** de gemiddelde jurypunten, afgerond op **1 decimaal**. Nest **GEMIDDELDE** in **AFRONDEN**.',
    cells: table([['Jurylid', 'Punten'], ['Jury 1', 7.5], ['Jury 2', 8.25], ['Jury 3', 6.8], ['Jury 4', 9.1], ['Jury 5', 7.45]], { A7: 'Afgerond' }),
    answerCell: 'B7',
    solution: '=AFRONDEN(GEMIDDELDE(B2:B6);1)',
    checks: [
      { type: 'usesFunction', cell: 'B7', fn: 'GEMIDDELDE', nestedIn: 'AFRONDEN' },
      { type: 'value', cell: 'B7', expect: 7.8 },
    ],
  }),
  question({
    id: 'l1-absoluut',
    lesson: 'les1',
    title: 'Absolute verwijzing met $',
    text: 'Bereken in **C2** het aandeel van Emma in het totaal (B6). Zet de verwijzing naar het totaal **vast met $**, zodat je de formule zou kunnen doortrekken.',
    cells: table([['Speler', 'Punten', 'Aandeel'], ['Emma', 12], ['Noah', 8], ['Lotte', 15], ['Finn', 5], ['Totaal', 40]]),
    answerCell: 'C2',
    solution: '=B2/$B$6',
    checks: [
      { type: 'usesAbsoluteRef', cell: 'C2', ref: '$B$6' },
      { type: 'value', cell: 'C2', expect: 0.3 },
    ],
  }),

  // ---------- les 2 ----------
  question({
    id: 'l2-als',
    lesson: 'les2',
    title: 'ALS met tekst',
    text: 'Zet in **C2** een **ALS**: `geslaagd` als de score minstens 10 is, anders `niet geslaagd`.',
    cells: table([['Student', 'Score /20', 'Resultaat'], ['Emma', 13]]),
    answerCell: 'C2',
    solution: '=ALS(B2>=10;"geslaagd";"niet geslaagd")',
    colWidths: { A: 12, C: 16 },
    checks: [
      { type: 'usesFunction', cell: 'C2', fn: 'ALS' },
      { type: 'value', cell: 'C2', expect: 'geslaagd' },
    ],
  }),
  question({
    id: 'l2-als-getal',
    lesson: 'les2',
    title: 'ALS met getallen',
    text: 'Zet in **C2** een **ALS**: wie de sprint in minder dan 13 seconden loopt krijgt `2` bonuspunten, anders `0`.',
    cells: table([['Loper', 'Sprint (s)', 'Bonus'], ['Noah', 12.4]]),
    answerCell: 'C2',
    solution: '=ALS(B2<13;2;0)',
    checks: [
      { type: 'usesFunction', cell: 'C2', fn: 'ALS' },
      { type: 'value', cell: 'C2', expect: 2 },
    ],
  }),
  question({
    id: 'l2-als-genest',
    lesson: 'les2',
    title: 'Geneste ALS',
    text: 'Zet in **C2** een **geneste ALS**: lager dan 10 is `onvoldoende`, lager dan 14 is `voldoende`, anders `goed`.',
    cells: table([['Student', 'Score /20', 'Beoordeling'], ['Lotte', 15]]),
    answerCell: 'C2',
    solution: '=ALS(B2<10;"onvoldoende";ALS(B2<14;"voldoende";"goed"))',
    colWidths: { A: 12, C: 16 },
    checks: [
      { type: 'usesFunction', cell: 'C2', fn: 'ALS', nestedIn: 'ALS' },
      { type: 'value', cell: 'C2', expect: 'goed' },
    ],
  }),
  question({
    id: 'l2-aantal-als',
    lesson: 'les2',
    title: 'AANTAL.ALS',
    text: 'Tel in **D2** hoeveel studenten `geslaagd` zijn met **AANTAL.ALS**.',
    cells: table([
      ['Student', 'Resultaat', '', 'Aantal geslaagd'],
      ['Emma', 'geslaagd'],
      ['Noah', 'niet geslaagd'],
      ['Lotte', 'geslaagd'],
      ['Finn', 'geslaagd'],
      ['Mila', 'niet geslaagd'],
      ['Lars', 'geslaagd'],
    ]),
    answerCell: 'D2',
    solution: '=AANTAL.ALS(B2:B7;"geslaagd")',
    colWidths: { A: 12, B: 14, D: 16 },
    checks: [
      { type: 'usesFunction', cell: 'D2', fn: 'AANTAL.ALS' },
      { type: 'value', cell: 'D2', expect: 4 },
    ],
  }),
  question({
    id: 'l2-xzoeken',
    lesson: 'les2',
    title: 'X.ZOEKEN',
    text: 'Zoek in **E2** met **X.ZOEKEN** de docent van het vak in D2.',
    cells: table([
      ['Vak', 'Docent', '', 'Vak', 'Docent'],
      ['Didactiek', 'Janssens', '', 'Anatomie'],
      ['Anatomie', 'Peeters'],
      ['Gymnastiek', 'Maes'],
      ['Zwemmen', 'Claes'],
    ]),
    answerCell: 'E2',
    solution: '=X.ZOEKEN(D2;A2:A5;B2:B5)',
    colWidths: { A: 12, B: 12, D: 12, E: 12 },
    checks: [
      { type: 'usesFunction', cell: 'E2', fn: 'X.ZOEKEN' },
      { type: 'value', cell: 'E2', expect: 'Peeters' },
    ],
  }),
  question({
    id: 'l2-xzoeken-onbekend',
    lesson: 'les2',
    title: 'X.ZOEKEN met "niet gevonden"',
    text: 'Zoek in **E2** met **X.ZOEKEN** de docent van het vak in D2. Dat vak staat niet in de lijst: laat de formule dan `onbekend` tonen (vierde argument).',
    cells: table([
      ['Vak', 'Docent', '', 'Vak', 'Docent'],
      ['Didactiek', 'Janssens', '', 'Atletiek'],
      ['Anatomie', 'Peeters'],
      ['Gymnastiek', 'Maes'],
      ['Zwemmen', 'Claes'],
    ]),
    answerCell: 'E2',
    solution: '=X.ZOEKEN(D2;A2:A5;B2:B5;"onbekend")',
    colWidths: { A: 12, B: 12, D: 12, E: 12 },
    checks: [
      { type: 'usesFunction', cell: 'E2', fn: 'X.ZOEKEN' },
      { type: 'value', cell: 'E2', expect: 'onbekend' },
    ],
  }),

  // ---------- les 3 ----------
  question({
    id: 'l3-som-als',
    lesson: 'les3',
    title: 'SOM.ALS',
    text: 'Bereken in **E2** met **SOM.ALS** het totaal aantal uren van het vak in D2.',
    cells: table([
      ['Vak', 'Uren', '', 'Vak', 'Totaal uren'],
      ['Didactiek', 2, '', 'Gymnastiek'],
      ['Anatomie', 3],
      ['Gymnastiek', 4],
      ['Anatomie', 2],
      ['Didactiek', 1],
      ['Gymnastiek', 3],
    ]),
    answerCell: 'E2',
    solution: '=SOM.ALS(A2:A7;D2;B2:B7)',
    colWidths: { A: 12, D: 12, E: 12 },
    checks: [
      { type: 'usesFunction', cell: 'E2', fn: 'SOM.ALS' },
      { type: 'value', cell: 'E2', expect: 7 },
    ],
  }),
  question({
    id: 'l3-gemiddelde-als',
    lesson: 'les3',
    title: 'GEMIDDELDE.ALS',
    text: 'Bereken in **E2** met **GEMIDDELDE.ALS** de gemiddelde score van de groep in D2.',
    cells: table([
      ['Groep', 'Score', '', 'Groep', 'Gemiddelde'],
      ['A', 12, '', 'B'],
      ['B', 15],
      ['A', 9],
      ['B', 13],
      ['B', 17],
      ['A', 12],
    ]),
    answerCell: 'E2',
    solution: '=GEMIDDELDE.ALS(A2:A7;D2;B2:B7)',
    colWidths: { E: 12 },
    checks: [
      { type: 'usesFunction', cell: 'E2', fn: 'GEMIDDELDE.ALS' },
      { type: 'value', cell: 'E2', expect: 15 },
    ],
  }),
  question({
    id: 'l3-grootste',
    lesson: 'les3',
    title: 'GROOTSTE',
    text: 'Zoek in **D2** met **GROOTSTE** de **op één na hoogste** score.',
    cells: table([['Student', 'Score', '', '2de hoogste'], ['Emma', 78], ['Noah', 92], ['Lotte', 65], ['Finn', 88], ['Mila', 71], ['Lars', 95]]),
    answerCell: 'D2',
    solution: '=GROOTSTE(B2:B7;2)',
    colWidths: { A: 12, D: 12 },
    checks: [
      { type: 'usesFunction', cell: 'D2', fn: 'GROOTSTE' },
      { type: 'value', cell: 'D2', expect: 92 },
    ],
  }),
  question({
    id: 'l3-kleinste',
    lesson: 'les3',
    title: 'KLEINSTE',
    text: 'Zoek in **D2** met **KLEINSTE** de **derde snelste** tijd (de derde kleinste waarde).',
    cells: table([['Zwemmer', 'Tijd (s)', '', '3de snelste'], ['Emma', 34.2], ['Noah', 31.8], ['Lotte', 36.5], ['Finn', 32.4], ['Mila', 33.9], ['Lars', 35.1]]),
    answerCell: 'D2',
    solution: '=KLEINSTE(B2:B7;3)',
    colWidths: { A: 12, D: 12 },
    checks: [
      { type: 'usesFunction', cell: 'D2', fn: 'KLEINSTE' },
      { type: 'value', cell: 'D2', expect: 33.9 },
    ],
  }),
  question({
    id: 'l3-links',
    lesson: 'les3',
    title: 'LINKS',
    text: 'Haal in **B2** met **LINKS** de eerste **drie** letters uit de naam in A2.',
    cells: table([['Naam', 'Afkorting'], ['Peeters']]),
    answerCell: 'B2',
    solution: '=LINKS(A2;3)',
    checks: [
      { type: 'usesFunction', cell: 'B2', fn: 'LINKS' },
      { type: 'predicate', label: 'B2 klopt.', message: 'B2: verwacht Pee.', test: (ctx) => ctx.value('B2') === 'Pee' },
    ],
  }),
  question({
    id: 'l3-hoofdletters',
    lesson: 'les3',
    title: 'HOOFDLETTERS',
    text: 'Zet in **B2** de naam uit A2 volledig in hoofdletters met **HOOFDLETTERS**.',
    cells: table([['Naam', 'In hoofdletters'], ['Janssens']]),
    answerCell: 'B2',
    solution: '=HOOFDLETTERS(A2)',
    colWidths: { A: 14, B: 16 },
    checks: [
      { type: 'usesFunction', cell: 'B2', fn: 'HOOFDLETTERS' },
      { type: 'predicate', label: 'B2 klopt.', message: 'B2: verwacht JANSSENS.', test: (ctx) => ctx.value('B2') === 'JANSSENS' },
    ],
  }),
  question({
    id: 'l3-lengte',
    lesson: 'les3',
    title: 'LENGTE',
    text: 'Tel in **B2** met **LENGTE** uit hoeveel tekens het woord in A2 bestaat.',
    cells: table([['Woord', 'Aantal tekens'], ['Gymnastiek']]),
    answerCell: 'B2',
    solution: '=LENGTE(A2)',
    colWidths: { A: 14, B: 14 },
    checks: [
      { type: 'usesFunction', cell: 'B2', fn: 'LENGTE' },
      { type: 'value', cell: 'B2', expect: 10 },
    ],
  }),
  question({
    id: 'l3-samenvoegen',
    lesson: 'les3',
    title: 'Tekst samenvoegen met &',
    text: 'Voeg in **C2** de voornaam en de naam samen met **&**, met een spatie ertussen.',
    cells: table([['Voornaam', 'Naam', 'Volledige naam'], ['Emma', 'Peeters']]),
    answerCell: 'C2',
    solution: '=A2&" "&B2',
    colWidths: { A: 12, B: 12, C: 18 },
    checks: [
      { type: 'predicate', label: 'C2 bevat een formule.', message: 'C2: gebruik een formule met &.', test: (ctx) => ctx.formula('C2') !== null },
      { type: 'predicate', label: 'C2 klopt.', message: 'C2: verwacht Emma Peeters (met een spatie ertussen).', test: (ctx) => ctx.value('C2') === 'Emma Peeters' },
    ],
  }),
  question({
    id: 'l3-email',
    lesson: 'les3',
    title: 'E-mailadres met KLEINE.LETTERS en &',
    text: 'Maak in **C2** het e-mailadres `voornaam.naam@school.be`, volledig in kleine letters. Gebruik **KLEINE.LETTERS** en **&**.',
    cells: table([['Voornaam', 'Naam', 'E-mail'], ['Emma', 'Peeters']]),
    answerCell: 'C2',
    solution: '=KLEINE.LETTERS(A2&"."&B2&"@school.be")',
    colWidths: { A: 12, B: 12, C: 26 },
    checks: [
      { type: 'usesFunction', cell: 'C2', fn: 'KLEINE.LETTERS' },
      { type: 'predicate', label: 'C2 klopt.', message: 'C2: verwacht emma.peeters@school.be.', test: (ctx) => ctx.value('C2') === 'emma.peeters@school.be' },
    ],
  }),
];

export const QUIZ_BY_ID = new Map(QUIZ_QUESTIONS.map((q) => [q.id, q]));
