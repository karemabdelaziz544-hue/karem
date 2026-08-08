import React, { useEffect, useState, useMemo } from 'react';
import { supabase } from '../../lib/supabase';
import { useNavigate } from 'react-router-dom';
import { Search, User, ChevronLeft, Activity, AlertCircle, CheckCircle2, Dumbbell, Sparkles, Clock, FilePlus } from 'lucide-react';

import Avatar from '../../components/Avatar';

export type DoctorFilterTab = 'all' | 'needs_plan' | 'active' | 'expired';

const DoctorClients: React.FC = () => {
  const [clients, setClients] = useState<any[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterTab, setFilterTab] = useState<DoctorFilterTab>('all');
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    fetchMyClients();
  }, []);

  const fetchMyClients = async () => {
    setLoading(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      // جلب العملاء المحولين لهذا الدكتور فقط مع الخطط المرتبطة بهم
      const { data } = await supabase
        .from('profiles')
        .select('*, plans(id, title, status, plan_type, created_at)')
        .eq('role', 'client')
        .eq('assigned_doctor_id', user.id)
        .order('created_at', { ascending: false });
      setClients(data || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  // 📊 حساب الأعداد لكل تصنيف في فلتر الطبيب
  const counts = useMemo(() => {
    let all = clients.length;
    let needsPlan = 0;
    let activeWithPlan = 0;
    let expired = 0;

    const now = new Date();

    clients.forEach((c) => {
      const isExpired =
        c.subscription_status === 'expired' ||
        (c.subscription_end_date && new Date(c.subscription_end_date) < now && c.subscription_status !== 'active');

      if (isExpired) {
        expired++;
        return;
      }

      const isActive =
        c.subscription_status === 'active' ||
        (c.subscription_end_date && new Date(c.subscription_end_date) >= now);

      if (isActive) {
        const activePlans = c.plans ? c.plans.filter((p: any) => p.status === 'active') : [];
        if (!c.plans || c.plans.length === 0 || activePlans.length === 0) {
          needsPlan++;
        } else {
          activeWithPlan++;
        }
      }
    });

    return { all, needsPlan, activeWithPlan, expired };
  }, [clients]);

  // 🔍 تصفية العملاء بناءً على البحث والفلتر المختار
  const filtered = useMemo(() => {
    return clients.filter((c) => {
      const matchesSearch = c.full_name && c.full_name.toLowerCase().includes(searchTerm.toLowerCase());
      if (!matchesSearch) return false;

      const now = new Date();
      const isExpired =
        c.subscription_status === 'expired' ||
        (c.subscription_end_date && new Date(c.subscription_end_date) < now && c.subscription_status !== 'active');

      const isActive =
        c.subscription_status === 'active' ||
        (c.subscription_end_date && new Date(c.subscription_end_date) >= now);

      const activePlans = c.plans ? c.plans.filter((p: any) => p.status === 'active') : [];
      const needsPlan = isActive && (!c.plans || c.plans.length === 0 || activePlans.length === 0);
      const activeWithPlan = isActive && c.plans && activePlans.length > 0;

      if (filterTab === 'needs_plan') return needsPlan;
      if (filterTab === 'active') return activeWithPlan;
      if (filterTab === 'expired') return isExpired;

      return true;
    });
  }, [clients, searchTerm, filterTab]);

  // 🏷️ شارة حالة العميل لدى الطبيب
  const getDoctorClientBadge = (client: any) => {
    const now = new Date();
    const isExpired =
      client.subscription_status === 'expired' ||
      (client.subscription_end_date && new Date(client.subscription_end_date) < now && client.subscription_status !== 'active');

    if (isExpired) {
      return {
        label: 'اشتراك منتهي 🔴',
        className: 'bg-rose-50 text-rose-600 border border-rose-100',
        needsPlan: false,
      };
    }

    const isActive =
      client.subscription_status === 'active' ||
      (client.subscription_end_date && new Date(client.subscription_end_date) >= now);

    if (isActive) {
      const activePlans = client.plans ? client.plans.filter((p: any) => p.status === 'active') : [];
      if (!client.plans || client.plans.length === 0 || activePlans.length === 0) {
        return {
          label: 'جديد (محتاج نظام) ⚡',
          className: 'bg-amber-50 text-amber-700 border border-amber-300 animate-pulse font-black',
          needsPlan: true,
        };
      }

      return {
        label: 'مشترك نشط مع نظام 🟢',
        className: 'bg-emerald-50 text-emerald-600 border border-emerald-100',
        needsPlan: false,
      };
    }

    return {
      label: 'غير مشترك',
      className: 'bg-slate-100 text-slate-500 border border-slate-200',
      needsPlan: false,
    };
  };

  return (
    <div className="space-y-6 font-tajawal pb-20">
      {/* الهيدر والبحث */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-2xl font-black text-slate-800">قائمة المتدربين والأبطال 🦁</h1>
          <p className="text-xs font-bold text-slate-400 mt-1">متابعة المتدربين الجدد وإرسال الخُطط الغذائية والرياضية</p>
        </div>

        <div className="relative w-full md:w-80">
          <Search className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
          <input 
            type="text" 
            placeholder="ابحث عن متدرب بالاسم..." 
            className="w-full pr-10 pl-4 py-2.5 rounded-2xl border border-slate-200 bg-white outline-none focus:ring-2 focus:ring-forest/20 text-xs font-bold shadow-sm"
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
      </div>

      {/* 🔘 أشرطة الفلترة الحية للدكتور */}
      <div className="flex flex-wrap items-center gap-2 bg-white p-2.5 rounded-2xl shadow-sm border border-slate-100">
        <button
          onClick={() => setFilterTab('all')}
          className={`px-4 py-2.5 rounded-xl text-xs font-black transition-all flex items-center gap-2 ${
            filterTab === 'all'
              ? 'bg-slate-800 text-white shadow-md'
              : 'text-slate-600 hover:bg-slate-50'
          }`}
        >
          <span>الكل</span>
          <span className={`px-2 py-0.5 rounded-full text-[10px] ${filterTab === 'all' ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-700'}`}>
            {counts.all}
          </span>
        </button>

        <button
          onClick={() => setFilterTab('needs_plan')}
          className={`px-4 py-2.5 rounded-xl text-xs font-black transition-all flex items-center gap-2 ${
            filterTab === 'needs_plan'
              ? 'bg-amber-500 text-white shadow-md shadow-amber-500/20'
              : 'text-slate-600 hover:bg-slate-50'
          }`}
        >
          <AlertCircle size={14} className={filterTab === 'needs_plan' ? 'text-white' : 'text-amber-500'} />
          <span>عميل جديد (محتاج نظام)</span>
          <span className={`px-2 py-0.5 rounded-full text-[10px] ${filterTab === 'needs_plan' ? 'bg-white/20 text-white' : 'bg-amber-100 text-amber-800 font-bold'}`}>
            {counts.needsPlan}
          </span>
        </button>

        <button
          onClick={() => setFilterTab('active')}
          className={`px-4 py-2.5 rounded-xl text-xs font-black transition-all flex items-center gap-2 ${
            filterTab === 'active'
              ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/20'
              : 'text-slate-600 hover:bg-slate-50'
          }`}
        >
          <span>عملاء معانا (نشطين)</span>
          <span className={`px-2 py-0.5 rounded-full text-[10px] ${filterTab === 'active' ? 'bg-white/20 text-white' : 'bg-emerald-100 text-emerald-800'}`}>
            {counts.activeWithPlan}
          </span>
        </button>

        <button
          onClick={() => setFilterTab('expired')}
          className={`px-4 py-2.5 rounded-xl text-xs font-black transition-all flex items-center gap-2 ${
            filterTab === 'expired'
              ? 'bg-rose-600 text-white shadow-md shadow-rose-600/20'
              : 'text-slate-600 hover:bg-slate-50'
          }`}
        >
          <span>اشتراكهم انتهى</span>
          <span className={`px-2 py-0.5 rounded-full text-[10px] ${filterTab === 'expired' ? 'bg-white/20 text-white' : 'bg-rose-100 text-rose-800'}`}>
            {counts.expired}
          </span>
        </button>
      </div>

      {loading ? (
        <div className="p-20 text-center animate-pulse text-forest font-bold">جاري جلب القائمة...</div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map(client => {
            const badge = getDoctorClientBadge(client);
            const activePlans = client.plans ? client.plans.filter((p: any) => p.status === 'active') : [];

            return (
              <div 
                key={client.id}
                onClick={() => navigate(`/doctor-dashboard/client/${client.id}`)}
                className={`bg-white p-5 rounded-[2rem] border transition-all flex flex-col justify-between group cursor-pointer hover:shadow-xl relative overflow-hidden ${
                  badge.needsPlan ? 'border-amber-300 ring-2 ring-amber-400/20' : 'border-slate-100'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-3">
                      <Avatar src={client.avatar_url} name={client.full_name} size="lg" />
                      <div>
                        <h3 className="font-black text-slate-800 text-sm group-hover:text-forest transition-colors line-clamp-1">{client.full_name || 'بدون اسم'}</h3>
                        <p className="text-[10px] text-slate-400 font-bold">
                          انضم: {client.created_at ? new Date(client.created_at).toLocaleDateString('ar-EG') : '---'}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* تفاصيل الخطط والنظام */}
                  <div className="bg-slate-50 p-3 rounded-2xl mb-4 border border-slate-100 text-xs font-bold text-slate-600 space-y-1">
                    <div className="flex justify-between items-center text-[11px]">
                      <span className="text-slate-400">الأنظمة المفعلة:</span>
                      <span className={activePlans.length > 0 ? 'text-forest font-black' : 'text-amber-600 font-black'}>
                        {activePlans.length > 0 ? `${activePlans.length} خطة نشطة` : 'لا توجد خطة مفعلة'}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-slate-100 mt-auto">
                  <span className={`text-[9px] font-black px-3 py-1 rounded-full ${badge.className}`}>
                    {badge.label}
                  </span>

                  <div className="flex items-center gap-1 text-[11px] font-black text-forest group-hover:translate-x-[-2px] transition-transform">
                    <span>عرض التفاصيل</span>
                    <ChevronLeft size={14} />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {!loading && filtered.length === 0 && (
        <div className="text-center py-20 text-slate-400 bg-white rounded-[3rem] border-2 border-dashed border-slate-100">
          <Search size={40} className="mx-auto mb-4 opacity-10" />
          <p className="font-bold text-sm">لا يوجد نتائج تطابق الفلتر أو البحث</p>
        </div>
      )}
    </div>
  );
};

export default DoctorClients;