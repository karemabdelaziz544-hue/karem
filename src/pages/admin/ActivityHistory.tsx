import React, { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { Clock, UserCheck, Search, Filter, Download, User, Stethoscope, Shield } from 'lucide-react';
import toast from 'react-hot-toast';

interface ActivityItem {
  id: string;
  actor_id: string;
  actor_role: string;
  action: string;
  entity_type: string;
  entity_id: string;
  created_at: string;
}

export const ActivityHistory: React.FC = () => {
  const [activities, setActivities] = useState<ActivityItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [roleFilter, setRoleFilter] = useState('ALL');
  const [search, setSearch] = useState('');

  const fetchActivity = async () => {
    setLoading(true);
    try {
      let query = (supabase as any)
        .from('enterprise_audit_logs')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(100);

      if (roleFilter !== 'ALL') {
        query = query.eq('actor_role', roleFilter);
      }

      const { data, error } = await query;
      if (error) throw error;
      setActivities(data || []);
    } catch (err: any) {
      toast.error('تعذر تحميل خط النشاط الزمني: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchActivity();
  }, [roleFilter]);

  const exportCSV = () => {
    if (activities.length === 0) return toast.error('لا توجد بيانات للتصدير');
    const headers = ['ID', 'Actor ID', 'Actor Role', 'Action', 'Entity Type', 'Created At'];
    const rows = activities.map(a => [a.id, a.actor_id || '', a.actor_role || '', a.action, a.entity_type, a.created_at]);
    const csvContent = 'data:text/csv;charset=utf-8,\uFEFF' + [headers.join(','), ...rows.map(e => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `activity_history_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success('تم تصدير سجل النشاط بنجاح');
  };

  return (
    <div className="space-y-6 text-right" dir="rtl">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-gray-100 shadow-sm">
        <div>
          <div className="flex items-center gap-2">
            <Clock className="text-forest" size={24} />
            <h1 className="text-2xl font-bold text-gray-900">سجل نشاط الإدارة والأطباء (Activity Timeline)</h1>
          </div>
          <p className="text-gray-500 text-sm mt-1">خط زمني تفصيلي يوضح كافة الإجراءات والقرارات المنفذة من قبل الأطباء والمسؤولين</p>
        </div>

        <button
          onClick={exportCSV}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-forest text-white font-bold text-sm rounded-xl hover:bg-forest/90 transition-colors shadow-sm"
        >
          <Download size={16} />
          تصدير السجل (CSV)
        </button>
      </div>

      {/* Filter Options */}
      <div className="bg-white p-4 rounded-2xl border border-gray-100 shadow-sm flex flex-col md:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-2 w-full md:w-auto">
          <button
            onClick={() => setRoleFilter('ALL')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-colors ${roleFilter === 'ALL' ? 'bg-forest text-white' : 'bg-gray-100 text-gray-600'}`}
          >
            الكل
          </button>
          <button
            onClick={() => setRoleFilter('doctor')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-colors flex items-center gap-1.5 ${roleFilter === 'doctor' ? 'bg-emerald-700 text-white' : 'bg-gray-100 text-gray-600'}`}
          >
            <Stethoscope size={14} /> الأطباء فقط
          </button>
          <button
            onClick={() => setRoleFilter('admin')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition-colors flex items-center gap-1.5 ${roleFilter === 'admin' ? 'bg-blue-700 text-white' : 'bg-gray-100 text-gray-600'}`}
          >
            <Shield size={14} /> الإدارة فقط
          </button>
        </div>
      </div>

      {/* Timeline View */}
      <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-sm">
        {loading ? (
          <div className="p-8 text-center text-gray-400">جاري تحميل الخط الزمني للنشاط...</div>
        ) : activities.length === 0 ? (
          <div className="p-8 text-center text-gray-400">لا يوجد نشاطات مسجلة حالياً</div>
        ) : (
          <div className="relative border-r-2 border-gray-100 pr-6 space-y-6">
            {activities.map((item) => (
              <div key={item.id} className="relative">
                {/* Timeline Dot */}
                <div className={`absolute -right-[31px] top-0 w-4 h-4 rounded-full border-2 bg-white ${
                  item.actor_role === 'doctor' ? 'border-emerald-500' : 'border-blue-500'
                }`} />

                <div className="bg-gray-50 p-4 rounded-xl border border-gray-100">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className={`px-2.5 py-0.5 rounded text-xs font-bold ${
                        item.actor_role === 'doctor' ? 'bg-emerald-100 text-emerald-800' : 'bg-blue-100 text-blue-800'
                      }`}>
                        {item.actor_role === 'doctor' ? 'طبيب' : 'مسؤول'}
                      </span>
                      <span className="font-bold text-gray-900 text-sm">{item.action} على {item.entity_type}</span>
                    </div>
                    <span className="text-xs text-gray-400">{new Date(item.created_at).toLocaleString('ar-EG')}</span>
                  </div>
                  <div className="text-xs text-gray-500 font-mono mt-2">Actor UUID: {item.actor_id || 'System'}</div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default ActivityHistory;
