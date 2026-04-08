import express from "express";
import { createServer as createViteServer } from "vite";
import Database from "better-sqlite3";
import path from "path";

const app = express();
const PORT = 3000;
const db = new Database("janani.db");

// Initialize Database
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE,
    password TEXT,
    role TEXT, -- 'patient' or 'doctor'
    patient_id INTEGER -- NULL for doctors
  );

  CREATE TABLE IF NOT EXISTS patients (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT,
    trimester INTEGER,
    due_date TEXT,
    condition TEXT,
    allergies TEXT,
    preferences TEXT,
    language TEXT DEFAULT 'English'
  );

  CREATE TABLE IF NOT EXISTS medications (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    patient_id INTEGER,
    name TEXT,
    dosage TEXT,
    frequency TEXT,
    time TEXT,
    taken BOOLEAN DEFAULT 0,
    reminders_enabled BOOLEAN DEFAULT 0
  );
`);

try {
  db.exec("ALTER TABLE patients ADD COLUMN allergies TEXT");
  db.exec("ALTER TABLE patients ADD COLUMN preferences TEXT");
  db.exec("ALTER TABLE patients ADD COLUMN language TEXT DEFAULT 'English'");
} catch (e) {
  // Columns probably already exist
}


try {
  db.exec("ALTER TABLE medications ADD COLUMN reminders_enabled BOOLEAN DEFAULT 0");
} catch (e) {
  // Column probably already exists
}

db.exec(`
  CREATE TABLE IF NOT EXISTS appointments (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    patient_id INTEGER,
    doctor_name TEXT,
    date TEXT,
    time TEXT,
    type TEXT,
    status TEXT DEFAULT 'scheduled'
  );

  CREATE TABLE IF NOT EXISTS reports (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    patient_id INTEGER,
    file_name TEXT,
    file_type TEXT,
    upload_date TEXT,
    summary TEXT,
    data TEXT -- base64
  );
`);

// Seed initial patient if empty
const row = db.prepare("SELECT count(*) as count FROM patients").get() as { count: number };
if (row.count === 0) {
  db.prepare("INSERT INTO patients (name, trimester, due_date, condition, allergies, preferences, language) VALUES (?, ?, ?, ?, ?, ?, ?)").run(
    "Priya Sharma",
    2,
    "2026-08-15",
    "Normal",
    "None",
    "Vegetarian",
    "English"
  );
  
  // Seed initial users
  db.prepare("INSERT INTO users (username, password, role, patient_id) VALUES (?, ?, ?, ?)").run(
    "priya", "password", "patient", 1
  );
  db.prepare("INSERT INTO users (username, password, role) VALUES (?, ?, ?)").run(
    "doctor", "password", "doctor"
  );
  
  // Seed some meds
  db.prepare("INSERT INTO medications (patient_id, name, dosage, frequency, time) VALUES (1, ?, ?, ?, ?)").run(
    "Folic Acid", "5mg", "Daily", "08:00"
  );
  db.prepare("INSERT INTO medications (patient_id, name, dosage, frequency, time) VALUES (1, ?, ?, ?, ?)").run(
    "Iron Supplement", "100mg", "Daily", "20:00"
  );

  // Seed some appointments
  db.prepare("INSERT INTO appointments (patient_id, doctor_name, date, time, type) VALUES (1, ?, ?, ?, ?)").run(
    "Dr. Sarah Mitchell", "2026-03-10", "10:30 AM", "Routine Checkup"
  );
}

app.use(express.json({ limit: '50mb' }));

app.get("/health", (req, res) => {
  res.send("OK");
});

// API Routes
app.post("/api/login", (req, res) => {
  const { username, password } = req.body;
  const user = db.prepare("SELECT * FROM users WHERE username = ? AND password = ?").get(username, password) as any;
  if (user) {
    res.json({ success: true, user: { id: user.id, username: user.username, role: user.role, patient_id: user.patient_id } });
  } else {
    res.status(401).json({ success: false, message: "Invalid credentials" });
  }
});

app.post("/api/signup", (req, res) => {
  const { username, password, role, name } = req.body;
  try {
    let patient_id = null;
    if (role === 'patient') {
      const result = db.prepare("INSERT INTO patients (name, trimester, due_date, condition, allergies, preferences, language) VALUES (?, ?, ?, ?, ?, ?, ?)").run(
        name || username, 1, "", "Normal", "None", "Vegetarian", "English"
      );
      patient_id = result.lastInsertRowid;
    }
    db.prepare("INSERT INTO users (username, password, role, patient_id) VALUES (?, ?, ?, ?)").run(
      username, password, role, patient_id
    );
    res.json({ success: true });
  } catch (e: any) {
    res.status(400).json({ success: false, message: e.message });
  }
});

app.get("/api/patient", (req, res) => {
  const patient_id = req.query.id || 1;
  const patient = db.prepare("SELECT * FROM patients WHERE id = ?").get(patient_id);
  res.json(patient);
});

app.get("/api/doctor/patients", (req, res) => {
  const patients = db.prepare("SELECT * FROM patients").all();
  res.json(patients);
});

app.get("/api/medications", (req, res) => {
  const patient_id = req.query.patient_id || 1;
  const meds = db.prepare("SELECT * FROM medications WHERE patient_id = ?").all(patient_id);
  res.json(meds);
});

app.post("/api/medications", (req, res) => {
  const { patient_id, name, dosage, frequency, time, reminders_enabled } = req.body;
  db.prepare("INSERT INTO medications (patient_id, name, dosage, frequency, time, reminders_enabled) VALUES (?, ?, ?, ?, ?, ?)").run(
    patient_id || 1, name, dosage, frequency, time, reminders_enabled ? 1 : 0
  );
  res.json({ success: true });
});

app.post("/api/medications/:id/toggle-taken", (req, res) => {
  const { id } = req.params;
  db.prepare("UPDATE medications SET taken = NOT taken WHERE id = ?").run(id);
  res.json({ success: true });
});

app.post("/api/medications/:id/toggle-reminder", (req, res) => {
  const { id } = req.params;
  db.prepare("UPDATE medications SET reminders_enabled = NOT reminders_enabled WHERE id = ?").run(id);
  res.json({ success: true });
});

app.get("/api/appointments", (req, res) => {
  const patient_id = req.query.patient_id || 1;
  const appointments = db.prepare("SELECT * FROM appointments WHERE patient_id = ? ORDER BY date ASC").all(patient_id);
  res.json(appointments);
});

app.post("/api/appointments", (req, res) => {
  const { patient_id, doctor_name, date, time, type } = req.body;
  db.prepare("INSERT INTO appointments (patient_id, doctor_name, date, time, type) VALUES (?, ?, ?, ?, ?)").run(
    patient_id || 1, doctor_name, date, time, type
  );
  res.json({ success: true });
});

app.get("/api/reports", (req, res) => {
  const patient_id = req.query.patient_id || 1;
  const reports = db.prepare("SELECT * FROM reports WHERE patient_id = ? ORDER BY upload_date DESC").all(patient_id);
  res.json(reports);
});

app.post("/api/reports", (req, res) => {
  const { patient_id, file_name, file_type, data, summary } = req.body;
  db.prepare("INSERT INTO reports (patient_id, file_name, file_type, upload_date, summary, data) VALUES (?, ?, ?, ?, ?, ?)").run(
    patient_id || 1, file_name, file_type, new Date().toISOString(), summary, data
  );
  res.json({ success: true });
});

// Vite middleware for development
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static("dist"));
    app.get("*", (req, res) => {
      res.sendFile(path.resolve("dist/index.html"));
    });
  }

  const host = "0.0.0.0";
const port = 3000;

app.listen(port, host, () => {
  console.log(`JANANI AI Server running on http://localhost:${port}`);
});
}

startServer().catch(err => {
  console.error("Failed to start server:", err);
});
