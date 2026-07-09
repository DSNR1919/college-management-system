/* ============================================================
   College Management System — Core Application Logic
   ============================================================ */

'use strict';

// ─── API Helper ──────────────────────────────────────────────
async function api(url, options = {}) {
  try {
    const res = await fetch(url, {
      headers: { 'Content-Type': 'application/json', ...options.headers },
      ...options
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({ error: res.statusText }));
      toast('error', 'Request Failed', err.error || 'Something went wrong');
      return null;
    }
    return await res.json();
  } catch (e) {
    toast('error', 'Network Error', e.message);
    return null;
  }
}

async function apiPost(url, data) {
  return api(url, { method: 'POST', body: JSON.stringify(data) });
}

async function apiPut(url, data) {
  return api(url, { method: 'PUT', body: JSON.stringify(data) });
}

async function apiDelete(url) {
  return api(url, { method: 'DELETE' });
}

// ─── Toast Notification System ───────────────────────────────
function toast(type, title, message) {
  const icons = { success: 'fa-check', error: 'fa-xmark', info: 'fa-info', warning: 'fa-exclamation' };
  const container = document.getElementById('toast-container');
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.innerHTML = `
    <div class="toast-icon"><i class="fa-solid ${icons[type] || 'fa-info'}"></i></div>
    <div class="toast-text"><h4>${title}</h4>${message ? `<p>${message}</p>` : ''}</div>
    <button onclick="this.parentElement.remove()" style="margin-left:auto;background:none;border:none;color:var(--text-muted);cursor:pointer;font-size:16px;">×</button>
  `;
  container.appendChild(el);
  setTimeout(() => el.remove(), 4000);
}

// ─── Confirm Delete Modal ─────────────────────────────────────
let _confirmCallback = null;

function confirmDelete(message, callback) {
  const overlay = document.getElementById('confirm-modal');
  document.getElementById('confirm-message').textContent = message;
  _confirmCallback = callback;
  overlay.classList.add('active');
}

function closeConfirmModal() {
  document.getElementById('confirm-modal').classList.remove('active');
  _confirmCallback = null;
}

document.addEventListener('DOMContentLoaded', () => {
  document.getElementById('confirm-btn')?.addEventListener('click', () => {
    if (_confirmCallback) _confirmCallback();
    closeConfirmModal();
  });

  // Close modals on overlay click
  document.querySelectorAll('.modal-overlay').forEach(overlay => {
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) overlay.classList.remove('active');
    });
  });

  // Global search
  const globalSearch = document.getElementById('global-search');
  globalSearch?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      const q = globalSearch.value.trim();
      if (q) {
        const path = window.location.pathname;
        const searchField = document.querySelector('#student-search, #fac-search, #course-search');
        if (searchField) {
          searchField.value = q;
          searchField.dispatchEvent(new Event('input'));
        }
      }
    }
  });

  // Mobile sidebar toggle
  const toggleBtn = document.getElementById('sidebar-toggle');
  const sidebar   = document.getElementById('sidebar');
  toggleBtn?.addEventListener('click', () => sidebar?.classList.toggle('open'));

  if (window.innerWidth <= 768) {
    toggleBtn.style.display = 'flex';
  }
});

// ─── Utility: Debounce ────────────────────────────────────────
function debounce(fn, delay) {
  let timer;
  return function(...args) {
    clearTimeout(timer);
    timer = setTimeout(() => fn.apply(this, args), delay);
  };
}

// ─── Utility: Build Pagination ────────────────────────────────
function buildPagination(containerId, total, page, limit, onPageChange) {
  const container = document.getElementById(containerId);
  if (!container) return;
  const totalPages = Math.ceil(total / limit);
  const start = (page - 1) * limit + 1;
  const end   = Math.min(page * limit, total);

  container.innerHTML = `
    <span class="pagination-info">Showing ${total > 0 ? start : 0}–${end} of ${total}</span>
    <div class="pagination-controls">
      <button class="page-btn" ${page <= 1 ? 'disabled' : ''} onclick="${onPageChange}(${page-1})">
        <i class="fa-solid fa-chevron-left"></i>
      </button>
      ${buildPageNumbers(page, totalPages, onPageChange)}
      <button class="page-btn" ${page >= totalPages ? 'disabled' : ''} onclick="${onPageChange}(${page+1})">
        <i class="fa-solid fa-chevron-right"></i>
      </button>
    </div>
  `;
}

function buildPageNumbers(current, total, onPageChange) {
  let html = '';
  const range = [];
  for (let i = 1; i <= total; i++) {
    if (i === 1 || i === total || (i >= current - 1 && i <= current + 1)) range.push(i);
    else if (range[range.length - 1] !== '...') range.push('...');
  }
  range.forEach(p => {
    if (p === '...') {
      html += `<span class="page-btn" style="pointer-events:none">…</span>`;
    } else {
      html += `<button class="page-btn${p === current ? ' active' : ''}" onclick="${onPageChange}(${p})">${p}</button>`;
    }
  });
  return html;
}

// ─── Badge helpers ────────────────────────────────────────────
function statusBadge(status) {
  const map = {
    'Active': 'badge-active', 'Inactive': 'badge-inactive',
    'Graduated': 'badge-graduated', 'Suspended': 'badge-suspended',
    'On Leave': 'badge-late'
  };
  return `<span class="badge ${map[status] || 'badge-inactive'}">${status}</span>`;
}

function attendanceBadge(status) {
  const map = {
    'Present': 'badge-present', 'Absent': 'badge-absent',
    'Late': 'badge-late', 'Excused': 'badge-teal'
  };
  return `<span class="badge ${map[status] || 'badge-inactive'}">${status}</span>`;
}

function gradeBadge(grade) {
  let cls = 'badge-grade-c';
  if (['A+','A'].includes(grade)) cls = 'badge-grade-a';
  else if (['B+','B'].includes(grade)) cls = 'badge-grade-b';
  else if (grade === 'F') cls = 'badge-grade-f';
  return `<span class="badge ${cls}">${grade}</span>`;
}

// ─── Grade Computation (shared) ──────────────────────────────
function computeGrade(pct) {
  if (pct >= 90) return { grade: 'A+', gp: 10.0 };
  if (pct >= 80) return { grade: 'A',  gp: 9.0  };
  if (pct >= 70) return { grade: 'B+', gp: 8.0  };
  if (pct >= 60) return { grade: 'B',  gp: 7.0  };
  if (pct >= 50) return { grade: 'C',  gp: 6.0  };
  if (pct >= 40) return { grade: 'D',  gp: 5.0  };
  return { grade: 'F', gp: 0.0 };
}

// ─── Avatar color from name ───────────────────────────────────
function avatarColor(name) {
  const colors = [
    'linear-gradient(135deg,#7c3aed,#06b6d4)',
    'linear-gradient(135deg,#ec4899,#7c3aed)',
    'linear-gradient(135deg,#10b981,#06b6d4)',
    'linear-gradient(135deg,#f59e0b,#ec4899)',
    'linear-gradient(135deg,#3b82f6,#7c3aed)',
  ];
  const idx = name ? name.charCodeAt(0) % colors.length : 0;
  return colors[idx];
}

// ─── Format date ──────────────────────────────────────────────
function fmtDate(d) {
  if (!d) return '—';
  try { return new Date(d).toLocaleDateString('en-IN', {day:'2-digit',month:'short',year:'numeric'}); }
  catch { return d; }
}

// ─── Authentication Logout ────────────────────────────────────
async function handleLogout() {
  const result = await apiPost('/api/auth/logout');
  if (result) {
    toast('success', 'Logged Out', 'Redirecting...');
    setTimeout(() => {
      window.location.href = '/login';
    }, 800);
  }
}

