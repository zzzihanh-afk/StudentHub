/**
 * StudentHub — Supabase Configuration
 * ============================================================================
 * INSTRUCTIONS:
 * 1. Create a free project at https://supabase.com
 * 2. Open Project Settings -> API (or Data API / API Keys)
 * 3. Replace the two placeholder strings below with:
 *    - SUPABASE_URL: Your Project URL (e.g. "https://abcdefghijkl.supabase.co")
 *    - SUPABASE_PUBLISHABLE_KEY: Your Publishable / anon public key
 *
 * SECURITY WARNING:
 * - NEVER put your `service_role` or `secret` key in frontend code!
 * - Only the public Project URL and Publishable/Anon key belong here.
 * - All data access is enforced server-side by PostgreSQL Row Level Security (RLS).
 */
(function (global) {
  'use strict';

  var SUPABASE_URL = 'https://dhreqzzbmwfsxgbrggcw.supabase.co';
  var SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_oQPXNVoyvmTKa801p79crw_-YNangp1';

  var _client = null;

  function isSupabaseConfigured() {
    return (
      typeof SUPABASE_URL === 'string' &&
      typeof SUPABASE_PUBLISHABLE_KEY === 'string' &&
      SUPABASE_URL.indexOf('https://') === 0 &&
      SUPABASE_URL !== 'YOUR_SUPABASE_PROJECT_URL' &&
      SUPABASE_PUBLISHABLE_KEY.length > 20 &&
      SUPABASE_PUBLISHABLE_KEY !== 'YOUR_SUPABASE_PUBLISHABLE_KEY'
    );
  }

  function getSupabaseClient() {
    if (_client) {
      return _client;
    }
    if (!isSupabaseConfigured()) {
      return null;
    }
    if (!global.supabase || typeof global.supabase.createClient !== 'function') {
      throw new Error('Supabase JS client library failed to load.');
    }
    _client = global.supabase.createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true
      }
    });
    return _client;
  }

  global.StudentHubConfig = {
    SUPABASE_URL: SUPABASE_URL,
    isSupabaseConfigured: isSupabaseConfigured,
    getSupabaseClient: getSupabaseClient
  };
})(typeof window !== 'undefined' ? window : globalThis);
