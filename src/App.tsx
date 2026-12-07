import { Suspense, lazy } from 'react';
import { ErrorBoundary } from './components/feedback/ErrorBoundary';
import { ToastStack } from './components/feedback/ToastStack';
import { TopNavBar } from './components/layout/TopNavBar';
import { WorkspaceToolbar } from './components/layout/WorkspaceToolbar';
import { AuthProvider } from './services/auth/authContext';
import { useAppStore } from './stores/appStore';

const HomeLandingView = lazy(() =>
  import('./features/home/HomeLandingView').then((m) => ({ default: m.HomeLandingView })),
);
const CatalogView = lazy(() =>
  import('./features/courses/CatalogView').then((m) => ({ default: m.CatalogView })),
);
const LessonPlayerView = lazy(() =>
  import('./features/lessons/LessonPlayerView').then((m) => ({ default: m.LessonPlayerView })),
);
const VisualStudioView = lazy(() =>
  import('./features/studio/VisualStudioView').then((m) => ({ default: m.VisualStudioView })),
);
const ProgrammingLabView = lazy(() =>
  import('./features/programming/ProgrammingLabView').then((m) => ({ default: m.ProgrammingLabView })),
);
const AssessmentView = lazy(() =>
  import('./features/assessments/AssessmentView').then((m) => ({ default: m.AssessmentView })),
);
const StudentDashboardView = lazy(() =>
  import('./features/dashboard/StudentDashboardView').then((m) => ({ default: m.StudentDashboardView })),
);
const TeacherWorkspaceView = lazy(() =>
  import('./features/teacher/TeacherWorkspaceView').then((m) => ({ default: m.TeacherWorkspaceView })),
);
const ParentDashboardView = lazy(() =>
  import('./features/parent/ParentDashboardView').then((m) => ({ default: m.ParentDashboardView })),
);
const AdminWorkspaceView = lazy(() =>
  import('./features/admin/AdminWorkspaceView').then((m) => ({ default: m.AdminWorkspaceView })),
);
const AccountView = lazy(() =>
  import('./features/authentication/AccountView').then((m) => ({ default: m.AccountView })),
);

function ViewRouter() {
  const activeView = useAppStore((s) => s.activeView);
  const fontScale = useAppStore((s) => s.fontScale);
  const navigate = useAppStore((s) => s.navigate);

  return (
    <div className={`min-h-screen flex flex-col ${fontScale === 'large' ? 'text-[17px]' : ''}`}>
      <TopNavBar />
      <WorkspaceToolbar />
      <div className="flex-1">
        <ErrorBoundary>
          <Suspense
            fallback={
              <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10">
                <div className="h-72 rounded-xl bg-slate-200/60 dark:bg-slate-800/60 animate-pulse" />
              </div>
            }
          >
            {activeView === 'home' && <HomeLandingView />}
            {activeView === 'catalog' && <CatalogView />}
            {activeView === 'lesson' && <LessonPlayerView />}
            {activeView === 'studio' && <VisualStudioView />}
            {activeView === 'programming' && <ProgrammingLabView />}
            {activeView === 'assessment' && <AssessmentView />}
            {activeView === 'dashboard' && <StudentDashboardView />}
            {activeView === 'teacher' && <TeacherWorkspaceView />}
            {activeView === 'parent' && <ParentDashboardView />}
            {activeView === 'admin' && <AdminWorkspaceView />}
            {activeView === 'account' && <AccountView />}
          </Suspense>
        </ErrorBoundary>
      </div>
      <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 py-6 mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-500 dark:text-slate-400">
          <span>Meridian Learning · Interactive Digital Education Platform</span>
          <div className="flex items-center gap-4">
            <button type="button" onClick={() => navigate('catalog')} className="hover:underline">
              Catalog
            </button>
            <button type="button" onClick={() => navigate('studio')} className="hover:underline">
              Visual Studio
            </button>
            <button type="button" onClick={() => navigate('programming')} className="hover:underline">
              Code Lab
            </button>
            <button type="button" onClick={() => navigate('account')} className="hover:underline">
              Account & Diagnostics
            </button>
          </div>
        </div>
      </footer>
      <ToastStack />
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <ViewRouter />
    </AuthProvider>
  );
}
