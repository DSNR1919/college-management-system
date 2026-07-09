/* College Management System — Faculty Module */

'use strict';

let facultyPage = 1;
const facultyPerPage = 10;
let editingFacultyId = null;

async function loadFaculty(page) {
  if (page !== undefined) facultyPage = page;
  const search = document.getElementById('fac-search')?.value || '';
  const dept   = document.getElementById('fac-dept')?.value || '';

  const params = new URLSearchParams({
    page: facultyPage, limit: facultyPerPage,
    ...(search && { search }),
    ...(dept   && { department: dept }),
  });

  const data = await api(`/api/faculty?${params}`);
  if (!data) return;

  const label = document.getElementById('faculty-count-label');
  if (label) label.textContent = `${data.total} faculty member${data.total !== 1 ? 's' : ''} found`;

  const isCard = document.getElementById('fac-view-card')?.style.display !== 'none';
  if (isCard) renderFacultyCards(data);
  else renderFacultyTable(data);
}

function renderFacultyTable(data) {
  const tbody = document.getElementById('faculty-table-body');
  if (!tbody) return;

  if (data.data.length === 0) {
    tbody.innerHTML = `<tr><td colspan="8"><div class="empty-state"><div class="empty-icon">👩🏫</div><h3>No Faculty Found</h3><p>Add your first faculty member</p></div></td></tr>`;
    return;
  }

  tbody.innerHTML = data.data.map(f => `
    <tr>
      <td><span class="badge badge-teal">${f.faculty_id}</span></td>
      <td>
        <div style="display:flex;align-items:center;gap:10px">
          <div class="avatar sm" style="background:${avatarColor(f.name)}">${f.name.charAt(0)}</div>
          <span class="name-cell">${f.name}</span>
        </div>
      </td>
      <td>${f.department}</td>
      <td><span class="badge badge-purple">${f.designation}</span></td>
      <td style="font-size:12px;color:var(--text-muted)">${f.specialization || '—'}</td>
      <td style="font-size:12px">${f.email}</td>
      <td>${statusBadge(f.status)}</td>
      <td>
        <div class="actions">
          <button class="btn btn-secondary btn-xs" onclick="editFaculty(${f.id})"><i class="fa-solid fa-pen"></i></button>
          <button class="btn btn-danger btn-xs" onclick="deleteFaculty(${f.id},'${f.name.replace(/'/g,'\\'')}')">
            <i class="fa-solid fa-trash"></i>
          </button>
        </div>
      </td>
    </tr>
  `).join('');

  buildPagination('faculty-pagination', data.total, facultyPage, facultyPerPage, 'loadFaculty');
}

function renderFacultyCards(data) {
  const grid = document.getElementById('faculty-card-grid');
  if (!grid) return;

  if (data.data.length === 0) {
    grid.innerHTML = `<div class="empty-state"><div class="empty-icon">👩🏫</div><h3>No Faculty Found</h3></div>`;
    return;
  }

  const desgIcons = { 'Professor': '🎓', 'Associate Professor': '📚', 'Assistant Professor': '📖', 'Lecturer': '🖊️' };

  grid.innerHTML = data.data.map(f => `
    <div class="person-card">
      <div class="person-card-header">
        <div class="avatar lg" style="background:${avatarColor(f.name)}">${f.name.charAt(0)}</div>
        <div class="person-card-info">
          <h3>${f.name}</h3>
          <span>${f.faculty_id}</span>
        </div>
        ${statusBadge(f.status)}
      </div>
      <div class="person-card-meta">
        <div class="meta-item"><i class="fa-solid fa-building-columns"></i> ${f.department}</div>
        <div class="meta-item"><i class="fa-solid fa-medal"></i> ${desgIcons[f.designation] || ''} ${f.designation}</div>
        ${f.specialization ? `<div class="meta-item"><i class="fa-solid fa-flask"></i> ${f.specialization}</div>` : ''}
        <div class="meta-item"><i class="fa-solid fa-envelope"></i> ${f.email}</div>
      </div>
      <div class="person-card-actions">
        <button class="btn btn-secondary btn-sm" style="flex:1" onclick="editFaculty(${f.id})"><i class="fa-solid fa-pen"></i> Edit</button>
        <button class="btn btn-danger btn-sm" onclick="deleteFaculty(${f.id},'${f.name.replace(/'/g,'\\'')}')">
          <i class="fa-solid fa-trash"></i>
        </button>
      </div>
    </div>
  `).join('');

  buildPagination('faculty-card-pagination', data.total, facultyPage, facultyPerPage, 'loadFaculty');
}

function openFacultyModal(faculty) {
  editingFacultyId = faculty ? faculty.id : null;
  document.getElementById('fac-modal-title').textContent = faculty ? 'Edit Faculty' : 'Add Faculty';

  if (faculty) {
    document.getElementById('fac-name').value       = faculty.name || '';
    document.getElementById('fac-email').value      = faculty.email || '';
    document.getElementById('fac-phone').value      = faculty.phone || '';
    document.getElementById('fac-dept-modal').value = faculty.department || '';
    document.getElementById('fac-designation').value = faculty.designation || '';
    document.getElementById('fac-spec').value       = faculty.specialization || '';
    document.getElementById('fac-qual').value       = faculty.qualification || '';
    document.getElementById('fac-joining').value    = faculty.joining_date || '';
    document.getElementById('fac-status').value     = faculty.status || 'Active';
  } else {
    ['fac-name','fac-email','fac-phone','fac-dept-modal','fac-designation','fac-spec','fac-qual','fac-joining'].forEach(id => {
      document.getElementById(id).value = '';
    });
    document.getElementById('fac-status').value = 'Active';
    document.getElementById('fac-joining').value = new Date().toISOString().split('T')[0];
  }

  document.getElementById('faculty-modal').classList.add('active');
}

function closeFacultyModal() {
  document.getElementById('faculty-modal').classList.remove('active');
  editingFacultyId = null;
}

async function saveFaculty() {
  const name = document.getElementById('fac-name').value.trim();
  const email = document.getElementById('fac-email').value.trim();
  const dept  = document.getElementById('fac-dept-modal').value;
  const desg  = document.getElementById('fac-designation').value;

  if (!name || !email || !dept || !desg) {
    toast('warning', 'Validation Error', 'Please fill all required fields');
    return;
  }

  const payload = {
    name, email,
    phone:          document.getElementById('fac-phone').value.trim(),
    department:     dept,
    designation:    desg,
    specialization: document.getElementById('fac-spec').value.trim(),
    qualification:  document.getElementById('fac-qual').value.trim(),
    joining_date:   document.getElementById('fac-joining').value,
    status:         document.getElementById('fac-status').value,
  };

  let result;
  if (editingFacultyId) {
    result = await apiPut(`/api/faculty/${editingFacultyId}`, payload);
  } else {
    result = await apiPost('/api/faculty', payload);
  }

  if (result) {
    toast('success', editingFacultyId ? 'Faculty Updated' : 'Faculty Added', `${result.name} saved successfully`);
    closeFacultyModal();
    loadFaculty();
  }
}

async function editFaculty(id) {
  const faculty = await api(`/api/faculty/${id}`);
  if (faculty) openFacultyModal(faculty);
}

function deleteFaculty(id, name) {
  confirmDelete(`Delete faculty member "${name}"?`, async () => {
    const result = await apiDelete(`/api/faculty/${id}`);
    if (result) {
      toast('success', 'Faculty Deleted', `${name} removed`);
      loadFaculty();
    }
  });
}
