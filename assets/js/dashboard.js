/**
 * StudentHub — Dashboard Controller (dashboard.html)
 */
(function () {
  'use strict';

  var CHART_COLORS = [
    '#2563eb',
    '#7c3aed',
    '#10b981',
    '#f59e0b',
    '#ec4899',
    '#06b6d4',
    '#6366f1',
    '#84cc16'
  ];

  var _latestActivities = [];

  function setStat(id, value) {
    var node = document.getElementById(id);
    if (!node) return;
    node.classList.remove('skeleton');
    node.textContent = String(value);
  }

  function renderRecentStudents(students, utils) {
    var container = document.getElementById('recent-students-container');
    container.textContent = '';

    if (!students || students.length === 0) {
      container.appendChild(
        utils.el('div', { className: 'empty-state' }, [
          utils.el('h3', { textContent: 'No students registered yet' }),
          utils.el('p', { textContent: 'Add your first student record to see recent registrations here.' }),
          utils.el('a', { href: 'add-student.html', className: 'btn btn-primary btn-sm', textContent: '+ Add Student' })
        ])
      );
      return;
    }

    var tbody = utils.el('tbody');
    students.forEach(function (student, idx) {
      var deptName = (student.department && student.department.name) || 'Unassigned';
      var tr = utils.el('tr', { style: 'cursor: pointer;' }, [
        utils.el('td', { textContent: String(idx + 1) }),
        utils.el('td', { style: 'font-weight: 600;', textContent: student.full_name }),
        utils.el('td', null, utils.el('span', { className: 'badge badge-blue', textContent: student.student_id })),
        utils.el('td', { textContent: deptName }),
        utils.el('td', { textContent: utils.formatDate(student.enrollment_date || student.created_at) })
      ]);
      tr.addEventListener('click', function () {
        window.location.href = 'students.html?q=' + encodeURIComponent(student.student_id);
      });
      tbody.appendChild(tr);
    });

    var table = utils.el('table', { className: 'data-table' }, [
      utils.el('thead', null, utils.el('tr', null, [
        utils.el('th', { textContent: '#' }),
        utils.el('th', { textContent: 'Name' }),
        utils.el('th', { textContent: 'Student ID' }),
        utils.el('th', { textContent: 'Department' }),
        utils.el('th', { textContent: 'Date' })
      ])),
      tbody
    ]);

    container.appendChild(utils.el('div', { className: 'table-responsive' }, table));
  }

  function renderDepartmentDistribution(departments, utils) {
    var container = document.getElementById('dept-distribution-container');
    container.textContent = '';

    var items = (departments || []).map(function (dept, idx) {
      var count = Array.isArray(dept.students) && dept.students[0] ? Number(dept.students[0].count || 0) : 0;
      return {
        name: dept.name,
        count: count,
        color: CHART_COLORS[idx % CHART_COLORS.length]
      };
    });

    var totalInDepts = items.reduce(function (sum, item) {
      return sum + item.count;
    }, 0);

    if (items.length === 0 || totalInDepts === 0) {
      container.appendChild(
        utils.el('div', { className: 'empty-state' }, [
          utils.el('h3', { textContent: items.length === 0 ? 'No departments yet' : 'No students assigned yet' }),
          utils.el('p', {
            textContent: items.length === 0
              ? 'Create departments to view student distribution.'
              : 'Add students to departments to visualize enrollment distribution.'
          })
        ])
      );
      return;
    }

    // Build SVG Donut Chart cleanly without innerHTML
    var svgNS = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(svgNS, 'svg');
    svg.setAttribute('viewBox', '0 0 160 160');
    svg.setAttribute('width', '170');
    svg.setAttribute('height', '170');
    svg.setAttribute('aria-label', 'Department distribution chart');

    var radius = 58;
    var circumference = 2 * Math.PI * radius;
    var cumulativeOffset = 0;

    items.forEach(function (item) {
      if (item.count <= 0) return;
      var fraction = item.count / totalInDepts;
      var segLen = fraction * circumference;
      var circle = document.createElementNS(svgNS, 'circle');
      circle.setAttribute('cx', '80');
      circle.setAttribute('cy', '80');
      circle.setAttribute('r', String(radius));
      circle.setAttribute('fill', 'transparent');
      circle.setAttribute('stroke', item.color);
      circle.setAttribute('stroke-width', '26');
      circle.setAttribute('stroke-dasharray', segLen.toFixed(2) + ' ' + circumference.toFixed(2));
      circle.setAttribute('stroke-dashoffset', (-cumulativeOffset).toFixed(2));
      circle.setAttribute('transform', 'rotate(-90 80 80)');
      svg.appendChild(circle);
      cumulativeOffset += segLen;
    });

    var donutWrap = utils.el('div', { className: 'donut-container' }, [
      svg,
      utils.el('div', { className: 'donut-center-label' }, [
        utils.el('span', { className: 'donut-center-num', textContent: String(totalInDepts) }),
        utils.el('span', { className: 'donut-center-text', textContent: 'Students' })
      ])
    ]);

    var legend = utils.el('div', { className: 'chart-legend' });
    items
      .slice()
      .sort(function (a, b) { return b.count - a.count; })
      .forEach(function (item) {
        var pct = Math.round((item.count / totalInDepts) * 100);
        legend.appendChild(
          utils.el('div', { className: 'legend-item' }, [
            utils.el('div', { className: 'legend-label' }, [
              utils.el('span', { className: 'legend-dot', style: 'background:' + item.color }),
              utils.el('span', { className: 'legend-name', title: item.name, textContent: item.name })
            ]),
            utils.el('span', { className: 'legend-value', textContent: pct + '% (' + item.count + ')' })
          ])
        );
      });

    container.appendChild(utils.el('div', { className: 'chart-wrap' }, [donutWrap, legend]));
  }

  function getActivityTypeClass(action) {
    if (!action) return 'create';
    if (action.indexOf('DELETE') !== -1) return 'delete';
    if (action.indexOf('UPDATE') !== -1) return 'update';
    return 'create';
  }

  function getActivitySymbol(typeClass) {
    if (typeClass === 'delete') return '−';
    if (typeClass === 'update') return '✎';
    return '+';
  }

  function renderActivityList(target, items, utils, emptyMsg) {
    target.textContent = '';
    if (!items || items.length === 0) {
      target.appendChild(
        utils.el('div', { className: 'empty-state', style: 'padding: 24px 12px;' }, [
          utils.el('p', { style: 'margin: 0;', textContent: emptyMsg || 'No activity recorded yet.' })
        ])
      );
      return;
    }

    var list = utils.el('div', { className: 'activity-list' });
    items.forEach(function (entry) {
      var typeClass = getActivityTypeClass(entry.action);
      list.appendChild(
        utils.el('div', { className: 'activity-item' }, [
          utils.el('div', { className: 'activity-left' }, [
            utils.el('span', {
              className: 'activity-icon ' + typeClass,
              style: 'font-weight: 800;',
              textContent: getActivitySymbol(typeClass)
            }),
            utils.el('span', { className: 'activity-text', title: entry.summary, textContent: entry.summary })
          ]),
          utils.el('span', { className: 'activity-time', textContent: utils.formatRelativeTime(entry.created_at) })
        ])
      );
    });
    target.appendChild(list);
  }

  async function loadDashboardData(client, utils) {
    var errorBanner = document.getElementById('dashboard-error');
    utils.hideBannerAlert(errorBanner);

    var thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);
    var thirtyDaysIso = thirtyDaysAgo.toISOString();

    try {
      var results = await Promise.all([
        client.from('students').select('*', { count: 'exact', head: true }),
        client.from('students').select('*', { count: 'exact', head: true }).eq('status', 'Active'),
        client.from('students').select('*', { count: 'exact', head: true }).gte('created_at', thirtyDaysIso),
        client
          .from('students')
          .select('id, student_id, full_name, enrollment_date, created_at, department:departments(name)')
          .order('created_at', { ascending: false })
          .limit(5),
        client
          .from('departments')
          .select('id, name, students(count)')
          .order('name', { ascending: true }),
        client
          .from('activity_logs')
          .select('id, action, summary, created_at')
          .order('created_at', { ascending: false })
          .limit(12)
      ]);

      var totalRes = results[0];
      var activeRes = results[1];
      var recentCountRes = results[2];
      var recentStudentsRes = results[3];
      var deptsRes = results[4];
      var activityRes = results[5];

      var firstError =
        totalRes.error ||
        activeRes.error ||
        recentCountRes.error ||
        recentStudentsRes.error ||
        deptsRes.error;

      if (firstError) {
        throw firstError;
      }

      var totalStudents = totalRes.count || 0;
      var activeStudents = activeRes.count || 0;
      var recentCount = recentCountRes.count || 0;
      var depts = deptsRes.data || [];

      setStat('stat-total-students', totalStudents);
      setStat('stat-total-departments', depts.length);
      setStat('stat-recent-students', recentCount);
      setStat('stat-active-students', activeStudents);

      var activePct = totalStudents > 0 ? Math.round((activeStudents / totalStudents) * 100) : 0;
      document.getElementById('stat-active-meta').textContent = activePct + '% of total students';

      renderRecentStudents(recentStudentsRes.data || [], utils);
      renderDepartmentDistribution(depts, utils);

      _latestActivities = (!activityRes.error && activityRes.data) ? activityRes.data : [];
      renderActivityList(
        document.getElementById('recent-activity-container'),
        _latestActivities.slice(0, 4),
        utils,
        'No recent activity yet. Add or update students to see audit entries.'
      );

      // Notification bell dropdown & badge
      var notifBadge = document.getElementById('notif-badge');
      var notifBody = document.getElementById('notif-dropdown-body');
      if (notifBadge && notifBody) {
        if (_latestActivities.length > 0) {
          notifBadge.textContent = String(Math.min(_latestActivities.length, 9));
          notifBadge.classList.remove('hidden');
          renderActivityList(notifBody, _latestActivities.slice(0, 4), utils);
        } else {
          notifBadge.classList.add('hidden');
          notifBody.textContent = 'No recent notifications.';
        }
      }
    } catch (err) {
      utils.showBannerAlert(errorBanner, utils.mapSupabaseError(err), 'error');
      ['stat-total-students', 'stat-total-departments', 'stat-recent-students', 'stat-active-students'].forEach(function (id) {
        setStat(id, '—');
      });
    }
  }

  document.addEventListener('DOMContentLoaded', async function () {
    var utils = window.StudentHubUtils;
    var ctx = await window.StudentHubAuth.requireAdminAuth();
    if (!ctx) return;

    await loadDashboardData(ctx.client, utils);

    var refreshBtn = document.getElementById('refresh-dashboard-btn');
    if (refreshBtn) {
      refreshBtn.addEventListener('click', function () {
        loadDashboardData(ctx.client, utils);
        utils.showToast('Dashboard data refreshed.', 'info');
      });
    }

    var activityModal = document.getElementById('activity-modal');
    var activityModalBody = document.getElementById('activity-modal-body');
    var viewAllBtn = document.getElementById('view-all-activity-btn');

    function closeActivityModal() {
      activityModal.classList.add('hidden');
    }

    if (viewAllBtn) {
      viewAllBtn.addEventListener('click', function () {
        renderActivityList(activityModalBody, _latestActivities, utils, 'No activity logs recorded yet.');
        activityModal.classList.remove('hidden');
      });
    }
    document.getElementById('close-activity-modal').addEventListener('click', closeActivityModal);
    document.getElementById('close-activity-modal-btn').addEventListener('click', closeActivityModal);
    activityModal.addEventListener('click', function (e) {
      if (e.target === activityModal) closeActivityModal();
    });
  });
})();
