

import { createClient } from '@supabase/supabase-js';

// 1) Read env FIRST (never assume they exist)
const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL ?? "").trim();

// Prefer the real anon key; allow fallback only if you intentionally support it
const supabaseAnonKey = (
  import.meta.env.VITE_SUPABASE_ANON_KEY ??
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ??
  ""
).trim();

// 2) Validate and create client (or null if credentials missing)
// This allows the app to run without Supabase for development
let supabaseClient: ReturnType<typeof createClient<any>> | null = null;

if (supabaseUrl && supabaseAnonKey) {
  try {
    new URL(supabaseUrl);
    const globalScope = globalThis as typeof globalThis & { __supabaseClient?: ReturnType<typeof createClient<any>> };
    supabaseClient = globalScope.__supabaseClient ?? createClient<any>(supabaseUrl, supabaseAnonKey);
    globalScope.__supabaseClient = supabaseClient;
    console.log('✅ Supabase client initialized');
  } catch (error) {
    console.warn('⚠️ Invalid Supabase URL:', supabaseUrl);
    supabaseClient = null;
  }
} else {
  console.warn('⚠️ Supabase credentials not configured. Some features will be disabled.');
  console.warn('   Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to .env file to enable full functionality.');
}

export const supabase = supabaseClient;

