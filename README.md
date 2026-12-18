# Student Attendance Management System

A dynamic, full-stack college student attendance management and SMS audit portal.

## User Roles & Dynamic Data Architecture

All records (students, staff, timetables, and attendance logs) are dynamically loaded from the MySQL database. There is no hardcoded dummy data or predefined sample statistics.

### 1. Head of Department (Central HOD)
- **Email:** `head@college.edu`
- **Password:** `head123`
- **Responsibilities:**
  - Enrolls faculty/staff accounts with specific email and password credentials ("Manage Staff" tab).
  - Audits institutional attendance percentages and cross-department comparisons.
  - Reviews absent student records and sends SMS alerts to parents.

### 2. Faculty / Staff Login
- **Login Credentials:** Assigned dynamically by the Head of Department.
- **Responsibilities:**
  - Selects assigned department, academic year, year of study, section, and subject.
  - Registers students directly using the "+ Add Student" form.
  - Creates, edits, and saves the 7-period weekly class timetable.
  - Marks daily period-wise student attendance (Present/Absent).

### 3. Student Login
- **Login Credentials:** Created by faculty when adding the student to a class (uses Register Number or Email with the assigned password).
- **Responsibilities:**
  - View real-time attendance percentages and daily session logs.
  - View saved weekly class timetables and semester examination schedules.
  - Download timetable and exam PDFs.

---

## Tech Stack
- **Frontend:** React, Vite, Tailwind CSS, Recharts, jsPDF, Lucide Icons
- **Backend:** Node.js, Express, MySQL (mysql2/promise), dotenv
- **Port:** Frontend on `http://localhost:3000` / Backend on `http://localhost:5000`
