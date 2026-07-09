/* College Management System — Results Module */

'use strict';

let resultsPage = 1;
const resultsPerPage = 15;

async function loadResults(page) {
  if (page !== undefined) resultsPage = page;
  const examType = document.getElementById('res-exam')?.value || '';
  const sem      = document.getElementById('res-sem')?.value || '';

  const params = new URLSearchParams({
    page: resultsPage, limit: resultsPerPage,
    ...(examType && { exam_type: examType }),
    ...(sem      && { semester: sem }),
  });

  const data = await api(`/api/results?${params}`);
  if (!data) return;

  renderResultsTable(data);
}

function renderResultsTable(data) {
  const tbody = document.getElementById('results-table-body');
  if (!tbody) return;

  if (data.data.length === 0) {
    tbody.innerHTML = `<tr><td colspan="8"><div class="empty-state"><div class="empty-icon">📊</div><h3>No Results Found</h3><p>Add exam results to get started</p></div></td></tr>`;
    return;
  }

  tbody.innerHTML = data.data.map(r => {
    const pct = ((r.marks / r.max_marks) * 100).toFixed(1);
    return `
      <tr>
        <td>
          <div style="display:flex;align-items:center;gap:8px">
            <div class="avatar sm" style="background:${avatarColor(r.student_name)}">${r.student_name.charAt(0)}</div>
            <div><div class="name-cell">${r.student_name}</div><div style="font-size:11px;color:var(--text-muted)">${r.student_code}</div></div>
          </div>
        </td>
        <td><span class="badge badge-purple" title="${r.course_name}">${r.course_code}</span></td>
        <td><span class="badge badge-teal">${r.exam_type}</span></td>
        <td><span class="badge badge-purple">Sem ${r.semester}</span></td>
        <td>
          <div>${r.marks} / ${r.max_marks}</div>
          <div class="progress-bar" style="margin-top:4px;width:80px">
            <div class="progress-fill" style="width:${pct}%;background:${pct>=75?'var(--grad-success)':pct>=50?'linear-gradient(90deg,var(--amber),#f97316)':'linear-gradient(90deg,var(--red),#dc2626)'}"></div>
          </div>
        </td>
        <td>${gradeBadge(r.grade)}</td>
        <td style="font-weight:700;color:var(--purple-light)">${r.grade_points}</td>
        <td>
          <button class="btn btn-danger btn-xs" onclick="deleteResult(${r.id})">
            <i class="fa-solid fa-trash"></i>
          </button>
        </td>
      </tr>
    `;
  }).join('');

  buildPagination('results-pagination', data.total, resultsPage, resultsPerPage, 'loadResults');
}

async function loadGPA() {
  const sem = document.getElementById('gpa-sem')?.value || '';
  const params = new URLSearchParams({ ...(sem && { semester: sem }) });
  const data = await api(`/api/results/gpa?${params}`);
  if (!data) return;

  const tbody = document.getElementById('gpa-table-body');
  if (!tbody) return;

  if (data.data.length === 0) {
    tbody.innerHTML = `<tr><td colspan="6"><div class="empty-state"><div class="empty-icon">🎓</div><h3>No GPA Data</h3></div></td></tr>`;
    return;
  }

  tbody.innerHTML = data.data.map(g => {
    const gpa = parseFloat(g.gpa) || 0;
    const pct = (gpa / 10) * 100;
    const grade = gpa >= 9 ? 'A+' : gpa >= 8 ? 'A' : gpa >= 7 ? 'B+' : gpa >= 6 ? 'B' : gpa >= 5 ? 'C' : 'D';
    return `
      <tr>
        <td><div style="display:flex;align-items:center;gap:8px"><div class="avatar sm" style="background:${avatarColor(g.name)}">${g.name.charAt(0)}</div><div><div class="name-cell">${g.name}</div><div style="font-size:11px;color:var(--text-muted)">${g.student_code}</div></div></div></td>
        <td>${g.department}</td>
        <td><span class="badge badge-teal">Sem ${g.semester}</span></td>
        <td style="text-align:center">${g.subjects}</td>
        <td>
          <div style="display:flex;align-items:center;gap:12px">
            <div class="progress-bar" style="width:100px">
              <div class="progress-fill" style="width:${pct}%"></div>
            </div>
            <span style="font-weight:800;font-size:16px;color:var(--purple-light)">${gpa}</span>
          </div>
        </td>
        <td>${gradeBadge(grade)}</td>
      </tr>
    `;
  }).join('');
}

async function loadResultDropdowns() {
  const [stuData, crsData] = await Promise.all([
    api('/api/students?limit=200&status=Active'),
    api('/api/courses?limit=200')
  ]);

  const stuSel = document.getElementById('res-student');
  if (stuSel && stuData) {
    stuSel.innerHTML = '<option value="">Select Student</option>' +
      stuData.data.map(s => `<option value="${s.id}">${s.name} (${s.student_id})</option>`).join('');
  }

  const crsSel = document.getElementById('res-course');
  if (crsSel && crsData) {
    crsSel.innerHTML = '<option value="">Select Course</option>' +
      crsData.data.map(c => `<option value="${c.id}">${c.course_code} — ${c.course_name}</option>`).join('');
  }
}

function openResultModal() {
  document.getElementById('result-modal').classList.add('active');
  document.getElementById('res-marks').value = '';
  document.getElementById('res-remarks').value = '';
  document.getElementById('grade-preview').style.display = 'none';
}

function closeResultModal() {
  document.getElementById('result-modal').classList.remove('active');
}

async function saveResult() {
  const studentId = document.getElementById('res-student')?.value;
  const courseId  = document.getElementById('res-course')?.value;
  const marks     = document.getElementById('res-marks')?.value;
  const examType  = document.getElementById('res-exam-type')?.value;
  const semester  = document.getElementById('res-semester')?.value;

  if (!studentId || !courseId || marks === '' || !examType) {
    toast('warning', 'Validation Error', 'Please fill all required fields');
    return;
  }

  const payload = {
    student_id: parseInt(studentId),
    course_id:  parseInt(courseId),
    marks:      parseFloat(marks),
    max_marks:  parseFloat(document.getElementById('res-max-marks')?.value || 100),
    exam_type:  examType,
    semester:   parseInt(semester),
    remarks:    document.getElementById('res-remarks')?.value.trim(),
  };

  const result = await apiPost('/api/results', payload);
  if (result) {
    toast('success', 'Result Saved', `Grade: ${result.grade} (${result.grade_points} pts)`);
    closeResultModal();
    loadResults();
  }
}

async function deleteResult(id) {
  confirmDelete('Delete this result record?', async () => {
    // Results doesn't have a DELETE endpoint by design; soft-show as removed
    toast('info', 'Action Pending', 'Delete endpoint coming soon');
  });
}
