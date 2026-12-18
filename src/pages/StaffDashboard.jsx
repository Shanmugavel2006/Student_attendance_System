import React, { useState, useEffect } from 'react';
import Header from '../components/common/Header';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import {
  UserCheck, UserPlus, Calendar, Clock, CheckCircle2, XCircle,
  AlertCircle, AlertTriangle, FileText, Download, ShieldAlert, Info,
  ArrowRight, LogIn, RefreshCw, Edit, Trash2, Plus, X, Save,
  LayoutDashboard, BookOpen, TrendingUp, Users, Activity
} from 'lucide-react';
import jsPDF from 'jspdf';

// 7 Standard Timetable Periods
export const STANDARD_PERIODS = [
  { id: 1, name: 'Period 1', time: '09:00 - 10:00 AM' },
  { id: 2, name: 'Period 2', time: '10:00 - 11:00 AM' },
  { id: 3, name: 'Period 3', time: '11:00 - 12:00 PM' },
  { id: 4, name: 'Period 4', time: '12:00 - 01:00 PM' },
  { id: 5, name: 'Period 5', time: '01:50 - 02:30 PM' },
  { id: 6, name: 'Period 6', time: '02:30 - 03:20 PM' },
  { id: 7, name: 'Period 7', time: '03:20 - 04:10 PM' }
];

export const WORKING_DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

export default function StaffDashboard() {
  const { user, demoBypassTime } = useAuth();

  // ========= PHASE 1: CLASS SELECTION (GATED) =========
  const [classConfirmed, setClassConfirmed] = useState(false);

  // Class Selection Fields
  const [classesMeta, setClassesMeta] = useState({
    departments: [],
    academicYears: [],
    years: [],
    classSections: [],
    subjects: []
  });

  const [department, setDepartment] = useState(user?.department || 'Computer Science & Engineering');
  const [academicYear, setAcademicYear] = useState('2025 - 2026');
  const [year, setYear] = useState(user?.year && user?.year !== 'All' ? user.year : '4th Year');
  const [classSection, setClassSection] = useState(user?.class_section && user?.class_section !== 'All' ? user.class_section : 'CSE-c');
  const [subject, setSubject] = useState('Database Management Systems');
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [session, setSession] = useState('Morning');

  // Load dynamic class metadata from database
  useEffect(() => {
    fetchClassesMeta();
  }, []);

  const fetchClassesMeta = async () => {
    try {
      const res = await api.get('/reports/classes-meta');
      if (res.data.success && res.data.meta) {
        setClassesMeta(res.data.meta);
        const meta = res.data.meta;
        if (!user?.department && meta.departments.length > 0) {
          setDepartment(meta.departments[0]);
        }
        if (!user?.class_section && meta.classSections.length > 0) {
          setClassSection(meta.classSections[0]);
        }
        if (meta.academicYears.length > 0) {
          setAcademicYear(meta.academicYears[0]);
        }
        if (meta.subjects.length > 0) {
          setSubject(meta.subjects[0]);
        }
      }
    } catch (err) {
      console.error('Error loading dynamic class metadata:', err);
    }
  };

  // Sync state if user context loads
  useEffect(() => {
    if (user?.department) setDepartment(user.department);
    if (user?.year && user.year !== 'All') setYear(user.year);
    if (user?.class_section && user.class_section !== 'All') setClassSection(user.class_section);
  }, [user]);

  // ========= PHASE 2: DASHBOARD TABS =========
  const [activeTab, setActiveTab] = useState('overview'); // overview, attendance, timetable, exam

  // Staff Dashboard Stats
  const [staffDashStats, setStaffDashStats] = useState(null);
  const [staffStatsLoading, setStaffStatsLoading] = useState(false);

  const fetchStaffDashboardStats = async () => {
    setStaffStatsLoading(true);
    try {
      const res = await api.get('/reports/staff-dashboard-stats');
      if (res.data.success) setStaffDashStats(res.data.stats);
    } catch (err) {
      console.error('Error fetching staff dashboard stats:', err);
    } finally {
      setStaffStatsLoading(false);
    }
  };

  // Student Attendance List & Status
  const [students, setStudents] = useState([]);
  const [attendanceRecords, setAttendanceRecords] = useState({});
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState(null);
  const [timeRestrictedError, setTimeRestrictedError] = useState('');

  // Modals State
  const [showAddStudentModal, setShowAddStudentModal] = useState(false);
  const [showEditStudentModal, setShowEditStudentModal] = useState(false);
  const [editingStudent, setEditingStudent] = useState(null);

  const [studentForm, setStudentForm] = useState({
    registerNumber: '',
    name: '',
    department: '',
    academicYear: '2025 - 2026',
    year: '4th Year',
    classSection: 'CSE-c',
    studentMobile: '',
    parentName: '',
    parentMobile: '',
    email: '',
    password: ''
  });
  const [studentSubmitError, setStudentSubmitError] = useState('');
  const [studentSubmitSuccess, setStudentSubmitSuccess] = useState('');

  // Timetables & Exam Schedules
  const [timetables, setTimetables] = useState([]);
  const [examTimetables, setExamTimetables] = useState([]);
  const [savingTimetable, setSavingTimetable] = useState(false);

  // Add/Edit Timetable Modal State
  const [showAddTtModal, setShowAddTtModal] = useState(false);
  const [newTt, setNewTt] = useState({
    id: null,
    dayOfWeek: 'Monday',
    sessionTime: '09:00 - 10:00 AM',
    periodNumber: 1,
    subject: '',
    facultyName: user?.name || 'saran',
    room: '301'
  });

  // Add Exam Modal State
  const [showAddExamModal, setShowAddExamModal] = useState(false);
  const [newExam, setNewExam] = useState({
    examDate: new Date().toISOString().split('T')[0],
    subject: '',
    examTime: '10:00 AM - 01:00 PM',
    semester: 'Semester 5',
    examHall: 'Main Exam Hall A'
  });

  useEffect(() => {
    if (classConfirmed) {
      fetchClassStudents();
      fetchTimetables();
      fetchExamTimetables();
      fetchStaffDashboardStats();
    }
  }, [classConfirmed]);

  // ========= TIME WINDOW CHECK =========
  const isWithinWindow = (() => {
    if (demoBypassTime) return true;
    const now = new Date();
    const mins = now.getHours() * 60 + now.getMinutes();
    const morningOk = mins >= (9 * 60 + 30) && mins <= (10 * 60 + 30);
    const afternoonOk = mins >= (13 * 60 + 30) && mins <= (14 * 60 + 30);
    return morningOk || afternoonOk;
  })();

  const handleConfirmClass = () => {
    setClassConfirmed(true);
    setActiveTab('overview');
    setFeedback(null);
  };

  // Requirement 2: Change Class navigates back to class selection form cleanly
  const handleChangeClass = () => {
    setClassConfirmed(false);
    setStudents([]);
    setAttendanceRecords({});
    setTimetables([]);
    setExamTimetables([]);
    setFeedback(null);
    setTimeRestrictedError('');
    setActiveTab('attendance');
  };

  const fetchClassStudents = async () => {
    setLoading(true);
    try {
      const res = await api.get(`/students?department=${encodeURIComponent(department)}&year=${encodeURIComponent(year)}&classSection=${encodeURIComponent(classSection)}`);
      if (res.data.success) {
        setStudents(res.data.students);

        const attRes = await api.get(`/attendance/class-records?department=${encodeURIComponent(department)}&year=${encodeURIComponent(year)}&classSection=${encodeURIComponent(classSection)}&subject=${encodeURIComponent(subject)}&date=${date}&session=${session}`);

        const initialMap = {};
        res.data.students.forEach(s => {
          initialMap[s.id] = 'Not Taken';
        });

        if (attRes.data.success && attRes.data.records.length > 0) {
          attRes.data.records.forEach(r => {
            initialMap[r.student_id] = r.status;
          });
        }
        setAttendanceRecords(initialMap);
      }
    } catch (err) {
      console.error('Error fetching students:', err);
    } finally {
      setLoading(false);
    }
  };

  const fetchTimetables = async () => {
    try {
      const res = await api.get(`/timetables/class?department=${encodeURIComponent(department)}&year=${encodeURIComponent(year)}&classSection=${encodeURIComponent(classSection)}`);
      if (res.data.success) {
        setTimetables(res.data.timetables || []);
      }
    } catch (err) {
      console.error('Error fetching timetables:', err);
    }
  };

  const fetchExamTimetables = async () => {
    try {
      const res = await api.get(`/timetables/exam?department=${encodeURIComponent(department)}&year=${encodeURIComponent(year)}&classSection=${encodeURIComponent(classSection)}`);
      if (res.data.success) setExamTimetables(res.data.examTimetables);
    } catch (err) {
      console.error('Error fetching exam timetables:', err);
    }
  };

  const handleStatusToggle = (studentId, status) => {
    setAttendanceRecords(prev => ({ ...prev, [studentId]: status }));
  };

  const markAllPresent = () => {
    const updated = {};
    students.forEach(s => { updated[s.id] = 'Present'; });
    setAttendanceRecords(updated);
  };

  const markAllAbsent = () => {
    const updated = {};
    students.forEach(s => { updated[s.id] = 'Absent'; });
    setAttendanceRecords(updated);
  };

  const handleSubmitAttendance = async () => {
    const unmarked = students.filter(s => !attendanceRecords[s.id] || attendanceRecords[s.id] === 'Not Taken');
    if (unmarked.length > 0) {
      setFeedback({
        type: 'warning',
        message: `Please mark attendance for all ${unmarked.length} unmarked student(s) before submitting.`
      });
      return;
    }

    setFeedback(null);
    setTimeRestrictedError('');
    setSubmitting(true);

    const payloadRecords = students.map(s => ({
      studentId: s.id,
      registerNumber: s.register_number,
      status: attendanceRecords[s.id] || 'Absent'
    }));

    try {
      const res = await api.post('/attendance/submit', {
        department, year, classSection, subject, date, session,
        isDemoBypass: demoBypassTime,
        records: payloadRecords
      });

      if (res.data.success) {
        setFeedback({
          type: 'success',
          message: `✅ Attendance saved successfully for ${classSection} — ${subject} (${session}). Parent notifications logged.`
        });
      }
    } catch (err) {
      if (err.response?.data?.timeRestricted) {
        setTimeRestrictedError(err.response.data.message);
      } else {
        setFeedback({
          type: 'error',
          message: err.response?.data?.message || 'Failed to submit attendance.'
        });
      }
    } finally {
      setSubmitting(false);
    }
  };

  // Student Registration Modal (Separate action for Req 1 & 2)
  const openAddStudentModal = () => {
    setStudentSubmitError('');
    setStudentSubmitSuccess('');
    setStudentForm({
      registerNumber: '',
      name: '',
      department: department || user?.department || 'Computer Science & Engineering',
      academicYear: academicYear || '2025 - 2026',
      year: year || user?.year || '4th Year',
      classSection: classSection || user?.class_section || 'CSE-c',
      studentMobile: '',
      parentName: '',
      parentMobile: '',
      email: '',
      password: 'student123'
    });
    setShowAddStudentModal(true);
  };

  const openEditStudentModal = (std) => {
    setEditingStudent(std);
    setStudentForm({
      registerNumber: std.register_number || '',
      name: std.name || '',
      department: std.department || department,
      academicYear: std.academic_year || academicYear || '2025 - 2026',
      year: std.year || year,
      classSection: std.class_section || classSection,
      studentMobile: std.student_mobile || '',
      parentName: std.parent_name || '',
      parentMobile: std.parent_mobile || '',
      email: std.email || '',
      password: ''
    });
    setShowEditStudentModal(true);
  };

  const handleAddStudentSubmit = async (e) => {
    e.preventDefault();
    setStudentSubmitError('');
    setStudentSubmitSuccess('');

    // Validation
    if (
      !studentForm.registerNumber.trim() ||
      !studentForm.name.trim() ||
      !studentForm.email.trim() ||
      !studentForm.department.trim() ||
      !studentForm.year.trim() ||
      !studentForm.classSection.trim() ||
      !studentForm.parentName.trim() ||
      !studentForm.parentMobile.trim()
    ) {
      setStudentSubmitError('Please fill in all required fields.');
      return;
    }

    // Client-side duplicate check
    const duplicateInLoaded = students.some(
      s => s.register_number?.toLowerCase() === studentForm.registerNumber.trim().toLowerCase() ||
           s.email?.toLowerCase() === studentForm.email.trim().toLowerCase()
    );
    if (duplicateInLoaded) {
      setStudentSubmitError(`A student with Register Number "${studentForm.registerNumber}" or Email "${studentForm.email}" already exists.`);
      return;
    }

    try {
      const res = await api.post('/students', studentForm);
      if (res.data.success) {
        setStudentSubmitSuccess(`✅ Student "${studentForm.name}" (${studentForm.registerNumber}) registered successfully in ${studentForm.department} (${studentForm.classSection})!`);
        if (classConfirmed) {
          fetchClassStudents();
        }
        setTimeout(() => {
          setShowAddStudentModal(false);
          setStudentSubmitSuccess('');
        }, 1600);
      }
    } catch (err) {
      setStudentSubmitError(err.response?.data?.message || 'Failed to register student. Please check details.');
    }
  };

  const handleEditStudentSubmit = async (e) => {
    e.preventDefault();
    if (!editingStudent) return;
    try {
      const res = await api.put(`/students/${editingStudent.id}`, studentForm);
      if (res.data.success) {
        setShowEditStudentModal(false);
        setEditingStudent(null);
        fetchClassStudents();
        setFeedback({ type: 'success', message: 'Student details updated successfully!' });
      }
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to update student');
    }
  };

  const handleDeleteStudent = async (studentId, studentName) => {
    if (!window.confirm(`Are you sure you want to remove student "${studentName}"?`)) return;
    try {
      const res = await api.delete(`/students/${studentId}`);
      if (res.data.success) {
        fetchClassStudents();
        setFeedback({ type: 'success', message: `Student "${studentName}" removed.` });
      }
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to delete student');
    }
  };

  // ========= TIMETABLE HELPER FUNCTIONS (Requirement 3) =========
  // Generates 7 periods for any given day
  const getDayPeriodSlots = (dayName) => {
    const dayItems = timetables.filter(t => t.day_of_week?.toLowerCase() === dayName.toLowerCase());

    return STANDARD_PERIODS.map((stdP, idx) => {
      // Find matching item by session time or sequence
      const matched = dayItems.find(t => t.session_time === stdP.time) || dayItems[idx] || null;
      return {
        periodNumber: idx + 1,
        defaultTime: stdP.time,
        item: matched
      };
    });
  };

  const openAddSlotForPeriod = (day, periodNum, defaultTime) => {
    setNewTt({
      id: null,
      dayOfWeek: day,
      sessionTime: defaultTime,
      periodNumber: periodNum,
      subject: '',
      facultyName: user?.name || 'saran',
      room: '301'
    });
    setShowAddTtModal(true);
  };

  const openEditTimetableModal = (slot, day, periodNum) => {
    setNewTt({
      id: slot.id,
      dayOfWeek: slot.day_of_week || day,
      sessionTime: slot.session_time || STANDARD_PERIODS[periodNum - 1]?.time || '09:00 - 10:00 AM',
      periodNumber: periodNum,
      subject: slot.subject || '',
      facultyName: slot.faculty_name || user?.name || 'saran',
      room: slot.room || '301'
    });
    setShowAddTtModal(true);
  };

  const handleAddTimetableSubmit = async (e) => {
    e.preventDefault();
    try {
      if (newTt.id) {
        // Update existing slot
        const res = await api.put(`/timetables/class/${newTt.id}`, {
          subject: newTt.subject,
          sessionTime: newTt.sessionTime,
          dayOfWeek: newTt.dayOfWeek,
          facultyName: newTt.facultyName,
          room: newTt.room
        });
        if (res.data.success) {
          setShowAddTtModal(false);
          fetchTimetables();
        }
      } else {
        // Create new slot
        const res = await api.post('/timetables/class', {
          department,
          year,
          classSection,
          dayOfWeek: newTt.dayOfWeek,
          sessionTime: newTt.sessionTime,
          subject: newTt.subject,
          facultyName: newTt.facultyName,
          room: newTt.room
        });
        if (res.data.success) {
          setShowAddTtModal(false);
          fetchTimetables();
        }
      }
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to save timetable slot');
    }
  };

  const handleDeleteTimetable = async (ttId) => {
    if (!ttId) return;
    if (!window.confirm('Are you sure you want to remove this timetable slot?')) return;
    try {
      const res = await api.delete(`/timetables/class/${ttId}`);
      if (res.data.success) fetchTimetables();
    } catch (err) {
      alert('Failed to delete timetable slot');
    }
  };

  // Requirement 3: Save Timetable Button
  const handleSaveAllTimetables = async () => {
    setSavingTimetable(true);
    try {
      // Gather all current timetable entries
      const allEntries = [];
      WORKING_DAYS.forEach(day => {
        const slots = getDayPeriodSlots(day);
        slots.forEach((s) => {
          if (s.item && s.item.subject) {
            allEntries.push({
              dayOfWeek: day,
              sessionTime: s.item.session_time || s.defaultTime,
              subject: s.item.subject,
              facultyName: s.item.faculty_name || user?.name || 'saran',
              room: s.item.room || '301'
            });
          }
        });
      });

      const res = await api.post('/timetables/class/save-all', {
        department,
        year,
        classSection,
        timetables: allEntries
      });

      if (res.data.success) {
        setTimetables(res.data.timetables || allEntries);
        setFeedback({
          type: 'success',
          message: `✅ Complete 7-period timetable saved successfully to database for ${deptShort} ${year} (${classSection})!`
        });
      }
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to save timetable');
    } finally {
      setSavingTimetable(false);
    }
  };

  // Requirement 3: Download / Export PDF with 7 Periods and all working days
  const downloadTimetablePDF = () => {
    const doc = new jsPDF('landscape');

    // Header Bar
    doc.setFillColor(5, 150, 105);
    doc.rect(0, 0, 297, 24, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(15);
    doc.setTextColor(255, 255, 255);
    doc.text('STUDENT ATTENDANCE MANAGEMENT SYSTEM', 14, 11);
    doc.setFontSize(10);
    doc.setFont('helvetica', 'normal');
    doc.text('OFFICIAL CLASS TIMETABLE — 7 PERIODS / DAY', 14, 19);

    // Meta details
    doc.setFontSize(9);
    doc.setTextColor(51, 65, 85);
    doc.text(`Department: ${department}`, 14, 33);
    doc.text(`Academic Year: ${academicYear}`, 115, 33);
    doc.text(`Year of Study: ${year}`, 205, 33);
    doc.text(`Class Section: ${classSection}`, 14, 39);
    doc.text(`Faculty / In-Charge: ${user?.name || 'Faculty Staff'}`, 115, 39);
    doc.text(`Generated Date: ${new Date().toLocaleDateString()}`, 205, 39);

    doc.setDrawColor(203, 213, 225);
    doc.line(14, 43, 283, 43);

    let startY = 47;
    const colWidthDay = 31;
    const colWidthPeriod = 34; // 31 + 7 * 34 = 269mm fits within 297mm

    // Table Header
    doc.setFillColor(241, 245, 249);
    doc.rect(14, startY, colWidthDay + 7 * colWidthPeriod, 10, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(15, 23, 42);
    doc.text('Day / Working Day', 17, startY + 6.5);

    STANDARD_PERIODS.forEach((p, pIdx) => {
      doc.setFontSize(7);
      doc.text(`P${pIdx + 1} (${p.time})`, 14 + colWidthDay + pIdx * colWidthPeriod + 1.5, startY + 6.5);
    });

    let currentY = startY + 10;
    WORKING_DAYS.forEach((day, dIdx) => {
      const rowHeight = 17;
      if (dIdx % 2 === 1) {
        doc.setFillColor(248, 250, 252);
        doc.rect(14, currentY, colWidthDay + 7 * colWidthPeriod, rowHeight, 'F');
      }

      // Day cell
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(8.5);
      doc.setTextColor(5, 150, 105);
      doc.text(day, 17, currentY + 10.5);

      const slots = getDayPeriodSlots(day);

      STANDARD_PERIODS.forEach((p, pIdx) => {
        const slot = slots[pIdx]?.item;
        const x = 14 + colWidthDay + pIdx * colWidthPeriod;

        doc.setDrawColor(226, 232, 240);
        doc.rect(x, currentY, colWidthPeriod, rowHeight);

        if (slot && slot.subject) {
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(7.5);
          doc.setTextColor(15, 23, 42);
          const sub = slot.subject.length > 17 ? slot.subject.substring(0, 15) + '..' : slot.subject;
          doc.text(sub, x + 2, currentY + 5.5);

          doc.setFont('helvetica', 'normal');
          doc.setFontSize(6.5);
          doc.setTextColor(71, 85, 105);
          doc.text(`Fac: ${slot.faculty_name || user?.name || 'Staff'}`, x + 2, currentY + 10);
          doc.text(`Room: ${slot.room || '301'}`, x + 2, currentY + 14.5);
        } else {
          doc.setFont('helvetica', 'italic');
          doc.setFontSize(7);
          doc.setTextColor(148, 163, 184);
          doc.text('Free Period', x + 5, currentY + 9.5);
        }
      });

      currentY += rowHeight;
    });

    doc.save(`Timetable_${deptShort}_${year}_${classSection}.pdf`);
  };

  // Exam Schedule CRUD
  const handleAddExamSubmit = async (e) => {
    e.preventDefault();
    try {
      const res = await api.post('/timetables/exam', {
        department, year, classSection, ...newExam
      });
      if (res.data.success) {
        setShowAddExamModal(false);
        fetchExamTimetables();
      }
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to add exam entry');
    }
  };

  const handleDeleteExam = async (examId) => {
    if (!window.confirm('Are you sure you want to delete this exam schedule entry?')) return;
    try {
      const res = await api.delete(`/timetables/exam/${examId}`);
      if (res.data.success) fetchExamTimetables();
    } catch (err) {
      alert('Failed to delete exam entry');
    }
  };

  const presentCount = students.filter(s => attendanceRecords[s.id] === 'Present').length;
  const absentCount = students.filter(s => attendanceRecords[s.id] === 'Absent').length;
  const notTakenCount = students.filter(s => !attendanceRecords[s.id] || attendanceRecords[s.id] === 'Not Taken').length;

  const deptShort = department.includes('Computer') ? 'CSE' : department.includes('Information') ? 'IT' : department.includes('Electronics') ? 'ECE' : 'ME';

  const tabBtn = (key, label, Icon) => (
    <button
      onClick={() => setActiveTab(key)}
      className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-2 transition border ${
        activeTab === key
          ? 'bg-red-600 text-white border-red-600 shadow-lg shadow-red-600/20'
          : 'bg-white text-slate-600 border-slate-200 hover:border-red-400 hover:text-red-700'
      }`}
    >
      <Icon className="w-4 h-4" /> {label}
    </button>
  );

  // =============================================
  // PHASE 1 — CLASS SELECTION GATE (IMAGE 1)
  // =============================================
  if (!classConfirmed) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col font-sans">
        <Header />

        <main className="flex-1 flex items-center justify-center px-6 py-12">
          <div className="w-full max-w-2xl">

            {/* Welcome Header */}
            <div className="text-center mb-8">
              <div className="w-16 h-16 rounded-2xl bg-emerald-600 text-white flex items-center justify-center mx-auto mb-4 shadow-lg shadow-emerald-600/25">
                <UserCheck className="w-8 h-8" />
              </div>
              <h1 className="text-3xl font-black text-slate-900 tracking-tight">
                Welcome, <span className="text-emerald-700">{user?.name}</span>
              </h1>
              <p className="text-slate-500 text-sm mt-2 max-w-md mx-auto">
                Select your department & class details below to manage attendance, edit student records, and update timetables.
              </p>
            </div>

            {/* Class Selection Form (Image 1) */}
            <div className="bg-white border-2 border-emerald-100 shadow-xl shadow-emerald-900/5 rounded-3xl p-8 space-y-6">

              <div className="flex items-center gap-3 mb-2">
                <span className="w-8 h-8 rounded-full bg-emerald-600 text-white text-sm font-black flex items-center justify-center shadow-md">1</span>
                <div>
                  <h2 className="text-lg font-black text-slate-900">Select Department & Class Section</h2>
                  <p className="text-xs text-slate-500">Choose department, academic year, year of study, section, subject, date and session to proceed.</p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                {/* Department */}
                <div>
                  <label className="block text-slate-700 font-bold mb-1.5 uppercase tracking-wide">Department</label>
                  <select value={department} onChange={(e) => setDepartment(e.target.value)}
                    className="w-full bg-slate-50 border-2 border-slate-200 focus:border-emerald-500 rounded-xl px-4 py-3 text-slate-900 font-medium focus:outline-none transition text-sm">
                    {Array.from(new Set([department, ...(classesMeta.departments.length > 0 ? classesMeta.departments : [
                      'Computer Science & Engineering',
                      'Information Technology',
                      'Electronics & Communication',
                      'Mechanical Engineering'
                    ])].filter(Boolean))).map(d => (
                      <option key={d} value={d}>{d}</option>
                    ))}
                  </select>
                </div>

                {/* Year of Study */}
                <div>
                  <label className="block text-slate-700 font-bold mb-1.5 uppercase tracking-wide">Year of Study</label>
                  <select value={year} onChange={(e) => setYear(e.target.value)}
                    className="w-full bg-slate-50 border-2 border-slate-200 focus:border-emerald-500 rounded-xl px-4 py-3 text-slate-900 font-medium focus:outline-none transition text-sm">
                    {Array.from(new Set([year, ...(classesMeta.years.length > 0 ? classesMeta.years : [
                      '1st Year', '2nd Year', '3rd Year', '4th Year'
                    ])].filter(Boolean))).map(y => (
                      <option key={y} value={y}>{y}</option>
                    ))}
                  </select>
                </div>

                {/* Academic Year */}
                <div>
                  <label className="block text-slate-700 font-bold mb-1.5 uppercase tracking-wide">Academic Year</label>
                  <select value={academicYear} onChange={(e) => setAcademicYear(e.target.value)}
                    className="w-full bg-slate-50 border-2 border-slate-200 focus:border-emerald-500 rounded-xl px-4 py-3 text-slate-900 font-medium focus:outline-none transition text-sm">
                    {Array.from(new Set([academicYear, ...(classesMeta.academicYears.length > 0 ? classesMeta.academicYears : [
                      '2026 - 2027', '2025 - 2026', '2024 - 2025'
                    ])].filter(Boolean))).map(ay => (
                      <option key={ay} value={ay}>{ay}</option>
                    ))}
                  </select>
                </div>

                {/* Class / Section */}
                <div>
                  <label className="block text-slate-700 font-bold mb-1.5 uppercase tracking-wide">Class / Section</label>
                  <select value={classSection} onChange={(e) => setClassSection(e.target.value)}
                    className="w-full bg-slate-50 border-2 border-slate-200 focus:border-emerald-500 rounded-xl px-4 py-3 text-slate-900 font-medium focus:outline-none transition text-sm">
                    {Array.from(new Set([classSection, ...(classesMeta.classSections.length > 0 ? classesMeta.classSections : [
                      'CSE-A', 'CSE-B', 'CSE-c'
                    ])].filter(Boolean))).map(s => (
                      <option key={s} value={s}>{s}</option>
                    ))}
                  </select>
                </div>

                {/* Subject */}
                <div>
                  <label className="block text-slate-700 font-bold mb-1.5 uppercase tracking-wide">Subject</label>
                  <select value={subject} onChange={(e) => setSubject(e.target.value)}
                    className="w-full bg-slate-50 border-2 border-slate-200 focus:border-emerald-500 rounded-xl px-4 py-3 text-slate-900 font-medium focus:outline-none transition text-sm">
                    {Array.from(new Set([subject, ...(classesMeta.subjects.length > 0 ? classesMeta.subjects : [
                      'Database Management Systems',
                      'Operating Systems',
                      'Web Technology Lab',
                      'Computer Networks',
                      'Software Engineering'
                    ])].filter(Boolean))).map(sub => (
                      <option key={sub} value={sub}>{sub}</option>
                    ))}
                  </select>
                </div>

                {/* Date */}
                <div>
                  <label className="block text-slate-700 font-bold mb-1.5 uppercase tracking-wide">Date</label>
                  <input type="date" value={date} onChange={(e) => setDate(e.target.value)}
                    className="w-full bg-slate-50 border-2 border-slate-200 focus:border-emerald-500 rounded-xl px-4 py-3 text-slate-900 font-medium focus:outline-none transition text-sm" />
                </div>

                {/* Session */}
                <div className="sm:col-span-2">
                  <label className="block text-slate-700 font-bold mb-1.5 uppercase tracking-wide">Session</label>
                  <select value={session} onChange={(e) => setSession(e.target.value)}
                    className="w-full bg-slate-50 border-2 border-slate-200 focus:border-emerald-500 rounded-xl px-4 py-3 text-slate-900 font-bold focus:outline-none transition text-sm">
                    <option value="Morning">Morning (9:00 - 10:00 AM)</option>
                    <option value="Afternoon">Afternoon (1:50 - 2:30 PM)</option>
                  </select>
                </div>
              </div>

              {/* Requirement 1 Action Buttons */}
              <div className="space-y-3 mt-4">
                {/* 1. Go to Class Button */}
                <button
                  onClick={handleConfirmClass}
                  className="w-full py-4 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-base flex items-center justify-center gap-3 shadow-xl shadow-emerald-600/25 transition-all hover:shadow-2xl hover:shadow-emerald-600/30"
                >
                  <LogIn className="w-5 h-5" />
                  Proceed to Faculty Management Portal (Go to Class)
                  <ArrowRight className="w-5 h-5" />
                </button>

                {/* 2. Separate Add Student Button (Opens direct registration modal) */}
                <button
                  type="button"
                  onClick={openAddStudentModal}
                  className="w-full py-3.5 rounded-2xl bg-emerald-50/70 hover:bg-emerald-100 text-emerald-800 font-extrabold text-sm border-2 border-emerald-200 flex items-center justify-center gap-2 transition-all shadow-sm"
                >
                  <UserPlus className="w-4 h-4 text-emerald-600" />
                  Direct Edit & Manage Student Registry / New Record (Add Student)
                </button>
              </div>
            </div>
          </div>
        </main>

        {/* Direct Add Student Modal in Phase 1 */}
        {renderAddStudentModal()}
      </div>
    );
  }

  // =============================================
  // PHASE 2 — FULL DASHBOARD (IMAGE 2)
  // =============================================
  return (
    <div className="min-h-screen bg-slate-50 flex flex-col font-sans">
      <Header />

      <main className="max-w-7xl mx-auto w-full p-6 flex-1 space-y-6">

        {/* Staff Header Card (Image 2) */}
        <div className="bg-white border border-slate-200 shadow-sm p-6 rounded-3xl flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-2xl bg-emerald-600 text-white flex items-center justify-center shadow-md shadow-emerald-600/25">
              <UserCheck className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-xl font-black text-slate-900">Faculty Management Portal</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                <span className="font-bold text-slate-800">{user?.name}</span> •{' '}
                <span className="text-emerald-700 font-bold">{deptShort} → {classSection}</span> •{' '}
                <span className="text-slate-600 font-medium">{year} ({academicYear})</span> •{' '}
                <span className="text-slate-600">{subject}</span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {/* Change Class Button */}
            <button
              onClick={handleChangeClass}
              className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold flex items-center gap-1.5 border border-slate-200 transition mr-1"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Change Class
            </button>

            {/* Add Student */}
            <button
              onClick={openAddStudentModal}
              className="px-3.5 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-bold flex items-center gap-1.5 border border-emerald-200 transition shadow-sm mr-1"
            >
              <UserPlus className="w-3.5 h-3.5 text-emerald-600" /> + Add Student
            </button>

            {tabBtn('overview', 'Overview', LayoutDashboard)}
            {tabBtn('attendance', 'Mark Attendance', Calendar)}
            {tabBtn('timetable', 'Class Timetable', Clock)}
            {tabBtn('exam', 'Exam Schedule', FileText)}
          </div>
        </div>

        {/* ========= TAB 0: STAFF OVERVIEW ========= */}
        {activeTab === 'overview' && (
          <div className="space-y-6">

            {/* Staff Profile Card */}
            <div className="bg-white border border-slate-200 shadow-sm p-6 rounded-3xl">
              <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-red-500 to-red-700 text-white text-2xl font-black flex items-center justify-center shadow-lg shadow-red-500/20 shrink-0">
                  {user?.name?.charAt(0)?.toUpperCase() || 'S'}
                </div>
                <div className="flex-1">
                  <h3 className="text-xl font-black text-slate-900">{user?.name || 'Faculty Staff'}</h3>
                  <p className="text-sm text-slate-500 mt-0.5">{user?.email}</p>
                  <div className="flex flex-wrap gap-2 mt-2">
                    <span className="text-[11px] font-bold bg-blue-50 text-blue-700 border border-blue-200 px-2.5 py-1 rounded-lg">
                      {department || user?.department || 'Department'}
                    </span>
                    <span className="text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 px-2.5 py-1 rounded-lg">
                      {year || user?.year || 'Year'}
                    </span>
                    <span className="text-[11px] font-bold bg-red-50 text-red-700 border border-red-200 px-2.5 py-1 rounded-lg">
                      Section: {classSection || user?.class_section || 'N/A'}
                    </span>
                    <span className="text-[11px] font-bold bg-slate-100 text-slate-600 border border-slate-200 px-2.5 py-1 rounded-lg">
                      Role: Faculty Staff
                    </span>
                  </div>
                </div>
                <div className="flex gap-2 shrink-0">
                  <button
                    onClick={() => { setActiveTab('attendance'); }}
                    className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold flex items-center gap-2 shadow-md shadow-red-600/20 transition"
                  >
                    <Calendar className="w-3.5 h-3.5" /> Mark Attendance
                  </button>
                  <button
                    onClick={handleChangeClass}
                    className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold flex items-center gap-2 border border-slate-200 transition"
                  >
                    <RefreshCw className="w-3.5 h-3.5" /> Change Class
                  </button>
                </div>
              </div>
            </div>

            {/* Summary Stats Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
              {/* Assigned Class */}
              <div className="bg-white border border-slate-200 shadow-sm p-4 rounded-2xl hover:shadow-md transition-shadow">
                <div className="text-[11px] text-slate-500 font-bold uppercase tracking-wide mb-2">Assigned Class</div>
                <div className="text-xl font-black text-slate-800">{classSection || '—'}</div>
                <div className="text-[11px] text-slate-400 mt-1">{year || '—'}</div>
              </div>

              {/* Total Students */}
              <div className="bg-white border border-slate-200 shadow-sm p-4 rounded-2xl hover:shadow-md transition-shadow">
                <div className="text-[11px] text-slate-500 font-bold uppercase tracking-wide mb-2">Total Students</div>
                <div className="text-xl font-black text-blue-700">
                  {staffStatsLoading ? <span className="text-slate-300 animate-pulse">—</span> : (staffDashStats?.totalStudents ?? students.length)}
                </div>
                <div className="text-[11px] text-slate-400 mt-1">In assigned class</div>
              </div>

              {/* Today's Sessions */}
              <div className="bg-white border border-slate-200 shadow-sm p-4 rounded-2xl hover:shadow-md transition-shadow">
                <div className="text-[11px] text-slate-500 font-bold uppercase tracking-wide mb-2">Today's Sessions</div>
                <div className="text-xl font-black text-emerald-700">
                  {staffStatsLoading ? <span className="text-slate-300 animate-pulse">—</span> : (staffDashStats?.todaySessions ?? 0)}
                </div>
                <div className="text-[11px] text-slate-400 mt-1">Completed today</div>
              </div>

              {/* Attendance Pending */}
              <div className={`bg-white border shadow-sm p-4 rounded-2xl hover:shadow-md transition-shadow ${
                (staffDashStats?.attendancePending ?? 2) > 0 ? 'border-amber-200' : 'border-slate-200'
              }`}>
                <div className="text-[11px] text-slate-500 font-bold uppercase tracking-wide mb-2">Attendance Pending</div>
                <div className={`text-xl font-black ${
                  (staffDashStats?.attendancePending ?? 2) > 0 ? 'text-amber-600' : 'text-emerald-600'
                }`}>
                  {staffStatsLoading ? <span className="text-slate-300 animate-pulse">—</span> : (staffDashStats?.attendancePending ?? '—')}
                </div>
                <div className="text-[11px] text-slate-400 mt-1">Sessions remaining</div>
              </div>

              {/* Today's Rate */}
              <div className="bg-white border border-slate-200 shadow-sm p-4 rounded-2xl hover:shadow-md transition-shadow">
                <div className="text-[11px] text-slate-500 font-bold uppercase tracking-wide mb-2">Today's Rate</div>
                <div className="text-xl font-black text-red-600">
                  {staffStatsLoading
                    ? <span className="text-slate-300 animate-pulse">—</span>
                    : staffDashStats?.todayAttendanceRate != null
                      ? `${staffDashStats.todayAttendanceRate}%`
                      : <span className="text-slate-400 text-base">Not yet</span>
                  }
                </div>
                <div className="text-[11px] text-slate-400 mt-1">Period-based</div>
              </div>
            </div>

            {/* Quick Actions */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <button
                onClick={() => setActiveTab('attendance')}
                className="bg-white border-2 border-red-100 hover:border-red-300 p-5 rounded-2xl text-left transition group"
              >
                <div className="w-10 h-10 rounded-xl bg-red-100 text-red-600 flex items-center justify-center mb-3 group-hover:bg-red-600 group-hover:text-white transition">
                  <Calendar className="w-5 h-5" />
                </div>
                <div className="font-black text-slate-800 text-sm">Mark Attendance</div>
                <div className="text-xs text-slate-500 mt-1">Record today's attendance for {classSection}</div>
              </button>

              <button
                onClick={() => setActiveTab('timetable')}
                className="bg-white border-2 border-blue-100 hover:border-blue-300 p-5 rounded-2xl text-left transition group"
              >
                <div className="w-10 h-10 rounded-xl bg-blue-100 text-blue-600 flex items-center justify-center mb-3 group-hover:bg-blue-600 group-hover:text-white transition">
                  <Clock className="w-5 h-5" />
                </div>
                <div className="font-black text-slate-800 text-sm">View Timetable</div>
                <div className="text-xs text-slate-500 mt-1">{year} class schedule</div>
              </button>

              <button
                onClick={openAddStudentModal}
                className="bg-white border-2 border-emerald-100 hover:border-emerald-300 p-5 rounded-2xl text-left transition group"
              >
                <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-600 flex items-center justify-center mb-3 group-hover:bg-emerald-600 group-hover:text-white transition">
                  <UserPlus className="w-5 h-5" />
                </div>
                <div className="font-black text-slate-800 text-sm">Add Student</div>
                <div className="text-xs text-slate-500 mt-1">Register a new student</div>
              </button>
            </div>

            {/* Recent Activity */}
            <div className="bg-white border border-slate-200 shadow-sm p-6 rounded-3xl">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <Activity className="w-4 h-4 text-red-500" />
                  <h3 className="text-sm font-black text-slate-900">Recent Attendance Activity</h3>
                </div>
                <button
                  onClick={fetchStaffDashboardStats}
                  className="text-[11px] text-slate-400 hover:text-red-600 font-bold transition"
                >
                  Refresh
                </button>
              </div>

              {staffStatsLoading ? (
                <div className="text-center py-8 text-slate-400 text-sm animate-pulse">Loading recent activity...</div>
              ) : staffDashStats?.recentActivity?.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs text-left">
                    <thead className="bg-slate-50 border-b-2 border-slate-100 text-slate-600 font-black uppercase tracking-wide">
                      <tr>
                        <th className="p-3 rounded-l-xl">Date</th>
                        <th className="p-3">Session</th>
                        <th className="p-3">Subject</th>
                        <th className="p-3">Class</th>
                        <th className="p-3 text-center">Marked</th>
                        <th className="p-3 text-center rounded-r-xl">Present</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {staffDashStats.recentActivity.map((act, idx) => (
                        <tr key={idx} className="hover:bg-slate-50 transition">
                          <td className="p-3 font-medium text-slate-700">
                            {act.date ? new Date(act.date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '—'}
                          </td>
                          <td className="p-3">
                            <span className={`px-2 py-0.5 rounded-full text-[11px] font-black border ${
                              act.session === 'Morning'
                                ? 'bg-amber-50 text-amber-700 border-amber-200'
                                : 'bg-blue-50 text-blue-700 border-blue-200'
                            }`}>
                              {act.session}
                            </span>
                          </td>
                          <td className="p-3 text-slate-700 font-medium">{act.subject}</td>
                          <td className="p-3 font-mono font-bold text-emerald-700">{act.classSection}</td>
                          <td className="p-3 text-center font-bold text-slate-800">{act.totalMarked}</td>
                          <td className="p-3 text-center">
                            <span className="font-black text-emerald-700">{act.presentCount}</span>
                            <span className="text-slate-400 font-medium"> / {act.totalMarked}</span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="text-center py-8 border-2 border-dashed border-slate-200 rounded-2xl">
                  <Activity className="w-10 h-10 text-slate-300 mx-auto mb-2" />
                  <p className="text-slate-500 font-bold text-sm">No attendance sessions recorded yet.</p>
                  <p className="text-slate-400 text-xs mt-1">Submit attendance for {classSection} to see activity here.</p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 1: ATTENDANCE MARKING */}
        {activeTab === 'attendance' && (
          <div className="space-y-6">

            {/* Time Restriction Alert */}
            {timeRestrictedError && (
              <div className="p-4 rounded-2xl bg-amber-50 border border-amber-300 text-amber-800 text-xs flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <ShieldAlert className="w-5 h-5 shrink-0 text-amber-600" />
                  <div>
                    <span className="font-black block">Attendance Window Closed</span>
                    <span>{timeRestrictedError}</span>
                  </div>
                </div>
                <span className="text-[11px] bg-amber-100 px-3 py-1 rounded-full font-semibold border border-amber-300">
                  Enable "Test Time Bypass" in header to test outside live window.
                </span>
              </div>
            )}

            {/* Feedback */}
            {feedback && (
              <div className={`p-4 rounded-2xl border text-xs flex items-start gap-3 font-medium ${
                feedback.type === 'success' ? 'bg-emerald-50 border-emerald-300 text-emerald-800' :
                feedback.type === 'warning' ? 'bg-amber-50 border-amber-300 text-amber-800' :
                'bg-red-50 border-red-300 text-red-800'
              }`}>
                {feedback.type === 'success' ? <CheckCircle2 className="w-5 h-5 shrink-0 text-emerald-600" /> :
                 feedback.type === 'warning' ? <AlertTriangle className="w-5 h-5 shrink-0 text-amber-600" /> :
                 <AlertCircle className="w-5 h-5 shrink-0 text-red-600" />}
                <span>{feedback.message}</span>
              </div>
            )}

            {/* Mark Attendance Table */}
            <div className="bg-white border border-slate-200 shadow-sm p-6 rounded-3xl space-y-4">
              <div className="flex items-center justify-between flex-wrap gap-3">
                <div className="flex items-center gap-2">
                  <span className="w-6 h-6 rounded-full bg-emerald-600 text-white text-xs font-black flex items-center justify-center">✓</span>
                  <h3 className="text-sm font-black text-slate-800">
                    Mark Student Attendance — {subject} ({session})
                  </h3>
                </div>

                {!isWithinWindow && (
                  <span className="text-[11px] font-bold text-amber-700 bg-amber-50 border border-amber-300 px-3 py-1 rounded-full flex items-center gap-1">
                    🔒 Locked — Outside Attendance Window
                  </span>
                )}

                {isWithinWindow && (
                  <div className="flex items-center gap-2">
                    <button type="button" onClick={markAllPresent}
                      className="px-3.5 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-xs font-bold border border-emerald-200 transition">
                      ✓ Mark All Present
                    </button>
                    <button type="button" onClick={markAllAbsent}
                      className="px-3.5 py-1.5 rounded-xl bg-red-50 hover:bg-red-100 text-red-700 text-xs font-bold border border-red-200 transition">
                      ✗ Mark All Absent
                    </button>
                  </div>
                )}
              </div>

              {/* Stats Bar */}
              <div className="flex flex-wrap gap-3">
                <div className="flex items-center gap-2 text-xs font-bold bg-slate-50 px-3 py-1.5 rounded-xl border border-slate-200">
                  <span className="w-2.5 h-2.5 rounded-full bg-slate-400"></span>
                  <span className="text-slate-500">Not Taken: <span className="text-slate-800">{notTakenCount}</span></span>
                </div>
                <div className="flex items-center gap-2 text-xs font-bold bg-emerald-50 px-3 py-1.5 rounded-xl border border-emerald-200">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500"></span>
                  <span className="text-emerald-700">Present: <span>{presentCount}</span></span>
                </div>
                <div className="flex items-center gap-2 text-xs font-bold bg-red-50 px-3 py-1.5 rounded-xl border border-red-200">
                  <span className="w-2.5 h-2.5 rounded-full bg-red-500"></span>
                  <span className="text-red-700">Absent: <span>{absentCount}</span></span>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b-2 border-slate-200 text-slate-600 font-black uppercase tracking-wide">
                    <tr>
                      <th className="p-3.5 rounded-l-xl">#</th>
                      <th className="p-3.5">Register No</th>
                      <th className="p-3.5">Student Name</th>
                      <th className="p-3.5">Parent Contact</th>
                      <th className="p-3.5 text-center">Attendance Status</th>
                      <th className="p-3.5 rounded-r-xl text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-700">
                    {loading ? (
                      <tr><td colSpan="6" className="text-center py-8 text-slate-400">Loading student list...</td></tr>
                    ) : students.length === 0 ? (
                      <tr>
                        <td colSpan="6" className="text-center py-8 text-slate-400 font-medium">
                          No students have been added to this class yet.
                        </td>
                      </tr>
                    ) : (
                      students.map((student, idx) => {
                        const status = attendanceRecords[student.id] || 'Not Taken';
                        return (
                          <tr key={student.id} className="hover:bg-slate-50 transition">
                            <td className="p-3.5 text-slate-400 font-bold">{idx + 1}</td>
                            <td className="p-3.5 font-mono font-black text-emerald-700">{student.register_number}</td>
                            <td className="p-3.5 font-bold text-slate-900">{student.name}</td>
                            <td className="p-3.5 text-slate-500">{student.parent_name} <span className="font-mono">({student.parent_mobile})</span></td>
                            <td className="p-3.5 text-center">
                              <div className={`inline-flex p-1 rounded-xl border gap-1 ${
                                isWithinWindow
                                  ? 'bg-slate-100 border-slate-200'
                                  : 'bg-slate-50 border-slate-100 opacity-50 cursor-not-allowed'
                              }`}>
                                <button type="button"
                                  disabled={!isWithinWindow}
                                  onClick={() => isWithinWindow && handleStatusToggle(student.id, 'Not Taken')}
                                  className={`px-3 py-1 rounded-lg font-bold flex items-center gap-1.5 transition text-xs ${
                                    status === 'Not Taken' ? 'bg-slate-500 text-white shadow-sm' : 'text-slate-400 hover:text-slate-600'
                                  } disabled:cursor-not-allowed`}>
                                  — Not Taken
                                </button>
                                <button type="button"
                                  disabled={!isWithinWindow}
                                  onClick={() => isWithinWindow && handleStatusToggle(student.id, 'Present')}
                                  className={`px-3 py-1 rounded-lg font-bold flex items-center gap-1.5 transition text-xs ${
                                    status === 'Present' ? 'bg-emerald-600 text-white shadow-sm' : 'text-slate-400 hover:text-emerald-600'
                                  } disabled:cursor-not-allowed`}>
                                  <CheckCircle2 className="w-3.5 h-3.5" /> Present
                                </button>
                                <button type="button"
                                  disabled={!isWithinWindow}
                                  onClick={() => isWithinWindow && handleStatusToggle(student.id, 'Absent')}
                                  className={`px-3 py-1 rounded-lg font-bold flex items-center gap-1.5 transition text-xs ${
                                    status === 'Absent' ? 'bg-red-600 text-white shadow-sm' : 'text-slate-400 hover:text-red-600'
                                  } disabled:cursor-not-allowed`}>
                                  <XCircle className="w-3.5 h-3.5" /> Absent
                                </button>
                              </div>
                            </td>
                            <td className="p-3.5 text-right space-x-1">
                              <button
                                onClick={() => openEditStudentModal(student)}
                                className="p-1.5 text-blue-600 hover:bg-blue-50 rounded-lg transition"
                                title="Edit Student Details"
                              >
                                <Edit className="w-4 h-4" />
                              </button>
                              <button
                                onClick={() => handleDeleteStudent(student.id, student.name)}
                                className="p-1.5 text-slate-400 hover:text-red-600 rounded-lg transition"
                                title="Delete Student"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Submit Attendance */}
            <div className="bg-white border border-slate-200 shadow-sm p-6 rounded-3xl">
              <div className="flex items-center gap-2 mb-3">
                <span className="w-6 h-6 rounded-full bg-emerald-600 text-white text-xs font-black flex items-center justify-center">▶</span>
                <h3 className="text-sm font-black text-slate-800">Submit Attendance Report</h3>
              </div>

              <div className="ml-8 flex items-center gap-4 flex-wrap">
                <button type="button" onClick={handleSubmitAttendance}
                  disabled={submitting || students.length === 0 || !isWithinWindow}
                  className="px-6 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-black flex items-center gap-2 shadow-lg shadow-emerald-600/25 transition disabled:opacity-50 disabled:cursor-not-allowed">
                  <FileText className="w-4 h-4" />
                  {submitting ? 'Saving Attendance...' : 'Submit Attendance to Head'}
                </button>
                {!isWithinWindow && (
                  <span className="text-xs text-amber-700 font-bold bg-amber-50 border border-amber-200 px-3 py-2 rounded-xl">
                    🔒 Attendance submission locked outside morning/afternoon window
                  </span>
                )}
                {isWithinWindow && notTakenCount > 0 && (
                  <span className="text-xs text-amber-700 font-bold bg-amber-50 border border-amber-200 px-3 py-2 rounded-xl">
                    ⚠ {notTakenCount} student(s) not marked yet
                  </span>
                )}
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: CLASS TIMETABLE — SEVEN PERIOD ROWS & PDF EXPORT (IMAGE 3) */}
        {activeTab === 'timetable' && (
          <div className="bg-white border border-slate-200 shadow-sm p-6 rounded-3xl space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h3 className="text-lg font-black text-slate-900 flex items-center gap-2">
                  <Clock className="w-5 h-5 text-emerald-600" /> Manage Class Timetable — {classSection}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">{deptShort} • {year} • {classSection}</p>
              </div>

              {/* Requirement 3 Buttons: Add Slot, Save Timetable, Export PDF */}
              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={() => openAddSlotForPeriod('Monday', 1, '09:00 - 10:00 AM')}
                  className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-2 shadow-lg shadow-emerald-600/20 transition"
                >
                  <Plus className="w-4 h-4" /> Add Timetable Slot
                </button>

                <button
                  type="button"
                  onClick={handleSaveAllTimetables}
                  disabled={savingTimetable}
                  className="px-4 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold flex items-center gap-2 shadow-md transition disabled:opacity-50"
                >
                  <Save className="w-4 h-4" /> {savingTimetable ? 'Saving...' : 'Save Timetable'}
                </button>

                <button
                  type="button"
                  onClick={downloadTimetablePDF}
                  className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold flex items-center gap-2 border border-slate-200 transition"
                >
                  <Download className="w-4 h-4" /> Export PDF
                </button>
              </div>
            </div>

            {/* Timetable Rows: Monday through Sunday, 7 periods for each day */}
            <div className="space-y-6">
              {WORKING_DAYS.map((day) => {
                const slots = getDayPeriodSlots(day);
                const scheduledSlots = slots.filter(s => s.item && s.item.subject);

                return (
                  <div key={day} className="space-y-3">
                    {/* Day Header Row (Image 3) */}
                    <div className="flex items-center gap-3">
                      <span className="text-xs font-black text-slate-700 uppercase tracking-widest bg-slate-100 border border-slate-200 px-3.5 py-1 rounded-full shadow-xs">
                        {day}
                      </span>
                      <div className="flex-1 h-px bg-slate-200" />
                      <span className="text-[11px] font-bold text-slate-400 bg-slate-50 px-2.5 py-0.5 rounded-md border border-slate-200">
                        {scheduledSlots.length} period{scheduledSlots.length !== 1 ? 's' : ''}
                      </span>
                    </div>

                    {/* 7 Periods Grid for this day */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-3">
                      {slots.map((slotData, pIdx) => {
                        const periodNum = pIdx + 1;
                        const defaultTime = slotData.defaultTime;
                        const item = slotData.item;

                        if (item && item.subject) {
                          return (
                            <div
                              key={item.id || `${day}-${pIdx}`}
                              className="bg-white border-2 border-slate-200 hover:border-emerald-300 p-3.5 rounded-2xl space-y-2 relative group hover:shadow-md transition-all flex flex-col justify-between"
                            >
                              <div className="flex items-center justify-between gap-1">
                                <span className="text-[11px] bg-emerald-50 text-emerald-700 border border-emerald-200 px-2 py-0.5 rounded font-mono font-bold truncate">
                                  {item.session_time || defaultTime}
                                </span>
                                <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition">
                                  <button
                                    onClick={() => openEditTimetableModal(item, day, periodNum)}
                                    className="p-1 text-slate-400 hover:text-blue-600 rounded transition"
                                    title="Edit Slot"
                                  >
                                    <Edit className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    onClick={() => handleDeleteTimetable(item.id)}
                                    className="p-1 text-slate-400 hover:text-red-600 rounded transition"
                                    title="Delete Slot"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </div>

                              <div>
                                <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 block mb-0.5">
                                  Period {periodNum}
                                </span>
                                <h4 className="text-sm font-black text-slate-900 leading-snug line-clamp-2">
                                  {item.subject}
                                </h4>
                              </div>

                              <div className="text-[11px] text-slate-500 flex items-center justify-between pt-2 border-t border-slate-100">
                                <span className="truncate">👤 {item.faculty_name || user?.name || 'saran'}</span>
                                <span className="text-amber-800 font-bold bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200 shrink-0">
                                  🚪 {item.room || '301'}
                                </span>
                              </div>
                            </div>
                          );
                        }

                        // Empty period slot (allows quick assignment)
                        return (
                          <div
                            key={`${day}-${pIdx}`}
                            onClick={() => openAddSlotForPeriod(day, periodNum, defaultTime)}
                            className="bg-slate-50/70 hover:bg-emerald-50/50 border-2 border-dashed border-slate-200 hover:border-emerald-400 p-3.5 rounded-2xl flex flex-col justify-between cursor-pointer transition-all group min-h-[110px]"
                          >
                            <div className="flex items-center justify-between">
                              <span className="text-[10px] bg-slate-100 group-hover:bg-emerald-100 text-slate-500 group-hover:text-emerald-700 px-2 py-0.5 rounded font-mono font-bold transition">
                                {defaultTime}
                              </span>
                              <span className="text-[10px] font-bold text-slate-400">P{periodNum}</span>
                            </div>

                            <div className="my-2 text-center">
                              <span className="inline-flex items-center gap-1 text-xs font-bold text-slate-400 group-hover:text-emerald-700 transition">
                                <Plus className="w-3.5 h-3.5" /> Set Subject
                              </span>
                            </div>

                            <div className="text-[10px] text-center text-slate-400 font-medium">
                              Free Period
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 3: EXAM SCHEDULE MANAGEMENT */}
        {activeTab === 'exam' && (
          <div className="bg-white border border-slate-200 shadow-sm p-6 rounded-3xl space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h3 className="text-lg font-black text-slate-900 flex items-center gap-2">
                  <FileText className="w-5 h-5 text-emerald-600" /> Manage Exam Schedule — {classSection}
                </h3>
                <p className="text-xs text-slate-500">{deptShort} • Semester Examination Schedule</p>
              </div>

              <button onClick={() => setShowAddExamModal(true)}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-2 shadow-lg shadow-emerald-600/20 transition">
                <Plus className="w-4 h-4" /> Add Exam Entry
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead className="bg-slate-50 border-b-2 border-slate-200 text-slate-600 font-black uppercase tracking-wide">
                  <tr>
                    <th className="p-3.5 rounded-l-xl">Exam Date</th>
                    <th className="p-3.5">Subject</th>
                    <th className="p-3.5">Exam Time</th>
                    <th className="p-3.5">Semester</th>
                    <th className="p-3.5">Exam Hall</th>
                    <th className="p-3.5 rounded-r-xl text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {examTimetables.length === 0 ? (
                    <tr><td colSpan="6" className="text-center py-8 text-slate-400">No exam schedule entries created yet. Click "Add Exam Entry" to add one.</td></tr>
                  ) : (
                    examTimetables.map((exam) => (
                      <tr key={exam.id} className="hover:bg-slate-50 transition">
                        <td className="p-3.5 font-mono font-black text-emerald-700">{exam.exam_date}</td>
                        <td className="p-3.5 font-bold text-slate-900">{exam.subject}</td>
                        <td className="p-3.5 font-mono text-slate-600">{exam.exam_time}</td>
                        <td className="p-3.5 text-slate-600">{exam.semester}</td>
                        <td className="p-3.5 font-bold text-blue-700">{exam.exam_hall || 'Main Hall'}</td>
                        <td className="p-3.5 text-right">
                          <button
                            onClick={() => handleDeleteExam(exam.id)}
                            className="p-1.5 text-slate-400 hover:text-red-600 rounded-lg transition"
                            title="Delete Exam Slot"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

      </main>

      {/* MODAL 1: ADD NEW STUDENT (Direct registration for Req 1 & 2) */}
      {renderAddStudentModal()}

      {/* MODAL 2: EDIT STUDENT DETAILS */}
      {showEditStudentModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white max-w-xl w-full p-6 rounded-3xl border border-slate-200 shadow-2xl space-y-4 relative max-h-[90vh] overflow-y-auto">
            <button onClick={() => setShowEditStudentModal(false)} className="absolute top-5 right-5 text-slate-400 hover:text-slate-600">
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-blue-600 text-white flex items-center justify-center shadow-md">
                <Edit className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-lg font-black text-slate-900">Edit Student Record & Details</h3>
                <p className="text-xs text-slate-500">Update student credentials, contact info, department, or class section.</p>
              </div>
            </div>

            <form onSubmit={handleEditStudentSubmit} className="space-y-3.5 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-bold mb-1 uppercase tracking-wide">Register Number</label>
                  <input type="text" required
                    value={studentForm.registerNumber}
                    onChange={(e) => setStudentForm({ ...studentForm, registerNumber: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-slate-900 font-medium" />
                </div>
                <div>
                  <label className="block text-slate-700 font-bold mb-1 uppercase tracking-wide">Full Name</label>
                  <input type="text" required
                    value={studentForm.name}
                    onChange={(e) => setStudentForm({ ...studentForm, name: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-slate-900 font-medium" />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-slate-700 font-bold mb-1 uppercase tracking-wide">Department</label>
                  <input type="text" required
                    value={studentForm.department}
                    onChange={(e) => setStudentForm({ ...studentForm, department: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-slate-900 font-medium" />
                </div>
                <div>
                  <label className="block text-slate-700 font-bold mb-1 uppercase tracking-wide">Year of Study</label>
                  <select required
                    value={studentForm.year}
                    onChange={(e) => setStudentForm({ ...studentForm, year: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-slate-900 font-medium cursor-pointer">
                    <option value="1st Year">1st Year</option>
                    <option value="2nd Year">2nd Year</option>
                    <option value="3rd Year">3rd Year</option>
                    <option value="4th Year">4th Year</option>
                  </select>
                </div>
                <div>
                  <label className="block text-slate-700 font-bold mb-1 uppercase tracking-wide">Class Section</label>
                  <input type="text" required
                    value={studentForm.classSection}
                    onChange={(e) => setStudentForm({ ...studentForm, classSection: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-slate-900 font-medium" />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-bold mb-1 uppercase tracking-wide">Student Email</label>
                  <input type="email" required
                    value={studentForm.email}
                    onChange={(e) => setStudentForm({ ...studentForm, email: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-slate-900 font-medium" />
                </div>
                <div>
                  <label className="block text-slate-700 font-bold mb-1 uppercase tracking-wide">Student Phone / Mobile</label>
                  <input type="text"
                    value={studentForm.studentMobile || ''}
                    onChange={(e) => setStudentForm({ ...studentForm, studentMobile: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-slate-900 font-medium" />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-bold mb-1 uppercase tracking-wide">Parent Full Name</label>
                  <input type="text" required
                    value={studentForm.parentName}
                    onChange={(e) => setStudentForm({ ...studentForm, parentName: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-slate-900 font-medium" />
                </div>
                <div>
                  <label className="block text-slate-700 font-bold mb-1 uppercase tracking-wide">Parent Mobile (SMS Alerts)</label>
                  <input type="text" required
                    value={studentForm.parentMobile}
                    onChange={(e) => setStudentForm({ ...studentForm, parentMobile: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-slate-900 font-medium" />
                </div>
              </div>

              <div>
                <label className="block text-slate-700 font-bold mb-1 uppercase tracking-wide">🔑 Reset Password (leave blank to keep current)</label>
                <input type="password"
                  placeholder="••••••••  (leave blank to keep current password)"
                  value={studentForm.password || ''}
                  onChange={(e) => setStudentForm({ ...studentForm, password: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-slate-900 font-medium" />
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t border-slate-100">
                <button type="button" onClick={() => setShowEditStudentModal(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 text-slate-600 hover:bg-slate-200 font-bold transition">
                  Cancel
                </button>
                <button type="submit"
                  className="px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold shadow-md transition">
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 3: ADD/EDIT TIMETABLE SLOT */}
      {showAddTtModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white max-w-lg w-full p-6 rounded-3xl border border-slate-200 shadow-2xl space-y-4 relative">
            <button onClick={() => setShowAddTtModal(false)} className="absolute top-5 right-5 text-slate-400 hover:text-slate-600">
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shadow-md">
                <Clock className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-lg font-black text-slate-900">
                  {newTt.id ? 'Edit Timetable Slot' : 'Add Class Timetable Slot'}
                </h3>
                <p className="text-xs text-slate-500">Configure schedule entry for {classSection} ({year}).</p>
              </div>
            </div>

            <form onSubmit={handleAddTimetableSubmit} className="space-y-3.5 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-bold mb-1 uppercase tracking-wide">Day of Week</label>
                  <select value={newTt.dayOfWeek} onChange={(e) => setNewTt({ ...newTt, dayOfWeek: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-slate-900 font-medium">
                    {WORKING_DAYS.map(d => (
                      <option key={d} value={d}>{d}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-slate-700 font-bold mb-1 uppercase tracking-wide">Period</label>
                  <select
                    value={newTt.periodNumber}
                    onChange={(e) => {
                      const pNum = parseInt(e.target.value, 10);
                      const stdTime = STANDARD_PERIODS[pNum - 1]?.time || '09:00 - 10:00 AM';
                      setNewTt({ ...newTt, periodNumber: pNum, sessionTime: stdTime });
                    }}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-slate-900 font-medium">
                    {STANDARD_PERIODS.map(p => (
                      <option key={p.id} value={p.id}>{p.name} ({p.time})</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-slate-700 font-bold mb-1 uppercase tracking-wide">Session Time Slot</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. 09:00 - 10:00 AM"
                  value={newTt.sessionTime}
                  onChange={(e) => setNewTt({ ...newTt, sessionTime: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-slate-900 font-medium"
                />
              </div>

              <div>
                <label className="block text-slate-700 font-bold mb-1 uppercase tracking-wide">Subject Name</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Database Management Systems / java"
                  value={newTt.subject}
                  onChange={(e) => setNewTt({ ...newTt, subject: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-slate-900 font-medium"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-bold mb-1 uppercase tracking-wide">Faculty Name</label>
                  <input
                    type="text"
                    required
                    placeholder="saran"
                    value={newTt.facultyName}
                    onChange={(e) => setNewTt({ ...newTt, facultyName: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-slate-900 font-medium"
                  />
                </div>
                <div>
                  <label className="block text-slate-700 font-bold mb-1 uppercase tracking-wide">Classroom / Room</label>
                  <input
                    type="text"
                    required
                    placeholder="301 / Lab 1"
                    value={newTt.room}
                    onChange={(e) => setNewTt({ ...newTt, room: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-slate-900 font-medium"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t border-slate-100">
                <button type="button" onClick={() => setShowAddTtModal(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 text-slate-600 hover:bg-slate-200 font-bold transition">
                  Cancel
                </button>
                <button type="submit"
                  className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold shadow-md transition">
                  Save Slot
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 4: ADD EXAM ENTRY */}
      {showAddExamModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white max-w-lg w-full p-6 rounded-3xl border border-slate-200 shadow-2xl space-y-4 relative">
            <button onClick={() => setShowAddExamModal(false)} className="absolute top-5 right-5 text-slate-400 hover:text-slate-600">
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shadow-md">
                <FileText className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-lg font-black text-slate-900">Add Exam Schedule Entry</h3>
                <p className="text-xs text-slate-500">Create examination timetable entry for students.</p>
              </div>
            </div>

            <form onSubmit={handleAddExamSubmit} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-bold mb-1 uppercase tracking-wide">Exam Date</label>
                  <input type="date" required
                    value={newExam.examDate}
                    onChange={(e) => setNewExam({ ...newExam, examDate: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-slate-900 font-medium" />
                </div>
                <div>
                  <label className="block text-slate-700 font-bold mb-1 uppercase tracking-wide">Exam Timing</label>
                  <input type="text" required placeholder="10:00 AM - 01:00 PM"
                    value={newExam.examTime}
                    onChange={(e) => setNewExam({ ...newExam, examTime: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-slate-900 font-medium" />
                </div>
              </div>

              <div>
                <label className="block text-slate-700 font-bold mb-1 uppercase tracking-wide">Subject</label>
                <input type="text" required placeholder="Database Management Systems"
                  value={newExam.subject}
                  onChange={(e) => setNewExam({ ...newExam, subject: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-slate-900 font-medium" />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-700 font-bold mb-1 uppercase tracking-wide">Semester</label>
                  <input type="text" required placeholder="Semester 5"
                    value={newExam.semester}
                    onChange={(e) => setNewExam({ ...newExam, semester: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-slate-900 font-medium" />
                </div>
                <div>
                  <label className="block text-slate-700 font-bold mb-1 uppercase tracking-wide">Examination Hall</label>
                  <input type="text" required placeholder="Main Exam Hall A"
                    value={newExam.examHall}
                    onChange={(e) => setNewExam({ ...newExam, examHall: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-slate-900 font-medium" />
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t border-slate-100">
                <button type="button" onClick={() => setShowAddExamModal(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 text-slate-600 hover:bg-slate-200 font-bold transition">
                  Cancel
                </button>
                <button type="submit"
                  className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold shadow-md transition">
                  Save Exam Entry
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );

  // Common Direct Add Student Modal Renderer (Req 1 & 2)
  function renderAddStudentModal() {
    if (!showAddStudentModal) return null;

    return (
      <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
        <div className="bg-white max-w-xl w-full p-6 sm:p-7 rounded-3xl border border-slate-200 shadow-2xl space-y-4 relative max-h-[90vh] overflow-y-auto">
          <button
            onClick={() => setShowAddStudentModal(false)}
            className="absolute top-5 right-5 text-slate-400 hover:text-slate-600"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shadow-md">
              <UserPlus className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg font-black text-slate-900">Direct Student Registration</h3>
              <p className="text-xs text-slate-500">Register new student record directly into the database.</p>
            </div>
          </div>

          {studentSubmitError && (
            <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2 font-medium">
              <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
              <span>{studentSubmitError}</span>
            </div>
          )}

          {studentSubmitSuccess && (
            <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2 font-medium">
              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
              <span>{studentSubmitSuccess}</span>
            </div>
          )}

          <form onSubmit={handleAddStudentSubmit} className="space-y-3.5 text-xs">
            {/* Register No & Full Name */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-slate-700 font-bold mb-1 uppercase tracking-wide">Register Number *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. 23cs111 / CSE002"
                  value={studentForm.registerNumber}
                  onChange={(e) => setStudentForm({ ...studentForm, registerNumber: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-slate-900 font-medium"
                />
              </div>
              <div>
                <label className="block text-slate-700 font-bold mb-1 uppercase tracking-wide">Full Name *</label>
                <input
                  type="text"
                  required
                  placeholder="Student Full Name"
                  value={studentForm.name}
                  onChange={(e) => setStudentForm({ ...studentForm, name: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-slate-900 font-medium"
                />
              </div>
            </div>

            {/* Department, Academic Year, Year of Study & Class Section */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-slate-700 font-bold mb-1 uppercase tracking-wide">Department *</label>
                <select
                  required
                  value={studentForm.department}
                  onChange={(e) => setStudentForm({ ...studentForm, department: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-slate-900 font-medium">
                  <option value="Computer Science & Engineering">Computer Science & Engineering</option>
                  <option value="Information Technology">Information Technology</option>
                  <option value="Electronics & Communication">Electronics & Communication</option>
                  <option value="Mechanical Engineering">Mechanical Engineering</option>
                </select>
              </div>

              <div>
                <label className="block text-slate-700 font-bold mb-1 uppercase tracking-wide">Academic Year *</label>
                <select
                  required
                  value={studentForm.academicYear}
                  onChange={(e) => setStudentForm({ ...studentForm, academicYear: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-slate-900 font-medium">
                  <option value="2026 - 2027">2026 - 2027</option>
                  <option value="2025 - 2026">2025 - 2026</option>
                  <option value="2024 - 2025">2024 - 2025</option>
                </select>
              </div>

              <div>
                <label className="block text-slate-700 font-bold mb-1 uppercase tracking-wide">Year of Study *</label>
                <select
                  required
                  value={studentForm.year}
                  onChange={(e) => setStudentForm({ ...studentForm, year: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-slate-900 font-medium">
                  <option value="1st Year">1st Year</option>
                  <option value="2nd Year">2nd Year</option>
                  <option value="3rd Year">3rd Year</option>
                  <option value="4th Year">4th Year</option>
                </select>
              </div>

              <div>
                <label className="block text-slate-700 font-bold mb-1 uppercase tracking-wide">Class Section *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. CSE-c / CSE-A"
                  value={studentForm.classSection}
                  onChange={(e) => setStudentForm({ ...studentForm, classSection: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-slate-900 font-medium"
                />
              </div>
            </div>

            {/* Student Email & Student Mobile */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-slate-700 font-bold mb-1 uppercase tracking-wide">Student Email *</label>
                <input
                  type="email"
                  required
                  placeholder="student@gmail.com"
                  value={studentForm.email}
                  onChange={(e) => setStudentForm({ ...studentForm, email: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-slate-900 font-medium"
                />
              </div>
              <div>
                <label className="block text-slate-700 font-bold mb-1 uppercase tracking-wide">Student Mobile / Phone</label>
                <input
                  type="text"
                  placeholder="9876543210"
                  value={studentForm.studentMobile || ''}
                  onChange={(e) => setStudentForm({ ...studentForm, studentMobile: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-slate-900 font-medium"
                />
              </div>
            </div>

            {/* Parent Details */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-slate-700 font-bold mb-1 uppercase tracking-wide">Parent Full Name *</label>
                <input
                  type="text"
                  required
                  placeholder="Parent Name"
                  value={studentForm.parentName}
                  onChange={(e) => setStudentForm({ ...studentForm, parentName: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-slate-900 font-medium"
                />
              </div>
              <div>
                <label className="block text-slate-700 font-bold mb-1 uppercase tracking-wide">Parent Mobile (SMS Alerts) *</label>
                <input
                  type="text"
                  required
                  placeholder="9876543219"
                  value={studentForm.parentMobile}
                  onChange={(e) => setStudentForm({ ...studentForm, parentMobile: e.target.value })}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-slate-900 font-medium"
                />
              </div>
            </div>

            {/* Password */}
            <div>
              <label className="block text-slate-700 font-bold mb-1 uppercase tracking-wide">🔑 Student Password</label>
              <input
                type="password"
                placeholder="student123"
                value={studentForm.password || ''}
                onChange={(e) => setStudentForm({ ...studentForm, password: e.target.value })}
                className="w-full bg-slate-50 border border-slate-300 rounded-xl p-2.5 text-slate-900 font-medium"
              />
              <p className="text-[11px] text-slate-400 mt-1">Default is "student123" if left blank. Share this login password with the student.</p>
            </div>

            <div className="flex justify-end gap-3 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setShowAddStudentModal(false)}
                className="px-4 py-2 rounded-xl bg-slate-100 text-slate-600 hover:bg-slate-200 font-bold transition"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold shadow-md transition"
              >
                Register Student
              </button>
            </div>
          </form>
        </div>
      </div>
    );
  }
}
