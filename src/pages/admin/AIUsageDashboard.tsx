import React, { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { Cpu, DollarSign, Zap, Activity, Filter, RefreshCw, BarChart2, CheckCircle, XCircle } from 'lucide-react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import toast from 'react-hot-toast';

interface AIUsageLog {
  id: string;
  user_id: string;
  profile_id: string;
  mode: string;
  model: string;
  tokens_in: number;
  tokens_out: number;
  cost: number;
  response_time_ms: number;
  cache_hit: boolean;
  correlation_id: string;
  created_at: string;
}

export const AIUsageDashboard: React.FC = () => {
  const [logs, setLogs] = useState<AIUsageLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [modeFilter, setModeFilter] = useState('ALL');
  const [summary, setSummary] = useState({
    totalRequests: 0,
    totalTokens: 0,
    totalCost: 0,
    avgLatency: 0,
    cacheHitRate: 0,
  });
  const [chartData, setChartData] = useState<{ date: string; tokens: number; cost: number }[]>([]);

  const fetchAIUsage = async () => {
    setLoading(true);
    try {
      let query = (supabase as any)
        .from('ai_usage_logs')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(100);

      if (modeFilter !== 'ALL') {
        query = query.eq('mode', modeFilter);
      }

      const { data, error } = await query;
      if (error) throw error;

      const items: AIUsageLog[] = data || [];
      setLogs(items);

      // Compute Summary Aggregations
      const totalReq = items.length;
      const totalTok = items.reduce((acc: number, curr: AIUsageLog) => acc + (curr.tokens_in + curr.tokens_out), 0);
      const totalCst = items.reduce((acc: number, curr: AIUsageLog) => acc + Number(curr.cost || 0), 0);
      const avgLat = totalReq > 0 ? Math.round(items.reduce((acc: number, curr: AIUsageLog) => acc + curr.response_time_ms, 0) / totalReq) : 0;
      const cacheHits = items.filter((i: AIUsageLog) => i.cache_hit).length;
      const hitRate = totalReq > 0 ? Math.round((cacheHits / totalReq) * 100) : 0;

      setSummary({
        totalRequests: totalReq,
        totalTokens: totalTok,
        totalCost: Number(totalCst.toFixed(5)),
        avgLatency: avgLat,
        cacheHitRate: hitRate,
      });

      // Prepare Daily Chart Trend
      const trendMap: Record<string, { tokens: number; cost: number }> = {};
      items.forEach((item: AIUsageLog) => {
        const dateKey = new Date(item.created_at).toLocaleDateString('ar-EG', { month: 'short', day: 'numeric' });
        if (!trendMap[dateKey]) trendMap[dateKey] = { tokens: 0, cost: 0 };
        trendMap[dateKey].tokens += (item.tokens_in + item.tokens_out);
        trendMap[dateKey].cost += Number(item.cost || 0);
      });

      const formattedTrend = Object.keys(trendMap).map(d => ({
        date: d,
        tokens: trendMap[d].tokens,
        cost: Number(trendMap[d].cost.toFixed(4)),
      })).reverse();

      setChartData(formattedTrend);
    } catch (err: any) {
      toast.error('تعذر تحميل بيانات استهلاك الذكاء الاصطناعي: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAIUsage();
  }, [modeFilter]);

  return (
    <div className="space-y-6 text-right" dir="rtl">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-gray-100 shadow-sm">
        <div>
          <div className="flex items-center gap-2">
            <Cpu className="text-forest" size={24} />
            <h1 className="text-2xl font-bold text-gray-900">تحليلات وتكلفة الذكاء الاصطناعي (AI Cost & Usage)</h1>
          </div>
          <p className="text-gray-500 text-sm mt-1">تتبع التكاليف بالتفصيل لكل Request مع التوكنز ومعدل استجابة النموذج</p>
        </div>

        <button
          onClick={fetchAIUsage}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-forest text-white font-bold text-sm rounded-xl hover:bg-forest/90 transition-colors shadow-sm"
        >
          <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
          تحديث البيانات
        </button>
      </div>

      {/* Metric Cards */}
      <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-gray-100 shadow-sm">
          <div className="flex items-center justify-between text-gray-400 mb-2">
            <span className="text-xs font-bold">إجمالي الطلبات</span>
            <Activity size={18} className="text-forest" />
          </div>
          <h3 className="text-2xl font-bold text-gray-900">{summary.totalRequests}</h3>
          <span className="text-xs text-gray-400">طلب مسجل</span>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-gray-100 shadow-sm">
          <div className="flex items-center justify-between text-gray-400 mb-2">
            <span className="text-xs font-bold">التوكنز المستهلكة</span>
            <Zap size={18} className="text-amber-500" />
          </div>
          <h3 className="text-2xl font-bold text-gray-900">{summary.totalTokens.toLocaleString()}</h3>
          <span className="text-xs text-gray-400">Tokens In + Out</span>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-gray-100 shadow-sm">
          <div className="flex items-center justify-between text-gray-400 mb-2">
            <span className="text-xs font-bold">التكلفة التقديرية</span>
            <DollarSign size={18} className="text-emerald-600" />
          </div>
          <h3 className="text-2xl font-bold text-emerald-600">${summary.totalCost}</h3>
          <span className="text-xs text-emerald-600 font-medium">Groq API Rate</span>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-gray-100 shadow-sm">
          <div className="flex items-center justify-between text-gray-400 mb-2">
            <span className="text-xs font-bold">متوسط الاستجابة</span>
            <Activity size={18} className="text-blue-500" />
          </div>
          <h3 className="text-2xl font-bold text-gray-900">{summary.avgLatency} <span className="text-xs font-normal">ms</span></h3>
          <span className="text-xs text-gray-400">زمن استجابة النموذج</span>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-gray-100 shadow-sm">
          <div className="flex items-center justify-between text-gray-400 mb-2">
            <span className="text-xs font-bold">نسبة الكاش (Cache Hit)</span>
            <CheckCircle size={18} className="text-purple-500" />
          </div>
          <h3 className="text-2xl font-bold text-purple-600">{summary.cacheHitRate}%</h3>
          <span className="text-xs text-purple-600 font-medium">وفرت في الفاتورة</span>
        </div>
      </div>

      {/* Chart */}
      <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-sm">
        <h3 className="text-lg font-bold text-gray-900 mb-4">منحنى استهلاك التوكنز حسب اليوم</h3>
        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f0f0f0" />
              <XAxis dataKey="date" stroke="#9ca3af" fontSize={12} />
              <YAxis stroke="#9ca3af" fontSize={12} />
              <Tooltip />
              <Area type="monotone" dataKey="tokens" stroke="#0a3935" fill="#0a3935" fillOpacity={0.1} strokeWidth={2} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Granular Logs Table */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
        <div className="p-4 border-b border-gray-100 flex items-center justify-between">
          <h3 className="font-bold text-gray-900">سجل طلبات الذكاء الاصطناعي التفصيلي</h3>
          <select
            value={modeFilter}
            onChange={(e) => setModeFilter(e.target.value)}
            className="px-3 py-1.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold focus:outline-none"
          >
            <option value="ALL">جميع الأوضاع (Modes)</option>
            <option value="dashboard_coach">كوتش الصفحة الرئيسية</option>
            <option value="chat_assistant">المساعد في الشات</option>
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-right border-collapse text-xs">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-100 text-gray-500 font-bold">
                <th className="p-3">الوضع (Mode)</th>
                <th className="p-3">النموذج (Model)</th>
                <th className="p-3">التوكنز (In/Out)</th>
                <th className="p-3">التكلفة</th>
                <th className="p-3">زمن الاستجابة</th>
                <th className="p-3">حالة الكاش</th>
                <th className="p-3">Correlation ID</th>
                <th className="p-3">الوقت</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {loading ? (
                <tr><td colSpan={8} className="p-6 text-center text-gray-400">جاري تحميل السجلات...</td></tr>
              ) : logs.length === 0 ? (
                <tr><td colSpan={8} className="p-6 text-center text-gray-400">لا توجد طلبات ذكاء اصطناعي مسجلة</td></tr>
              ) : (
                logs.map((log) => (
                  <tr key={log.id} className="hover:bg-gray-50/50">
                    <td className="p-3 font-bold text-forest">{log.mode}</td>
                    <td className="p-3 font-mono text-gray-600">{log.model}</td>
                    <td className="p-3 font-mono">{log.tokens_in} / {log.tokens_out}</td>
                    <td className="p-3 font-mono font-bold text-emerald-600">${Number(log.cost).toFixed(6)}</td>
                    <td className="p-3 font-mono">{log.response_time_ms} ms</td>
                    <td className="p-3">
                      {log.cache_hit ? (
                        <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 font-bold">Hit</span>
                      ) : (
                        <span className="px-2 py-0.5 rounded bg-gray-100 text-gray-600">Miss</span>
                      )}
                    </td>
                    <td className="p-3 font-mono text-gray-400">{log.correlation_id || '—'}</td>
                    <td className="p-3 text-gray-500">{new Date(log.created_at).toLocaleTimeString('ar-EG')}</td>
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

export default AIUsageDashboard;
