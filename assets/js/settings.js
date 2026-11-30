/**
 * StudentHub — Settings Controller (settings.html)
 */
(function () {
  'use strict';

  document.addEventListener('DOMContentLoaded', async function () {
    var utils = window.StudentHubUtils;
    var ctx = await window.StudentHubAuth.requireAdminAuth();
    if (!ctx) return;

    var emailEl = document.getElementById('settings-email');
    var nameInput = document.getElementById('settings-full-name');
    var createdAtEl = document.getElementById('settings-created-at');
    var roleBadge = document.getElementById('settings-role-badge');

    emailEl.value = (ctx.user && ctx.user.email) || '';
    nameInput.value = (ctx.profile && ctx.profile.full_name) || '';
    createdAtEl.textContent = utils.formatDate(ctx.profile && ctx.profile.created_at);
    roleBadge.textContent = (ctx.profile && ctx.profile.role === 'admin') ? 'Administrator' : 'User';

    // Update Profile Form
    var profileForm = document.getElementById('profile-form');
    var profileFeedback = document.getElementById('profile-feedback');
    var saveProfileBtn = document.getElementById('save-profile-btn');
    var nameErr = document.getElementById('err-settings-name');

    profileForm.addEventListener('submit', async function (e) {
      e.preventDefault();
      utils.hideBannerAlert(profileFeedback);
      nameErr.textContent = '';
      nameInput.classList.remove('is-invalid');

      var fullName = nameInput.value.trim();
      if (fullName.length < 2 || fullName.length > 120) {
        nameErr.textContent = 'Display name must be between 2 and 120 characters.';
        nameInput.classList.add('is-invalid');
        return;
      }

      saveProfileBtn.disabled = true;
      saveProfileBtn.textContent = 'Updating...';

      try {
        var res = await ctx.client
          .from('profiles')
          .update({ full_name: fullName })
          .eq('id', ctx.user.id)
          .select('id, full_name, role, created_at')
          .single();

        if (res.error) throw res.error;

        ctx.profile = res.data;
        window.StudentHubAuth.populateUserChrome(ctx.user, res.data);
        utils.showToast('Administrator profile updated.', 'success');
        utils.showBannerAlert(profileFeedback, 'Display name updated successfully.', 'success');
      } catch (err) {
        utils.showBannerAlert(profileFeedback, utils.mapSupabaseError(err), 'error');
      } finally {
        saveProfileBtn.disabled = false;
        saveProfileBtn.textContent = 'Update Profile';
      }
    });

    // Change Password Form
    var pwdForm = document.getElementById('password-form');
    var pwdFeedback = document.getElementById('password-feedback');
    var changePwdBtn = document.getElementById('change-password-btn');
    var newPwdInput = document.getElementById('new-password');
    var confirmPwdInput = document.getElementById('confirm-password');

    pwdForm.addEventListener('submit', async function (e) {
      e.preventDefault();
      utils.hideBannerAlert(pwdFeedback);
      document.getElementById('err-new-password').textContent = '';
      document.getElementById('err-confirm-password').textContent = '';
      newPwdInput.classList.remove('is-invalid');
      confirmPwdInput.classList.remove('is-invalid');

      var validation = utils.validatePasswordInput(newPwdInput.value, confirmPwdInput.value);
      if (!validation.valid) {
        if (validation.errors.password) {
          document.getElementById('err-new-password').textContent = validation.errors.password;
          newPwdInput.classList.add('is-invalid');
        }
        if (validation.errors.confirmPassword) {
          document.getElementById('err-confirm-password').textContent = validation.errors.confirmPassword;
          confirmPwdInput.classList.add('is-invalid');
        }
        return;
      }

      changePwdBtn.disabled = true;
      changePwdBtn.textContent = 'Updating Password...';

      try {
        var res = await ctx.client.auth.updateUser({ password: newPwdInput.value });
        if (res.error) throw res.error;

        pwdForm.reset();
        utils.showToast('Password updated successfully.', 'success');
        utils.showBannerAlert(pwdFeedback, 'Your administrator password has been changed.', 'success');
      } catch (err) {
        utils.showBannerAlert(pwdFeedback, utils.mapSupabaseError(err), 'error');
      } finally {
        changePwdBtn.disabled = false;
        changePwdBtn.textContent = 'Update Password';
      }
    });
  });
})();
