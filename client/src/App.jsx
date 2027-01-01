import { useEffect, useState } from 'react';
import ConductPage from './pages/ConductPage';
import CurriculumPage from './pages/CurriculumPage';
import DashboardPage from './pages/DashboardPage';
import DocumentsPage from './pages/DocumentsPage';
import EnrollmentPage from './pages/EnrollmentPage';
import FeedPage from './pages/FeedPage';
import ForgotPasswordPage from './pages/ForgotPasswordPage';
import FriendsPage from './pages/FriendsPage';
import GradesPage from './pages/GradesPage';
import LoginPage from './pages/LoginPage';
import ProfilePage from './pages/ProfilePage';
import RegisterPage from './pages/RegisterPage';
import ReputationPage from './pages/ReputationPage';
import SchedulePage from './pages/SchedulePage';
import TuitionPage from './pages/TuitionPage';
import { getCurrentUser, TOKEN_STORAGE_KEY } from './services/authService';

function App() {
  const [view, setView] = useState('login');
  const [activeTab, setActiveTab] = useState('dashboard');
  const [user, setUser] = useState(null);
  const [checkingSession, setCheckingSession] = useState(true);
  const [oauthError, setOauthError] = useState('');

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const tokenFromUrl = params.get('token');
    const errorFromUrl = params.get('error');

    if (tokenFromUrl) {
      localStorage.setItem(TOKEN_STORAGE_KEY, tokenFromUrl);
      window.history.replaceState({}, '', window.location.pathname);
    } else if (errorFromUrl) {
      setOauthError(errorFromUrl);
      window.history.replaceState({}, '', window.location.pathname);
    }

    const savedToken = localStorage.getItem(TOKEN_STORAGE_KEY);
    if (!savedToken) {
      setCheckingSession(false);
      return;
    }

    getCurrentUser()
      .then((data) => {
        setUser(data.user);
      })
      .catch(() => {
        localStorage.removeItem(TOKEN_STORAGE_KEY);
      })
      .finally(() => {
        setCheckingSession(false);
      });
  }, []);

  const handleLoginSuccess = (token, loggedInUser) => {
    localStorage.setItem(TOKEN_STORAGE_KEY, token);
    setOauthError('');
    setUser(loggedInUser);
  };

  const handleLogout = () => {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    setUser(null);
    setView('login');
  };

  if (checkingSession) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center text-sm text-slate-600">
        Đang kiểm tra phiên đăng nhập...
      </div>
    );
  }

  if (user) {
    return (
      <div className="min-h-screen bg-slate-50">
        <header className="bg-white border-b border-slate-200">
          <div className="max-w-5xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
            <span className="font-bold text-blue-700 text-base">UniVerse QNU</span>
            <nav className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setActiveTab('dashboard')}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  activeTab === 'dashboard'
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                Tổng quan học vụ
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('curriculum')}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  activeTab === 'curriculum'
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                Chương trình đào tạo
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('schedule')}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  activeTab === 'schedule'
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                TKB &amp; Lịch thi
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('enrollment')}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  activeTab === 'enrollment'
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                Đăng ký học phần
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('grades')}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  activeTab === 'grades'
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                Bảng điểm &amp; Nợ môn
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('conduct')}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  activeTab === 'conduct'
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                Điểm rèn luyện
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('tuition')}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  activeTab === 'tuition'
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                Học phí &amp; Ví UC
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('documents')}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  activeTab === 'documents'
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                Thư viện tài liệu
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('feed')}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  activeTab === 'feed'
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                Bảng tin
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('friends')}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  activeTab === 'friends'
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                Bạn bè
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('profile')}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  activeTab === 'profile'
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                Hồ sơ cá nhân
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('reputation')}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  activeTab === 'reputation'
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                Check-in GPS & Uy tín
              </button>
              <button
                type="button"
                onClick={handleLogout}
                className="ml-2 rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-100 transition-colors"
              >
                Đăng xuất
              </button>
            </nav>
          </div>
        </header>

        {activeTab === 'dashboard' ? (
          <DashboardPage user={user} />
        ) : activeTab === 'curriculum' ? (
          <CurriculumPage user={user} />
        ) : activeTab === 'schedule' ? (
          <SchedulePage />
        ) : activeTab === 'enrollment' ? (
          <EnrollmentPage />
        ) : activeTab === 'grades' ? (
          <GradesPage />
        ) : activeTab === 'conduct' ? (
          <ConductPage />
        ) : activeTab === 'tuition' ? (
          <TuitionPage
            onBalanceUpdated={(newBalance) =>
              setUser((prev) => (prev ? { ...prev, ucBalance: newBalance } : prev))
            }
          />
        ) : activeTab === 'documents' ? (
          <DocumentsPage user={user} />
        ) : activeTab === 'feed' ? (
          <FeedPage user={user} />
        ) : activeTab === 'friends' ? (
          <FriendsPage />
        ) : activeTab === 'reputation' ? (
          <ReputationPage />
        ) : (
          <ProfilePage
            initialUser={user}
            onUserUpdated={(updated) => setUser(updated)}
          />
        )}
      </div>
    );
  }

  if (view === 'register') {
    return <RegisterPage onSwitchToLogin={() => setView('login')} />;
  }

  if (view === 'forgot-password') {
    return <ForgotPasswordPage onSwitchToLogin={() => setView('login')} />;
  }

  return (
    <LoginPage
      oauthError={oauthError}
      onLoginSuccess={handleLoginSuccess}
      onSwitchToRegister={() => setView('register')}
      onSwitchToForgotPassword={() => setView('forgot-password')}
    />
  );
}

export default App;
