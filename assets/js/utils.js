/**
 * StudentHub — Shared Utilities, Validation, Sanitization & Safe DOM Helpers
 */
(function (global) {
  'use strict';

  var EMAIL_REGEX = /^[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}$/;
  var STUDENT_ID_REGEX = /^[A-Za-z0-9_-]{3,30}$/;
  var PHONE_REGEX = /^[0-9+\-()\s]{5,30}$/;
  var ALLOWED_GENDERS = ['Male', 'Female', 'Other', 'Prefer not to say'];
  var ALLOWED_STATUSES = ['Active', 'Inactive'];

  function escapeHtml(value) {
    if (value === null || value === undefined) return '';
    return String(value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  /**
   * Safe DOM element builder. Uses textContent for strings to prevent XSS.
   */
  function el(tag, attrs, children) {
    var node = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (key) {
        var val = attrs[key];
        if (val === null || val === undefined) return;
        if (key === 'className') {
          node.className = val;
        } else if (key === 'textContent') {
          node.textContent = val;
        } else if (key === 'dataset' && typeof val === 'object') {
          Object.keys(val).forEach(function (dKey) {
            node.dataset[dKey] = val[dKey];
          });
        } else if (key.indexOf('on') === 0 && typeof val === 'function') {
          node.addEventListener(key.slice(2).toLowerCase(), val);
        } else {
          node.setAttribute(key, String(val));
        }
      });
    }
    if (children !== undefined && children !== null) {
      var list = Array.isArray(children) ? children : [children];
      list.forEach(function (child) {
        if (child === null || child === undefined) return;
        if (typeof child === 'string' || typeof child === 'number') {
          node.appendChild(document.createTextNode(String(child)));
        } else {
          node.appendChild(child);
        }
      });
    }
    return node;
  }

  /**
   * Strip characters that could alter PostgREST .or() filter expressions.
   */
  function sanitizeSearchQuery(raw) {
    if (typeof raw !== 'string') return '';
    return raw
      .replace(/[,()\\*%]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 80);
  }

  function isValidEmail(email) {
    return typeof email === 'string' && EMAIL_REGEX.test(email.trim());
  }

  function validateStudentInput(raw) {
    var errors = {};
    var studentId = String(raw.student_id || '').trim();
    var fullName = String(raw.full_name || '').trim();
    var email = String(raw.email || '').trim();
    var phone = String(raw.phone || '').trim();
    var gender = String(raw.gender || '').trim();
    var dateOfBirth = String(raw.date_of_birth || '').trim();
    var departmentId = String(raw.department_id || '').trim();
    var address = String(raw.address || '').trim();
    var enrollmentDate = String(raw.enrollment_date || '').trim();
    var status = String(raw.status || 'Active').trim();

    if (!studentId) {
      errors.student_id = 'Student ID is required.';
    } else if (!STUDENT_ID_REGEX.test(studentId)) {
      errors.student_id = 'Use 3–30 letters, numbers, hyphens, or underscores.';
    }

    if (!fullName) {
      errors.full_name = 'Full name is required.';
    } else if (fullName.length < 2 || fullName.length > 120) {
      errors.full_name = 'Full name must be between 2 and 120 characters.';
    }

    if (!email) {
      errors.email = 'Email address is required.';
    } else if (!isValidEmail(email)) {
      errors.email = 'Please enter a valid email address.';
    }

    if (phone && !PHONE_REGEX.test(phone)) {
      errors.phone = 'Phone number must be 5–30 valid phone characters.';
    }

    if (gender && ALLOWED_GENDERS.indexOf(gender) === -1) {
      errors.gender = 'Please choose a valid gender option.';
    }

    if (dateOfBirth) {
      var dob = new Date(dateOfBirth + 'T00:00:00');
      var today = new Date();
      today.setHours(23, 59, 59, 999);
      if (isNaN(dob.getTime()) || dateOfBirth < '1900-01-01' || dob > today) {
        errors.date_of_birth = 'Date of birth cannot be in the future or before 1900.';
      }
    }

    if (!departmentId) {
      errors.department_id = 'Please select a department.';
    }

    if (!enrollmentDate) {
      errors.enrollment_date = 'Enrollment date is required.';
    }

    if (ALLOWED_STATUSES.indexOf(status) === -1) {
      errors.status = 'Status must be Active or Inactive.';
    }

    if (address.length > 300) {
      errors.address = 'Address must be 300 characters or fewer.';
    }

    return {
      valid: Object.keys(errors).length === 0,
      errors: errors,
      clean: {
        student_id: studentId,
        full_name: fullName,
        email: email,
        phone: phone || null,
        gender: gender || null,
        date_of_birth: dateOfBirth || null,
        department_id: departmentId,
        address: address || null,
        enrollment_date: enrollmentDate,
        status: status
      }
    };
  }

  function validateDepartmentInput(raw) {
    var errors = {};
    var name = String(raw.name || '').trim();
    var description = String(raw.description || '').trim();

    if (!name) {
      errors.name = 'Department name is required.';
    } else if (name.length < 2 || name.length > 100) {
      errors.name = 'Department name must be 2–100 characters.';
    }

    if (description.length > 500) {
      errors.description = 'Description must be 500 characters or fewer.';
    }

    return {
      valid: Object.keys(errors).length === 0,
      errors: errors,
      clean: {
        name: name,
        description: description || null
      }
    };
  }

  function validatePasswordInput(password, confirmPassword) {
    var errors = {};
    if (!password) {
      errors.password = 'New password is required.';
    } else if (password.length < 8) {
      errors.password = 'Password must be at least 8 characters.';
    } else if (!/[A-Z]/.test(password) || !/[a-z]/.test(password) || !/[0-9]/.test(password)) {
      errors.password = 'Include uppercase, lowercase, and at least one number.';
    }

    if (!confirmPassword) {
      errors.confirmPassword = 'Please confirm your new password.';
    } else if (password !== confirmPassword) {
      errors.confirmPassword = 'Passwords do not match.';
    }

    return {
      valid: Object.keys(errors).length === 0,
      errors: errors
    };
  }

  function formatDate(dateStr) {
    if (!dateStr) return '—';
    var parsed = new Date(dateStr.indexOf('T') !== -1 ? dateStr : dateStr + 'T00:00:00');
    if (isNaN(parsed.getTime())) return String(dateStr);
    return parsed.toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric'
    });
  }

  function formatRelativeTime(isoStr) {
    if (!isoStr) return '';
    var date = new Date(isoStr);
    if (isNaN(date.getTime())) return '';
    var diffSec = Math.floor((Date.now() - date.getTime()) / 1000);
    if (diffSec < 60) return 'Just now';
    var diffMin = Math.floor(diffSec / 60);
    if (diffMin < 60) return diffMin + 'm ago';
    var diffHr = Math.floor(diffMin / 60);
    if (diffHr < 24) return diffHr + 'h ago';
    var diffDay = Math.floor(diffHr / 24);
    if (diffDay < 30) return diffDay + 'd ago';
    return formatDate(isoStr);
  }

  function getInitials(name) {
    var clean = String(name || 'A').trim();
    if (!clean) return 'A';
    var parts = clean.split(/\s+/);
    if (parts.length === 1) return parts[0].charAt(0).toUpperCase();
    return (parts[0].charAt(0) + parts[parts.length - 1].charAt(0)).toUpperCase();
  }

  function showToast(message, type) {
    var container = document.getElementById('toast-container');
    if (!container) return;
    var variant = type || 'info';
    var toast = el('div', { className: 'toast toast-' + variant, role: 'status' }, [
      el('span', { textContent: message }),
      el('button', {
        type: 'button',
        className: 'toast-close',
        'aria-label': 'Dismiss notification',
        textContent: '×',
        onClick: function () {
          toast.remove();
        }
      })
    ]);
    container.appendChild(toast);
    setTimeout(function () {
      if (toast.parentNode) toast.remove();
    }, 4500);
  }

  function showBannerAlert(target, message, type) {
    if (!target) return;
    target.className = 'alert alert-' + (type || 'error');
    target.textContent = message;
    target.classList.remove('hidden');
  }

  function hideBannerAlert(target) {
    if (!target) return;
    target.classList.add('hidden');
    target.textContent = '';
  }

  function mapSupabaseError(error, context) {
    if (!error) return 'An unexpected error occurred.';
    var code = error.code || '';
    var msg = String(error.message || '');

    if (msg.indexOf('Failed to fetch') !== -1 || msg.indexOf('NetworkError') !== -1) {
      return 'Unable to connect to Supabase. Please check your internet connection or project status.';
    }
    if (code === '23505') {
      if (context === 'department') {
        return 'A department with this name already exists.';
      }
      return 'A student with this Student ID already exists. Please use a unique Student ID.';
    }
    if (code === '23503') {
      return 'Cannot delete this department because students are still assigned to it. Reassign those students first.';
    }
    if (code === '42501' || msg.toLowerCase().indexOf('row-level security') !== -1) {
      return 'Access denied by database security policy. Administrator permissions are required.';
    }
    if (code === '23514') {
      return 'Submitted data failed database validation rules. Please check all fields.';
    }
    return msg || 'Operation failed. Please try again.';
  }

  function clearFormErrors(prefix) {
    var selector = prefix ? '[id^="err-' + prefix + '"]' : '[id^="err-"]';
    document.querySelectorAll(selector).forEach(function (node) {
      node.textContent = '';
    });
    document.querySelectorAll('.form-control.is-invalid').forEach(function (input) {
      input.classList.remove('is-invalid');
    });
  }

  function renderFieldErrors(errors, fieldIdMap, errPrefix) {
    Object.keys(errors).forEach(function (key) {
      var errEl = document.getElementById('err-' + (errPrefix || '') + key);
      if (errEl) errEl.textContent = errors[key];
      var inputId = fieldIdMap && fieldIdMap[key];
      if (inputId) {
        var inputEl = document.getElementById(inputId);
        if (inputEl) inputEl.classList.add('is-invalid');
      }
    });
  }

  function initShellInteractions() {
    var menuBtn = document.getElementById('mobile-menu-btn');
    var backdrop = document.getElementById('sidebar-backdrop');
    if (menuBtn) {
      menuBtn.addEventListener('click', function () {
        document.body.classList.toggle('sidebar-open');
      });
    }
    if (backdrop) {
      backdrop.addEventListener('click', function () {
        document.body.classList.remove('sidebar-open');
      });
    }

    // Topbar search redirects to students.html?q=...
    var searchForm = document.getElementById('topbar-search-form');
    var searchInput = document.getElementById('topbar-search-input');
    if (searchForm && searchInput) {
      searchForm.addEventListener('submit', function (e) {
        e.preventDefault();
        var q = sanitizeSearchQuery(searchInput.value);
        if (document.body.dataset.page === 'students') {
          var pageSearch = document.getElementById('student-search-input');
          if (pageSearch) {
            pageSearch.value = q;
            pageSearch.dispatchEvent(new Event('input'));
            return;
          }
        }
        var target = q ? 'students.html?q=' + encodeURIComponent(q) : 'students.html';
        window.location.href = target;
      });
    }

    // Profile dropdown & Notification dropdown
    var profileBtn = document.getElementById('profile-menu-btn');
    var profileDropdown = document.getElementById('profile-dropdown');
    var notifBtn = document.getElementById('notif-toggle-btn');
    var notifDropdown = document.getElementById('notif-dropdown');

    if (profileBtn && profileDropdown) {
      profileBtn.addEventListener('click', function (e) {
        e.stopPropagation();
        if (notifDropdown) notifDropdown.classList.add('hidden');
        var isHidden = profileDropdown.classList.toggle('hidden');
        profileBtn.setAttribute('aria-expanded', String(!isHidden));
      });
    }

    if (notifBtn && notifDropdown) {
      notifBtn.addEventListener('click', function (e) {
        e.stopPropagation();
        if (profileDropdown) profileDropdown.classList.add('hidden');
        notifDropdown.classList.toggle('hidden');
      });
    }

    document.addEventListener('click', function () {
      if (profileDropdown) profileDropdown.classList.add('hidden');
      if (notifDropdown) notifDropdown.classList.add('hidden');
    });
  }

  global.StudentHubUtils = {
    escapeHtml: escapeHtml,
    el: el,
    sanitizeSearchQuery: sanitizeSearchQuery,
    isValidEmail: isValidEmail,
    validateStudentInput: validateStudentInput,
    validateDepartmentInput: validateDepartmentInput,
    validatePasswordInput: validatePasswordInput,
    formatDate: formatDate,
    formatRelativeTime: formatRelativeTime,
    getInitials: getInitials,
    showToast: showToast,
    showBannerAlert: showBannerAlert,
    hideBannerAlert: hideBannerAlert,
    mapSupabaseError: mapSupabaseError,
    clearFormErrors: clearFormErrors,
    renderFieldErrors: renderFieldErrors,
    initShellInteractions: initShellInteractions
  };
})(typeof window !== 'undefined' ? window : globalThis);
