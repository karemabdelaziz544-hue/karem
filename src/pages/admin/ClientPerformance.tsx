import React, { useEffect, useState, useCallback } from 'react';
import { supabase } from '../../lib/supabase';
import { 
    Search, User, ChevronLeft, RefreshCw, X, 
    CheckCircle, Circle, Dumbbell, Utensils, 
    Loader2, Phone, MessageSquare, Calendar,
    Award, AlertCircle, Users, Zap, UserMinus, UserCheck, ClipboardList
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import Avatar from '../../components/Avatar';

const ClientPerformance: React.FC = () => {
  const [clients, setClients] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterType, setFilterType] = useState<'all' | 'active_with_plan' | 'active_no_plan' | 'inactive' | 'high' | 'low'>('all');
  const [selectedClient, setSelectedClient] = useState<any>(null);
  const navigate = useNavigate();

  const fetchInitialData = async () => {
    setLoading(true);
    try {
      const getLocalDateString = (d = new Date()) => {
        const year = d.getFullYear();
        const month = String(d.getMonth() + 1).padStart(2, '0');
        const day = String(d.getDate()).padStart(2, '0');
        return `${year}-${month}-${day}`;
      };
      const today = getLocalDateString();

      const { data: profiles } = await supabase
        .from('profiles')
        .select(`id, full_name, avatar_url, phone, subscription_status, plans (id, status, created_at, start_date)`)
        .eq('role', 'client');

      // جلب سجلات إنجاز اليوم من daily_task_logs
      const { data: todayLogs } = await supabase
        .from('daily_task_logs')
        .select('user_id, task_id, is_completed')
        .eq('log_date', today);

      // جلب إجمالي التاسكات لكل خطة
      const { data: allTasks } = await supabase
        .from('plan_tasks')
        .select('plan_id, id, day_name, day_number');

      const formatted = profiles?.map((p: any) => {
        const latestPlan = p.plans?.sort((a: any, b: any) =>
          new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
        )[0];

        let currentDayNum = 1;
        if (latestPlan?.created_at) {
          const startDate = new Date(latestPlan.start_date || latestPlan.created_at);
          startDate.setHours(0, 0, 0, 0);
          const now = new Date();
          now.setHours(0, 0, 0, 0);
          currentDayNum = Math.max(1, Math.floor((now.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24)) + 1);
        }

        const todayTasks = allTasks?.filter(t => {
          if (t.plan_id !== latestPlan?.id) return false;
          if (t.day_number !== undefined && t.day_number !== null) {
            return t.day_number === currentDayNum;
          }
          const name = t.day_name || "";
          if (currentDayNum === 1 && /اليوم\s*(الأول|1($|\D))/.test(name)) return true;
          const match = name.match(/\d+/);
          if (match) return parseInt(match[0], 10) === currentDayNum;
          return true;
        }) || [];

        const todayTaskIds = new Set(todayTasks.map(t => t.id));
        const total = todayTaskIds.size;

        // عدد المهام التي أنجزها هذا العميل اليوم فقط
        const done = todayLogs?.filter(
          l => l.user_id === p.id && l.is_completed && todayTaskIds.has(l.task_id)
        ).length ?? 0;

        const pct = total > 0 ? Math.round((done / total) * 100) : 0;

        return {
          ...p,
          activePlan: latestPlan,
          doneCount: done,
          totalCount: total,
          percentage: pct,
          isSubscribed: p.subscription_status === 'active'
        };
      });

      setClients(formatted || []);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { 
    fetchInitialData();

    // ⚡ استماع لحظي لسجلات الإنجاز اليومية
    const channel = supabase
      .channel('admin_client_performance_realtime')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'daily_task_logs' }, () => {
        fetchInitialData();
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  // منطق الفلترة المتقدم (شامل كل الحالات)
  const filteredClients = clients.filter(c => {
    const matchesSearch = c.full_name?.toLowerCase().includes(searchTerm.toLowerCase());
    
    if (filterType === 'active_with_plan') return matchesSearch && c.isSubscribed && c.activePlan;
    if (filterType === 'active_no_plan')   return matchesSearch && c.isSubscribed && !c.activePlan;
    if (filterType === 'inactive')        return matchesSearch && !c.isSubscribed;
    if (filterType === 'high')            return matchesSearch && c.percentage >= 70 && c.totalCount > 0;
    if (filterType === 'low')             return matchesSearch && c.percentage < 40 && c.totalCount > 0;
    
    return matchesSearch;
  });

  return (
    <div className="p-4 pb-24 bg-gray-50 min-h-screen font-tajawal text-right" dir="rtl">
      
      {/* Header */}
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="flex flex-col md:flex-row justify-between md:items-center gap-4 bg-white p-6 rounded-[2.5rem] shadow-sm border border-slate-100">
          <div>
            <h1 className="text-2xl font-black text-slate-800">متابعة الالتزام والأداء اليومي 📊</h1>
            <p className="text-slate-400 text-xs font-bold mt-1">تتبع إنجاز العملاء للمهام والوجبات والتمارين لحظة بلحظة</p>
          </div>
          <button 
            onClick={fetchInitialData} 
            className="p-3 bg-slate-50 text-slate-600 rounded-2xl border border-slate-100 hover:text-forest flex items-center justify-center gap-2 font-black text-xs shrink-0 active:scale-95 transition-all"
          >
            <RefreshCw size={18} className={loading ? 'animate-spin' : ''} /> تحديث البيانات
          </button>
        </div>

        {/* Filter Controls */}
        <div className="flex flex-col md:flex-row gap-4">
          <div className="relative flex-1">
            <Search className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
            <input 
              type="text" 
              placeholder="بحث باسم العميل..." 
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              className="w-full pr-12 pl-4 py-3.5 bg-white rounded-2xl border border-slate-100 shadow-sm text-sm font-bold outline-none focus:ring-2 focus:ring-forest/20"
            />
          </div>
          <div className="flex gap-2 overflow-x-auto pb-2 md:pb-0 scrollbar-none">
            <FilterBtn active={filterType === 'all'} onClick={() => setFilterType('all')} icon={<Users size={14}/>} label="الكل" color="bg-slate-800" />
            <FilterBtn active={filterType === 'high'} onClick={() => setFilterType('high')} icon={<UserCheck size={14}/>} label="الأعلى التزاماً (≥70%)" color="bg-forest" />
            <FilterBtn active={filterType === 'low'} onClick={() => setFilterType('low')} icon={<AlertCircle size={14}/>} label="بحاجة لمتابعة (<40%)" color="bg-orange" />
            <FilterBtn active={filterType === 'active_with_plan'} onClick={() => setFilterType('active_with_plan')} icon={<Zap size={14}/>} label="مشترك مع نظام" color="bg-emerald-600" />
            <FilterBtn active={filterType === 'active_no_plan'} onClick={() => setFilterType('active_no_plan')} icon={<ClipboardList size={14}/>} label="مشترك بدون نظام" color="bg-amber-600" />
            <FilterBtn active={filterType === 'inactive'} onClick={() => setFilterType('inactive')} icon={<UserMinus size={14}/>} label="غير مشترك" color="bg-rose-600" />
          </div>
        </div>

        {/* Clients Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {loading ? (
            <div className="col-span-full py-20 text-center text-slate-400 font-black animate-pulse">جاري جلب بيانات الالتزام...</div>
          ) : filteredClients.length > 0 ? (
            filteredClients.map(client => (
              <div 
                key={client.id}
                onClick={() => setSelectedClient(client)}
                className="bg-white p-5 rounded-[2rem] border border-slate-100 shadow-sm hover:shadow-md transition-all cursor-pointer space-y-4 group"
              >
                <div className="flex items-center gap-3">
                  <Avatar src={client.avatar_url} name={client.full_name} size="md" />
                  <div className="flex-1 min-w-0">
                    <h3 className="font-black text-slate-800 text-sm truncate group-hover:text-forest transition-colors">{client.full_name}</h3>
                    <p className="text-[10px] text-slate-400 font-bold dir-ltr text-right">{client.phone || 'لا يوجد هاتف'}</p>
                  </div>
                  <span className={`px-3 py-1 rounded-xl text-[9px] font-black ${client.isSubscribed ? 'bg-emerald-50 text-emerald-600' : 'bg-rose-50 text-rose-500'}`}>
                    {client.isSubscribed ? 'نشط' : 'منتهي'}
                  </span>
                </div>

                {/* Progress Bar */}
                <div>
                  <div className="flex justify-between items-center text-[10px] font-black mb-1">
                    <span className="text-slate-400">التزام اليوم</span>
                    <span className={client.percentage >= 50 ? 'text-forest' : 'text-orange'}>{client.percentage}% ({client.doneCount}/{client.totalCount})</span>
                  </div>
                  <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div 
                      className={`h-full transition-all duration-500 ${client.percentage >= 50 ? 'bg-forest' : 'bg-orange'}`} 
                      style={{ width: `${client.percentage}%` }}
                    />
                  </div>
                </div>
              </div>
            ))
          ) : (
            <div className="col-span-full py-16 text-center text-slate-400 font-bold bg-white rounded-3xl border border-dashed border-slate-200">
              لا يوجد نتائج مطابقة للبحث أو الفلتر المختار
            </div>
          )}
        </div>
      </div>

      {/* Modal & LiveTasks */}
      {selectedClient && (
        <DetailModal selectedClient={selectedClient} onClose={() => setSelectedClient(null)} navigate={navigate} />
      )}
    </div>
  );
};

// مكون زر الفلتر المصغر
const FilterBtn = ({ active, onClick, icon, label, color }: any) => (
  <button 
    onClick={onClick} 
    className={`flex items-center gap-2 px-5 py-3 rounded-2xl text-[10px] font-black transition-all whitespace-nowrap shadow-sm border ${active ? `${color} text-white border-transparent shadow-lg scale-105` : 'bg-white text-slate-400 border-slate-100 hover:bg-slate-50'}`}
  >
    {icon} {label}
  </button>
);

// مكون المودال المنفصل
const DetailModal = ({ selectedClient, onClose, navigate }: any) => (
  <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-md p-4" onClick={onClose}>
    <div className="bg-white w-full max-w-lg rounded-[3rem] overflow-hidden flex flex-col shadow-2xl animate-in zoom-in duration-300" onClick={e => e.stopPropagation()}>
      <div className="relative px-8 py-10 border-b border-slate-50 text-center">
        <button onClick={onClose} className="absolute left-8 top-8 p-2 bg-slate-50 rounded-full text-slate-400 hover:text-orange transition-all"><X size={22}/></button>
         <Avatar src={selectedClient.avatar_url} name={selectedClient.full_name} size="xl" className="mx-auto mb-5" />
        <h2 className="text-2xl font-black text-slate-800">{selectedClient.full_name}</h2>
        <div className="flex justify-center gap-2 mt-3">
          <span className={`px-4 py-1 rounded-full text-[9px] font-black italic ${selectedClient.isSubscribed ? 'bg-forest/10 text-forest' : 'bg-rose-50 text-rose-500'}`}>
            {selectedClient.isSubscribed ? 'مشترك نشط' : 'غير مشترك'}
          </span>
          {selectedClient.activePlan && <span className="px-4 py-1 bg-orange/10 text-orange rounded-full text-[9px] font-black italic">نظام متاح</span>}
        </div>
      </div>
      <div className="p-8 overflow-y-auto max-h-[50vh] bg-slate-50/20">
         <LiveTasks planId={selectedClient.activePlan?.id} clientId={selectedClient.id} />
      </div>
      <div className="p-8 bg-white border-t border-slate-50 flex gap-4">
         <a href={`https://wa.me/${selectedClient.phone}`} target="_blank" className="flex-1 bg-[#25D366] text-white py-5 rounded-[1.8rem] font-black text-xs flex items-center justify-center gap-3 shadow-lg hover:scale-105 transition-all"><Phone size={18}/> واتساب</a>
         <button onClick={() => navigate(`/admin/chat/${selectedClient.id}`)} className="flex-1 bg-forest text-white py-5 rounded-[1.8rem] font-black text-xs flex items-center justify-center gap-3 shadow-lg hover:scale-105 transition-all"><MessageSquare size={18}/> فتح الشات</button>
      </div>
    </div>
  </div>
);

const LiveTasks = ({ planId, clientId }: { planId?: string, clientId?: string }) => {
    const [commitmentDays, setCommitmentDays] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
  
    useEffect(() => {
      const load = async () => {
        if (!planId) { setLoading(false); return; }
        setLoading(true);

        const getLocalDateString = (d = new Date()) => {
          const year = d.getFullYear();
          const month = String(d.getMonth() + 1).padStart(2, '0');
          const day = String(d.getDate()).padStart(2, '0');
          return `${year}-${month}-${day}`;
        };
        const todayStr = getLocalDateString();

        const { data: allTasks } = await supabase.from('plan_tasks').select('*').eq('plan_id', planId).order('order_index', { ascending: true });
        
        let completedIds = new Set<string>();
        if (clientId) {
          const { data: logs } = await supabase.from('daily_task_logs').select('task_id, is_completed').eq('user_id', clientId).eq('log_date', todayStr);
          if (logs) {
            completedIds = new Set(logs.filter(l => l.is_completed).map(l => l.task_id));
          }
        }

        if (allTasks) {
          const grouped = allTasks.reduce((acc: any, task: any) => {
            const day = task.day_name || "يوم غير محدد";
            if (!acc[day]) acc[day] = [];
            acc[day].push(task);
            return acc;
          }, {});
          
          const formatted = Object.keys(grouped).map(dayName => {
            const dayTasks = grouped[dayName];
            const doneCount = dayTasks.filter((t: any) => completedIds.has(t.id) || t.is_completed).length;
            return {
              dayName, 
              tasks: dayTasks.map((t: any) => ({ ...t, is_completed: completedIds.has(t.id) || t.is_completed })),
              completedCount: doneCount,
              totalTasks: dayTasks.length,
              progress: Math.round((doneCount / dayTasks.length) * 100)
            };
          });
          setCommitmentDays(formatted);
        }
        setLoading(false);
      };
      load();
    }, [planId]);
  
    if (loading) return <div className="py-20 text-center animate-pulse text-slate-300 font-bold italic">جاري تحميل سجل النظام...</div>;
    if (!planId) return <p className="text-center py-10 text-slate-400 font-bold italic text-sm">لم يتم تعيين نظام لهذا العميل بعد.</p>;

    return (
      <div className="space-y-6">
        {commitmentDays.map((day, idx) => (
          <div key={idx} className="bg-white rounded-[2rem] p-6 border-2 border-slate-50 shadow-sm transition-all hover:border-forest/20 group">
            <div className="flex items-center justify-between mb-4">
               <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-xl bg-slate-50 text-slate-400 flex items-center justify-center group-hover:bg-forest/10 group-hover:text-forest transition-colors"><Calendar size={14} /></div>
                  <h4 className="font-black text-slate-800 text-[11px]">{day.dayName}</h4>
               </div>
               <span className="text-[10px] font-black text-forest">{day.progress}%</span>
            </div>
            <div className="space-y-3">
              {day.tasks.map((t: any) => (
                 <div key={t.id} className="flex items-center gap-3 py-1">
                    <div className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 border ${t.is_completed ? 'bg-forest border-forest text-white' : 'border-slate-200 text-transparent'}`}><CheckCircle size={12} fill="currentColor" /></div>
                    <div className="flex-1 text-right">
                      <p className={`text-[10px] font-bold ${t.is_completed ? 'text-forest/50 line-through' : 'text-slate-600'}`}>{t.content}</p>
                    </div>
                 </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    );
};

export default ClientPerformance;