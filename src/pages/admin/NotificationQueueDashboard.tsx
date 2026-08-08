import React, { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { Bell, RefreshCw, AlertOctagon, CheckCircle2, Clock, XCircle, RotateCcw, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';

interface QueueItem {
  id: string;
  user_id: string;
  title: string;
  body: string;
  status: string;
  retry_count: number;
  max_retries: number;
  last_error: string;
  scheduled_at: string;
  created_at: string;
}

export const NotificationQueueDashboard: React.FC = () => {
  const [queueItems, setQueueItems] = useState<QueueItem[]>([]);
  const [dlqItems, setDlqItems] = useState<QueueItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<'queue' | 'dlq'>('queue');
  const [summary, setSummary] = useState({
    pending: 0,
    sending: 0,
    delivered: 0,
    failed: 0,
    dlqCount: 0,
  });

  const fetchQueueHealth = async () => {
    setLoading(true);
    try {
      const { data: queueData, error: queueErr } = await (supabase as any)
        .from('notification_queue')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(100);

      if (queueErr) throw queueErr;

      const { data: dlqData, error: dlqErr } = await (supabase as any)
        .from('notification_dead_letter_queue')
        .select('*')
        .limit(50);

      const items = (queueData || []) as QueueItem[];
      const dlq = (dlqData || []) as QueueItem[];
      setQueueItems(items);
      setDlqItems(dlq);

      setSummary({
        pending: items.filter(i => i.status === 'pending').length,
        sending: items.filter(i => i.status === 'sending').length,
        delivered: items.filter(i => i.status === 'delivered').length,
        failed: items.filter(i => i.status === 'failed').length,
        dlqCount: (dlqData || []).length,
      });
    } catch (err: any) {
      toast.error('تعذر تحميل بيانات طابور الإشعارات: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchQueueHealth();
  }, []);

  const retryNotification = async (id: string) => {
    try {
      const { error } = await (supabase as any)
        .from('notification_queue')
        .update({
          status: 'pending',
          retry_count: 0,
          next_retry_at: new Date().toISOString(),
        })
        .eq('id', id);

      if (error) throw error;
      toast.success('تمت إعادة جدولة الإشعار للإرسال بنجاح');
      fetchQueueHealth();
    } catch (err: any) {
      toast.error('تعذر إعادة إرسال الإشعار: ' + err.message);
    }
  };

  const deleteNotification = async (id: string) => {
    try {
      const { error } = await (supabase as any)
        .from('notification_queue')
        .delete()
        .eq('id', id);

      if (error) throw error;
      toast.success('تم حذف الإشعار من الطابور');
      fetchQueueHealth();
    } catch (err: any) {
      toast.error('تعذر حذف الإشعار: ' + err.message);
    }
  };

  return (
    <div className="space-y-6 text-right" dir="rtl">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-gray-100 shadow-sm">
        <div>
          <div className="flex items-center gap-2">
            <Bell className="text-forest" size={24} />
            <h1 className="text-2xl font-bold text-gray-900">طابور الإشعارات وعارضة الأخطاء (Notification Queue & DLQ)</h1>
          </div>
          <p className="text-gray-500 text-sm mt-1">مراقبة سلامة إعادة المحاولة التلقائية (Exponential Backoff) وقائمة الرسائل المتعثرة</p>
        </div>

        <button
          onClick={fetchQueueHealth}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-forest text-white font-bold text-sm rounded-xl hover:bg-forest/90 transition-colors shadow-sm"
        >
          <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
          تحديث المراقبة
        </button>
      </div>

      {/* Summary Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-gray-100 shadow-sm flex items-center gap-4">
          <div className="p-3 bg-amber-50 text-amber-600 rounded-xl"><Clock size={24} /></div>
          <div>
            <p className="text-xs font-medium text-gray-500">الإشعارات المعلقة (Pending)</p>
            <h3 className="text-2xl font-bold text-gray-900">{summary.pending}</h3>
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-gray-100 shadow-sm flex items-center gap-4">
          <div className="p-3 bg-emerald-50 text-emerald-600 rounded-xl"><CheckCircle2 size={24} /></div>
          <div>
            <p className="text-xs font-medium text-gray-500">تم التسليم (Delivered)</p>
            <h3 className="text-2xl font-bold text-emerald-600">{summary.delivered}</h3>
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-gray-100 shadow-sm flex items-center gap-4">
          <div className="p-3 bg-rose-50 text-rose-600 rounded-xl"><XCircle size={24} /></div>
          <div>
            <p className="text-xs font-medium text-gray-500">فشلت المحاولة (Failed)</p>
            <h3 className="text-2xl font-bold text-rose-600">{summary.failed}</h3>
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-gray-100 shadow-sm flex items-center gap-4">
          <div className="p-3 bg-purple-50 text-purple-600 rounded-xl"><AlertOctagon size={24} /></div>
          <div>
            <p className="text-xs font-medium text-gray-500">Dead Letter Queue (DLQ)</p>
            <h3 className="text-2xl font-bold text-purple-600">{summary.dlqCount}</h3>
          </div>
        </div>
      </div>

      {/* Main Table View */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
        <div className="p-4 border-b border-gray-100 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setTab('queue')}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-colors ${tab === 'queue' ? 'bg-forest text-white' : 'bg-gray-100 text-gray-600'}`}
            >
              طابور العمليات الحالية ({queueItems.length})
            </button>
            <button
              onClick={() => setTab('dlq')}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-colors ${tab === 'dlq' ? 'bg-purple-600 text-white' : 'bg-gray-100 text-gray-600'}`}
            >
              الرسائل الميتة DLQ ({dlqItems.length})
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-right border-collapse text-xs">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-100 text-gray-500 font-bold">
                <th className="p-3">عنوان الإشعار</th>
                <th className="p-3">المستلم (User ID)</th>
                <th className="p-3">الحالة</th>
                <th className="p-3">عدد المحاولات</th>
                <th className="p-3">آخر خطأ مسجل</th>
                <th className="p-3">الإجراءات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {loading ? (
                <tr><td colSpan={6} className="p-6 text-center text-gray-400">جاري التحميل...</td></tr>
              ) : (tab === 'queue' ? queueItems : dlqItems).length === 0 ? (
                <tr><td colSpan={6} className="p-6 text-center text-gray-400">لا توجد عناصر في هذا الطابور</td></tr>
              ) : (
                (tab === 'queue' ? queueItems : dlqItems).map((item) => (
                  <tr key={item.id} className="hover:bg-gray-50/50">
                    <td className="p-3 font-bold text-gray-900">{item.title}</td>
                    <td className="p-3 font-mono text-gray-500 truncate max-w-[120px]">{item.user_id}</td>
                    <td className="p-3">
                      <span className={`px-2 py-0.5 rounded font-bold ${
                        item.status === 'delivered' ? 'bg-emerald-50 text-emerald-700' :
                        item.status === 'pending' ? 'bg-amber-50 text-amber-700' : 'bg-rose-50 text-rose-700'
                      }`}>
                        {item.status}
                      </span>
                    </td>
                    <td className="p-3 font-mono">{item.retry_count} / {item.max_retries}</td>
                    <td className="p-3 text-rose-600 truncate max-w-[200px]">{item.last_error || '—'}</td>
                    <td className="p-3 flex items-center gap-2">
                      <button
                        onClick={() => retryNotification(item.id)}
                        className="px-2 py-1 bg-forest/10 text-forest rounded-lg hover:bg-forest/20 font-bold text-[11px] flex items-center gap-1"
                      >
                        <RotateCcw size={12} /> إعادة محاولة
                      </button>
                      <button
                        onClick={() => deleteNotification(item.id)}
                        className="px-2 py-1 bg-rose-50 text-rose-600 rounded-lg hover:bg-rose-100 font-bold text-[11px] flex items-center gap-1"
                      >
                        <Trash2 size={12} /> حذف
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default NotificationQueueDashboard;
