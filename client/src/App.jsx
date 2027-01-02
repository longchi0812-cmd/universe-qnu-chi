import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import ForgotPasswordPage from './pages/ForgotPasswordPage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import { getCurrentUser, TOKEN_STORAGE_KEY } from './services/authService';
import {
  createChatSocket,
  fetchNotifications,
  markAllNotificationsRead,
} from './services/chatService';

const AdminPage = lazy(() => import('./pages/AdminPage'));
const AiTutorPage = lazy(() => import('./pages/AiTutorPage'));
const CarpoolPage = lazy(() => import('./pages/CarpoolPage'));
const ChatPage = lazy(() => import('./pages/ChatPage'));
const ConductPage = lazy(() => import('./pages/ConductPage'));
const CurriculumPage = lazy(() => import('./pages/CurriculumPage'));
const DashboardPage = lazy(() => import('./pages/DashboardPage'));
const DocumentsPage = lazy(() => import('./pages/DocumentsPage'));
const EnrollmentPage = lazy(() => import('./pages/EnrollmentPage'));
const ErrandsPage = lazy(() => import('./pages/ErrandsPage'));
const FeedPage = lazy(() => import('./pages/FeedPage'));
const FriendsPage = lazy(() => import('./pages/FriendsPage'));
const GradesPage = lazy(() => import('./pages/GradesPage'));
const MarketPage = lazy(() => import('./pages/MarketPage'));
const ProfilePage = lazy(() => import('./pages/ProfilePage'));
const QuizPage = lazy(() => import('./pages/QuizPage'));
const ReputationPage = lazy(() => import('./pages/ReputationPage'));
const SchedulePage = lazy(() => import('./pages/SchedulePage'));
const SecondhandPage = lazy(() => import('./pages/SecondhandPage'));
const SyncPage = lazy(() => import('./pages/SyncPage'));
const TuitionPage = lazy(() => import('./pages/TuitionPage'));
const WalletPage = lazy(() => import('./pages/WalletPage'));

const STUDENT_NAV_GROUPS = [
  {
    title: 'Học vụ',
    items: [
      { id: 'dashboard', label: 'Tổng quan học vụ' },
      { id: 'curriculum', label: 'Chương trình đào tạo' },
      { id: 'schedule', label: 'TKB & Lịch thi' },
      { id: 'enrollment', label: 'Đăng ký học phần' },
      { id: 'grades', label: 'Bảng điểm & Nợ môn' },
      { id: 'conduct', label: 'Điểm rèn luyện' },
      { id: 'tuition', label: 'Học phí & Ví UC' },
      { id: 'sync', label: 'Đồng bộ QNU & Classroom' },
    ],
  },
  {
    title: 'Học tập & AI',
    items: [
      { id: 'documents', label: 'Thư viện tài liệu' },
      { id: 'quiz', label: 'Ngân hàng Quiz' },
      { id: 'ai', label: 'Trợ lý AI (Gemini)' },
    ],
  },
  {
    title: 'Cộng đồng',
    items: [
      { id: 'feed', label: 'Bảng tin' },
      { id: 'friends', label: 'Bạn bè' },
      { id: 'chat', label: 'Nhắn tin' },
      { id: 'reputation', label: 'Check-in GPS & Uy tín' },
    ],
  },
  {
    title: 'Ví & Dịch vụ',
    items: [
      { id: 'wallet', label: 'Ví xu UC & Ledger' },
      { id: 'market', label: 'Chợ tài liệu' },
      { id: 'errands', label: 'Nhờ đi hộ' },
      { id: 'secondhand', label: 'Chợ đồ cũ' },
      { id: 'carpool', label: 'Đi chung xe' },
    ],
  },
  {
    title: 'Cá nhân',
    items: [{ id: 'profile', label: 'Hồ sơ cá nhân' }],
  },
];

const ADMIN_NAV_GROUPS = [
  {
    title: 'Quản trị hệ thống',
    items: [
      { id: 'admin-users', label: 'Thống kê & Người dùng' },
      { id: 'admin-schedule', label: 'Xếp TKB tự động' },
      { id: 'admin-grades', label: 'Nhập điểm hàng loạt' },
      { id: 'admin-moderation', label: 'Kiểm duyệt & Kiểm toán' },
    ],
  },
  {
    title: 'Giám sát nội dung',
    items: [
      { id: 'feed', label: 'Bảng tin sinh viên' },
      { id: 'documents', label: 'Thư viện tài liệu' },
    ],
  },
  {
    title: 'Tài khoản',
    items: [{ id: 'profile', label: 'Hồ sơ cá nhân' }],
  },
];

function App() {
  const [view, setView] = useState('login');
  const [activeTab, setActiveTab] = useState('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [user, setUser] = useState(null);
  const [checkingSession, setCheckingSession] = useState(true);
  const [oauthError, setOauthError] = useState('');

  const [socket, setSocket] = useState(null);
  const [onlineUserIds, setOnlineUserIds] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [unreadNotifCount, setUnreadNotifCount] = useState(0);
  const [showNotifMenu, setShowNotifMenu] = useState(false);
  const [toastNotif, setToastNotif] = useState(null);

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
        setActiveTab(
          data.user?.role === 'ADMIN' ? 'admin-users' : 'dashboard'
        );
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
    setActiveTab(
      loggedInUser?.role === 'ADMIN' ? 'admin-users' : 'dashboard'
    );
  };

  useEffect(() => {
    const token = localStorage.getItem(TOKEN_STORAGE_KEY);
    if (!user || !token) {
      setSocket(null);
      return undefined;
    }

    fetchNotifications()
      .then((data) => {
        setNotifications(data.notifications || []);
        setUnreadNotifCount(data.unreadCount || 0);
      })
      .catch(() => {});

    const s = createChatSocket(token);
    setSocket(s);

    s.on('presence:update', ({ onlineUserIds: ids }) => {
      setOnlineUserIds(ids || []);
    });

    s.on('notification:new', (payload) => {
      const notification = payload?.notification || payload;
      if (!notification) return;
      setNotifications((prev) => [notification, ...prev].slice(0, 25));
      setUnreadNotifCount((prev) => prev + 1);
      setToastNotif(notification);
      setTimeout(() => {
        setToastNotif((curr) => (curr === notification ? null : curr));
      }, 4500);
    });

    return () => {
      s.disconnect();
      setSocket(null);
    };
  }, [user?.id]);

  const handleOpenNotifications = async () => {
    const nextOpen = !showNotifMenu;
    setShowNotifMenu(nextOpen);
    if (nextOpen && unreadNotifCount > 0) {
      setUnreadNotifCount(0);
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      await markAllNotificationsRead().catch(() => {});
    }
  };

  const handleLogout = () => {
    localStorage.removeItem(TOKEN_STORAGE_KEY);
    setUser(null);
    setView('login');
    setMobileMenuOpen(false);
  };

  const handleBalanceUpdated = (newBalance) => {
    setUser((prev) => (prev ? { ...prev, ucBalance: newBalance } : prev));
  };

  const navGroupsWithAccount = useMemo(() => {
    if (user?.role === 'ADMIN') {
      return ADMIN_NAV_GROUPS;
    }
    return STUDENT_NAV_GROUPS;
  }, [user?.role]);

  const activeTabLabel = useMemo(() => {
    for (const g of navGroupsWithAccount) {
      const found = g.items.find((i) => i.id === activeTab);
      if (found) return found.label;
    }
    return 'UniVerse QNU';
  }, [navGroupsWithAccount, activeTab]);

  if (checkingSession) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center text-sm text-slate-600">
        Đang kiểm tra phiên đăng nhập...
      </div>
    );
  }

  if (user) {
    const renderActivePage = () => {
      switch (activeTab) {
        case 'dashboard':
          return <DashboardPage user={user} />;
        case 'curriculum':
          return <CurriculumPage user={user} />;
        case 'schedule':
          return <SchedulePage />;
        case 'enrollment':
          return <EnrollmentPage />;
        case 'grades':
          return <GradesPage />;
        case 'conduct':
          return <ConductPage />;
        case 'tuition':
          return <TuitionPage onBalanceUpdated={handleBalanceUpdated} />;
        case 'documents':
          return <DocumentsPage user={user} />;
        case 'feed':
          return <FeedPage user={user} />;
        case 'friends':
          return <FriendsPage />;
        case 'chat':
          return (
            <ChatPage
              user={user}
              socket={socket}
              onlineUserIds={onlineUserIds}
            />
          );
        case 'market':
          return (
            <MarketPage user={user} onBalanceUpdated={handleBalanceUpdated} />
          );
        case 'errands':
          return (
            <ErrandsPage user={user} onBalanceUpdated={handleBalanceUpdated} />
          );
        case 'secondhand':
          return (
            <SecondhandPage
              user={user}
              onBalanceUpdated={handleBalanceUpdated}
            />
          );
        case 'carpool':
          return (
            <CarpoolPage user={user} onBalanceUpdated={handleBalanceUpdated} />
          );
        case 'wallet':
          return <WalletPage onBalanceChange={handleBalanceUpdated} />;
        case 'ai':
          return <AiTutorPage />;
        case 'sync':
          return <SyncPage />;
        case 'quiz':
          return <QuizPage onBalanceUpdated={handleBalanceUpdated} />;
        case 'admin-users':
        case 'admin-schedule':
        case 'admin-grades':
        case 'admin-moderation':
          return user.role === 'ADMIN' ? (
            <AdminPage
              currentUser={user}
              forcedTab={activeTab.replace('admin-', '')}
            />
          ) : (
            <DashboardPage user={user} />
          );
        case 'reputation':
          return <ReputationPage />;
        case 'profile':
        default:
          return (
            <ProfilePage
              initialUser={user}
              onUserUpdated={(updated) => setUser(updated)}
            />
          );
      }
    };

    const sidebarContent = (
      <div className="flex flex-col h-full bg-white border-r border-slate-200 w-64">
        <div className="px-4 py-4 border-b border-slate-200">
          <div className="flex items-center justify-between">
            <span className="font-bold text-blue-700 text-lg tracking-tight">
              UniVerse QNU
            </span>
            <button
              type="button"
              onClick={() => setMobileMenuOpen(false)}
              className="lg:hidden rounded-lg px-2 py-1 text-xs text-slate-500 hover:bg-slate-100"
            >
              ✕
            </button>
          </div>
          <p className="text-xs font-medium text-slate-800 mt-1 truncate">
            {user.fullName}
          </p>
          <p className="text-[11px] text-slate-500">
            {user.studentId || user.email}
          </p>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-4">
          {navGroupsWithAccount.map((group) => (
            <div key={group.title}>
              <p className="px-2.5 mb-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                {group.title}
              </p>
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const isActive = activeTab === item.id;
                  const isAdminItem = item.id.startsWith('admin-');
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setActiveTab(item.id);
                        setMobileMenuOpen(false);
                      }}
                      className={`w-full text-left rounded-lg px-3 py-2 text-xs font-semibold transition-colors ${
                        isActive
                          ? isAdminItem
                            ? 'bg-purple-600 text-white'
                            : 'bg-blue-600 text-white'
                          : isAdminItem
                          ? 'text-purple-700 hover:bg-purple-50'
                          : 'text-slate-700 hover:bg-slate-100'
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="p-3 border-t border-slate-200">
          <button
            type="button"
            onClick={handleLogout}
            className="w-full rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-600 hover:bg-red-100 transition-colors"
          >
            Đăng xuất
          </button>
        </div>
      </div>
    );

    return (
      <div className="min-h-screen bg-slate-50 flex">
        <aside className="hidden lg:block shrink-0 sticky top-0 h-screen">
          {sidebarContent}
        </aside>

        {mobileMenuOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <div
              className="fixed inset-0 bg-slate-900/50"
              onClick={() => setMobileMenuOpen(false)}
            />
            <div className="relative z-10 h-full">{sidebarContent}</div>
          </div>
        )}

        <div className="flex-1 min-w-0 flex flex-col">
          <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200">
            <div className="px-4 sm:px-6 py-3 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(true)}
                  className="lg:hidden rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                >
                  ☰ Menu
                </button>
                <h2 className="text-sm sm:text-base font-bold text-slate-900 truncate">
                  {activeTabLabel}
                </h2>
              </div>

              <div className="flex items-center gap-2.5 shrink-0">
                {user.role === 'ADMIN' ? (
                  <span className="rounded-lg bg-purple-50 border border-purple-200 px-3 py-1.5 text-xs font-bold text-purple-700">
                    Quản trị viên (ADMIN)
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => setActiveTab('wallet')}
                    className="rounded-lg bg-amber-50 border border-amber-200 px-3 py-1.5 text-xs font-bold text-amber-700 hover:bg-amber-100"
                  >
                    {(user.ucBalance ?? 0).toLocaleString('vi-VN')} UC
                  </button>
                )}

                <div className="relative">
                  <button
                    type="button"
                    onClick={handleOpenNotifications}
                    className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                  >
                    Thông báo{' '}
                    {unreadNotifCount > 0 ? `(${unreadNotifCount})` : ''}
                  </button>
                  {showNotifMenu && (
                    <div className="absolute right-0 mt-2 w-72 rounded-xl border border-slate-200 bg-white shadow-lg z-50 overflow-hidden">
                      <div className="px-3.5 py-2 bg-slate-50 border-b border-slate-200 text-xs font-bold text-slate-800">
                        Thông báo tức thì
                      </div>
                      <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
                        {notifications.length === 0 ? (
                          <p className="p-4 text-xs text-slate-500 text-center">
                            Chưa có thông báo nào.
                          </p>
                        ) : (
                          notifications.map((n, idx) => (
                            <button
                              key={n.id || idx}
                              type="button"
                              onClick={() => {
                                setShowNotifMenu(false);
                                if (n.linkTab) setActiveTab(n.linkTab);
                              }}
                              className="w-full text-left px-3.5 py-2.5 hover:bg-slate-50"
                            >
                              <p className="text-xs font-bold text-slate-900">
                                {n.title}
                              </p>
                              <p className="text-xs text-slate-600 line-clamp-2">
                                {n.body}
                              </p>
                            </button>
                          ))
                        )}
                      </div>
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={handleLogout}
                  className="hidden sm:inline-block rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-100 transition-colors"
                >
                  Đăng xuất
                </button>
              </div>
            </div>
          </header>

          {toastNotif && (
            <div className="fixed bottom-4 right-4 z-50 max-w-xs rounded-xl border border-blue-200 bg-white p-3.5 shadow-lg">
              <p className="text-xs font-bold text-blue-700">
                {toastNotif.title}
              </p>
              <p className="text-xs text-slate-700 mt-0.5">{toastNotif.body}</p>
            </div>
          )}

          <main className="flex-1">
            <Suspense
              fallback={
                <div className="p-8 text-center text-sm text-slate-500">
                  Đang tải giao diện...
                </div>
              }
            >
              {renderActivePage()}
            </Suspense>
          </main>
        </div>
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
