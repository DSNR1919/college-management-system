/* College Management System — Courses Module */

'use strict';

let coursesPage = 1;
const coursesPerPage = 10;
let editingCourseId = null;

async function loadCourses(page) {
  if (page !== undefined) coursesPage = page;
  const search = document.getElementById('course-search')?.value || '';
  const dept   = document.getElementById('course-dept')?.value || '';
  const sem    = document.getElementById('course-sem')?.value || '';

  const params = new URLSearchParams({
    page: coursesPage, limit: coursesPerPage,
    ...(search && { search }),
    ...(dept && { department: dept }),
    ...(sem  && { semester: sem }),
  });

  const data = await api(`/api/courses?${params}`);
  if (!data) return;

  const label = document.getElementById('course-count-label');
  if (label) label.textContent = `${data.total} course${data.total !== 1 ? 's' : ''} in catalog`;

  renderCoursesTable(data);
}

function renderCoursesTable(data) {
  const tbody = document.getElementById('courses-table-body');
  if (!tbody) return;

  if (data.data.length === 0) {
    tbody.innerHTML = `<tr><td colspan="8"><div class="empty-state"><div class="empty-icon">📚</div><h3>No Courses Found</h3><p>Add your first course</p></div></td></tr>`;
    return;
  }

  const creditColors = { 1:'badge-teal', 2:'badge-teal', 3:'badge-purple', 4:'badge-grade-a', 5:'badge-grade-b' };

  tbody.innerHTML = data.data.map(c => `
    <tr>
      <td><span class="badge badge-purple">${c.course_code}</span></td>
      <td><span class="name-cell">${c.course_name}</span>${c.description ? `<div style="font-size:11px;color:var(--text-muted);margin-top:2px;">${c.description.slice(0,60)}${c.description.length>60?'...':''}</div>` : ''}</td>
      <td>${c.department}</td>
      <td><span class="badge ${creditColors[c.credits] || 'badge-purple'}">${c.credits} cr</span></td>
      <td><span class="badge badge-teal">Sem ${c.semester}</span></td>
      <td>${c.faculty_name ? `<div style="display:flex;align-items:center;gap:8px"><div class="avatar sm" style="background:${avatarColor(c.faculty_name)}">${c.faculty_name.charAt(0)}</div>${c.faculty_name}</div>` : '<span style="color:var(--text-muted)">Unassigned</span>'}</td>
      <td><span style="font-size:12px">${c.max_students}</span></td>
      <td>
        <div class="actions">
          <button class="btn btn-secondary btn-xs" onclick="editCourse(${c.id})"><i class="fa-solid fa-pen"></i></button>
          <button class="btn btn-danger btn-xs" onclick="deleteCourse(${c.id},'${c.course_name.replace(/'/g,'\\'')}')">
            <i class="fa-solid fa-trash"></i>
          </button>
        </div>
      </td>
    </tr>
  `).join('');

  buildPagination('courses-pagination', data.total, coursesPage, coursesPerPage, 'loadCourses');
}

async function loadFacultyOptions() {
  const sel = document.getElementById('crs-faculty');
  if (!sel) return;
  const data = await api('/api/faculty?limit=100');
  if (!data) return;
  const extra = data.data.map(f => `<option value="${f.id}">${f.name} (${f.department})</option>`).join('');
  sel.innerHTML = '<option value="">Select Faculty</option>' + extra;
}

function openCourseModal(course) {
  editingCourseId = course ? course.id : null;
  document.getElementById('course-modal-title').textContent = course ? 'Edit Course' : 'Add Course';

  if (course) {
    document.getElementById('crs-code').value     = course.course_code || '';
    document.getElementById('crs-name').value     = course.course_name || '';
    document.getElementById('crs-dept').value     = course.department || '';
    document.getElementById('crs-credits').value  = course.credits || 3;
    document.getElementById('crs-semester').value = course.semester || 1;
    document.getElementById('crs-faculty').value  = course.faculty_id || '';
    document.getElementById('crs-max').value      = course.max_students || 60;
    document.getElementById('crs-desc').value     = course.description || '';
  } else {
    ['crs-code','crs-name','crs-desc'].forEach(id => document.getElementById(id).value = '');
    document.getElementById('crs-dept').value    = '';
    document.getElementById('crs-credits').value = '3';
    document.getElementById('crs-semester').value = '1';
    document.getElementById('crs-faculty').value  = '';
    document.getElementById('crs-max').value      = 60;
  }

  document.getElementById('course-modal').classList.add('active');
}

function closeCourseModal() {
  document.getElementById('course-modal').classList.remove('active');
  editingCourseId = null;
}

async function saveCourse() {
  const name = document.getElementById('crs-name').value.trim();
  const dept = document.getElementById('crs-dept').value;
  const credits = document.getElementById('crs-credits').value;

  if (!name || !dept || !credits) {
    toast('warning', 'Validation Error', 'Fill required fields');
    return;
  }

  const payload = {
    course_code:  document.getElementById('crs-code').value.trim(),
    course_name:  name,
    department:   dept,
    credits:      parseInt(credits),
    semester:     parseInt(document.getElementById('crs-semester').value),
    faculty_id:   document.getElementById('crs-faculty').value || null,
    max_students: parseInt(document.getElementById('crs-max').value),
    description:  document.getElementById('crs-desc').value.trim(),
  };

  let result;
  if (editingCourseId) {
    result = await apiPut(`/api/courses/${editingCourseId}`, payload);
  } else {
    result = await apiPost('/api/courses', payload);
  }

  if (result) {
    toast('success', editingCourseId ? 'Course Updated' : 'Course Added', `${result.course_name} saved`);
    closeCourseModal();
    loadCourses();
  }
}

async function editCourse(id) {
  const course = await api(`/api/courses/${id}`);
  if (course) openCourseModal(course);
}

function deleteCourse(id, name) {
  confirmDelete(`Deactivate course "${name}"?`, async () => {
    const result = await apiDelete(`/api/courses/${id}`);
    if (result) {
      toast('success', 'Course Deactivated', name);
      loadCourses();
    }
  });
}
