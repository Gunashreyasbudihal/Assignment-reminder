import nodemailer from 'nodemailer';
import dotenv from 'dotenv';

dotenv.config();

const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: Number(process.env.SMTP_PORT) || 587,
  secure: process.env.SMTP_PORT === '465',
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  },
});

export async function sendEmailReminder(to: string, assignmentTitle: string, deadline: string) {
  if (!process.env.SMTP_USER || !process.env.SMTP_PASS) {
    console.log(`[MOCK EMAIL] To: ${to}, Assignment: ${assignmentTitle}, Deadline: ${deadline}`);
    return;
  }

  try {
    await transporter.sendMail({
      from: process.env.SMTP_FROM || '"Assignment Reminder" <noreply@example.com>',
      to,
      subject: `Reminder: Assignment "${assignmentTitle}" is due soon!`,
      text: `Your assignment "${assignmentTitle}" is due on ${deadline}. Don't forget to complete it!`,
      html: `<p>Your assignment <strong>"${assignmentTitle}"</strong> is due on <strong>${deadline}</strong>.</p><p>Don't forget to complete it!</p>`,
    });
    console.log(`Email reminder sent to ${to} for ${assignmentTitle}`);
  } catch (error) {
    console.error('Error sending email reminder:', error);
  }
}
