import React, { useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { ToggleLeft, ToggleRight, Plus, Sliders, Shield, RefreshCw, CheckCircle2, AlertCircle } from 'lucide-react';
import toast from 'react-hot-toast';

interface FeatureFlag {
  id: string;
  flag_key: string;
  description: string;
  is_enabled: boolean;
  scope: string;
  scope_values: any;
  rollout_percentage: number;
  updated_at: string;
}

export const FeatureFlags: React.FC = () => {
  const [flags, setFlags] = useState<FeatureFlag[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchFlags = async () => {
    setLoading(true);
    try {
      const { data, error } = await (supabase as any)
        .from('feature_flags')
        .select('*')
        .order('flag_key', { ascending: true });

      if (error) throw error;
      setFlags(data || []);
    } catch (err: any) {
      toast.error('تعذر تحميل ألوان ومفاتيح الميزات: ' + err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchFlags();
  }, []);

  const toggleFlag = async (id: string, currentStatus: boolean) => {
    try {
      const { error } = await (supabase as any)
        .from('feature_flags')
        .update({ is_enabled: !currentStatus, updated_at: new Date().toISOString() })
        .eq('id', id);

      if (error) throw error;
      setFlags(prev => prev.map(f => f.id === id ? { ...f, is_enabled: !currentStatus } : f));
      toast.success('تم تحديث حالة الميزة بنجاح');
    } catch (err: any) {
      toast.error('تعذر تغيير حالة الميزة: ' + err.message);
    }
  };

  const updateRolloutPercentage = async (id: string, percentage: number) => {
    try {
      const { error } = await (supabase as any)
        .from('feature_flags')
        .update({ rollout_percentage: percentage, updated_at: new Date().toISOString() })
        .eq('id', id);

      if (error) throw error;
      setFlags(prev => prev.map(f => f.id === id ? { ...f, rollout_percentage: percentage } : f));
      toast.success(`تم تحديث نسبة الإطلاق إلى ${percentage}%`);
    } catch (err: any) {
      toast.error('تعذر تحديث نسبة الإطلاق: ' + err.message);
    }
  };

  return (
    <div className="space-y-6 text-right" dir="rtl">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-6 rounded-2xl border border-gray-100 shadow-sm">
        <div>
          <div className="flex items-center gap-2">
            <Sliders className="text-forest" size={24} />
            <h1 className="text-2xl font-bold text-gray-900">مفاتيح الميزات ونسب الإطلاق التدريجي (Feature Flags)</h1>
          </div>
          <p className="text-gray-500 text-sm mt-1">التحكم في تفعيل وإيقاف وإطلاق الميزات تدريجياً (10%, 25%, 50%, 100%) بدون إعادة نشر التطبيق</p>
        </div>

        <button
          onClick={fetchFlags}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-forest text-white font-bold text-sm rounded-xl hover:bg-forest/90 transition-colors shadow-sm"
        >
          <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
          تحديث المفاتيح
        </button>
      </div>

      {/* Flags List */}
      <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
        <div className="p-5 border-b border-gray-100 flex items-center justify-between">
          <h2 className="font-bold text-gray-900 text-lg">الميزات المسجلة في النظام</h2>
          <span className="text-xs text-gray-400">تتم المزامنة مباشرة مع جميع الأجهزة</span>
        </div>

        <div className="divide-y divide-gray-100">
          {loading ? (
            <div className="p-8 text-center text-gray-400">جاري تحميل ميزات النظام...</div>
          ) : flags.length === 0 ? (
            <div className="p-8 text-center text-gray-400">لا توجد مفاتيح ميزات مسجلة حالياً</div>
          ) : (
            flags.map((flag) => (
              <div key={flag.id} className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-gray-50/50 transition-colors">
                <div>
                  <div className="flex items-center gap-3">
                    <span className="font-mono font-bold text-base text-forest">{flag.flag_key}</span>
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-gray-100 text-gray-600">
                      النطاق: {flag.scope}
                    </span>
                  </div>
                  <p className="text-xs text-gray-500 mt-1">{flag.description || 'لا يوجد وصف للميزة'}</p>
                </div>

                <div className="flex items-center gap-6">
                  {/* Rollout Percentage Selector */}
                  <div className="flex items-center gap-2">
                    <span className="text-xs text-gray-400">نسبة الإطلاق:</span>
                    <select
                      value={flag.rollout_percentage}
                      onChange={(e) => updateRolloutPercentage(flag.id, Number(e.target.value))}
                      className="px-3 py-1.5 bg-gray-50 border border-gray-200 rounded-xl text-xs font-bold focus:outline-none"
                    >
                      <option value={10}>10% تدريجي</option>
                      <option value={25}>25% تدريجي</option>
                      <option value={50}>50% تدريجي</option>
                      <option value={100}>100% للجميع</option>
                    </select>
                  </div>

                  {/* Toggle Button */}
                  <button
                    onClick={() => toggleFlag(flag.id, flag.is_enabled)}
                    className="flex items-center gap-2 focus:outline-none"
                  >
                    {flag.is_enabled ? (
                      <ToggleRight size={36} className="text-emerald-600 cursor-pointer" />
                    ) : (
                      <ToggleLeft size={36} className="text-gray-300 cursor-pointer" />
                    )}
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

export default FeatureFlags;
