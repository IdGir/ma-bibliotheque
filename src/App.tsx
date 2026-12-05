import { useEffect } from 'react';
import { HashRouter, NavLink, Route, Routes } from 'react-router-dom';
import { Award, ScanLine, Settings, UserCircle2, Users } from 'lucide-react';
import { useAppStore } from './store/useAppStore';
import { DashboardPage } from './pages/DashboardPage';
import { StudentMode } from './pages/StudentMode';
import { PaperScanPage } from './pages/PaperScanPage';
import { BeltsAndReportsPage } from './pages/BeltsAndReportsPage';
import { StudentDetailPage } from './pages/StudentDetailPage';
import { SettingsAndGuidePage } from './pages/SettingsAndGuidePage';

function NavBar() {
  const { outboxCount, profileChosen, teacherName, role, resetColleagueProfile } = useAppStore();

  const linkClass = ({ isActive }: { isActive: boolean }) =>
    `inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-sm font-bold transition-colors ${
      isActive ? 'bg-blue-700 text-white' : 'text-slate-700 hover:bg-slate-100'
    }`;

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-slate-200 print:hidden">
      <div className="max-w-5xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <NavLink to="/" end className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-blue-700 text-white flex items-center justify-center">
            <Award className="w-5 h-5" />
          </div>
          <div className="flex items-center gap-1.5">
            <span className="font-bold text-slate-900 leading-tight">Ceintures</span>
            <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-slate-100 text-slate-500">v2</span>
          </div>
        </NavLink>

        <nav className="flex flex-wrap items-center gap-1">
          <NavLink to="/" end className={linkClass}>
            <Users className="w-4 h-4" /> Mes élèves
          </NavLink>
          <NavLink to="/scan" className={linkClass}>
            <ScanLine className="w-4 h-4" /> Corriger un scan
          </NavLink>
          <NavLink to="/bilans" className={linkClass}>
            <Award className="w-4 h-4" /> Listes par ceinture
          </NavLink>
        </nav>

        <div className="flex items-center gap-2">
          {profileChosen && (
            <button
              type="button"
              onClick={resetColleagueProfile}
              className="relative inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-blue-50 border border-blue-200 text-blue-900 text-xs font-bold hover:bg-blue-100"
              title="Changer de collègue ou passer en vue Direction"
            >
              <UserCircle2 className="w-4 h-4" />
              <span>{teacherName || (role === 'direction' ? 'Direction' : 'Collègue')}</span>
              <span className="text-blue-700 underline ml-0.5">Changer</span>
              {outboxCount > 0 && (
                <span className="ml-1 w-4 h-4 rounded-full bg-amber-500 text-white text-[10px] font-bold inline-flex items-center justify-center">
                  {outboxCount}
                </span>
              )}
            </button>
          )}
          <NavLink
            to="/reglages"
            className={({ isActive }) =>
              `inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-sm font-semibold border transition-colors ${
                isActive
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
              }`
            }
          >
            <Settings className="w-4 h-4" /> Réglages
          </NavLink>
        </div>
      </div>
    </header>
  );
}

export function App() {
  const { init, ready, darkMode } = useAppStore();

  useEffect(() => {
    void init();
  }, [init]);

  return (
    <HashRouter>
      <div className={`min-h-screen bg-slate-50 text-slate-900 ${darkMode ? 'dark-theme' : ''}`}>
        <NavBar />
        {!ready ? (
          <div className="p-12 text-center text-slate-500 font-medium">Chargement des ceintures…</div>
        ) : (
          <main className="pb-12">
            <Routes>
              <Route path="/" element={<DashboardPage />} />
              <Route path="/eleve" element={<StudentMode />} />
              <Route path="/scan" element={<PaperScanPage />} />
              <Route path="/bilans" element={<BeltsAndReportsPage />} />
              <Route path="/eleves/:id" element={<StudentDetailPage />} />
              <Route path="/reglages" element={<SettingsAndGuidePage />} />
            </Routes>
          </main>
        )}
      </div>
    </HashRouter>
  );
}

export default App;
