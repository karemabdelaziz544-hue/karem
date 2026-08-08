import React from 'react';
import { useFamily } from '../contexts/FamilyContext';
import { supabase } from '../lib/supabase';
import { LogOut } from 'lucide-react';
import VisitorChatWidget from '../components/VisitorChatWidget';

export const Dashboard: React.FC = () => {
  const { currentProfile } = useFamily();

  const handleLogout = async () => {
    try {
      await supabase.auth.signOut();
      window.location.href = '/login';
    } catch (e) {
      console.error(e);
    }
  };

  const openSupportChat = () => {
    window.dispatchEvent(new CustomEvent('open-chat'));
  };

  const scrollToTimeline = () => {
    const el = document.getElementById('how-it-works');
    if (el) {
      el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <div className="font-tajawal bg-[#f9f9ff] text-[#111c2c] min-h-screen overflow-x-hidden" dir="rtl">
      
      {/* Top Navigation Bar */}
      <header className="bg-white/70 backdrop-blur-xl border-b border-[#123430]/10 sticky top-0 z-50 h-20">
        <nav className="flex flex-row justify-between items-center w-full px-6 md:px-16 max-w-[1440px] mx-auto h-full">
          
          {/* Logo (Right for RTL) */}
          <div className="flex items-center gap-3">
            <span className="font-extrabold text-3xl text-[#123430] tracking-tight">Healix</span>
            <span className="text-[11px] font-bold text-[#9d4300] bg-[#fd761a]/10 px-2.5 py-0.5 rounded-full">Mobile App</span>
          </div>

          {/* Profile & Actions (Left) */}
          <div className="flex items-center gap-6">
            <div className="flex items-center gap-3 bg-[#2a4b46]/5 px-4 py-2 rounded-full border border-[#123430]/5">
              <div className="text-left leading-tight hidden md:block">
                <p className="text-sm font-bold text-[#123430]">{currentProfile?.full_name || 'اسم العميل'}</p>
                <p className="text-xs text-[#414847]">عضو بلاتيني</p>
              </div>
              <div className="w-10 h-10 rounded-full bg-[#123430] flex items-center justify-center text-white overflow-hidden shadow-sm font-bold text-base">
                {currentProfile?.avatar_url ? (
                  <img src={currentProfile.avatar_url} alt="Profile" className="w-full h-full object-cover" />
                ) : (
                  <span>{currentProfile?.full_name?.charAt(0) || 'ح'}</span>
                )}
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button 
                onClick={handleLogout}
                className="flex items-center gap-2 px-4 py-2 rounded-full text-slate-500 hover:text-red-600 hover:bg-red-50 transition-colors border border-slate-200 text-sm font-bold"
                title="تسجيل الخروج"
              >
                <LogOut size={16} />
                <span className="hidden sm:inline">خروج</span>
              </button>
            </div>
          </div>

        </nav>
      </header>

      <main className="max-w-[1440px] mx-auto px-6 md:px-16">
        
        {/* Hero Section */}
        <section className="mt-12 py-16 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center transition-all duration-1000 opacity-100 translate-y-0">
          
          <div className="lg:col-span-7 space-y-6 text-right">
            <h1 className="text-4xl md:text-5xl lg:text-6xl font-extrabold text-[#123430] leading-tight">
              رحلتك الصحية تبدأ من <br />
              تطبيق <span className="text-[#9d4300]">Healix</span>
            </h1>

            <p className="text-lg md:text-xl text-[#414847] max-w-2xl leading-relaxed">
              جميع المميزات اليومية، المتابعة الصحية، الذكاء الاصطناعي، والخطة الغذائية أصبحت متوفرة داخل تطبيق Healix Mobile. انضم إلى الآلاف الذين غيروا حياتهم باستخدام Sanctuary الذكي.
            </p>

            <div className="flex flex-wrap gap-4 pt-4">
              <a 
                href="https://expo.dev/artifacts/eas/_qt9jXWbBiKELq7roZ9QNXdARa6JukiCl2SaGpJX7OE.apk"
                target="_blank"
                rel="noreferrer"
                className="bg-[#123430] hover:bg-[#2a4b46] text-white px-10 py-5 rounded-full font-bold flex items-center gap-3 shadow-lg shadow-[#123430]/20 hover:scale-[1.02] transition-transform text-base"
              >
                <span>تحميل التطبيق</span>
                <span className="material-symbols-outlined">download</span>
              </a>

              <button 
                onClick={scrollToTimeline}
                className="border-2 border-[#123430] text-[#123430] px-8 py-5 rounded-full font-bold hover:bg-[#123430]/5 transition-colors text-base"
              >
                عرض خطوات التثبيت
              </button>
            </div>

            {/* QR Card */}
            <div className="pt-8">
              <div className="glass-card p-6 inline-flex items-center gap-8 rounded-3xl">
                <div className="bg-white p-2 rounded-2xl border border-[#717977]/10 shadow-sm">
                  <img 
                    className="w-32 h-32" 
                    alt="QR Code" 
                    src="https://lh3.googleusercontent.com/aida-public/AB6AXuCwnD8Sj5qUzCsk_4uCxRQgxzfn0r4D0CQXVUSYoPTgDm-Pu9p2yGgKEmFEaZ9VT2wrOS0bc9bsMgjAGIl6WPgmxuvhVazy0iWTJN_6uwF9lnWgzIOkMho_WEU_BP0qxFEPo92PnRciPveaNaJacxDIKysW1UzrNfXWnwCUfwvMjWONGkW0M4Fslmf80HPnHgm3OAEkXV3xv8cTDkxHpKWl6gWOY3g38pwcVk43qOTmxgCtUgV26R12" 
                  />
                </div>

                <div className="space-y-3">
                  <p className="text-xl font-bold text-[#123430]">Scan to Download</p>
                  <div className="flex gap-2">
                    <div className="bg-black text-white px-4 py-2 rounded-lg flex items-center gap-2 cursor-pointer hover:opacity-80">
                      <span className="material-symbols-outlined text-xl">file_download</span>
                      <span className="text-[10px] leading-tight">Download on the<br /><strong className="text-xs">App Store</strong></span>
                    </div>
                    <div className="bg-black text-white px-4 py-2 rounded-lg flex items-center gap-2 cursor-pointer hover:opacity-80">
                      <span className="material-symbols-outlined text-xl">cloud_download</span>
                      <span className="text-[10px] leading-tight">GET IT ON<br /><strong className="text-xs">Google Play</strong></span>
                    </div>
                  </div>
                </div>

              </div>
            </div>

          </div>

          <div className="lg:col-span-5 relative flex justify-center">
            <div className="absolute inset-0 bg-[#123430]/5 rounded-full blur-[100px] -z-10"></div>
            <div className="relative animate-float">
              <img 
                alt="Healix Onboarding Illustration" 
                className="max-w-full h-auto drop-shadow-2xl rounded-[32px] overflow-hidden border-8 border-white/20 backdrop-blur-sm object-cover" 
                src="https://lh3.googleusercontent.com/aida/AP1WRLtgTkyr_lqzJpcjwQIHw86JDeuXhQSB0eTl1PRqhitwJRnl2MaizBeDpBsCZieR6V9qctq56-PqTTBvhKgLH7gOyj0scc6j0shdYWwaLZbfeaajChEaukPXquAkmGubOcqbhT6C58elGvwbQE8EPwDTg9-h7CohGKtspHB1y8_X_TO-XiuoQBPBKDrIBkJD_E77pOQMPBUxSp-HH6Toai4h7H8QH0jWIlhZW9X6577i-vIC0TZzeAnPPCg" 
              />
              
              {/* Decorative floating element */}
              <div className="absolute -top-10 -right-10 glass-card p-4 rounded-2xl flex items-center gap-3 animate-bounce">
                <div className="w-10 h-10 bg-[#9d4300]/10 text-[#9d4300] rounded-full flex items-center justify-center">
                  <span className="material-symbols-outlined">bolt</span>
                </div>
                <span className="font-bold text-[#123430]">Live Dashboard Active</span>
              </div>
            </div>
          </div>

        </section>

        {/* Features Grid */}
        <section className="py-20 transition-all duration-1000 opacity-100 translate-y-0">
          <div className="text-center mb-16 space-y-2">
            <h2 className="text-3xl md:text-4xl font-extrabold text-[#123430]">تجربة صحية متكاملة</h2>
            <p className="text-lg text-[#414847]">كل ما تحتاجه في مكان واحد، مدعومًا بالذكاء الاصطناعي</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            
            {/* Food Plan */}
            <div className="glass-card p-8 rounded-[32px] text-right group">
              <div className="w-14 h-14 bg-[#123430]/10 rounded-2xl flex items-center justify-center text-[#123430] mb-6 transition-colors group-hover:bg-[#123430] group-hover:text-white">
                <span className="material-symbols-outlined text-3xl">restaurant</span>
              </div>
              <h3 className="text-xl font-bold text-[#123430] mb-2">الخطة الغذائية</h3>
              <p className="text-[#414847] text-base leading-relaxed">وجبات مخصصة بناءً على احتياجاتك اليومية والنشاط البدني.</p>
            </div>

            {/* Workout */}
            <div className="glass-card p-8 rounded-[32px] text-right group">
              <div className="w-14 h-14 bg-[#123430]/10 rounded-2xl flex items-center justify-center text-[#123430] mb-6 transition-colors group-hover:bg-[#123430] group-hover:text-white">
                <span className="material-symbols-outlined text-3xl">fitness_center</span>
              </div>
              <h3 className="text-xl font-bold text-[#123430] mb-2">البرنامج التدريبي</h3>
              <p className="text-[#414847] text-base leading-relaxed">تمارين رياضية مصممة خصيصاً لمستوى لياقتك الحالي.</p>
            </div>

            {/* AI Coach */}
            <div className="glass-card p-8 rounded-[32px] text-right group border-[#9d4300]/20 bg-[#fd761a]/5">
              <div className="w-14 h-14 bg-[#9d4300]/10 rounded-2xl flex items-center justify-center text-[#9d4300] mb-6 group-hover:bg-[#9d4300] group-hover:text-white transition-colors">
                <span className="material-symbols-outlined text-3xl">smart_toy</span>
              </div>
              <h3 className="text-xl font-bold text-[#9d4300] mb-2">Healix AI</h3>
              <p className="text-[#414847] text-base leading-relaxed">مساعد ذكي متاح 24/7 للإجابة على استفساراتك الصحية.</p>
            </div>

            {/* Water */}
            <div className="glass-card p-8 rounded-[32px] text-right group">
              <div className="w-14 h-14 bg-[#123430]/10 rounded-2xl flex items-center justify-center text-[#123430] mb-6 transition-colors group-hover:bg-[#123430] group-hover:text-white">
                <span className="material-symbols-outlined text-3xl">water_drop</span>
              </div>
              <h3 className="text-xl font-bold text-[#123430] mb-2">متابعة المياه</h3>
              <p className="text-[#414847] text-base leading-relaxed">تنبيهات ذكية لضمان بقائك مرتوياً طوال اليوم.</p>
            </div>

            {/* Health Score */}
            <div className="glass-card p-8 rounded-[32px] text-right group">
              <div className="w-14 h-14 bg-[#123430]/10 rounded-2xl flex items-center justify-center text-[#123430] mb-6 transition-colors group-hover:bg-[#123430] group-hover:text-white">
                <span className="material-symbols-outlined text-3xl">analytics</span>
              </div>
              <h3 className="text-xl font-bold text-[#123430] mb-2">Health Score</h3>
              <p className="text-[#414847] text-base leading-relaxed">تحليل دقيق لصحتك العامة وتتبع التقدم الأسبوعي.</p>
            </div>

            {/* Doctor Connect */}
            <div className="glass-card p-8 rounded-[32px] text-right group">
              <div className="w-14 h-14 bg-[#123430]/10 rounded-2xl flex items-center justify-center text-[#123430] mb-6 transition-colors group-hover:bg-[#123430] group-hover:text-white">
                <span className="material-symbols-outlined text-3xl">medical_services</span>
              </div>
              <h3 className="text-xl font-bold text-[#123430] mb-2">التواصل مع الطبيب</h3>
              <p className="text-[#414847] text-base leading-relaxed">استشارات مباشرة مع نخبة من الأطباء في أي وقت.</p>
            </div>

            {/* Records */}
            <div className="glass-card p-8 rounded-[32px] text-right group">
              <div className="w-14 h-14 bg-[#123430]/10 rounded-2xl flex items-center justify-center text-[#123430] mb-6 transition-colors group-hover:bg-[#123430] group-hover:text-white">
                <span className="material-symbols-outlined text-3xl">folder_shared</span>
              </div>
              <h3 className="text-xl font-bold text-[#123430] mb-2">الملف الطبي</h3>
              <p className="text-[#414847] text-base leading-relaxed">تخزين آمن ومشفر لكافة سجلاتك ونتائج فحوصاتك.</p>
            </div>

            {/* Activity */}
            <div className="glass-card p-8 rounded-[32px] text-right group">
              <div className="w-14 h-14 bg-[#123430]/10 rounded-2xl flex items-center justify-center text-[#123430] mb-6 transition-colors group-hover:bg-[#123430] group-hover:text-white">
                <span className="material-symbols-outlined text-3xl">monitoring</span>
              </div>
              <h3 className="text-xl font-bold text-[#123430] mb-2">النشاط اليومي</h3>
              <p className="text-[#414847] text-base leading-relaxed">مزامنة تلقائية لخطواتك وسعراتك من الأجهزة القابلة للارتداء.</p>
            </div>

          </div>
        </section>

        {/* Horizontal Timeline */}
        <section id="how-it-works" className="py-20 overflow-hidden pb-12 transition-all duration-1000 opacity-100 translate-y-0 scroll-mt-24">
          <div className="text-center mb-16 space-y-3">
            <h2 className="text-3xl md:text-4xl font-extrabold text-[#123430] tracking-tight">كيف تبدأ رحلتك؟</h2>
            <p className="text-[#414847] text-lg tracking-wide">5 خطوات بسيطة تفصلك عن الرفاهية الكاملة</p>
          </div>

          <div className="relative pt-12 overflow-x-auto pb-6 hide-scrollbar">
            <div className="relative min-w-[1000px] px-4">
              
              {/* The Rail */}
              <div className="absolute top-[24px] left-8 right-8 h-1 bg-[#123430]/10"></div>

              <div className="flex justify-between items-start relative z-10">
                
                {/* Step 1 */}
                <div className="flex flex-col items-center gap-6 w-1/5 group">
                  <div className="w-12 h-12 rounded-full bg-white border-4 border-[#123430] flex items-center justify-center text-[#123430] font-bold shadow-md transition-transform group-hover:scale-125 active-node">1</div>
                  <div className="text-center px-4">
                    <h4 className="text-lg font-bold text-[#123430] mb-2">تحميل التطبيق</h4>
                    <p className="text-[#414847] text-sm leading-relaxed">من متجر التطبيقات المناسب لجهازك.</p>
                  </div>
                </div>

                {/* Step 2 */}
                <div className="flex flex-col items-center gap-6 w-1/5 group">
                  <div className="w-12 h-12 rounded-full bg-white border-2 border-[#123430]/20 flex items-center justify-center text-[#123430]/40 font-bold transition-transform group-hover:border-[#123430] group-hover:text-[#123430]">2</div>
                  <div className="text-center px-4">
                    <h4 className="text-lg font-bold text-[#123430] mb-2">تسجيل الدخول</h4>
                    <p className="text-[#414847] text-sm leading-relaxed">استخدم بياناتك الحالية للوصول لحسابك.</p>
                  </div>
                </div>

                {/* Step 3 */}
                <div className="flex flex-col items-center gap-6 w-1/5 group">
                  <div className="w-12 h-12 rounded-full bg-white border-2 border-[#123430]/20 flex items-center justify-center text-[#123430]/40 font-bold transition-transform group-hover:border-[#123430] group-hover:text-[#123430]">3</div>
                  <div className="text-center px-4">
                    <h4 className="text-lg font-bold text-[#123430] mb-2">إكمال الملف</h4>
                    <p className="text-[#414847] text-sm leading-relaxed">تأكد من تحديث قياساتك الحيوية.</p>
                  </div>
                </div>

                {/* Step 4 */}
                <div className="flex flex-col items-center gap-6 w-1/5 group">
                  <div className="w-12 h-12 rounded-full bg-white border-2 border-[#123430]/20 flex items-center justify-center text-[#123430]/40 font-bold transition-transform group-hover:border-[#123430] group-hover:text-[#123430]">4</div>
                  <div className="text-center px-4">
                    <h4 className="text-lg font-bold text-[#123430] mb-2">استلام الخطة</h4>
                    <p className="text-[#414847] text-sm leading-relaxed">سيقوم Healix AI بتوليد خطتك المخصصة.</p>
                  </div>
                </div>

                {/* Step 5 */}
                <div className="flex flex-col items-center gap-6 w-1/5 group">
                  <div className="w-12 h-12 rounded-full bg-white border-2 border-[#9d4300]/20 flex items-center justify-center text-[#9d4300]/40 font-bold transition-transform group-hover:border-[#9d4300] group-hover:text-[#9d4300]">5</div>
                  <div className="text-center px-4">
                    <h4 className="text-lg font-bold text-[#9d4300] mb-2">ابدأ رحلتك</h4>
                    <p className="text-[#414847] text-sm leading-relaxed">أنت الآن جاهز لتحقيق أهدافك الصحية.</p>
                  </div>
                </div>

              </div>
            </div>
          </div>
        </section>

        {/* Help Section */}
        <section className="my-20 bg-[#2a4b46]/5 rounded-[40px] md:rounded-[64px] p-10 md:p-16 text-center transition-all duration-1000 opacity-100 translate-y-0 border border-[#123430]/10">
          <div className="max-w-3xl mx-auto space-y-6">
            <div className="w-20 h-20 bg-[#9d4300]/10 text-[#9d4300] rounded-full flex items-center justify-center mx-auto mb-6 shadow-inner">
              <span className="material-symbols-outlined text-4xl">support_agent</span>
            </div>
            <h2 className="text-3xl md:text-4xl font-extrabold text-[#123430]">هل تحتاج لمساعدة؟</h2>
            <p className="text-lg text-[#414847] leading-relaxed">فريق الدعم الفني متواجد لمساعدتك في عملية التثبيت أو الإجابة على أي استفسارات تقنية.</p>
            <div className="pt-4">
              <button 
                onClick={openSupportChat}
                className="bg-[#123430] text-white px-12 py-5 rounded-full font-bold text-lg hover:bg-[#2a4b46] transition-all shadow-xl shadow-[#123430]/10 inline-flex items-center gap-3 cursor-pointer"
              >
                <span>تواصل مع خدمة العملاء</span>
                <span className="material-symbols-outlined text-xl">chat</span>
              </button>
            </div>
          </div>
        </section>

      </main>

      {/* Live Visitor / Customer Support Chat Widget */}
      <VisitorChatWidget />
    </div>
  );
};

export default Dashboard;