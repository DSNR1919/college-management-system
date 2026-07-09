# 🎓 EduManage — College Management System

A full-stack web application to manage student records, faculty details, courses, attendance, and academic results — built with a stunning premium dark-mode UI.

![Tech Stack](https://img.shields.io/badge/Backend-Flask-blue) ![Database](https://img.shields.io/badge/Database-SQLite-green) ![UI](https://img.shields.io/badge/UI-Glassmorphism%20Dark%20Theme-purple)

---

## ✨ Features

| Module | Capabilities |
|--------|-------------|
| 📊 **Dashboard** | Live stats, department distribution, grade charts, recent activity |
| 👨‍🎓 **Students** | Full CRUD, search/filter, table & card views, pagination |
| 👩‍🏫 **Faculty** | Full CRUD, designation management, department filtering |
| 📚 **Courses** | Course catalog, faculty assignment, credit management |
| 📋 **Attendance** | Batch marking, date-based, summary reports, history |
| 📈 **Results** | Grade entry, GPA calculation, exam type filtering |

---

## 🛠️ Tech Stack

- **Backend**: Python Flask + SQLite
- **Frontend**: HTML5, Vanilla CSS3, JavaScript (ES6+)
- **Icons**: Font Awesome 6
- **Fonts**: Google Fonts (Inter)
- **Design**: Glassmorphism dark theme with micro-animations

---

## 🚀 Quick Start

### Prerequisites
- Python 3.8+
- pip

### Installation

```bash
# 1. Navigate to the project directory
cd college-management-system

# 2. Install Python dependencies
pip install -r requirements.txt

# 3. Start the server (database auto-creates with demo data)
python app.py
```

### Access the Application
Open your browser and go to: **http://localhost:5000**

---

## 📁 Project Structure

```
college-management-system/
├── app.py              # Flask REST API server
├── database.py         # DB initialization & seed data
├── schema.sql          # SQLite schema (5 tables)
├── requirements.txt    # Python dependencies
├── college.db          # Auto-generated SQLite database
├── static/
│   ├── css/
│   │   └── style.css   # Premium dark theme stylesheet
│   └── js/
│       ├── app.js      # Core logic (API, toasts, modals)
│       ├── students.js # Students CRUD
│       ├── faculty.js  # Faculty CRUD
│       ├── courses.js  # Courses CRUD
│       ├── attendance.js # Attendance marking & reports
│       └── results.js  # Results & GPA
└── templates/
    ├── base.html       # Shared layout with sidebar
    ├── dashboard.html  # Overview dashboard
    ├── students.html   # Student management
    ├── faculty.html    # Faculty directory
    ├── courses.html    # Course catalog
    ├── attendance.html # Attendance tracking
    └── results.html    # Results & reports
```

---

## 🔌 REST API Endpoints

### Dashboard
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/dashboard` | Stats, charts data |

### Students
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/students` | List (search, filter, paginate) |
| POST | `/api/students` | Create student |
| GET | `/api/students/<id>` | Get student |
| PUT | `/api/students/<id>` | Update student |
| DELETE | `/api/students/<id>` | Delete student |

### Faculty
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/faculty` | List faculty |
| POST | `/api/faculty` | Create faculty |
| GET | `/api/faculty/<id>` | Get faculty |
| PUT | `/api/faculty/<id>` | Update faculty |
| DELETE | `/api/faculty/<id>` | Delete faculty |

### Courses
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/courses` | List courses |
| POST | `/api/courses` | Create course |
| GET | `/api/courses/<id>` | Get course |
| PUT | `/api/courses/<id>` | Update course |
| DELETE | `/api/courses/<id>` | Deactivate course |

### Attendance
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/attendance` | Get attendance records |
| POST | `/api/attendance` | Record/batch attendance |
| GET | `/api/attendance/summary` | Attendance % per student/course |

### Results
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/results` | List results |
| POST | `/api/results` | Add/update result |
| GET | `/api/results/gpa` | GPA by student/semester |

---

## 🎨 Design System

| Aspect | Details |
|--------|---------|
| **Background** | Deep navy `#080c1e` with gradient accents |
| **Primary Accent** | Purple `#7c3aed` → Teal `#06b6d4` gradient |
| **Cards** | Glassmorphism with `backdrop-filter: blur(20px)` |
| **Typography** | Inter font family, clear hierarchy |
| **Animations** | 300ms ease transitions, hover scale, loading shimmer |
| **Layout** | Fixed 280px sidebar + fluid content area |

---

## 📊 Database Schema

```
students  ──┐
            ├── attendance (student_id FK, course_id FK)
courses   ──┤
            └── results    (student_id FK, course_id FK)
faculty   ──── courses.faculty_id FK
```

---

## 🧪 Demo Data

On first run, the system automatically seeds:
- **50 students** across 5 departments
- **8 faculty members** with realistic profiles
- **13 courses** with faculty assignments
- **Attendance records** for the last 30 days
- **Results** (Mid-Term + Final) for each student-course pair

---

## 📝 License

MIT License — Free to use and modify.
