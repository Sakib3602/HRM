import { useState, useEffect, useContext } from 'react';
import { Outlet, useNavigate, useLocation } from 'react-router-dom';
import { FiMenu, FiBell, FiLogOut, FiUser, FiMessageCircle } from 'react-icons/fi';
import { AuthContext } from '../../Common/AUTH/AuthProvider';

const EmHome = () => {
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [currentTime, setCurrentTime] = useState(new Date());

  const { logOut, user } = useContext(AuthContext)!;
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const formattedDate = currentTime.toLocaleDateString('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  const formattedTime = currentTime.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });

  const menuItems = [
    { id: 'dashboard', emoji: '🏠', label: 'Dashboard', url: '/dashboard/employee' },
    { id: 'quick_tasks', emoji: '📌', label: 'Quick Tasks', url: '/dashboard/employee/tasks' },
    { id: 'daily_checklist', emoji: '✅', label: 'Daily Checklist', url: '/dashboard/employee/checklist' },
    { id: 'job_report', emoji: '📋', label: 'Job Report', url: '/dashboard/employee/job-report' },
    { id: 'incident_report', emoji: '⚠️', label: 'Incident Report', url: '/dashboard/employee/incident-report' },
    { id: 'clock', emoji: '⏱️', label: 'Clock In / Out', url: '/dashboard/employee/clock' },
    { id: 'office_activity', emoji: '📊', label: 'Office Activity', url: '/dashboard/employee/office-activity' },
    { id: 'activity_feed', emoji: '📰', label: 'Activity Feed', url: '/dashboard/employee/activity-feed' },
    { id: 'team_chat', emoji: '💬', label: 'Team Chat', url: '/dashboard/employee/team-chat' },
  ];

  return (
    <div className="poppins-regular flex h-screen bg-[#8FB978] overflow-hidden">
      {/* Sidebar — deep green */}
      <aside
        className={`bg-[#1E3320] border-r border-[#2A4A2C] transition-all duration-300 ease-in-out flex flex-col z-20 shrink-0 ${
          isSidebarOpen ? 'w-64' : 'w-20'
        }`}
      >
        {/* Logo */}
        <div className="h-20 flex items-center justify-center border-b border-[#2A4A2C] shrink-0">
          <div className="flex items-center gap-2.5 cursor-pointer overflow-hidden px-4 w-full">
            <div className="w-10 h-10 rounded-xl bg-[#F2F8EC] flex items-center justify-center text-[#1E3320] shrink-0 text-lg">
                <span className="font-bold">G</span>
            </div>
            <span
              className={`font-bold text-[17px] text-white transition-all duration-300 whitespace-nowrap ${
                isSidebarOpen ? 'opacity-100 w-auto' : 'opacity-0 w-0 overflow-hidden'
              }`}
            >
              Genesys <span className="text-[#A9C98F]">HRM</span>
            </span>
          </div>
        </div>

        {/* Menu */}
        <nav className="flex-1 overflow-y-auto py-5 px-3 flex flex-col gap-1 custom-scrollbar">
          {menuItems.map((item) => {
            const isActive = location.pathname === item.url;
            return (
              <button
                key={item.id}
                onClick={() => navigate(item.url)}
                title={!isSidebarOpen ? item.label : undefined}
                className={`flex items-center rounded-xl transition-colors duration-200 ${
                  isSidebarOpen ? 'px-3.5 py-2.5 gap-3' : 'w-12 h-12 justify-center mx-auto'
                } ${
                  isActive
                    ? 'bg-[#F2F8EC] text-[#1E3320] font-semibold'
                    : 'text-white hover:bg-[#2A4A2C]'
                }`}
              >
                <span className="shrink-0 text-lg leading-none">{item.emoji}</span>
                <span
                  className={`text-sm transition-all duration-300 truncate ${
                    isSidebarOpen ? 'opacity-100 w-full block text-left' : 'opacity-0 w-0 hidden'
                  } ${isActive ? 'text-[#1E3320]' : 'text-white'}`}
                >
                  {item.label}
                </span>
                {isActive && isSidebarOpen && (
                  <span className="ml-auto w-1.5 h-1.5 rounded-full bg-[#1E3320] shrink-0" />
                )}
              </button>
            );
          })}
        </nav>

        {/* Logout */}
        <div className="p-3 border-t border-[#2A4A2C] shrink-0">
          <button
            onClick={() => logOut()}
            title={!isSidebarOpen ? 'Logout' : undefined}
            className={`flex items-center w-full rounded-xl transition-colors duration-200 text-rose-300 hover:bg-rose-500/10 ${
              isSidebarOpen ? 'px-3.5 py-2.5 gap-3' : 'w-12 h-12 justify-center mx-auto'
            }`}
          >
            <FiLogOut size={19} className="shrink-0" />
            <span
              className={`text-sm font-medium transition-all duration-300 truncate ${
                isSidebarOpen ? 'opacity-100 w-full block text-left' : 'opacity-0 w-0 hidden'
              }`}
            >
              Logout
            </span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Navbar */}
        <header className="h-20 bg-white border-b border-[#E4E9E4] flex items-center justify-between px-6 shrink-0 z-10">
          <div className="flex items-center gap-4">
            <button
              onClick={() => setIsSidebarOpen(!isSidebarOpen)}
              className="p-2 rounded-lg text-[#6B7D6B] hover:bg-[#F2F8EC] hover:text-[#2C3E2F] transition-colors"
            >
              <FiMenu size={22} />
            </button>

            <div className="hidden md:flex flex-col ml-1">
              <span className="text-[15px] font-bold text-[#2C3E2F]">Employee Dashboard</span>
              <span className="text-[12.5px] font-medium text-[#9CAA9C]">
                {formattedDate}
                <span className="mx-1.5 text-[#DDEAC5]">|</span>
                <span className="text-[#4F7A3D] font-semibold">{formattedTime}</span>
              </span>
            </div>
          </div>

          <div className="flex items-center gap-6">
            <div className="flex items-center gap-4 border-l border-[#E4E9E4] pl-6">
              <button className="text-[#6B7D6B] hover:text-[#2C3E2F] transition-colors">
                <FiMessageCircle size={20} />
              </button>
              <button className="relative text-[#6B7D6B] hover:text-[#2C3E2F] transition-colors">
                <FiBell size={20} />
                <span className="absolute -top-0.5 -right-0.5 w-2 h-2 bg-rose-500 rounded-full border border-white" />
              </button>
            </div>

            <div className="flex items-center gap-3 pl-2">
              <div className="w-10 h-10 rounded-full bg-[#E8F2D9] text-[#4F7A3D] flex items-center justify-center font-bold shadow-sm cursor-pointer hover:bg-[#DDEAC5] transition-colors">
                {user?.name ? user.name.charAt(0).toUpperCase() : <FiUser size={18} />}
              </div>
            </div>
          </div>
        </header>

        <main className="flex-1 overflow-auto px-8 py-6 bg-[#F2F8EC]">
          <Outlet />
        </main>
      </div>
    </div>
  );
};

export default EmHome;