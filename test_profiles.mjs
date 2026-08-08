import { createClient } from '@supabase/supabase-js';
import * as dotenv from 'dotenv';
import fs from 'fs';

const envConfig = dotenv.parse(fs.readFileSync('.env'));
const supabase = createClient(envConfig.VITE_SUPABASE_URL, envConfig.VITE_SUPABASE_ANON_KEY);

async function testAccess(table) {
  console.log(`\n--- Testing ${table} ---`);

  // 1. Test SELECT
  const { data: selectData, error: selectErr } = await supabase.from(table).select('*').limit(1);
  console.log(`SELECT Allowed: ${!selectErr} ${selectErr ? `(Error: ${selectErr.message})` : ''}`);
  if (selectData && selectData.length > 0) {
      console.log('Sample data fetched successfully.');
  }

  // 2. Test UPDATE on a dummy ID
  const { error: updateErr } = await supabase.from(table).update({ role: 'admin' }).eq('id', '00000000-0000-0000-0000-000000000000');
  console.log(`UPDATE Allowed: ${!updateErr} ${updateErr ? `(Error: ${updateErr.message})` : ''}`);
}

testAccess('profiles');
