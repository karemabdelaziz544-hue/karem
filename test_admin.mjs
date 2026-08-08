import { createClient } from '@supabase/supabase-js';
import * as dotenv from 'dotenv';
import fs from 'fs';

const envConfig = dotenv.parse(fs.readFileSync('.env'));
const supabase = createClient(envConfig.VITE_SUPABASE_URL, envConfig.VITE_SUPABASE_ANON_KEY);

async function run() {
  console.log(`\n--- Testing payment_requests ---`);
  const { data: selectData, error: selectErr } = await supabase.from('payment_requests').select('*').limit(1);
  console.log(`SELECT Allowed: ${!selectErr} ${selectErr ? `(Error: ${selectErr.message})` : ''}`);

  console.log(`\n--- Testing RPC admin_approve_payment_request ---`);
  const { error: rpcErr } = await supabase.rpc('admin_approve_payment_request', {
    p_request_id: '00000000-0000-0000-0000-000000000000',
    p_confirmed_amount: 100,
    p_admin_notes: 'hack'
  });
  console.log(`RPC Allowed: ${!rpcErr} ${rpcErr ? `(Error: ${rpcErr.message})` : ''}`);
}

run();
