import React, { useState, useEffect } from 'react';
import { Outlet, useNavigate, useLocation } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import toast from 'react-hot-toast';
import { LayoutDashboard, Users, ClipboardList, MessageSquare, Menu, X, LogOut, Dumbbell, Utensils } from 'lucide-react';
import Logo from '../components/Logo';
import NotificationsMenu from '../components/NotificationsMenu';

const DoctorLayout: React.FC = () => {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isCollapsed, setIsCollapsed] = useState(() => {
    return localStorage.getItem('healix_doctor_sidebar_collapsed') === 'true';
  });

  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    localStorage.setItem('healix_doctor_sidebar_collapsed', String(isCollapsed));
  }, [isCollapsed]);

  const handleLogout = async () => {
    const loadingToast = toast.loading('جاري تسجيل الخروج...');
    try {
        const { error } = await supabase.auth.signOut();
        if (error) throw error;
        
        toast.success('تم تسجيل الخروج بنجاح', { id: loadingToast });
        navigate('/login', { replace: true });
    } catch (error: any) {
        toast.error('حدث خطأ أثناء تسجيل الخروج', { id: loadingToast });
    }
  };

  const menuItems = [
    { label: 'الرئيسية', icon: LayoutDashboard, path: '/doctor-dashboard' },
    { label: 'أبطالي', icon: Users, path: '/doctor-dashboard/clients' },
    { label: 'المتابعة اليومية', icon: ClipboardList, path: '/doctor-dashboard/performance' },
    { label: 'مكتبة الأنظمة الغذائية', icon: Utensils, path: '/doctor-dashboard/nutrition-templates' },
    { label: 'مكتبة التمارين', icon: Dumbbell, path: '/doctor-dashboard/exercises' },
    { label: 'المحادثات', icon: MessageSquare, path: '/doctor-dashboard/chat' },
  ];  

  return (
    <div className="flex h-screen bg-gray-50 font-tajawal text-right overflow-hidden" dir="rtl">
      
      {/* Sidebar - القائمة الجانبية (White background matching Admin Layout) */}
      <aside className={`
        fixed inset-y-0 right-0 bg-white border-l border-gray-200 z-[100] flex flex-col transition-all duration-300 md:relative md:translate-x-0
        ${isCollapsed ? 'md:w-20' : 'md:w-64'} w-64
        ${isMobileMenuOpen ? 'translate-x-0 shadow-2xl' : 'translate-x-full'}
      `}>
        {/* Header Logo */}
        <div className={`p-4 border-b border-gray-100 flex items-center justify-between h-[73px] ${isCollapsed ? 'md:justify-center' : ''}`}>
          <div className="flex items-center gap-3 overflow-hidden">
            <div className="w-10 h-10 bg-forest rounded-xl flex items-center justify-center font-black text-white shrink-0">D</div>
            {!isCollapsed && <h1 className="text-lg font-black text-forest truncate">لوحة الدكتور</h1>}
          </div>
          <button className="md:hidden text-gray-400" onClick={() => setIsMobileMenuOpen(false)}>
            <X size={24} />
          </button>
        </div>

        {/* Navigation Items */}
        <nav className="flex-1 p-3 space-y-1 overflow-y-auto scrollbar-hide">
          {menuItems.map((item) => {
            const IconComponent = item.icon;
            const isActive = location.pathname === item.path;

            return (
              <button
                key={item.path}
                onClick={() => { navigate(item.path); setIsMobileMenuOpen(false); }}
                title={isCollapsed ? item.label : undefined}
                className={`w-full flex items-center gap-3 px-3.5 py-3 rounded-xl font-bold transition-all text-sm
                  ${isCollapsed ? 'md:justify-center md:px-0' : ''}
                  ${isActive 
                    ? 'bg-forest text-white shadow-md' 
                    : 'text-gray-500 hover:bg-gray-50 hover:text-forest'
                  }`}
              >
                <IconComponent size={20} className="shrink-0" />
                {!isCollapsed && <span className="truncate">{item.label}</span>}
              </button>
            );
          })}
        </nav>

        {/* Logout Footer */}
        <div className="p-3 border-t border-gray-100">
          <button 
            onClick={handleLogout}
            title={isCollapsed ? "خروج" : undefined}
            className={`flex items-center gap-3 w-full px-3.5 py-3 text-red-500 hover:bg-red-50 rounded-xl transition-colors font-bold text-sm ${isCollapsed ? 'md:justify-center md:px-0' : ''}`}
          >
            <LogOut size={20} className="shrink-0" />
            {!isCollapsed && <span className="truncate">خروج</span>}
          </button>
        </div>
      </aside>

      {/* Main Content - المحتوى الرئيسي */}
      <div className="flex-1 flex flex-col min-w-0 bg-gray-50 h-full">
        <header className="h-[73px] bg-white border-b border-gray-200 px-4 md:px-6 flex items-center justify-between shadow-sm z-40 shrink-0">
          <div className="flex items-center gap-3">
            {/* Mobile menu toggle */}
            <button className="md:hidden p-2 bg-gray-50 rounded-xl text-forest" onClick={() => setIsMobileMenuOpen(true)}>
              <Menu size={24} />
            </button>

            {/* Desktop sidebar collapse toggle button */}
            <button
              onClick={() => setIsCollapsed(!isCollapsed)}
              className="hidden md:flex p-2 bg-gray-50 hover:bg-gray-100 text-forest rounded-xl border border-gray-200/80 transition-all active:scale-95"
              title={isCollapsed ? "إظهار القائمة الجانبية" : "إخفاء القائمة الجانبية"}
            >
              <Menu size={20} />
            </button>

            <div className="hidden md:block">
              <h2 className="font-bold text-gray-700">مرحباً بك، دكتور 👋</h2>
              <p className="text-xs text-gray-400">تابع نشاط أبطالك اليوم في العيادة الذكية</p>
            </div>
          </div>

          <div className="md:hidden flex items-center gap-2">
            <div className="bg-forest p-1 rounded"><Logo className="h-6 w-6" /></div>
            <span className="font-bold text-forest">هيليكس</span>
          </div>

          <div className="flex items-center gap-4">
            <div className="bg-gray-50 rounded-xl border border-gray-100 p-0.5">
              <NotificationsMenu isAdmin={false} />
            </div>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto p-4 md:p-8">
          <div className="max-w-7xl mx-auto">
            <Outlet />
          </div>
        </main>
      </div>

      {/* Mobile Overlay */}
      {isMobileMenuOpen && (
        <div className="fixed inset-0 bg-black/50 z-50 md:hidden" onClick={() => setIsMobileMenuOpen(false)} />
      )}
    </div>
  );
};

export default DoctorLayout;