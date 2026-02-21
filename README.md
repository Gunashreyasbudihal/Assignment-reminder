# Smart Assignment Reminder

A production-ready assignment tracking system with intelligent reminders, deadline management, and completion analytics.

## Features

- **User Authentication**: Secure JWT-based registration and login.
- **Assignment Management**: Create, update, delete, and complete assignments.
- **Intelligent Reminders**: 
  - Auto-generates reminders at 3 days, 1 day, 6 hours, and 1 hour before the deadline.
  - Background scheduler checks every 5 minutes.
  - Email notifications (via Nodemailer) with mock fallback for development.
- **Dynamic Dashboard**: Real-time stats for total, due today, due this week, overdue, and completed tasks.
- **Smart Sorting**: Prioritizes overdue and high-priority tasks.
- **Calendar View**: Monthly grid to visualize deadlines.
- **Responsive UI**: Built with Tailwind CSS 4 and Framer Motion for smooth animations.

## Setup Instructions

1. **Environment Variables**:
   Copy `.env.example` to `.env` and fill in the required values:
   - `JWT_SECRET`: A secure string for token signing.
   - `SMTP_*`: Your email provider's SMTP credentials for real email reminders.

2. **Installation**:
   ```bash
   npm install
   ```

3. **Development**:
   ```bash
   npm run dev
   ```
   The server will start on port 3000, serving both the API and the React frontend.

4. **Database**:
   The app uses SQLite (`assignments.db`). It will be automatically created on the first run.

## Tech Stack

- **Frontend**: React 19, Tailwind CSS 4, Framer Motion, Lucide Icons.
- **Backend**: Node.js, Express, SQLite (better-sqlite3).
- **Security**: Bcryptjs, JWT, Helmet, Express Rate Limit, Zod validation.
- **Scheduling**: Node-cron.
