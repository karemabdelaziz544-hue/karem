export type MealType = 'breakfast' | 'snack1' | 'lunch' | 'snack2' | 'dinner';

export interface FoodItem {
  id: string;
  name: string;
  category: string;
  calories?: number;
  protein?: number;
  carbs?: number;
  fat?: number;
  image_url?: string;
  unit?: string;
  created_at?: string;
}

export interface NutritionTemplateFood {
  id?: string;
  day_id?: string;
  meal_type: MealType;
  food_id?: string | null;
  food_name: string;
  food_order: number;
  created_at?: string;
}

export interface NutritionTemplateDay {
  id?: string;
  template_id?: string;
  day_number: number;
  is_free_day?: boolean;
  free_day_notes?: string;
  foods: NutritionTemplateFood[];
}

export interface NutritionTemplate {
  id: string;
  name: string;
  description?: string;
  days_count: number;
  category: string;
  tags: string[];
  is_official: boolean;
  version: number;
  created_by?: string;
  creator_name?: string;
  is_favorite: boolean;
  created_at: string;
  updated_at: string;
  days?: NutritionTemplateDay[];
}

export interface TemplateFilterOptions {
  search?: string;
  category?: string;
  tag?: string;
  scope?: 'all' | 'official' | 'mine' | 'favorites';
}

export const MEAL_TYPES_CONFIG: { type: MealType; title: string; icon: string }[] = [
  { type: 'breakfast', title: 'الإفطار', icon: '🍳' },
  { type: 'snack1', title: 'سناك 1', icon: '🥜' },
  { type: 'lunch', title: 'الغداء', icon: '🍗' },
  { type: 'snack2', title: 'سناك 2', icon: '🍎' },
  { type: 'dinner', title: 'العشاء', icon: '🌙' },
];

export const toArabicNumeral = (num: number): string => {
  const arabicDigits = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];
  return num
    .toString()
    .split('')
    .map(digit => arabicDigits[parseInt(digit, 10)] || digit)
    .join('');
};

export const PRESET_CATEGORIES = [
  'الكل',
  'عام',
  'Low Carb',
  'Keto',
  'تضخيم',
  'تخسيس',
  'مرضى السكر',
  'رياضيين'
];

export const PRESET_TAGS = [
  'خسارة وزن',
  'زيادة وزن',
  'تثبيت',
  'سكري',
  'ضغط',
  'رياضة',
  'نساء',
  'رجال',
  'مراهقين',
  'كبار سن'
];

export const FOOD_CATEGORIES = [
  'الكل',
  'بروتين',
  'نشويات',
  'خضار',
  'فاكهة',
  'ألبان',
  'دهون صحية'
];
