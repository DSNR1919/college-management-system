/* College Management System — Students Module */

'use strict';

let studentsPage = 1;
const studentsPerPage = 10;
let editingStudentId = null;

// ─── Load Students ────────────────────────────────────────────
async function loadStudents(page) {
  if (page !== undefined) studentsPage = page;
  const search = document.getElementById('student-search')?.value || '';
  const dept   = document.getElementById('student-dept')?.value || '';
  const sem    = document.getElementById('student-sem')?.value || '';
  const status = document.getElementById('student-status')?.value || '';

  const params = new URLSearchParams({
    page: studentsPage, limit: studentsPerPage,
    ...(search && { search }),
    ...(dept   && { department: dept }),
    ...(sem    && { semester: sem }),
    ...(status && { status }),
  });

  const data = await api(`/api/students?${params}`);
  if (!data) return;

  const label = document.getElementById('student-count-label');
  if (label) label.textContent = `${data.total} student${data.total !== 1 ? 's' : ''} found`;

  const isCard = document.getElementById('view-card')?.style.display !== 'none';
  if (isCard) renderStudentCards(data);
  else renderStudentsTable(data);
}

function renderStudentsTable(data) {
  const tbody = document.getElementById('students-table-body');
  if (!tbody) return;

  if (data.data.length === 0) {
    tbody.innerHTML = `<tr><td colspan="8"><div class="empty-state"><div class="empty-icon">👨🎓</div><h3>No Students Found</h3><p>Try adjusting your filters</p></div></td></tr>`;
    return;
  }

  tbody.innerHTML = data.data.map(s => `
    <tr>
      <td><span class="badge badge-purple">${s.student_id}</span></td>
      <td>
        <div style="display:flex;align-items:center;gap:10px">
          <div class="avatar sm" style="background:${avatarColor(s.name)}">${s.name.charAt(0)}</div>
          <span class="name-cell">${s.name}</span>
        </div>
      </td>
      <td>${s.department}</td>
      <td><span class="badge badge-teal">Sem ${s.semester}</span></td>
      <td style="font-size:12px">${s.email}</td>
      <td style="font-size:12px">${s.phone || '—'}</td>
      <td>${statusBadge(s.status)}</td>
      <td>
        <div class="actions">
          <button class="btn btn-secondary btn-xs" onclick="editStudent(${s.id})" title="Edit">
            <i class="fa-solid fa-pen"></i>
          </button>
          <button class="btn btn-danger btn-xs" onclick="deleteStudent(${s.id},'${s.name.replace(/'/g,'\\'')}')" title="Delete">
            <i class="fa-solid fa-trash"></i>
          </button>
        </div>
      </td>
    </tr>
  `).join('');

  buildPagination('students-pagination', data.total, studentsPage, studentsPerPage, 'loadStudents');
}

function renderStudentCards(data) {
  const grid = document.getElementById('students-card-grid');
  if (!grid) return;

  if (data.data.length === 0) {
    grid.innerHTML = `<div class="empty-state"><div class="empty-icon">👨🎓</div><h3>No Students Found</h3><p>Try adjusting your filters</p></div>`;
    return;
  }

  grid.innerHTML = data.data.map(s => `
    <div class="person-card">
      <div class="person-card-header">
        <div class="avatar lg" style="background:${avatarColor(s.name)}">${s.name.charAt(0)}</div>
        <div class="person-card-info">
          <h3>${s.name}</h3>
          <span>${s.student_id}</span>
        </div>
        ${statusBadge(s.status)}
      </div>
      <div class="person-card-meta">
        <div class="meta-item"><i class="fa-solid fa-building-columns"></i> ${s.department}</div>
        <div class="meta-item"><i class="fa-solid fa-layer-group"></i> Semester ${s.semester}</div>
        <div class="meta-item"><i class="fa-solid fa-envelope"></i> ${s.email}</div>
        ${s.phone ? `<div class="meta-item"><i class="fa-solid fa-phone"></i> ${s.phone}</div>` : ''}
      </div>
      <div class="person-card-actions">
        <button class="btn btn-secondary btn-sm" style="flex:1" onclick="editStudent(${s.id})"><i class="fa-solid fa-pen"></i> Edit</button>
        <button class="btn btn-danger btn-sm" onclick="deleteStudent(${s.id},'${s.name.replace(/'/g,'\\'')}')">
          <i class="fa-solid fa-trash"></i>
        </button>
      </div>
    </div>
  `).join('');

  buildPagination('students-card-pagination', data.total, studentsPage, studentsPerPage, 'loadStudents');
}

// ─── Modal Open/Close ─────────────────────────────────────────
function openStudentModal(student) {
  editingStudentId = student ? student.id : null;
  const title = document.getElementById('student-modal-title');
  if (title) title.textContent = student ? 'Edit Student' : 'Add Student';

  if (student) {
    document.getElementById('stu-name').value    = student.name || '';
    document.getElementById('stu-email').value   = student.email || '';
    document.getElementById('stu-phone').value   = student.phone || '';
    document.getElementById('stu-dob').value     = student.date_of_birth || '';
    document.getElementById('stu-dept').value    = student.department || '';
    document.getElementById('stu-semester').value = student.semester || '';
    document.getElementById('stu-enroll').value  = student.enrollment_date || '';
    document.getElementById('stu-status').value  = student.status || 'Active';
    document.getElementById('stu-address').value = student.address || '';
    document.getElementById('stu-guardian').value = student.guardian_name || '';
    document.getElementById('stu-guardian-phone').value = student.guardian_phone || '';
  } else {
    document.getElementById('student-form').reset();
    document.getElementById('stu-enroll').value = new Date().toISOString().split('T')[0];
  }

  document.getElementById('student-modal').classList.add('active');
}

function closeStudentModal() {
  document.getElementById('student-modal').classList.remove('active');
  editingStudentId = null;
}

// ─── Save Student ─────────────────────────────────────────────
async function saveStudent() {
  const name = document.getElementById('stu-name').value.trim();
  const email = document.getElementById('stu-email').value.trim();
  const dept = document.getElementById('stu-dept').value;
  const semester = document.getElementById('stu-semester').value;

  if (!name || !email || !dept || !semester) {
    toast('warning', 'Validation Error', 'Please fill all required fields');
    return;
  }

  const payload = {
    name, email,
    phone:           document.getElementById('stu-phone').value.trim(),
    date_of_birth:   document.getElementById('stu-dob').value,
    department:      dept,
    semester:        parseInt(semester),
    enrollment_date: document.getElementById('stu-enroll').value,
    status:          document.getElementById('stu-status').value,
    address:         document.getElementById('stu-address').value.trim(),
    guardian_name:   document.getElementById('stu-guardian').value.trim(),
    guardian_phone:  document.getElementById('stu-guardian-phone').value.trim(),
  };

  const btn = document.getElementById('student-save-btn');
  btn.disabled = true;
  btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Saving...';

  let result;
  if (editingStudentId) {
    result = await apiPut(`/api/students/${editingStudentId}`, payload);
  } else {
    result = await apiPost('/api/students', payload);
  }

  btn.disabled = false;
  btn.innerHTML = '<i class="fa-solid fa-check"></i> Save Student';

  if (result) {
    toast('success', editingStudentId ? 'Student Updated' : 'Student Added', `${result.name} has been ${editingStudentId ? 'updated' : 'added'} successfully`);
    closeStudentModal();
    loadStudents();
  }
}

// ─── Edit Student ─────────────────────────────────────────────
async function editStudent(id) {
  const student = await api(`/api/students/${id}`);
  if (student) openStudentModal(student);
}

// ─── Delete Student ───────────────────────────────────────────
function deleteStudent(id, name) {
  confirmDelete(`Delete student "${name}"? All their attendance and results will also be removed.`, async () => {
    const result = await apiDelete(`/api/students/${id}`);
    if (result) {
      toast('success', 'Student Deleted', `${name} has been removed`);
      loadStudents();
    }
  });
}
