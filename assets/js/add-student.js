/**
 * StudentHub — Add Student Controller (add-student.html)
 */
(function () {
  'use strict';

  var FIELD_MAP = {
    student_id: 'student-id',
    full_name: 'full-name',
    email: 'email',
    phone: 'phone',
    gender: 'gender',
    date_of_birth: 'date-of-birth',
    department_id: 'department-id',
    enrollment_date: 'enrollment-date',
    status: 'status',
    address: 'address'
  };

  function getTodayISO() {
    var d = new Date();
    var month = String(d.getMonth() + 1).padStart(2, '0');
    var day = String(d.getDate()).padStart(2, '0');
    return d.getFullYear() + '-' + month + '-' + day;
  }

  async function loadDepartments(client, utils) {
    var select = document.getElementById('department-id');
    var warning = document.getElementById('no-departments-warning');
    var saveBtn = document.getElementById('save-student-btn');
    select.textContent = '';

    var res = await client
      .from('departments')
      .select('id, name')
      .order('name', { ascending: true });

    if (res.error) {
      select.appendChild(utils.el('option', { value: '', textContent: 'Failed to load departments' }));
      throw res.error;
    }

    var depts = res.data || [];
    if (depts.length === 0) {
      select.appendChild(utils.el('option', { value: '', textContent: 'No departments available' }));
      warning.classList.remove('hidden');
      saveBtn.disabled = true;
      return;
    }

    warning.classList.add('hidden');
    saveBtn.disabled = false;
    select.appendChild(utils.el('option', { value: '', textContent: 'Select a department' }));
    depts.forEach(function (dept) {
      select.appendChild(utils.el('option', { value: dept.id, textContent: dept.name }));
    });
  }

  document.addEventListener('DOMContentLoaded', async function () {
    var utils = window.StudentHubUtils;
    var ctx = await window.StudentHubAuth.requireAdminAuth();
    if (!ctx) return;

    var form = document.getElementById('add-student-form');
    var feedback = document.getElementById('add-student-feedback');
    var enrollmentInput = document.getElementById('enrollment-date');
    var saveBtn = document.getElementById('save-student-btn');
    var resetBtn = document.getElementById('reset-student-form-btn');

    enrollmentInput.value = getTodayISO();

    try {
      await loadDepartments(ctx.client, utils);
    } catch (err) {
      utils.showBannerAlert(feedback, utils.mapSupabaseError(err), 'error');
    }

    resetBtn.addEventListener('click', function () {
      utils.clearFormErrors();
      utils.hideBannerAlert(feedback);
      setTimeout(function () {
        enrollmentInput.value = getTodayISO();
        document.getElementById('status').value = 'Active';
      }, 0);
    });

    form.addEventListener('submit', async function (e) {
      e.preventDefault();
      utils.clearFormErrors();
      utils.hideBannerAlert(feedback);

      var raw = {
        student_id: document.getElementById('student-id').value,
        full_name: document.getElementById('full-name').value,
        email: document.getElementById('email').value,
        phone: document.getElementById('phone').value,
        gender: document.getElementById('gender').value,
        date_of_birth: document.getElementById('date-of-birth').value,
        department_id: document.getElementById('department-id').value,
        enrollment_date: document.getElementById('enrollment-date').value,
        status: document.getElementById('status').value,
        address: document.getElementById('address').value
      };

      var validation = utils.validateStudentInput(raw);
      if (!validation.valid) {
        utils.renderFieldErrors(validation.errors, FIELD_MAP);
        utils.showBannerAlert(feedback, 'Please fix the highlighted fields before saving.', 'error');
        return;
      }

      saveBtn.disabled = true;
      saveBtn.textContent = 'Saving...';

      try {
        var insertRes = await ctx.client
          .from('students')
          .insert([validation.clean])
          .select('id, student_id, full_name')
          .single();

        if (insertRes.error) {
          if (insertRes.error.code === '23505') {
            utils.renderFieldErrors(
              { student_id: 'This Student ID is already registered.' },
              FIELD_MAP
            );
          }
          throw insertRes.error;
        }

        var saved = insertRes.data;
        utils.showToast('Student ' + saved.full_name + ' (' + saved.student_id + ') added!', 'success');
        utils.showBannerAlert(
          feedback,
          'Student "' + saved.full_name + '" (' + saved.student_id + ') was saved to Supabase successfully.',
          'success'
        );

        form.reset();
        enrollmentInput.value = getTodayISO();
        document.getElementById('status').value = 'Active';
      } catch (err) {
        utils.showBannerAlert(feedback, utils.mapSupabaseError(err, 'student'), 'error');
      } finally {
        saveBtn.disabled = false;
        saveBtn.textContent = 'Save Student Record';
      }
    });
  });
})();
