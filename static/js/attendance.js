/* College Management System — Attendance Module */

'use strict';

let attendanceStudents = [];
let historyPage = 1;

async function initAttendancePage() {
  // Set default date to today
  const dateInput = document.getElementById('att-date');
  if (dateInput) dateInput.value = new Date().toISOString().split('T')[0];

  await loadCourseDropdowns();
  loadHistory();
}

async function loadCourseDropdowns() {
  const data = await api('/api/courses?limit=100');
  if (!data) return;
  const opts = '<option value="">Select Course</option>' + data.data.map(c => `<option value="${c.id}">${c.course_code} — ${c.course_name}</option>`).join('');
  ['att-course','sum-course','hist-course'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.innerHTML = opts.replace('Select Course', id === 'att-course' ? 'Select Course' : 'All Courses');
  });
}

async function loadStudentsForCourse() {
  const courseId = document.getElementById('att-course')?.value;
  const date     = document.getElementById('att-date')?.value;
  if (!courseId) return;

  const card = document.getElementById('attendance-entry-card');
  if (card) card.style.display = '';

  // Get students for this department + existing attendance for this date
  const courseData = await api(`/api/courses/${courseId}`);
  if (!courseData) return;

  const stuData = await api(`/api/students?department=${encodeURIComponent(courseData.department)}&limit=200`);
  if (!stuData) return;
  attendanceStudents = stuData.data;

  // Fetch existing attendance for this course+date
  const existing = await api(`/api/attendance?course_id=${courseId}&date_from=${date}&date_to=${date}&limit=200`);
  const existingMap = {};
  (existing?.data || []).forEach(a => { existingMap[a.student_id] = a.status; });

  const tbody = document.getElementById('attendance-mark-body');
  if (!tbody) return;

  if (attendanceStudents.length === 0) {
    tbody.innerHTML = `<tr><td colspan="7" style="text-align:center;padding:30px;color:var(--text-muted)">No students found for ${courseData.department}</td></tr>`;
    return;
  }

  tbody.innerHTML = attendanceStudents.map((s, idx) => {
    const status = existingMap[s.id] || 'Present';
    return `
      <tr id="att-row-${s.id}">
        <td style="color:var(--text-muted);font-size:12px">${idx+1}</td>
        <td><span class="badge badge-purple">${s.student_id}</span></td>
        <td><div style="display:flex;align-items:center;gap:8px"><div class="avatar sm" style="background:${avatarColor(s.name)}">${s.name.charAt(0)}</div>${s.name}</div></td>
        <td style="font-size:12px;color:var(--text-muted)">${s.department}</td>
        <td><label style="display:flex;align-items:center;gap:6px;cursor:pointer">
          <input type="radio" name="att_${s.id}" value="Present" ${status==='Present'?'checked':''} onchange="highlightRow(${s.id},'Present')">
          <span style="color:var(--green);font-size:12px;font-weight:600">Present</span>
        </label></td>
        <td><label style="display:flex;align-items:center;gap:6px;cursor:pointer">
          <input type="radio" name="att_${s.id}" value="Absent" ${status==='Absent'?'checked':''} onchange="highlightRow(${s.id},'Absent')">
          <span style="color:var(--red);font-size:12px;font-weight:600">Absent</span>
        </label></td>
        <td><label style="display:flex;align-items:center;gap:6px;cursor:pointer">
          <input type="radio" name="att_${s.id}" value="Late" ${status==='Late'?'checked':''} onchange="highlightRow(${s.id},'Late')">
          <span style="color:var(--amber);font-size:12px;font-weight:600">Late</span>
        </label></td>
      </tr>
    `;
  }).join('');
}

function highlightRow(studentId, status) {
  const row = document.getElementById(`att-row-${studentId}`);
  if (!row) return;
  row.style.background = status === 'Present' ? 'rgba(16,185,129,0.05)' : status === 'Absent' ? 'rgba(239,68,68,0.05)' : 'rgba(245,158,11,0.05)';
}

function markAll(status) {
  attendanceStudents.forEach(s => {
    const radio = document.querySelector(`input[name="att_${s.id}"][value="${status}"]`);
    if (radio) { radio.checked = true; highlightRow(s.id, status); }
  });
}

async function submitAttendance() {
  const courseId = document.getElementById('att-course')?.value;
  const date     = document.getElementById('att-date')?.value;
  if (!courseId || !date) { toast('warning', 'Select Course & Date', ''); return; }

  const records = attendanceStudents.map(s => {
    const checked = document.querySelector(`input[name="att_${s.id}"]:checked`);
    return { student_id: s.id, course_id: parseInt(courseId), date, status: checked ? checked.value : 'Absent' };
  });

  if (records.length === 0) { toast('warning', 'No Students', 'No students to mark attendance for'); return; }

  const result = await apiPost('/api/attendance', records);
  if (result) {
    toast('success', 'Attendance Saved', `${records.length} records saved for ${date}`);
  }
}

async function loadSummary() {
  const courseId = document.getElementById('sum-course')?.value || '';
  const params   = new URLSearchParams({ ...(courseId && { course_id: courseId }) });
  const data     = await api(`/api/attendance/summary?${params}`);
  if (!data) return;

  const tbody = document.getElementById('summary-body');
  if (!tbody) return;

  if (data.data.length === 0) {
    tbody.innerHTML = `<tr><td colspan="7"><div class="empty-state"><div class="empty-icon">📋</div><h3>No Attendance Data</h3></div></td></tr>`;
    return;
  }

  tbody.innerHTML = data.data.map(r => {
    const pct = r.attendance_pct || 0;
    const pctClass = pct >= 75 ? 'att-high' : pct >= 50 ? 'att-medium' : 'att-low';
    return `
      <tr>
        <td><div style="display:flex;align-items:center;gap:8px"><div class="avatar sm" style="background:${avatarColor(r.name)}">${r.name.charAt(0)}</div>${r.name}</div></td>
        <td><span class="badge badge-purple">${r.course_code}</span> ${r.course_name}</td>
        <td style="text-align:center">${r.total_classes}</td>
        <td style="text-align:center;color:var(--green);font-weight:600">${r.present}</td>
        <td style="text-align:center;color:var(--red);font-weight:600">${r.absent}</td>
        <td style="text-align:center;color:var(--amber);font-weight:600">${r.late}</td>
        <td>
          <div style="display:flex;align-items:center;gap:10px">
            <div class="progress-bar" style="width:80px">
              <div class="progress-fill ${pct>=75?'green':pct>=50?'amber':'red'}" style="width:${pct}%"></div>
            </div>
            <span class="${pctClass}">${pct}%</span>
          </div>
        </td>
      </tr>
    `;
  }).join('');
}

async function loadHistory(page) {
  if (page !== undefined) historyPage = page;
  const courseId  = document.getElementById('hist-course')?.value || '';
  const dateFrom  = document.getElementById('hist-from')?.value || '';
  const dateTo    = document.getElementById('hist-to')?.value || '';

  const params = new URLSearchParams({
    page: historyPage, limit: 20,
    ...(courseId && { course_id: courseId }),
    ...(dateFrom && { date_from: dateFrom }),
    ...(dateTo   && { date_to: dateTo }),
  });

  const data = await api(`/api/attendance?${params}`);
  if (!data) return;

  const tbody = document.getElementById('history-body');
  if (!tbody) return;

  if (data.data.length === 0) {
    tbody.innerHTML = `<tr><td colspan="4"><div class="empty-state"><div class="empty-icon">📅</div><h3>No Records</h3></div></td></tr>`;
    return;
  }

  tbody.innerHTML = data.data.map(a => `
    <tr>
      <td>${fmtDate(a.date)}</td>
      <td><div style="display:flex;align-items:center;gap:8px"><div class="avatar sm" style="background:${avatarColor(a.student_name)}">${a.student_name.charAt(0)}</div>${a.student_name}</div></td>
      <td><span class="badge badge-purple">${a.course_code}</span> ${a.course_name}</td>
      <td>${attendanceBadge(a.status)}</td>
    </tr>
  `).join('');

  buildPagination('history-pagination', data.total, historyPage, 20, 'loadHistory');
}
