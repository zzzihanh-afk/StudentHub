/**
 * StudentHub — Administrator Authentication & Route Protection
 */
(function (global) {
  'use strict';

  var _authListenerBound = false;

  function redirectToLogin(reason) {
    var target = 'login.html';
    if (reason) {
      target += '?reason=' + encodeURIComponent(reason);
    }
    global.location.replace(target);
  }

  async function fetchAdminProfile(client, userId) {
    var res = await client
      .from('profiles')
      .select('id, full_name, role, created_at')
      .eq('id', userId)
      .maybeSingle();

    if (res.error) {
      throw res.error;
    }
    return res.data;
  }

  function populateUserChrome(user, profile) {
    var displayName = (profile && profile.full_name) || (user && user.email) || 'Administrator';
    var initials = global.StudentHubUtils.getInitials(displayName);

    var sidebarName = document.getElementById('sidebar-admin-name');
    var sidebarAvatar = document.getElementById('sidebar-avatar');
    var topbarName = document.getElementById('topbar-admin-name');
    var topbarAvatar = document.getElementById('topbar-avatar');
    var dropdownEmail = document.getElementById('profile-dropdown-email');

    if (sidebarName) sidebarName.textContent = displayName;
    if (sidebarAvatar) sidebarAvatar.textContent = initials;
    if (topbarName) topbarName.textContent = displayName;
    if (topbarAvatar) topbarAvatar.textContent = initials;
    if (dropdownEmail && user && user.email) dropdownEmail.textContent = user.email;
  }

  async function signOutAdmin() {
    try {
      var client = global.StudentHubConfig.getSupabaseClient();
      if (client) {
        await client.auth.signOut();
      }
    } catch (_) {
      // Proceed to login even if remote signOut fails
    }
    redirectToLogin('signed_out');
  }

  function bindLogoutButtons() {
    var ids = ['sidebar-logout-btn', 'topbar-logout-btn', 'settings-logout-btn'];
    ids.forEach(function (id) {
      var btn = document.getElementById(id);
      if (btn) {
        btn.addEventListener('click', function () {
          btn.disabled = true;
          signOutAdmin();
        });
      }
    });
  }

  /**
   * Protects every dashboard page. Fails closed to login.html if:
   * - Supabase is not configured
   * - No valid session / user exists
   * - Authenticated user does not have role === 'admin' in public.profiles
   */
  async function requireAdminAuth() {
    if (!global.StudentHubConfig.isSupabaseConfigured()) {
      redirectToLogin('not_configured');
      return null;
    }

    var client = global.StudentHubConfig.getSupabaseClient();

    try {
      var sessionRes = await client.auth.getSession();
      if (sessionRes.error || !sessionRes.data || !sessionRes.data.session) {
        redirectToLogin('auth_required');
        return null;
      }

      // Verify user token server-side with Supabase Auth
      var userRes = await client.auth.getUser();
      if (userRes.error || !userRes.data || !userRes.data.user) {
        await client.auth.signOut().catch(function () {});
        redirectToLogin('session_expired');
        return null;
      }

      var user = userRes.data.user;
      var profile = await fetchAdminProfile(client, user.id);

      if (!profile || profile.role !== 'admin') {
        await client.auth.signOut().catch(function () {});
        redirectToLogin('unauthorized');
        return null;
      }

      populateUserChrome(user, profile);
      bindLogoutButtons();
      global.StudentHubUtils.initShellInteractions();

      if (!_authListenerBound) {
        _authListenerBound = true;
        client.auth.onAuthStateChange(function (event, session) {
          if (event === 'SIGNED_OUT' || !session) {
            redirectToLogin('session_expired');
          }
        });
      }

      document.body.classList.remove('auth-pending');
      return { client: client, user: user, profile: profile };
    } catch (err) {
      redirectToLogin('auth_error');
      return null;
    }
  }

  async function signInAdmin(email, password) {
    var client = global.StudentHubConfig.getSupabaseClient();
    if (!client) {
      throw new Error('Supabase is not configured. Update assets/js/supabase-config.js first.');
    }

    var authRes = await client.auth.signInWithPassword({
      email: email.trim(),
      password: password
    });

    if (authRes.error) {
      throw authRes.error;
    }

    var user = authRes.data && authRes.data.user;
    if (!user) {
      throw new Error('Authentication failed. No user returned.');
    }

    var profile = await fetchAdminProfile(client, user.id);
    if (!profile || profile.role !== 'admin') {
      await client.auth.signOut().catch(function () {});
      throw new Error('Access denied: Your account does not have administrator privileges.');
    }

    return { user: user, profile: profile };
  }

  global.StudentHubAuth = {
    requireAdminAuth: requireAdminAuth,
    signInAdmin: signInAdmin,
    signOutAdmin: signOutAdmin,
    fetchAdminProfile: fetchAdminProfile,
    populateUserChrome: populateUserChrome
  };
})(typeof window !== 'undefined' ? window : globalThis);
