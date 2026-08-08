import { createClient } from '@supabase/supabase-js';
import * as dotenv from 'dotenv';
import fs from 'fs';

const envConfig = dotenv.parse(fs.readFileSync('.env'));
const supabase = createClient(envConfig.VITE_SUPABASE_URL, envConfig.VITE_SUPABASE_ANON_KEY);

async function testAccess(table) {
  console.log(`\n--- Retesting ${table} ---`);

  // Test UPDATE (attempt on dummy UUID, fixing column name issue)
  const updatePayload = table === 'foods' || table === 'nutrition_templates' ? { name: 'updated' } : { user_id: '00000000-0000-0000-0000-000000000000' };
  const { error: updateErr } = await supabase.from(table).update(updatePayload).eq('id', '00000000-0000-0000-0000-000000000000');
  console.log(`UPDATE Allowed: ${!updateErr} ${updateErr ? `(Error: ${updateErr.message})` : ''}`);
}

async function run() {
  await testAccess('inbody_records');
  await testAccess('client_documents');
}

run();
