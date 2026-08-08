import { supabase } from './supabase';
import {
  FoodItem,
  NutritionTemplate,
  NutritionTemplateDay,
  NutritionTemplateFood,
  TemplateFilterOptions,
  MealType
} from '../types/nutritionTypes';

const dbFrom = (table: string) => (supabase.from as any)(table);

export class NutritionTemplateService {
  /**
   * Fetch foods library items with optional filtering by category or name.
   */
  static async fetchFoods(category?: string, search?: string): Promise<FoodItem[]> {
    try {
      let query = dbFrom('foods').select('*').order('name', { ascending: true });
      
      if (category && category !== 'الكل') {
        query = query.eq('category', category);
      }
      if (search && search.trim()) {
        query = query.ilike('name', `%${search.trim()}%`);
      }

      const { data, error } = await query;
      if (error) throw error;
      return (data as FoodItem[]) || [];
    } catch (error) {
      console.error('[NutritionTemplateService] Error fetching foods:', error);
      return [];
    }
  }

  /**
   * Add a new food item to the Foods Library.
   */
  static async createFoodItem(food: { name: string; category: string }): Promise<FoodItem | null> {
    try {
      const { data, error } = await dbFrom('foods')
        .insert({
          name: food.name.trim(),
          category: food.category || 'عام'
        })
        .select('*')
        .single();

      if (error) throw error;
      return data as FoodItem;
    } catch (error) {
      console.error('[NutritionTemplateService] Error creating food item:', error);
      return null;
    }
  }

  /**
   * Fetch template list with filters (Official vs My vs Favorites, Search, Category, Tags).
   */
  static async fetchTemplates(
    currentUserId?: string,
    filters?: TemplateFilterOptions
  ): Promise<NutritionTemplate[]> {
    try {
      let query = dbFrom('nutrition_templates')
        .select('*')
        .order('updated_at', { ascending: false });

      if (filters?.scope === 'official') {
        query = query.eq('is_official', true);
      } else if (filters?.scope === 'mine' && currentUserId) {
        query = query.eq('created_by', currentUserId);
      } else if (filters?.scope === 'favorites') {
        query = query.eq('is_favorite', true);
      }

      if (filters?.category && filters.category !== 'الكل') {
        query = query.eq('category', filters.category);
      }

      if (filters?.tag) {
        query = query.contains('tags', [filters.tag]);
      }

      if (filters?.search && filters.search.trim()) {
        const term = `%${filters.search.trim()}%`;
        query = query.or(`name.ilike.${term},description.ilike.${term},category.ilike.${term}`);
      }

      const { data, error } = await query;
      if (error) throw error;

      return (data || []).map((t: any) => ({
        id: t.id,
        name: t.name,
        description: t.description || '',
        days_count: t.days_count || 14,
        category: t.category || 'عام',
        tags: Array.isArray(t.tags) ? t.tags : [],
        is_official: !!t.is_official,
        version: t.version || 1,
        created_by: t.created_by,
        creator_name: t.profiles?.full_name || (t.is_official ? 'هيليكس (رسمي)' : 'مستخدم'),
        is_favorite: !!t.is_favorite,
        created_at: t.created_at,
        updated_at: t.updated_at
      }));
    } catch (error) {
      console.error('[NutritionTemplateService] Error fetching templates:', error);
      return [];
    }
  }

  /**
   * Fetch complete template details (Template + Days + Foods).
   */
  static async fetchTemplateDetails(templateId: string): Promise<NutritionTemplate | null> {
    try {
      const { data: template, error: tErr } = await dbFrom('nutrition_templates')
        .select('*')
        .eq('id', templateId)
        .single();

      if (tErr || !template) throw tErr;

      // Fetch Days
      const { data: daysData } = await dbFrom('nutrition_template_days')
        .select('*')
        .eq('template_id', templateId)
        .order('day_number', { ascending: true });

      const daysList = daysData || [];
      const dayIds = daysList.map((d: any) => d.id);

      // Fetch Foods for all days
      let foodsMap: Record<string, NutritionTemplateFood[]> = {};
      if (dayIds.length > 0) {
        const { data: foodsData } = await dbFrom('nutrition_template_foods')
          .select('*')
          .in('day_id', dayIds)
          .order('food_order', { ascending: true });

        if (foodsData) {
          foodsData.forEach((f: any) => {
            if (!foodsMap[f.day_id]) foodsMap[f.day_id] = [];
            foodsMap[f.day_id].push({
              id: f.id,
              day_id: f.day_id,
              meal_type: f.meal_type as MealType,
              food_id: f.food_id,
              food_name: f.food_name,
              food_order: f.food_order
            });
          });
        }
      }

      const structuredDays: NutritionTemplateDay[] = daysList.map((d: any) => ({
        id: d.id,
        template_id: d.template_id,
        day_number: d.day_number,
        is_free_day: !!d.is_free_day,
        free_day_notes: d.free_day_notes || '',
        foods: foodsMap[d.id] || []
      }));

      return {
        id: template.id,
        name: template.name,
        description: template.description || '',
        days_count: template.days_count || 14,
        category: template.category || 'عام',
        tags: Array.isArray(template.tags) ? template.tags : [],
        is_official: !!template.is_official,
        version: template.version || 1,
        created_by: template.created_by,
        creator_name: template.profiles?.full_name || (template.is_official ? 'هيليكس (رسمي)' : 'مستخدم'),
        is_favorite: !!template.is_favorite,
        created_at: template.created_at,
        updated_at: template.updated_at,
        days: structuredDays
      };
    } catch (error) {
      console.error('[NutritionTemplateService] Error fetching template details:', error);
      return null;
    }
  }

  /**
   * Create a new template with initial 14 empty days.
   */
  static async createTemplate(
    data: {
      name: string;
      description?: string;
      days_count?: number;
      category?: string;
      tags?: string[];
      is_official?: boolean;
    },
    creatorId: string
  ): Promise<{ data: NutritionTemplate | null; error?: string }> {
    try {
      const daysCount = data.days_count || 14;
      const validCreatorId = (creatorId && creatorId.trim()) ? creatorId.trim() : null;

      const { data: newTemplate, error } = await dbFrom('nutrition_templates')
        .insert({
          name: data.name.trim(),
          description: data.description?.trim() || '',
          days_count: daysCount,
          category: data.category || 'عام',
          tags: data.tags || [],
          is_official: !!data.is_official,
          created_by: validCreatorId,
          version: 1
        })
        .select('*')
        .single();

      if (error || !newTemplate) {
        console.error('[NutritionTemplateService] Supabase Error creating template:', error);
        return { data: null, error: error?.message || error?.details || 'فشلت عملية الإضافة في قاعدة البيانات' };
      }

      // Insert Days
      const daysPayload = Array.from({ length: daysCount }, (_, i) => ({
        template_id: newTemplate.id,
        day_number: i + 1
      }));

      const { error: daysError } = await dbFrom('nutrition_template_days').insert(daysPayload);
      if (daysError) {
        console.error('[NutritionTemplateService] Error inserting days:', daysError);
      }

      const fullTemplate = await this.fetchTemplateDetails(newTemplate.id);
      return { data: fullTemplate };
    } catch (error: any) {
      console.error('[NutritionTemplateService] Error creating template:', error);
      return { data: null, error: error?.message || 'حدث خطأ غير متوقع' };
    }
  }

  /**
   * Save / Update template details & foods structure.
   */
  static async saveTemplate(template: NutritionTemplate): Promise<boolean> {
    try {
      // 1. Update Template Metadata
      const { error: tErr } = await dbFrom('nutrition_templates')
        .update({
          name: template.name,
          description: template.description,
          category: template.category,
          tags: template.tags,
          is_official: template.is_official,
          is_favorite: template.is_favorite,
          updated_at: new Date().toISOString()
        })
        .eq('id', template.id);

      if (tErr) throw tErr;

      if (!template.days) return true;

      // 2. Process Days and Foods
      for (const day of template.days) {
        if (!day.id) continue;

        // Update day attributes (is_free_day, free_day_notes)
        await dbFrom('nutrition_template_days')
          .update({
            is_free_day: !!day.is_free_day,
            free_day_notes: day.free_day_notes || ''
          })
          .eq('id', day.id);

        // Delete existing foods for this day and re-insert fresh
        await dbFrom('nutrition_template_foods').delete().eq('day_id', day.id);

        if (day.foods && day.foods.length > 0) {
          const foodsPayload = day.foods.map((f, idx) => ({
            day_id: day.id,
            meal_type: f.meal_type,
            food_id: f.food_id || null,
            food_name: f.food_name,
            food_order: idx + 1
          }));

          await dbFrom('nutrition_template_foods').insert(foodsPayload);
        }
      }

      return true;
    } catch (err) {
      console.error('[NutritionTemplateService] Error saving template:', err);
      return false;
    }
  }

  /**
   * Clone/Duplicate a template to create a new copy.
   */
  static async duplicateTemplate(templateId: string, creatorId: string): Promise<NutritionTemplate | null> {
    const source = await this.fetchTemplateDetails(templateId);
    if (!source) return null;

    const createRes = await this.createTemplate(
      {
        name: `${source.name} (نسخة)`,
        description: source.description,
        days_count: source.days_count,
        category: source.category,
        tags: source.tags,
        is_official: false
      },
      creatorId
    );
    const newTemplate = createRes.data;

    if (!newTemplate || !newTemplate.days || !source.days) return newTemplate;

    // Copy foods day by day
    for (let i = 0; i < source.days.length; i++) {
      const sourceDay = source.days[i];
      const targetDay = newTemplate.days[i];

      if (sourceDay && targetDay && sourceDay.foods.length > 0) {
        const foodsPayload = sourceDay.foods.map((f, idx) => ({
          day_id: targetDay.id,
          meal_type: f.meal_type,
          food_id: f.food_id || null,
          food_name: f.food_name,
          food_order: idx + 1
        }));

        await dbFrom('nutrition_template_foods').insert(foodsPayload);
      }
    }

    return this.fetchTemplateDetails(newTemplate.id);
  }

  /**
   * Toggle Favorite status of a template.
   */
  static async toggleFavorite(templateId: string, isFavorite: boolean): Promise<boolean> {
    const { error } = await dbFrom('nutrition_templates')
      .update({ is_favorite: isFavorite, updated_at: new Date().toISOString() })
      .eq('id', templateId);

    return !error;
  }

  /**
   * Delete a template by ID.
   */
  static async deleteTemplate(templateId: string): Promise<boolean> {
    const { error } = await dbFrom('nutrition_templates').delete().eq('id', templateId);
    return !error;
  }

  /**
   * Add a new day to an existing template.
   */
  static async addDayToTemplate(templateId: string): Promise<NutritionTemplate | null> {
    try {
      const template = await this.fetchTemplateDetails(templateId);
      if (!template) return null;

      const nextDayNumber = template.days_count + 1;

      // Update days_count in template
      await dbFrom('nutrition_templates')
        .update({ days_count: nextDayNumber, updated_at: new Date().toISOString() })
        .eq('id', templateId);

      // Insert new day
      await dbFrom('nutrition_template_days').insert({
        template_id: templateId,
        day_number: nextDayNumber
      });

      return this.fetchTemplateDetails(templateId);
    } catch (err) {
      console.error('[NutritionTemplateService] Error adding day:', err);
      return null;
    }
  }

  /**
   * Remove a day from a template by day number.
   */
  static async removeDayFromTemplate(templateId: string, dayNumber: number): Promise<NutritionTemplate | null> {
    try {
      const template = await this.fetchTemplateDetails(templateId);
      if (!template || template.days_count <= 1) return template;

      const targetDay = template.days?.find(d => d.day_number === dayNumber);
      if (targetDay?.id) {
        await dbFrom('nutrition_template_days').delete().eq('id', targetDay.id);
      }

      // Re-number remaining days
      const remainingDays = template.days?.filter(d => d.day_number !== dayNumber) || [];
      for (let i = 0; i < remainingDays.length; i++) {
        const d = remainingDays[i];
        if (d.id && d.day_number !== i + 1) {
          await dbFrom('nutrition_template_days').update({ day_number: i + 1 }).eq('id', d.id);
        }
      }

      const newDaysCount = template.days_count - 1;
      await dbFrom('nutrition_templates')
        .update({ days_count: newDaysCount, updated_at: new Date().toISOString() })
        .eq('id', templateId);

      return this.fetchTemplateDetails(templateId);
    } catch (err) {
      console.error('[NutritionTemplateService] Error removing day:', err);
      return null;
    }
  }

  /**
   * Seed demo data if database contains no templates.
   */
  static async seedDemoTemplateIfEmpty(creatorId?: string): Promise<NutritionTemplate | null> {
    const existing = await this.fetchTemplates();
    if (existing.length > 0) return existing[0];

    const seedRes = await this.createTemplate(
      {
        name: 'النظام الغذائي المتوازن - 14 يوم',
        description: 'نظام غذائي متوازن مناسب لشخص بالغ يتمتع بصحة جيدة، ويستخدم كتجربة داخل لوحة التحكم.',
        days_count: 14,
        category: 'عام',
        tags: ['تغذية صحية', 'تثبيت', 'متوازن'],
        is_official: true
      },
      creatorId || ''
    );
    const demo1 = seedRes.data;

    if (demo1 && demo1.days) {
      const sampleMeals: { dayNum: number; meal: MealType; foodName: string }[] = [
        { dayNum: 1, meal: 'breakfast', foodName: 'فول مدمس' },
        { dayNum: 1, meal: 'breakfast', foodName: 'بيضة مسلوقة' },
        { dayNum: 1, meal: 'breakfast', foodName: 'خيار طازج' },
        { dayNum: 1, meal: 'snack1', foodName: 'تفاح أحمر' },
        { dayNum: 1, meal: 'snack1', foodName: 'مكسرات مشكلة (حفنة)' },
        { dayNum: 1, meal: 'lunch', foodName: 'فراخ مشوية' },
        { dayNum: 1, meal: 'lunch', foodName: 'أرز أبيض مطبوخ' },
        { dayNum: 1, meal: 'lunch', foodName: 'بسلة مطبوخة بالجزرة' },
        { dayNum: 1, meal: 'snack2', foodName: 'زبادي طبيعي' },
        { dayNum: 1, meal: 'dinner', foodName: 'جبنة قريش' },
        { dayNum: 1, meal: 'dinner', foodName: 'سلطة خضراء مشكلة' },
        { dayNum: 1, meal: 'dinner', foodName: 'خبز سن' },
      ];

      for (let d = 2; d <= 14; d++) {
        sampleMeals.push(
          { dayNum: d, meal: 'breakfast', foodName: d % 2 === 0 ? 'شوفان كامل الحبة' : 'فول مدمس' },
          { dayNum: d, meal: 'breakfast', foodName: d % 2 === 0 ? 'حليب خالي الدسم' : 'بيضة مسلوقة' },
          { dayNum: d, meal: 'breakfast', foodName: 'خيار طازج' },
          { dayNum: d, meal: 'snack1', foodName: d % 2 === 0 ? 'موزة متوسطة' : 'برتقال' },
          { dayNum: d, meal: 'lunch', foodName: d % 3 === 0 ? 'علبة تونة بالماء' : d % 3 === 1 ? 'فراخ مشوية' : 'لحم بقر مشوي' },
          { dayNum: d, meal: 'lunch', foodName: d % 2 === 0 ? 'أرز بني' : 'بطاطس مسلوقة' },
          { dayNum: d, meal: 'lunch', foodName: 'سلطة خضراء مشكلة' },
          { dayNum: d, meal: 'snack2', foodName: 'زبادي طبيعي' },
          { dayNum: d, meal: 'dinner', foodName: 'جبنة قريش' },
          { dayNum: d, meal: 'dinner', foodName: 'سلطة خضراء مشكلة' }
        );
      }

      for (const item of sampleMeals) {
        const targetDay = demo1.days.find(d => d.day_number === item.dayNum);
        if (targetDay && targetDay.id) {
          if (!targetDay.foods) targetDay.foods = [];
          targetDay.foods.push({
            day_id: targetDay.id,
            meal_type: item.meal,
            food_name: item.foodName,
            food_order: targetDay.foods.length + 1
          });
        }
      }

      await this.saveTemplate(demo1);
    }

    return this.fetchTemplateDetails(demo1?.id || '');
  }
}
