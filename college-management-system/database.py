"""
College Management System — Database Setup & Seed Data
"""

import sqlite3
import os
from datetime import date, timedelta
import random
from werkzeug.security import generate_password_hash

DATABASE = 'college.db'
SCHEMA_FILE = 'schema.sql'


def get_db():
    """Get a database connection with row_factory."""
    conn = sqlite3.connect(DATABASE)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON")
    return conn


def init_db():
    """Initialize database from schema and seed with demo data."""
    db_exists = os.path.exists(DATABASE)
    conn = get_db()
    
    with open(SCHEMA_FILE, 'r') as f:
        conn.executescript(f.read())
    conn.commit()

    if not db_exists:
        seed_data(conn)
    else:
        # Check if tables are empty and seed if so
        cursor = conn.execute("SELECT COUNT(*) FROM students")
        if cursor.fetchone()[0] == 0:
            seed_data(conn)

    conn.close()
    print("Database initialized successfully.")


def seed_data(conn):
    """Insert realistic demo data into all tables."""
    print("Seeding demo data...")
    departments = ['Computer Science', 'Electronics', 'Mechanical', 'Civil', 'Business Administration']
    designations = ['Professor', 'Associate Professor', 'Assistant Professor', 'Lecturer']
    
    # --- Seed Faculty ---
    faculty_data = [
        ('FAC001', 'Dr. Arjun Sharma', 'arjun.sharma@college.edu', '9876543210', 'Computer Science', 'Professor', 'Machine Learning', 'Ph.D. IIT Delhi', '2015-06-01'),
        ('FAC002', 'Prof. Priya Nair', 'priya.nair@college.edu', '9876543211', 'Computer Science', 'Associate Professor', 'Data Structures', 'M.Tech NIT', '2017-08-01'),
        ('FAC003', 'Dr. Vikram Patel', 'vikram.patel@college.edu', '9876543212', 'Electronics', 'Professor', 'VLSI Design', 'Ph.D. IIT Bombay', '2013-07-01'),
        ('FAC004', 'Prof. Sunita Reddy', 'sunita.reddy@college.edu', '9876543213', 'Electronics', 'Assistant Professor', 'Signal Processing', 'M.Tech BITS', '2019-01-15'),
        ('FAC005', 'Dr. Rahul Mehta', 'rahul.mehta@college.edu', '9876543214', 'Mechanical', 'Professor', 'Thermodynamics', 'Ph.D. IIT Madras', '2011-03-01'),
        ('FAC006', 'Prof. Anita Singh', 'anita.singh@college.edu', '9876543215', 'Civil', 'Associate Professor', 'Structural Engineering', 'M.Tech MNIT', '2016-09-01'),
        ('FAC007', 'Dr. Kiran Kumar', 'kiran.kumar@college.edu', '9876543216', 'Business Administration', 'Professor', 'Marketing Management', 'Ph.D. IIM', '2012-06-01'),
        ('FAC008', 'Prof. Deepa Iyer', 'deepa.iyer@college.edu', '9876543217', 'Computer Science', 'Lecturer', 'Web Technologies', 'MCA', '2021-07-01'),
    ]
    conn.executemany(
        """INSERT OR IGNORE INTO faculty (faculty_id, name, email, phone, department, designation, specialization, qualification, joining_date)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)""",
        faculty_data
    )
    conn.commit()

    # --- Seed Courses ---
    courses_data = [
        ('CS101', 'Introduction to Programming', 'Computer Science', 4, 1, 1, 'Fundamentals of programming using Python'),
        ('CS201', 'Data Structures & Algorithms', 'Computer Science', 4, 2, 2, 'Core data structures and algorithm analysis'),
        ('CS301', 'Database Management Systems', 'Computer Science', 3, 3, 1, 'Relational databases and SQL'),
        ('CS401', 'Machine Learning', 'Computer Science', 4, 4, 1, 'Supervised and unsupervised learning techniques'),
        ('CS501', 'Web Development', 'Computer Science', 3, 5, 8, 'Full stack web application development'),
        ('EC101', 'Circuit Theory', 'Electronics', 4, 1, 3, 'Fundamental circuit analysis'),
        ('EC201', 'VLSI Design', 'Electronics', 4, 3, 3, 'Very Large Scale Integration design'),
        ('EC301', 'Signal Processing', 'Electronics', 3, 4, 4, 'Digital and analog signal processing'),
        ('ME101', 'Engineering Mechanics', 'Mechanical', 4, 1, 5, 'Statics and dynamics'),
        ('ME201', 'Thermodynamics', 'Mechanical', 4, 2, 5, 'Laws of thermodynamics and applications'),
        ('CE101', 'Structural Analysis', 'Civil', 4, 1, 6, 'Analysis of structural systems'),
        ('BA101', 'Principles of Management', 'Business Administration', 3, 1, 7, 'Fundamentals of business management'),
        ('BA201', 'Marketing Management', 'Business Administration', 3, 2, 7, 'Marketing strategies and consumer behavior'),
    ]
    conn.executemany(
        """INSERT OR IGNORE INTO courses (course_code, course_name, department, credits, semester, faculty_id, description)
           VALUES (?, ?, ?, ?, ?, ?, ?)""",
        courses_data
    )
    conn.commit()

    # --- Seed Students ---
    first_names = ['Aarav', 'Aditi', 'Aryan', 'Ananya', 'Bhavesh', 'Chandni', 'Dev', 'Divya',
                   'Farhan', 'Gauri', 'Harsh', 'Ishita', 'Jai', 'Kavya', 'Lakshmi', 'Manav',
                   'Neha', 'Om', 'Pooja', 'Rahul', 'Riya', 'Sanjay', 'Shreya', 'Tanvi',
                   'Uday', 'Vibha', 'Yash', 'Zara', 'Rohan', 'Meera']
    last_names  = ['Agarwal', 'Bhat', 'Chaudhary', 'Das', 'Gandhi', 'Gupta', 'Iyer', 'Jain',
                   'Kapoor', 'Kumar', 'Mehta', 'Mishra', 'Nair', 'Patel', 'Rao', 'Sharma',
                   'Singh', 'Verma', 'Yadav', 'Joshi']

    students_data = []
    used_emails = set()
    for i in range(1, 51):
        fn = random.choice(first_names)
        ln = random.choice(last_names)
        email_base = f"{fn.lower()}.{ln.lower()}{i}"
        email = f"{email_base}@student.college.edu"
        dept = random.choice(departments)
        sem = random.randint(1, 6)
        enroll_year = 2022 + (sem // 2)
        students_data.append((
            f'STU{i:04d}',
            f'{fn} {ln}',
            email,
            f'98765{i:05d}',
            dept,
            sem,
            f'{enroll_year}-07-01',
            f'200{random.randint(0,5)}-{random.randint(1,12):02d}-{random.randint(1,28):02d}',
            f'{random.randint(1,999)} {random.choice(["MG Road", "Park Street", "Gandhi Nagar", "Lake View", "Nehru Place"])}',
            random.choice(['Active', 'Active', 'Active', 'Active', 'Inactive'])
        ))

    conn.executemany(
        """INSERT OR IGNORE INTO students 
           (student_id, name, email, phone, department, semester, enrollment_date, date_of_birth, address, status)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
        students_data
    )
    conn.commit()

    # --- Seed Attendance ---
    student_rows = conn.execute("SELECT id, department, semester FROM students LIMIT 50").fetchall()
    course_rows  = conn.execute("SELECT id, department, semester FROM courses").fetchall()

    attendance_records = []
    base_date = date.today() - timedelta(days=30)
    for stu in student_rows:
        matching_courses = [c for c in course_rows if c['department'] == stu['department']]
        if not matching_courses:
            continue
        for course in matching_courses[:3]:
            for day_offset in range(0, 30, 2):  # every other day
                att_date = (base_date + timedelta(days=day_offset)).strftime('%Y-%m-%d')
                status = random.choices(['Present', 'Absent', 'Late'], weights=[75, 15, 10])[0]
                attendance_records.append((stu['id'], course['id'], att_date, status))

    conn.executemany(
        "INSERT OR IGNORE INTO attendance (student_id, course_id, date, status) VALUES (?, ?, ?, ?)",
        attendance_records
    )
    conn.commit()

    # --- Seed Results ---
    grades_map = [(90, 'A+', 10.0), (80, 'A', 9.0), (70, 'B+', 8.0),
                  (60, 'B', 7.0), (50, 'C', 6.0), (40, 'D', 5.0), (0, 'F', 0.0)]

    results_records = []
    for stu in student_rows:
        matching_courses = [c for c in course_rows if c['department'] == stu['department']]
        for course in matching_courses[:2]:
            for exam_type in ['Mid-Term', 'Final']:
                marks = round(random.uniform(35, 98), 1)
                grade, gp = 'F', 0.0
                for threshold, g, gpa in grades_map:
                    if marks >= threshold:
                        grade, gp = g, gpa
                        break
                results_records.append((
                    stu['id'], course['id'], marks, 100, grade, gp,
                    stu['semester'], exam_type
                ))

    conn.executemany(
        """INSERT OR IGNORE INTO results 
           (student_id, course_id, marks, max_marks, grade, grade_points, semester, exam_type)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)""",
        results_records
    )
    conn.commit()

    # --- Seed Default Admin User ---
    admin_pw_hash = generate_password_hash('admin123')
    conn.execute(
        "INSERT OR IGNORE INTO users (username, email, password_hash, role) VALUES (?, ?, ?, ?)",
        ('admin', 'admin@college.edu', admin_pw_hash, 'Admin')
    )
    conn.commit()

    print(f"Seeded {len(students_data)} students, {len(faculty_data)} faculty, {len(courses_data)} courses, {len(attendance_records)} attendance records, {len(results_records)} results, and default admin.")


if __name__ == '__main__':
    init_db()
