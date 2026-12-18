-- Production & Clean Initialization Script for Student Attendance Management System
-- Only seeds the initial Head admin if required. No dummy staff, students, timetables, or attendance.

USE attendance_db;

-- Head admin account only: head@college.edu / head123
INSERT IGNORE INTO users (id, name, email, password, role, department, year, class_section) VALUES
(1, 'Head of Department', 'head@college.edu', 'head123', 'head', '', 'All', 'All');
