-- Security Hardening Migration (Revised)
-- 1. Create robust helper functions
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role = 'admin'
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

CREATE OR REPLACE FUNCTION public.is_doctor()
RETURNS BOOLEAN AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role = 'doctor'
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

CREATE OR REPLACE FUNCTION public.is_assigned_doctor(patient_id UUID)
RETURNS BOOLEAN AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = patient_id AND assigned_doctor_id = auth.uid()
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Protect sensitive columns from client-side tampering via triggers
CREATE OR REPLACE FUNCTION prevent_sensitive_profile_updates()
RETURNS TRIGGER AS $$
BEGIN
  IF NOT public.is_admin() THEN
    IF TG_OP = 'INSERT' THEN
        -- Safely overwrite any attempt to elevate privileges on insert
        NEW.role = COALESCE((SELECT role FROM public.profiles WHERE id = NEW.id), 'client');
        -- If creating a new user, force client role and nullify protected assignments/subscriptions unless default
        IF NEW.role != 'client' THEN
           NEW.role = 'client';
        END IF;
        NEW.assigned_doctor_id = NULL;
        NEW.subscription_plan = NULL;
        NEW.subscription_end_date = NULL;
        NEW.subscription_status = NULL;
        NEW.plan_tier = NULL;
        -- defaults can be applied by the database, but we block client manipulation
        -- if there is a default value on schema, setting to NULL might conflict if NOT NULL constraint exists.
        -- We just ignore overwriting is_locked and max_members if they have default values.
        -- Or we can skip raising exception and rely on the database constraints.
        -- Let's just nullify the most dangerous ones.
    ELSIF TG_OP = 'UPDATE' THEN
        IF NEW.role IS DISTINCT FROM OLD.role OR
           NEW.assigned_doctor_id IS DISTINCT FROM OLD.assigned_doctor_id OR
           NEW.subscription_plan IS DISTINCT FROM OLD.subscription_plan OR
           NEW.subscription_end_date IS DISTINCT FROM OLD.subscription_end_date OR
           NEW.subscription_status IS DISTINCT FROM OLD.subscription_status OR
           NEW.plan_tier IS DISTINCT FROM OLD.plan_tier OR
           NEW.is_locked IS DISTINCT FROM OLD.is_locked OR
           NEW.max_members IS DISTINCT FROM OLD.max_members OR
           NEW.max_sub_members IS DISTINCT FROM OLD.max_sub_members
        THEN
          RAISE EXCEPTION 'Only administrators can change sensitive profile fields.';
        END IF;
    END IF;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

DROP TRIGGER IF EXISTS enforce_profile_security ON public.profiles;
CREATE TRIGGER enforce_profile_security
  BEFORE INSERT OR UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION prevent_sensitive_profile_updates();


-- 2. Nutrition Tables Remediation
ALTER TABLE public.foods ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.nutrition_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.nutrition_template_days ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.nutrition_template_foods ENABLE ROW LEVEL SECURITY;

-- Foods Policies
DROP POLICY IF EXISTS "Allow public read access" ON public.foods;
DROP POLICY IF EXISTS "Allow authenticated read access" ON public.foods;
DROP POLICY IF EXISTS "Allow admin write access" ON public.foods;
DROP POLICY IF EXISTS "Allow admin/doctor write access" ON public.foods;
DROP POLICY IF EXISTS "Foods read access" ON public.foods;
DROP POLICY IF EXISTS "Foods insert access" ON public.foods;
DROP POLICY IF EXISTS "Foods update access" ON public.foods;
DROP POLICY IF EXISTS "Foods delete access" ON public.foods;

CREATE POLICY "Foods read access" ON public.foods FOR SELECT USING (auth.role() = 'authenticated');
CREATE POLICY "Foods insert access" ON public.foods FOR INSERT WITH CHECK (public.is_admin());
CREATE POLICY "Foods update access" ON public.foods FOR UPDATE USING (public.is_admin());
CREATE POLICY "Foods delete access" ON public.foods FOR DELETE USING (public.is_admin());

-- Nutrition Templates Policies
DROP POLICY IF EXISTS "Allow read access" ON public.nutrition_templates;
DROP POLICY IF EXISTS "Allow authenticated read access" ON public.nutrition_templates;
DROP POLICY IF EXISTS "Allow admin write access" ON public.nutrition_templates;
DROP POLICY IF EXISTS "Allow admin/doctor write access" ON public.nutrition_templates;
DROP POLICY IF EXISTS "Nutrition templates read access" ON public.nutrition_templates;
DROP POLICY IF EXISTS "Nutrition templates insert access" ON public.nutrition_templates;
DROP POLICY IF EXISTS "Nutrition templates update access" ON public.nutrition_templates;
DROP POLICY IF EXISTS "Nutrition templates delete access" ON public.nutrition_templates;

CREATE POLICY "Nutrition templates read access" ON public.nutrition_templates FOR SELECT USING (auth.role() = 'authenticated');
CREATE POLICY "Nutrition templates insert access" ON public.nutrition_templates FOR INSERT WITH CHECK (
    public.is_admin() OR (public.is_doctor() AND created_by = auth.uid())
);
CREATE POLICY "Nutrition templates update access" ON public.nutrition_templates FOR UPDATE USING (
  public.is_admin() OR (public.is_doctor() AND created_by = auth.uid())
) WITH CHECK (
  public.is_admin() OR (public.is_doctor() AND created_by = auth.uid())
);
CREATE POLICY "Nutrition templates delete access" ON public.nutrition_templates FOR DELETE USING (
  public.is_admin() OR (public.is_doctor() AND created_by = auth.uid())
);

-- Nutrition Template Days Policies
DROP POLICY IF EXISTS "Allow read access" ON public.nutrition_template_days;
DROP POLICY IF EXISTS "Allow authenticated read access" ON public.nutrition_template_days;
DROP POLICY IF EXISTS "Allow admin write access" ON public.nutrition_template_days;
DROP POLICY IF EXISTS "Allow admin/doctor write access" ON public.nutrition_template_days;
DROP POLICY IF EXISTS "Nutrition days read access" ON public.nutrition_template_days;
DROP POLICY IF EXISTS "Nutrition days insert access" ON public.nutrition_template_days;
DROP POLICY IF EXISTS "Nutrition days update access" ON public.nutrition_template_days;
DROP POLICY IF EXISTS "Nutrition days delete access" ON public.nutrition_template_days;

CREATE POLICY "Nutrition days read access" ON public.nutrition_template_days FOR SELECT USING (auth.role() = 'authenticated');
CREATE POLICY "Nutrition days insert access" ON public.nutrition_template_days FOR INSERT WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.nutrition_templates
    WHERE id = template_id AND (public.is_admin() OR (public.is_doctor() AND created_by = auth.uid()))
  )
);
CREATE POLICY "Nutrition days update access" ON public.nutrition_template_days FOR UPDATE USING (
  EXISTS (
    SELECT 1 FROM public.nutrition_templates
    WHERE id = template_id AND (public.is_admin() OR (public.is_doctor() AND created_by = auth.uid()))
  )
) WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.nutrition_templates
    WHERE id = template_id AND (public.is_admin() OR (public.is_doctor() AND created_by = auth.uid()))
  )
);
CREATE POLICY "Nutrition days delete access" ON public.nutrition_template_days FOR DELETE USING (
  EXISTS (
    SELECT 1 FROM public.nutrition_templates
    WHERE id = template_id AND (public.is_admin() OR (public.is_doctor() AND created_by = auth.uid()))
  )
);

-- Nutrition Template Foods Policies
DROP POLICY IF EXISTS "Allow read access" ON public.nutrition_template_foods;
DROP POLICY IF EXISTS "Allow authenticated read access" ON public.nutrition_template_foods;
DROP POLICY IF EXISTS "Allow admin write access" ON public.nutrition_template_foods;
DROP POLICY IF EXISTS "Allow admin/doctor write access" ON public.nutrition_template_foods;
DROP POLICY IF EXISTS "Nutrition foods read access" ON public.nutrition_template_foods;
DROP POLICY IF EXISTS "Nutrition foods insert access" ON public.nutrition_template_foods;
DROP POLICY IF EXISTS "Nutrition foods update access" ON public.nutrition_template_foods;
DROP POLICY IF EXISTS "Nutrition foods delete access" ON public.nutrition_template_foods;

CREATE POLICY "Nutrition foods read access" ON public.nutrition_template_foods FOR SELECT USING (auth.role() = 'authenticated');
CREATE POLICY "Nutrition foods insert access" ON public.nutrition_template_foods FOR INSERT WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.nutrition_template_days d
    JOIN public.nutrition_templates t ON d.template_id = t.id
    WHERE d.id = day_id AND (public.is_admin() OR (public.is_doctor() AND t.created_by = auth.uid()))
  )
);
CREATE POLICY "Nutrition foods update access" ON public.nutrition_template_foods FOR UPDATE USING (
  EXISTS (
    SELECT 1 FROM public.nutrition_template_days d
    JOIN public.nutrition_templates t ON d.template_id = t.id
    WHERE d.id = day_id AND (public.is_admin() OR (public.is_doctor() AND t.created_by = auth.uid()))
  )
) WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.nutrition_template_days d
    JOIN public.nutrition_templates t ON d.template_id = t.id
    WHERE d.id = day_id AND (public.is_admin() OR (public.is_doctor() AND t.created_by = auth.uid()))
  )
);
CREATE POLICY "Nutrition foods delete access" ON public.nutrition_template_foods FOR DELETE USING (
  EXISTS (
    SELECT 1 FROM public.nutrition_template_days d
    JOIN public.nutrition_templates t ON d.template_id = t.id
    WHERE d.id = day_id AND (public.is_admin() OR (public.is_doctor() AND t.created_by = auth.uid()))
  )
);

-- 3. Profiles Security
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Users can view their own profile or if they are admin/assigned doctor" ON public.profiles;
DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
DROP POLICY IF EXISTS "Admins can update all profiles" ON public.profiles;
DROP POLICY IF EXISTS "Profiles read access" ON public.profiles;
DROP POLICY IF EXISTS "Profiles update access" ON public.profiles;
DROP POLICY IF EXISTS "Profiles insert access" ON public.profiles;
DROP POLICY IF EXISTS "Profiles delete access" ON public.profiles;

CREATE POLICY "Profiles read access" ON public.profiles
FOR SELECT USING (
  auth.uid() = id OR
  public.is_admin() OR
  auth.uid() = assigned_doctor_id OR
  auth.uid() = manager_id
);

-- Note: Sensitive fields are protected by prevent_sensitive_profile_updates trigger
CREATE POLICY "Profiles update access" ON public.profiles
FOR UPDATE USING (
  auth.uid() = id OR
  public.is_admin() OR
  auth.uid() = manager_id
);

CREATE POLICY "Profiles insert access" ON public.profiles
FOR INSERT WITH CHECK (
  auth.uid() = id OR
  public.is_admin() OR
  auth.uid() = manager_id
);

CREATE POLICY "Profiles delete access" ON public.profiles
FOR DELETE USING (
  public.is_admin() OR
  auth.uid() = manager_id
);


-- 4. Payment Requests Security
ALTER TABLE public.payment_requests ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Payment requests read access" ON public.payment_requests;
DROP POLICY IF EXISTS "Payment requests insert access" ON public.payment_requests;
DROP POLICY IF EXISTS "Payment requests update access" ON public.payment_requests;
DROP POLICY IF EXISTS "Payment requests delete access" ON public.payment_requests;
DROP TRIGGER IF EXISTS enforce_payment_status_security ON public.payment_requests;
DROP FUNCTION IF EXISTS prevent_payment_status_escalation();

CREATE OR REPLACE FUNCTION prevent_payment_status_escalation()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'INSERT' AND NEW.status IS NOT NULL AND NEW.status != 'pending' THEN
    RAISE EXCEPTION 'New payment requests must have pending status.';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

CREATE TRIGGER enforce_payment_status_security
  BEFORE INSERT ON public.payment_requests
  FOR EACH ROW EXECUTE FUNCTION prevent_payment_status_escalation();


CREATE POLICY "Payment requests read access" ON public.payment_requests
FOR SELECT USING (
  auth.uid() = user_id OR
  public.is_admin()
);

-- Clients insert their own requests.
-- The enforce_payment_status_security trigger ensures they can only create requests with 'pending' status.
CREATE POLICY "Payment requests insert access" ON public.payment_requests
FOR INSERT WITH CHECK (
  auth.uid() = user_id OR
  public.is_admin()
);

CREATE POLICY "Payment requests update access" ON public.payment_requests
FOR UPDATE USING (
  public.is_admin()
);

CREATE POLICY "Payment requests delete access" ON public.payment_requests
FOR DELETE USING (
  public.is_admin()
);


-- 5. Doctor / Patient Data (IDOR fix)
ALTER TABLE public.inbody_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.client_documents ENABLE ROW LEVEL SECURITY;

-- Inbody Records Policies
DROP POLICY IF EXISTS "Inbody records read access" ON public.inbody_records;
DROP POLICY IF EXISTS "Inbody records insert/update/delete" ON public.inbody_records;
DROP POLICY IF EXISTS "Inbody records insert access" ON public.inbody_records;
DROP POLICY IF EXISTS "Inbody records update access" ON public.inbody_records;
DROP POLICY IF EXISTS "Inbody records delete access" ON public.inbody_records;

CREATE POLICY "Inbody records read access" ON public.inbody_records
FOR SELECT USING (
  auth.uid() = user_id OR
  public.is_admin() OR
  public.is_assigned_doctor(user_id)
);

CREATE POLICY "Inbody records insert access" ON public.inbody_records
FOR INSERT WITH CHECK (
  auth.uid() = user_id OR
  public.is_admin() OR
  public.is_assigned_doctor(user_id)
);

CREATE POLICY "Inbody records update access" ON public.inbody_records
FOR UPDATE USING (
  public.is_admin()
);

CREATE POLICY "Inbody records delete access" ON public.inbody_records
FOR DELETE USING (
  public.is_admin()
);

-- Client Documents Policies
DROP POLICY IF EXISTS "Client documents read access" ON public.client_documents;
DROP POLICY IF EXISTS "Client documents insert/update/delete" ON public.client_documents;
DROP POLICY IF EXISTS "Client documents insert access" ON public.client_documents;
DROP POLICY IF EXISTS "Client documents update access" ON public.client_documents;
DROP POLICY IF EXISTS "Client documents delete access" ON public.client_documents;

CREATE POLICY "Client documents read access" ON public.client_documents
FOR SELECT USING (
  auth.uid() = user_id OR
  public.is_admin() OR
  public.is_assigned_doctor(user_id)
);

CREATE POLICY "Client documents insert access" ON public.client_documents
FOR INSERT WITH CHECK (
  auth.uid() = user_id OR
  public.is_admin() OR
  public.is_assigned_doctor(user_id)
);

CREATE POLICY "Client documents update access" ON public.client_documents
FOR UPDATE USING (
  public.is_admin()
);

CREATE POLICY "Client documents delete access" ON public.client_documents
FOR DELETE USING (
  public.is_admin()
);
