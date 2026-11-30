/**
 * StudentHub — Administrator Login Controller (login.html)
 */
(function () {
  'use strict';

  document.addEventListener('DOMContentLoaded', async function () {
    var utils = window.StudentHubUtils;
    var config = window.StudentHubConfig;
    var auth = window.StudentHubAuth;

    var configWarning = document.getElementById('config-warning');
    var loginAlert = document.getElementById('login-alert');
    var form = document.getElementById('login-form');
    var emailInput = document.getElementById('login-email');
    var passwordInput = document.getElementById('login-password');
    var emailErr = document.getElementById('login-email-error');
    var passwordErr = document.getElementById('login-password-error');
    var submitBtn = document.getElementById('login-submit-btn');
    var btnText = document.getElementById('login-btn-text');
    var togglePwdBtn = document.getElementById('toggle-password');

    // Display helpful status message from URL redirect reason
    var params = new URLSearchParams(window.location.search);
    var reason = params.get('reason');
    if (reason === 'session_expired') {
      utils.showBannerAlert(loginAlert, 'Your session has expired. Please sign in again.', 'warning');
    } else if (reason === 'unauthorized') {
      utils.showBannerAlert(loginAlert, 'Access denied. Only authorized administrator accounts may enter.', 'error');
    } else if (reason === 'signed_out') {
      utils.showBannerAlert(loginAlert, 'You have been signed out securely.', 'success');
    }

    if (!config.isSupabaseConfigured()) {
      configWarning.classList.remove('hidden');
      submitBtn.disabled = true;
    } else {
      // If already signed in as admin, go straight to dashboard
      try {
        var client = config.getSupabaseClient();
        var sessionRes = await client.auth.getSession();
        var session = sessionRes.data && sessionRes.data.session;
        if (session && session.user) {
          var profile = await auth.fetchAdminProfile(client, session.user.id);
          if (profile && profile.role === 'admin') {
            window.location.replace('dashboard.html');
            return;
          }
        }
      } catch (_) {
        // Stay on login page if session check fails
      }
    }

    if (togglePwdBtn) {
      togglePwdBtn.addEventListener('click', function () {
        var isHidden = passwordInput.type === 'password';
        passwordInput.type = isHidden ? 'text' : 'password';
        togglePwdBtn.setAttribute('aria-label', isHidden ? 'Hide password' : 'Show password');
      });
    }

    form.addEventListener('submit', async function (e) {
      e.preventDefault();
      utils.hideBannerAlert(loginAlert);
      emailErr.textContent = '';
      passwordErr.textContent = '';
      emailInput.classList.remove('is-invalid');
      passwordInput.classList.remove('is-invalid');

      var email = emailInput.value.trim();
      var password = passwordInput.value;
      var hasError = false;

      if (!email) {
        emailErr.textContent = 'Administrator email is required.';
        emailInput.classList.add('is-invalid');
        hasError = true;
      } else if (!utils.isValidEmail(email)) {
        emailErr.textContent = 'Please enter a valid email address.';
        emailInput.classList.add('is-invalid');
        hasError = true;
      }

      if (!password) {
        passwordErr.textContent = 'Password is required.';
        passwordInput.classList.add('is-invalid');
        hasError = true;
      }

      if (hasError) return;

      submitBtn.disabled = true;
      btnText.textContent = 'Signing in...';

      try {
        await auth.signInAdmin(email, password);
        window.location.replace('dashboard.html');
      } catch (err) {
        var msg = (err && err.message) || 'Invalid email or password.';
        if (msg.toLowerCase().indexOf('invalid login credentials') !== -1) {
          msg = 'Invalid administrator email or password.';
        } else if (msg.indexOf('Failed to fetch') !== -1) {
          msg = 'Unable to reach Supabase. Check your Project URL and internet connection.';
        }
        utils.showBannerAlert(loginAlert, msg, 'error');
        submitBtn.disabled = false;
        btnText.textContent = 'Sign In to Dashboard';
      }
    });
  });
})();
