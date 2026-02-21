/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo } from 'react';
import { 
  LayoutDashboard, 
  Plus, 
  Calendar as CalendarIcon, 
  CheckCircle2, 
  Clock, 
  AlertCircle, 
  LogOut, 
  Filter, 
  ChevronRight,
  Trash2,
  BookOpen,
  Trophy,
  Moon,
  Sun,
  MoreVertical,
  Heart,
  Sparkles,
  Star
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { format, isToday, isThisWeek, parseISO, addDays, startOfMonth, endOfMonth, eachDayOfInterval, isSameMonth, isSameDay } from 'date-fns';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

// --- Utils ---
function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// --- Types ---
type Priority = 'Low' | 'Medium' | 'High';
type Status = 'Pending' | 'Completed' | 'Overdue';

interface Assignment {
  id: number;
  user_id: number;
  title: string;
  description: string;
  subject: string;
  priority: Priority;
  deadline: string;
  status: Status;
  created_at: string;
}

interface Stats {
  total: number;
  completed: number;
  overdue: number;
  dueToday: number;
  dueThisWeek: number;
}

interface UndoAction {
  id: string;
  type: 'delete' | 'complete';
  assignment: Assignment;
  originalStatus?: Status;
}

// --- API Helpers ---
const API_URL = '/api';

const api = {
  get: async (endpoint: string, token: string) => {
    const res = await fetch(`${API_URL}${endpoint}`, {
      headers: { 'Authorization': `Bearer ${token}` }
    });
    if (!res.ok) throw new Error('API Error');
    return res.json();
  },
  post: async (endpoint: string, data: any, token?: string) => {
    const res = await fetch(`${API_URL}${endpoint}`, {
      method: 'POST',
      headers: { 
        'Content-Type': 'application/json',
        ...(token ? { 'Authorization': `Bearer ${token}` } : {})
      },
      body: JSON.stringify(data)
    });
    const result = await res.json();
    if (!res.ok) throw new Error(result.error || 'API Error');
    return result;
  },
  put: async (endpoint: string, data: any, token: string) => {
    const res = await fetch(`${API_URL}${endpoint}`, {
      method: 'PUT',
      headers: { 
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify(data)
    });
    if (!res.ok) throw new Error('API Error');
    return res.json();
  },
  delete: async (endpoint: string, token: string) => {
    const res = await fetch(`${API_URL}${endpoint}`, {
      method: 'DELETE',
      headers: { 'Authorization': `Bearer ${token}` }
    });
    if (!res.ok) throw new Error('API Error');
    return res.json();
  }
};

// --- Components ---

const Auth = ({ onLogin }: { onLogin: (token: string, user: any) => void }) => {
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const endpoint = isLogin ? '/auth/login' : '/auth/register';
      const data = await api.post(endpoint, { email, password });
      onLogin(data.token, data.user);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-rose-50 p-4">
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="max-w-md w-full bg-white/90 backdrop-blur-sm rounded-3xl shadow-xl p-8 border border-rose-100"
      >
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-rose-400 text-white rounded-2xl mb-4 shadow-lg shadow-rose-200">
            <Heart size={32} fill="currentColor" />
          </div>
          <h1 className="text-2xl font-bold text-rose-900">Assignment Cutie</h1>
          <p className="text-rose-500">Stay organized, stay sweet ✨</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-rose-700 mb-1">Email Address</label>
            <input 
              type="email" 
              required 
              className="w-full px-4 py-2 border border-rose-100 rounded-xl focus:ring-2 focus:ring-rose-400 focus:border-transparent outline-none transition-all bg-rose-50/30"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="hello@cutie.com"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-rose-700 mb-1">Password</label>
            <input 
              type="password" 
              required 
              className="w-full px-4 py-2 border border-rose-100 rounded-xl focus:ring-2 focus:ring-rose-400 focus:border-transparent outline-none transition-all bg-rose-50/30"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
            />
          </div>

          {error && <p className="text-rose-500 text-sm">{error}</p>}

          <button 
            type="submit" 
            disabled={loading}
            className="w-full bg-rose-400 hover:bg-rose-500 text-white font-bold py-3 rounded-xl transition-all disabled:opacity-50 shadow-lg shadow-rose-100 active:scale-95"
          >
            {loading ? 'Loading...' : (isLogin ? 'Welcome Back! 💕' : 'Join the Club! 🎀')}
          </button>
        </form>

        <div className="mt-6 text-center">
          <button 
            onClick={() => setIsLogin(!isLogin)}
            className="text-rose-500 hover:text-rose-600 text-sm font-bold"
          >
            {isLogin ? "New here? Create an account ✨" : "Already a member? Sign in 💖"}
          </button>
        </div>
      </motion.div>
    </div>
  );
};

const StatCard = ({ title, value, icon: Icon, color, onClick, isActive }: { title: string, value: number, icon: any, color: string, onClick?: () => void, isActive?: boolean }) => (
  <button 
    onClick={onClick}
    className={cn(
      "bg-white/80 backdrop-blur-sm p-6 rounded-3xl shadow-sm border transition-all text-left w-full group",
      isActive ? "border-rose-400 ring-2 ring-rose-100 shadow-md" : "border-rose-100 hover:border-rose-200 hover:shadow-md"
    )}
  >
    <div className="flex items-center justify-between mb-4">
      <div className={cn("p-2.5 rounded-xl shadow-sm transition-transform group-hover:scale-110", color)}>
        <Icon size={20} className="text-white" />
      </div>
      {isActive && <Sparkles size={16} className="text-rose-400 animate-pulse" />}
    </div>
    <h3 className="text-rose-400 text-xs font-bold uppercase tracking-widest">{title}</h3>
    <p className="text-3xl font-bold text-rose-900 mt-1">{value}</p>
  </button>
);

const AssignmentCard: React.FC<{ 
  assignment: Assignment, 
  onComplete: (id: number) => void | Promise<void>,
  onDelete: (id: number) => void | Promise<void>
}> = ({ 
  assignment, 
  onComplete, 
  onDelete 
}) => {
  const isDueSoon = !assignment.status.includes('Completed') && 
    new Date(assignment.deadline).getTime() - Date.now() < 24 * 60 * 60 * 1000;

  const priorityColors = {
    Low: 'bg-pink-50 text-pink-400 border-pink-100',
    Medium: 'bg-rose-100 text-rose-600 border-rose-200',
    High: 'bg-gradient-to-br from-rose-400 to-pink-500 text-white border-rose-400 shadow-lg ring-2 ring-rose-100'
  };

  const statusColors = {
    Pending: 'bg-rose-50 text-rose-400',
    Completed: 'bg-emerald-50 text-emerald-500',
    Overdue: 'bg-red-50 text-red-500'
  };

  return (
    <motion.div 
      layout
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.95 }}
      className={cn(
        "p-6 rounded-[2rem] border transition-all hover:shadow-xl group relative overflow-hidden backdrop-blur-sm",
        assignment.priority === 'High' ? "bg-rose-50/80 border-rose-200" : 
        assignment.priority === 'Medium' ? "bg-pink-50/50 border-pink-100" : 
        "bg-white/90 border-rose-50",
        assignment.status === 'Overdue' ? "border-red-200 overdue-glow" : "",
        isDueSoon && assignment.status === 'Pending' ? "due-soon-glow border-orange-200" : ""
      )}
    >
      {assignment.priority === 'High' && assignment.status === 'Pending' && (
        <div className="absolute top-0 right-0 p-2">
          <Sparkles size={16} className="text-rose-400 animate-bounce" />
        </div>
      )}
      
      <div className="flex justify-between items-start mb-4">
        <div className="flex-1">
          <div className="flex items-center gap-2 mb-2">
            <span className={cn(
              "text-[10px] font-bold uppercase tracking-wider px-3 py-1 rounded-full border transition-all", 
              priorityColors[assignment.priority],
              assignment.priority === 'High' ? "scale-105" : ""
            )}>
              {assignment.priority === 'High' && <Star size={10} className="inline mr-1 fill-white" />}
              {assignment.priority} Priority
            </span>
            {assignment.status === 'Overdue' && (
              <span className="bg-red-500 text-white text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full animate-pulse shadow-sm">
                Overdue!
              </span>
            )}
          </div>
          <h3 className="font-bold text-rose-900 text-xl leading-tight group-hover:text-rose-500 transition-colors">{assignment.title}</h3>
          <p className="text-rose-400 text-xs font-bold mt-1.5 flex items-center gap-1">
            <BookOpen size={12} />
            {assignment.subject}
          </p>
        </div>
        <div className="flex gap-1">
          {assignment.status === 'Pending' && (
            <button 
              onClick={(e) => {
                e.stopPropagation();
                onComplete(assignment.id);
              }}
              className="p-2.5 text-rose-300 hover:text-emerald-500 hover:bg-emerald-50 rounded-2xl transition-all active:scale-90"
              title="Mark as complete"
            >
              <CheckCircle2 size={22} />
            </button>
          )}
          <button 
            onClick={(e) => {
              e.stopPropagation();
              onDelete(assignment.id);
            }}
            className="p-2.5 text-rose-300 hover:text-red-500 hover:bg-red-50 rounded-2xl transition-all active:scale-90"
            title="Delete"
          >
            <Trash2 size={22} />
          </button>
        </div>
      </div>

      <p className="text-rose-600/70 text-sm mb-5 line-clamp-2 italic font-medium">"{assignment.description || 'No notes for this task yet...'}"</p>

      <div className="flex items-center justify-between pt-5 border-t border-rose-50">
        <div className="flex items-center gap-2 text-rose-400">
          <Clock size={14} />
          <span className="text-xs font-bold">
            {format(parseISO(assignment.deadline), 'MMM d, h:mm a')}
          </span>
        </div>
        <span className={cn("text-[10px] font-bold uppercase tracking-widest px-3 py-1.5 rounded-xl shadow-sm", statusColors[assignment.status])}>
          {assignment.status}
        </span>
      </div>
    </motion.div>
  );
};

const AssignmentModal = ({ 
  isOpen, 
  onClose, 
  onSubmit,
  initialDate
}: { 
  isOpen: boolean, 
  onClose: () => void, 
  onSubmit: (data: any) => void,
  initialDate?: string
}) => {
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    subject: '',
    priority: 'Medium' as Priority,
    deadline: initialDate || format(addDays(new Date(), 1), "yyyy-MM-dd'T'HH:mm")
  });

  useEffect(() => {
    if (isOpen) {
      setFormData({
        title: '',
        description: '',
        subject: '',
        priority: 'Medium' as Priority,
        deadline: initialDate || format(addDays(new Date(), 1), "yyyy-MM-dd'T'HH:mm")
      });
    }
  }, [isOpen, initialDate]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-rose-900/20 backdrop-blur-md">
      <motion.div 
        initial={{ opacity: 0, scale: 0.9, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        className="bg-white w-full max-w-lg rounded-[2.5rem] shadow-2xl overflow-hidden border-4 border-rose-100 flex flex-col max-h-[90vh]"
      >
        <div className="p-6 sm:p-8 border-b border-rose-50 flex justify-between items-center bg-rose-50/30 sticky top-0 z-10">
          <h2 className="text-xl sm:text-2xl font-bold text-rose-900 flex items-center gap-2">
            <Sparkles className="text-rose-400" />
            New Assignment
          </h2>
          <button onClick={onClose} className="text-rose-300 hover:text-rose-500 transition-colors p-1">
            <Plus className="rotate-45" size={28} />
          </button>
        </div>
        <form className="p-6 sm:p-8 space-y-5 overflow-y-auto flex-1 custom-scrollbar" onSubmit={(e) => {
          e.preventDefault();
          onSubmit(formData);
          onClose();
        }}>
          <div>
            <label className="block text-sm font-bold text-rose-700 mb-1.5">What's the task? ✨</label>
            <input 
              required
              className="w-full px-5 py-3 border-2 border-rose-50 rounded-2xl outline-none focus:ring-4 focus:ring-rose-100 focus:border-rose-300 transition-all bg-rose-50/10"
              value={formData.title}
              onChange={e => setFormData({...formData, title: e.target.value})}
              placeholder="e.g. Calculus Homework"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-bold text-rose-700 mb-1.5">Subject 📚</label>
              <input 
                className="w-full px-5 py-3 border-2 border-rose-50 rounded-2xl outline-none focus:ring-4 focus:ring-rose-100 focus:border-rose-300 transition-all bg-rose-50/10"
                value={formData.subject}
                onChange={e => setFormData({...formData, subject: e.target.value})}
                placeholder="e.g. Math"
              />
            </div>
            <div>
              <label className="block text-sm font-bold text-rose-700 mb-1.5">Priority 🎀</label>
              <select 
                className="w-full px-5 py-3 border-2 border-rose-50 rounded-2xl outline-none focus:ring-4 focus:ring-rose-100 focus:border-rose-300 transition-all bg-white"
                value={formData.priority}
                onChange={e => setFormData({...formData, priority: e.target.value as Priority})}
              >
                <option value="Low">Low (Chill)</option>
                <option value="Medium">Medium (Busy)</option>
                <option value="High">High (Urgent!)</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-sm font-bold text-rose-700 mb-1.5">When is it due? ⏰</label>
            <input 
              type="datetime-local"
              required
              className="w-full px-5 py-3 border-2 border-rose-50 rounded-2xl outline-none focus:ring-4 focus:ring-rose-100 focus:border-rose-300 transition-all bg-rose-50/10"
              value={formData.deadline}
              onChange={e => setFormData({...formData, deadline: e.target.value})}
            />
          </div>
          <div>
            <label className="block text-sm font-bold text-rose-700 mb-1.5">Notes 📝</label>
            <textarea 
              rows={3}
              className="w-full px-5 py-3 border-2 border-rose-50 rounded-2xl outline-none focus:ring-4 focus:ring-rose-100 focus:border-rose-300 transition-all bg-rose-50/10"
              value={formData.description}
              onChange={e => setFormData({...formData, description: e.target.value})}
              placeholder="Add some cute notes..."
            />
          </div>
          <div className="pt-2 sticky bottom-0 bg-white pb-2">
            <button 
              type="submit"
              className="w-full bg-rose-400 hover:bg-rose-500 text-white font-bold py-4 rounded-2xl transition-all shadow-xl shadow-rose-100 active:scale-[0.98]"
            >
              Add to My List 💖
            </button>
          </div>
        </form>
      </motion.div>
    </div>
  );
};

const CalendarView = ({ assignments, onDayClick }: { assignments: Assignment[], onDayClick: (date: string) => void }) => {
  const [currentDate, setCurrentDate] = useState(new Date());
  
  const monthStart = startOfMonth(currentDate);
  const monthEnd = endOfMonth(monthStart);
  const days = eachDayOfInterval({ start: monthStart, end: monthEnd });

  return (
    <div className="bg-white/80 backdrop-blur-sm rounded-[2rem] sm:rounded-[2.5rem] shadow-sm border border-rose-100 p-4 sm:p-8">
      <div className="flex items-center justify-between mb-6 sm:mb-8">
        <h2 className="text-xl sm:text-2xl font-bold text-rose-900 flex items-center gap-2">
          <CalendarIcon className="text-rose-400" size={20} />
          {format(currentDate, 'MMMM yyyy')}
        </h2>
        <div className="flex gap-2 sm:gap-3">
          <button 
            onClick={() => setCurrentDate(addDays(currentDate, -30))}
            className="p-2 sm:p-3 hover:bg-rose-50 rounded-xl sm:rounded-2xl text-rose-400 transition-colors border border-rose-50"
          >
            <ChevronRight className="rotate-180" size={18} />
          </button>
          <button 
            onClick={() => setCurrentDate(addDays(currentDate, 30))}
            className="p-2 sm:p-3 hover:bg-rose-50 rounded-xl sm:rounded-2xl text-rose-400 transition-colors border border-rose-50"
          >
            <ChevronRight size={18} />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-1 sm:gap-3 mb-2 sm:mb-4">
        {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((day, i) => (
          <div key={i} className="text-center text-[8px] sm:text-[10px] font-bold text-rose-300 uppercase tracking-widest py-1">
            {day}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-1 sm:gap-3">
        {/* Padding for start of month */}
        {Array.from({ length: monthStart.getDay() }).map((_, i) => (
          <div key={`pad-${i}`} className="aspect-square" />
        ))}
        
        {days.map(day => {
          const dayAssignments = assignments.filter(a => isSameDay(parseISO(a.deadline), day));
          const isTodayDate = isSameDay(day, new Date());

          return (
            <button 
              key={day.toString()} 
              onClick={() => onDayClick(format(day, "yyyy-MM-dd'T'12:00"))}
              className={cn(
                "aspect-square rounded-xl sm:rounded-[1.25rem] border p-0.5 sm:p-1 flex flex-col items-center justify-center relative transition-all group cursor-pointer overflow-hidden",
                isTodayDate ? "border-rose-400 bg-rose-50/50 shadow-sm" : "border-rose-50 hover:border-rose-300 hover:bg-white"
              )}
            >
              <div className="absolute inset-0 bg-rose-400 opacity-0 group-hover:opacity-5 transition-opacity" />
              <span className={cn(
                "text-xs sm:text-sm font-bold z-10",
                isTodayDate ? "text-rose-600" : "text-rose-400"
              )}>
                {format(day, 'd')}
              </span>
              <div className="flex gap-0.5 sm:gap-1 mt-0.5 sm:mt-1.5 z-10 flex-wrap justify-center">
                {dayAssignments.slice(0, 3).map(a => (
                  <div 
                    key={a.id} 
                    className={cn(
                      "w-1 sm:w-1.5 h-1 sm:h-1.5 rounded-full",
                      a.status === 'Completed' ? "bg-emerald-400" : 
                      a.status === 'Overdue' ? "bg-red-400" : 
                      a.priority === 'High' ? "bg-rose-500" : "bg-rose-300"
                    )} 
                  />
                ))}
                {dayAssignments.length > 3 && (
                  <div className="w-1 sm:w-1.5 h-1 sm:h-1.5 rounded-full bg-rose-200" />
                )}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};

// --- Main App ---

export default function App() {
  const [token, setToken] = useState<string | null>(localStorage.getItem('token'));
  const [user, setUser] = useState<any>(null);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalInitialDate, setModalInitialDate] = useState<string | undefined>(undefined);
  const [view, setView] = useState<'list' | 'calendar'>('list');
  const [filter, setFilter] = useState<string>('All');
  const [undoAction, setUndoAction] = useState<UndoAction | null>(null);

  useEffect(() => {
    if (token) {
      fetchData();
    } else {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    if (undoAction) {
      const timer = setTimeout(() => {
        setUndoAction(null);
      }, 8000);
      return () => clearTimeout(timer);
    }
  }, [undoAction]);

  const fetchData = async () => {
    if (!token) return;
    try {
      const [assignmentsData, statsData] = await Promise.all([
        api.get('/assignments', token),
        api.get('/dashboard/stats', token)
      ]);
      setAssignments(assignmentsData);
      setStats(statsData);
    } catch (err) {
      console.error('Fetch error:', err);
      handleLogout();
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = (newToken: string, userData: any) => {
    localStorage.setItem('token', newToken);
    setToken(newToken);
    setUser(userData);
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    setToken(null);
    setUser(null);
    setAssignments([]);
    setStats(null);
  };

  const handleOpenModal = (date?: string) => {
    setModalInitialDate(date);
    setIsModalOpen(true);
  };

  const handleCreateAssignment = async (data: any) => {
    if (!token) return;
    try {
      await api.post('/assignments', data, token);
      fetchData();
      setModalInitialDate(undefined);
    } catch (err) {
      console.error('Create error:', err);
    }
  };

  const handleDayClick = (dateString: string) => {
    handleOpenModal(dateString);
  };

  const handleComplete = async (id: number) => {
    if (!token) return;
    const assignment = assignments.find(a => a.id === id);
    if (!assignment) return;

    // Optimistic update
    const originalStatus = assignment.status;
    setAssignments(prev => prev.map(a => a.id === id ? { ...a, status: 'Completed' as Status } : a));
    
    try {
      await api.post(`/assignments/${id}/complete`, {}, token);
      setUndoAction({
        id: Math.random().toString(36).substr(2, 9),
        type: 'complete',
        assignment,
        originalStatus
      });
      fetchData();
    } catch (err) {
      console.error('Complete error:', err);
      fetchData(); // Rollback
    }
  };

  const handleDelete = async (id: number) => {
    if (!token) return;
    const assignment = assignments.find(a => a.id === id);
    if (!assignment) return;

    // Optimistic update
    setAssignments(prev => prev.filter(a => a.id !== id));
    
    try {
      await api.delete(`/assignments/${id}`, token);
      setUndoAction({
        id: Math.random().toString(36).substr(2, 9),
        type: 'delete',
        assignment
      });
      fetchData();
    } catch (err) {
      console.error('Delete error:', err);
      fetchData(); // Rollback
    }
  };

  const handleUndo = async () => {
    if (!undoAction || !token) return;

    try {
      if (undoAction.type === 'delete') {
        const { id, user_id, created_at, status, ...rest } = undoAction.assignment;
        await api.post('/assignments', { ...rest, status: undoAction.assignment.status }, token);
      } else if (undoAction.type === 'complete') {
        await api.put(`/assignments/${undoAction.assignment.id}`, { 
          ...undoAction.assignment, 
          status: undoAction.originalStatus || 'Pending' 
        }, token);
      }
      setUndoAction(null);
      fetchData();
    } catch (err) {
      console.error('Undo error:', err);
    }
  };

  const filteredAssignments = useMemo(() => {
    if (filter === 'All') return assignments;
    if (filter === 'DueToday') {
      return assignments.filter(a => {
        const d = parseISO(a.deadline);
        return isToday(d) && a.status !== 'Completed';
      });
    }
    return assignments.filter(a => a.status === filter);
  }, [assignments, filter]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-rose-50">
        <motion.div 
          animate={{ rotate: 360, scale: [1, 1.2, 1] }}
          transition={{ repeat: Infinity, duration: 2, ease: "easeInOut" }}
          className="text-rose-400"
        >
          <Heart size={48} fill="currentColor" />
        </motion.div>
      </div>
    );
  }

  if (!token) {
    return <Auth onLogin={handleLogin} />;
  }

  return (
    <div className="min-h-screen bg-rose-50 pb-20 selection:bg-rose-200 selection:text-rose-900">
      {/* Header */}
      <header className="bg-white/80 backdrop-blur-md border-b border-rose-100 sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-6 h-20 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="bg-rose-400 p-2 rounded-2xl text-white shadow-lg shadow-rose-100">
              <Heart size={24} fill="currentColor" />
            </div>
            <span className="font-bold text-rose-900 text-xl tracking-tight hidden sm:block">Assignment Cutie</span>
          </div>

          <div className="flex items-center gap-6">
            <div className="hidden md:flex items-center gap-2 bg-rose-50 px-4 py-2 rounded-2xl border border-rose-100">
              <Sparkles size={16} className="text-rose-400" />
              <span className="text-xs font-bold text-rose-600 uppercase tracking-widest">You're doing great!</span>
            </div>
            <button 
              onClick={handleLogout}
              className="flex items-center gap-2 text-rose-400 hover:text-rose-600 font-bold text-sm transition-colors"
            >
              <LogOut size={18} />
              <span className="hidden sm:block">Logout</span>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-6 py-10">
        {/* Welcome Section */}
        <div className="flex flex-col md:flex-row md:items-center justify-between mb-12 gap-6">
          <div>
            <h1 className="text-4xl font-bold text-rose-900 tracking-tight">My Dashboard 🎀</h1>
            <p className="text-rose-400 font-medium mt-2">Welcome back, cutie! You have {stats?.dueToday} tasks due today. You got this! ✨</p>
          </div>
          <button 
            onClick={() => handleOpenModal()}
            className="bg-rose-400 hover:bg-rose-500 text-white font-bold px-8 py-4 rounded-[2rem] flex items-center justify-center gap-2 shadow-xl shadow-rose-200 transition-all active:scale-95 text-lg"
          >
            <Plus size={24} />
            New Task
          </button>
        </div>

        {/* Stats Grid */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 mb-12">
          <StatCard 
            title="Total Tasks" 
            value={stats?.total || 0} 
            icon={LayoutDashboard} 
            color="bg-rose-400" 
            onClick={() => setFilter('All')}
            isActive={filter === 'All'}
          />
          <StatCard 
            title="Due Today" 
            value={stats?.dueToday || 0} 
            icon={Clock} 
            color="bg-orange-400" 
            onClick={() => setFilter('DueToday')}
            isActive={filter === 'DueToday'}
          />
          <StatCard 
            title="Overdue" 
            value={stats?.overdue || 0} 
            icon={AlertCircle} 
            color="bg-rose-600" 
            onClick={() => setFilter('Overdue')}
            isActive={filter === 'Overdue'}
          />
          <StatCard 
            title="Completed" 
            value={stats?.completed || 0} 
            icon={CheckCircle2} 
            color="bg-emerald-400" 
            onClick={() => setFilter('Completed')}
            isActive={filter === 'Completed'}
          />
        </div>

        {/* View Toggle & Filters */}
        <div className="flex flex-col sm:flex-row items-center justify-between mb-8 gap-6">
          <div className="flex bg-white/50 backdrop-blur-sm p-1.5 rounded-[1.5rem] border border-rose-100 shadow-sm">
            <button 
              onClick={() => setView('list')}
              className={cn(
                "px-6 py-2.5 rounded-2xl text-sm font-bold transition-all flex items-center gap-2",
                view === 'list' ? "bg-rose-400 text-white shadow-lg shadow-rose-100" : "text-rose-400 hover:bg-rose-50"
              )}
            >
              <LayoutDashboard size={18} />
              List View
            </button>
            <button 
              onClick={() => setView('calendar')}
              className={cn(
                "px-6 py-2.5 rounded-2xl text-sm font-bold transition-all flex items-center gap-2",
                view === 'calendar' ? "bg-rose-400 text-white shadow-lg shadow-rose-100" : "text-rose-400 hover:bg-rose-50"
              )}
            >
              <CalendarIcon size={18} />
              Calendar
            </button>
          </div>

          {view === 'list' && (
            <div className="flex items-center gap-3 overflow-x-auto pb-2 sm:pb-0 w-full sm:w-auto no-scrollbar">
              {(['All', 'DueToday', 'Pending', 'Completed', 'Overdue'] as const).map(f => (
                <button 
                  key={f}
                  onClick={() => setFilter(f)}
                  className={cn(
                    "px-5 py-2.5 rounded-2xl text-xs font-bold whitespace-nowrap transition-all border-2",
                    filter === f 
                      ? "bg-rose-900 text-white border-rose-900 shadow-md" 
                      : "bg-white text-rose-400 border-rose-50 hover:border-rose-200"
                  )}
                >
                  {f === 'DueToday' ? 'Due Today ⏰' : 
                   f === 'All' ? 'All Tasks ✨' : 
                   f === 'Pending' ? 'Pending 🎀' : 
                   f === 'Completed' ? 'Completed 💖' : 
                   'Overdue 🚨'}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Content */}
        <AnimatePresence mode="wait">
          {view === 'list' ? (
            <motion.div 
              key="list"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8"
            >
              {filteredAssignments.length > 0 ? (
                filteredAssignments.map(assignment => (
                  <AssignmentCard 
                    key={assignment.id} 
                    assignment={assignment} 
                    onComplete={handleComplete}
                    onDelete={handleDelete}
                  />
                ))
              ) : (
                <div className="col-span-full py-24 text-center bg-white/40 backdrop-blur-sm rounded-[3rem] border-2 border-dashed border-rose-200">
                  <div className="bg-rose-100 w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-6 text-rose-400">
                    <Sparkles size={40} />
                  </div>
                  <h3 className="text-2xl font-bold text-rose-900">All caught up! ✨</h3>
                  <p className="text-rose-400 font-medium mt-2">Time to relax and treat yourself to something sweet! 🍰</p>
                </div>
              )}
            </motion.div>
          ) : (
            <motion.div 
              key="calendar"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
            >
              <CalendarView assignments={assignments} onDayClick={handleDayClick} />
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Modals */}
      <AssignmentModal 
        isOpen={isModalOpen} 
        onClose={() => {
          setIsModalOpen(false);
          setModalInitialDate(undefined);
        }} 
        onSubmit={handleCreateAssignment} 
        initialDate={modalInitialDate}
      />

      {/* Undo Toast */}
      <AnimatePresence>
        {undoAction && (
          <motion.div 
            initial={{ opacity: 0, y: 100, x: '-50%' }}
            animate={{ opacity: 1, y: 0, x: '-50%' }}
            exit={{ opacity: 0, y: 100, x: '-50%' }}
            className="fixed bottom-10 left-1/2 z-50 bg-rose-500/90 backdrop-blur-md text-white px-6 py-4 rounded-[2rem] shadow-2xl flex items-center gap-6 min-w-[320px] border-2 border-white/20"
          >
            <div className="flex-1">
              <p className="text-sm font-bold flex items-center gap-2">
                <Sparkles size={16} />
                Task {undoAction.type === 'delete' ? 'deleted' : 'completed'}!
              </p>
              <p className="text-[10px] text-rose-100 uppercase tracking-widest mt-0.5 font-bold">
                Changed your mind? ✨
              </p>
            </div>
            <button 
              onClick={handleUndo}
              className="bg-white text-rose-500 px-5 py-2 rounded-xl font-bold text-xs hover:bg-rose-50 transition-all active:scale-95 shadow-sm"
            >
              Undo 🎀
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Floating Action Button for Mobile */}
      <div className="fixed bottom-6 right-6 z-40 sm:hidden">
        <button 
          onClick={() => handleOpenModal()}
          className="bg-rose-400 text-white p-4 rounded-full shadow-2xl shadow-rose-300 active:scale-90 transition-transform flex items-center justify-center"
        >
          <Plus size={32} />
        </button>
      </div>

      {/* Streak Counter (Bonus) */}
      <div className="fixed bottom-8 right-8 z-40">
        <motion.div 
          whileHover={{ scale: 1.05, rotate: [0, -2, 2, 0] }}
          className="bg-white/90 backdrop-blur-md p-5 rounded-[2rem] shadow-2xl border border-rose-100 flex items-center gap-4 cursor-default"
        >
          <div className="bg-rose-100 p-3 rounded-2xl text-rose-500">
            <Trophy size={24} />
          </div>
          <div>
            <p className="text-[10px] font-bold text-rose-300 uppercase tracking-[0.2em]">Study Streak</p>
            <p className="text-xl font-bold text-rose-900 flex items-center gap-1">
              5 Days
              <Sparkles size={16} className="text-rose-400" />
            </p>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
