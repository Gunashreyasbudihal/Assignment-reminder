import cron from 'node-cron';
import db from './db.ts';
import { sendEmailReminder } from './notifications.ts';

export function initScheduler() {
  // Check every 5 minutes
  cron.schedule('*/5 * * * *', () => {
    console.log('Running reminder check...');
    const now = new Date().toISOString();

    // 1. Find unsent reminders that are due
    const dueReminders = db.prepare(`
      SELECT r.id, r.reminder_time, a.title, a.deadline, u.email
      FROM reminders r
      JOIN assignments a ON r.assignment_id = a.id
      JOIN users u ON a.user_id = u.id
      WHERE r.sent = 0 AND r.reminder_time <= ? AND a.status = 'Pending'
    `).all(now) as any[];

    for (const reminder of dueReminders) {
      sendEmailReminder(reminder.email, reminder.title, reminder.deadline);
      db.prepare('UPDATE reminders SET sent = 1 WHERE id = ?').run(reminder.id);
    }

    // 2. Smart Nagging: For Overdue or Due Soon tasks that are still Pending
    // If Overdue: Remind every 12 hours
    // If Due within 6 hours: Remind every 2 hours
    const naggingTasks = db.prepare(`
      SELECT a.id, a.title, a.deadline, a.status, u.email, a.last_nagged_at
      FROM assignments a
      JOIN users u ON a.user_id = u.id
      WHERE a.status IN ('Pending', 'Overdue')
    `).all() as any[];

    for (const task of naggingTasks) {
      const deadline = new Date(task.deadline).getTime();
      const lastNagged = task.last_nagged_at ? new Date(task.last_nagged_at).getTime() : 0;
      const diff = deadline - Date.now();
      const hoursSinceLastNag = (Date.now() - lastNagged) / (1000 * 60 * 60);

      let shouldNag = false;
      let nagReason = '';

      if (task.status === 'Overdue' && hoursSinceLastNag >= 6) {
        shouldNag = true;
        nagReason = 'OVERDUE NAG';
      } else if (task.status === 'Pending' && diff > 0) {
        if (diff < 1 * 60 * 60 * 1000 && hoursSinceLastNag >= 0.25) { // Every 15 mins in last hour
          shouldNag = true;
          nagReason = 'URGENT 15M NAG';
        } else if (diff < 2 * 60 * 60 * 1000 && hoursSinceLastNag >= 0.5) { // Every 30 mins in last 2 hours
          shouldNag = true;
          nagReason = 'URGENT 30M NAG';
        } else if (diff < 6 * 60 * 60 * 1000 && hoursSinceLastNag >= 2) {
          shouldNag = true;
          nagReason = 'DUE SOON NAG';
        }
      }

      if (shouldNag) {
        console.log(`[SMART NAG] ${nagReason} for ${task.title} to ${task.email}`);
        sendEmailReminder(task.email, `[STILL PENDING] ${task.title}`, task.deadline);
        db.prepare('UPDATE assignments SET last_nagged_at = CURRENT_TIMESTAMP WHERE id = ?').run(task.id);
      }
    }

    // 3. Detect overdue assignments
    const overdueCount = db.prepare(`
      UPDATE assignments
      SET status = 'Overdue', updated_at = CURRENT_TIMESTAMP
      WHERE status = 'Pending' AND deadline < ?
    `).run(now).changes;

    if (overdueCount > 0) {
      console.log(`Marked ${overdueCount} assignments as overdue.`);
    }

    // 4. Daily Morning Summary (at 8:00 AM)
    const currentHour = new Date().getHours();
    const currentMinute = new Date().getMinutes();
    if (currentHour === 8 && currentMinute < 5) {
      const users = db.prepare('SELECT id, email FROM users').all() as any[];
      for (const user of users) {
        const pendingCount = db.prepare("SELECT COUNT(*) as count FROM assignments WHERE user_id = ? AND status != 'Completed'").get(user.id) as any;
        if (pendingCount.count > 0) {
          console.log(`[DAILY SUMMARY] Sending morning summary to ${user.email}`);
          sendEmailReminder(user.email, `Good morning! 🎀 You have ${pendingCount.count} tasks to crush today! ✨`, new Date().toISOString());
        }
      }
    }
  });
}
