import React, { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { ShieldCheck, Search, Filter, Download, ChevronRight, ChevronLeft, Calendar, User, Database, Layers } from 'lucide-react';
import toast from 'react-hot-toast';

interface AuditLog {
  id: string;
  actor_id: string;
  actor_role: string;
  target_user_id: string;
  target_profile_id: string;
  action: string;
  entity_type: string;
  entity_id: string;
  old_value: any;
  new_value: any;
  ip_address: string;
  correlation_id: string;
  created_at: string;
}

export const AuditLogs: React.FC = () => {
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [actionFilter, setActionFilter] = useState<string>('ALL');
  const [entityFilter, setEntityFilter] = useState<string>('ALL');
  const [page, setPage] = useState(1);
  const pageSize = 15;

  const fetchLogs = async () => {
    setLoading(true);
    try {
      let query = (supabase as any)
        .from('enterprise_audit_logs')
        .select('*', { count: 'exact' })
        .order('created_at', { ascending: false })
        .range((page - 1) * pageSize, page * pageSize - 1);

      if (actionFilter !== 'ALL') {
        query = query.eq('action', actionFilter);
      }
      if (entityFilter !== 'ALL') {
        query = query.eq('entity_type', entityFilter);
      }
      if (searchTerm) {
        query = query.or(`action.ilike.%${searchTerm}%,entity_type.ilike.%${searchTerm}%,correlation_id.ilike.%${searchTerm}%`);
      }

      const { data, error } = await query;
      if (error) throw error;
      setLogs(data || []);
    } catch (err: any) {
      toast.error('تعذر تحميل سجلات المراجعة: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLogs();
  }, [page, actionFilter, entityFilter]);

  const exportCSV = () => {
    if (logs.length === 0) return toast.error('لا توجد بيانات للتصدير');
    
    const headers = ['ID', 'Actor ID', 'Actor Role', 'Action', 'Entity Type', 'Entity ID', 'Correlation ID', 'Created At'];
    const rows = logs.map(l => [
      l.id,
      l.actor_id || '',
      l.actor_role || '',
      l.action,
      l.entity_type,
      l.entity_id || '',
      l.correlation_id || '',
      l.created_at,
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,\uFEFF' + [headers.join(','), ...rows.map(e => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `enterprise_audit_logs_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success('تم تصدير سجل المراجعة بنجاح');
  };

  return (
    <div className="space-y-6 text-right" dir="rtl">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-gray-100 shadow-sm">
        <div>
          <div className="flex items-center gap-2">
            <ShieldCheck className="text-forest" size={24} />
            <h1 className="text-2xl font-bold text-gray-900">سجل المراجعة والتدقيق (Enterprise Audit Logs)</h1>
          </div>
          <p className="text-gray-500 text-sm mt-1">سجل غير قابل للتعديل يوثق جميع التغييرات الحساسة مع معرفات المتابعة التراكمية</p>
        </div>

        <button
          onClick={exportCSV}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-forest text-white font-bold text-sm rounded-xl hover:bg-forest/90 transition-colors shadow-sm"
        >
          <Download size={16} />
          تصدير التقرير (CSV)
        </button>
      </div>

      {/* Filters Bar */}
      <div className="bg-white p-4 rounded-2xl border border-gray-100 shadow-sm grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Search */}
        <div className="relative">
          <Search className="absolute right-3 top-3 text-gray-400" size={18} />
          <input
            type="text"
            placeholder="بحث بالعملية أو الكيان أو Correlation ID..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && fetchLogs()}
            className="w-full pr-10 pl-4 py-2 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:border-forest"
          />
        </div>

        {/* Action Filter */}
        <div>
          <select
            value={actionFilter}
            onChange={(e) => { setActionFilter(e.target.value); setPage(1); }}
            className="w-full px-4 py-2 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:border-forest"
          >
            <option value="ALL">جميع العمليات (Actions)</option>
            <option value="INSERT">إضافة (INSERT)</option>
            <option value="UPDATE">تعديل (UPDATE)</option>
            <option value="DELETE">حذف (DELETE)</option>
          </select>
        </div>

        {/* Entity Filter */}
        <div>
          <select
            value={entityFilter}
            onChange={(e) => { setEntityFilter(e.target.value); setPage(1); }}
            className="w-full px-4 py-2 bg-gray-50 border border-gray-200 rounded-xl text-sm focus:outline-none focus:border-forest"
          >
            <option value="ALL">جميع الكيانات (Entities)</option>
            <option value="profiles">البروفايلات (profiles)</option>
            <option value="plans">الأنظمة والخطط (plans)</option>
            <option value="subscriptions">الاشتراكات (subscriptions)</option>
            <option value="payment_requests">طلبات الدفع (payment_requests)</option>
          </select>
        </div>
      </div>

      {/* Logs Table */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-right border-collapse">
            <thead>
              <tr className="bg-gray-50/80 border-b border-gray-100 text-xs font-bold text-gray-500">
                <th className="p-4">النوع / الكيان</th>
                <th className="p-4">نوع العملية</th>
                <th className="p-4">المُنفذ (Actor)</th>
                <th className="p-4">Correlation ID</th>
                <th className="p-4">التاريخ والوقت</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 text-sm">
              {loading ? (
                <tr>
                  <td colSpan={5} className="p-8 text-center text-gray-400">جاري تحميل سجلات التدقيق...</td>
                </tr>
              ) : logs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="p-8 text-center text-gray-400">لا توجد سجلات مراجعة مطابقة للفلاتر</td>
                </tr>
              ) : (
                logs.map((log) => (
                  <tr key={log.id} className="hover:bg-gray-50/50 transition-colors">
                    <td className="p-4 font-bold text-gray-900 flex items-center gap-2">
                      <Layers size={16} className="text-forest shrink-0" />
                      {log.entity_type}
                    </td>
                    <td className="p-4">
                      <span className={`inline-block px-2.5 py-1 rounded-lg text-xs font-bold ${
                        log.action === 'INSERT' ? 'bg-emerald-50 text-emerald-700' :
                        log.action === 'UPDATE' ? 'bg-amber-50 text-amber-700' :
                        log.action === 'DELETE' ? 'bg-rose-50 text-rose-700' : 'bg-gray-100 text-gray-700'
                      }`}>
                        {log.action}
                      </span>
                    </td>
                    <td className="p-4 text-xs font-mono text-gray-600">
                      <div>Role: <span className="font-bold text-forest">{log.actor_role || 'system'}</span></div>
                      <div className="text-gray-400 truncate max-w-[140px]">{log.actor_id || 'Auto Trigger'}</div>
                    </td>
                    <td className="p-4 text-xs font-mono text-gray-500">
                      {log.correlation_id || '—'}
                    </td>
                    <td className="p-4 text-xs text-gray-500">
                      {new Date(log.created_at).toLocaleString('ar-EG')}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Controls */}
        <div className="p-4 border-t border-gray-100 flex items-center justify-between">
          <button
            disabled={page === 1}
            onClick={() => setPage(p => Math.max(1, p - 1))}
            className="px-3 py-1.5 bg-gray-50 text-gray-700 rounded-lg text-sm font-medium disabled:opacity-50 flex items-center gap-1"
          >
            <ChevronRight size={16} /> السابق
          </button>
          <span className="text-xs text-gray-500 font-bold">صفحة {page}</span>
          <button
            disabled={logs.length < pageSize}
            onClick={() => setPage(p => p + 1)}
            className="px-3 py-1.5 bg-gray-50 text-gray-700 rounded-lg text-sm font-medium disabled:opacity-50 flex items-center gap-1"
          >
            التالي <ChevronLeft size={16} />
          </button>
        </div>
      </div>
    </div>
  );
};

export default AuditLogs;
