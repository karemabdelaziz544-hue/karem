import React, { useEffect, useState, useMemo } from 'react';
import { supabase } from '../../lib/supabase';
import { Search, CheckCircle, ChevronLeft, Users, User, Crown, Phone, Mail, UserPlus, Loader2, Filter, AlertCircle, Clock, Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';
import Avatar from '../../components/Avatar';
import { toast } from 'react-hot-toast';

export type AdminFilterTab = 'all' | 'lead_unsubscribed' | 'new_subscribed' | 'active' | 'expired';

const ClientsPage: React.FC = () => {
  // Stale-While-Revalidate (SWR) cache initialization
  const [users, setUsers] = useState<any[]>(() => {
    try {
      const cached = sessionStorage.getItem('healix_admin_clients');
      const parsed = cached ? JSON.parse(cached) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });
  
  const [doctors, setDoctors] = useState<any[]>(() => {
    try {
      const cached = sessionStorage.getItem('healix_admin_doctors');
      const parsed = cached ? JSON.parse(cached) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });

  const [searchQuery, setSearchQuery] = useState("");
  const [filterTab, setFilterTab] = useState<AdminFilterTab>('all');
  
  const [loading, setLoading] = useState(() => {
    try {
      const cached = sessionStorage.getItem('healix_admin_clients');
      const parsed = cached ? JSON.parse(cached) : [];
      return !Array.isArray(parsed) || parsed.length === 0;
    } catch {
      return true;
    }
  });

  const [assigningId, setAssigningId] = useState<string | null>(null);

  useEffect(() => {
    fetchUsers();
    fetchDoctors();
  }, []);

  const fetchUsers = async () => {
    try {
      const { data, error } = await supabase
        .from('admin_clients_view')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) {
        console.error("Error fetching admin_clients_view:", error);
      }
      const usersData = data || [];
      setUsers(usersData);
      sessionStorage.setItem('healix_admin_clients', JSON.stringify(usersData));
    } catch (err) {
      console.error("Error in fetchUsers:", err);
    } finally {
      setLoading(false);
    }
  };

  const fetchDoctors = async () => {
    try {
      sessionStorage.removeItem('healix_admin_doctors');
      // Fetch every non-client profile explicitly
      const { data, error } = await supabase
        .from('profiles')
        .select('id, full_name, email, role')
        .or('role.eq.doctor,role.eq.Doctor,role.eq.coach');

      console.log('[ClientsPage] fetchDoctors result:', { data, error });

      if (error) {
        console.error("Error fetching doctors:", error);
      }
      const doctorsData = data || [];
      setDoctors(doctorsData);
    } catch (err) {
      console.error("Failed to fetch doctors:", err);
    }
  };

  // 🗂️ خريطة سريعة: doctorId → doctor record
  const doctorMap = useMemo(() => {
    const map = new Map<string, any>();
    doctors.forEach(d => {
      if (d && d.id) map.set(d.id, d);
    });
    return map;
  }, [doctors]);

  // قائمة الأطباء للقائمة المنسدلة
  const allDoctors = useMemo(() => Array.from(doctorMap.values()), [doctorMap]);

  const handleAssignDoctor = async (clientId: string, doctorId: string) => {
    setAssigningId(clientId);
    const targetDoctorId = doctorId === "none" ? null : doctorId;
    const selectedDoc = allDoctors.find(d => d.id === targetDoctorId);

    const { error } = await supabase
      .from('profiles')
      .update({ assigned_doctor_id: targetDoctorId })
      .eq('id', clientId);

    if (!error) {
      toast.success('تم تعيين الدكتور بنجاح');
      setUsers(prev => prev.map(u => u.id === clientId ? { 
        ...u, 
        assigned_doctor_id: targetDoctorId,
        assigned_doctor: selectedDoc || null
      } : u));
    } else {
      toast.error('حدث خطأ أثناء التعيين: ' + (error.message || 'فشل التحديث'));
    }
    setAssigningId(null);
  };

  // 📊 حساب أعداد الفلاتر المختلفة
  const counts = useMemo(() => {
    let all = users.length;
    let leadUnsubscribed = 0;
    let newSubscribed = 0;
    let active = 0;
    let expired = 0;

    const now = new Date();
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    users.forEach((u) => {
      const isExpired =
        u.subscription_status === 'expired' ||
        (u.subscription_end_date && new Date(u.subscription_end_date) < now && u.subscription_status !== 'active');

      if (isExpired) {
        expired++;
        return;
      }

      const isActive =
        u.subscription_status === 'active' ||
        (u.subscription_end_date && new Date(u.subscription_end_date) >= now);

      if (isActive) {
        active++;
        const createdDate = u.created_at ? new Date(u.created_at) : null;
        if (createdDate && createdDate >= thirtyDaysAgo) {
          newSubscribed++;
        }
      } else {
        leadUnsubscribed++;
      }
    });

    return { all, leadUnsubscribed, newSubscribed, active, expired };
  }, [users]);

  // 🔍 تصفية القائمة بناءً على البحث والفلتر المختار
  const filteredUsers = useMemo(() => {
    return users.filter((u) => {
      const matchesSearch =
        (u.full_name && u.full_name.toLowerCase().includes(searchQuery.toLowerCase())) ||
        (u.phone && u.phone.includes(searchQuery)) ||
        (u.email && u.email.toLowerCase().includes(searchQuery.toLowerCase()));

      if (!matchesSearch) return false;

      const now = new Date();
      const thirtyDaysAgo = new Date();
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

      const isExpired =
        u.subscription_status === 'expired' ||
        (u.subscription_end_date && new Date(u.subscription_end_date) < now && u.subscription_status !== 'active');

      const isActive =
        u.subscription_status === 'active' ||
        (u.subscription_end_date && new Date(u.subscription_end_date) >= now);

      const createdDate = u.created_at ? new Date(u.created_at) : null;
      const isNewSubscribed = isActive && createdDate && createdDate >= thirtyDaysAgo;
      const isLeadUnsubscribed = !isActive && !isExpired;

      if (filterTab === 'lead_unsubscribed') return isLeadUnsubscribed;
      if (filterTab === 'new_subscribed') return isNewSubscribed;
      if (filterTab === 'active') return isActive;
      if (filterTab === 'expired') return isExpired;

      return true;
    });
  }, [users, searchQuery, filterTab]);

  // 🏷️ الحصول على شارة العميل المصممة
  const getClientStatusBadge = (user: any) => {
    const now = new Date();
    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const isExpired =
      user.subscription_status === 'expired' ||
      (user.subscription_end_date && new Date(user.subscription_end_date) < now && user.subscription_status !== 'active');

    if (isExpired) {
      return {
        label: 'اشتراك منتهي',
        className: 'bg-rose-50 text-rose-600 border border-rose-100',
      };
    }

    const isActive =
      user.subscription_status === 'active' ||
      (user.subscription_end_date && new Date(user.subscription_end_date) >= now);

    if (isActive) {
      const createdDate = user.created_at ? new Date(user.created_at) : null;
      if (createdDate && createdDate >= thirtyDaysAgo) {
        return {
          label: 'جديد مشترك ✨',
          className: 'bg-amber-50 text-amber-700 border border-amber-200 font-black',
        };
      }
      return {
        label: 'مشترك نشط 🟢',
        className: 'bg-emerald-50 text-emerald-600 border border-emerald-100',
      };
    }

    return {
      label: 'جديد غير مشترك',
      className: 'bg-slate-100 text-slate-600 border border-slate-200',
    };
  };

  if (loading) return <div className="p-10 text-center text-forest font-bold animate-pulse">جاري تحميل العملاء...</div>;

  return (
    <div className="animate-in fade-in duration-500 pb-20">
      {/* الهيدر والبحث */}
      <div className="flex flex-col md:flex-row justify-between items-center mb-6 gap-4">
        <div>
          <h1 className="text-3xl font-black text-forest italic">قائمة العملاء ✨</h1>
          <p className="text-xs font-bold text-slate-400 mt-1">تتبع وإدارة جميع فئات المشتركين والعملاء الجدد</p>
        </div>
        
        <div className="bg-white p-2 rounded-2xl shadow-sm border border-slate-200 flex items-center w-full md:w-96 focus-within:ring-2 focus-within:ring-orange/20 transition-all">
          <Search className="text-slate-400 mr-2" size={20} />
          <input 
            type="text" 
            placeholder="البحث بالاسم أو الرقم أو البريد..." 
            className="bg-transparent outline-none w-full text-sm font-bold"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
      </div>

      {/* 🔘 أشرطة الفلترة الحية (Pills) */}
      <div className="flex flex-wrap items-center gap-2 mb-8 bg-white p-2.5 rounded-2xl shadow-sm border border-slate-100">
        <button
          onClick={() => setFilterTab('all')}
          className={`px-4 py-2.5 rounded-xl text-xs font-black transition-all flex items-center gap-2 ${
            filterTab === 'all'
              ? 'bg-forest text-white shadow-md shadow-forest/20'
              : 'text-slate-600 hover:bg-slate-50'
          }`}
        >
          <span>الكل</span>
          <span className={`px-2 py-0.5 rounded-full text-[10px] ${filterTab === 'all' ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-700'}`}>
            {counts.all}
          </span>
        </button>

        <button
          onClick={() => setFilterTab('lead_unsubscribed')}
          className={`px-4 py-2.5 rounded-xl text-xs font-black transition-all flex items-center gap-2 ${
            filterTab === 'lead_unsubscribed'
              ? 'bg-slate-800 text-white shadow-md'
              : 'text-slate-600 hover:bg-slate-50'
          }`}
        >
          <span>جدد غير مشتركين</span>
          <span className={`px-2 py-0.5 rounded-full text-[10px] ${filterTab === 'lead_unsubscribed' ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-700'}`}>
            {counts.leadUnsubscribed}
          </span>
        </button>

        <button
          onClick={() => setFilterTab('new_subscribed')}
          className={`px-4 py-2.5 rounded-xl text-xs font-black transition-all flex items-center gap-2 ${
            filterTab === 'new_subscribed'
              ? 'bg-orange text-white shadow-md shadow-orange/20'
              : 'text-slate-600 hover:bg-slate-50'
          }`}
        >
          <span>جدد مشتركين</span>
          <span className={`px-2 py-0.5 rounded-full text-[10px] ${filterTab === 'new_subscribed' ? 'bg-white/20 text-white' : 'bg-amber-100 text-amber-800'}`}>
            {counts.newSubscribed}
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
            {counts.active}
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

      {/* كروت العملاء */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filteredUsers.map(user => {
            const isDependent = !!user.manager_name;
            const badge = getClientStatusBadge(user);
            
            return (
              <div key={user.id} className={`bg-white p-5 rounded-[2rem] shadow-sm border transition-all relative overflow-hidden h-full flex flex-col justify-between group
                  ${isDependent ? 'border-slate-100 hover:border-orange/30' : 'border-forest/5 hover:border-forest/20 shadow-forest/5'}`}>
                
                <div>
                  <div className="flex items-start justify-between mb-4">
                    <Link to={`/admin/clients/${user.id}`} className="flex items-center gap-3">
                      <div className="relative">
                        <Avatar src={user.avatar_url} name={user.full_name} size="lg" />
                        <div className={`absolute -bottom-1 -right-1 rounded-full p-0.5 border-2 border-white 
                            ${isDependent ? 'bg-orange text-white' : 'bg-forest text-white'}`}>
                            {isDependent ? <Users size={10} /> : <Crown size={10} />}
                        </div>
                      </div>
                      <div>
                        <h3 className="font-black text-slate-800 group-hover:text-forest transition-colors line-clamp-1">{user.full_name || 'بدون اسم'}</h3>
                        <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">
                          {isDependent ? `تابع لـ: ${user.manager_name}` : 'حساب رئيسي'}
                        </p>
                      </div>
                    </Link>
                    {user.subscription_status === 'active' && <CheckCircle className="text-emerald-500 shrink-0" size={20} />}
                  </div>

                  <div className="space-y-2 mb-4 bg-slate-50/50 p-3 rounded-2xl border border-slate-100">
                    <div className="flex items-center gap-2 text-[11px] text-slate-500 font-bold">
                        <Phone size={12} className="text-slate-400"/>
                        <span className="font-mono">{user.phone || '---'}</span>
                    </div>
                    {/* 🩺 اختيار الدكتور */}
                    <div className="pt-2 mt-2 border-t border-slate-100">
                      <label className="text-[9px] font-black text-slate-400 uppercase mb-1 block">الدكتور المتابع:</label>
                      <div className="relative">
                        <select 
                          disabled={assigningId === user.id}
                          className="w-full bg-white border border-slate-200 text-xs font-bold p-2 rounded-xl outline-none focus:border-forest appearance-none cursor-pointer"
                          value={user.assigned_doctor_id || "none"}
                          onChange={(e) => handleAssignDoctor(user.id, e.target.value)}
                        >
                          <option value="none">غير محدد ({allDoctors.length > 0 ? `${allDoctors.length} دكتور متاح` : 'لا يوجد دكتور'})</option>
                          {allDoctors.map(doc => {
                            const name = doc.full_name ? `د. ${doc.full_name}` : (doc.email ? `د. (${doc.email})` : `د. دكتور`);
                            return (
                              <option key={doc.id} value={doc.id}>
                                {name}
                              </option>
                            );
                          })}
                        </select>
                        {assigningId === user.id ? (
                          <Loader2 size={14} className="absolute left-2 top-2.5 animate-spin text-forest" />
                        ) : (
                          <UserPlus size={14} className="absolute left-2 top-2.5 text-slate-400 pointer-events-none" />
                        )}
                      </div>
                    </div>
                  </div>
                </div>
                
                <div className="flex justify-between items-center pt-3 mt-auto">
                  <span className={`text-[10px] font-black px-3 py-1 rounded-full ${badge.className}`}>
                    {badge.label}
                  </span>
                  <Link to={`/admin/clients/${user.id}`} className="text-forest text-[11px] flex items-center gap-1 font-black hover:underline underline-offset-4">
                    الملف الشامل <ChevronLeft size={14} />
                  </Link>
                </div>
              </div>
            );
        })}
      </div>

      {!loading && filteredUsers.length === 0 && (
          <div className="text-center py-20 text-slate-400 bg-white rounded-[3rem] border-2 border-dashed border-slate-100 mt-8">
              <Search size={40} className="mx-auto mb-4 opacity-10" />
              <p className="font-bold">لا يوجد نتائج تطابق الفلتر أو البحث</p>
          </div>
      )}
    </div>
  );
};

export default ClientsPage;