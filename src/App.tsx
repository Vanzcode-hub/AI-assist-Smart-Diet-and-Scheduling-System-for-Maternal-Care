/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

// JANANI AI - Maternal Care Platform
import React, { useState, useEffect, useRef } from 'react';
import { 
  Heart, 
  Calendar, 
  Utensils, 
  MessageSquare, 
  FileText, 
  Plus, 
  Clock, 
  CheckCircle2, 
  AlertCircle,
  ChevronRight,
  Upload,
  Send,
  User,
  Activity,
  Stethoscope,
  Bell,
  BellOff,
  LogOut
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import Markdown from 'react-markdown';
import { chatWithJanani, analyzeMedicalReport, getDietPlan } from './services/geminiService';
import { translations } from './translations';

// --- Types ---
interface Patient {
  id: number;
  name: string;
  trimester: number;
  due_date: string;
  condition: string;
  allergies: string;
  preferences: string;
  language: string;
}

interface Medication {
  id: number;
  name: string;
  dosage: string;
  frequency: string;
  time: string;
  taken: boolean;
  reminders_enabled: boolean;
}

interface Appointment {
  id: number;
  doctor_name: string;
  date: string;
  time: string;
  type: string;
  status: string;
}

interface Report {
  id: number;
  file_name: string;
  file_type: string;
  upload_date: string;
  summary: string;
}

interface DietPlan {
  breakfast: string;
  midMorningSnack: string;
  lunch: string;
  eveningSnack: string;
  dinner: string;
  keyNutrients: string[];
}

interface UserAuth {
  id: number;
  username: string;
  role: 'patient' | 'doctor';
  patient_id?: number;
}

// --- Hooks ---
const useTranslation = (patient: Patient | null) => {
  const lang = patient?.language || 'English';
  const t = (key: string, params?: Record<string, string>) => {
    let text = translations[lang]?.[key] || translations['English'][key] || key;
    if (params) {
      Object.entries(params).forEach(([k, v]) => {
        text = text.replace(`{${k}}`, v);
      });
    }
    return text;
  };
  return { t };
};

// --- Components ---

const RemindersPopover = ({ meds, appointments }: { meds: Medication[], appointments: Appointment[] }) => {
  const [isOpen, setIsOpen] = useState(false);
  
  const reminders = [
    ...meds.filter(m => m.reminders_enabled && !m.taken).map(m => ({
      id: `med-${m.id}`,
      title: m.name,
      subtitle: `${m.dosage} at ${m.time}`,
      icon: Clock,
      color: 'text-brand-500 bg-brand-50'
    })),
    ...appointments.filter(a => new Date(a.date) >= new Date()).map(a => ({
      id: `apt-${a.id}`,
      title: a.type,
      subtitle: `${new Date(a.date).toLocaleDateString()} at ${a.time}`,
      icon: Calendar,
      color: 'text-blue-500 bg-blue-50'
    }))
  ];

  return (
    <div className="relative">
      <button 
        onClick={() => setIsOpen(!isOpen)}
        className="p-2 text-stone-400 hover:text-brand-500 transition-colors relative"
      >
        <Bell size={20} />
        {reminders.length > 0 && (
          <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-brand-500 rounded-full border-2 border-white" />
        )}
      </button>

      <AnimatePresence>
        {isOpen && (
          <>
            <div className="fixed inset-0 z-[60]" onClick={() => setIsOpen(false)} />
            <motion.div
              initial={{ opacity: 0, y: 10, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.95 }}
              className="absolute right-0 mt-2 w-80 bg-white rounded-3xl shadow-2xl border border-brand-100 z-[70] overflow-hidden"
            >
              <div className="p-6 border-b border-brand-50 bg-brand-50/30">
                <h3 className="font-serif font-bold text-lg text-brand-900">Reminders</h3>
                <p className="text-[10px] font-black text-brand-400 uppercase tracking-widest mt-1">
                  {reminders.length} Active Notifications
                </p>
              </div>
              <div className="max-h-96 overflow-y-auto p-2 custom-scrollbar">
                {reminders.length === 0 ? (
                  <div className="p-8 text-center">
                    <div className="w-12 h-12 bg-stone-50 rounded-full flex items-center justify-center mx-auto mb-3 text-stone-300">
                      <BellOff size={24} />
                    </div>
                    <p className="text-sm font-bold text-stone-400">All caught up!</p>
                  </div>
                ) : (
                  <div className="space-y-1">
                    {reminders.map(r => (
                      <div key={r.id} className="flex items-center gap-4 p-3 rounded-2xl hover:bg-stone-50 transition-colors group">
                        <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${r.color}`}>
                          <r.icon size={18} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-black text-stone-800 truncate">{r.title}</p>
                          <p className="text-[10px] font-bold text-stone-400 uppercase tracking-wider mt-0.5">{r.subtitle}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
};

const Sidebar = ({ activeTab, setActiveTab, patient, meds, appointments, onUpdatePatient, onLogout }: { activeTab: string, setActiveTab: (t: string) => void, patient: Patient | null, meds: Medication[], appointments: Appointment[], onUpdatePatient: (p: any) => void, onLogout: () => void }) => {
  const { t } = useTranslation(patient);
  const lang = patient?.language || 'English';

  const menuItems = [
    { id: 'dashboard', label: t('dashboard'), icon: Activity },
    { id: 'meditracker', label: t('meditracker'), icon: Clock },
    { id: 'diet', label: t('diet'), icon: Utensils },
    { id: 'chat', label: t('chat'), icon: MessageSquare },
    { id: 'reports', label: t('reports'), icon: FileText },
    { id: 'appointments', label: t('appointments'), icon: Calendar },
  ];

  const languages = [
    { code: 'English', native: 'EN' },
    { code: 'Hindi', native: 'HI' },
    { code: 'Marathi', native: 'MR' },
    { code: 'Bengali', native: 'BN' },
    { code: 'Tamil', native: 'TA' },
    { code: 'Telugu', native: 'TE' },
  ];

  return (
    <div className="w-72 bg-white h-screen border-r border-brand-100 flex flex-col fixed left-0 top-0 z-50 shadow-2xl shadow-brand-900/5 overflow-hidden">
      <div className="p-8 pb-4">
        <div className="flex items-center justify-between mb-8">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 bg-brand-500 rounded-2xl flex items-center justify-center text-white shadow-lg shadow-brand-500/20">
              <Heart size={28} fill="currentColor" />
            </div>
            <div>
              <h1 className="text-2xl font-serif font-black text-brand-900 tracking-tighter leading-none">JANANI</h1>
              <p className="text-[10px] font-bold text-brand-400 uppercase tracking-[0.2em] mt-1">Maternal Care</p>
            </div>
          </div>
          <div className="flex items-center gap-1">
            <RemindersPopover meds={meds} appointments={appointments} />
            <button 
              onClick={onLogout}
              className="p-2 text-stone-400 hover:text-red-500 transition-colors"
              title="Logout"
            >
              <LogOut size={20} />
            </button>
          </div>
        </div>

        <div className="flex bg-stone-50 p-1 rounded-xl mb-6">
          {languages.map((l) => (
            <button
              key={l.code}
              onClick={() => onUpdatePatient({ ...patient, language: l.code })}
              className={`flex-1 py-1.5 text-[10px] font-black rounded-lg transition-all ${
                lang === l.code 
                  ? 'bg-white text-brand-600 shadow-sm ring-1 ring-stone-200' 
                  : 'text-stone-400 hover:text-stone-600'
              }`}
            >
              {l.native}
            </button>
          ))}
        </div>
      </div>
      
      <nav className="flex-1 px-4 space-y-1 overflow-y-auto custom-scrollbar">
        {menuItems.map((item) => (
          <button
            key={item.id}
            onClick={() => setActiveTab(item.id)}
            className={`w-full flex items-center gap-4 px-5 py-4 rounded-2xl transition-all duration-300 group ${
              activeTab === item.id 
                ? 'bg-brand-500 text-white shadow-lg shadow-brand-500/25 scale-[1.02]' 
                : 'text-stone-500 hover:bg-brand-50 hover:text-brand-600'
            }`}
          >
            <item.icon size={20} className={activeTab === item.id ? 'text-white' : 'group-hover:scale-110 transition-transform'} />
            <span className="font-bold tracking-tight text-sm">{item.label}</span>
          </button>
        ))}
      </nav>
      
      <div className="p-6 mt-auto border-t border-brand-50 bg-stone-50/50">
        <button 
          onClick={() => setActiveTab('profile')}
          className={`w-full flex items-center gap-4 p-3 rounded-2xl transition-all text-left group ${
            activeTab === 'profile' ? 'bg-white shadow-md ring-1 ring-brand-100' : 'hover:bg-white/80'
          }`}
        >
          <div className="w-10 h-10 bg-brand-100 rounded-full flex items-center justify-center text-brand-600 group-hover:rotate-12 transition-transform">
            <User size={20} />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-xs font-black text-stone-800 truncate uppercase tracking-wider">{patient?.name || 'Priya Sharma'}</p>
            <p className="text-[10px] text-brand-500 font-bold uppercase tracking-widest mt-0.5">
              {patient?.trimester ? `${patient.trimester === 1 ? '1st' : patient.trimester === 2 ? '2nd' : '3rd'} Trimester` : 'Loading...'}
            </p>
          </div>
        </button>
      </div>
    </div>
  );
};

const Dashboard = ({ patient, appointments, meds, onToggleTaken }: { patient: Patient | null, appointments: Appointment[], meds: Medication[], onToggleTaken: (id: number) => void }) => {
  const { t } = useTranslation(patient);
  
  return (
    <div className="space-y-8">
      <header className="flex justify-between items-end">
        <div>
          <h2 className="text-4xl font-serif font-bold text-stone-900 mb-2">{t('welcome')}, {patient?.name?.split(' ')[0] || 'Priya'}</h2>
          <p className="text-stone-500">{t('trimester_info', { trimester: patient?.trimester?.toString() || '-' })}</p>
        </div>
        <div className="flex gap-4">
          <div className="bg-white p-4 rounded-2xl border border-brand-100 shadow-sm flex items-center gap-3">
            <div className="w-10 h-10 bg-blue-50 text-blue-500 rounded-full flex items-center justify-center">
              <Calendar size={20} />
            </div>
            <div>
              <p className="text-xs text-stone-400 uppercase font-bold tracking-wider">{t('due_date')}</p>
              <p className="font-semibold">{patient?.due_date ? new Date(patient.due_date).toLocaleDateString() : 'Aug 15, 2026'}</p>
            </div>
          </div>
        </div>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="col-span-2 glass-card p-8 relative overflow-hidden">
          <div className="relative z-10">
            <h3 className="text-2xl font-serif font-bold mb-4">{t('pregnancy_progress')}</h3>
            <div className="flex items-end gap-2 mb-6">
              <span className="text-6xl font-serif font-black text-brand-600">{patient?.trimester === 1 ? '12' : patient?.trimester === 2 ? '24' : '36'}</span>
              <span className="text-xl text-stone-600 font-bold mb-2">/ 40 Weeks</span>
            </div>
            <div className="w-full bg-brand-100 h-3 rounded-full overflow-hidden">
              <motion.div 
                initial={{ width: 0 }}
                animate={{ width: patient?.trimester === 1 ? '30%' : patient?.trimester === 2 ? '60%' : '90%' }}
                transition={{ duration: 1.5, ease: "easeOut" }}
                className="bg-brand-500 h-full rounded-full"
              />
            </div>
            <div className="flex justify-between mt-3 text-xs font-bold text-stone-400 uppercase tracking-widest">
              <span>{t('conception')}</span>
              <span>{t('trimester')} {patient?.trimester || '-'}</span>
              <span>{t('delivery')}</span>
            </div>
          </div>
          <div className="absolute top-0 right-0 w-64 h-64 bg-brand-100/30 rounded-full -mr-20 -mt-20 blur-3xl" />
        </div>

        <div className="p-8 bg-brand-900 text-white rounded-[2rem] shadow-xl relative overflow-hidden">
          <div className="relative z-10">
            <h3 className="text-xl font-serif font-bold mb-6">{t('daily_checklist')}</h3>
            <ul className="space-y-4">
              <li className="flex items-center gap-3">
                <div className="w-6 h-6 rounded-full border-2 border-brand-300 flex items-center justify-center">
                  <CheckCircle2 size={14} className="text-brand-300" />
                </div>
                <span className="text-brand-100 font-medium">{t('morning_vitamins')}</span>
              </li>
              <li className="flex items-center gap-3">
                <div className="w-6 h-6 rounded-full border-2 border-white flex items-center justify-center bg-white">
                  <CheckCircle2 size={14} className="text-brand-900" />
                </div>
                <span className="font-bold text-white">{t('hydration')} (2L)</span>
              </li>
              <li className="flex items-center gap-3">
                <div className="w-6 h-6 rounded-full border-2 border-brand-300 flex items-center justify-center">
                  <CheckCircle2 size={14} className="text-brand-300" />
                </div>
                <span className="text-brand-100 font-medium">{t('walk')}</span>
              </li>
            </ul>
          </div>
          <div className="absolute top-0 right-0 w-32 h-32 bg-white/5 rounded-full -mr-10 -mt-10 blur-2xl" />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="glass-card p-6">
          <div className="flex justify-between items-center mb-6">
            <h3 className="text-xl font-serif font-bold">{t('upcoming_appointments')}</h3>
            <button className="text-brand-600 text-sm font-bold flex items-center gap-1">{t('view_all')} <ChevronRight size={16} /></button>
          </div>
          <div className="space-y-4">
            {appointments.slice(0, 2).map((apt) => (
              <div key={apt.id} className="flex items-center gap-4 p-4 rounded-2xl bg-white border border-brand-100 shadow-sm">
                <div className="w-12 h-12 bg-brand-50 rounded-xl flex flex-col items-center justify-center">
                  <span className="text-[10px] font-black text-brand-400 uppercase">
                    {isNaN(new Date(apt.date).getTime()) ? '???' : new Date(apt.date).toLocaleString('default', { month: 'short' })}
                  </span>
                  <span className="text-lg font-serif font-black text-brand-600 leading-none">
                    {isNaN(new Date(apt.date).getTime()) ? '--' : new Date(apt.date).getDate()}
                  </span>
                </div>
                <div className="flex-1">
                  <p className="font-black text-stone-900">{apt.type}</p>
                  <p className="text-sm text-stone-600 font-bold">{apt.doctor_name}</p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-bold text-stone-800">{apt.time}</p>
                  <span className="text-[10px] px-2 py-0.5 bg-green-100 text-green-700 rounded-full font-bold uppercase">{apt.status}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="glass-card p-6">
          <div className="flex justify-between items-center mb-6">
            <h3 className="text-xl font-serif font-bold">{t('meditracker')}</h3>
            <button className="text-brand-600 text-sm font-bold flex items-center gap-1">{t('manage')} <ChevronRight size={16} /></button>
          </div>
          <div className="space-y-4">
            {meds.slice(0, 3).map((med) => (
              <div key={med.id} className="flex items-center justify-between p-4 rounded-2xl bg-white border border-brand-100 shadow-sm">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-brand-50 text-brand-600 rounded-full flex items-center justify-center">
                    <Clock size={20} />
                  </div>
                  <div>
                    <p className="font-black text-stone-900">{med.name}</p>
                    <p className="text-xs text-stone-600 font-bold">{med.dosage} • {med.time}</p>
                  </div>
                </div>
                <button 
                  onClick={() => onToggleTaken(med.id)}
                  className={`w-8 h-8 rounded-full flex items-center justify-center transition-colors ${med.taken ? 'bg-green-500 text-white' : 'border-2 border-stone-200 text-stone-300'}`}
                >
                  <CheckCircle2 size={20} />
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

const MediTracker = ({ patient, meds, onAddMed, onToggleReminder, onToggleTaken }: { patient: Patient | null, meds: Medication[], onAddMed: (m: any) => void, onToggleReminder: (id: number) => void, onToggleTaken: (id: number) => void }) => {
  const { t } = useTranslation(patient);
  const [showAdd, setShowAdd] = useState(false);
  const [newMed, setNewMed] = useState({ name: '', dosage: '', frequency: '', time: '', reminders_enabled: true });

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      <div className="flex justify-between items-center">
        <h2 className="text-3xl font-serif font-bold">{t('meditracker')}</h2>
        <button 
          onClick={() => setShowAdd(true)}
          className="btn-primary flex items-center gap-2"
        >
          <Plus size={20} /> {t('add_medication')}
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4">
        {meds.map((med) => (
          <div key={med.id} className="glass-card p-6 flex items-center justify-between">
            <div className="flex items-center gap-6">
              <div className="w-14 h-14 bg-brand-50 text-brand-500 rounded-2xl flex items-center justify-center">
                <Clock size={28} />
              </div>
              <div>
                <h4 className="text-xl font-bold text-stone-800">{med.name}</h4>
                <div className="flex gap-4 mt-1">
                  <span className="text-sm text-stone-500 flex items-center gap-1"><Activity size={14} /> {med.dosage}</span>
                  <span className="text-sm text-stone-500 flex items-center gap-1"><Clock size={14} /> {med.time}</span>
                  <span className="text-sm text-stone-500 flex items-center gap-1"><Calendar size={14} /> {med.frequency}</span>
                </div>
              </div>
            </div>
            <div className="flex items-center gap-4">
              <button 
                onClick={() => onToggleReminder(med.id)}
                className={`p-2 rounded-full transition-colors ${med.reminders_enabled ? 'bg-brand-100 text-brand-600' : 'bg-stone-100 text-stone-400'}`}
                title={med.reminders_enabled ? "Disable Reminders" : "Enable Reminders"}
              >
                {med.reminders_enabled ? <Bell size={20} /> : <BellOff size={20} />}
              </button>
              <div className="text-right mr-4">
                <p className="text-xs font-bold text-stone-400 uppercase">{t('status')}</p>
                <p className={`text-sm font-bold ${med.taken ? 'text-green-600' : 'text-amber-600'}`}>
                  {med.taken ? t('taken') : t('pending')}
                </p>
              </div>
              <button 
                onClick={() => onToggleTaken(med.id)}
                className={`px-6 py-2 rounded-full font-bold transition-all ${med.taken ? 'bg-stone-100 text-stone-400' : 'bg-brand-100 text-brand-600 hover:bg-brand-200'}`}
              >
                {med.taken ? t('undo') : t('mark_as_taken')}
              </button>
            </div>
          </div>
        ))}
      </div>

      <AnimatePresence>
        {showAdd && (
          <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-[100] flex items-center justify-center p-4">
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-white rounded-3xl p-8 w-full max-w-md shadow-2xl"
            >
              <h3 className="text-2xl font-serif font-bold mb-6">{t('add_medication')}</h3>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-bold text-stone-600 mb-1">{t('medication_name')}</label>
                  <input 
                    type="text" 
                    className="w-full px-4 py-3 rounded-xl border border-stone-200 focus:ring-2 focus:ring-brand-500 outline-none"
                    placeholder="e.g. Folic Acid"
                    value={newMed.name}
                    onChange={(e) => setNewMed({...newMed, name: e.target.value})}
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-bold text-stone-600 mb-1">Dosage</label>
                    <input 
                      type="text" 
                      className="w-full px-4 py-3 rounded-xl border border-stone-200 focus:ring-2 focus:ring-brand-500 outline-none"
                      placeholder="5mg"
                      value={newMed.dosage}
                      onChange={(e) => setNewMed({...newMed, dosage: e.target.value})}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-bold text-stone-600 mb-1">Time</label>
                    <input 
                      type="time" 
                      className="w-full px-4 py-3 rounded-xl border border-stone-200 focus:ring-2 focus:ring-brand-500 outline-none"
                      value={newMed.time}
                      onChange={(e) => setNewMed({...newMed, time: e.target.value})}
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-bold text-stone-600 mb-1">Frequency</label>
                  <select 
                    className="w-full px-4 py-3 rounded-xl border border-stone-200 focus:ring-2 focus:ring-brand-500 outline-none"
                    value={newMed.frequency}
                    onChange={(e) => setNewMed({...newMed, frequency: e.target.value})}
                  >
                    <option value="">Select Frequency</option>
                    <option value="Daily">Daily</option>
                    <option value="Twice a Day">Twice a Day</option>
                    <option value="Weekly">Weekly</option>
                  </select>
                </div>
                <div className="flex items-center gap-3">
                  <input 
                    type="checkbox" 
                    id="reminders"
                    checked={newMed.reminders_enabled}
                    onChange={(e) => setNewMed({...newMed, reminders_enabled: e.target.checked})}
                    className="w-5 h-5 accent-brand-500"
                  />
                  <label htmlFor="reminders" className="text-sm font-bold text-stone-600">Enable Reminders</label>
                </div>
              </div>
              <div className="flex gap-4 mt-8">
                <button onClick={() => setShowAdd(false)} className="flex-1 btn-secondary">Cancel</button>
                <button 
                  onClick={() => {
                    onAddMed(newMed);
                    setShowAdd(false);
                    setNewMed({ name: '', dosage: '', frequency: '', time: '', reminders_enabled: true });
                  }} 
                  className="flex-1 btn-primary"
                >
                  Save
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

const ProfileView = ({ patient, onSave }: { patient: Patient | null, onSave: (p: any) => void }) => {
  const { t } = useTranslation(patient);
  const [data, setData] = useState({
    name: patient?.name || '',
    trimester: patient?.trimester || 1,
    due_date: patient?.due_date || '',
    condition: patient?.condition || 'Normal',
    allergies: patient?.allergies || 'None',
    preferences: patient?.preferences || 'Vegetarian',
    language: patient?.language || 'English'
  });

  const languages = [
    { code: 'English', label: 'English', native: 'English' },
    { code: 'Hindi', label: 'Hindi', native: 'हिन्दी' },
    { code: 'Marathi', label: 'Marathi', native: 'मराठी' },
    { code: 'Bengali', label: 'Bengali', native: 'বাংলা' },
    { code: 'Telugu', label: 'Telugu', native: 'తెలుగు' },
    { code: 'Tamil', label: 'Tamil', native: 'தமிழ்' },
    { code: 'Gujarati', label: 'Gujarati', native: 'ગુજરાતી' },
    { code: 'Kannada', label: 'Kannada', native: 'ಕನ್ನಡ' },
    { code: 'Malayalam', label: 'Malayalam', native: 'മലയാളം' },
    { code: 'Punjabi', label: 'Punjabi', native: 'ਪੰਜਾਬੀ' },
  ];

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      <header>
        <h2 className="text-4xl font-serif font-bold text-stone-900 mb-2">{t('health_assessment')}</h2>
        <p className="text-stone-500">{t('health_desc')}</p>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2 space-y-6">
          <div className="glass-card p-8 space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="block text-sm font-bold text-stone-600 mb-2">{t('full_name')}</label>
                <input 
                  type="text" 
                  className="w-full px-5 py-4 rounded-2xl border border-stone-200 focus:ring-2 focus:ring-brand-500 outline-none transition-all"
                  value={data.name}
                  onChange={(e) => setData({...data, name: e.target.value})}
                />
              </div>
              <div>
                <label className="block text-sm font-bold text-stone-600 mb-2">{t('due_date')}</label>
                <input 
                  type="date" 
                  className="w-full px-5 py-4 rounded-2xl border border-stone-200 focus:ring-2 focus:ring-brand-500 outline-none transition-all"
                  value={data.due_date}
                  onChange={(e) => setData({...data, due_date: e.target.value})}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="block text-sm font-bold text-stone-600 mb-2">{t('trimester')}</label>
                <div className="flex gap-2">
                  {[1, 2, 3].map((num) => (
                    <button
                      key={num}
                      onClick={() => setData({...data, trimester: num})}
                      className={`flex-1 py-3 rounded-xl font-bold transition-all ${
                        data.trimester === num 
                          ? 'bg-brand-500 text-white shadow-md' 
                          : 'bg-stone-50 text-stone-500 hover:bg-stone-100'
                      }`}
                    >
                      {num}{num === 1 ? 'st' : num === 2 ? 'nd' : 'rd'}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label className="block text-sm font-bold text-stone-600 mb-2">{t('food_preference')}</label>
                <select 
                  className="w-full px-5 py-4 rounded-2xl border border-stone-200 focus:ring-2 focus:ring-brand-500 outline-none transition-all appearance-none bg-white"
                  value={data.preferences}
                  onChange={(e) => setData({...data, preferences: e.target.value})}
                >
                  <option value="Vegetarian">Vegetarian</option>
                  <option value="Non-Vegetarian">Non-Vegetarian</option>
                  <option value="Vegan">Vegan</option>
                  <option value="Eggetarian">Eggetarian</option>
                  <option value="Jain">Jain</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-sm font-bold text-stone-600 mb-2">{t('allergies')}</label>
              <input 
                type="text" 
                className="w-full px-5 py-4 rounded-2xl border border-stone-200 focus:ring-2 focus:ring-brand-500 outline-none transition-all"
                placeholder="e.g. Peanuts, Lactose, Gluten"
                value={data.allergies}
                onChange={(e) => setData({...data, allergies: e.target.value})}
              />
            </div>

            <div>
              <label className="block text-sm font-bold text-stone-600 mb-2">{t('health_condition')}</label>
              <textarea 
                className="w-full px-5 py-4 rounded-2xl border border-stone-200 focus:ring-2 focus:ring-brand-500 outline-none transition-all h-32 resize-none"
                placeholder="e.g. Gestational Diabetes, Hypertension, or Normal"
                value={data.condition}
                onChange={(e) => setData({...data, condition: e.target.value})}
              />
            </div>

            <button 
              onClick={() => onSave(data)}
              className="w-full btn-primary py-5 text-lg font-bold shadow-xl shadow-brand-500/30"
            >
              {t('update_profile')}
            </button>
          </div>
        </div>

        <div className="space-y-6">
          <div className="glass-card p-8">
            <h3 className="text-xl font-serif font-bold mb-6 flex items-center gap-2 text-brand-900">
              <MessageSquare size={20} />
              {t('preferred_language')}
            </h3>
            <div className="grid grid-cols-1 gap-2">
              {languages.map((lang) => (
                <button
                  key={lang.code}
                  onClick={() => setData({...data, language: lang.code})}
                  className={`flex items-center justify-between px-5 py-4 rounded-2xl transition-all border ${
                    data.language === lang.code 
                      ? 'bg-brand-50 border-brand-200 text-brand-700 ring-1 ring-brand-500' 
                      : 'bg-white border-stone-100 text-stone-600 hover:border-brand-200'
                  }`}
                >
                  <div className="text-left">
                    <p className="font-bold leading-none">{lang.native}</p>
                    <p className="text-[10px] uppercase tracking-widest mt-1 opacity-60">{lang.label}</p>
                  </div>
                  {data.language === lang.code && <CheckCircle2 size={18} className="text-brand-500" />}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

const DietPlanView = ({ patient, onUpdatePatient }: { patient: Patient | null, onUpdatePatient: (p: any) => void }) => {
  const [plan, setPlan] = useState<DietPlan | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchPlan = async () => {
    if (!patient) return;
    setLoading(true);
    setError(null);
    try {
      const data = await getDietPlan(
        patient.trimester, 
        patient.condition, 
        patient.allergies, 
        patient.preferences, 
        patient.language
      );
      setPlan(data);
    } catch (err) {
      console.error("Error fetching diet plan:", err);
      setError("Failed to load diet plan. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPlan();
  }, [patient]);

  if (loading) return (
    <div className="flex flex-col items-center justify-center h-64 space-y-4">
      <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-brand-500"></div>
      <p className="text-stone-500 font-medium">Crafting your personalized plan...</p>
    </div>
  );

  if (error) return (
    <div className="flex flex-col items-center justify-center h-64 space-y-4">
      <div className="w-16 h-16 bg-red-50 text-red-500 rounded-full flex items-center justify-center">
        <AlertCircle size={32} />
      </div>
      <p className="text-stone-600 font-medium">{error}</p>
      <button onClick={fetchPlan} className="btn-primary">Retry</button>
    </div>
  );

  return (
    <div className="max-w-5xl mx-auto space-y-8">
      <header className="text-center">
        <h2 className="text-4xl font-serif font-bold text-stone-900 mb-2">Personalized Diet Plan</h2>
        <p className="text-stone-500">Trimester {patient?.trimester || '-'} • {patient?.condition} Condition</p>
      </header>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        <div className="md:col-span-2 space-y-6">
          {[
            { label: 'Breakfast', icon: Utensils, content: plan?.breakfast, color: 'bg-orange-50 text-orange-600' },
            { label: 'Mid-Morning Snack', icon: Clock, content: plan?.midMorningSnack, color: 'bg-yellow-50 text-yellow-600' },
            { label: 'Lunch', icon: Utensils, content: plan?.lunch, color: 'bg-green-50 text-green-600' },
            { label: 'Evening Snack', icon: Clock, content: plan?.eveningSnack, color: 'bg-blue-50 text-blue-600' },
            { label: 'Dinner', icon: Utensils, content: plan?.dinner, color: 'bg-purple-50 text-purple-600' },
          ].map((meal, idx) => (
            <motion.div 
              key={meal.label}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.1 }}
              className="glass-card p-6 flex gap-6"
            >
              <div className={`w-16 h-16 rounded-2xl flex items-center justify-center shrink-0 ${meal.color}`}>
                <meal.icon size={32} />
              </div>
              <div>
                <h4 className="text-xl font-black text-stone-900 mb-2">{meal.label}</h4>
                <p className="text-stone-700 font-medium leading-relaxed">{meal.content || 'Loading...'}</p>
              </div>
            </motion.div>
          ))}
        </div>

        <div className="space-y-6">
          <div className="glass-card p-6 bg-brand-50 border-brand-200">
            <h3 className="text-xl font-serif font-bold mb-4 flex items-center gap-2">
              <AlertCircle size={20} className="text-brand-600" />
              Key Nutrients
            </h3>
            <div className="flex flex-wrap gap-2">
              {plan?.keyNutrients?.map((n) => (
                <span key={n} className="px-3 py-1 bg-white border border-brand-200 rounded-full text-sm font-medium text-brand-700">
                  {n}
                </span>
              ))}
              {(!plan?.keyNutrients || plan.keyNutrients.length === 0) && !loading && (
                <p className="text-sm text-stone-400 italic">No specific nutrients listed.</p>
              )}
            </div>
          </div>

          <div className="glass-card p-6">
            <h3 className="text-xl font-serif font-bold mb-4">Hydration Goal</h3>
            <div className="flex items-center gap-4 mb-4">
              <div className="text-4xl font-serif font-bold text-blue-500">2.5L</div>
              <div className="text-stone-400 text-sm">per day</div>
            </div>
            <div className="w-full bg-blue-50 h-2 rounded-full overflow-hidden">
              <div className="bg-blue-500 h-full w-3/4 rounded-full" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

const LoginPage = ({ onLogin }: { onLogin: (user: UserAuth) => void }) => {
  const [isLogin, setIsLogin] = useState(true);
  const [role, setRole] = useState<'patient' | 'doctor'>('patient');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const endpoint = isLogin ? '/api/login' : '/api/signup';
    const body = isLogin ? { username, password } : { username, password, role, name };

    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });
      const data = await res.json();
      if (data.success) {
        if (isLogin) {
          onLogin(data.user);
        } else {
          setIsLogin(true);
          alert("Account created! Please login.");
        }
      } else {
        setError(data.message || "Something went wrong");
      }
    } catch (err) {
      setError("Failed to connect to server");
    }
  };

  return (
    <div className="min-h-screen bg-brand-50/30 flex items-center justify-center p-6">
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="bg-white rounded-[2.5rem] shadow-2xl shadow-brand-900/10 p-12 w-full max-w-md border border-brand-100"
      >
        <div className="text-center mb-10">
          <div className="w-20 h-20 bg-brand-500 rounded-3xl flex items-center justify-center text-white mx-auto shadow-xl shadow-brand-500/30 mb-6">
            <Heart size={44} fill="currentColor" />
          </div>
          <h1 className="text-4xl font-serif font-black text-brand-900 tracking-tighter mb-2">JANANI</h1>
          <p className="text-stone-500 font-medium">Your Maternal Care Companion</p>
        </div>

        <div className="flex bg-stone-50 p-1 rounded-2xl mb-8">
          <button 
            onClick={() => setIsLogin(true)}
            className={`flex-1 py-3 rounded-xl font-bold transition-all ${isLogin ? 'bg-white text-brand-600 shadow-sm' : 'text-stone-400'}`}
          >
            Login
          </button>
          <button 
            onClick={() => setIsLogin(false)}
            className={`flex-1 py-3 rounded-xl font-bold transition-all ${!isLogin ? 'bg-white text-brand-600 shadow-sm' : 'text-stone-400'}`}
          >
            Sign Up
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          {!isLogin && (
            <>
              <div className="flex bg-stone-50 p-1 rounded-2xl mb-4">
                <button 
                  type="button"
                  onClick={() => setRole('patient')}
                  className={`flex-1 py-2 rounded-xl text-xs font-black transition-all ${role === 'patient' ? 'bg-brand-500 text-white shadow-md' : 'text-stone-400'}`}
                >
                  PATIENT
                </button>
                <button 
                  type="button"
                  onClick={() => setRole('doctor')}
                  className={`flex-1 py-2 rounded-xl text-xs font-black transition-all ${role === 'doctor' ? 'bg-brand-500 text-white shadow-md' : 'text-stone-400'}`}
                >
                  DOCTOR
                </button>
              </div>
              <div>
                <label className="block text-xs font-black text-stone-400 uppercase tracking-widest mb-2 ml-1">Full Name</label>
                <input 
                  type="text" 
                  required
                  className="w-full px-6 py-4 rounded-2xl border border-stone-100 bg-stone-50/50 focus:ring-2 focus:ring-brand-500 outline-none transition-all font-medium"
                  placeholder="Enter your name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>
            </>
          )}
          <div>
            <label className="block text-xs font-black text-stone-400 uppercase tracking-widest mb-2 ml-1">Username</label>
            <input 
              type="text" 
              required
              className="w-full px-6 py-4 rounded-2xl border border-stone-100 bg-stone-50/50 focus:ring-2 focus:ring-brand-500 outline-none transition-all font-medium"
              placeholder="Enter username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
            />
          </div>
          <div>
            <label className="block text-xs font-black text-stone-400 uppercase tracking-widest mb-2 ml-1">Password</label>
            <input 
              type="password" 
              required
              className="w-full px-6 py-4 rounded-2xl border border-stone-100 bg-stone-50/50 focus:ring-2 focus:ring-brand-500 outline-none transition-all font-medium"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
          {error && <p className="text-red-500 text-xs font-bold text-center mt-2">{error}</p>}
          <button 
            type="submit"
            className="w-full btn-primary py-5 text-lg font-black shadow-xl shadow-brand-500/25 mt-4"
          >
            {isLogin ? 'Sign In' : 'Create Account'}
          </button>
        </form>
      </motion.div>
    </div>
  );
};

const DoctorPortal = ({ onLogout }: { onLogout: () => void }) => {
  const [patients, setPatients] = useState<Patient[]>([]);
  const [selectedPatient, setSelectedPatient] = useState<Patient | null>(null);
  const [patientData, setPatientData] = useState<{ meds: Medication[], appointments: Appointment[], reports: Report[] }>({ meds: [], appointments: [], reports: [] });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchPatients();
  }, []);

  const fetchPatients = async () => {
    const res = await fetch('/api/doctor/patients');
    const data = await res.json();
    setPatients(data);
    setLoading(false);
  };

  const viewPatient = async (p: Patient) => {
    setSelectedPatient(p);
    const [mRes, aRes, rRes] = await Promise.all([
      fetch(`/api/medications?patient_id=${p.id}`),
      fetch(`/api/appointments?patient_id=${p.id}`),
      fetch(`/api/reports?patient_id=${p.id}`)
    ]);
    const [meds, apts, reports] = await Promise.all([mRes.json(), aRes.json(), rRes.json()]);
    setPatientData({ meds, appointments: apts, reports });
  };

  return (
    <div className="min-h-screen bg-brand-50/20 flex">
      <div className="w-80 bg-white border-r border-brand-100 flex flex-col fixed h-screen shadow-2xl shadow-brand-900/5">
        <div className="p-8">
          <div className="flex items-center justify-between mb-10">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-brand-500 rounded-xl flex items-center justify-center text-white">
                <Heart size={24} fill="currentColor" />
              </div>
              <h1 className="text-xl font-serif font-black text-brand-900 tracking-tighter">DOCTOR</h1>
            </div>
            <div className="flex items-center gap-2">
              <RemindersPopover meds={patientData.meds} appointments={patientData.appointments} />
              <button onClick={onLogout} className="p-2 text-stone-400 hover:text-red-500 transition-colors">
                <LogOut size={20} />
              </button>
            </div>
          </div>
          <h3 className="text-xs font-black text-stone-400 uppercase tracking-widest mb-4">Patient List</h3>
          <div className="space-y-2 overflow-y-auto max-h-[calc(100vh-12rem)] custom-scrollbar pr-2">
            {patients.map(p => (
              <button 
                key={p.id}
                onClick={() => viewPatient(p)}
                className={`w-full text-left p-4 rounded-2xl transition-all ${selectedPatient?.id === p.id ? 'bg-brand-500 text-white shadow-lg shadow-brand-500/20' : 'hover:bg-stone-50 text-stone-600'}`}
              >
                <p className="font-bold text-sm">{p.name}</p>
                <p className={`text-[10px] font-bold uppercase tracking-widest mt-1 ${selectedPatient?.id === p.id ? 'text-brand-100' : 'text-stone-400'}`}>
                  Trimester {p.trimester} • {p.condition}
                </p>
              </button>
            ))}
          </div>
        </div>
      </div>

      <main className="flex-1 ml-80 p-12 overflow-y-auto">
        {selectedPatient ? (
          <motion.div 
            key={selectedPatient.id}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-8"
          >
            <header className="flex justify-between items-start">
              <div>
                <h2 className="text-4xl font-serif font-bold text-stone-900 mb-2">{selectedPatient.name}</h2>
                <div className="flex gap-4">
                  <span className="px-3 py-1 bg-brand-100 text-brand-700 rounded-full text-xs font-bold uppercase tracking-wider">Trimester {selectedPatient.trimester}</span>
                  <span className="px-3 py-1 bg-stone-100 text-stone-700 rounded-full text-xs font-bold uppercase tracking-wider">{selectedPatient.condition}</span>
                </div>
              </div>
              <div className="text-right">
                <p className="text-xs font-black text-stone-400 uppercase tracking-widest mb-1">Due Date</p>
                <p className="text-xl font-serif font-bold text-brand-600">{new Date(selectedPatient.due_date).toLocaleDateString()}</p>
              </div>
            </header>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              <div className="glass-card p-8">
                <h3 className="text-xl font-serif font-bold mb-6 flex items-center gap-2">
                  <Clock size={20} className="text-brand-500" />
                  Medication Adherence
                </h3>
                <div className="space-y-4">
                  {patientData.meds.map(med => (
                    <div key={med.id} className="flex items-center justify-between p-4 rounded-2xl bg-stone-50 border border-stone-100">
                      <div>
                        <p className="font-bold text-stone-800">{med.name}</p>
                        <p className="text-xs text-stone-500">{med.dosage} • {med.time}</p>
                      </div>
                      <span className={`px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest ${med.taken ? 'bg-green-100 text-green-700' : 'bg-amber-100 text-amber-700'}`}>
                        {med.taken ? 'Taken' : 'Pending'}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="glass-card p-8">
                <h3 className="text-xl font-serif font-bold mb-6 flex items-center gap-2">
                  <FileText size={20} className="text-brand-500" />
                  Medical Reports
                </h3>
                <div className="space-y-4">
                  {patientData.reports.map(report => (
                    <div key={report.id} className="p-4 rounded-2xl bg-stone-50 border border-stone-100">
                      <div className="flex justify-between items-start mb-2">
                        <p className="font-bold text-stone-800">{report.file_name}</p>
                        <span className="text-[10px] text-stone-400 font-bold">{new Date(report.upload_date).toLocaleDateString()}</span>
                      </div>
                      <p className="text-xs text-stone-600 line-clamp-2 italic">"{report.summary.slice(0, 100)}..."</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="glass-card p-8">
              <h3 className="text-xl font-serif font-bold mb-6 flex items-center gap-2">
                <Calendar size={20} className="text-brand-500" />
                Upcoming Appointments
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {patientData.appointments.map(apt => (
                  <div key={apt.id} className="flex items-center gap-4 p-4 rounded-2xl bg-stone-50 border border-stone-100">
                    <div className="w-12 h-12 bg-white rounded-xl flex flex-col items-center justify-center shadow-sm">
                      <span className="text-[10px] font-bold text-stone-400 uppercase">{new Date(apt.date).toLocaleString('default', { month: 'short' })}</span>
                      <span className="text-lg font-bold text-brand-600 leading-none">{new Date(apt.date).getDate()}</span>
                    </div>
                    <div className="flex-1">
                      <p className="font-bold text-stone-800">{apt.type}</p>
                      <p className="text-xs text-stone-500">{apt.time}</p>
                    </div>
                    <span className="px-3 py-1 bg-brand-100 text-brand-700 rounded-full text-[10px] font-black uppercase tracking-widest">{apt.status}</span>
                  </div>
                ))}
              </div>
            </div>
          </motion.div>
        ) : (
          <div className="h-full flex flex-col items-center justify-center text-center space-y-6">
            <div className="w-24 h-24 bg-brand-100 rounded-full flex items-center justify-center text-brand-500">
              <Stethoscope size={48} />
            </div>
            <div>
              <h3 className="text-2xl font-serif font-bold text-stone-800">Select a patient to monitor</h3>
              <p className="text-stone-500 max-w-sm mx-auto mt-2">Choose a patient from the sidebar to view their health progress, medications, and reports.</p>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};

const ChatBot = ({ language }: { language: string }) => {
  const [messages, setMessages] = useState<{ role: 'user' | 'model', parts: { text: string }[] }[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const handleSend = async () => {
    if (!input.trim()) return;
    const userMsg = input;
    setInput('');
    setMessages(prev => [...prev, { role: 'user', parts: [{ text: userMsg }] }]);
    setLoading(true);
    
    try {
      const response = await chatWithJanani(userMsg, messages, language);
      setMessages(prev => [...prev, { role: 'model', parts: [{ text: response || '' }] }]);
    } catch (error) {
      console.error("Chat error:", error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto h-[calc(100vh-12rem)] flex flex-col glass-card overflow-hidden">
      <div className="p-6 border-b border-brand-100 bg-brand-50/50 flex items-center gap-4">
        <div className="w-12 h-12 bg-brand-500 rounded-2xl flex items-center justify-center text-white shadow-lg">
          <MessageSquare size={24} fill="currentColor" />
        </div>
        <div>
          <h3 className="text-xl font-serif font-bold text-brand-900">Janani AI Assistant</h3>
          <p className="text-xs text-brand-600 font-bold uppercase tracking-wider">Online • Ready to help</p>
        </div>
      </div>

      <div ref={scrollRef} className="flex-1 overflow-y-auto p-6 space-y-6 bg-stone-50/30">
        {messages.length === 0 && (
          <div className="text-center py-12 space-y-4">
            <div className="w-20 h-20 bg-brand-100 rounded-full flex items-center justify-center mx-auto text-brand-500">
              <Heart size={40} />
            </div>
            <h4 className="text-2xl font-serif font-bold text-stone-800">How can I support you today?</h4>
            <p className="text-stone-500 max-w-xs mx-auto">Ask me about trimester tips, nutrition, or common pregnancy symptoms.</p>
          </div>
        )}
        {messages.map((msg, idx) => (
          <div key={idx} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            <div className={`max-w-[80%] p-4 rounded-3xl shadow-sm ${
              msg.role === 'user' 
                ? 'bg-brand-500 text-white rounded-tr-none' 
                : 'bg-white text-stone-800 border border-brand-100 rounded-tl-none'
            }`}>
              <div className="prose prose-sm max-w-none prose-stone">
                <Markdown>{msg.parts[0].text}</Markdown>
              </div>
            </div>
          </div>
        ))}
        {loading && (
          <div className="flex justify-start">
            <div className="bg-white p-4 rounded-3xl border border-brand-100 rounded-tl-none flex gap-1">
              <span className="w-2 h-2 bg-brand-300 rounded-full animate-bounce" />
              <span className="w-2 h-2 bg-brand-400 rounded-full animate-bounce [animation-delay:0.2s]" />
              <span className="w-2 h-2 bg-brand-500 rounded-full animate-bounce [animation-delay:0.4s]" />
            </div>
          </div>
        )}
      </div>

      <div className="p-6 bg-white border-t border-brand-100">
        <div className="flex gap-4">
          <input 
            type="text" 
            placeholder="Type your message here..."
            className="flex-1 px-6 py-4 rounded-full bg-stone-50 border border-stone-200 focus:ring-2 focus:ring-brand-500 outline-none transition-all"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyPress={(e) => e.key === 'Enter' && handleSend()}
          />
          <button 
            onClick={handleSend}
            disabled={loading}
            className="w-14 h-14 bg-brand-500 text-white rounded-full flex items-center justify-center shadow-lg hover:bg-brand-600 transition-all active:scale-90 disabled:opacity-50"
          >
            <Send size={24} />
          </button>
        </div>
      </div>
    </div>
  );
};

const Reports = ({ reports, onUpload }: { reports: Report[], onUpload: (r: any) => void }) => {
  const [analyzing, setAnalyzing] = useState(false);
  const [analysisResult, setAnalysisResult] = useState<string | null>(null);

  const parseSummary = (summary: string) => {
    try {
      return JSON.parse(summary);
    } catch (e) {
      return { summary, keyFindings: [], recommendations: [] };
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setAnalyzing(true);
    const reader = new FileReader();
    reader.onloadend = async () => {
      const base64 = reader.result as string;
      try {
        const summary = await analyzeMedicalReport(base64, file.type);
        setAnalysisResult(summary || "Could not analyze report.");
        onUpload({
          file_name: file.name,
          file_type: file.type,
          data: base64,
          summary: summary
        });
      } catch (error) {
        console.error("Analysis error:", error);
      } finally {
        setAnalyzing(false);
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="max-w-5xl mx-auto space-y-8">
      <div className="flex justify-between items-center">
        <h2 className="text-3xl font-serif font-bold">Medical Reports</h2>
        <label className="btn-primary flex items-center gap-2 cursor-pointer">
          <Upload size={20} /> Upload New Report
          <input type="file" className="hidden" onChange={handleFileUpload} accept="image/*,application/pdf" />
        </label>
      </div>

      {analyzing && (
        <div className="glass-card p-8 text-center space-y-4 bg-brand-50 border-brand-200 animate-pulse">
          <div className="w-16 h-16 bg-brand-100 rounded-full flex items-center justify-center mx-auto text-brand-500">
            <Activity className="animate-spin" />
          </div>
          <h3 className="text-2xl font-serif font-bold">Analyzing your report...</h3>
          <p className="text-stone-500">Janani AI is extracting key metrics and preparing a summary.</p>
        </div>
      )}

      {analysisResult && !analyzing && (() => {
        const data = parseSummary(analysisResult);
        return (
          <motion.div 
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="p-8 bg-brand-900 text-white rounded-[2rem] shadow-xl"
          >
            <div className="flex justify-between items-start mb-6">
              <h3 className="text-2xl font-serif font-bold">AI Analysis Summary</h3>
              <button onClick={() => setAnalysisResult(null)} className="text-brand-200 hover:text-white transition-colors">Close</button>
            </div>
            
            <div className="space-y-6">
              <div>
                <h4 className="text-brand-200 font-bold uppercase text-xs tracking-widest mb-2 opacity-80">Summary</h4>
                <p className="text-lg leading-relaxed font-medium">{data.summary}</p>
              </div>

              {data.keyFindings?.length > 0 && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="bg-white/10 p-6 rounded-2xl border border-white/10">
                    <h4 className="text-brand-200 font-bold uppercase text-xs tracking-widest mb-4 flex items-center gap-2">
                      <Activity size={14} /> Key Findings
                    </h4>
                    <ul className="space-y-3">
                      {data.keyFindings.map((finding: string, i: number) => (
                        <li key={i} className="flex items-start gap-3 text-sm font-medium">
                          <span className="w-1.5 h-1.5 bg-brand-300 rounded-full mt-1.5 shrink-0" />
                          {finding}
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="bg-white/10 p-6 rounded-2xl border border-white/10">
                    <h4 className="text-brand-200 font-bold uppercase text-xs tracking-widest mb-4 flex items-center gap-2">
                      <CheckCircle2 size={14} /> Recommendations
                    </h4>
                    <ul className="space-y-3">
                      {data.recommendations.map((rec: string, i: number) => (
                        <li key={i} className="flex items-start gap-3 text-sm font-medium">
                          <span className="w-1.5 h-1.5 bg-green-300 rounded-full mt-1.5 shrink-0" />
                          {rec}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        );
      })()}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {reports.map((report) => {
          const data = parseSummary(report.summary);
          return (
            <div key={report.id} className="glass-card p-6 hover:shadow-md transition-all cursor-pointer group" onClick={() => setAnalysisResult(report.summary)}>
              <div className="flex items-start gap-4">
                <div className="w-12 h-12 bg-stone-100 text-stone-500 rounded-xl flex items-center justify-center group-hover:bg-brand-100 group-hover:text-brand-600 transition-colors">
                  <FileText size={24} />
                </div>
                <div className="flex-1">
                  <h4 className="font-bold text-stone-800 truncate">{report.file_name}</h4>
                  <p className="text-xs text-stone-400 font-bold uppercase tracking-wider mt-1">
                    Uploaded on {new Date(report.upload_date).toLocaleDateString()}
                  </p>
                  <div className="mt-4 p-3 bg-stone-50 rounded-xl text-sm text-stone-600 line-clamp-3 italic">
                    {data.summary || "No summary available."}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

const Appointments = ({ appointments, onAddAppointment }: { appointments: Appointment[], onAddAppointment: (a: any) => void }) => {
  const [showAdd, setShowAdd] = useState(false);
  const [newApt, setNewApt] = useState({ doctor_name: '', date: '', time: '', type: '' });

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      <div className="flex justify-between items-center">
        <h2 className="text-3xl font-serif font-bold">Appointments</h2>
        <div className="flex gap-3">
          <button 
            onClick={() => setShowAdd(true)}
            className="btn-secondary flex items-center gap-2"
          >
            <AlertCircle size={20} /> Triage Request
          </button>
          <button 
            onClick={() => setShowAdd(true)}
            className="btn-primary flex items-center gap-2"
          >
            <Plus size={20} /> Schedule New
          </button>
        </div>
      </div>

      <div className="space-y-4">
        {appointments.map((apt) => (
          <div key={apt.id} className="glass-card p-6 flex items-center justify-between">
            <div className="flex items-center gap-6">
              <div className="w-16 h-16 bg-white border border-stone-100 rounded-2xl flex flex-col items-center justify-center shadow-sm">
                <span className="text-xs font-bold text-stone-400 uppercase">
                  {isNaN(new Date(apt.date).getTime()) ? '???' : new Date(apt.date).toLocaleString('default', { month: 'short' })}
                </span>
                <span className="text-2xl font-serif font-bold text-brand-600 leading-none">
                  {isNaN(new Date(apt.date).getTime()) ? '--' : new Date(apt.date).getDate()}
                </span>
              </div>
              <div>
                <h4 className="text-xl font-bold text-stone-800">{apt.type}</h4>
                <p className="text-stone-500 flex items-center gap-2 mt-1">
                  <Stethoscope size={16} /> {apt.doctor_name}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-8">
              <div className="text-right">
                <p className="text-xs font-bold text-stone-400 uppercase">Time</p>
                <p className="text-lg font-bold text-stone-800">{apt.time}</p>
              </div>
              <div className="text-right">
                <p className="text-xs font-bold text-stone-400 uppercase">Status</p>
                <span className={`px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider ${
                  apt.status === 'scheduled' ? 'bg-blue-100 text-blue-700' : 'bg-green-100 text-green-700'
                }`}>
                  {apt.status}
                </span>
              </div>
              <button className="p-2 text-stone-400 hover:text-brand-600 transition-colors">
                <ChevronRight size={24} />
              </button>
            </div>
          </div>
        ))}
      </div>

      <AnimatePresence>
        {showAdd && (
          <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-[100] flex items-center justify-center p-4">
            <motion.div 
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="bg-white rounded-3xl p-8 w-full max-w-md shadow-2xl"
            >
              <h3 className="text-2xl font-serif font-bold mb-6">Schedule Appointment</h3>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-bold text-stone-600 mb-1">Appointment Type</label>
                  <select 
                    className="w-full px-4 py-3 rounded-xl border border-stone-200 focus:ring-2 focus:ring-brand-500 outline-none"
                    value={newApt.type}
                    onChange={(e) => setNewApt({...newApt, type: e.target.value})}
                  >
                    <option value="">Select Type</option>
                    <option value="Routine Checkup">Routine Checkup</option>
                    <option value="Ultrasound Scan">Ultrasound Scan</option>
                    <option value="Blood Test">Blood Test</option>
                    <option value="Consultation">Consultation</option>
                    <option value="Emergency/Triage">Emergency/Triage</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-bold text-stone-600 mb-1">Doctor Name</label>
                  <input 
                    type="text" 
                    className="w-full px-4 py-3 rounded-xl border border-stone-200 focus:ring-2 focus:ring-brand-500 outline-none"
                    placeholder="Dr. Sarah Mitchell"
                    value={newApt.doctor_name}
                    onChange={(e) => setNewApt({...newApt, doctor_name: e.target.value})}
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-bold text-stone-600 mb-1">Date</label>
                    <input 
                      type="date" 
                      className="w-full px-4 py-3 rounded-xl border border-stone-200 focus:ring-2 focus:ring-brand-500 outline-none"
                      value={newApt.date}
                      onChange={(e) => setNewApt({...newApt, date: e.target.value})}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-bold text-stone-600 mb-1">Time</label>
                    <input 
                      type="time" 
                      className="w-full px-4 py-3 rounded-xl border border-stone-200 focus:ring-2 focus:ring-brand-500 outline-none"
                      value={newApt.time}
                      onChange={(e) => setNewApt({...newApt, time: e.target.value})}
                    />
                  </div>
                </div>
              </div>
              <div className="flex gap-4 mt-8">
                <button onClick={() => setShowAdd(false)} className="flex-1 btn-secondary">Cancel</button>
                <button 
                  onClick={() => {
                    onAddAppointment(newApt);
                    setShowAdd(false);
                    setNewApt({ doctor_name: '', date: '', time: '', type: '' });
                  }} 
                  className="flex-1 btn-primary"
                >
                  Confirm
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

// --- Main App ---

export default function App() {
  const [user, setUser] = useState<UserAuth | null>(null);
  const [activeTab, setActiveTab] = useState('dashboard');
  const [patient, setPatient] = useState<Patient | null>(null);
  const [meds, setMeds] = useState<Medication[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [reports, setReports] = useState<Report[]>([]);

  const fetchData = async () => {
    if (!user || user.role !== 'patient') return;
    try {
      const patient_id = user.patient_id;
      const pRes = await fetch(`/api/patient?id=${patient_id}`);
      const patientData = await pRes.json();
      setPatient(patientData);

      const mRes = await fetch(`/api/medications?patient_id=${patient_id}`);
      const medsData = await mRes.json();
      setMeds(medsData);

      const aRes = await fetch(`/api/appointments?patient_id=${patient_id}`);
      const appointmentsData = await aRes.json();
      setAppointments(appointmentsData);

      const rRes = await fetch(`/api/reports?patient_id=${patient_id}`);
      const reportsData = await rRes.json();
      setReports(reportsData);
    } catch (err) {
      console.error("Fetch error:", err);
    }
  };

  useEffect(() => {
    if (user && user.role === 'patient') {
      fetchData();
    }
  }, [user]);

  useEffect(() => {
    if ("Notification" in window && Notification.permission === "default") {
      Notification.requestPermission();
    }

    const interval = setInterval(() => {
      const now = new Date();
      const currentTime = now.getHours().toString().padStart(2, '0') + ":" + now.getMinutes().toString().padStart(2, '0');
      
      meds.forEach(med => {
        if (med.reminders_enabled && !med.taken && med.time === currentTime) {
          if (Notification.permission === "granted") {
            new Notification("Medication Reminder", {
              body: `It's time to take your ${med.name} (${med.dosage}).`,
              icon: "/favicon.ico"
            });
          }
        }
      });
    }, 60000);

    return () => clearInterval(interval);
  }, [meds]);

  const handleAddMed = async (med: any) => {
    await fetch('/api/medications', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...med, patient_id: user?.patient_id })
    });
    fetchData();
  };

  const handleAddAppointment = async (apt: any) => {
    await fetch('/api/appointments', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...apt, patient_id: user?.patient_id })
    });
    fetchData();
  };

  const handleUploadReport = async (report: any) => {
    await fetch('/api/reports', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...report, patient_id: user?.patient_id })
    });
    fetchData();
  };

  const handleUpdatePatient = async (data: any) => {
    await fetch('/api/patient', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...data, id: user?.patient_id })
    });
    fetchData();
  };

  const handleToggleReminder = async (id: number) => {
    await fetch(`/api/medications/${id}/toggle-reminder`, { method: 'POST' });
    fetchData();
  };

  const handleToggleTaken = async (id: number) => {
    await fetch(`/api/medications/${id}/toggle-taken`, { method: 'POST' });
    fetchData();
  };

  if (!user) {
    return <LoginPage onLogin={setUser} />;
  }

  if (user.role === 'doctor') {
    return <DoctorPortal onLogout={() => setUser(null)} />;
  }

  return (
    <div className="min-h-screen flex">
      <Sidebar 
        activeTab={activeTab} 
        setActiveTab={setActiveTab} 
        patient={patient} 
        meds={meds}
        appointments={appointments}
        onUpdatePatient={handleUpdatePatient} 
        onLogout={() => setUser(null)}
      />
      
      <main className="flex-1 ml-72 p-12 bg-brand-50/20 min-h-screen">
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab}
            initial={{ opacity: 0, scale: 0.98, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 1.02, y: -10 }}
            transition={{ duration: 0.4, ease: [0.23, 1, 0.32, 1] }}
          >
            {activeTab === 'dashboard' && <Dashboard patient={patient} appointments={appointments} meds={meds} onToggleTaken={handleToggleTaken} />}
            {activeTab === 'meditracker' && <MediTracker patient={patient} meds={meds} onAddMed={handleAddMed} onToggleReminder={handleToggleReminder} onToggleTaken={handleToggleTaken} />}
            {activeTab === 'diet' && <DietPlanView patient={patient} onUpdatePatient={handleUpdatePatient} />}
            {activeTab === 'chat' && <ChatBot language={patient?.language || 'English'} />}
            {activeTab === 'reports' && <Reports reports={reports} onUpload={handleUploadReport} />}
            {activeTab === 'appointments' && <Appointments appointments={appointments} onAddAppointment={handleAddAppointment} />}
            {activeTab === 'profile' && <ProfileView patient={patient} onSave={handleUpdatePatient} />}
          </motion.div>
        </AnimatePresence>
      </main>
    </div>
  );
}
