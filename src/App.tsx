import { useEffect } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { OverviewPage } from './pages/OverviewPage';
import { ExercisePage } from './pages/ExercisePage';
import { StatsPage } from './pages/StatsPage';
import { QuizPage } from './pages/QuizPage';
import { QuizHostPage } from './pages/QuizHostPage';
import { trackVisit } from './analytics/track';

export function App() {
  useEffect(() => {
    trackVisit();
  }, []);
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<OverviewPage />} />
        <Route path="/oefening/:id" element={<ExercisePage />} />
        <Route path="/stats" element={<StatsPage />} />
        {/* Quizmodus: bewust niet gelinkt vanuit het overzicht. */}
        <Route path="/quiz" element={<QuizPage />} />
        <Route path="/quiz/host" element={<QuizHostPage />} />
      </Routes>
    </BrowserRouter>
  );
}
