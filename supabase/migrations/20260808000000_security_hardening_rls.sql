-- Security Hardening Migration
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
CREATE OR REPLACE FUNCTION prevent_role_escalation()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.role IS DISTINCT FROM OLD.role AND NOT public.is_admin() THEN
    RAISE EXCEPTION 'Only administrators can change roles.';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

DROP TRIGGER IF EXISTS enforce_role_security ON public.profiles;
CREATE TRIGGER enforce_role_security
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION prevent_role_escalation();

CREATE OR REPLACE FUNCTION prevent_payment_status_escalation()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'INSERT' AND NEW.status IS NOT NULL AND NEW.status != 'pending' THEN
    RAISE EXCEPTION 'New payment requests must have pending status.';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

DROP TRIGGER IF EXISTS enforce_payment_status_security ON public.payment_requests;
CREATE TRIGGER enforce_payment_status_security
  BEFORE INSERT ON public.payment_requests
  FOR EACH ROW EXECUTE FUNCTION prevent_payment_status_escalation();


-- 2. Nutrition Tables Remediation
ALTER TABLE public.foods ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.nutrition_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.nutrition_template_days ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.nutrition_template_foods ENABLE ROW LEVEL SECURITY;

-- Foods Policies
DROP POLICY IF EXISTS "Allow public read access" ON public.foods;
DROP POLICY IF EXISTS "Allow admin write access" ON public.foods;
CREATE POLICY "Allow authenticated read access" ON public.foods FOR SELECT USING (auth.role() = 'authenticated');
CREATE POLICY "Allow admin/doctor write access" ON public.foods FOR ALL USING (public.is_admin() OR public.is_doctor());

-- Nutrition Templates Policies
DROP POLICY IF EXISTS "Allow read access" ON public.nutrition_templates;
DROP POLICY IF EXISTS "Allow admin write access" ON public.nutrition_templates;
CREATE POLICY "Allow authenticated read access" ON public.nutrition_templates FOR SELECT USING (auth.role() = 'authenticated');
CREATE POLICY "Allow admin/doctor write access" ON public.nutrition_templates FOR ALL USING (public.is_admin() OR public.is_doctor());

-- Nutrition Template Days Policies
DROP POLICY IF EXISTS "Allow read access" ON public.nutrition_template_days;
DROP POLICY IF EXISTS "Allow admin write access" ON public.nutrition_template_days;
CREATE POLICY "Allow authenticated read access" ON public.nutrition_template_days FOR SELECT USING (auth.role() = 'authenticated');
CREATE POLICY "Allow admin/doctor write access" ON public.nutrition_template_days FOR ALL USING (public.is_admin() OR public.is_doctor());

-- Nutrition Template Foods Policies
DROP POLICY IF EXISTS "Allow read access" ON public.nutrition_template_foods;
DROP POLICY IF EXISTS "Allow admin write access" ON public.nutrition_template_foods;
CREATE POLICY "Allow authenticated read access" ON public.nutrition_template_foods FOR SELECT USING (auth.role() = 'authenticated');
CREATE POLICY "Allow admin/doctor write access" ON public.nutrition_template_foods FOR ALL USING (public.is_admin() OR public.is_doctor());


-- 3. Profiles Security
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Users can view their own profile or if they are admin/assigned doctor" ON public.profiles;
DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
DROP POLICY IF EXISTS "Admins can update all profiles" ON public.profiles;

CREATE POLICY "Profiles read access" ON public.profiles
FOR SELECT USING (
  auth.uid() = id OR
  public.is_admin() OR
  auth.uid() = assigned_doctor_id
);

CREATE POLICY "Profiles update access" ON public.profiles
FOR UPDATE USING (
  auth.uid() = id OR
  public.is_admin()
);


-- 4. Payment Requests Security
ALTER TABLE public.payment_requests ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Payment requests read access" ON public.payment_requests;
DROP POLICY IF EXISTS "Payment requests insert access" ON public.payment_requests;
DROP POLICY IF EXISTS "Payment requests update access" ON public.payment_requests;

CREATE POLICY "Payment requests read access" ON public.payment_requests
FOR SELECT USING (
  auth.uid() = user_id OR
  public.is_admin()
);

CREATE POLICY "Payment requests insert access" ON public.payment_requests
FOR INSERT WITH CHECK (
  auth.uid() = user_id
);

CREATE POLICY "Payment requests update access" ON public.payment_requests
FOR UPDATE USING (
  public.is_admin()
);


-- 5. Doctor / Patient Data (IDOR fix)
ALTER TABLE public.inbody_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.client_documents ENABLE ROW LEVEL SECURITY;

-- Inbody Records Policies
DROP POLICY IF EXISTS "Inbody records read access" ON public.inbody_records;
DROP POLICY IF EXISTS "Inbody records insert/update/delete" ON public.inbody_records;

CREATE POLICY "Inbody records read access" ON public.inbody_records
FOR SELECT USING (
  auth.uid() = user_id OR
  public.is_admin() OR
  public.is_assigned_doctor(user_id)
);

CREATE POLICY "Inbody records insert/update/delete" ON public.inbody_records
FOR ALL USING (
  auth.uid() = user_id OR
  public.is_admin() OR
  public.is_assigned_doctor(user_id)
);

-- Client Documents Policies
DROP POLICY IF EXISTS "Client documents read access" ON public.client_documents;
DROP POLICY IF EXISTS "Client documents insert/update/delete" ON public.client_documents;

CREATE POLICY "Client documents read access" ON public.client_documents
FOR SELECT USING (
  auth.uid() = user_id OR
  public.is_admin() OR
  public.is_assigned_doctor(user_id)
);

CREATE POLICY "Client documents insert/update/delete" ON public.client_documents
FOR ALL USING (
  auth.uid() = user_id OR
  public.is_admin() OR
  public.is_assigned_doctor(user_id)
);
