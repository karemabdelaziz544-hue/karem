-- Migration for Nutrition Templates Library & Foods Library (Admin & Doctor Dashboard)
-- Date: 2026-07-28

-- 1. Foods Library Table
CREATE TABLE IF NOT EXISTS public.foods (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    category TEXT NOT NULL DEFAULT 'عام',
    calories NUMERIC DEFAULT 0,
    protein NUMERIC DEFAULT 0,
    carbs NUMERIC DEFAULT 0,
    fat NUMERIC DEFAULT 0,
    image_url TEXT,
    unit TEXT DEFAULT 'جرام',
    created_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_foods_name ON public.foods(name);
CREATE INDEX IF NOT EXISTS idx_foods_category ON public.foods(category);

-- 2. Nutrition Templates Table
CREATE TABLE IF NOT EXISTS public.nutrition_templates (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name TEXT NOT NULL,
    description TEXT,
    days_count INTEGER NOT NULL DEFAULT 14,
    category TEXT DEFAULT 'عام',
    tags TEXT[] DEFAULT ARRAY[]::TEXT[],
    is_official BOOLEAN DEFAULT false,
    version INTEGER NOT NULL DEFAULT 1,
    created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    is_favorite BOOLEAN DEFAULT false,
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_nutrition_templates_created_by ON public.nutrition_templates(created_by);
CREATE INDEX IF NOT EXISTS idx_nutrition_templates_category ON public.nutrition_templates(category);
CREATE INDEX IF NOT EXISTS idx_nutrition_templates_is_official ON public.nutrition_templates(is_official);

-- 3. Nutrition Template Days Table
CREATE TABLE IF NOT EXISTS public.nutrition_template_days (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    template_id UUID REFERENCES public.nutrition_templates(id) ON DELETE CASCADE NOT NULL,
    day_number INTEGER NOT NULL,
    is_free_day BOOLEAN DEFAULT false,
    free_day_notes TEXT,
    UNIQUE(template_id, day_number)
);

ALTER TABLE public.nutrition_template_days ADD COLUMN IF NOT EXISTS is_free_day BOOLEAN DEFAULT false;
ALTER TABLE public.nutrition_template_days ADD COLUMN IF NOT EXISTS free_day_notes TEXT;

CREATE INDEX IF NOT EXISTS idx_nutrition_template_days_template_id ON public.nutrition_template_days(template_id);

-- 4. Nutrition Template Foods Table
CREATE TABLE IF NOT EXISTS public.nutrition_template_foods (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    day_id UUID REFERENCES public.nutrition_template_days(id) ON DELETE CASCADE NOT NULL,
    meal_type TEXT NOT NULL,
    food_id UUID REFERENCES public.foods(id) ON DELETE SET NULL,
    food_name TEXT NOT NULL,
    food_order INTEGER NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_nutrition_template_foods_day_id ON public.nutrition_template_foods(day_id);

-- Disable RLS to allow full access for Admin & Doctor workspace operations
ALTER TABLE public.foods DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.nutrition_templates DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.nutrition_template_days DISABLE ROW LEVEL SECURITY;
ALTER TABLE public.nutrition_template_foods DISABLE ROW LEVEL SECURITY;

-- Seed initial basic Foods Library
INSERT INTO public.foods (name, category) VALUES
('فول مدمس', 'بروتين'),
('بيضة مسلوقة', 'بروتين'),
('فراخ مشوية', 'بروتين'),
('لحم بقر مشوي', 'بروتين'),
('علبة تونة بالماء', 'بروتين'),
('سمك فيليه مشوي', 'بروتين'),
('جبنة قريش', 'بروتين'),
('أرز أبيض مطبوخ', 'نشويات'),
('أرز بني', 'نشويات'),
('بطاطس مسلوقة', 'نشويات'),
('شوفان كامل الحبة', 'نشويات'),
('خبز بلدي (رغيف)', 'نشويات'),
('خبز سن', 'نشويات'),
('بسلة مطبوخة بالجزرة', 'خضار'),
('خيار طازج', 'خضار'),
('طماطم', 'خضار'),
('سلطة خضراء مشكلة', 'خضار'),
('تفاح أحمر', 'فاكهة'),
('موزة متوسطة', 'فاكهة'),
('برتقال', 'فاكهة'),
('زبادي طبيعي', 'ألبان'),
('حليب كامل الدسم', 'ألبان'),
('حليب خالي الدسم', 'ألبان'),
('مكسرات مشكلة (حفنة)', 'دهون صحية'),
('زيت زيتون (ملعقة)', 'دهون صحية')
ON CONFLICT DO NOTHING;
