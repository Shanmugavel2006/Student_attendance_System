import mysql from "mysql2/promise";
import dotenv from "dotenv";

dotenv.config();

// =====================================================
// IN-MEMORY MOCK STORE
// Used only when MySQL is unavailable
// =====================================================

export const mockStore = {
  users: [
    {
      id: 1,
      name: "Head of Department",
      email: "head@college.edu",
      password: "head123",
      role: "head",
      department: "",
      year: "All",
      class_section: "All"
    }
    // Staff are added by Head via HeadDashboard → /api/staff POST (isHead)
    // Students are added by Staff via StaffDashboard → /api/students POST (isStaff)
  ],

  // No default students — all students are added by Staff via StaffDashboard
  students: [],

  // Timetables - created dynamically by authorized staff
  timetables: [],

  // Exam schedules - created dynamically by authorized staff
  exam_timetables: [],

  // Attendance records - created dynamically when staff submit attendance
  attendance: [],

  sms_logs: []
};

// =====================================================
// MYSQL CONNECTION
// =====================================================

let pool = null;

export let isUsingMySQL = false;

try {
  pool = mysql.createPool({
    host: process.env.DB_HOST || "localhost",
    port: Number(process.env.DB_PORT) || 3306,
    user: process.env.DB_USER || "root",
    password: process.env.DB_PASSWORD || "",
    database: process.env.DB_NAME || "attendance_db",

    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
  });

  // Test MySQL connection
  pool.getConnection()
    .then((connection) => {

      console.log("======================================");
      console.log("✅ MySQL Connected Successfully!");
      console.log("======================================");
      console.log("Host     :", process.env.DB_HOST || "localhost");
      console.log("Port     :", process.env.DB_PORT || 3306);
      console.log("User     :", process.env.DB_USER || "root");
      console.log("Database :", process.env.DB_NAME || "attendance_db");
      console.log("======================================");

      isUsingMySQL = true;

      connection.release();
    })
    .catch((error) => {

      console.log("======================================");
      console.log("❌ MySQL Connection Failed!");
      console.log("======================================");
      console.log("Error Code    :", error.code);
      console.log("Error Message :", error.message);
      console.log("======================================");
      console.log("⚠️ Using In-Memory Mock Store instead.");
      console.log("======================================");

      isUsingMySQL = false;
    });

} catch (error) {

  console.log("======================================");
  console.log("❌ MySQL Initialization Failed!");
  console.log("======================================");
  console.log("Error:", error.message);
  console.log("======================================");

  isUsingMySQL = false;
}

export default pool;