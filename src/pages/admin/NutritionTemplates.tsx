import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import toast from 'react-hot-toast';
import {
  Utensils, Plus, Search, Star, Copy, Trash2, Save, Eye,
  Lock, Check, Clock, X, MoreVertical, Archive, History,
  AlertCircle, Sparkles, Gift, Flame, ChevronUp, ChevronDown
} from 'lucide-react';
import {
  NutritionTemplate,
  NutritionTemplateDay,
  NutritionTemplateFood,
  MealType,
  MEAL_TYPES_CONFIG,
  PRESET_CATEGORIES,
  TemplateFilterOptions,
  toArabicNumeral
} from '../../types/nutritionTypes';
import { NutritionTemplateService } from '../../lib/nutritionService';

export const NutritionTemplates: React.FC = () => {
  const { user, profile } = useAuth();
  const isAdmin = profile?.role === 'admin';
  const userId = user?.id || '';

  // Data State
  const [templates, setTemplates] = useState<NutritionTemplate[]>([]);
  const [loadingList, setLoadingList] = useState(true);
  const [selectedTemplateId, setSelectedTemplateId] = useState<string | null>(null);

  // Filters State
  const [filters, setFilters] = useState<TemplateFilterOptions>({
    search: '',
    category: 'الكل',
    scope: 'all'
  });

  // Selected Active Template
  const [activeTemplate, setActiveTemplate] = useState<NutritionTemplate | null>(null);
  const [loadingDetails, setLoadingDetails] = useState(false);
  const [activeDayNum, setActiveDayNum] = useState(1);

  // Auto Save State
  const [saveStatus, setSaveStatus] = useState<'saved' | 'saving' | 'unsaved'>('saved');
  const autoSaveTimerRef = useRef<any>(null);

  // UI Modals & Dropdowns State
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isPreviewModalOpen, setIsPreviewModalOpen] = useState(false);
  const [isMoreMenuOpen, setIsMoreMenuOpen] = useState(false);
  const [isAddMealMenuOpen, setIsAddMealMenuOpen] = useState(false);

  // Create Template Form State
  const [newTemplateName, setNewTemplateName] = useState('');
  const [newTemplateDesc, setNewTemplateDesc] = useState('');
  const [newTemplateDays, setNewTemplateDays] = useState('14');
  const [newTemplateCategory, setNewTemplateCategory] = useState('عام');
  const [newTemplateIsOfficial, setNewTemplateIsOfficial] = useState(false);
  const [submittingCreate, setSubmittingCreate] = useState(false);

  // Fetch Templates
  const loadTemplates = useCallback(async () => {
    setLoadingList(true);
    let list = await NutritionTemplateService.fetchTemplates(userId, filters);

    if (list.length === 0 && !filters.search && filters.category === 'الكل' && filters.scope === 'all') {
      const demo = await NutritionTemplateService.seedDemoTemplateIfEmpty(userId);
      if (demo) {
        list = [demo];
        setSelectedTemplateId(demo.id);
      }
    }
    setTemplates(list);
    setLoadingList(false);
  }, [userId, filters]);

  useEffect(() => {
    loadTemplates();
  }, [loadTemplates]);

  // Load Active Template Details
  useEffect(() => {
    if (!selectedTemplateId) {
      setActiveTemplate(null);
      return;
    }

    const loadDetails = async () => {
      setLoadingDetails(true);
      const details = await NutritionTemplateService.fetchTemplateDetails(selectedTemplateId);
      setActiveTemplate(details);
      setLoadingDetails(false);
      setSaveStatus('saved');
      setActiveDayNum(1);
    };

    loadDetails();
  }, [selectedTemplateId]);

  // Auto Save Trigger
  const triggerAutoSave = useCallback((updatedTemplate: NutritionTemplate) => {
    setSaveStatus('unsaved');
    if (autoSaveTimerRef.current) clearTimeout(autoSaveTimerRef.current);

    autoSaveTimerRef.current = setTimeout(async () => {
      setSaveStatus('saving');
      const ok = await NutritionTemplateService.saveTemplate(updatedTemplate);
      if (ok) {
        setSaveStatus('saved');
      } else {
        setSaveStatus('unsaved');
        toast.error('حدث خطأ أثناء الحفظ التلقائي');
      }
    }, 1000);
  }, []);

  // Action: Save Manually
  const handleManualSave = async () => {
    if (!activeTemplate) return;
    if (autoSaveTimerRef.current) clearTimeout(autoSaveTimerRef.current);

    setSaveStatus('saving');
    const ok = await NutritionTemplateService.saveTemplate(activeTemplate);
    if (ok) {
      setSaveStatus('saved');
      toast.success('تم حفظ التغييرات بنجاح!');
      loadTemplates();
    } else {
      setSaveStatus('unsaved');
      toast.error('فشل حفظ التغييرات');
    }
  };

  // Action: Toggle Favorite
  const handleToggleFavorite = async (templateId: string, currentFav: boolean) => {
    const newFav = !currentFav;
    setTemplates(prev => prev.map(t => t.id === templateId ? { ...t, is_favorite: newFav } : t));
    if (activeTemplate && activeTemplate.id === templateId) {
      setActiveTemplate({ ...activeTemplate, is_favorite: newFav });
    }
    await NutritionTemplateService.toggleFavorite(templateId, newFav);
  };

  // Action: Duplicate (Clone)
  const handleDuplicate = async (templateId: string) => {
    setLoadingDetails(true);
    const loadingToast = toast.loading('جاري استنساخ النظام...');
    const cloned = await NutritionTemplateService.duplicateTemplate(templateId, userId);
    setLoadingDetails(false);
    toast.dismiss(loadingToast);

    if (cloned) {
      toast.success(`تم استنساخ النظام بنجاح: ${cloned.name}`);
      await loadTemplates();
      setSelectedTemplateId(cloned.id);
    } else {
      toast.error('فشل استنساخ النظام');
    }
  };

  // Action: Delete Template
  const handleDelete = async (templateId: string, name: string) => {
    setIsMoreMenuOpen(false);
    if (!window.confirm(`هل أنت متأكد من رغبتك في حذف القالب "${name}" نهائياً؟`)) return;

    const ok = await NutritionTemplateService.deleteTemplate(templateId);
    if (ok) {
      toast.success('تم حذف القالب بنجاح');
      setSelectedTemplateId(null);
      setActiveTemplate(null);
      loadTemplates();
    } else {
      toast.error('فشل حذف القالب');
    }
  };

  // Action 1: Add Day
  const handleAddDay = async () => {
    if (!activeTemplate) return;
    setLoadingDetails(true);
    const updated = await NutritionTemplateService.addDayToTemplate(activeTemplate.id);
    setLoadingDetails(false);
    if (updated) {
      setActiveTemplate(updated);
      setActiveDayNum(updated.days_count);
      toast.success(`تمت إضافة اليوم ${updated.days_count} بنجاح!`);
    }
  };

  // Action 1.b: Delete Active Day
  const handleDeleteCurrentDay = async () => {
    if (!activeTemplate || activeTemplate.days_count <= 1) {
      toast.error('لا يمكن حذف هذا اليوم. يجب أن يحتوي النظام على يوم واحد على الأقل.');
      return;
    }
    if (!window.confirm(`هل أنت متأكد من رغبتك في حذف اليوم ${activeDayNum} بالكامل؟`)) return;

    setLoadingDetails(true);
    const updated = await NutritionTemplateService.removeDayFromTemplate(activeTemplate.id, activeDayNum);
    setLoadingDetails(false);
    if (updated) {
      setActiveTemplate(updated);
      setActiveDayNum(Math.max(1, activeDayNum - 1));
      toast.success('تم حذف اليوم بنجاح!');
    }
  };

  // Action 4: Toggle Free Day Status
  const handleToggleFreeDay = () => {
    if (!activeTemplate || !activeTemplate.days) return;

    const updatedDays = activeTemplate.days.map(day => {
      if (day.day_number === activeDayNum) {
        const nextFreeState = !day.is_free_day;
        return {
          ...day,
          is_free_day: nextFreeState,
          free_day_notes: nextFreeState ? (day.free_day_notes || 'وجبة فري مفتوحة بحرية 🎉') : ''
        };
      }
      return day;
    });

    const updatedTemplate = { ...activeTemplate, days: updatedDays };
    setActiveTemplate(updatedTemplate);
    triggerAutoSave(updatedTemplate);
  };

  // Action 4.b: Update Free Day Notes
  const handleUpdateFreeDayNotes = (notes: string) => {
    if (!activeTemplate || !activeTemplate.days) return;

    const updatedDays = activeTemplate.days.map(day => {
      if (day.day_number === activeDayNum) {
        return { ...day, free_day_notes: notes };
      }
      return day;
    });

    const updatedTemplate = { ...activeTemplate, days: updatedDays };
    setActiveTemplate(updatedTemplate);
    triggerAutoSave(updatedTemplate);
  };

  // Action 3: Add Meal to Active Day
  const handleAddMealToDay = (mealType: MealType) => {
    setIsAddMealMenuOpen(false);
    if (!activeTemplate || !activeTemplate.days) return;

    const updatedDays = activeTemplate.days.map(day => {
      if (day.day_number === activeDayNum) {
        const newFood: NutritionTemplateFood = {
          meal_type: mealType,
          food_id: null,
          food_name: '',
          food_order: (day.foods?.length || 0) + 1
        };
        return { ...day, foods: [...(day.foods || []), newFood] };
      }
      return day;
    });

    const updatedTemplate = { ...activeTemplate, days: updatedDays };
    setActiveTemplate(updatedTemplate);
    triggerAutoSave(updatedTemplate);
  };

  // Action 3.b: Instant Remove Meal from Active Day
  const handleRemoveMealFromDay = (mealType: MealType) => {
    if (!activeTemplate || !activeTemplate.days) return;

    const updatedDays = activeTemplate.days.map(day => {
      if (day.day_number === activeDayNum) {
        const updatedFoods = (day.foods || []).filter(f => f.meal_type !== mealType);
        return { ...day, foods: updatedFoods };
      }
      return day;
    });

    const updatedTemplate = { ...activeTemplate, days: updatedDays };
    setActiveTemplate(updatedTemplate);
    triggerAutoSave(updatedTemplate);
  };

  // Action 3.c: Move Meal Up
  const handleMoveMealUp = (mealType: MealType) => {
    if (!activeTemplate || !activeTemplate.days) return;
    const currentDay = activeTemplate.days.find(d => d.day_number === activeDayNum);
    if (!currentDay || !currentDay.foods) return;

    const uniqueMeals: MealType[] = [];
    currentDay.foods.forEach(f => {
      if (!uniqueMeals.includes(f.meal_type)) uniqueMeals.push(f.meal_type);
    });

    const idx = uniqueMeals.indexOf(mealType);
    if (idx <= 0) return; // Already at top

    const temp = uniqueMeals[idx - 1];
    uniqueMeals[idx - 1] = uniqueMeals[idx];
    uniqueMeals[idx] = temp;

    const newFoods: NutritionTemplateFood[] = [];
    uniqueMeals.forEach(mType => {
      const mFoods = currentDay.foods.filter(f => f.meal_type === mType);
      newFoods.push(...mFoods);
    });

    const updatedDays = activeTemplate.days.map(d => {
      if (d.day_number === activeDayNum) {
        return { ...d, foods: newFoods };
      }
      return d;
    });

    const updatedTemplate = { ...activeTemplate, days: updatedDays };
    setActiveTemplate(updatedTemplate);
    triggerAutoSave(updatedTemplate);
  };

  // Action 3.d: Move Meal Down
  const handleMoveMealDown = (mealType: MealType) => {
    if (!activeTemplate || !activeTemplate.days) return;
    const currentDay = activeTemplate.days.find(d => d.day_number === activeDayNum);
    if (!currentDay || !currentDay.foods) return;

    const uniqueMeals: MealType[] = [];
    currentDay.foods.forEach(f => {
      if (!uniqueMeals.includes(f.meal_type)) uniqueMeals.push(f.meal_type);
    });

    const idx = uniqueMeals.indexOf(mealType);
    if (idx < 0 || idx >= uniqueMeals.length - 1) return; // Already at bottom

    const temp = uniqueMeals[idx + 1];
    uniqueMeals[idx + 1] = uniqueMeals[idx];
    uniqueMeals[idx] = temp;

    const newFoods: NutritionTemplateFood[] = [];
    uniqueMeals.forEach(mType => {
      const mFoods = currentDay.foods.filter(f => f.meal_type === mType);
      newFoods.push(...mFoods);
    });

    const updatedDays = activeTemplate.days.map(d => {
      if (d.day_number === activeDayNum) {
        return { ...d, foods: newFoods };
      }
      return d;
    });

    const updatedTemplate = { ...activeTemplate, days: updatedDays };
    setActiveTemplate(updatedTemplate);
    triggerAutoSave(updatedTemplate);
  };

  // Action 2: Add Direct Food Row to Meal
  const handleAddFoodRowToMeal = (mealType: MealType) => {
    if (!activeTemplate || !activeTemplate.days) return;

    const updatedDays = activeTemplate.days.map(day => {
      if (day.day_number === activeDayNum) {
        const newFood: NutritionTemplateFood = {
          meal_type: mealType,
          food_id: null,
          food_name: '',
          food_order: (day.foods?.length || 0) + 1
        };
        return { ...day, foods: [...(day.foods || []), newFood] };
      }
      return day;
    });

    const updatedTemplate = { ...activeTemplate, days: updatedDays };
    setActiveTemplate(updatedTemplate);
    triggerAutoSave(updatedTemplate);
  };

  // Action 2.b: Update Food Row Text
  const handleUpdateFoodText = (targetFood: NutritionTemplateFood, newText: string) => {
    if (!activeTemplate || !activeTemplate.days) return;

    const updatedDays = activeTemplate.days.map(day => {
      if (day.day_number === activeDayNum) {
        const updatedFoods = day.foods.map(f => {
          if (f === targetFood) return { ...f, food_name: newText };
          return f;
        });
        return { ...day, foods: updatedFoods };
      }
      return day;
    });

    const updatedTemplate = { ...activeTemplate, days: updatedDays };
    setActiveTemplate(updatedTemplate);
    triggerAutoSave(updatedTemplate);
  };

  // Action 2.c: Remove Food Row
  const handleRemoveFoodRow = (targetFood: NutritionTemplateFood) => {
    if (!activeTemplate || !activeTemplate.days) return;

    const updatedDays = activeTemplate.days.map(day => {
      if (day.day_number === activeDayNum) {
        return { ...day, foods: day.foods.filter(f => f !== targetFood) };
      }
      return day;
    });

    const updatedTemplate = { ...activeTemplate, days: updatedDays };
    setActiveTemplate(updatedTemplate);
    triggerAutoSave(updatedTemplate);
  };

  // Submit Create Template Form
  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTemplateName.trim()) {
      toast.error('يرجى إدخال اسم النظام');
      return;
    }
    const daysNum = parseInt(newTemplateDays, 10);
    if (isNaN(daysNum) || daysNum < 1 || daysNum > 30) {
      toast.error('عدد الأيام يجب أن يكون بين 1 و 30 يوماً');
      return;
    }

    setSubmittingCreate(true);
    const { data: created, error } = await NutritionTemplateService.createTemplate(
      {
        name: newTemplateName.trim(),
        description: newTemplateDesc.trim(),
        days_count: daysNum,
        category: newTemplateCategory,
        is_official: newTemplateIsOfficial
      },
      userId
    );
    setSubmittingCreate(false);

    if (created) {
      toast.success('تم إنشاء القالب بنجاح!');
      setIsCreateModalOpen(false);
      setNewTemplateName('');
      setNewTemplateDesc('');
      await loadTemplates();
      setSelectedTemplateId(created.id);
    } else {
      toast.error(error || 'حدث خطأ أثناء إنشاء القالب');
    }
  };

  const currentDayObject = activeTemplate?.days?.find(d => d.day_number === activeDayNum);

  // Group foods by meal type for active day
  const activeDayMealsMap: Record<string, NutritionTemplateFood[]> = {};
  const uniqueMealsInDay: MealType[] = [];

  if (currentDayObject?.foods) {
    currentDayObject.foods.forEach(f => {
      if (!activeDayMealsMap[f.meal_type]) {
        activeDayMealsMap[f.meal_type] = [];
        uniqueMealsInDay.push(f.meal_type);
      }
      activeDayMealsMap[f.meal_type].push(f);
    });
  }

  // Active meal types present in current day or default meals
  const activeMealTypes = uniqueMealsInDay.length > 0
    ? uniqueMealsInDay
    : (['breakfast', 'lunch', 'dinner'] as MealType[]);

  return (
    <div className="flex h-screen bg-slate-50 text-right font-sans overflow-hidden" dir="rtl">

      {/* ① LEFT SIDEBAR (مكتبة الأنظمة - Fixed ~320px) */}
      <aside className="w-80 md:w-84 bg-white border-l border-slate-200/80 flex flex-col h-full shrink-0 z-20 shadow-sm">
        
        {/* Sidebar Header */}
        <div className="p-4 border-b border-slate-100">
          <div className="flex items-center gap-2.5 mb-3">
            <div className="p-2 bg-emerald-50 text-emerald-700 rounded-xl">
              <Utensils size={20} />
            </div>
            <div>
              <h1 className="font-bold text-base text-slate-800 tracking-tight">Nutrition Templates</h1>
              <p className="text-[11px] text-slate-400 font-medium">مكتبة قوالب الأنظمة الغذائية</p>
            </div>
          </div>

          {/* Search Box */}
          <div className="relative mb-3">
            <input
              type="text"
              placeholder="البحث في القوالب..."
              value={filters.search}
              onChange={(e) => setFilters(prev => ({ ...prev, search: e.target.value }))}
              className="w-full pl-8 pr-9 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-700 focus:outline-none focus:border-emerald-600 transition-colors"
            />
            <Search className="absolute right-3 top-2.5 text-slate-400" size={15} />
            {filters.search && (
              <button onClick={() => setFilters(prev => ({ ...prev, search: '' }))} className="absolute left-2.5 top-2.5 text-slate-400 hover:text-slate-600">
                <X size={14} />
              </button>
            )}
          </div>

          {/* Filter Tabs */}
          <div className="grid grid-cols-4 gap-1 p-1 bg-slate-100/80 rounded-xl text-[11px] font-bold">
            <button
              onClick={() => setFilters(prev => ({ ...prev, scope: 'all' }))}
              className={`py-1.5 rounded-lg transition-all ${filters.scope === 'all' ? 'bg-white text-emerald-800 shadow-xs' : 'text-slate-500 hover:text-slate-800'}`}
            >
              الكل
            </button>
            <button
              onClick={() => setFilters(prev => ({ ...prev, scope: 'official' }))}
              className={`py-1.5 rounded-lg transition-all ${filters.scope === 'official' ? 'bg-white text-emerald-800 shadow-xs' : 'text-slate-500 hover:text-slate-800'}`}
            >
              الرسمية
            </button>
            <button
              onClick={() => setFilters(prev => ({ ...prev, scope: 'mine' }))}
              className={`py-1.5 rounded-lg transition-all ${filters.scope === 'mine' ? 'bg-white text-emerald-800 shadow-xs' : 'text-slate-500 hover:text-slate-800'}`}
            >
              أنظمتي
            </button>
            <button
              onClick={() => setFilters(prev => ({ ...prev, scope: 'favorites' }))}
              className={`py-1.5 rounded-lg transition-all ${filters.scope === 'favorites' ? 'bg-white text-emerald-800 shadow-xs' : 'text-slate-500 hover:text-slate-800'}`}
            >
              المفضلة
            </button>
          </div>
        </div>

        {/* Scrollable Templates Cards List (ONLY sidebar scrolls) */}
        <div className="flex-1 overflow-y-auto p-3 space-y-2.5 scrollbar-thin scrollbar-thumb-slate-200">
          {loadingList ? (
            <div className="flex items-center justify-center h-40 text-slate-400">
              <div className="animate-spin rounded-full h-7 w-7 border-b-2 border-emerald-700"></div>
            </div>
          ) : templates.length === 0 ? (
            <div className="text-center py-12 text-slate-400 px-4">
              <AlertCircle className="mx-auto mb-2 opacity-40" size={28} />
              <p className="text-xs font-medium">لا توجد قوالب مطابقة للبحث.</p>
            </div>
          ) : (
            templates.map((tpl) => {
              const isSelected = selectedTemplateId === tpl.id;
              const formattedDate = new Date(tpl.updated_at).toLocaleDateString('ar-EG', { month: 'short', day: 'numeric' });

              return (
                <div
                  key={tpl.id}
                  onClick={() => setSelectedTemplateId(tpl.id)}
                  className={`p-3.5 rounded-2xl border transition-all cursor-pointer relative ${
                    isSelected
                      ? 'bg-emerald-50/70 border-emerald-600 shadow-xs ring-1 ring-emerald-600/20'
                      : 'bg-white border-slate-200/80 hover:border-slate-300 hover:bg-slate-50/50'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2 mb-1.5">
                    <h3 className={`font-bold text-xs leading-snug line-clamp-1 ${isSelected ? 'text-emerald-950' : 'text-slate-800'}`}>
                      {tpl.name}
                    </h3>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleToggleFavorite(tpl.id, tpl.is_favorite);
                      }}
                      className="text-slate-300 hover:text-amber-400 transition-colors shrink-0 p-0.5"
                    >
                      <Star size={15} className={tpl.is_favorite ? 'fill-amber-400 text-amber-400' : ''} />
                    </button>
                  </div>

                  {/* Badges Row */}
                  <div className="flex items-center gap-1.5 flex-wrap mb-2.5">
                    <span className="px-2 py-0.5 bg-slate-100 text-slate-700 font-bold rounded-md text-[10px]">
                      {tpl.days_count} Days
                    </span>
                    <span className="px-2 py-0.5 bg-emerald-50 text-emerald-800 font-semibold rounded-md text-[10px] border border-emerald-100">
                      {tpl.category}
                    </span>
                    {tpl.is_official && (
                      <span className="px-1.5 py-0.5 bg-amber-50 text-amber-800 font-bold rounded-md text-[10px] flex items-center gap-0.5 border border-amber-100">
                        <Lock size={9} /> Official
                      </span>
                    )}
                  </div>

                  {/* Footer Meta */}
                  <div className="flex items-center justify-between text-[10px] text-slate-400 pt-2 border-t border-slate-100 font-medium">
                    <span>تعديل {formattedDate}</span>
                    <span className="font-mono bg-slate-100 px-1.5 py-0.5 rounded text-slate-600">v{tpl.version}</span>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Bottom Fixed Create Button */}
        <div className="p-3 border-t border-slate-200/80 bg-white">
          <button
            onClick={() => setIsCreateModalOpen(true)}
            className="w-full py-3 bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs rounded-xl transition-all flex items-center justify-center gap-2 shadow-sm active:scale-98"
          >
            <Plus size={16} />
            إنشاء Template جديد
          </button>
        </div>
      </aside>

      {/* ② MAIN EDITOR WORKSPACE (Single Smooth Vertical Scroll) */}
      <main className="flex-1 flex flex-col h-full overflow-y-auto relative scrollbar-thin scrollbar-thumb-slate-200">
        
        {!selectedTemplateId || !activeTemplate ? (
          /* Empty State */
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center bg-slate-50/60 my-auto">
            <div className="w-20 h-20 bg-emerald-50 text-emerald-700 rounded-3xl flex items-center justify-center mb-4 shadow-sm border border-emerald-100">
              <Utensils size={36} />
            </div>
            <h2 className="text-lg font-bold text-slate-800 mb-1">اختر نظامًا غذائيًا من القائمة</h2>
            <p className="text-xs text-slate-500 max-w-sm mb-6 leading-relaxed">
              أو قم بإنشاء قالب جديد وتجهيز وجبات الأيام لاستخدامها لاحقاً في ملفات العملاء.
            </p>
            <button
              onClick={() => setIsCreateModalOpen(true)}
              className="px-5 py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl font-bold text-xs transition-all shadow-sm flex items-center gap-2"
            >
              <Plus size={16} /> إنشاء نظام جديد
            </button>
          </div>
        ) : (
          /* Editor Workspace Container */
          <div className="flex-1 flex flex-col min-h-full">
            
            {/* Sticky Main Header */}
            <header className="sticky top-0 z-10 bg-white/95 backdrop-blur-md border-b border-slate-200 px-6 py-4 shadow-2xs">
              <div className="flex items-center justify-between gap-4 flex-wrap mb-2">
                
                {/* Title & Auto Save Badge */}
                <div className="flex items-center gap-3 flex-1 min-w-[280px]">
                  <input
                    type="text"
                    value={activeTemplate.name}
                    onChange={(e) => {
                      const updated = { ...activeTemplate, name: e.target.value };
                      setActiveTemplate(updated);
                      triggerAutoSave(updated);
                    }}
                    className="font-bold text-xl text-slate-900 bg-transparent border-b border-transparent hover:border-slate-300 focus:border-emerald-600 focus:outline-none px-1 py-0.5 flex-1 transition-colors"
                    placeholder="اسم النظام الغذائي..."
                  />

                  {/* Category Pill & Version */}
                  <span className="px-2.5 py-1 bg-emerald-50 text-emerald-800 text-xs font-bold rounded-lg border border-emerald-100 shrink-0">
                    {activeTemplate.category}
                  </span>
                  <span className="px-2 py-1 bg-slate-100 text-slate-600 text-xs font-mono font-bold rounded-lg shrink-0">
                    v{activeTemplate.version}
                  </span>

                  {/* Auto Save Status Indicator */}
                  <div className="text-xs font-bold shrink-0">
                    {saveStatus === 'saving' && (
                      <span className="text-amber-600 bg-amber-50 px-2.5 py-1 rounded-full flex items-center gap-1.5 border border-amber-100">
                        <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse"></span> جاري الحفظ...
                      </span>
                    )}
                    {saveStatus === 'saved' && (
                      <span className="text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full flex items-center gap-1.5 border border-emerald-100">
                        <Check size={13} /> تم الحفظ
                      </span>
                    )}
                    {saveStatus === 'unsaved' && (
                      <span className="text-rose-600 bg-rose-50 px-2.5 py-1 rounded-full flex items-center gap-1.5 border border-rose-100">
                        <span className="w-2 h-2 rounded-full bg-rose-500"></span> تغييرات غير محفوظة
                      </span>
                    )}
                  </div>
                </div>

                {/* Actions Header Group */}
                <div className="flex items-center gap-2 relative">
                  <button
                    onClick={handleManualSave}
                    className="flex items-center gap-1.5 px-3.5 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-bold transition-all shadow-xs"
                    title="حفظ التغييرات"
                  >
                    <Save size={15} /> Save
                  </button>

                  <button
                    onClick={() => setIsPreviewModalOpen(true)}
                    className="flex items-center gap-1.5 px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition-colors"
                    title="معاينة النظام كما يراه العميل"
                  >
                    <Eye size={15} /> Preview
                  </button>

                  <button
                    onClick={() => handleDuplicate(activeTemplate.id)}
                    className="flex items-center gap-1.5 px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition-colors"
                    title="استنساخ قالب مستقل"
                  >
                    <Copy size={15} /> Duplicate
                  </button>

                  <button
                    onClick={() => handleToggleFavorite(activeTemplate.id, activeTemplate.is_favorite)}
                    className="p-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl transition-colors"
                    title="إضافة للمفضلة"
                  >
                    <Star size={16} className={activeTemplate.is_favorite ? 'fill-amber-400 text-amber-400' : ''} />
                  </button>

                  {/* More Dropdown Menu */}
                  <div className="relative">
                    <button
                      onClick={() => setIsMoreMenuOpen(!isMoreMenuOpen)}
                      className="p-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl transition-colors"
                      title="المزيد من الخيارات"
                    >
                      <MoreVertical size={16} />
                    </button>

                    {isMoreMenuOpen && (
                      <div className="absolute left-0 top-11 bg-white border border-slate-200 rounded-xl shadow-xl py-1 w-44 z-30 font-medium text-xs text-slate-700">
                        <button
                          onClick={() => {
                            setIsMoreMenuOpen(false);
                            toast.success('تمت أرشفة النظام بنجاح');
                          }}
                          className="w-full text-right px-3.5 py-2 hover:bg-slate-50 flex items-center gap-2"
                        >
                          <Archive size={14} /> Archive
                        </button>
                        <button
                          onClick={() => {
                            setIsMoreMenuOpen(false);
                            toast(`إصدار النظام الحالي: v${activeTemplate.version}`);
                          }}
                          className="w-full text-right px-3.5 py-2 hover:bg-slate-50 flex items-center gap-2"
                        >
                          <History size={14} /> Version History
                        </button>
                        <div className="my-1 border-t border-slate-100"></div>
                        <button
                          onClick={() => handleDelete(activeTemplate.id, activeTemplate.name)}
                          className="w-full text-right px-3.5 py-2 hover:bg-rose-50 text-rose-600 flex items-center gap-2 font-bold"
                        >
                          <Trash2 size={14} /> Delete
                        </button>
                      </div>
                    )}
                  </div>
                </div>

              </div>

              {/* Description Inline Input */}
              <input
                type="text"
                value={activeTemplate.description || ''}
                onChange={(e) => {
                  const updated = { ...activeTemplate, description: e.target.value };
                  setActiveTemplate(updated);
                  triggerAutoSave(updated);
                }}
                placeholder="وصف مختصر لمناسبة النظام والخصائص الغذائية..."
                className="text-xs text-slate-500 bg-transparent border-b border-transparent hover:border-slate-200 focus:border-emerald-600 focus:outline-none px-1 py-0.5 w-full"
              />
            </header>

            {/* ③ DAY EDITOR SECTION */}
            <div className="p-6 space-y-6 max-w-5xl mx-auto w-full">
              
              {/* Calendar Days Selector Bar with Add & Delete Day Options */}
              <div className="bg-white p-3.5 rounded-2xl border border-slate-200/80 shadow-2xs flex flex-col gap-3">
                <div className="flex items-center justify-between px-1">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-slate-800">اليوم {toArabicNumeral(activeDayNum)} من {toArabicNumeral(activeTemplate.days_count)}</span>
                    {currentDayObject?.is_free_day && (
                      <span className="px-2 py-0.5 bg-amber-100 text-amber-800 font-bold rounded-lg text-[10px] flex items-center gap-1 border border-amber-200">
                        <Gift size={12} /> يوم فري (Cheat Day)
                      </span>
                    )}
                  </div>

                  {/* Actions for Day (Free Day Toggle & Delete Day) */}
                  <div className="flex items-center gap-2">
                    <button
                      onClick={handleToggleFreeDay}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
                        currentDayObject?.is_free_day
                          ? 'bg-amber-500 text-white shadow-xs'
                          : 'bg-amber-50 text-amber-800 hover:bg-amber-100 border border-amber-200/70'
                      }`}
                    >
                      <Gift size={14} />
                      {currentDayObject?.is_free_day ? 'إلغاء اليوم الفري' : '🍕 يوم فري (Free Day)'}
                    </button>

                    {activeTemplate.days_count > 1 && (
                      <button
                        onClick={handleDeleteCurrentDay}
                        className="px-3 py-1.5 bg-rose-50 hover:bg-rose-100 text-rose-600 rounded-xl text-xs font-bold transition-colors flex items-center gap-1 border border-rose-200/60"
                        title={`حذف اليوم ${activeDayNum}`}
                      >
                        <Trash2 size={13} /> حذف اليوم
                      </button>
                    )}
                  </div>
                </div>

                {/* Day Numeric Pills (١, ٢, ٣ ...) */}
                <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
                  {Array.from({ length: activeTemplate.days_count }, (_, i) => i + 1).map((dayNum) => {
                    const active = activeDayNum === dayNum;
                    const dayObj = activeTemplate.days?.find(d => d.day_number === dayNum);
                    const isFree = dayObj?.is_free_day;

                    return (
                      <button
                        key={dayNum}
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

                  {/* Add Day Button */}
                  <button
                    onClick={handleAddDay}
                    className="w-10 h-10 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200/60 font-bold text-lg flex items-center justify-center transition-all shrink-0"
                    title="إضافة يوم جديد"
                  >
                    +
                  </button>
                </div>
              </div>

              {/* FREE DAY BANNER (IF ACTIVE FOR DAY) */}
              {currentDayObject?.is_free_day && (
                <div className="bg-gradient-to-r from-amber-500 to-amber-600 text-white p-5 rounded-2xl shadow-sm space-y-2">
                  <div className="flex items-center justify-between">
                    <h3 className="font-bold text-base flex items-center gap-2">
                      <Gift size={20} /> 🎉 هذا اليوم عبارة عن يوم فري (Cheat Day)!
                    </h3>
                    <span className="text-xs bg-white/20 px-2.5 py-0.5 rounded-full font-bold">وجبة مفتوحة</span>
                  </div>
                  <p className="text-xs text-amber-100 leading-relaxed">
                    يمكنك كتابة ملاحظات خاصة باليوم الفري أو السعرات المسموحة بالأسفل:
                  </p>
                  <input
                    type="text"
                    value={currentDayObject.free_day_notes || ''}
                    onChange={(e) => handleUpdateFreeDayNotes(e.target.value)}
                    placeholder="مثال: وجبة مفتوحة واحدة في الغداء مع شرب 3 لتر ماء..."
                    className="w-full px-3.5 py-2 bg-white/10 border border-white/20 rounded-xl text-xs text-white placeholder-amber-200 focus:outline-none focus:bg-white/20"
                  />
                </div>
              )}

              {/* DYNAMIC MEALS LIST FOR ACTIVE DAY */}
              <div className="space-y-5">
                {loadingDetails ? (
                  <div className="flex justify-center items-center py-20 text-slate-400">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-emerald-700"></div>
                  </div>
                ) : (
                  <>
                    {activeMealTypes.map((mealType, mealIdx) => {
                      const mealCfg = MEAL_TYPES_CONFIG.find(m => m.type === mealType) || {
                        type: mealType,
                        title: 'وجبة إضافية',
                        icon: '🍲'
                      };
                      const mealFoods = activeDayMealsMap[mealType] || [];
                      const isFirstMeal = mealIdx === 0;
                      const isLastMeal = mealIdx === activeMealTypes.length - 1;

                      return (
                        <div key={mealType} className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-2xs space-y-4 transition-all">
                          
                          {/* Meal Header with Reorder Controls & Instant Delete */}
                          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                            <div className="flex items-center gap-2 font-bold text-sm text-slate-800">
                              <span className="text-lg">{mealCfg.icon}</span>
                              <span>{mealCfg.title}</span>
                              <span className="text-xs text-slate-400 font-normal">
                                ({mealFoods.length} أكلات)
                              </span>
                            </div>

                            {/* Controls Group (Move Up, Move Down, Instant Delete) */}
                            <div className="flex items-center gap-1">
                              <button
                                onClick={() => handleMoveMealUp(mealType)}
                                disabled={isFirstMeal}
                                className={`p-1.5 rounded-lg border transition-colors ${
                                  isFirstMeal
                                    ? 'text-slate-200 border-slate-100 cursor-not-allowed'
                                    : 'text-slate-600 bg-slate-50 hover:bg-slate-100 border-slate-200'
                                }`}
                                title="تحريك الوجبة لأعلى"
                              >
                                <ChevronUp size={14} />
                              </button>

                              <button
                                onClick={() => handleMoveMealDown(mealType)}
                                disabled={isLastMeal}
                                className={`p-1.5 rounded-lg border transition-colors ${
                                  isLastMeal
                                    ? 'text-slate-200 border-slate-100 cursor-not-allowed'
                                    : 'text-slate-600 bg-slate-50 hover:bg-slate-100 border-slate-200'
                                }`}
                                title="تحريك الوجبة لأسفل"
                              >
                                <ChevronDown size={14} />
                              </button>

                              <button
                                onClick={() => handleRemoveMealFromDay(mealType)}
                                className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors mr-1"
                                title={`حذف وجبة ${mealCfg.title} فورياً`}
                              >
                                <Trash2 size={15} />
                              </button>
                            </div>
                          </div>

                          {/* Food Rows (Direct Editable Single Lines) */}
                          <div className="space-y-2">
                            {mealFoods.length === 0 ? (
                              <p className="text-xs text-slate-400 italic py-1 px-1">اضغط على زر "+ إضافة أكلة" بالأسفل لكتابة الصنف.</p>
                            ) : (
                              mealFoods.map((food, fIdx) => (
                                <div
                                  key={food.id || fIdx}
                                  className="group flex items-center justify-between gap-3 bg-slate-50 hover:bg-slate-100/80 px-4 py-2 rounded-xl border border-slate-200/60 transition-colors"
                                >
                                  <div className="flex items-center gap-2.5 flex-1">
                                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 shrink-0"></span>
                                    <input
                                      type="text"
                                      value={food.food_name}
                                      onChange={(e) => handleUpdateFoodText(food, e.target.value)}
                                      className="flex-1 bg-transparent text-xs font-semibold text-slate-800 focus:outline-none focus:border-b focus:border-emerald-600 py-1"
                                      placeholder="اكتب اسم الأكلة هنا (مثال: بيض مسلوق / فراخ / رز)..."
                                      autoFocus={!food.food_name}
                                    />
                                  </div>

                                  <button
                                    onClick={() => handleRemoveFoodRow(food)}
                                    className="text-slate-300 group-hover:text-rose-500 transition-colors p-1"
                                    title="حذف الأكلة"
                                  >
                                    <Trash2 size={15} />
                                  </button>
                                </div>
                              ))
                            )}
                          </div>

                          {/* Direct Inline Add Food Button */}
                          <button
                            onClick={() => handleAddFoodRowToMeal(mealType)}
                            className="w-full py-2.5 bg-slate-50 hover:bg-emerald-50/60 text-slate-600 hover:text-emerald-800 border border-dashed border-slate-300 hover:border-emerald-300 rounded-xl font-bold text-xs transition-all flex items-center justify-center gap-1.5"
                          >
                            <Plus size={15} /> إضافة أكلة
                          </button>
                        </div>
                      );
                    })}

                    {/* Button to Add a New Meal to Day */}
                    <div className="relative">
                      <button
                        onClick={() => setIsAddMealMenuOpen(!isAddMealMenuOpen)}
                        className="w-full py-3 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200/80 font-bold text-xs rounded-2xl transition-all flex items-center justify-center gap-2 shadow-2xs"
                      >
                        <Plus size={16} /> إضافة وجبة جديدة للليوم {toArabicNumeral(activeDayNum)}
                      </button>

                      {isAddMealMenuOpen && (
                        <div className="absolute right-0 left-0 top-14 bg-white border border-slate-200 rounded-2xl shadow-xl p-2 z-20 grid grid-cols-2 gap-2 text-xs font-bold">
                          {MEAL_TYPES_CONFIG.map(m => (
                            <button
                              key={m.type}
                              onClick={() => handleAddMealToDay(m.type)}
                              className="p-2.5 bg-slate-50 hover:bg-emerald-50 text-slate-800 hover:text-emerald-900 rounded-xl flex items-center gap-2 text-right transition-colors"
                            >
                              <span>{m.icon}</span>
                              <span>{m.title}</span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </>
                )}
              </div>

            </div>

          </div>
        )}

      </main>

      {/* ⑤ CLIENT MOBILE PREVIEW MODAL */}
      {isPreviewModalOpen && activeTemplate && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-slate-900 rounded-[40px] max-w-sm w-full p-4 shadow-2xl flex flex-col border-4 border-slate-800 relative">
            
            {/* Phone Speaker Notch */}
            <div className="w-24 h-4 bg-slate-800 rounded-b-xl mx-auto mb-3"></div>

            {/* Mobile App Screen Shell */}
            <div className="bg-slate-50 rounded-[30px] overflow-hidden flex flex-col h-[600px] text-right">
              
              {/* App Header */}
              <div className="bg-emerald-700 text-white p-4 text-center relative">
                <span className="text-xs font-bold block opacity-80 mb-0.5">برنامج التغذية اليومي</span>
                <h3 className="font-bold text-sm truncate">{activeTemplate.name}</h3>
              </div>

              {/* Day Pills inside Mobile View */}
              <div className="flex gap-1.5 p-2 bg-white border-b border-slate-200 overflow-x-auto scrollbar-none">
                {Array.from({ length: activeTemplate.days_count }, (_, i) => i + 1).map(dayNum => (
                  <button
                    key={dayNum}
                    onClick={() => setActiveDayNum(dayNum)}
                    className={`px-3 py-1 rounded-full text-xs font-bold whitespace-nowrap ${
                      activeDayNum === dayNum ? 'bg-emerald-700 text-white' : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    اليوم {toArabicNumeral(dayNum)}
                  </button>
                ))}
              </div>

              {/* Client View Meals List */}
              <div className="flex-1 overflow-y-auto p-3 space-y-3">
                {currentDayObject?.is_free_day && (
                  <div className="bg-amber-500 text-white p-3 rounded-2xl text-center shadow-xs">
                    <span className="font-bold text-xs block mb-1">🎉 هذا اليوم فري (Cheat Day)</span>
                    <p className="text-[11px] text-amber-100">{currentDayObject.free_day_notes || 'وجبة مفتوحة بحرية'}</p>
                  </div>
                )}

                {activeMealTypes.map(mealType => {
                  const mealCfg = MEAL_TYPES_CONFIG.find(m => m.type === mealType) || {
                    type: mealType,
                    title: 'وجبة إضافية',
                    icon: '🍲'
                  };
                  const mealFoods = activeDayMealsMap[mealType] || [];
                  return (
                    <div key={mealType} className="bg-white p-3 rounded-2xl border border-slate-200/80 shadow-2xs">
                      <div className="font-bold text-xs text-slate-800 mb-2 flex items-center gap-1.5 pb-1 border-b border-slate-100">
                        <span>{mealCfg.icon}</span>
                        <span>{mealCfg.title}</span>
                      </div>
                      {mealFoods.length === 0 ? (
                        <p className="text-[11px] text-slate-400 italic">لا توجد أطعمة مسجلة.</p>
                      ) : (
                        <ul className="space-y-1">
                          {mealFoods.map((f, idx) => (
                            <li key={idx} className="text-xs text-slate-700 flex items-center gap-2">
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-600"></span>
                              <span>{f.food_name || '...'}</span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* App Footer */}
              <div className="p-3 bg-white border-t border-slate-200 text-center">
                <button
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

      {/* MODAL 6: Create Template Modal */}
      {isCreateModalOpen && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="font-bold text-base text-slate-800">إنشاء Template جديد 🍽️</h3>
              <button onClick={() => setIsCreateModalOpen(false)} className="text-slate-400 hover:text-slate-600">
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleCreateSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">اسم القالب *</label>
                <input
                  type="text"
                  required
                  placeholder="مثال: النظام المتوازن - 14 يوم"
                  value={newTemplateName}
                  onChange={(e) => setNewTemplateName(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:border-emerald-600"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">الوصف المكتوب</label>
                <textarea
                  rows={2}
                  placeholder="وصف مختصر لمناسبة النظام..."
                  value={newTemplateDesc}
                  onChange={(e) => setNewTemplateDesc(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:border-emerald-600 resize-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">عدد الأيام (الافتراضي: 14)</label>
                <input
                  type="number"
                  min={1}
                  max={30}
                  value={newTemplateDays}
                  onChange={(e) => setNewTemplateDays(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:border-emerald-600"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">التصنيف</label>
                <div className="flex gap-1.5 flex-wrap">
                  {PRESET_CATEGORIES.filter(c => c !== 'الكل').map(cat => (
                    <button
                      type="button"
                      key={cat}
                      onClick={() => setNewTemplateCategory(cat)}
                      className={`px-3 py-1 rounded-lg text-xs font-bold border transition-colors ${
                        newTemplateCategory === cat ? 'bg-emerald-700 text-white border-emerald-700' : 'bg-slate-50 text-slate-600 border-slate-200'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>

              {isAdmin && (
                <div className="flex items-center gap-2 pt-1">
                  <input
                    type="checkbox"
                    id="officialCheck"
                    checked={newTemplateIsOfficial}
                    onChange={(e) => setNewTemplateIsOfficial(e.target.checked)}
                    className="w-4 h-4 text-emerald-600 rounded border-slate-300 focus:ring-emerald-500"
                  />
                  <label htmlFor="officialCheck" className="text-xs font-bold text-slate-700 cursor-pointer">
                    اعتماده كنظام رسمي لشركة هيليكس (Official Template)
                  </label>
                </div>
              )}

              <div className="flex gap-2 pt-2">
                <button
                  type="submit"
                  disabled={submittingCreate}
                  className="flex-1 py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs rounded-xl transition-colors shadow-xs"
                >
                  {submittingCreate ? 'جاري الإنشاء...' : 'إنشاء وقالب تلقائي'}
                </button>
                <button
                  type="button"
                  onClick={() => setIsCreateModalOpen(false)}
                  className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-xl transition-colors"
                >
                  إلغاء
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
};

export default NutritionTemplates;
