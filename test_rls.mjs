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

  // 2. Test INSERT
  const dummyData = table === 'foods' ? { name: 'Test Food' } :
                    table === 'nutrition_templates' ? { name: 'Test Template' } :
                    table === 'inbody_records' ? { user_id: '00000000-0000-0000-0000-000000000000' } :
                    { user_id: '00000000-0000-0000-0000-000000000000' };

  const { error: insertErr } = await supabase.from(table).insert([dummyData]);
  console.log(`INSERT Allowed: ${!insertErr} ${insertErr ? `(Error: ${insertErr.message})` : ''}`);

  // 3. Test UPDATE (attempt on dummy UUID)
  const { error: updateErr } = await supabase.from(table).update({ name: 'updated' }).eq('id', '00000000-0000-0000-0000-000000000000');
  console.log(`UPDATE Allowed: ${!updateErr} ${updateErr ? `(Error: ${updateErr.message})` : ''}`);

  // 4. Test DELETE (attempt on dummy UUID)
  const { error: deleteErr } = await supabase.from(table).delete().eq('id', '00000000-0000-0000-0000-000000000000');
  console.log(`DELETE Allowed: ${!deleteErr} ${deleteErr ? `(Error: ${deleteErr.message})` : ''}`);
}

async function run() {
  await testAccess('foods');
  await testAccess('nutrition_templates');
  await testAccess('inbody_records');
  await testAccess('client_documents');
}

run();
