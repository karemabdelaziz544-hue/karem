import { createClient } from '@supabase/supabase-js';
import * as dotenv from 'dotenv';
import fs from 'fs';

const envConfig = dotenv.parse(fs.readFileSync('.env'));
const supabase = createClient(envConfig.VITE_SUPABASE_URL, envConfig.VITE_SUPABASE_ANON_KEY);

async function run() {
  console.log(`\n--- Testing direct UPDATE on payment_requests ---`);
  const { error: updateErr } = await supabase.from('payment_requests')
    .update({ status: 'approved' })
    .eq('id', '00000000-0000-0000-0000-000000000000');
  console.log(`UPDATE Allowed: ${!updateErr} ${updateErr ? `(Error: ${updateErr.message})` : ''}`);
}
run();
