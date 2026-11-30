/**
 * StudentHub — Department Management Controller (departments.html)
 */
(function () {
  'use strict';

  var DEPT_FIELD_MAP = {
    name: 'dept-name',
    description: 'dept-description'
  };

  var state = {
    client: null,
    departments: [],
    activeDept: null
  };

  function getStudentCount(dept) {
    return Array.isArray(dept.students) && dept.students[0] ? Number(dept.students[0].count || 0) : 0;
  }

  function renderDepartments(utils) {
    var container = document.getElementById('departments-container');
    container.textContent = '';

    if (!state.departments || state.departments.length === 0) {
      container.appendChild(
        utils.el('div', { className: 'card card-body empty-state', style: 'grid-column: 1 / -1;' }, [
          utils.el('h3', { textContent: 'No departments created yet' }),
          utils.el('p', { textContent: 'Create academic departments before registering students.' }),
          utils.el('button', {
            type: 'button',
            className: 'btn btn-primary btn-sm',
            textContent: '+ Create First Department',
            onClick: function () { openDeptModal(null, utils); }
          })
        ])
      );
      return;
    }

    state.departments.forEach(function (dept) {
      var count = getStudentCount(dept);
      var countLabel = count === 1 ? '1 Student' : count + ' Students';

      var card = utils.el('article', { className: 'card dept-card' }, [
        utils.el('div', { className: 'dept-card-top' }, [
          utils.el('div', null, [
            utils.el('h3', { textContent: dept.name }),
            utils.el('p', { textContent: dept.description || 'No description provided.' })
          ]),
          utils.el('span', { className: 'badge badge-blue', textContent: countLabel })
        ]),
        utils.el('div', { className: 'dept-card-footer' }, [
          utils.el('a', {
            href: 'students.html?department=' + encodeURIComponent(dept.id),
            className: 'btn btn-ghost btn-sm',
            textContent: 'View Students →'
          }),
          utils.el('div', { style: 'display: flex; gap: 6px;' }, [
            utils.el('button', {
              type: 'button',
              className: 'btn-icon',
              title: 'Edit department',
              textContent: 'Edit',
              style: 'font-size: 0.78rem; padding: 5px 9px;',
              onClick: function () { openDeptModal(dept, utils); }
            }),
            utils.el('button', {
              type: 'button',
              className: 'btn-icon btn-icon-danger',
              title: count > 0 ? 'Reassign students before deleting' : 'Delete department',
              textContent: 'Delete',
              style: 'font-size: 0.78rem; padding: 5px 9px;',
              onClick: function () { openDeleteDeptModal(dept); }
            })
          ])
        ])
      ]);
      container.appendChild(card);
    });
  }

  async function fetchDepartments(utils) {
    var errorBanner = document.getElementById('departments-error');
    utils.hideBannerAlert(errorBanner);

    try {
      var res = await state.client
        .from('departments')
        .select('id, name, description, created_at, students(count)')
        .order('name', { ascending: true });

      if (res.error) throw res.error;
      state.departments = res.data || [];
      renderDepartments(utils);
    } catch (err) {
      utils.showBannerAlert(errorBanner, utils.mapSupabaseError(err, 'department'), 'error');
    }
  }

  function openDeptModal(dept, utils) {
    state.activeDept = dept;
    utils.clearFormErrors('dept-');
    utils.hideBannerAlert(document.getElementById('dept-form-alert'));

    document.getElementById('dept-modal-title').textContent = dept ? 'Edit Department' : 'Add Department';
    document.getElementById('dept-edit-id').value = dept ? dept.id : '';
    document.getElementById('dept-name').value = dept ? dept.name : '';
    document.getElementById('dept-description').value = dept ? (dept.description || '') : '';
    document.getElementById('dept-form-modal').classList.remove('hidden');
  }

  function openDeleteDeptModal(dept) {
    state.activeDept = dept;
    var count = getStudentCount(dept);
    var msgEl = document.getElementById('dept-delete-message');
    var blockedEl = document.getElementById('dept-delete-blocked');
    var reassignLink = document.getElementById('reassign-students-link');
    var confirmBtn = document.getElementById('confirm-delete-dept-btn');

    if (count > 0) {
      msgEl.textContent = 'Cannot delete "' + dept.name + '" right now.';
      blockedEl.textContent =
        'This department currently contains ' +
        count +
        ' enrolled student(s). Reassign or remove those students first to keep database integrity intact.';
      blockedEl.classList.remove('hidden');
      reassignLink.href = 'students.html?department=' + encodeURIComponent(dept.id);
      reassignLink.classList.remove('hidden');
      confirmBtn.classList.add('hidden');
    } else {
      msgEl.textContent = 'Are you sure you want to permanently delete the "' + dept.name + '" department?';
      blockedEl.classList.add('hidden');
      reassignLink.classList.add('hidden');
      confirmBtn.classList.remove('hidden');
    }

    document.getElementById('dept-delete-modal').classList.remove('hidden');
  }

  document.addEventListener('DOMContentLoaded', async function () {
    var utils = window.StudentHubUtils;
    var ctx = await window.StudentHubAuth.requireAdminAuth();
    if (!ctx) return;

    state.client = ctx.client;
    await fetchDepartments(utils);

    var formModal = document.getElementById('dept-form-modal');
    var deleteModal = document.getElementById('dept-delete-modal');

    document.getElementById('open-add-dept-btn').addEventListener('click', function () {
      openDeptModal(null, utils);
    });

    document.querySelectorAll('.close-dept-modal').forEach(function (btn) {
      btn.addEventListener('click', function () { formModal.classList.add('hidden'); });
    });
    document.querySelectorAll('.close-dept-delete-modal').forEach(function (btn) {
      btn.addEventListener('click', function () { deleteModal.classList.add('hidden'); });
    });

    var deptForm = document.getElementById('dept-form');
    var deptAlert = document.getElementById('dept-form-alert');
    var saveBtn = document.getElementById('save-dept-btn');

    deptForm.addEventListener('submit', async function (e) {
      e.preventDefault();
      utils.clearFormErrors('dept-');
      utils.hideBannerAlert(deptAlert);

      var editId = document.getElementById('dept-edit-id').value;
      var validation = utils.validateDepartmentInput({
        name: document.getElementById('dept-name').value,
        description: document.getElementById('dept-description').value
      });

      if (!validation.valid) {
        utils.renderFieldErrors(validation.errors, DEPT_FIELD_MAP, 'dept-');
        return;
      }

      saveBtn.disabled = true;
      saveBtn.textContent = 'Saving...';

      try {
        var res;
        if (editId) {
          res = await state.client
            .from('departments')
            .update(validation.clean)
            .eq('id', editId)
            .select('id, name')
            .single();
        } else {
          res = await state.client
            .from('departments')
            .insert([validation.clean])
            .select('id, name')
            .single();
        }

        if (res.error) throw res.error;

        formModal.classList.add('hidden');
        utils.showToast(
          editId ? 'Department "' + res.data.name + '" updated.' : 'Department "' + res.data.name + '" created.',
          'success'
        );
        await fetchDepartments(utils);
      } catch (err) {
        utils.showBannerAlert(deptAlert, utils.mapSupabaseError(err, 'department'), 'error');
      } finally {
        saveBtn.disabled = false;
        saveBtn.textContent = 'Save Department';
      }
    });

    var confirmDeleteBtn = document.getElementById('confirm-delete-dept-btn');
    confirmDeleteBtn.addEventListener('click', async function () {
      if (!state.activeDept) return;
      var target = state.activeDept;
      confirmDeleteBtn.disabled = true;
      confirmDeleteBtn.textContent = 'Deleting...';

      try {
        var res = await state.client
          .from('departments')
          .delete()
          .eq('id', target.id);

        if (res.error) throw res.error;

        deleteModal.classList.add('hidden');
        utils.showToast('Department "' + target.name + '" deleted.', 'success');
        await fetchDepartments(utils);
      } catch (err) {
        deleteModal.classList.add('hidden');
        utils.showToast(utils.mapSupabaseError(err, 'department'), 'error');
      } finally {
        confirmDeleteBtn.disabled = false;
        confirmDeleteBtn.textContent = 'Delete Department';
      }
    });
  });
})();
