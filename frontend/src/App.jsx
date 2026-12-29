import React from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { AppProvider } from './context/AppContext';
import Navbar from './components/Navbar';
import LandingPage from './pages/LandingPage';
import AuthPage from './pages/AuthPage';
import DashboardPage from './pages/DashboardPage';
import StudioPage from './pages/StudioPage';
import ProcessingPage from './pages/ProcessingPage';
import ReportPage from './pages/ReportPage';
import ClassroomPage from './pages/ClassroomPage';
import PracticePage from './pages/PracticePage';
import DictionaryPage from './pages/DictionaryPage';

export default function App() {
  return (
    <AppProvider>
      <BrowserRouter>
        <div className="min-h-screen bg-canvas text-ink">
          <Navbar />
          <main>
            <Routes>
              <Route path="/" element={<LandingPage />} />
              <Route path="/auth" element={<AuthPage />} />
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route path="/studio" element={<StudioPage />} />
              <Route path="/practice" element={<PracticePage />} />
              <Route path="/dictionary" element={<DictionaryPage />} />
              <Route path="/processing" element={<ProcessingPage />} />
              <Route path="/report" element={<ReportPage />} />
              <Route path="/classroom" element={<ClassroomPage />} />
              <Route path="*" element={<LandingPage />} />
            </Routes>
          </main>
        </div>
      </BrowserRouter>
    </AppProvider>
  );
}
