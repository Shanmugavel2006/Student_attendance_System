import pool, { isUsingMySQL, mockStore } from '../config/db.js';
import { sendParentAbsenceSMS } from '../config/sms.js';

/**
 * Head / Central Department Dashboard Overview Stats
 * 100% dynamic calculations from actual database records using period-based attendance
 */
export const getHeadDashboardStats = async (req, res) => {
  let totalStudents = 0;
  let totalStaff = 0;
  let totalAttendanceSessions = 0;
  let overallPercentage = 0;
  let recentAbsents = [];
  let departmentRates = [];

  if (isUsingMySQL && pool) {
    try {
      const [[{ stdCount }]] = await pool.query(`SELECT COUNT(*) as stdCount FROM students`);
      totalStudents = stdCount;

      const [[{ stfCount }]] = await pool.query(`SELECT COUNT(*) as stfCount FROM users WHERE role = 'staff'`);
      totalStaff = stfCount;

      // Count distinct attendance sessions (unique date+session+class combinations)
      const [[{ sessionCount }]] = await pool.query(`
        SELECT COUNT(DISTINCT CONCAT(attendance_date, '|', session, '|', class_section, '|', subject)) as sessionCount
        FROM attendance
      `);
      totalAttendanceSessions = sessionCount || 0;

      // Overall percentage using period-based calculation
      const [[attStats]] = await pool.query(`
        SELECT
          COALESCE(SUM(periods), 0) as totalScheduled,
          COALESCE(SUM(present_periods), 0) as totalPresent
        FROM attendance
      `);
      const totalScheduled = Number(attStats?.totalScheduled || 0);
      const totalPresent = Number(attStats?.totalPresent || 0);
      overallPercentage = totalScheduled > 0
        ? Number(((totalPresent / totalScheduled) * 100).toFixed(1))
        : 0;

      // Dynamic department attendance rates from actual attendance records
      const [deptRows] = await pool.query(`
        SELECT
          department as name,
          COALESCE(SUM(periods), 0) as totalScheduled,
          COALESCE(SUM(present_periods), 0) as totalPresent
        FROM attendance
        WHERE department IS NOT NULL AND department != ''
        GROUP BY department
      `);
      departmentRates = deptRows.map(r => ({
        name: r.name,
        rate: Number(r.totalScheduled) > 0
          ? Number(((Number(r.totalPresent) / Number(r.totalScheduled)) * 100).toFixed(1))
          : 0
      }));

      const [absentRows] = await pool.query(
        `SELECT a.*, s.name as student_name, s.parent_mobile
         FROM attendance a
         JOIN students s ON a.student_id = s.id
         WHERE a.status = 'Absent'
         ORDER BY a.created_at DESC LIMIT 10`
      );
      recentAbsents = absentRows;
    } catch (err) {
      console.error('Error fetching Head stats from MySQL:', err);
    }
  } else {
    // In-memory mock fallback
    totalStudents = mockStore.students.length;
    totalStaff = mockStore.users.filter(u => u.role === 'staff').length;
    const uniqueSessions = new Set(mockStore.attendance.map(a => `${a.attendance_date}|${a.session}|${a.class_section}|${a.subject}`));
    totalAttendanceSessions = uniqueSessions.size;
    const totalScheduled = mockStore.attendance.reduce((s, a) => s + (a.periods || (a.session === 'Morning' ? 4 : 3)), 0);
    const totalPresent = mockStore.attendance.reduce((s, a) => s + (a.present_periods || (a.status === 'Present' ? (a.periods || (a.session === 'Morning' ? 4 : 3)) : 0)), 0);
    overallPercentage = totalScheduled > 0 ? Number(((totalPresent / totalScheduled) * 100).toFixed(1)) : 0;
    recentAbsents = mockStore.attendance
      .filter(a => a.status === 'Absent')
      .map(a => {
        const std = mockStore.students.find(s => s.id === a.student_id);
        return {
          ...a,
          student_name: std ? std.name : (a.register_number || 'Unknown'),
          parent_mobile: std ? std.parent_mobile : 'N/A'
        };
      });
  }

  return res.json({
    success: true,
    stats: {
      totalStudents,
      totalStaff,
      totalAttendanceSessions,
      overallPercentage,
      recentAbsents,
      departmentRates
    }
  });
};

/**
 * Year-Wise Attendance Analysis for HOD Dashboard
 * Returns attendance percentage for 1st, 2nd, 3rd, 4th Year separately
 */
export const getYearWiseAttendance = async (req, res) => {
  const YEAR_LABELS = ['1st Year', '2nd Year', '3rd Year', '4th Year'];
  let yearData = [];

  if (isUsingMySQL && pool) {
    try {
      const [rows] = await pool.query(`
        SELECT
          a.year,
          COUNT(DISTINCT s.id) as totalStudents,
          COALESCE(SUM(a.periods), 0) as totalScheduled,
          COALESCE(SUM(a.present_periods), 0) as totalPresent
        FROM attendance a
        JOIN students s ON a.student_id = s.id
        WHERE a.year IN ('1st Year', '2nd Year', '3rd Year', '4th Year')
        GROUP BY a.year
        ORDER BY FIELD(a.year, '1st Year', '2nd Year', '3rd Year', '4th Year')
      `);

      // Build full set with all 4 years — fill 0 for years with no records
      yearData = YEAR_LABELS.map(label => {
        const found = rows.find(r => r.year === label);
        if (!found) {
          return {
            year: label,
            totalStudents: 0,
            totalScheduled: 0,
            totalPresent: 0,
            attendanceRate: null,
            hasData: false
          };
        }
        const sched = Number(found.totalScheduled);
        const present = Number(found.totalPresent);
        return {
          year: label,
          totalStudents: Number(found.totalStudents),
          totalScheduled: sched,
          totalPresent: present,
          attendanceRate: sched > 0 ? Number(((present / sched) * 100).toFixed(1)) : null,
          hasData: sched > 0
        };
      });
    } catch (err) {
      console.error('Error fetching year-wise attendance:', err);
      yearData = YEAR_LABELS.map(label => ({
        year: label, totalStudents: 0, totalScheduled: 0, totalPresent: 0, attendanceRate: null, hasData: false
      }));
    }
  } else {
    // Mock fallback
    yearData = YEAR_LABELS.map(label => {
      const recs = mockStore.attendance.filter(a => a.year === label);
      const totalScheduled = recs.reduce((s, a) => s + (a.periods || (a.session === 'Morning' ? 4 : 3)), 0);
      const totalPresent = recs.reduce((s, a) => s + (a.present_periods || (a.status === 'Present' ? (a.periods || (a.session === 'Morning' ? 4 : 3)) : 0)), 0);
      const students = new Set(recs.map(a => a.student_id));
      return {
        year: label,
        totalStudents: students.size,
        totalScheduled,
        totalPresent,
        attendanceRate: totalScheduled > 0 ? Number(((totalPresent / totalScheduled) * 100).toFixed(1)) : null,
        hasData: totalScheduled > 0
      };
    });
  }

  return res.json({ success: true, yearWise: yearData });
};

/**
 * Staff Dashboard Statistics
 * Returns stats scoped to the authenticated staff member's assigned class
 */
export const getStaffDashboardStats = async (req, res) => {
  const staffUser = req.user;
  const today = new Date().toISOString().split('T')[0];

  let stats = {
    assignedDepartment: staffUser.department || '',
    assignedYear: staffUser.year || '',
    assignedClassSection: staffUser.class_section || '',
    totalStudents: 0,
    todaySessions: 0,
    attendancePending: 0,
    todayAttendanceRate: null,
    recentActivity: []
  };

  if (isUsingMySQL && pool) {
    try {
      const dept = staffUser.department;
      const yr = staffUser.year;
      const cls = staffUser.class_section;

      if (dept && yr && cls && yr !== 'All' && cls !== 'All') {
        // Total students in assigned class
        const [[{ stdCount }]] = await pool.query(
          `SELECT COUNT(*) as stdCount FROM students WHERE department = ? AND year = ? AND class_section = ?`,
          [dept, yr, cls]
        );
        stats.totalStudents = stdCount;

        // Today's completed sessions (distinct date+session+subject combos marked by this staff)
        const [[{ sessionsDone }]] = await pool.query(`
          SELECT COUNT(DISTINCT CONCAT(session, '|', subject)) as sessionsDone
          FROM attendance
          WHERE department = ? AND year = ? AND class_section = ? AND attendance_date = ? AND marked_by = ?
        `, [dept, yr, cls, today, staffUser.id]);
        stats.todaySessions = sessionsDone || 0;

        // Attendance pending: 2 sessions per day (Morning + Afternoon), minus done
        stats.attendancePending = Math.max(0, 2 - stats.todaySessions);

        // Today's attendance rate for sessions done today
        const [[todayStats]] = await pool.query(`
          SELECT
            COALESCE(SUM(periods), 0) as sched,
            COALESCE(SUM(present_periods), 0) as present
          FROM attendance
          WHERE department = ? AND year = ? AND class_section = ? AND attendance_date = ?
        `, [dept, yr, cls, today]);
        const sched = Number(todayStats?.sched || 0);
        const present = Number(todayStats?.present || 0);
        stats.todayAttendanceRate = sched > 0 ? Number(((present / sched) * 100).toFixed(1)) : null;

        // Recent attendance activity (last 10 sessions submitted by this staff)
        const [recentRows] = await pool.query(`
          SELECT
            attendance_date,
            session,
            subject,
            class_section,
            COUNT(*) as totalMarked,
            SUM(CASE WHEN status = 'Present' THEN 1 ELSE 0 END) as presentCount,
            MAX(created_at) as submittedAt
          FROM attendance
          WHERE marked_by = ? AND department = ? AND year = ? AND class_section = ?
          GROUP BY attendance_date, session, subject, class_section
          ORDER BY attendance_date DESC, MAX(created_at) DESC
          LIMIT 10
        `, [staffUser.id, dept, yr, cls]);
        stats.recentActivity = recentRows.map(r => ({
          date: r.attendance_date,
          session: r.session,
          subject: r.subject,
          classSection: r.class_section,
          totalMarked: r.totalMarked,
          presentCount: r.presentCount,
          submittedAt: r.submittedAt
        }));
      }
    } catch (err) {
      console.error('Error fetching staff dashboard stats:', err);
    }
  } else {
    // Mock fallback
    const dept = staffUser.department;
    const yr = staffUser.year;
    const cls = staffUser.class_section;
    const students = mockStore.students.filter(s => s.department === dept && s.year === yr && s.class_section === cls);
    stats.totalStudents = students.length;
    const todayRecs = mockStore.attendance.filter(a => a.department === dept && a.year === yr && a.class_section === cls && a.attendance_date === today);
    const todaySessions = new Set(todayRecs.map(a => `${a.session}|${a.subject}`));
    stats.todaySessions = todaySessions.size;
    stats.attendancePending = Math.max(0, 2 - stats.todaySessions);
    const sched = todayRecs.reduce((s, a) => s + (a.periods || (a.session === 'Morning' ? 4 : 3)), 0);
    const present = todayRecs.reduce((s, a) => s + (a.present_periods || 0), 0);
    stats.todayAttendanceRate = sched > 0 ? Number(((present / sched) * 100).toFixed(1)) : null;
  }

  return res.json({ success: true, stats });
};



/**
 * Filtered Attendance Reports for Head / Central Dept
 * Only returns actual records from database; no dummy fallbacks
 */
export const getAttendanceReports = async (req, res) => {
  const { department, year, classSection, subject, date } = req.query;

  let records = [];

  if (isUsingMySQL && pool) {
    try {
      let query = `SELECT a.*, s.name as student_name, s.register_number, s.parent_mobile 
                   FROM attendance a 
                   JOIN students s ON a.student_id = s.id 
                   WHERE 1=1`;
      const params = [];

      if (department) { query += ` AND a.department = ?`; params.push(department); }
      if (year) { query += ` AND a.year = ?`; params.push(year); }
      if (classSection) { query += ` AND a.class_section = ?`; params.push(classSection); }
      if (subject) { query += ` AND a.subject = ?`; params.push(subject); }
      if (date) { query += ` AND a.attendance_date = ?`; params.push(date); }

      query += ` ORDER BY a.attendance_date DESC, a.session ASC`;

      const [rows] = await pool.query(query, params);
      records = rows;
    } catch (err) {
      console.error('Error fetching attendance reports from MySQL:', err);
    }
  } else {
    records = mockStore.attendance.filter(a => {
      if (department && a.department !== department) return false;
      if (year && a.year !== year) return false;
      if (classSection && a.class_section !== classSection) return false;
      if (subject && a.subject !== subject) return false;
      if (date && a.attendance_date !== date) return false;
      return true;
    }).map(a => {
      const std = mockStore.students.find(s => s.id === a.student_id);
      return {
        ...a,
        student_name: std ? std.name : (a.register_number || 'Unknown'),
        parent_mobile: std ? std.parent_mobile : 'N/A'
      };
    });
  }

  return res.json({ success: true, reports: records });
};

/**
 * Fetch SMS parent notification logs for Central Department auditing
 */
export const getSmsLogs = async (req, res) => {
  let logs = [];

  if (isUsingMySQL && pool) {
    try {
      const [rows] = await pool.query(`SELECT * FROM sms_logs ORDER BY sent_at DESC LIMIT 50`);
      logs = rows;
    } catch (err) {
      console.error('Error fetching SMS logs from MySQL:', err);
    }
  } else {
    logs = mockStore.sms_logs;
  }

  return res.json({ success: true, logs });
};

/**
 * Head manually sends SMS to parent of a specific absent student
 */
export const headSendSMS = async (req, res) => {
  const { studentId, registerNumber, studentName, parentMobile, date, session, department, classSection } = req.body;

  if (!parentMobile || !studentName) {
    return res.status(400).json({ success: false, message: 'Student and parent details required.' });
  }

  try {
    const smsRes = await sendParentAbsenceSMS({
      studentName,
      registerNumber,
      parentMobile,
      date,
      session,
      department,
      classSection
    });

    if (isUsingMySQL && pool) {
      try {
        await pool.query(
          `INSERT INTO sms_logs (student_name, register_number, parent_mobile, message, attendance_date, session, status)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [
            studentName,
            registerNumber,
            parentMobile,
            `Dear Parent, your ward ${studentName} (${registerNumber}) was ABSENT during ${session} session on ${date} in ${classSection}. - ${department}`,
            date,
            session,
            'Sent by Head'
          ]
        );
      } catch (logErr) {
        console.error('Error logging SMS in MySQL:', logErr);
      }
    } else {
      mockStore.sms_logs.push({
        id: mockStore.sms_logs.length + 1,
        student_name: studentName,
        register_number: registerNumber,
        parent_mobile: parentMobile,
        session,
        attendance_date: date,
        message: `Dear Parent, your ward ${studentName} (${registerNumber}) was ABSENT during ${session} session on ${date} in ${classSection}. - ${department}`,
        status: 'Sent by Head',
        sent_at: new Date().toISOString()
      });
    }

    return res.json({ success: true, message: `SMS sent to ${parentMobile} for ${studentName}.` });
  } catch (err) {
    console.error('Error sending Head SMS:', err);
    return res.status(500).json({ success: false, message: 'Failed to send SMS.' });
  }
};

/**
 * Dynamic Class & Department Metadata
 * Fetches distinct active values from database (students, staff, timetables)
 */
export const getClassesMeta = async (req, res) => {
  let departments = [];
  let years = [];
  let academicYears = [];
  let classSections = [];
  let subjects = [];

  if (isUsingMySQL && pool) {
    try {
      const [deptRows] = await pool.query(`
        SELECT DISTINCT department FROM (
          SELECT department FROM students WHERE department IS NOT NULL AND department != ''
          UNION
          SELECT department FROM users WHERE department IS NOT NULL AND department != '' AND role != 'head'
          UNION
          SELECT department FROM timetables WHERE department IS NOT NULL AND department != ''
        ) AS depts ORDER BY department
      `);
      departments = deptRows.map(r => r.department);

      const [acadRows] = await pool.query(`
        SELECT DISTINCT academic_year FROM students WHERE academic_year IS NOT NULL AND academic_year != '' ORDER BY academic_year DESC
      `);
      academicYears = acadRows.map(r => r.academic_year);

      const [yearRows] = await pool.query(`
        SELECT DISTINCT year FROM (
          SELECT year FROM students WHERE year IS NOT NULL AND year != ''
          UNION
          SELECT year FROM users WHERE year IS NOT NULL AND year != '' AND year != 'All'
          UNION
          SELECT year FROM timetables WHERE year IS NOT NULL AND year != ''
        ) AS yrs ORDER BY year
      `);
      years = yearRows.map(r => r.year);

      const [secRows] = await pool.query(`
        SELECT DISTINCT class_section FROM (
          SELECT class_section FROM students WHERE class_section IS NOT NULL AND class_section != ''
          UNION
          SELECT class_section FROM users WHERE class_section IS NOT NULL AND class_section != '' AND class_section != 'All'
          UNION
          SELECT class_section FROM timetables WHERE class_section IS NOT NULL AND class_section != ''
        ) AS secs ORDER BY class_section
      `);
      classSections = secRows.map(r => r.class_section);

      const [subjRows] = await pool.query(`
        SELECT DISTINCT subject FROM (
          SELECT subject FROM timetables WHERE subject IS NOT NULL AND subject != ''
          UNION
          SELECT subject FROM attendance WHERE subject IS NOT NULL AND subject != ''
        ) AS subjs ORDER BY subject
      `);
      subjects = subjRows.map(r => r.subject);
    } catch (err) {
      console.error('Error fetching classes-meta:', err);
    }
  }

  // Sensible academic defaults if database has no records yet
  if (departments.length === 0) {
    departments = [
      'Computer Science & Engineering',
      'Information Technology',
      'Electronics & Communication',
      'Mechanical Engineering'
    ];
  }
  if (academicYears.length === 0) {
    academicYears = ['2026 - 2027', '2025 - 2026', '2024 - 2025'];
  }
  if (years.length === 0) {
    years = ['1st Year', '2nd Year', '3rd Year', '4th Year'];
  }
  if (classSections.length === 0) {
    classSections = ['CSE-A', 'CSE-B', 'CSE-C', 'IT-A', 'ECE-A', 'ME-A'];
  }
  if (subjects.length === 0) {
    subjects = [
      'Database Management Systems',
      'Operating Systems',
      'Computer Networks',
      'Software Engineering',
      'Web Technology Lab'
    ];
  }

  return res.json({
    success: true,
    meta: {
      departments,
      academicYears,
      years,
      classSections,
      subjects
    }
  });
};
