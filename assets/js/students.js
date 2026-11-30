/**
 * StudentHub — All Students CRUD, Search, Filter & Pagination (students.html)
 */
(function () {
  'use strict';

  var PAGE_SIZE = 10;
  var EDIT_FIELD_MAP = {
    student_id: 'edit-student-id',
    full_name: 'edit-full-name',
    email: 'edit-email',
    phone: 'edit-phone',
    gender: 'edit-gender',
    date_of_birth: 'edit-date-of-birth',
    department_id: 'edit-department-id',
    enrollment_date: 'edit-enrollment-date',
    status: 'edit-status',
    address: 'edit-address'
  };

  var state = {
    client: null,
    page: 1,
    totalCount: 0,
    search: '',
    departmentId: '',
    status: '',
    departments: [],
    students: [],
    activeStudent: null
  };

  function populateDepartmentSelects(utils) {
    var filterSelect = document.getElementById('filter-department');
    var editSelect = document.getElementById('edit-department-id');

    filterSelect.textContent = '';
    filterSelect.appendChild(utils.el('option', { value: '', textContent: 'All Departments' }));

    editSelect.textContent = '';
    editSelect.appendChild(utils.el('option', { value: '', textContent: 'Select a department' }));

    state.departments.forEach(function (dept) {
      filterSelect.appendChild(utils.el('option', { value: dept.id, textContent: dept.name }));
      editSelect.appendChild(utils.el('option', { value: dept.id, textContent: dept.name }));
    });

    if (state.departmentId) {
      filterSelect.value = state.departmentId;
    }
  }

  async function loadDepartments(utils) {
    var res = await state.client
      .from('departments')
      .select('id, name')
      .order('name', { ascending: true });
    if (res.error) throw res.error;
    state.departments = res.data || [];
    populateDepartmentSelects(utils);
  }

  function renderStudentsTable(utils) {
    var container = document.getElementById('students-table-container');
    var paginationBar = document.getElementById('students-pagination');
    container.textContent = '';

    if (!state.students || state.students.length === 0) {
      paginationBar.classList.add('hidden');
      var hasFilters = Boolean(state.search || state.departmentId || state.status);
      container.appendChild(
        utils.el('div', { className: 'empty-state' }, [
          utils.el('h3', { textContent: hasFilters ? 'No matching students found' : 'No student records yet' }),
          utils.el('p', {
            textContent: hasFilters
              ? 'Try adjusting your search query or clearing active filters.'
              : 'Get started by adding your first student record.'
          }),
          hasFilters
            ? utils.el('button', {
                type: 'button',
                className: 'btn btn-secondary btn-sm',
                textContent: 'Reset Filters',
                onClick: resetFilters
              })
            : utils.el('a', {
                href: 'add-student.html',
                className: 'btn btn-primary btn-sm',
                textContent: '+ Add First Student'
              })
        ])
      );
      return;
    }

    var tbody = utils.el('tbody');
    state.students.forEach(function (student) {
      var deptName = (student.department && student.department.name) || 'Unassigned';
      var isActive = student.status === 'Active';

      var actionsCell = utils.el('td', null, [
        utils.el('div', { style: 'display: flex; gap: 6px; align-items: center;' }, [
          utils.el('button', {
            type: 'button',
            className: 'btn-icon',
            title: 'View details',
            'aria-label': 'View ' + student.full_name,
            textContent: 'View',
            style: 'font-size: 0.78rem; padding: 5px 9px;',
            onClick: function () { openViewModal(student, utils); }
          }),
          utils.el('button', {
            type: 'button',
            className: 'btn-icon',
            title: 'Edit student',
            'aria-label': 'Edit ' + student.full_name,
            textContent: 'Edit',
            style: 'font-size: 0.78rem; padding: 5px 9px;',
            onClick: function () { openEditModal(student, utils); }
          }),
          utils.el('button', {
            type: 'button',
            className: 'btn-icon btn-icon-danger',
            title: 'Delete student',
            'aria-label': 'Delete ' + student.full_name,
            textContent: 'Delete',
            style: 'font-size: 0.78rem; padding: 5px 9px;',
            onClick: function () { openDeleteModal(student); }
          })
        ])
      ]);

      tbody.appendChild(
        utils.el('tr', null, [
          utils.el('td', null, utils.el('span', { className: 'badge badge-blue', textContent: student.student_id })),
          utils.el('td', { style: 'font-weight: 600;', textContent: student.full_name }),
          utils.el('td', { textContent: student.email || '—' }),
          utils.el('td', { textContent: student.phone || '—' }),
          utils.el('td', { textContent: deptName }),
          utils.el('td', { textContent: utils.formatDate(student.enrollment_date) }),
          utils.el('td', null, utils.el('span', {
            className: 'badge ' + (isActive ? 'badge-active' : 'badge-inactive'),
            textContent: student.status
          })),
          actionsCell
        ])
      );
    });

    var table = utils.el('table', { className: 'data-table' }, [
      utils.el('thead', null, utils.el('tr', null, [
        utils.el('th', { textContent: 'Student ID' }),
        utils.el('th', { textContent: 'Full Name' }),
        utils.el('th', { textContent: 'Email' }),
        utils.el('th', { textContent: 'Phone' }),
        utils.el('th', { textContent: 'Department' }),
        utils.el('th', { textContent: 'Enrollment Date' }),
        utils.el('th', { textContent: 'Status' }),
        utils.el('th', { textContent: 'Actions' })
      ])),
      tbody
    ]);

    container.appendChild(table);
    updatePagination(utils);
  }

  function updatePagination() {
    var bar = document.getElementById('students-pagination');
    var info = document.getElementById('pagination-info');
    var indicator = document.getElementById('page-indicator');
    var prevBtn = document.getElementById('prev-page-btn');
    var nextBtn = document.getElementById('next-page-btn');

    var totalPages = Math.max(1, Math.ceil(state.totalCount / PAGE_SIZE));
    var from = (state.page - 1) * PAGE_SIZE + 1;
    var to = Math.min(state.page * PAGE_SIZE, state.totalCount);

    info.textContent = 'Showing ' + from + '–' + to + ' of ' + state.totalCount + ' students';
    indicator.textContent = 'Page ' + state.page + ' of ' + totalPages;
    prevBtn.disabled = state.page <= 1;
    nextBtn.disabled = state.page >= totalPages;
    bar.classList.remove('hidden');
  }

  async function fetchStudents(utils) {
    var errorBanner = document.getElementById('students-error');
    var container = document.getElementById('students-table-container');
    utils.hideBannerAlert(errorBanner);

    container.textContent = '';
    container.appendChild(
      utils.el('div', { className: 'empty-state' }, [
        utils.el('div', { className: 'spinner', style: 'margin: 0 auto 12px;' }),
        utils.el('p', { textContent: 'Loading student records...' })
      ])
    );

    var from = (state.page - 1) * PAGE_SIZE;
    var to = from + PAGE_SIZE - 1;

    try {
      var query = state.client
        .from('students')
        .select(
          'id, student_id, full_name, email, phone, gender, date_of_birth, department_id, address, enrollment_date, status, created_at, updated_at, department:departments(id, name)',
          { count: 'exact' }
        )
        .order('created_at', { ascending: false })
        .range(from, to);

      if (state.departmentId) {
        query = query.eq('department_id', state.departmentId);
      }
      if (state.status) {
        query = query.eq('status', state.status);
      }
      if (state.search) {
        var safeQ = utils.sanitizeSearchQuery(state.search);
        if (safeQ) {
          query = query.or('full_name.ilike.%' + safeQ + '%,student_id.ilike.%' + safeQ + '%');
        }
      }

      var res = await query;
      if (res.error) throw res.error;

      state.students = res.data || [];
      state.totalCount = res.count || 0;
      renderStudentsTable(utils);
    } catch (err) {
      container.textContent = '';
      utils.showBannerAlert(errorBanner, utils.mapSupabaseError(err), 'error');
    }
  }

  function resetFilters() {
    state.search = '';
    state.departmentId = '';
    state.status = '';
    state.page = 1;
    document.getElementById('student-search-input').value = '';
    document.getElementById('filter-department').value = '';
    document.getElementById('filter-status').value = '';
    fetchStudents(window.StudentHubUtils);
  }

  function openViewModal(student, utils) {
    state.activeStudent = student;
    var body = document.getElementById('view-student-body');
    body.textContent = '';

    var deptName = (student.department && student.department.name) || 'Unassigned';
    var fields = [
      { label: 'Student ID', value: student.student_id },
      { label: 'Status', value: student.status },
      { label: 'Full Name', value: student.full_name },
      { label: 'Department', value: deptName },
      { label: 'Email', value: student.email || '—' },
      { label: 'Phone', value: student.phone || '—' },
      { label: 'Gender', value: student.gender || '—' },
      { label: 'Date of Birth', value: utils.formatDate(student.date_of_birth) },
      { label: 'Enrollment Date', value: utils.formatDate(student.enrollment_date) },
      { label: 'Last Updated', value: utils.formatDate(student.updated_at || student.created_at) },
      { label: 'Address', value: student.address || '—', full: true }
    ];

    var grid = utils.el('div', { className: 'detail-grid' });
    fields.forEach(function (f) {
      grid.appendChild(
        utils.el('div', { className: 'detail-item' + (f.full ? ' full-width' : '') }, [
          utils.el('label', { textContent: f.label }),
          utils.el('span', { textContent: f.value })
        ])
      );
    });
    body.appendChild(grid);
    document.getElementById('view-student-modal').classList.remove('hidden');
  }

  function openEditModal(student, utils) {
    state.activeStudent = student;
    utils.clearFormErrors('edit-');
    utils.hideBannerAlert(document.getElementById('edit-student-alert'));

    document.getElementById('edit-record-id').value = student.id;
    document.getElementById('edit-student-id').value = student.student_id || '';
    document.getElementById('edit-full-name').value = student.full_name || '';
    document.getElementById('edit-email').value = student.email || '';
    document.getElementById('edit-phone').value = student.phone || '';
    document.getElementById('edit-gender').value = student.gender || '';
    document.getElementById('edit-date-of-birth').value = student.date_of_birth || '';
    document.getElementById('edit-department-id').value = student.department_id || '';
    document.getElementById('edit-enrollment-date').value = student.enrollment_date || '';
    document.getElementById('edit-status').value = student.status || 'Active';
    document.getElementById('edit-address').value = student.address || '';

    document.getElementById('edit-student-modal').classList.remove('hidden');
  }

  function openDeleteModal(student) {
    state.activeStudent = student;
    document.getElementById('delete-student-message').textContent =
      'Are you sure you want to delete "' + student.full_name + '" (' + student.student_id + ')?';
    document.getElementById('delete-student-modal').classList.remove('hidden');
  }

  document.addEventListener('DOMContentLoaded', async function () {
    var utils = window.StudentHubUtils;
    var ctx = await window.StudentHubAuth.requireAdminAuth();
    if (!ctx) return;

    state.client = ctx.client;

    var params = new URLSearchParams(window.location.search);
    state.search = utils.sanitizeSearchQuery(params.get('q') || '');
    state.departmentId = params.get('department') || '';

    var searchInput = document.getElementById('student-search-input');
    if (state.search) searchInput.value = state.search;

    try {
      await loadDepartments(utils);
      await fetchStudents(utils);
    } catch (err) {
      utils.showBannerAlert(document.getElementById('students-error'), utils.mapSupabaseError(err), 'error');
    }

    // Debounced Search
    var searchTimer = null;
    searchInput.addEventListener('input', function () {
      clearTimeout(searchTimer);
      searchTimer = setTimeout(function () {
        state.search = searchInput.value;
        state.page = 1;
        fetchStudents(utils);
      }, 300);
    });

    document.getElementById('filter-department').addEventListener('change', function (e) {
      state.departmentId = e.target.value;
      state.page = 1;
      fetchStudents(utils);
    });

    document.getElementById('filter-status').addEventListener('change', function (e) {
      state.status = e.target.value;
      state.page = 1;
      fetchStudents(utils);
    });

    document.getElementById('clear-filters-btn').addEventListener('click', resetFilters);

    document.getElementById('prev-page-btn').addEventListener('click', function () {
      if (state.page > 1) {
        state.page -= 1;
        fetchStudents(utils);
      }
    });

    document.getElementById('next-page-btn').addEventListener('click', function () {
      var totalPages = Math.max(1, Math.ceil(state.totalCount / PAGE_SIZE));
      if (state.page < totalPages) {
        state.page += 1;
        fetchStudents(utils);
      }
    });

    // Modal close handlers
    var viewModal = document.getElementById('view-student-modal');
    var editModal = document.getElementById('edit-student-modal');
    var deleteModal = document.getElementById('delete-student-modal');

    document.querySelectorAll('.close-view-modal').forEach(function (btn) {
      btn.addEventListener('click', function () { viewModal.classList.add('hidden'); });
    });
    document.querySelectorAll('.close-edit-modal').forEach(function (btn) {
      btn.addEventListener('click', function () { editModal.classList.add('hidden'); });
    });
    document.querySelectorAll('.close-delete-modal').forEach(function (btn) {
      btn.addEventListener('click', function () { deleteModal.classList.add('hidden'); });
    });

    document.getElementById('view-to-edit-btn').addEventListener('click', function () {
      viewModal.classList.add('hidden');
      if (state.activeStudent) openEditModal(state.activeStudent, utils);
    });

    // Edit Form Submit
    var editForm = document.getElementById('edit-student-form');
    var saveEditBtn = document.getElementById('save-edit-student-btn');
    var editAlert = document.getElementById('edit-student-alert');

    editForm.addEventListener('submit', async function (e) {
      e.preventDefault();
      utils.clearFormErrors('edit-');
      utils.hideBannerAlert(editAlert);

      var recordId = document.getElementById('edit-record-id').value;
      var raw = {
        student_id: document.getElementById('edit-student-id').value,
        full_name: document.getElementById('edit-full-name').value,
        email: document.getElementById('edit-email').value,
        phone: document.getElementById('edit-phone').value,
        gender: document.getElementById('edit-gender').value,
        date_of_birth: document.getElementById('edit-date-of-birth').value,
        department_id: document.getElementById('edit-department-id').value,
        enrollment_date: document.getElementById('edit-enrollment-date').value,
        status: document.getElementById('edit-status').value,
        address: document.getElementById('edit-address').value
      };

      var validation = utils.validateStudentInput(raw);
      if (!validation.valid) {
        utils.renderFieldErrors(validation.errors, EDIT_FIELD_MAP, 'edit-');
        utils.showBannerAlert(editAlert, 'Please fix the highlighted fields.', 'error');
        return;
      }

      saveEditBtn.disabled = true;
      saveEditBtn.textContent = 'Saving...';

      try {
        var res = await state.client
          .from('students')
          .update(validation.clean)
          .eq('id', recordId)
          .select('id, student_id, full_name')
          .single();

        if (res.error) {
          if (res.error.code === '23505') {
            utils.renderFieldErrors(
              { student_id: 'Another student already uses this Student ID.' },
              EDIT_FIELD_MAP,
              'edit-'
            );
          }
          throw res.error;
        }

        editModal.classList.add('hidden');
        utils.showToast('Updated ' + res.data.full_name + ' (' + res.data.student_id + ').', 'success');
        await fetchStudents(utils);
      } catch (err) {
        utils.showBannerAlert(editAlert, utils.mapSupabaseError(err, 'student'), 'error');
      } finally {
        saveEditBtn.disabled = false;
        saveEditBtn.textContent = 'Save Changes';
      }
    });

    // Delete Confirm
    var confirmDeleteBtn = document.getElementById('confirm-delete-student-btn');
    confirmDeleteBtn.addEventListener('click', async function () {
      if (!state.activeStudent) return;
      var target = state.activeStudent;
      confirmDeleteBtn.disabled = true;
      confirmDeleteBtn.textContent = 'Deleting...';

      try {
        var res = await state.client
          .from('students')
          .delete()
          .eq('id', target.id);

        if (res.error) throw res.error;

        deleteModal.classList.add('hidden');
        utils.showToast('Deleted ' + target.full_name + ' (' + target.student_id + ').', 'success');

        if (state.students.length === 1 && state.page > 1) {
          state.page -= 1;
        }
        await fetchStudents(utils);
      } catch (err) {
        deleteModal.classList.add('hidden');
        utils.showToast(utils.mapSupabaseError(err), 'error');
      } finally {
        confirmDeleteBtn.disabled = false;
        confirmDeleteBtn.textContent = 'Delete Student';
      }
    });
  });
})();
