import express from "express";
import { createServer as createViteServer } from "vite";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import dotenv from "dotenv";
import db from "./db.ts";
import { initScheduler } from "./scheduler.ts";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { z } from "zod";

dotenv.config();

const JWT_SECRET = process.env.JWT_SECRET || "super-secret-key";

async function startServer() {
  const app = express();
  const PORT = 3000;

  // Security Middlewares
  app.use(helmet({
    contentSecurityPolicy: false, // Disable for Vite development
  }));
  app.use(cors());
  app.use(express.json());

  const limiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 100,
  });
  app.use("/api/", limiter);

  // --- Auth Middleware ---
  const authenticateToken = (req: any, res: any, next: any) => {
    const authHeader = req.headers['authorization'];
    const token = authHeader && authHeader.split(' ')[1];

    if (!token) return res.status(401).json({ error: "Unauthorized" });

    jwt.verify(token, JWT_SECRET, (err: any, user: any) => {
      if (err) return res.status(403).json({ error: "Forbidden" });
      req.user = user;
      next();
    });
  };

  // --- API Routes ---

  // Auth
  app.post("/api/auth/register", async (req, res) => {
    try {
      const { email, password } = z.object({
        email: z.string().email(),
        password: z.string().min(6),
      }).parse(req.body);

      const hashedPassword = await bcrypt.hash(password, 10);
      const result = db.prepare('INSERT INTO users (email, password) VALUES (?, ?)').run(email, hashedPassword);
      
      const token = jwt.sign({ id: result.lastInsertRowid, email }, JWT_SECRET);
      res.status(201).json({ token, user: { id: result.lastInsertRowid, email } });
    } catch (error: any) {
      if (error.code === 'SQLITE_CONSTRAINT_UNIQUE') {
        return res.status(400).json({ error: "Email already exists" });
      }
      res.status(400).json({ error: error.message });
    }
  });

  app.post("/api/auth/login", async (req, res) => {
    try {
      const { email, password } = z.object({
        email: z.string().email(),
        password: z.string(),
      }).parse(req.body);

      const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email) as any;
      if (!user || !(await bcrypt.compare(password, user.password))) {
        return res.status(401).json({ error: "Invalid credentials" });
      }

      const token = jwt.sign({ id: user.id, email: user.email }, JWT_SECRET);
      res.json({ token, user: { id: user.id, email: user.email } });
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  });

  // Assignments
  app.get("/api/assignments", authenticateToken, (req: any, res) => {
    const assignments = db.prepare(`
      SELECT * FROM assignments 
      WHERE user_id = ? 
      ORDER BY 
        CASE WHEN priority = 'High' THEN 0 WHEN priority = 'Medium' THEN 1 ELSE 2 END,
        CASE WHEN status = 'Overdue' THEN 0 ELSE 1 END,
        deadline ASC
    `).all(req.user.id);
    res.json(assignments);
  });

  app.post("/api/assignments", authenticateToken, (req: any, res) => {
    try {
      const { title, description, subject, priority, deadline } = z.object({
        title: z.string().min(1),
        description: z.string().optional(),
        subject: z.string().optional(),
        priority: z.enum(['Low', 'Medium', 'High']),
        deadline: z.string(),
      }).parse(req.body);

      const result = db.prepare(`
        INSERT INTO assignments (user_id, title, description, subject, priority, deadline)
        VALUES (?, ?, ?, ?, ?, ?)
      `).run(req.user.id, title, description || '', subject || '', priority, deadline);

      const assignmentId = result.lastInsertRowid;

      // Auto-generate reminders
      const deadlineDate = new Date(deadline);
      const intervals = [
        { label: '3 days', ms: 3 * 24 * 60 * 60 * 1000 },
        { label: '1 day', ms: 24 * 60 * 60 * 1000 },
        { label: '6 hours', ms: 6 * 60 * 60 * 1000 },
        { label: '1 hour', ms: 60 * 60 * 1000 },
      ];

      const now = Date.now();
      for (const interval of intervals) {
        const reminderTime = new Date(deadlineDate.getTime() - interval.ms);
        if (reminderTime.getTime() > now) {
          db.prepare('INSERT INTO reminders (assignment_id, reminder_time) VALUES (?, ?)').run(assignmentId, reminderTime.toISOString());
        }
      }

      res.status(201).json({ id: assignmentId });
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  });

  app.put("/api/assignments/:id", authenticateToken, (req: any, res) => {
    try {
      const { title, description, subject, priority, deadline, status } = req.body;
      db.prepare(`
        UPDATE assignments 
        SET title = ?, description = ?, subject = ?, priority = ?, deadline = ?, status = ?, updated_at = CURRENT_TIMESTAMP
        WHERE id = ? AND user_id = ?
      `).run(title, description, subject, priority, deadline, status, req.params.id, req.user.id);

      // If deadline changed, regenerate reminders
      if (deadline) {
        db.prepare('DELETE FROM reminders WHERE assignment_id = ?').run(req.params.id);
        const deadlineDate = new Date(deadline);
        const intervals = [
          { label: '3 days', ms: 3 * 24 * 60 * 60 * 1000 },
          { label: '1 day', ms: 24 * 60 * 60 * 1000 },
          { label: '6 hours', ms: 6 * 60 * 60 * 1000 },
          { label: '1 hour', ms: 60 * 60 * 1000 },
        ];
        const now = Date.now();
        for (const interval of intervals) {
          const reminderTime = new Date(deadlineDate.getTime() - interval.ms);
          if (reminderTime.getTime() > now) {
            db.prepare('INSERT INTO reminders (assignment_id, reminder_time) VALUES (?, ?)').run(req.params.id, reminderTime.toISOString());
          }
        }
      }

      res.json({ success: true });
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  });

  app.delete("/api/assignments/:id", authenticateToken, (req: any, res) => {
    console.log(`DELETE request for assignment ${req.params.id} from user ${req.user.id}`);
    const result = db.prepare('DELETE FROM assignments WHERE id = ? AND user_id = ?').run(req.params.id, req.user.id);
    console.log(`Delete result: ${result.changes} rows affected`);
    res.json({ success: true, changes: result.changes });
  });

  app.post("/api/assignments/:id/complete", authenticateToken, (req: any, res) => {
    db.prepare("UPDATE assignments SET status = 'Completed', updated_at = CURRENT_TIMESTAMP WHERE id = ? AND user_id = ?").run(req.params.id, req.user.id);
    res.json({ success: true });
  });

  app.get("/api/dashboard/stats", authenticateToken, (req: any, res) => {
    const stats = db.prepare(`
      SELECT 
        COUNT(*) as total,
        SUM(CASE WHEN status = 'Completed' THEN 1 ELSE 0 END) as completed,
        SUM(CASE WHEN status = 'Overdue' THEN 1 ELSE 0 END) as overdue,
        SUM(CASE WHEN date(deadline, 'localtime') = date('now', 'localtime') AND status != 'Completed' THEN 1 ELSE 0 END) as dueToday,
        SUM(CASE WHEN date(deadline, 'localtime') >= date('now', 'localtime') AND date(deadline, 'localtime') <= date('now', 'localtime', '+7 days') AND status != 'Completed' THEN 1 ELSE 0 END) as dueThisWeek
      FROM assignments
      WHERE user_id = ?
    `).get(req.user.id) as any;

    // Calculate Streak
    const completionDates = db.prepare(`
      SELECT DISTINCT date(updated_at, 'localtime') as completion_date
      FROM assignments
      WHERE user_id = ? AND status = 'Completed'
      ORDER BY completion_date DESC
    `).all(req.user.id) as { completion_date: string }[];

    let streak = 0;
    if (completionDates.length > 0) {
      const today = db.prepare("SELECT date('now', 'localtime') as d").get() as { d: string };
      const yesterday = db.prepare("SELECT date('now', 'localtime', '-1 day') as d").get() as { d: string };
      
      let lastDate = completionDates[0].completion_date;
      
      if (lastDate === today.d || lastDate === yesterday.d) {
        streak = 1;
        let checkDate = new Date(lastDate);
        
        for (let i = 1; i < completionDates.length; i++) {
          checkDate.setDate(checkDate.getDate() - 1);
          const expected = checkDate.toISOString().split('T')[0];
          if (completionDates[i].completion_date === expected) {
            streak++;
          } else {
            break;
          }
        }
      }
    }

    res.json({ ...stats, streak });
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static("dist"));
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
    initScheduler();
  });
}

startServer();
