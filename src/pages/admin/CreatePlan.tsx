import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate, Link, useSearchParams } from 'react-router-dom';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import {
  ChevronRight, Plus, Trash2, Save, User, Calendar, Copy, Search, Dumbbell, X,
  Utensils, BookOpen, Eye, Gift, Check, ChevronUp, ChevronDown, Lock, Star, Sparkles
} from 'lucide-react';
import Button from '../../components/Button';
import Input from '../../components/Input';
import toast from 'react-hot-toast';
import Avatar from '../../components/Avatar';
import type { Profile, PlanTaskInsert } from '../../types';
import {
  NutritionTemplate,
  MealType,
  MEAL_TYPES_CONFIG,
  PRESET_CATEGORIES,
  toArabicNumeral
} from '../../types/nutritionTypes';
import { NutritionTemplateService } from '../../lib/nutritionService';

// Each Meal in a Day contains array of food item strings
type MealBlock = {
  type: MealType;
  foods: string[];
};

type PlanDay = {
  name: string;
  isFreeDay?: boolean;
  freeDayNotes?: string;
  meals: MealBlock[];
};

export const CreatePlan: React.FC = () => {
  const { userId } = useParams();
  const navigate = useNavigate();
  const { profile, user: currentUser } = useAuth();
  const [searchParams] = useSearchParams();
  const planType = searchParams.get('type') || 'nutrition';

  const [targetUser, setTargetUser] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [durationDays, setDurationDays] = useState<number>(14);

  const [title, setTitle] = useState(() => {
    const cached = sessionStorage.getItem(`healix_draft_plan_title_${userId}`);
    return cached || '';
  });

  const [days, setDays] = useState<PlanDay[]>(() => {
    try {
      const cached = sessionStorage.getItem(`healix_draft_plan_days_${userId}`);
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed.map((d: any, idx: number) => {
            if (Array.isArray(d.meals)) return d;
            const mealMap: Record<string, string[]> = {};
            const mealOrder: MealType[] = [];
            if (Array.isArray(d.tasks)) {
              d.tasks.forEach((t: any) => {
                const mType = (t.type || 'breakfast') as MealType;
                if (!mealMap[mType]) {
                  mealMap[mType] = [];
                  mealOrder.push(mType);
                }
                if (t.content && t.content.trim()) {
                  mealMap[mType].push(t.content);
                }
              });
            }
            const mealsList = mealOrder.map(mType => ({
              type: mType,
              foods: mealMap[mType].length > 0 ? mealMap[mType] : ['']
            }));
            return {
              name: d.name || `اليوم ${idx + 1}`,
              isFreeDay: !!d.isFreeDay,
              freeDayNotes: d.freeDayNotes || '',
              meals: mealsList.length > 0 ? mealsList : [
                { type: 'breakfast' as MealType, foods: [''] },
                { type: 'lunch' as MealType, foods: [''] },
                { type: 'dinner' as MealType, foods: [''] }
              ]
            };
          });
        }
      }
    } catch (e) {
      console.warn('Failed to parse cached plan days:', e);
    }

    return [
      {
        name: 'اليوم 1',
        isFreeDay: false,
        meals: [
          { type: 'breakfast', foods: [''] },
          { type: 'lunch', foods: [''] },
          { type: 'dinner', foods: [''] }
        ]
      }
    ];
  });

  const [activeDayNum, setActiveDayNum] = useState(1);

  // Template Selection Modal States
  const [isTemplateLibraryModalOpen, setIsTemplateLibraryModalOpen] = useState(false);
  const [libraryTemplates, setLibraryTemplates] = useState<NutritionTemplate[]>([]);
  const [libraryLoading, setLibraryLoading] = useState(false);
  const [librarySearch, setLibrarySearch] = useState('');
  const [libraryCategory, setLibraryCategory] = useState('الكل');

  // Client Mobile App Preview Modal State
  const [isPreviewModalOpen, setIsPreviewModalOpen] = useState(false);

  // Draft caching in sessionStorage
  useEffect(() => {
    if (userId) {
      sessionStorage.setItem(`healix_draft_plan_title_${userId}`, title);
    }
  }, [title, userId]);

  useEffect(() => {
    if (userId) {
      sessionStorage.setItem(`healix_draft_plan_days_${userId}`, JSON.stringify(days));
    }
  }, [days, userId]);

  // Fetch Target Client User Info
  useEffect(() => {
    const fetchUser = async () => {
      if (!userId) return;
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .single();

      if (error || !data) {
        toast.error("خطأ في الوصول لبيانات المريض");
        navigate(-1);
      } else {
        if (profile?.role === 'doctor' && data.assigned_doctor_id !== currentUser?.id) {
          toast.error("عذراً، هذا المريض غير مخصص لمتابعتك");
          navigate('/doctor-dashboard');
          return;
        }
        setTargetUser(data);
        if (!title) {
          setTitle(`نظام غذائي - ${new Date().toLocaleDateString('ar-EG')}`);
        }
      }
      setLoading(false);
    };
    fetchUser();
  }, [userId, currentUser, profile, navigate, title]);

  // Load Templates from Library when modal opens
  const loadLibraryTemplates = useCallback(async () => {
    setLibraryLoading(true);
    const list = await NutritionTemplateService.fetchTemplates(currentUser?.id || '', {
      search: librarySearch,
      category: libraryCategory,
      scope: 'all'
    });
    setLibraryTemplates(list);
    setLibraryLoading(false);
  }, [currentUser, librarySearch, libraryCategory]);

  useEffect(() => {
    if (isTemplateLibraryModalOpen) {
      loadLibraryTemplates();
    }
  }, [isTemplateLibraryModalOpen, loadLibraryTemplates]);

  // Action: Apply Selected Template from Library into Client Plan
  const handleSelectTemplateFromLibrary = async (templateId: string) => {
    const toastId = toast.loading('جاري تحميل القالب من المكتبة...');
    const fullTemplate = await NutritionTemplateService.fetchTemplateDetails(templateId);
    toast.dismiss(toastId);

    if (!fullTemplate) {
      toast.error('تعذر جلب تفاصيل القالب');
      return;
    }

    setDurationDays(fullTemplate.days_count);
    if (!title || title.includes('نظام غذائي -')) {
      setTitle(`${fullTemplate.name} - ${targetUser?.full_name || 'عميل'}`);
    }

    if (fullTemplate.days && fullTemplate.days.length > 0) {
      const mappedDays: PlanDay[] = fullTemplate.days.map((d) => {
        // Group foods by meal_type
        const mealMap: Record<string, string[]> = {};
        const mealOrder: MealType[] = [];

        if (d.foods && d.foods.length > 0) {
          d.foods.forEach(f => {
            if (!mealMap[f.meal_type]) {
              mealMap[f.meal_type] = [];
              mealOrder.push(f.meal_type as MealType);
            }
            if (f.food_name.trim()) {
              mealMap[f.meal_type].push(f.food_name);
            }
          });
        }

        const mealsList: MealBlock[] = mealOrder.map(mType => ({
          type: mType,
          foods: mealMap[mType].length > 0 ? mealMap[mType] : ['']
        }));

        // Default meals if none
        const finalMeals = mealsList.length > 0 ? mealsList : [
          { type: 'breakfast' as MealType, foods: [''] },
          { type: 'lunch' as MealType, foods: [''] },
          { type: 'dinner' as MealType, foods: [''] }
        ];

        return {
          name: `اليوم ${d.day_number}`,
          isFreeDay: !!d.is_free_day,
          freeDayNotes: d.free_day_notes || '',
          meals: finalMeals
        };
      });
      setDays(mappedDays);
    }

    setIsTemplateLibraryModalOpen(false);
    setActiveDayNum(1);
    toast.success(`تم إدراج القالب "${fullTemplate.name}" بنجاح!`);
  };

  // Actions for Days
  const handleAddDay = () => {
    const newDayNum = days.length + 1;
    setDays([...days, {
      name: `اليوم ${newDayNum}`,
      isFreeDay: false,
      meals: [
        { type: 'breakfast', foods: [''] },
        { type: 'lunch', foods: [''] },
        { type: 'dinner', foods: [''] }
      ]
    }]);
    setDurationDays(Math.max(durationDays, newDayNum));
    setActiveDayNum(newDayNum);
  };

  const handleDeleteCurrentDay = () => {
    if (days.length <= 1) {
      toast.error('يجب أن يحتوي النظام على يوم واحد على الأقل.');
      return;
    }
    if (!window.confirm(`هل أنت متأكد من رغبتك في حذف اليوم ${activeDayNum}؟`)) return;

    const newDays = days.filter((_, idx) => idx !== activeDayNum - 1).map((d, idx) => ({
      ...d,
      name: `اليوم ${idx + 1}`
    }));
    setDays(newDays);
    setDurationDays(newDays.length);
    setActiveDayNum(Math.max(1, activeDayNum - 1));
    toast.success('تم حذف اليوم بنجاح');
  };

  const handleToggleFreeDay = (dayIdx: number) => {
    const updated = [...days];
    const nextState = !updated[dayIdx].isFreeDay;
    updated[dayIdx] = {
      ...updated[dayIdx],
      isFreeDay: nextState,
      freeDayNotes: nextState ? 'وجبة فري مفتوحة بحرية 🎉' : ''
    };
    setDays(updated);
  };

  const handleUpdateFreeDayNotes = (dayIdx: number, notes: string) => {
    const updated = [...days];
    updated[dayIdx] = { ...updated[dayIdx], freeDayNotes: notes };
    setDays(updated);
  };

  // Actions for Meals & Foods
  const handleAddMealToDay = (dayIdx: number, mealType: MealType) => {
    const updated = [...days];
    // Check if meal already exists
    const existing = updated[dayIdx].meals.find(m => m.type === mealType);
    if (!existing) {
      updated[dayIdx].meals.push({ type: mealType, foods: [''] });
      setDays(updated);
    }
  };

  const handleRemoveMealFromDay = (dayIdx: number, mealType: MealType) => {
    const updated = [...days];
    updated[dayIdx].meals = updated[dayIdx].meals.filter(m => m.type !== mealType);
    setDays(updated);
  };

  const handleMoveMealUp = (dayIdx: number, mealIdx: number) => {
    if (mealIdx <= 0) return;
    const updated = [...days];
    const meals = updated[dayIdx].meals;
    const temp = meals[mealIdx - 1];
    meals[mealIdx - 1] = meals[mealIdx];
    meals[mealIdx] = temp;
    setDays(updated);
  };

  const handleMoveMealDown = (dayIdx: number, mealIdx: number) => {
    const updated = [...days];
    const meals = updated[dayIdx].meals;
    if (mealIdx >= meals.length - 1) return;
    const temp = meals[mealIdx + 1];
    meals[mealIdx + 1] = meals[mealIdx];
    meals[mealIdx] = temp;
    setDays(updated);
  };

  const handleAddFoodRowToMeal = (dayIdx: number, mealIdx: number) => {
    const updated = [...days];
    updated[dayIdx].meals[mealIdx].foods.push('');
    setDays(updated);
  };

  const handleUpdateFoodText = (dayIdx: number, mealIdx: number, foodIdx: number, text: string) => {
    const updated = [...days];
    updated[dayIdx].meals[mealIdx].foods[foodIdx] = text;
    setDays(updated);
  };

  const handleRemoveFoodRow = (dayIdx: number, mealIdx: number, foodIdx: number) => {
    const updated = [...days];
    updated[dayIdx].meals[mealIdx].foods.splice(foodIdx, 1);
    // If no foods left, keep one empty string
    if (updated[dayIdx].meals[mealIdx].foods.length === 0) {
      updated[dayIdx].meals[mealIdx].foods = [''];
    }
    setDays(updated);
  };

  // Save Plan Handler: 1 Task Row per Meal with foods combined by '\n'
  const handleSave = async () => {
    if (!title.trim()) return toast.error("يجب كتابة عنوان للنظام");
    setSubmitting(true);

    try {
      // 1. Insert Master Plan Record
      let planData: any;
      const insertPayload: any = {
        user_id: userId!,
        title: title.trim(),
        plan_type: 'nutrition',
        duration_days: durationDays || days.length || 14,
        start_date: new Date().toISOString(),
        status: 'active'
      };

      let { data, error: planError } = await supabase
        .from('plans')
        .insert([insertPayload])
        .select().single();

      if (planError && planError.message?.includes('duration_days')) {
        delete insertPayload.duration_days;
        const res2 = await supabase.from('plans').insert([insertPayload]).select().single();
        if (res2.error) throw res2.error;
        planData = res2.data;
      } else if (planError) {
        throw planError;
      } else {
        planData = data;
      }

      // 2. Prepare Task Records: ONE TASK RECORD PER MEAL
      const allTasksToInsert: PlanTaskInsert[] = [];
      let globalOrder = 0;

      days.forEach((day, dayIdx) => {
        if (day.isFreeDay) {
          allTasksToInsert.push({
            plan_id: planData.id,
            content: day.freeDayNotes || 'يوم فري مفتوح 🎉🍕',
            task_type: 'free_day',
            day_name: day.name,
            day_number: dayIdx + 1,
            order_index: globalOrder++,
            is_completed: false,
            metadata: { is_free_day: true, free_day_notes: day.freeDayNotes }
          });
        }

        // Process Each Meal in Day
        day.meals.forEach((meal) => {
          // Join all non-empty food lines with newline '\n'
          const nonFreeFoods = meal.foods.map(f => f.trim()).filter(Boolean);
          if (nonFreeFoods.length > 0) {
            const combinedContent = nonFreeFoods.join('\n');
            allTasksToInsert.push({
              plan_id: planData.id,
              content: combinedContent,
              task_type: day.isFreeDay ? 'free_day' : meal.type,
              day_name: day.name,
              day_number: dayIdx + 1,
              order_index: globalOrder++,
              is_completed: false,
              metadata: day.isFreeDay ? { is_free_day: true } : null
            });
          }
        });
      });

      // 3. Batch Insert All Meal Task Rows
      if (allTasksToInsert.length > 0) {
        const { error: tasksError } = await supabase
          .from('plan_tasks')
          .insert(allTasksToInsert);

        if (tasksError) throw tasksError;
      }

      // 4. Send Notification
      await supabase.from('notifications').insert([{
        user_id: userId,
        title: '🥗 نظام غذائي جديد',
        message: `قام الدكتور بإرسال نظامك الغذائي الجديد (${durationDays} يوماً): ${title}`,
        type: 'plan'
      }]);

      toast.success("تم نشر النظام الغذائي بنجاح! 🎉");

      sessionStorage.removeItem(`healix_draft_plan_title_${userId}`);
      sessionStorage.removeItem(`healix_draft_plan_days_${userId}`);

      if (profile?.role === 'admin') {
        navigate(`/admin/clients/${userId}`);
      } else {
        navigate('/doctor-dashboard');
      }

    } catch (err: any) {
      console.error(err);
      toast.error("فشل الحفظ: " + (err.message || 'خطأ غير معروف'));
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-screen bg-slate-50 text-slate-500 font-bold">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-emerald-700 mr-2"></div>
        جاري تجهيز بيئة العمل...
      </div>
    );
  }

  const currentDayIndex = activeDayNum - 1;
  const activeDayObject = days[currentDayIndex] || days[0];

  return (
    <div className="flex flex-col h-screen bg-slate-50 text-right font-sans overflow-hidden" dir="rtl">

      {/* Sticky Main Header */}
      <header className="sticky top-0 z-20 bg-white/95 backdrop-blur-md border-b border-slate-200 px-6 py-3.5 shadow-2xs">
        <div className="flex items-center justify-between gap-4 flex-wrap">

          {/* Title & Client Badge */}
          <div className="flex items-center gap-3 flex-1 min-w-[300px]">
            <Link
              to={profile?.role === 'admin' ? "/admin/clients" : "/doctor-dashboard"}
              className="p-2 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-xl transition-colors shrink-0"
              title="رجوع للمرضى"
            >
              <ChevronRight size={18} />
            </Link>

            <div className="flex items-center gap-2.5 bg-slate-100/80 px-3 py-1.5 rounded-2xl border border-slate-200/60 shrink-0">
              <Avatar src={targetUser?.avatar_url ?? undefined} name={targetUser?.full_name ?? undefined} size="sm" />
              <div>
                <p className="text-[10px] font-bold text-slate-400">العميل الحالي</p>
                <h4 className="text-xs font-extrabold text-slate-800 leading-tight">{targetUser?.full_name}</h4>
              </div>
            </div>

            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="font-bold text-lg text-slate-900 bg-transparent border-b border-transparent hover:border-slate-300 focus:border-emerald-600 focus:outline-none px-2 py-0.5 flex-1 transition-colors"
              placeholder="عنوان النظام الغذائي للعميل..."
            />
          </div>

          {/* Header Action Buttons */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setIsTemplateLibraryModalOpen(true)}
              className="flex items-center gap-1.5 px-4 py-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200/80 rounded-xl text-xs font-bold transition-all shadow-xs active:scale-98"
            >
              <BookOpen size={16} />
              📚 استخدام Template من المكتبة
            </button>

            <button
              type="button"
              onClick={() => setIsPreviewModalOpen(true)}
              className="flex items-center gap-1.5 px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition-colors"
            >
              <Eye size={15} /> المعاينة
            </button>

            <button
              type="button"
              onClick={handleSave}
              disabled={submitting}
              className="flex items-center gap-1.5 px-5 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-bold transition-all shadow-sm active:scale-98"
            >
              <Save size={15} /> {submitting ? 'جاري النشر...' : '🚀 نشر النظام للعميل'}
            </button>
          </div>

        </div>
      </header>

      {/* Editor Main Content Area */}
      <main className="flex-1 overflow-y-auto p-6 scrollbar-thin scrollbar-thumb-slate-200">
        <div className="max-w-5xl mx-auto space-y-6">

          {/* Calendar Days Selector Bar */}
          <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-2xs flex flex-col gap-3">
            <div className="flex items-center justify-between px-1">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-slate-800">
                  اليوم {toArabicNumeral(activeDayNum)} من {toArabicNumeral(days.length)}
                </span>
                {activeDayObject?.isFreeDay && (
                  <span className="px-2 py-0.5 bg-amber-100 text-amber-800 font-bold rounded-lg text-[10px] flex items-center gap-1 border border-amber-200">
                    <Gift size={12} /> يوم فري (Cheat Day)
                  </span>
                )}
              </div>

              {/* Day Controls */}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => handleToggleFreeDay(currentDayIndex)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
                    activeDayObject?.isFreeDay
                      ? 'bg-amber-500 text-white shadow-xs'
                      : 'bg-amber-50 text-amber-800 hover:bg-amber-100 border border-amber-200/70'
                  }`}
                >
                  <Gift size={14} />
                  {activeDayObject?.isFreeDay ? 'إلغاء اليوم الفري' : '🍕 يوم فري (Free Day)'}
                </button>

                {days.length > 1 && (
                  <button
                    type="button"
                    onClick={handleDeleteCurrentDay}
                    className="px-3 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-600 rounded-xl text-xs font-bold transition-colors flex items-center gap-1 border border-rose-200/60"
                  >
                    <Trash2 size={13} /> حذف اليوم
                  </button>
                )}
              </div>
            </div>

            {/* Day Numeric Pills */}
            <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
              {days.map((d, idx) => {
                const dayNum = idx + 1;
                const active = activeDayNum === dayNum;
                const isFree = d.isFreeDay;

                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setActiveDayNum(dayNum)}
                    className={`w-10 h-10 rounded-xl font-bold text-sm transition-all flex items-center justify-center shrink-0 relative ${
                      active
                        ? 'bg-emerald-700 text-white shadow-sm scale-105 ring-2 ring-emerald-700/20'
                        : isFree
                        ? 'bg-amber-100 text-amber-900 border border-amber-300 font-extrabold'
                        : 'bg-slate-50 text-slate-700 border border-slate-200/80 hover:bg-slate-100'
                    }`}
                  >
                    {toArabicNumeral(dayNum)}
                    {isFree && <span className="absolute -top-1 -right-1 w-2.5 h-2.5 bg-amber-500 rounded-full border-2 border-white"></span>}
                  </button>
                );
              })}

              <button
                type="button"
                onClick={handleAddDay}
                className="w-10 h-10 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200/60 font-bold text-lg flex items-center justify-center transition-all shrink-0"
                title="إضافة يوم جديد"
              >
                +
              </button>
            </div>
          </div>

          {/* FREE DAY BANNER */}
          {activeDayObject?.isFreeDay && (
            <div className="bg-gradient-to-r from-amber-500 to-amber-600 text-white p-5 rounded-2xl shadow-sm space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="font-bold text-base flex items-center gap-2">
                  <Gift size={20} /> 🎉 هذا اليوم عبارة عن يوم فري (Cheat Day)!
                </h3>
                <span className="text-xs bg-white/20 px-2.5 py-0.5 rounded-full font-bold">وجبة مفتوحة</span>
              </div>
              <p className="text-xs text-amber-100 leading-relaxed">
                سيتم تنبيه العميل باستغلال هذا اليوم كوجبة مفتوحة، يمكنك كتابة شروط الوجبة بالأسفل:
              </p>
              <input
                type="text"
                value={activeDayObject.freeDayNotes || ''}
                onChange={(e) => handleUpdateFreeDayNotes(currentDayIndex, e.target.value)}
                placeholder="مثال: وجبة غداء واحدة مفتوحة مع مراعاة شرب المياه..."
                className="w-full px-3.5 py-2 bg-white/10 border border-white/20 rounded-xl text-xs text-white placeholder-amber-200 focus:outline-none focus:bg-white/20"
              />
            </div>
          )}

          {/* MEALS LIST FOR ACTIVE DAY */}
          <div className="space-y-5">
            {(activeDayObject?.meals || []).map((meal, mealIdx) => {
              const mealCfg = MEAL_TYPES_CONFIG.find(m => m.type === meal.type) || {
                type: meal.type,
                title: 'وجبة إضافية',
                icon: '🍲'
              };
              const nonFreeCount = (meal.foods || []).filter(f => f.trim()).length;
              const isFirstMeal = mealIdx === 0;
              const isLastMeal = mealIdx === (activeDayObject?.meals?.length || 1) - 1;

              return (
                <div key={meal.type} className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-2xs space-y-4">
                  
                  {/* Meal Header */}
                  <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                    <div className="flex items-center gap-2 font-bold text-sm text-slate-800">
                      <span className="text-lg">{mealCfg.icon}</span>
                      <span>{mealCfg.title}</span>
                      <span className="text-xs text-slate-400 font-normal">
                        ({nonFreeCount} أكلات في الوجبة)
                      </span>
                    </div>

                    {/* Meal Controls */}
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleMoveMealUp(currentDayIndex, mealIdx)}
                        disabled={isFirstMeal}
                        className={`p-1.5 rounded-lg border transition-colors ${
                          isFirstMeal
                            ? 'text-slate-200 border-slate-100 cursor-not-allowed'
                            : 'text-slate-600 bg-slate-50 hover:bg-slate-100 border-slate-200'
                        }`}
                        title="تحريك لأعلى"
                      >
                        <ChevronUp size={14} />
                      </button>

                      <button
                        type="button"
                        onClick={() => handleMoveMealDown(currentDayIndex, mealIdx)}
                        disabled={isLastMeal}
                        className={`p-1.5 rounded-lg border transition-colors ${
                          isLastMeal
                            ? 'text-slate-200 border-slate-100 cursor-not-allowed'
                            : 'text-slate-600 bg-slate-50 hover:bg-slate-100 border-slate-200'
                        }`}
                        title="تحريك لأسفل"
                      >
                        <ChevronDown size={14} />
                      </button>

                      <button
                        type="button"
                        onClick={() => handleRemoveMealFromDay(currentDayIndex, meal.type)}
                        className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors mr-1"
                        title="حذف الوجبة"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>

                  {/* Single Line Food Items for Meal */}
                  <div className="space-y-2">
                    {meal.foods.map((foodText, fIdx) => (
                      <div
                        key={fIdx}
                        className="group flex items-center justify-between gap-3 bg-slate-50 hover:bg-slate-100/80 px-4 py-2 rounded-xl border border-slate-200/60 transition-colors"
                      >
                        <div className="flex items-center gap-2.5 flex-1">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 shrink-0"></span>
                          <input
                            type="text"
                            value={foodText}
                            onChange={(e) => handleUpdateFoodText(currentDayIndex, mealIdx, fIdx, e.target.value)}
                            className="flex-1 bg-transparent text-xs font-semibold text-slate-800 focus:outline-none focus:border-b focus:border-emerald-600 py-1"
                            placeholder="اكتب اسم الأكلة هنا (مثال: بيض مسلوق / جبنة قريش)..."
                          />
                        </div>

                        <button
                          type="button"
                          onClick={() => handleRemoveFoodRow(currentDayIndex, mealIdx, fIdx)}
                          className="text-slate-300 group-hover:text-rose-500 transition-colors p-1"
                          title="حذف الصنف"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    ))}
                  </div>

                  {/* Add Food Button */}
                  <button
                    type="button"
                    onClick={() => handleAddFoodRowToMeal(currentDayIndex, mealIdx)}
                    className="w-full py-2.5 bg-slate-50 hover:bg-emerald-50/60 text-slate-600 hover:text-emerald-800 border border-dashed border-slate-300 hover:border-emerald-300 rounded-xl font-bold text-xs transition-all flex items-center justify-center gap-1.5"
                  >
                    <Plus size={15} /> إضافة أكلة داخل الوجبة
                  </button>
                </div>
              );
            })}

            {/* Button to Add a New Meal to Day */}
            <div className="relative">
              <div className="grid grid-cols-3 md:grid-cols-6 gap-2 bg-white p-3 rounded-2xl border border-slate-200/80">
                {MEAL_TYPES_CONFIG.map(m => (
                  <button
                    key={m.type}
                    type="button"
                    onClick={() => handleAddMealToDay(currentDayIndex, m.type)}
                    className="p-2 bg-slate-50 hover:bg-emerald-50 text-slate-800 hover:text-emerald-900 rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 transition-colors border border-slate-200/60"
                  >
                    <span>{m.icon}</span>
                    <span>+ {m.title}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>

        </div>
      </main>

      {/* Template Library Selector Modal */}
      {isTemplateLibraryModalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-2xl w-full p-6 shadow-2xl space-y-4 max-h-[85vh] flex flex-col">
            
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <div className="p-2 bg-emerald-50 text-emerald-700 rounded-xl">
                  <BookOpen size={20} />
                </div>
                <div>
                  <h3 className="font-bold text-base text-slate-800">اختيار Template من المكتبة 📚</h3>
                  <p className="text-xs text-slate-400 font-medium">سيتم نسخ الوجبات والأيام وتكييفها لـ {targetUser?.full_name}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsTemplateLibraryModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 p-1"
              >
                <X size={20} />
              </button>
            </div>

            <div className="space-y-3">
              <div className="relative">
                <input
                  type="text"
                  placeholder="البحث بالاسم أو التصنيف..."
                  value={librarySearch}
                  onChange={(e) => setLibrarySearch(e.target.value)}
                  className="w-full pl-8 pr-9 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 focus:outline-none focus:border-emerald-600"
                />
                <Search className="absolute right-3 top-3 text-slate-400" size={15} />
              </div>

              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
                {PRESET_CATEGORIES.map(cat => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setLibraryCategory(cat)}
                    className={`px-3 py-1 rounded-xl text-xs font-bold border shrink-0 transition-colors ${
                      libraryCategory === cat
                        ? 'bg-emerald-700 text-white border-emerald-700'
                        : 'bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex-1 overflow-y-auto space-y-3 p-1 scrollbar-thin scrollbar-thumb-slate-200">
              {libraryLoading ? (
                <div className="flex items-center justify-center h-40 text-slate-400">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-emerald-700"></div>
                </div>
              ) : libraryTemplates.length === 0 ? (
                <div className="text-center py-12 text-slate-400 font-medium text-xs">
                  لا توجد قوالب مطابقة للبحث في المكتبة.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {libraryTemplates.map(tpl => (
                    <div
                      key={tpl.id}
                      onClick={() => handleSelectTemplateFromLibrary(tpl.id)}
                      className="p-4 bg-slate-50 hover:bg-emerald-50/70 border border-slate-200 hover:border-emerald-500 rounded-2xl cursor-pointer transition-all space-y-2 group shadow-2xs"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <h4 className="font-bold text-xs text-slate-800 group-hover:text-emerald-950 line-clamp-1">
                          {tpl.name}
                        </h4>
                        <span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 text-[10px] font-extrabold rounded-md shrink-0">
                          استخدام ↵
                        </span>
                      </div>

                      <p className="text-[11px] text-slate-500 line-clamp-2 leading-relaxed">
                        {tpl.description || 'لا يوجد وصف خاص.'}
                      </p>

                      <div className="flex items-center gap-2 pt-1 font-bold text-[10px] text-slate-400">
                        <span className="bg-white px-2 py-0.5 rounded border border-slate-200 text-slate-700">
                          {tpl.days_count} يوم
                        </span>
                        <span className="bg-white px-2 py-0.5 rounded border border-slate-200 text-slate-700">
                          {tpl.category}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

          </div>
        </div>
      )}

      {/* Client Mobile App Preview Modal */}
      {isPreviewModalOpen && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-slate-900 rounded-[40px] max-w-sm w-full p-4 shadow-2xl flex flex-col border-4 border-slate-800 relative">
            <div className="w-24 h-4 bg-slate-800 rounded-b-xl mx-auto mb-3"></div>

            <div className="bg-slate-50 rounded-[30px] overflow-hidden flex flex-col h-[600px] text-right">
              <div className="bg-emerald-700 text-white p-4 text-center">
                <span className="text-xs font-bold block opacity-80 mb-0.5">برنامج التغذية اليومي</span>
                <h3 className="font-bold text-sm truncate">{title || 'النظام الغذائي'}</h3>
              </div>

              <div className="flex gap-1.5 p-2 bg-white border-b border-slate-200 overflow-x-auto scrollbar-none">
                {days.map((_, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setActiveDayNum(idx + 1)}
                    className={`px-3 py-1 rounded-full text-xs font-bold whitespace-nowrap ${
                      activeDayNum === idx + 1 ? 'bg-emerald-700 text-white' : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    اليوم {toArabicNumeral(idx + 1)}
                  </button>
                ))}
              </div>

              <div className="flex-1 overflow-y-auto p-3 space-y-3">
                {activeDayObject?.isFreeDay && (
                  <div className="bg-amber-500 text-white p-3 rounded-2xl text-center shadow-xs">
                    <span className="font-bold text-xs block mb-1">🎉 هذا اليوم فري (Cheat Day)</span>
                    <p className="text-[11px] text-amber-100">{activeDayObject.freeDayNotes || 'وجبة مفتوحة بحرية'}</p>
                  </div>
                )}

                {activeDayObject?.meals.map(meal => {
                  const mealCfg = MEAL_TYPES_CONFIG.find(m => m.type === meal.type) || {
                    type: meal.type,
                    title: 'وجبة إضافية',
                    icon: '🍲'
                  };
                  const nonFreeFoods = meal.foods.filter(f => f.trim());
                  return (
                    <div key={meal.type} className="bg-white p-3 rounded-2xl border border-slate-200/80 shadow-2xs">
                      <div className="font-bold text-xs text-slate-800 mb-2 flex items-center gap-1.5 pb-1 border-b border-slate-100">
                        <span>{mealCfg.icon}</span>
                        <span>{mealCfg.title}</span>
                      </div>
                      {nonFreeFoods.length === 0 ? (
                        <p className="text-[11px] text-slate-400 italic">لا توجد أطعمة مسجلة.</p>
                      ) : (
                        <ul className="space-y-1">
                          {nonFreeFoods.map((foodText, fIdx) => (
                            <li key={fIdx} className="text-xs text-slate-700 flex items-center gap-2">
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-600"></span>
                              <span>{foodText}</span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="p-3 bg-white border-t border-slate-200 text-center">
                <button
                  type="button"
                  onClick={() => setIsPreviewModalOpen(false)}
                  className="w-full py-2 bg-slate-100 text-slate-700 rounded-xl font-bold text-xs"
                >
                  إغلاق المعاينة
                </button>
              </div>

            </div>
          </div>
        </div>
      )}

    </div>
  );
};

export default CreatePlan;