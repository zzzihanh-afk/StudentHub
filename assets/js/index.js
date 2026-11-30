/**
 * StudentHub — Entry Router (index.html)
 */
(function () {
  'use strict';

  document.addEventListener('DOMContentLoaded', async function () {
    var statusEl = document.getElementById('entry-status');
    var fallbackEl = document.getElementById('entry-fallback');

    if (!window.StudentHubConfig.isSupabaseConfigured()) {
      window.location.replace('login.html?reason=not_configured');
      return;
    }

    try {
      var client = window.StudentHubConfig.getSupabaseClient();
      var sessionRes = await client.auth.getSession();
      var session = sessionRes.data && sessionRes.data.session;

      if (session && session.user) {
        var profile = await window.StudentHubAuth.fetchAdminProfile(client, session.user.id);
        if (profile && profile.role === 'admin') {
          window.location.replace('dashboard.html');
          return;
        }
      }
      window.location.replace('login.html');
    } catch (err) {
      if (statusEl) {
        statusEl.className = 'alert alert-warning';
        statusEl.textContent = 'Could not verify session automatically. Please proceed to the login page.';
      }
      if (fallbackEl) fallbackEl.classList.remove('hidden');
    }
  });
})();
