"""
College Management System — Flask REST API
"""

from flask import Flask, request, jsonify, render_template, abort, session, redirect, url_for, g
from flask_cors import CORS
from werkzeug.security import generate_password_hash, check_password_hash
import sqlite3
import os
from datetime import date
from database import get_db, init_db

app = Flask(__name__)
CORS(app)
app.config['DATABASE'] = 'college.db'
app.secret_key = 'super-secret-key-change-this-in-production'


# ─── Helpers ──────────────────────────────────────────────────────────────────

def row_to_dict(row):
    return dict(row) if row else None


def rows_to_list(rows):
    return [dict(r) for r in rows]


def compute_grade(marks, max_marks=100):
    pct = (marks / max_marks) * 100
    if pct >= 90: return 'A+', 10.0
    if pct >= 80: return 'A',  9.0
    if pct >= 70: return 'B+', 8.0
    if pct >= 60: return 'B',  7.0
    if pct >= 50: return 'C',  6.0
    if pct >= 40: return 'D',  5.0
    return 'F', 0.0


# ─── Auth Middleware ──────────────────────────────────────────────────────────

@app.before_request
def check_auth():
    # Allow login, register and static files to be accessed without login
    if request.path.startswith('/static') or request.path in ['/login', '/register', '/api/auth/login', '/api/auth/register']:
        return
    
    if 'user_id' not in session:
        # If it's an API request, return 401 Unauthorized
        if request.path.startswith('/api/'):
            return jsonify({'error': 'Unauthorized'}), 401
        # Otherwise redirect to login page
        return redirect(url_for('login_page'))


# ─── Frontend Routes ───────────────────────────────────────────────────────────

@app.route('/')
def dashboard():
    return render_template('dashboard.html')

@app.route('/login')
def login_page():
    if 'user_id' in session:
        return redirect(url_for('dashboard'))
    return render_template('login.html')

@app.route('/register')
def register_page():
    if 'user_id' in session:
        return redirect(url_for('dashboard'))
    return render_template('register.html')

@app.route('/students')
def students_page():
    return render_template('students.html')

@app.route('/faculty')
def faculty_page():
    return render_template('faculty.html')

@app.route('/courses')
def courses_page():
    return render_template('courses.html')

@app.route('/attendance')
def attendance_page():
    return render_template('attendance.html')

@app.route('/results')
def results_page():
    return render_template('results.html')


# ─── Authentication APIs ───────────────────────────────────────────────────────

@app.route('/api/auth/register', methods=['POST'])
def api_register():
    data = request.get_json()
    username = data.get('username')
    email = data.get('email')
    password = data.get('password')
    role = data.get('role', 'Admin')
    
    if not username or not email or not password:
        return jsonify({'error': 'All fields are required'}), 400
        
    conn = get_db()
    try:
        # Check if username or email already exists
        existing = conn.execute("SELECT id FROM users WHERE username=? OR email=?", (username, email)).fetchone()
        if existing:
            return jsonify({'error': 'Username or Email already registered'}), 409
            
        hashed_pw = generate_password_hash(password)
        conn.execute(
            "INSERT INTO users (username, email, password_hash, role) VALUES (?, ?, ?, ?)",
            (username, email, hashed_pw, role)
        )
        conn.commit()
        return jsonify({'message': 'Registration successful'}), 201
    except Exception as e:
        return jsonify({'error': str(e)}), 500
    finally:
        conn.close()

@app.route('/api/auth/login', methods=['POST'])
def api_login():
    data = request.get_json()
    username_or_email = data.get('username')
    password = data.get('password')
    
    if not username_or_email or not password:
        return jsonify({'error': 'Username/Email and Password are required'}), 400
        
    conn = get_db()
    try:
        user = conn.execute(
            "SELECT * FROM users WHERE username=? OR email=?",
            (username_or_email, username_or_email)
        ).fetchone()
        
        if not user or not check_password_hash(user['password_hash'], password):
            return jsonify({'error': 'Invalid credentials'}), 401
            
        session.clear()
        session['user_id'] = user['id']
        session['username'] = user['username']
        session['role'] = user['role']
        
        return jsonify({
            'message': 'Login successful',
            'user': {
                'id': user['id'],
                'username': user['username'],
                'email': user['email'],
                'role': user['role']
            }
        })
    finally:
        conn.close()

@app.route('/api/auth/logout', methods=['POST'])
def api_logout():
    session.clear()
    return jsonify({'message': 'Logged out successfully'})

@app.route('/api/auth/me', methods=['GET'])
def api_me():
    if 'user_id' not in session:
        return jsonify({'error': 'Not logged in'}), 401
        
    return jsonify({
        'user': {
            'id': session['user_id'],
            'username': session['username'],
            'role': session['role']
        }
    })



# ─── Dashboard API ─────────────────────────────────────────────────────────────

@app.route('/api/dashboard', methods=['GET'])
def get_dashboard():
    conn = get_db()
    try:
        stats = {}

        # Totals
        stats['total_students'] = conn.execute("SELECT COUNT(*) FROM students WHERE status='Active'").fetchone()[0]
        stats['total_faculty']  = conn.execute("SELECT COUNT(*) FROM faculty WHERE status='Active'").fetchone()[0]
        stats['total_courses']  = conn.execute("SELECT COUNT(*) FROM courses WHERE status='Active'").fetchone()[0]

        # Attendance rate
        att = conn.execute("""
            SELECT 
                SUM(CASE WHEN status='Present' THEN 1 ELSE 0 END) as present,
                COUNT(*) as total
            FROM attendance
        """).fetchone()
        stats['attendance_rate'] = round((att['present'] / att['total']) * 100, 1) if att['total'] > 0 else 0

        # Dept distribution
        dept_dist = conn.execute("""
            SELECT department, COUNT(*) as count FROM students GROUP BY department ORDER BY count DESC
        """).fetchall()
        stats['department_distribution'] = rows_to_list(dept_dist)

        # Semester distribution
        sem_dist = conn.execute("""
            SELECT semester, COUNT(*) as count FROM students GROUP BY semester ORDER BY semester
        """).fetchall()
        stats['semester_distribution'] = rows_to_list(sem_dist)

        # Recent students
        recent_students = conn.execute("""
            SELECT id, name, department, semester, status, enrollment_date
            FROM students ORDER BY created_at DESC LIMIT 5
        """).fetchall()
        stats['recent_students'] = rows_to_list(recent_students)

        # Top courses by enrollment
        top_courses = conn.execute("""
            SELECT c.course_name, c.department, COUNT(DISTINCT a.student_id) as enrolled
            FROM courses c
            LEFT JOIN attendance a ON a.course_id = c.id
            GROUP BY c.id ORDER BY enrolled DESC LIMIT 5
        """).fetchall()
        stats['top_courses'] = rows_to_list(top_courses)

        # Grade distribution
        grade_dist = conn.execute("""
            SELECT grade, COUNT(*) as count FROM results GROUP BY grade ORDER BY grade
        """).fetchall()
        stats['grade_distribution'] = rows_to_list(grade_dist)

        return jsonify(stats)
    finally:
        conn.close()


# ─── Students API ──────────────────────────────────────────────────────────────

@app.route('/api/students', methods=['GET'])
def get_students():
    conn = get_db()
    try:
        dept   = request.args.get('department', '')
        sem    = request.args.get('semester', '')
        status = request.args.get('status', '')
        search = request.args.get('search', '')
        page   = int(request.args.get('page', 1))
        limit  = int(request.args.get('limit', 20))
        offset = (page - 1) * limit

        query  = "SELECT * FROM students WHERE 1=1"
        params = []
        if dept:   query += " AND department=?";  params.append(dept)
        if sem:    query += " AND semester=?";     params.append(int(sem))
        if status: query += " AND status=?";       params.append(status)
        if search: query += " AND (name LIKE ? OR student_id LIKE ? OR email LIKE ?)"; params += [f'%{search}%']*3

        count_row = conn.execute(f"SELECT COUNT(*) FROM ({query})", params).fetchone()[0]
        rows = conn.execute(f"{query} ORDER BY name LIMIT ? OFFSET ?", params + [limit, offset]).fetchall()

        return jsonify({'data': rows_to_list(rows), 'total': count_row, 'page': page, 'limit': limit})
    finally:
        conn.close()


@app.route('/api/students/<int:sid>', methods=['GET'])
def get_student(sid):
    conn = get_db()
    try:
        student = conn.execute("SELECT * FROM students WHERE id=?", (sid,)).fetchone()
        if not student:
            abort(404, description="Student not found")
        return jsonify(row_to_dict(student))
    finally:
        conn.close()


@app.route('/api/students', methods=['POST'])
def create_student():
    data = request.get_json()
    required = ['name', 'email', 'department', 'semester']
    for field in required:
        if not data.get(field):
            return jsonify({'error': f'Field "{field}" is required'}), 400

    conn = get_db()
    try:
        # Generate student ID
        count = conn.execute("SELECT COUNT(*) FROM students").fetchone()[0]
        student_id = f"STU{count+1:04d}"

        conn.execute("""
            INSERT INTO students (student_id, name, email, phone, department, semester,
                                  enrollment_date, date_of_birth, address, guardian_name,
                                  guardian_phone, status)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """, (
            student_id,
            data.get('name'), data.get('email'), data.get('phone'),
            data.get('department'), data.get('semester'),
            data.get('enrollment_date', str(date.today())),
            data.get('date_of_birth'), data.get('address'),
            data.get('guardian_name'), data.get('guardian_phone'),
            data.get('status', 'Active')
        ))
        conn.commit()
        new_id = conn.execute("SELECT last_insert_rowid()").fetchone()[0]
        student = conn.execute("SELECT * FROM students WHERE id=?", (new_id,)).fetchone()
        return jsonify(row_to_dict(student)), 201
    except sqlite3.IntegrityError as e:
        return jsonify({'error': str(e)}), 409
    finally:
        conn.close()


@app.route('/api/students/<int:sid>', methods=['PUT'])
def update_student(sid):
    data = request.get_json()
    conn = get_db()
    try:
        student = conn.execute("SELECT * FROM students WHERE id=?", (sid,)).fetchone()
        if not student:
            abort(404, description="Student not found")
        conn.execute("""
            UPDATE students SET name=?, email=?, phone=?, department=?, semester=?,
                                date_of_birth=?, address=?, guardian_name=?, guardian_phone=?,
                                status=?, updated_at=CURRENT_TIMESTAMP
            WHERE id=?
        """, (
            data.get('name', student['name']),
            data.get('email', student['email']),
            data.get('phone', student['phone']),
            data.get('department', student['department']),
            data.get('semester', student['semester']),
            data.get('date_of_birth', student['date_of_birth']),
            data.get('address', student['address']),
            data.get('guardian_name', student['guardian_name']),
            data.get('guardian_phone', student['guardian_phone']),
            data.get('status', student['status']),
            sid
        ))
        conn.commit()
        updated = conn.execute("SELECT * FROM students WHERE id=?", (sid,)).fetchone()
        return jsonify(row_to_dict(updated))
    finally:
        conn.close()


@app.route('/api/students/<int:sid>', methods=['DELETE'])
def delete_student(sid):
    conn = get_db()
    try:
        student = conn.execute("SELECT * FROM students WHERE id=?", (sid,)).fetchone()
        if not student:
            abort(404, description="Student not found")
        conn.execute("DELETE FROM students WHERE id=?", (sid,))
        conn.commit()
        return jsonify({'message': 'Student deleted successfully'})
    finally:
        conn.close()


# ─── Faculty API ───────────────────────────────────────────────────────────────

@app.route('/api/faculty', methods=['GET'])
def get_faculty():
    conn = get_db()
    try:
        dept   = request.args.get('department', '')
        search = request.args.get('search', '')
        page   = int(request.args.get('page', 1))
        limit  = int(request.args.get('limit', 20))
        offset = (page - 1) * limit

        query  = "SELECT * FROM faculty WHERE 1=1"
        params = []
        if dept:   query += " AND department=?"; params.append(dept)
        if search: query += " AND (name LIKE ? OR faculty_id LIKE ? OR email LIKE ?)"; params += [f'%{search}%']*3

        count_row = conn.execute(f"SELECT COUNT(*) FROM ({query})", params).fetchone()[0]
        rows = conn.execute(f"{query} ORDER BY name LIMIT ? OFFSET ?", params + [limit, offset]).fetchall()
        return jsonify({'data': rows_to_list(rows), 'total': count_row, 'page': page, 'limit': limit})
    finally:
        conn.close()


@app.route('/api/faculty/<int:fid>', methods=['GET'])
def get_faculty_member(fid):
    conn = get_db()
    try:
        member = conn.execute("SELECT * FROM faculty WHERE id=?", (fid,)).fetchone()
        if not member:
            abort(404, description="Faculty member not found")
        return jsonify(row_to_dict(member))
    finally:
        conn.close()


@app.route('/api/faculty', methods=['POST'])
def create_faculty():
    data = request.get_json()
    required = ['name', 'email', 'department', 'designation']
    for field in required:
        if not data.get(field):
            return jsonify({'error': f'Field "{field}" is required'}), 400

    conn = get_db()
    try:
        count = conn.execute("SELECT COUNT(*) FROM faculty").fetchone()[0]
        faculty_id = f"FAC{count+1:03d}"

        conn.execute("""
            INSERT INTO faculty (faculty_id, name, email, phone, department, designation,
                                 specialization, qualification, joining_date, status)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """, (
            faculty_id, data.get('name'), data.get('email'), data.get('phone'),
            data.get('department'), data.get('designation'),
            data.get('specialization'), data.get('qualification'),
            data.get('joining_date', str(date.today())),
            data.get('status', 'Active')
        ))
        conn.commit()
        new_id = conn.execute("SELECT last_insert_rowid()").fetchone()[0]
        member = conn.execute("SELECT * FROM faculty WHERE id=?", (new_id,)).fetchone()
        return jsonify(row_to_dict(member)), 201
    except sqlite3.IntegrityError as e:
        return jsonify({'error': str(e)}), 409
    finally:
        conn.close()


@app.route('/api/faculty/<int:fid>', methods=['PUT'])
def update_faculty(fid):
    data = request.get_json()
    conn = get_db()
    try:
        member = conn.execute("SELECT * FROM faculty WHERE id=?", (fid,)).fetchone()
        if not member:
            abort(404, description="Faculty member not found")
        conn.execute("""
            UPDATE faculty SET name=?, email=?, phone=?, department=?, designation=?,
                               specialization=?, qualification=?, status=?, updated_at=CURRENT_TIMESTAMP
            WHERE id=?
        """, (
            data.get('name', member['name']),
            data.get('email', member['email']),
            data.get('phone', member['phone']),
            data.get('department', member['department']),
            data.get('designation', member['designation']),
            data.get('specialization', member['specialization']),
            data.get('qualification', member['qualification']),
            data.get('status', member['status']),
            fid
        ))
        conn.commit()
        updated = conn.execute("SELECT * FROM faculty WHERE id=?", (fid,)).fetchone()
        return jsonify(row_to_dict(updated))
    finally:
        conn.close()


@app.route('/api/faculty/<int:fid>', methods=['DELETE'])
def delete_faculty(fid):
    conn = get_db()
    try:
        member = conn.execute("SELECT * FROM faculty WHERE id=?", (fid,)).fetchone()
        if not member:
            abort(404, description="Faculty member not found")
        conn.execute("DELETE FROM faculty WHERE id=?", (fid,))
        conn.commit()
        return jsonify({'message': 'Faculty member deleted successfully'})
    finally:
        conn.close()


# ─── Courses API ───────────────────────────────────────────────────────────────

@app.route('/api/courses', methods=['GET'])
def get_courses():
    conn = get_db()
    try:
        dept   = request.args.get('department', '')
        sem    = request.args.get('semester', '')
        search = request.args.get('search', '')
        page   = int(request.args.get('page', 1))
        limit  = int(request.args.get('limit', 20))
        offset = (page - 1) * limit

        query = """
            SELECT c.*, f.name as faculty_name
            FROM courses c
            LEFT JOIN faculty f ON c.faculty_id = f.id
            WHERE c.status='Active'
        """
        params = []
        if dept:   query += " AND c.department=?"; params.append(dept)
        if sem:    query += " AND c.semester=?";   params.append(int(sem))
        if search: query += " AND (c.course_name LIKE ? OR c.course_code LIKE ?)"; params += [f'%{search}%']*2

        count_row = conn.execute(f"SELECT COUNT(*) FROM ({query})", params).fetchone()[0]
        rows = conn.execute(f"{query} ORDER BY c.course_code LIMIT ? OFFSET ?", params + [limit, offset]).fetchall()
        return jsonify({'data': rows_to_list(rows), 'total': count_row, 'page': page, 'limit': limit})
    finally:
        conn.close()


@app.route('/api/courses/<int:cid>', methods=['GET'])
def get_course(cid):
    conn = get_db()
    try:
        course = conn.execute("""
            SELECT c.*, f.name as faculty_name
            FROM courses c LEFT JOIN faculty f ON c.faculty_id = f.id
            WHERE c.id=?
        """, (cid,)).fetchone()
        if not course:
            abort(404, description="Course not found")
        return jsonify(row_to_dict(course))
    finally:
        conn.close()


@app.route('/api/courses', methods=['POST'])
def create_course():
    data = request.get_json()
    required = ['course_name', 'department', 'credits']
    for field in required:
        if not data.get(field):
            return jsonify({'error': f'Field "{field}" is required'}), 400

    conn = get_db()
    try:
        count = conn.execute("SELECT COUNT(*) FROM courses").fetchone()[0]
        dept_code = ''.join([w[0] for w in data['department'].split()[:2]]).upper()
        course_code = data.get('course_code', f'{dept_code}{count+1:03d}')

        conn.execute("""
            INSERT INTO courses (course_code, course_name, department, credits, semester, faculty_id, description, max_students)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        """, (
            course_code, data.get('course_name'), data.get('department'),
            data.get('credits', 3), data.get('semester', 1),
            data.get('faculty_id'), data.get('description'), data.get('max_students', 60)
        ))
        conn.commit()
        new_id = conn.execute("SELECT last_insert_rowid()").fetchone()[0]
        course = conn.execute("SELECT c.*, f.name as faculty_name FROM courses c LEFT JOIN faculty f ON c.faculty_id=f.id WHERE c.id=?", (new_id,)).fetchone()
        return jsonify(row_to_dict(course)), 201
    except sqlite3.IntegrityError as e:
        return jsonify({'error': str(e)}), 409
    finally:
        conn.close()


@app.route('/api/courses/<int:cid>', methods=['PUT'])
def update_course(cid):
    data = request.get_json()
    conn = get_db()
    try:
        course = conn.execute("SELECT * FROM courses WHERE id=?", (cid,)).fetchone()
        if not course:
            abort(404, description="Course not found")
        conn.execute("""
            UPDATE courses SET course_name=?, department=?, credits=?, semester=?,
                               faculty_id=?, description=?, max_students=?, status=?
            WHERE id=?
        """, (
            data.get('course_name', course['course_name']),
            data.get('department', course['department']),
            data.get('credits', course['credits']),
            data.get('semester', course['semester']),
            data.get('faculty_id', course['faculty_id']),
            data.get('description', course['description']),
            data.get('max_students', course['max_students']),
            data.get('status', course['status']),
            cid
        ))
        conn.commit()
        updated = conn.execute("SELECT c.*, f.name as faculty_name FROM courses c LEFT JOIN faculty f ON c.faculty_id=f.id WHERE c.id=?", (cid,)).fetchone()
        return jsonify(row_to_dict(updated))
    finally:
        conn.close()


@app.route('/api/courses/<int:cid>', methods=['DELETE'])
def delete_course(cid):
    conn = get_db()
    try:
        course = conn.execute("SELECT * FROM courses WHERE id=?", (cid,)).fetchone()
        if not course:
            abort(404, description="Course not found")
        conn.execute("UPDATE courses SET status='Inactive' WHERE id=?", (cid,))
        conn.commit()
        return jsonify({'message': 'Course deactivated successfully'})
    finally:
        conn.close()


# ─── Attendance API ─────────────────────────────────────────────────────────────

@app.route('/api/attendance', methods=['GET'])
def get_attendance():
    conn = get_db()
    try:
        student_id = request.args.get('student_id', '')
        course_id  = request.args.get('course_id', '')
        date_from  = request.args.get('date_from', '')
        date_to    = request.args.get('date_to', str(date.today()))
        page   = int(request.args.get('page', 1))
        limit  = int(request.args.get('limit', 50))
        offset = (page - 1) * limit

        query = """
            SELECT a.*, s.name as student_name, s.student_id as student_code,
                   c.course_name, c.course_code
            FROM attendance a
            JOIN students s ON a.student_id = s.id
            JOIN courses c ON a.course_id = c.id
            WHERE 1=1
        """
        params = []
        if student_id: query += " AND a.student_id=?"; params.append(int(student_id))
        if course_id:  query += " AND a.course_id=?";  params.append(int(course_id))
        if date_from:  query += " AND a.date>=?";       params.append(date_from)
        if date_to:    query += " AND a.date<=?";       params.append(date_to)

        count_row = conn.execute(f"SELECT COUNT(*) FROM ({query})", params).fetchone()[0]
        rows = conn.execute(f"{query} ORDER BY a.date DESC LIMIT ? OFFSET ?", params + [limit, offset]).fetchall()
        return jsonify({'data': rows_to_list(rows), 'total': count_row, 'page': page, 'limit': limit})
    finally:
        conn.close()


@app.route('/api/attendance', methods=['POST'])
def record_attendance():
    data = request.get_json()
    conn = get_db()
    try:
        # Support batch recording: list of records OR single record
        records = data if isinstance(data, list) else [data]
        inserted, updated = 0, 0
        for rec in records:
            existing = conn.execute(
                "SELECT id FROM attendance WHERE student_id=? AND course_id=? AND date=?",
                (rec['student_id'], rec['course_id'], rec.get('date', str(date.today())))
            ).fetchone()
            if existing:
                conn.execute(
                    "UPDATE attendance SET status=?, remarks=? WHERE id=?",
                    (rec.get('status', 'Present'), rec.get('remarks'), existing['id'])
                )
                updated += 1
            else:
                conn.execute(
                    "INSERT INTO attendance (student_id, course_id, date, status, remarks) VALUES (?, ?, ?, ?, ?)",
                    (rec['student_id'], rec['course_id'], rec.get('date', str(date.today())),
                     rec.get('status', 'Present'), rec.get('remarks'))
                )
                inserted += 1
        conn.commit()
        return jsonify({'message': f'{inserted} inserted, {updated} updated'}), 201
    finally:
        conn.close()


@app.route('/api/attendance/summary', methods=['GET'])
def attendance_summary():
    conn = get_db()
    try:
        course_id  = request.args.get('course_id', '')
        student_id = request.args.get('student_id', '')

        query = """
            SELECT s.id, s.name, s.student_id as student_code, s.department,
                   c.course_name, c.course_code,
                   COUNT(*) as total_classes,
                   SUM(CASE WHEN a.status='Present' THEN 1 ELSE 0 END) as present,
                   SUM(CASE WHEN a.status='Absent'  THEN 1 ELSE 0 END) as absent,
                   SUM(CASE WHEN a.status='Late'    THEN 1 ELSE 0 END) as late,
                   ROUND(SUM(CASE WHEN a.status='Present' THEN 1 ELSE 0 END) * 100.0 / COUNT(*), 1) as attendance_pct
            FROM attendance a
            JOIN students s ON a.student_id = s.id
            JOIN courses c ON a.course_id = c.id
            WHERE 1=1
        """
        params = []
        if course_id:  query += " AND a.course_id=?";  params.append(int(course_id))
        if student_id: query += " AND a.student_id=?"; params.append(int(student_id))
        query += " GROUP BY a.student_id, a.course_id ORDER BY s.name"

        rows = conn.execute(query, params).fetchall()
        return jsonify({'data': rows_to_list(rows)})
    finally:
        conn.close()


# ─── Results API ───────────────────────────────────────────────────────────────

@app.route('/api/results', methods=['GET'])
def get_results():
    conn = get_db()
    try:
        student_id = request.args.get('student_id', '')
        course_id  = request.args.get('course_id', '')
        semester   = request.args.get('semester', '')
        exam_type  = request.args.get('exam_type', '')
        page   = int(request.args.get('page', 1))
        limit  = int(request.args.get('limit', 20))
        offset = (page - 1) * limit

        query = """
            SELECT r.*, s.name as student_name, s.student_id as student_code,
                   c.course_name, c.course_code
            FROM results r
            JOIN students s ON r.student_id = s.id
            JOIN courses c ON r.course_id = c.id
            WHERE 1=1
        """
        params = []
        if student_id: query += " AND r.student_id=?"; params.append(int(student_id))
        if course_id:  query += " AND r.course_id=?";  params.append(int(course_id))
        if semester:   query += " AND r.semester=?";   params.append(int(semester))
        if exam_type:  query += " AND r.exam_type=?";  params.append(exam_type)

        count_row = conn.execute(f"SELECT COUNT(*) FROM ({query})", params).fetchone()[0]
        rows = conn.execute(f"{query} ORDER BY s.name LIMIT ? OFFSET ?", params + [limit, offset]).fetchall()
        return jsonify({'data': rows_to_list(rows), 'total': count_row, 'page': page, 'limit': limit})
    finally:
        conn.close()


@app.route('/api/results', methods=['POST'])
def create_result():
    data = request.get_json()
    required = ['student_id', 'course_id', 'marks', 'semester', 'exam_type']
    for field in required:
        if data.get(field) is None:
            return jsonify({'error': f'Field "{field}" is required'}), 400

    marks     = float(data['marks'])
    max_marks = float(data.get('max_marks', 100))
    grade, gp = compute_grade(marks, max_marks)

    conn = get_db()
    try:
        existing = conn.execute(
            "SELECT id FROM results WHERE student_id=? AND course_id=? AND exam_type=? AND semester=?",
            (data['student_id'], data['course_id'], data['exam_type'], data['semester'])
        ).fetchone()
        if existing:
            conn.execute("""
                UPDATE results SET marks=?, max_marks=?, grade=?, grade_points=?, remarks=?,
                                   updated_at=CURRENT_TIMESTAMP WHERE id=?
            """, (marks, max_marks, grade, gp, data.get('remarks'), existing['id']))
            conn.commit()
            result = conn.execute("SELECT r.*, s.name as student_name, c.course_name FROM results r JOIN students s ON r.student_id=s.id JOIN courses c ON r.course_id=c.id WHERE r.id=?", (existing['id'],)).fetchone()
        else:
            conn.execute("""
                INSERT INTO results (student_id, course_id, marks, max_marks, grade, grade_points, semester, exam_type, remarks)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            """, (data['student_id'], data['course_id'], marks, max_marks, grade, gp,
                  data['semester'], data['exam_type'], data.get('remarks')))
            conn.commit()
            new_id = conn.execute("SELECT last_insert_rowid()").fetchone()[0]
            result = conn.execute("SELECT r.*, s.name as student_name, c.course_name FROM results r JOIN students s ON r.student_id=s.id JOIN courses c ON r.course_id=c.id WHERE r.id=?", (new_id,)).fetchone()
        return jsonify(row_to_dict(result)), 201
    finally:
        conn.close()


@app.route('/api/results/gpa', methods=['GET'])
def get_gpa():
    conn = get_db()
    try:
        student_id = request.args.get('student_id', '')
        semester   = request.args.get('semester', '')

        query = """
            SELECT s.id, s.name, s.student_id as student_code, s.department,
                   r.semester,
                   ROUND(AVG(r.grade_points), 2) as gpa,
                   COUNT(*) as subjects
            FROM results r
            JOIN students s ON r.student_id = s.id
            WHERE r.exam_type='Final'
        """
        params = []
        if student_id: query += " AND r.student_id=?"; params.append(int(student_id))
        if semester:   query += " AND r.semester=?";   params.append(int(semester))
        query += " GROUP BY r.student_id, r.semester ORDER BY s.name, r.semester"

        rows = conn.execute(query, params).fetchall()
        return jsonify({'data': rows_to_list(rows)})
    finally:
        conn.close()


# ─── Utility APIs ──────────────────────────────────────────────────────────────

@app.route('/api/departments', methods=['GET'])
def get_departments():
    return jsonify(['Computer Science', 'Electronics', 'Mechanical', 'Civil', 'Business Administration'])


@app.errorhandler(404)
def not_found(e):
    return jsonify({'error': str(e)}), 404

@app.errorhandler(500)
def server_error(e):
    return jsonify({'error': 'Internal server error'}), 500


# ─── Startup ───────────────────────────────────────────────────────────────────

if __name__ == '__main__':
    init_db()
    print("College Management System running on http://localhost:5000")
    app.run(debug=True, port=5000, host='0.0.0.0')
