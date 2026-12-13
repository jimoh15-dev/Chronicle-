import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  BookOpen,
  Calendar as CalendarIcon,
  Mic,
  MicOff,
  Plus,
  Check,
  Clock,
  Flame,
  ChevronLeft,
  ChevronRight,
  Trash2,
  Play,
  Pause,
  Sun,
  Moon,
  User,
  LogOut,
  UserPlus,
  Eye,
  EyeOff,
  Folder,
  Search,
  ClipboardCheck,
  Menu,
  X,
  Copy,
  Settings,
  Shield,
  Sliders,
  Volume2,
  AlertTriangle,
  CheckCircle2,
  Edit3
} from 'lucide-react';

// --- Storage Helpers (LocalStorage + window.name + Memory fallback) ---
const memoryStore = {};
function readStore(key, fallback) {
  try {
    const raw = window.localStorage.getItem(key);
    if (raw !== null) return JSON.parse(raw);
  } catch (e) {}
  try {
    if (window.name && window.name.startsWith('CHRONICLE_STATE:')) {
      const parsed = JSON.parse(window.name.slice('CHRONICLE_STATE:'.length));
      if (parsed && key in parsed) return parsed[key];
    }
  } catch (e) {}
  if (key in memoryStore) return memoryStore[key];
  return fallback;
}

function writeStore(key, value) {
  memoryStore[key] = value;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch (e) {}
  try {
    let current = {};
    if (window.name && window.name.startsWith('CHRONICLE_STATE:')) {
      current = JSON.parse(window.name.slice('CHRONICLE_STATE:'.length)) || {};
    }
    current[key] = value;
    window.name = 'CHRONICLE_STATE:' + JSON.stringify(current);
  } catch (e) {}
}

// --- Constants & Helpers ---
const CATEGORIES = [
  { id: 'Work', label: 'Work', color: '#1D4ED8', bgLight: 'bg-blue-50 text-blue-700 border-blue-200', bgDark: 'bg-blue-950/60 text-blue-300 border-blue-800/60' },
  { id: 'Study', label: 'Study', color: '#6D28D9', bgLight: 'bg-violet-50 text-violet-700 border-violet-200', bgDark: 'bg-violet-950/60 text-violet-300 border-violet-800/60' },
  { id: 'Personal', label: 'Personal', color: '#D95338', bgLight: 'bg-orange-50 text-orange-700 border-orange-200', bgDark: 'bg-orange-950/60 text-orange-300 border-orange-800/60' },
  { id: 'Health', label: 'Health', color: '#047857', bgLight: 'bg-emerald-50 text-emerald-700 border-emerald-200', bgDark: 'bg-emerald-950/60 text-emerald-300 border-emerald-800/60' },
  { id: 'Creative', label: 'Creative', color: '#B45309', bgLight: 'bg-amber-50 text-amber-700 border-amber-200', bgDark: 'bg-amber-950/60 text-amber-300 border-amber-800/60' }
];

const DEFAULT_SPACES = ['General', 'Work', 'Study', 'Personal'];

const DEFAULT_SETTINGS = {
  defaultCaptureMode: 'log',
  defaultDuration: 30,
  defaultCategory: 'Work',
  dailyGoalMinutes: 60,
  voiceLang: 'en-US',
  saveAudioClips: true,
  whisperApiKey: ''
};

const HOURS = Array.from({ length: 17 }, (_, i) => i + 6); // 6 AM to 10 PM

function toDateKey(date) {
  const d = new Date(date);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function formatDisplayDate(dateKey) {
  const [y, m, d] = dateKey.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  return date.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' });
}

function formatDuration(mins) {
  if (!mins || mins <= 0) return '0m';
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

function formatHourLabel(hour) {
  if (hour === 12) return '12 PM';
  return hour > 12 ? `${hour - 12} PM` : `${hour} AM`;
}

function getInitials(name) {
  if (!name) return 'U';
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');
}

// --- Icon-Only Theme Switch ---
function ThemeSwitch({ darkMode, onToggle }) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label="Toggle color theme"
      className={`relative inline-flex h-8 w-16 shrink-0 items-center rounded-full border p-1 transition-colors duration-200 ${
        darkMode
          ? 'border-stone-700 bg-stone-800'
          : 'border-stone-300/90 bg-[#EFECE6]'
      }`}
    >
      <span
        className={`flex h-6 w-6 transform items-center justify-center rounded-full shadow-sm transition-transform duration-200 ${
          darkMode
            ? 'translate-x-8 bg-[#1C1917] text-amber-300'
            : 'translate-x-0 bg-white text-amber-600'
        }`}
      >
        {darkMode ? <Moon className="h-3.5 w-3.5" /> : <Sun className="h-3.5 w-3.5" />}
      </span>
      <span className="pointer-events-none absolute inset-0 flex items-center justify-between px-2">
        <Sun className={`h-3.5 w-3.5 ${darkMode ? 'text-stone-500' : 'opacity-0'}`} />
        <Moon className={`h-3.5 w-3.5 ${!darkMode ? 'text-stone-400' : 'opacity-0'}`} />
      </span>
    </button>
  );
}

// --- Auth Screen ---
function AuthScreen({ darkMode, onToggleDark, accounts, onAuthSuccess }) {
  const [mode, setMode] = useState('signin');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState('');
  const [offerQuickCreate, setOfferQuickCreate] = useState(false);

  const handleSubmit = (e) => {
    e.preventDefault();
    setError('');
    setOfferQuickCreate(false);

    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail || !password) {
      setError('Please enter your email and password.');
      return;
    }

    if (mode === 'signin') {
      const existing = accounts.find((acc) => acc.email.toLowerCase() === normalizedEmail);
      if (!existing) {
        setError('No account found with that email.');
        setOfferQuickCreate(true);
        return;
      }
      if (existing.password !== password) {
        setError('Incorrect password. Please try again.');
        return;
      }
      onAuthSuccess(existing);
    } else {
      if (!name.trim()) {
        setError('Please enter your full name.');
        return;
      }
      if (password.length < 4) {
        setError('Password must be at least 4 characters.');
        return;
      }
      if (password !== confirmPassword) {
        setError('Passwords do not match.');
        return;
      }
      const exists = accounts.find((acc) => acc.email.toLowerCase() === normalizedEmail);
      if (exists) {
        setError('An account with this email already exists. Please sign in.');
        return;
      }
      const newAccount = {
        id: 'usr_' + Date.now(),
        name: name.trim(),
        email: normalizedEmail,
        password
      };
      onAuthSuccess(newAccount, true);
    }
  };

  const handleQuickCreateAndSignIn = () => {
    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail || !password) return;
    const derivedName = normalizedEmail
      .split('@')[0]
      .replace(/[._-]+/g, ' ')
      .replace(/\b\w/g, (c) => c.toUpperCase());
    const newAccount = {
      id: 'usr_' + Date.now(),
      name: name.trim() || derivedName || 'Chronicle User',
      email: normalizedEmail,
      password
    };
    onAuthSuccess(newAccount, true);
  };

  return (
    <div
      className={`min-h-screen transition-colors duration-200 ${
        darkMode ? 'bg-[#141210] text-stone-100' : 'bg-[#FAF9F6] text-stone-900'
      }`}
    >
      {/* Top Bar */}
      <header
        className={`border-b px-5 py-4 ${
          darkMode ? 'border-stone-800 bg-[#191614]' : 'border-stone-200/80 bg-[#FAF9F6]'
        }`}
      >
        <div className="mx-auto flex max-w-5xl items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#D95338] text-white shadow-sm">
              <BookOpen className="h-5 w-5" />
            </div>
            <span className="font-serif text-xl font-bold tracking-tight">Chronicle</span>
          </div>
          <ThemeSwitch darkMode={darkMode} onToggle={onToggleDark} />
        </div>
      </header>

      {/* Main Card */}
      <main className="mx-auto flex max-w-md flex-col justify-center px-4 py-10 sm:py-16">
        <div
          className={`rounded-2xl border p-6 shadow-sm sm:p-8 ${
            darkMode ? 'border-stone-800 bg-[#1C1917]' : 'border-stone-200/90 bg-white'
          }`}
        >
          <h1 className="font-serif text-3xl font-bold tracking-tight">
            {mode === 'signin' ? 'Sign In' : 'Create Account'}
          </h1>
          <p className={`mt-1.5 text-sm ${darkMode ? 'text-stone-400' : 'text-stone-500'}`}>
            {mode === 'signin'
              ? 'Sign in to open your daily logbook and schedule.'
              : 'Create a personal logbook profile stored on your device.'}
          </p>

          {/* Segmented Mode Tabs */}
          <div
            className={`mt-6 grid grid-cols-2 rounded-xl p-1 ${
              darkMode ? 'bg-stone-900' : 'bg-[#F3F0EA]'
            }`}
          >
            <button
              type="button"
              onClick={() => {
                setMode('signin');
                setError('');
                setOfferQuickCreate(false);
              }}
              className={`rounded-lg py-2 text-sm font-medium transition-all ${
                mode === 'signin'
                  ? darkMode
                    ? 'bg-[#292524] text-white shadow-sm'
                    : 'bg-[#1C1917] text-white shadow-sm'
                  : darkMode
                  ? 'text-stone-400 hover:text-stone-200'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('signup');
                setError('');
                setOfferQuickCreate(false);
              }}
              className={`rounded-lg py-2 text-sm font-medium transition-all ${
                mode === 'signup'
                  ? darkMode
                    ? 'bg-[#292524] text-white shadow-sm'
                    : 'bg-[#1C1917] text-white shadow-sm'
                  : darkMode
                  ? 'text-stone-400 hover:text-stone-200'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              Create Account
            </button>
          </div>

          {/* Saved Accounts Quick-Switch */}
          {accounts.length > 0 && mode === 'signin' && (
            <div className="mt-5">
              <p className={`mb-2 text-xs font-medium uppercase tracking-wider ${darkMode ? 'text-stone-500' : 'text-stone-400'}`}>
                Saved Profiles
              </p>
              <div className="flex flex-wrap gap-2">
                {accounts.map((acc) => (
                  <button
                    key={acc.id}
                    type="button"
                    onClick={() => onAuthSuccess(acc)}
                    className={`flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium transition ${
                      darkMode
                        ? 'border-stone-700 bg-stone-800/80 text-stone-200 hover:border-stone-500'
                        : 'border-stone-200 bg-[#FAF9F6] text-stone-700 hover:border-stone-400'
                    }`}
                  >
                    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#1D4ED8] text-[10px] font-bold text-white">
                      {getInitials(acc.name)}
                    </span>
                    <span>{acc.name}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Error Banner */}
          {error && (
            <div
              className={`mt-5 rounded-xl border px-3.5 py-2.5 text-xs ${
                darkMode
                  ? 'border-red-900/60 bg-red-950/40 text-red-300'
                  : 'border-red-200 bg-red-50 text-red-700'
              }`}
            >
              <p className="font-medium">{error}</p>
              {offerQuickCreate && (
                <button
                  type="button"
                  onClick={handleQuickCreateAndSignIn}
                  className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-[#D95338] px-3 py-1.5 text-xs font-semibold text-white shadow-sm hover:bg-[#c4452b]"
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  Create & Sign In with this email
                </button>
              )}
            </div>
          )}

          {/* Form */}
          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            {mode === 'signup' && (
              <div>
                <label className="mb-1.5 block text-xs font-semibold">Full Name</label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Jimoh David"
                  className={`w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none transition ${
                    darkMode
                      ? 'border-stone-700 bg-stone-900 text-stone-100 focus:border-blue-500'
                      : 'border-stone-200 bg-[#FAF9F6] text-stone-900 focus:border-[#1D4ED8]'
                  }`}
                />
              </div>
            )}

            <div>
              <label className="mb-1.5 block text-xs font-semibold">Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className={`w-full rounded-xl border px-3.5 py-2.5 text-sm outline-none transition ${
                  darkMode
                    ? 'border-stone-700 bg-stone-900 text-stone-100 focus:border-blue-500'
                    : 'border-stone-200 bg-[#EEF3FB] text-stone-900 focus:border-[#1D4ED8]'
                }`}
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold">Password</label>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className={`w-full rounded-xl border py-2.5 pl-3.5 pr-10 text-sm outline-none transition ${
                    darkMode
                      ? 'border-stone-700 bg-stone-900 text-stone-100 focus:border-blue-500'
                      : 'border-stone-200 bg-[#FAF9F6] text-stone-900 focus:border-[#1D4ED8]'
                  }`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className={`absolute right-3 top-1/2 -translate-y-1/2 ${
                    darkMode ? 'text-stone-400 hover:text-stone-200' : 'text-stone-500 hover:text-stone-800'
                  }`}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {mode === 'signup' && (
              <div>
                <label className="mb-1.5 block text-xs font-semibold">Confirm Password</label>
                <div className="relative">
                  <input
                    type={showConfirmPassword ? 'text' : 'password'}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="••••••••"
                    className={`w-full rounded-xl border py-2.5 pl-3.5 pr-10 text-sm outline-none transition ${
                      darkMode
                        ? 'border-stone-700 bg-stone-900 text-stone-100 focus:border-blue-500'
                        : 'border-stone-200 bg-[#FAF9F6] text-stone-900 focus:border-[#1D4ED8]'
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword((v) => !v)}
                    aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                    className={`absolute right-3 top-1/2 -translate-y-1/2 ${
                      darkMode ? 'text-stone-400 hover:text-stone-200' : 'text-stone-500 hover:text-stone-800'
                    }`}
                  >
                    {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>
            )}

            <button
              type="submit"
              className="mt-2 w-full rounded-xl bg-[#D95338] py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#c4452b]"
            >
              {mode === 'signin' ? 'Sign In' : 'Create Account'}
            </button>
          </form>
        </div>
      </main>
    </div>
  );
}

// --- Main Chronicle Application ---
export default function App() {
  const [darkMode, setDarkMode] = useState(() => readStore('chronicle_dark_mode', false));
  const [accounts, setAccounts] = useState(() => readStore('chronicle_accounts', []));
  const [currentUserId, setCurrentUserId] = useState(() => readStore('chronicle_current_user', null));

  const currentUser = useMemo(
    () => accounts.find((a) => a.id === currentUserId) || null,
    [accounts, currentUserId]
  );

  useEffect(() => {
    writeStore('chronicle_dark_mode', darkMode);
  }, [darkMode]);

  useEffect(() => {
    writeStore('chronicle_accounts', accounts);
  }, [accounts]);

  useEffect(() => {
    writeStore('chronicle_current_user', currentUserId);
  }, [currentUserId]);

  const handleAuthSuccess = (user, isNew = false) => {
    if (isNew) {
      setAccounts((prev) => [...prev, user]);
    }
    setCurrentUserId(user.id);
  };

  const handleUpdateAccount = (updatedFields) => {
    setAccounts((prev) =>
      prev.map((acc) => (acc.id === currentUserId ? { ...acc, ...updatedFields } : acc))
    );
  };

  const handleDeleteAccount = () => {
    if (!currentUserId) return;
    writeStore(`chronicle_entries_${currentUserId}`, []);
    writeStore(`chronicle_spaces_${currentUserId}`, DEFAULT_SPACES);
    writeStore(`chronicle_settings_${currentUserId}`, DEFAULT_SETTINGS);
    setAccounts((prev) => prev.filter((a) => a.id !== currentUserId));
    setCurrentUserId(null);
  };

  if (!currentUser) {
    return (
      <AuthScreen
        darkMode={darkMode}
        onToggleDark={() => setDarkMode((d) => !d)}
        accounts={accounts}
        onAuthSuccess={handleAuthSuccess}
      />
    );
  }

  return (
    <Workspace
      user={currentUser}
      darkMode={darkMode}
      onToggleDark={() => setDarkMode((d) => !d)}
      onSignOut={() => setCurrentUserId(null)}
      onUpdateAccount={handleUpdateAccount}
      onDeleteAccount={handleDeleteAccount}
    />
  );
}

// --- Authenticated Workspace ---
function Workspace({
  user,
  darkMode,
  onToggleDark,
  onSignOut,
  onUpdateAccount,
  onDeleteAccount
}) {
  const entriesKey = `chronicle_entries_${user.id}`;
  const spacesKey = `chronicle_spaces_${user.id}`;
  const settingsKey = `chronicle_settings_${user.id}`;

  const [entries, setEntries] = useState(() => readStore(entriesKey, []));
  const [spaces, setSpaces] = useState(() => readStore(spacesKey, DEFAULT_SPACES));
  const [settings, setSettings] = useState(() => ({
    ...DEFAULT_SETTINGS,
    ...readStore(settingsKey, {})
  }));

  useEffect(() => {
    writeStore(entriesKey, entries);
  }, [entriesKey, entries]);

  useEffect(() => {
    writeStore(spacesKey, spaces);
  }, [spacesKey, spaces]);

  useEffect(() => {
    writeStore(settingsKey, settings);
  }, [settingsKey, settings]);

  // Navigation & Filters
  const [activeTab, setActiveTab] = useState('today'); // 'today' | 'calendar' | 'memos' | 'settings'
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [selectedDate, setSelectedDate] = useState(() => toDateKey(new Date()));
  const [selectedSpace, setSelectedSpace] = useState('All Spaces');
  const [selectedCategory, setSelectedCategory] = useState('All Categories');
  const [searchQuery, setSearchQuery] = useState('');
  const [showNewSpaceInput, setShowNewSpaceInput] = useState(false);
  const [newSpaceName, setNewSpaceName] = useState('');

  // Quick Entry Composer
  const [captureMode, setCaptureMode] = useState(settings.defaultCaptureMode || 'log');
  const [entryText, setEntryText] = useState('');
  const [entryCategory, setEntryCategory] = useState(settings.defaultCategory || 'Work');
  const [entryDuration, setEntryDuration] = useState(settings.defaultDuration || 30);
  const [entryHour, setEntryHour] = useState(9);

  // Voice Recording
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [liveTranscript, setLiveTranscript] = useState('');
  const [playingAudioId, setPlayingAudioId] = useState(null);
  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);
  const recognitionRef = useRef(null);
  const timerRef = useRef(null);
  const audioPlayerRef = useRef(null);

  // Wrap-Up Modal
  const [wrapUpOpen, setWrapUpOpen] = useState(false);
  const [keyWin, setKeyWin] = useState('');
  const [tomorrowFocus, setTomorrowFocus] = useState('');
  const [copiedSummary, setCopiedSummary] = useState(false);

  // Settings Sub-States
  const [profileName, setProfileName] = useState(user.name);
  const [newPassword, setNewPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [settingsSpaceInput, setSettingsSpaceInput] = useState('');
  const [confirmClearData, setConfirmClearData] = useState(false);
  const [confirmDeleteAccount, setConfirmDeleteAccount] = useState(false);
  const [settingsSavedToast, setSettingsSavedToast] = useState('');

  useEffect(() => {
    setProfileName(user.name);
  }, [user.name]);

  const showToast = (msg) => {
    setSettingsSavedToast(msg);
    setTimeout(() => setSettingsSavedToast(''), 2500);
  };

  // Keyboard shortcut 'V' for voice
  useEffect(() => {
    const onKeyDown = (e) => {
      if (
        e.key.toLowerCase() === 'v' &&
        !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)
      ) {
        e.preventDefault();
        if (isRecording) stopVoiceCapture();
        else startVoiceCapture();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  // --- Voice Recording Logic ---
  const startVoiceCapture = async () => {
    setLiveTranscript('');
    setRecordingSeconds(0);
    setIsRecording(true);

    timerRef.current = setInterval(() => {
      setRecordingSeconds((s) => s + 1);
    }, 1000);

    // Web Speech API for live transcription
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SpeechRecognition) {
      try {
        const recognition = new SpeechRecognition();
        recognition.lang = settings.voiceLang || 'en-US';
        recognition.continuous = true;
        recognition.interimResults = true;
        recognition.onresult = (event) => {
          let text = '';
          for (let i = 0; i < event.results.length; i++) {
            text += event.results[i][0].transcript;
          }
          setLiveTranscript(text);
        };
        recognition.onerror = () => {};
        recognition.start();
        recognitionRef.current = recognition;
      } catch (err) {}
    }

    // MediaRecorder for playable audio
    if (settings.saveAudioClips && navigator.mediaDevices?.getUserMedia) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        const recorder = new MediaRecorder(stream);
        audioChunksRef.current = [];
        recorder.ondataavailable = (e) => {
          if (e.data.size > 0) audioChunksRef.current.push(e.data);
        };
        recorder.onstop = () => {
          stream.getTracks().forEach((t) => t.stop());
          const blob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
          const reader = new FileReader();
          reader.onloadend = () => {
            const base64Audio = reader.result;
            saveVoiceEntry(base64Audio);
          };
          reader.readAsDataURL(blob);
        };
        recorder.start();
        mediaRecorderRef.current = recorder;
      } catch (err) {
        // Microphone permission denied or unavailable; fallback to transcript-only on stop
      }
    }
  };

  const stopVoiceCapture = () => {
    setIsRecording(false);
    clearInterval(timerRef.current);

    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch (e) {}
      recognitionRef.current = null;
    }

    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
      mediaRecorderRef.current = null;
    } else {
      saveVoiceEntry(null);
    }
  };

  const saveVoiceEntry = (audioDataUrl) => {
    const finalText =
      liveTranscript.trim() ||
      entryText.trim() ||
      `Voice Note (${recordingSeconds || 1}s)`;

    const newItem = {
      id: 'ent_' + Date.now(),
      date: selectedDate,
      type: captureMode,
      title: finalText,
      category: entryCategory,
      space: selectedSpace === 'All Spaces' ? 'General' : selectedSpace,
      duration: Number(entryDuration) || 15,
      hour: captureMode === 'scheduled' ? Number(entryHour) : null,
      completed: captureMode === 'log',
      isVoice: true,
      audioUrl: audioDataUrl,
      voiceDurationSec: recordingSeconds,
      createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    setEntries((prev) => [newItem, ...prev]);
    setLiveTranscript('');
    setEntryText('');
    setRecordingSeconds(0);
  };

  const handleAddEntry = (e) => {
    e.preventDefault();
    if (!entryText.trim()) return;

    const newItem = {
      id: 'ent_' + Date.now(),
      date: selectedDate,
      type: captureMode,
      title: entryText.trim(),
      category: entryCategory,
      space: selectedSpace === 'All Spaces' ? 'General' : selectedSpace,
      duration: Number(entryDuration) || 30,
      hour: captureMode === 'scheduled' ? Number(entryHour) : null,
      completed: captureMode === 'log',
      isVoice: false,
      audioUrl: null,
      createdAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    };

    setEntries((prev) => [newItem, ...prev]);
    setEntryText('');
  };

  const toggleEntryComplete = (id) => {
    setEntries((prev) =>
      prev.map((item) => (item.id === id ? { ...item, completed: !item.completed } : item))
    );
  };

  const deleteEntry = (id) => {
    if (playingAudioId === id && audioPlayerRef.current) {
      audioPlayerRef.current.pause();
      setPlayingAudioId(null);
    }
    setEntries((prev) => prev.filter((item) => item.id !== id));
  };

  const toggleAudioPlayback = (entry) => {
    if (!entry.audioUrl) return;
    if (playingAudioId === entry.id) {
      audioPlayerRef.current?.pause();
      setPlayingAudioId(null);
      return;
    }
    if (audioPlayerRef.current) {
      audioPlayerRef.current.pause();
    }
    const audio = new Audio(entry.audioUrl);
    audioPlayerRef.current = audio;
    setPlayingAudioId(entry.id);
    audio.onended = () => setPlayingAudioId(null);
    audio.play().catch(() => setPlayingAudioId(null));
  };

  const handleAddSpace = (e) => {
    e.preventDefault();
    const clean = newSpaceName.trim();
    if (clean && !spaces.includes(clean)) {
      setSpaces((prev) => [...prev, clean]);
      setSelectedSpace(clean);
    }
    setNewSpaceName('');
    setShowNewSpaceInput(false);
  };

  const shiftDate = (days) => {
    const [y, m, d] = selectedDate.split('-').map(Number);
    const next = new Date(y, m - 1, d + days);
    setSelectedDate(toDateKey(next));
  };

  // --- Filtered Entries & Analytics ---
  const filteredDayEntries = useMemo(() => {
    return entries.filter((item) => {
      if (item.date !== selectedDate) return false;
      if (selectedSpace !== 'All Spaces' && item.space !== selectedSpace) return false;
      if (selectedCategory !== 'All Categories' && item.category !== selectedCategory) return false;
      if (searchQuery.trim() && !item.title.toLowerCase().includes(searchQuery.toLowerCase())) {
        return false;
      }
      return true;
    });
  }, [entries, selectedDate, selectedSpace, selectedCategory, searchQuery]);

  const scheduledBlocks = useMemo(
    () => filteredDayEntries.filter((e) => e.type === 'scheduled'),
    [filteredDayEntries]
  );

  const realityLogs = useMemo(
    () => filteredDayEntries.filter((e) => e.type === 'log' || e.completed),
    [filteredDayEntries]
  );

  const plannedMinutes = useMemo(
    () => scheduledBlocks.reduce((sum, e) => sum + (e.duration || 0), 0),
    [scheduledBlocks]
  );

  const realityMinutes = useMemo(
    () => realityLogs.reduce((sum, e) => sum + (e.duration || 0), 0),
    [realityLogs]
  );

  const completionRate = useMemo(() => {
    if (scheduledBlocks.length === 0) return realityLogs.length > 0 ? 100 : 0;
    const done = scheduledBlocks.filter((b) => b.completed).length;
    return Math.round((done / scheduledBlocks.length) * 100);
  }, [scheduledBlocks, realityLogs]);

  // Streak & 7-day pills
  const { streakCount, weekDays } = useMemo(() => {
    const goal = settings.dailyGoalMinutes || 1;
    const minutesByDate = {};
    entries.forEach((e) => {
      if (e.type === 'log' || e.completed) {
        minutesByDate[e.date] = (minutesByDate[e.date] || 0) + (e.duration || 15);
      }
    });

    let streak = 0;
    const cursor = new Date();
    for (let i = 0; i < 365; i++) {
      const k = toDateKey(cursor);
      if ((minutesByDate[k] || 0) >= goal) {
        streak++;
        cursor.setDate(cursor.getDate() - 1);
      } else if (i === 0) {
        cursor.setDate(cursor.getDate() - 1);
      } else {
        break;
      }
    }

    const today = new Date();
    const dayOfWeek = today.getDay(); // 0 Sun .. 6 Sat
    const mondayOffset = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
    const monday = new Date(today);
    monday.setDate(today.getDate() + mondayOffset);

    const labels = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
    const days = labels.map((lbl, idx) => {
      const d = new Date(monday);
      d.setDate(monday.getDate() + idx);
      const k = toDateKey(d);
      return {
        label: lbl,
        dateKey: k,
        isToday: k === toDateKey(today),
        active: (minutesByDate[k] || 0) >= goal
      };
    });

    return { streakCount: streak, weekDays: days };
  }, [entries, settings.dailyGoalMinutes]);

  const activeWeekCount = weekDays.filter((d) => d.active).length;

  // All Voice Memos
  const allVoiceMemos = useMemo(
    () => entries.filter((e) => e.isVoice),
    [entries]
  );

  // Category Breakdown for Wrap-Up
  const categoryBreakdown = useMemo(() => {
    const totals = {};
    realityLogs.forEach((item) => {
      totals[item.category] = (totals[item.category] || 0) + (item.duration || 0);
    });
    return CATEGORIES.map((cat) => ({
      ...cat,
      minutes: totals[cat.id] || 0,
      percent: realityMinutes > 0 ? Math.round(((totals[cat.id] || 0) / realityMinutes) * 100) : 0
    })).filter((c) => c.minutes > 0);
  }, [realityLogs, realityMinutes]);

  const handleCopyCleanSummary = () => {
    const lines = [
      `CHRONICLE DAILY WRAP-UP — ${formatDisplayDate(selectedDate)}`,
      `Planned: ${formatDuration(plannedMinutes)} | Completed: ${formatDuration(realityMinutes)} | Plan Completion: ${completionRate}%`,
      '',
      'COMPLETED ACTIVITIES:',
      ...(realityLogs.length > 0
        ? realityLogs.map((l) => `• [${l.category}] ${l.title} (${formatDuration(l.duration)})`)
        : ['• No activities logged yet']),
      ...(keyWin.trim() ? ['', `KEY WIN: ${keyWin.trim()}`] : []),
      ...(tomorrowFocus.trim() ? [`TOMORROW'S FOCUS: ${tomorrowFocus.trim()}`] : [])
    ];
    navigator.clipboard?.writeText(lines.join('\n'));
    setCopiedSummary(true);
    setTimeout(() => setCopiedSummary(false), 2000);
  };

  // --- Header Title per View ---
  const headerTitle =
    activeTab === 'today'
      ? 'Today'
      : activeTab === 'calendar'
      ? 'Calendar'
      : activeTab === 'memos'
      ? 'Voice Memos'
      : 'Settings';

  return (
    <div
      className={`min-h-screen transition-colors duration-200 ${
        darkMode ? 'bg-[#141210] text-stone-100' : 'bg-[#FAF9F6] text-stone-900'
      }`}
    >
      {/* Toast Notification */}
      {settingsSavedToast && (
        <div className="fixed bottom-5 right-5 z-50 flex items-center gap-2 rounded-xl bg-[#1C1917] px-4 py-2.5 text-xs font-medium text-white shadow-lg">
          <CheckCircle2 className="h-4 w-4 text-emerald-400" />
          <span>{settingsSavedToast}</span>
        </div>
      )}

      {/* Mobile Sidebar Backdrop */}
      {sidebarOpen && (
        <div
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 z-40 bg-black/40 backdrop-blur-[1px] lg:hidden"
        />
      )}

      <div className="flex min-h-screen">
        {/* Left Sidebar */}
        <aside
          className={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col justify-between border-r p-4 transition-transform duration-200 lg:static lg:translate-x-0 ${
            sidebarOpen ? 'translate-x-0' : '-translate-x-full'
          } ${
            darkMode
              ? 'border-stone-800 bg-[#191614]'
              : 'border-stone-200/80 bg-[#FAF9F6]'
          }`}
        >
          <div>
            {/* Brand Header */}
            <div className="flex items-center justify-between px-1 py-1">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#D95338] text-white shadow-sm">
                  <BookOpen className="h-5 w-5" />
                </div>
                <div>
                  <div className="font-serif text-lg font-bold leading-none">Chronicle</div>
                  <div className={`mt-0.5 text-[11px] ${darkMode ? 'text-stone-400' : 'text-stone-500'}`}>
                    Daily Logbook
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSidebarOpen(false)}
                className="rounded-lg p-1.5 text-stone-400 hover:text-stone-600 lg:hidden"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Workspace Navigation */}
            <div className="mt-6">
              <p className={`px-2 text-[10px] font-semibold uppercase tracking-wider ${darkMode ? 'text-stone-500' : 'text-stone-400'}`}>
                Workspace
              </p>
              <nav className="mt-2 space-y-1">
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('today');
                    setSidebarOpen(false);
                  }}
                  className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                    activeTab === 'today'
                      ? darkMode
                        ? 'bg-stone-800 text-white shadow-sm'
                        : 'bg-[#1C1917] text-white shadow-sm'
                      : darkMode
                      ? 'text-stone-300 hover:bg-stone-800/60'
                      : 'text-stone-700 hover:bg-stone-200/60'
                  }`}
                >
                  <BookOpen className="h-4 w-4" />
                  <span>Today</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('calendar');
                    setSidebarOpen(false);
                  }}
                  className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                    activeTab === 'calendar'
                      ? darkMode
                        ? 'bg-stone-800 text-white shadow-sm'
                        : 'bg-[#1C1917] text-white shadow-sm'
                      : darkMode
                      ? 'text-stone-300 hover:bg-stone-800/60'
                      : 'text-stone-700 hover:bg-stone-200/60'
                  }`}
                >
                  <CalendarIcon className="h-4 w-4" />
                  <span>Calendar & Heatmap</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('memos');
                    setSidebarOpen(false);
                  }}
                  className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                    activeTab === 'memos'
                      ? darkMode
                        ? 'bg-stone-800 text-white shadow-sm'
                        : 'bg-[#1C1917] text-white shadow-sm'
                      : darkMode
                      ? 'text-stone-300 hover:bg-stone-800/60'
                      : 'text-stone-700 hover:bg-stone-200/60'
                  }`}
                >
                  <span className="flex items-center gap-3">
                    <Mic className="h-4 w-4" />
                    <span>All Voice Memos</span>
                  </span>
                  {allVoiceMemos.length > 0 && (
                    <span
                      className={`rounded-full px-1.5 py-0.5 text-[10px] font-semibold ${
                        activeTab === 'memos'
                          ? 'bg-white/20 text-white'
                          : darkMode
                          ? 'bg-stone-800 text-stone-300'
                          : 'bg-stone-200 text-stone-700'
                      }`}
                    >
                      {allVoiceMemos.length}
                    </span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setWrapUpOpen(true);
                    setSidebarOpen(false);
                  }}
                  className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                    darkMode
                      ? 'text-stone-300 hover:bg-stone-800/60'
                      : 'text-stone-700 hover:bg-stone-200/60'
                  }`}
                >
                  <ClipboardCheck className="h-4 w-4 text-[#D95338]" />
                  <span>Daily Wrap-Up</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('settings');
                    setSidebarOpen(false);
                  }}
                  className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                    activeTab === 'settings'
                      ? darkMode
                        ? 'bg-stone-800 text-white shadow-sm'
                        : 'bg-[#1C1917] text-white shadow-sm'
                      : darkMode
                      ? 'text-stone-300 hover:bg-stone-800/60'
                      : 'text-stone-700 hover:bg-stone-200/60'
                  }`}
                >
                  <Settings className="h-4 w-4" />
                  <span>Settings</span>
                </button>
              </nav>
            </div>

            {/* Streak Mini-Card */}
            <div
              className={`mt-5 rounded-2xl border p-3.5 ${
                darkMode ? 'border-stone-800 bg-[#1C1917]' : 'border-stone-200/80 bg-white'
              }`}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-sm font-semibold">
                  <Flame className={`h-4 w-4 ${streakCount > 0 ? 'text-[#D95338]' : 'text-stone-400'}`} />
                  <span>{streakCount}d Streak</span>
                </div>
                <span className={`text-[11px] ${darkMode ? 'text-stone-400' : 'text-stone-500'}`}>
                  {activeWeekCount}/7 wk
                </span>
              </div>
              <div className="mt-3 grid grid-cols-7 gap-1">
                {weekDays.map((day) => (
                  <button
                    key={day.dateKey}
                    type="button"
                    onClick={() => {
                      setSelectedDate(day.dateKey);
                      setActiveTab('today');
                      setSidebarOpen(false);
                    }}
                    className={`flex h-7 items-center justify-center rounded-lg text-[11px] font-semibold transition ${
                      day.active
                        ? 'bg-[#D95338] text-white'
                        : day.isToday
                        ? darkMode
                          ? 'border border-dashed border-[#D95338] text-[#D95338]'
                          : 'border border-dashed border-[#D95338] text-[#D95338]'
                        : darkMode
                        ? 'bg-stone-800/80 text-stone-400'
                        : 'bg-[#F4F1EA] text-stone-500'
                    }`}
                  >
                    {day.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Account & Theme Footer */}
          <div className="mt-6">
            <div className="mb-2 flex items-center justify-between px-1">
              <span className={`text-[10px] font-semibold uppercase tracking-wider ${darkMode ? 'text-stone-500' : 'text-stone-400'}`}>
                Account
              </span>
              <ThemeSwitch darkMode={darkMode} onToggle={onToggleDark} />
            </div>

            <div
              className={`rounded-2xl border p-3 ${
                darkMode ? 'border-stone-800 bg-[#1C1917]' : 'border-stone-200/90 bg-white'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#1D4ED8] text-xs font-bold text-white">
                  {getInitials(user.name)}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-xs font-bold">{user.name}</div>
                  <div className={`truncate text-[11px] ${darkMode ? 'text-stone-400' : 'text-stone-500'}`}>
                    {user.email}
                  </div>
                </div>
              </div>

              <div className="mt-3 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={onSignOut}
                  className={`flex items-center justify-center gap-1.5 rounded-xl border py-1.5 text-xs font-medium transition ${
                    darkMode
                      ? 'border-stone-700 bg-stone-800/70 text-stone-200 hover:bg-stone-800'
                      : 'border-stone-200 bg-[#FAF9F6] text-stone-700 hover:bg-stone-100'
                  }`}
                >
                  <UserPlus className="h-3.5 w-3.5 text-[#1D4ED8]" />
                  <span>Switch</span>
                </button>
                <button
                  type="button"
                  onClick={onSignOut}
                  className={`flex items-center justify-center gap-1.5 rounded-xl border py-1.5 text-xs font-medium transition ${
                    darkMode
                      ? 'border-red-900/50 bg-red-950/30 text-red-300 hover:bg-red-950/50'
                      : 'border-red-200/80 bg-red-50/70 text-[#D95338] hover:bg-red-100/70'
                  }`}
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>Sign Out</span>
                </button>
              </div>
            </div>
          </div>
        </aside>

        {/* Main Content Area */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Top Header */}
          <header
            className={`sticky top-0 z-30 border-b px-3 py-3 sm:px-6 ${
              darkMode
                ? 'border-stone-800 bg-[#141210]/95 backdrop-blur'
                : 'border-stone-200/80 bg-[#FAF9F6]/95 backdrop-blur'
            }`}
          >
            <div className="mx-auto flex max-w-5xl items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSidebarOpen(true)}
                  aria-label="Open menu"
                  className={`flex h-9 w-9 items-center justify-center rounded-xl border lg:hidden ${
                    darkMode
                      ? 'border-stone-800 bg-[#1C1917] text-stone-200'
                      : 'border-stone-200 bg-white text-stone-700'
                  }`}
                >
                  <Menu className="h-4 w-4" />
                </button>
                <h1 className="whitespace-nowrap font-serif text-lg font-bold tracking-tight sm:text-xl">
                  {headerTitle}
                </h1>
              </div>

              <div className="flex items-center gap-2">
                {/* Date Navigator */}
                <div
                  className={`flex h-9 items-center rounded-xl border px-1 ${
                    darkMode
                      ? 'border-stone-800 bg-[#1C1917]'
                      : 'border-stone-200 bg-white'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => shiftDate(-1)}
                    aria-label="Previous day"
                    className="rounded-lg p-1.5 text-stone-500 hover:text-stone-800 dark:hover:text-stone-200"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedDate(toDateKey(new Date()))}
                    className="px-2 text-xs font-semibold text-[#D95338]"
                  >
                    {selectedDate === toDateKey(new Date()) ? 'Today' : selectedDate.slice(5)}
                  </button>
                  <button
                    type="button"
                    onClick={() => shiftDate(1)}
                    aria-label="Next day"
                    className="rounded-lg p-1.5 text-stone-500 hover:text-stone-800 dark:hover:text-stone-200"
                  >
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                </div>

                {/* Standalone Wrap Up Button */}
                <button
                  type="button"
                  onClick={() => setWrapUpOpen(true)}
                  className={`flex h-9 w-24 items-center justify-center rounded-xl border text-xs font-semibold transition sm:w-28 ${
                    darkMode
                      ? 'border-stone-800 bg-[#1C1917] text-stone-200 hover:border-stone-700'
                      : 'border-stone-200 bg-white text-stone-800 hover:border-stone-300'
                  }`}
                >
                  Wrap Up
                </button>
              </div>
            </div>
          </header>

          {/* View Body */}
          <main className="mx-auto w-full max-w-5xl flex-1 px-3 py-5 sm:px-6">
            {activeTab === 'today' && (
              <div className="space-y-5">
                {/* Spaces & Search Filter Bar */}
                <div
                  className={`rounded-2xl border p-4 ${
                    darkMode ? 'border-stone-800 bg-[#1C1917]' : 'border-stone-200/90 bg-white'
                  }`}
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-stone-400">
                      <Folder className="h-3.5 w-3.5 text-[#1D4ED8]" />
                      Spaces
                    </span>

                    {['All Spaces', ...spaces].map((sp) => {
                      const active = selectedSpace === sp;
                      return (
                        <button
                          key={sp}
                          type="button"
                          onClick={() => setSelectedSpace(sp)}
                          className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                            active
                              ? 'bg-[#1D4ED8] text-white shadow-sm'
                              : darkMode
                              ? 'bg-stone-800 text-stone-300 hover:bg-stone-700'
                              : 'bg-[#F4F1EA] text-stone-700 hover:bg-stone-200/70'
                          }`}
                        >
                          {sp !== 'All Spaces' && <span className="mr-1.5 text-[#D95338]">•</span>}
                          {sp}
                        </button>
                      );
                    })}

                    {showNewSpaceInput ? (
                      <form onSubmit={handleAddSpace} className="flex items-center gap-1">
                        <input
                          type="text"
                          value={newSpaceName}
                          onChange={(e) => setNewSpaceName(e.target.value)}
                          placeholder="Space name"
                          autoFocus
                          className={`w-28 rounded-full border px-2.5 py-1 text-xs outline-none ${
                            darkMode
                              ? 'border-stone-700 bg-stone-900 text-stone-100'
                              : 'border-stone-300 bg-[#FAF9F6] text-stone-900'
                          }`}
                        />
                        <button
                          type="submit"
                          className="rounded-full bg-[#1C1917] px-2.5 py-1 text-xs font-medium text-white"
                        >
                          Add
                        </button>
                      </form>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setShowNewSpaceInput(true)}
                        className={`rounded-full border border-dashed px-3 py-1 text-xs font-medium ${
                          darkMode
                            ? 'border-stone-700 text-stone-400 hover:text-stone-200'
                            : 'border-stone-300 text-stone-500 hover:text-stone-800'
                        }`}
                      >
                        + New Space
                      </button>
                    )}
                  </div>

                  {/* Category Dropdown & Search */}
                  <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                    <select
                      value={selectedCategory}
                      onChange={(e) => setSelectedCategory(e.target.value)}
                      className={`rounded-xl border px-3 py-2 text-xs font-medium outline-none ${
                        darkMode
                          ? 'border-stone-700 bg-stone-900 text-stone-200'
                          : 'border-stone-200 bg-[#FAF9F6] text-stone-700'
                      }`}
                    >
                      <option value="All Categories">All Categories</option>
                      {CATEGORIES.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.label}
                        </option>
                      ))}
                    </select>

                    <div className="relative flex-1">
                      <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-stone-400" />
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Search entries..."
                        className={`w-full rounded-xl border py-2 pl-8 pr-3 text-xs outline-none ${
                          darkMode
                            ? 'border-stone-700 bg-stone-900 text-stone-100'
                            : 'border-stone-200 bg-[#FAF9F6] text-stone-900'
                        }`}
                      />
                    </div>
                  </div>
                </div>

                {/* Activity Log & Scheduled Composer */}
                <div
                  className={`rounded-2xl border p-4 ${
                    darkMode ? 'border-stone-800 bg-[#1C1917]' : 'border-stone-200/90 bg-white'
                  }`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div
                      className={`inline-flex rounded-xl p-1 ${
                        darkMode ? 'bg-stone-900' : 'bg-[#F3F0EA]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setCaptureMode('log')}
                        className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                          captureMode === 'log'
                            ? 'bg-[#D95338] text-white shadow-sm'
                            : darkMode
                            ? 'text-stone-400 hover:text-stone-200'
                            : 'text-stone-600 hover:text-stone-900'
                        }`}
                      >
                        Activity Log
                      </button>
                      <button
                        type="button"
                        onClick={() => setCaptureMode('scheduled')}
                        className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                          captureMode === 'scheduled'
                            ? 'bg-[#1D4ED8] text-white shadow-sm'
                            : darkMode
                            ? 'text-stone-400 hover:text-stone-200'
                            : 'text-stone-600 hover:text-stone-900'
                        }`}
                      >
                        Scheduled
                      </button>
                    </div>

                    {/* Metadata Pills */}
                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        value={entryCategory}
                        onChange={(e) => setEntryCategory(e.target.value)}
                        className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium outline-none ${
                          darkMode
                            ? 'border-stone-700 bg-stone-900 text-stone-200'
                            : 'border-stone-200 bg-[#FAF9F6] text-stone-700'
                        }`}
                      >
                        {CATEGORIES.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.label}
                          </option>
                        ))}
                      </select>

                      <select
                        value={entryDuration}
                        onChange={(e) => setEntryDuration(Number(e.target.value))}
                        className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium outline-none ${
                          darkMode
                            ? 'border-stone-700 bg-stone-900 text-stone-200'
                            : 'border-stone-200 bg-[#FAF9F6] text-stone-700'
                        }`}
                      >
                        {[15, 30, 45, 60, 90, 120].map((m) => (
                          <option key={m} value={m}>
                            {formatDuration(m)}
                          </option>
                        ))}
                      </select>

                      {captureMode === 'scheduled' && (
                        <select
                          value={entryHour}
                          onChange={(e) => setEntryHour(Number(e.target.value))}
                          className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium outline-none ${
                            darkMode
                              ? 'border-stone-700 bg-stone-900 text-stone-200'
                              : 'border-stone-200 bg-[#FAF9F6] text-stone-700'
                          }`}
                        >
                          {HOURS.map((h) => (
                            <option key={h} value={h}>
                              {formatHourLabel(h)}
                            </option>
                          ))}
                        </select>
                      )}
                    </div>
                  </div>

                  {/* Input & Action Buttons */}
                  <form onSubmit={handleAddEntry} className="mt-3">
                    <input
                      type="text"
                      value={isRecording ? liveTranscript || 'Listening...' : entryText}
                      onChange={(e) => setEntryText(e.target.value)}
                      disabled={isRecording}
                      placeholder={
                        captureMode === 'log'
                          ? 'Log an activity or press Voice (V)...'
                          : 'Add a time-blocked task...'
                      }
                      className={`w-full rounded-xl border px-3.5 py-3 text-sm outline-none transition ${
                        darkMode
                          ? 'border-stone-700 bg-stone-900 text-stone-100 placeholder-stone-500 focus:border-stone-500'
                          : 'border-stone-200/80 bg-[#F4F1EA]/70 text-stone-900 placeholder-stone-400 focus:border-stone-400'
                      }`}
                    />

                    <div className="mt-3 flex items-center gap-2.5">
                      <button
                        type="button"
                        onClick={isRecording ? stopVoiceCapture : startVoiceCapture}
                        className={`flex items-center gap-2 rounded-xl border px-4 py-2 text-xs font-semibold transition ${
                          isRecording
                            ? 'animate-pulse border-red-500 bg-red-600 text-white'
                            : darkMode
                            ? 'border-stone-700 bg-stone-800 text-stone-200 hover:bg-stone-700'
                            : 'border-stone-200 bg-white text-stone-800 hover:bg-stone-50'
                        }`}
                      >
                        {isRecording ? (
                          <>
                            <MicOff className="h-3.5 w-3.5" />
                            <span>Stop ({recordingSeconds}s)</span>
                          </>
                        ) : (
                          <>
                            <span className="h-2 w-2 rounded-full bg-[#D95338]" />
                            <span>Voice</span>
                          </>
                        )}
                      </button>

                      <button
                        type="submit"
                        className={`flex items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-semibold text-white shadow-sm transition ${
                          darkMode ? 'bg-stone-700 hover:bg-stone-600' : 'bg-[#1C1917] hover:bg-stone-800'
                        }`}
                      >
                        <Plus className="h-3.5 w-3.5" />
                        <span>{captureMode === 'log' ? 'Log' : 'Schedule'}</span>
                      </button>
                    </div>
                  </form>
                </div>

                {/* Date Heading & Summary Metrics */}
                <div className="pt-1">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h2 className="font-serif text-2xl font-bold tracking-tight">
                      {formatDisplayDate(selectedDate)}
                    </h2>
                    {selectedDate === toDateKey(new Date()) && (
                      <span className="rounded-full bg-[#D95338]/15 px-2.5 py-0.5 text-xs font-semibold text-[#D95338]">
                        Today
                      </span>
                    )}
                  </div>
                  <div className={`mt-1 flex items-center gap-4 text-xs ${darkMode ? 'text-stone-400' : 'text-stone-500'}`}>
                    <span>
                      Planned <strong className={darkMode ? 'text-stone-200' : 'text-stone-800'}>{formatDuration(plannedMinutes)}</strong>
                    </span>
                    <span>
                      Reality <strong className="text-[#D95338]">{formatDuration(realityMinutes)}</strong>
                    </span>
                  </div>
                </div>

                {/* Split View: The Schedule (Plan) vs Reality Log */}
                <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                  {/* Left Column: The Schedule (Plan) */}
                  <div
                    className={`rounded-2xl border p-4 ${
                      darkMode ? 'border-stone-800 bg-[#1C1917]' : 'border-stone-200/90 bg-white'
                    }`}
                  >
                    <div className="mb-3 flex items-center justify-between">
                      <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider">
                        <span className="h-2 w-2 rounded-full bg-[#1D4ED8]" />
                        <span>The Schedule (Plan)</span>
                      </div>
                      <span className="text-xs text-stone-400">{scheduledBlocks.length} blocks</span>
                    </div>

                    <div className="divide-y divide-stone-200/60 dark:divide-stone-800">
                      {HOURS.map((hour) => {
                        const blocksAtHour = scheduledBlocks.filter((b) => b.hour === hour);
                        return (
                          <div key={hour} className="flex min-h-[44px] items-start gap-3 py-2">
                            <span className="w-12 shrink-0 pt-0.5 text-[11px] font-medium text-stone-400">
                              {formatHourLabel(hour)}
                            </span>
                            <div className="flex-1 space-y-1.5">
                              {blocksAtHour.map((block) => (
                                <div
                                  key={block.id}
                                  className={`flex items-center justify-between rounded-xl border px-3 py-2 text-xs ${
                                    block.completed
                                      ? darkMode
                                        ? 'border-emerald-900/50 bg-emerald-950/30 text-stone-400 line-through'
                                        : 'border-emerald-200 bg-emerald-50/60 text-stone-500 line-through'
                                      : darkMode
                                      ? 'border-blue-900/50 bg-blue-950/30 text-stone-100'
                                      : 'border-blue-200/80 bg-blue-50/60 text-stone-900'
                                  }`}
                                >
                                  <div className="flex items-center gap-2">
                                    <button
                                      type="button"
                                      onClick={() => toggleEntryComplete(block.id)}
                                      className={`flex h-4 w-4 items-center justify-center rounded border ${
                                        block.completed
                                          ? 'border-emerald-600 bg-emerald-600 text-white'
                                          : 'border-blue-400 bg-white dark:bg-stone-900'
                                      }`}
                                    >
                                      {block.completed && <Check className="h-3 w-3" />}
                                    </button>
                                    <span className="font-medium">{block.title}</span>
                                  </div>
                                  <div className="flex items-center gap-2">
                                    <span className="text-[11px] text-stone-400">
                                      {formatDuration(block.duration)}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => deleteEntry(block.id)}
                                      className="text-stone-400 hover:text-red-500"
                                    >
                                      <Trash2 className="h-3.5 w-3.5" />
                                    </button>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Right Column: Reality Log */}
                  <div
                    className={`rounded-2xl border p-4 ${
                      darkMode ? 'border-stone-800 bg-[#1C1917]' : 'border-stone-200/90 bg-white'
                    }`}
                  >
                    <div className="mb-3 flex items-center justify-between">
                      <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider">
                        <span className="h-2 w-2 rounded-full bg-[#D95338]" />
                        <span>Reality Log</span>
                      </div>
                      <span className="text-xs text-stone-400">{realityLogs.length} entries</span>
                    </div>

                    {realityLogs.length === 0 ? (
                      <div
                        className={`flex min-h-[240px] flex-col items-center justify-center rounded-xl border border-dashed p-6 text-center ${
                          darkMode ? 'border-stone-800 text-stone-500' : 'border-stone-200 text-stone-400'
                        }`}
                      >
                        <Clock className="h-7 w-7 opacity-50" />
                        <p className="mt-2 text-xs font-medium">No completed activities yet</p>
                        <p className="mt-1 text-[11px]">
                          Log an activity above or check off a scheduled block.
                        </p>
                      </div>
                    ) : (
                      <div className="space-y-2.5">
                        {realityLogs.map((item) => {
                          const cat = CATEGORIES.find((c) => c.id === item.category) || CATEGORIES[0];
                          return (
                            <div
                              key={item.id}
                              className={`rounded-xl border p-3 transition ${
                                darkMode
                                  ? 'border-stone-800 bg-stone-900/70'
                                  : 'border-stone-200/80 bg-[#FAF9F6]'
                              }`}
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0 flex-1">
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <span
                                      className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                                        darkMode ? cat.bgDark : cat.bgLight
                                      }`}
                                    >
                                      {cat.label}
                                    </span>
                                    <span className="text-[11px] text-stone-400">{item.createdAt}</span>
                                    <span className="text-[11px] text-stone-400">
                                      • {formatDuration(item.duration)}
                                    </span>
                                  </div>
                                  <p className="mt-1.5 text-sm font-medium leading-snug">{item.title}</p>

                                  {item.isVoice && item.audioUrl && (
                                    <button
                                      type="button"
                                      onClick={() => toggleAudioPlayback(item)}
                                      className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-[#D95338]/15 px-2.5 py-1 text-[11px] font-semibold text-[#D95338]"
                                    >
                                      {playingAudioId === item.id ? (
                                        <>
                                          <Pause className="h-3 w-3" />
                                          <span>Pause Voice Note</span>
                                        </>
                                      ) : (
                                        <>
                                          <Play className="h-3 w-3" />
                                          <span>Play Voice Note ({item.voiceDurationSec || 1}s)</span>
                                        </>
                                      )}
                                    </button>
                                  )}
                                </div>

                                <button
                                  type="button"
                                  onClick={() => deleteEntry(item.id)}
                                  className="rounded-lg p-1 text-stone-400 hover:text-red-500"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Calendar & 90-Day Heatmap View */}
            {activeTab === 'calendar' && (
              <CalendarHeatmapView
                darkMode={darkMode}
                entries={entries}
                selectedDate={selectedDate}
                onSelectDate={(d) => {
                  setSelectedDate(d);
                  setActiveTab('today');
                }}
              />
            )}

            {/* All Voice Memos View */}
            {activeTab === 'memos' && (
              <div
                className={`rounded-2xl border p-5 ${
                  darkMode ? 'border-stone-800 bg-[#1C1917]' : 'border-stone-200/90 bg-white'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="font-serif text-xl font-bold">All Voice Memos</h2>
                    <p className={`text-xs ${darkMode ? 'text-stone-400' : 'text-stone-500'}`}>
                      Every voice recording and transcript saved across your logbook.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('today');
                      startVoiceCapture();
                    }}
                    className="flex items-center gap-1.5 rounded-xl bg-[#D95338] px-3.5 py-2 text-xs font-semibold text-white shadow-sm"
                  >
                    <Mic className="h-3.5 w-3.5" />
                    <span>New Voice Note</span>
                  </button>
                </div>

                {allVoiceMemos.length === 0 ? (
                  <div className="mt-8 rounded-xl border border-dashed border-stone-300 p-8 text-center text-xs text-stone-400 dark:border-stone-700">
                    No voice memos recorded yet. Tap Voice on the Today screen to capture one.
                  </div>
                ) : (
                  <div className="mt-5 space-y-3">
                    {allVoiceMemos.map((memo) => (
                      <div
                        key={memo.id}
                        className={`flex items-center justify-between gap-3 rounded-xl border p-3.5 ${
                          darkMode
                            ? 'border-stone-800 bg-stone-900/70'
                            : 'border-stone-200 bg-[#FAF9F6]'
                        }`}
                      >
                        <div>
                          <div className="text-[11px] font-medium text-stone-400">
                            {formatDisplayDate(memo.date)} • {memo.createdAt}
                          </div>
                          <p className="mt-1 text-sm font-medium">{memo.title}</p>
                        </div>
                        <div className="flex items-center gap-2">
                          {memo.audioUrl && (
                            <button
                              type="button"
                              onClick={() => toggleAudioPlayback(memo)}
                              className="flex items-center gap-1 rounded-lg bg-[#D95338] px-3 py-1.5 text-xs font-semibold text-white"
                            >
                              {playingAudioId === memo.id ? (
                                <Pause className="h-3.5 w-3.5" />
                              ) : (
                                <Play className="h-3.5 w-3.5" />
                              )}
                              <span>{memo.voiceDurationSec || 1}s</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => deleteEntry(memo.id)}
                            className="p-1.5 text-stone-400 hover:text-red-500"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Settings View */}
            {activeTab === 'settings' && (
              <div className="space-y-5">
                {/* Profile & Security */}
                <div
                  className={`rounded-2xl border p-5 ${
                    darkMode ? 'border-stone-800 bg-[#1C1917]' : 'border-stone-200/90 bg-white'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <Shield className="h-4 w-4 text-[#1D4ED8]" />
                    <h2 className="font-serif text-lg font-bold">Profile & Security</h2>
                  </div>

                  <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-semibold">Display Name</label>
                      <input
                        type="text"
                        value={profileName}
                        onChange={(e) => setProfileName(e.target.value)}
                        className={`w-full rounded-xl border px-3 py-2 text-sm outline-none ${
                          darkMode
                            ? 'border-stone-700 bg-stone-900 text-stone-100'
                            : 'border-stone-200 bg-[#FAF9F6] text-stone-900'
                        }`}
                      />
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-semibold">Email Address</label>
                      <input
                        type="text"
                        value={user.email}
                        disabled
                        className={`w-full rounded-xl border px-3 py-2 text-sm opacity-70 ${
                          darkMode
                            ? 'border-stone-800 bg-stone-900 text-stone-400'
                            : 'border-stone-200 bg-stone-100 text-stone-500'
                        }`}
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label className="mb-1 block text-xs font-semibold">Change Password</label>
                      <div className="relative max-w-md">
                        <input
                          type={showNewPassword ? 'text' : 'password'}
                          value={newPassword}
                          onChange={(e) => setNewPassword(e.target.value)}
                          placeholder="Leave blank to keep current password"
                          className={`w-full rounded-xl border py-2 pl-3 pr-10 text-sm outline-none ${
                            darkMode
                              ? 'border-stone-700 bg-stone-900 text-stone-100'
                              : 'border-stone-200 bg-[#FAF9F6] text-stone-900'
                          }`}
                        />
                        <button
                          type="button"
                          onClick={() => setShowNewPassword((v) => !v)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400"
                        >
                          {showNewPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </button>
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      const updates = {};
                      if (profileName.trim()) updates.name = profileName.trim();
                      if (newPassword.trim().length >= 4) updates.password = newPassword.trim();
                      onUpdateAccount(updates);
                      setNewPassword('');
                      showToast('Profile settings saved');
                    }}
                    className="mt-4 rounded-xl bg-[#1C1917] px-4 py-2 text-xs font-semibold text-white dark:bg-stone-700"
                  >
                    Save Profile
                  </button>
                </div>

                {/* Logbook Defaults */}
                <div
                  className={`rounded-2xl border p-5 ${
                    darkMode ? 'border-stone-800 bg-[#1C1917]' : 'border-stone-200/90 bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Sliders className="h-4 w-4 text-[#D95338]" />
                      <h2 className="font-serif text-lg font-bold">Logbook Defaults</h2>
                    </div>
                    <ThemeSwitch darkMode={darkMode} onToggle={onToggleDark} />
                  </div>

                  <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-semibold">Default Capture Mode</label>
                      <select
                        value={settings.defaultCaptureMode}
                        onChange={(e) => {
                          setSettings((s) => ({ ...s, defaultCaptureMode: e.target.value }));
                          showToast('Default mode updated');
                        }}
                        className={`w-full rounded-xl border px-3 py-2 text-sm outline-none ${
                          darkMode
                            ? 'border-stone-700 bg-stone-900 text-stone-100'
                            : 'border-stone-200 bg-[#FAF9F6] text-stone-900'
                        }`}
                      >
                        <option value="log">Activity Log (Reality)</option>
                        <option value="scheduled">Scheduled (Time Block)</option>
                      </select>
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-semibold">Default Block Duration</label>
                      <select
                        value={settings.defaultDuration}
                        onChange={(e) => {
                          setSettings((s) => ({ ...s, defaultDuration: Number(e.target.value) }));
                          showToast('Default duration updated');
                        }}
                        className={`w-full rounded-xl border px-3 py-2 text-sm outline-none ${
                          darkMode
                            ? 'border-stone-700 bg-stone-900 text-stone-100'
                            : 'border-stone-200 bg-[#FAF9F6] text-stone-900'
                        }`}
                      >
                        {[15, 30, 45, 60, 90, 120].map((m) => (
                          <option key={m} value={m}>
                            {formatDuration(m)}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-semibold">Default Category</label>
                      <select
                        value={settings.defaultCategory}
                        onChange={(e) => {
                          setSettings((s) => ({ ...s, defaultCategory: e.target.value }));
                          showToast('Default category updated');
                        }}
                        className={`w-full rounded-xl border px-3 py-2 text-sm outline-none ${
                          darkMode
                            ? 'border-stone-700 bg-stone-900 text-stone-100'
                            : 'border-stone-200 bg-[#FAF9F6] text-stone-900'
                        }`}
                      >
                        {CATEGORIES.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="mb-1 block text-xs font-semibold">Daily Streak Goal</label>
                      <select
                        value={settings.dailyGoalMinutes}
                        onChange={(e) => {
                          setSettings((s) => ({ ...s, dailyGoalMinutes: Number(e.target.value) }));
                          showToast('Streak goal updated');
                        }}
                        className={`w-full rounded-xl border px-3 py-2 text-sm outline-none ${
                          darkMode
                            ? 'border-stone-700 bg-stone-900 text-stone-100'
                            : 'border-stone-200 bg-[#FAF9F6] text-stone-900'
                        }`}
                      >
                        {[15, 30, 60, 120, 180].map((m) => (
                          <option key={m} value={m}>
                            {formatDuration(m)} logged per day
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>

                {/* Voice & Transcription */}
                <div
                  className={`rounded-2xl border p-5 ${
                    darkMode ? 'border-stone-800 bg-[#1C1917]' : 'border-stone-200/90 bg-white'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <Volume2 className="h-4 w-4 text-[#1D4ED8]" />
                    <h2 className="font-serif text-lg font-bold">Voice & Transcription</h2>
                  </div>

                  <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-semibold">Dictation Language</label>
                      <select
                        value={settings.voiceLang}
                        onChange={(e) => {
                          setSettings((s) => ({ ...s, voiceLang: e.target.value }));
                          showToast('Voice language updated');
                        }}
                        className={`w-full rounded-xl border px-3 py-2 text-sm outline-none ${
                          darkMode
                            ? 'border-stone-700 bg-stone-900 text-stone-100'
                            : 'border-stone-200 bg-[#FAF9F6] text-stone-900'
                        }`}
                      >
                        <option value="en-US">English (United States)</option>
                        <option value="en-GB">English (United Kingdom)</option>
                        <option value="en-NG">English (Nigeria)</option>
                      </select>
                    </div>

                    <div className="flex items-center justify-between rounded-xl border border-stone-200/80 px-3.5 py-2.5 dark:border-stone-800">
                      <div>
                        <div className="text-xs font-semibold">Save Audio Playback</div>
                        <div className="text-[11px] text-stone-400">Keep playable voice clips</div>
                      </div>
                      <input
                        type="checkbox"
                        checked={settings.saveAudioClips}
                        onChange={(e) =>
                          setSettings((s) => ({ ...s, saveAudioClips: e.target.checked }))
                        }
                        className="h-4 w-4 accent-[#D95338]"
                      />
                    </div>
                  </div>
                </div>

                {/* Spaces Management & Danger Zone */}
                <div
                  className={`rounded-2xl border p-5 ${
                    darkMode ? 'border-stone-800 bg-[#1C1917]' : 'border-stone-200/90 bg-white'
                  }`}
                >
                  <h2 className="font-serif text-lg font-bold">Spaces & Account Actions</h2>

                  <div className="mt-3 flex flex-wrap gap-2">
                    {spaces.map((sp) => (
                      <span
                        key={sp}
                        className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium ${
                          darkMode
                            ? 'border-stone-700 bg-stone-900 text-stone-200'
                            : 'border-stone-200 bg-[#FAF9F6] text-stone-800'
                        }`}
                      >
                        <span>{sp}</span>
                        {sp !== 'General' && (
                          <button
                            type="button"
                            onClick={() => setSpaces((prev) => prev.filter((item) => item !== sp))}
                            className="text-stone-400 hover:text-red-500"
                          >
                            <X className="h-3 w-3" />
                          </button>
                        )}
                      </span>
                    ))}
                  </div>

                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const clean = settingsSpaceInput.trim();
                      if (clean && !spaces.includes(clean)) {
                        setSpaces((prev) => [...prev, clean]);
                        setSettingsSpaceInput('');
                        showToast('Space added');
                      }
                    }}
                    className="mt-3 flex max-w-sm gap-2"
                  >
                    <input
                      type="text"
                      value={settingsSpaceInput}
                      onChange={(e) => setSettingsSpaceInput(e.target.value)}
                      placeholder="New space name..."
                      className={`flex-1 rounded-xl border px-3 py-2 text-xs outline-none ${
                        darkMode
                          ? 'border-stone-700 bg-stone-900 text-stone-100'
                          : 'border-stone-200 bg-[#FAF9F6] text-stone-900'
                      }`}
                    />
                    <button
                      type="submit"
                      className="rounded-xl bg-[#1D4ED8] px-3.5 py-2 text-xs font-semibold text-white"
                    >
                      Add Space
                    </button>
                  </form>

                  <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-stone-200/80 pt-4 dark:border-stone-800">
                    {!confirmClearData ? (
                      <button
                        type="button"
                        onClick={() => setConfirmClearData(true)}
                        className="rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-semibold text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-300"
                      >
                        Clear All Entries
                      </button>
                    ) : (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setEntries([]);
                            setConfirmClearData(false);
                            showToast('All entries cleared');
                          }}
                          className="rounded-xl bg-amber-600 px-3.5 py-2 text-xs font-semibold text-white"
                        >
                          Confirm Clear Entries
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmClearData(false)}
                          className="text-xs text-stone-400"
                        >
                          Cancel
                        </button>
                      </div>
                    )}

                    {!confirmDeleteAccount ? (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteAccount(true)}
                        className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-semibold text-red-700 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-300"
                      >
                        Delete Account
                      </button>
                    ) : (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={onDeleteAccount}
                          className="rounded-xl bg-red-600 px-3.5 py-2 text-xs font-semibold text-white"
                        >
                          Confirm Delete Account
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteAccount(false)}
                          className="text-xs text-stone-400"
                        >
                          Cancel
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </main>
        </div>
      </div>

      {/* Clean Editorial Daily Wrap-Up Modal */}
      {wrapUpOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[1px]">
          <div
            className={`max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border p-6 shadow-xl ${
              darkMode
                ? 'border-stone-800 bg-[#1C1917] text-stone-100'
                : 'border-stone-200 bg-[#FAF9F6] text-stone-900'
            }`}
          >
            <div className="flex items-start justify-between">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#D95338]">
                  Daily Reflection Sheet
                </p>
                <h2 className="mt-0.5 font-serif text-2xl font-bold">
                  {formatDisplayDate(selectedDate)}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setWrapUpOpen(false)}
                className="rounded-lg p-1.5 text-stone-400 hover:text-stone-700 dark:hover:text-stone-200"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Key Metrics */}
            <div className="mt-5 grid grid-cols-3 gap-2.5">
              <div
                className={`rounded-xl border p-3 ${
                  darkMode ? 'border-stone-800 bg-stone-900' : 'border-stone-200 bg-white'
                }`}
              >
                <div className="text-[11px] text-stone-400">Planned</div>
                <div className="mt-1 font-serif text-lg font-bold text-[#1D4ED8]">
                  {formatDuration(plannedMinutes)}
                </div>
              </div>
              <div
                className={`rounded-xl border p-3 ${
                  darkMode ? 'border-stone-800 bg-stone-900' : 'border-stone-200 bg-white'
                }`}
              >
                <div className="text-[11px] text-stone-400">Completed</div>
                <div className="mt-1 font-serif text-lg font-bold text-[#D95338]">
                  {formatDuration(realityMinutes)}
                </div>
              </div>
              <div
                className={`rounded-xl border p-3 ${
                  darkMode ? 'border-stone-800 bg-stone-900' : 'border-stone-200 bg-white'
                }`}
              >
                <div className="text-[11px] text-stone-400">Completion</div>
                <div className="mt-1 font-serif text-lg font-bold">{completionRate}%</div>
              </div>
            </div>

            {/* Category Breakdown Bars */}
            {categoryBreakdown.length > 0 && (
              <div className="mt-5">
                <h3 className="text-xs font-bold uppercase tracking-wider text-stone-400">
                  Time by Category
                </h3>
                <div className="mt-2.5 space-y-2">
                  {categoryBreakdown.map((cat) => (
                    <div key={cat.id}>
                      <div className="flex justify-between text-xs font-medium">
                        <span>{cat.label}</span>
                        <span>
                          {formatDuration(cat.minutes)} ({cat.percent}%)
                        </span>
                      </div>
                      <div className="mt-1 h-2 overflow-hidden rounded-full bg-stone-200 dark:bg-stone-800">
                        <div
                          className="h-full rounded-full"
                          style={{ width: `${cat.percent}%`, backgroundColor: cat.color }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Reflection Prompts */}
            <div className="mt-5 space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold">Key Win Today</label>
                <input
                  type="text"
                  value={keyWin}
                  onChange={(e) => setKeyWin(e.target.value)}
                  placeholder="What went well today?"
                  className={`w-full rounded-xl border px-3 py-2 text-xs outline-none ${
                    darkMode
                      ? 'border-stone-700 bg-stone-900 text-stone-100'
                      : 'border-stone-200 bg-white text-stone-900'
                  }`}
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold">Top Priority for Tomorrow</label>
                <input
                  type="text"
                  value={tomorrowFocus}
                  onChange={(e) => setTomorrowFocus(e.target.value)}
                  placeholder="What matters most tomorrow?"
                  className={`w-full rounded-xl border px-3 py-2 text-xs outline-none ${
                    darkMode
                      ? 'border-stone-700 bg-stone-900 text-stone-100'
                      : 'border-stone-200 bg-white text-stone-900'
                  }`}
                />
              </div>
            </div>

            {/* Clean Formatted Activity Summary */}
            <div
              className={`mt-5 rounded-xl border p-4 ${
                darkMode ? 'border-stone-800 bg-stone-900/80' : 'border-stone-200 bg-white'
              }`}
            >
              <div className="text-xs font-bold uppercase tracking-wider text-stone-400">
                Completed Log Summary
              </div>
              {realityLogs.length === 0 ? (
                <p className="mt-2 text-xs text-stone-400">No activities logged for this date yet.</p>
              ) : (
                <ul className="mt-2.5 space-y-1.5 text-xs">
                  {realityLogs.map((log) => (
                    <li key={log.id} className="flex items-start gap-2">
                      <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full bg-[#D95338]" />
                      <span>
                        <strong>{log.category}:</strong> {log.title}{' '}
                        <span className="text-stone-400">({formatDuration(log.duration)})</span>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
              {keyWin.trim() && (
                <blockquote className="mt-3 border-l-2 border-[#D95338] pl-3 text-xs italic text-stone-500 dark:text-stone-300">
                  “{keyWin.trim()}”
                </blockquote>
              )}
            </div>

            <div className="mt-5 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={handleCopyCleanSummary}
                className="flex items-center gap-1.5 rounded-xl bg-[#1C1917] px-4 py-2.5 text-xs font-semibold text-white dark:bg-stone-700"
              >
                {copiedSummary ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                    <span>Copied Clean Summary</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    <span>Copy Clean Summary</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// --- Calendar & 90-Day Heatmap Sub-View ---
function CalendarHeatmapView({ darkMode, entries, selectedDate, onSelectDate }) {
  const [monthCursor, setMonthCursor] = useState(() => {
    const [y, m] = selectedDate.split('-').map(Number);
    return new Date(y, m - 1, 1);
  });

  const minutesByDate = useMemo(() => {
    const map = {};
    entries.forEach((e) => {
      if (e.type === 'log' || e.completed) {
        map[e.date] = (map[e.date] || 0) + (e.duration || 15);
      }
    });
    return map;
  }, [entries]);

  const calendarDays = useMemo(() => {
    const year = monthCursor.getFullYear();
    const month = monthCursor.getMonth();
    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells = [];
    for (let i = 0; i < firstDay; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push(toDateKey(new Date(year, month, d)));
    }
    return cells;
  }, [monthCursor]);

  const heatmapDays = useMemo(() => {
    const list = [];
    const today = new Date();
    for (let i = 89; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      const k = toDateKey(d);
      list.push({ dateKey: k, mins: minutesByDate[k] || 0 });
    }
    return list;
  }, [minutesByDate]);

  return (
    <div className="space-y-5">
      {/* Monthly Calendar */}
      <div
        className={`rounded-2xl border p-5 ${
          darkMode ? 'border-stone-800 bg-[#1C1917]' : 'border-stone-200/90 bg-white'
        }`}
      >
        <div className="flex items-center justify-between">
          <h2 className="font-serif text-xl font-bold">
            {monthCursor.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
          </h2>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() =>
                setMonthCursor((d) => new Date(d.getFullYear(), d.getMonth() - 1, 1))
              }
              className="rounded-lg border border-stone-200 p-1.5 dark:border-stone-700"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() =>
                setMonthCursor((d) => new Date(d.getFullYear(), d.getMonth() + 1, 1))
              }
              className="rounded-lg border border-stone-200 p-1.5 dark:border-stone-700"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-7 gap-1.5 text-center text-[11px] font-semibold text-stone-400">
          {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
            <div key={d}>{d}</div>
          ))}
        </div>

        <div className="mt-2 grid grid-cols-7 gap-1.5">
          {calendarDays.map((dateKey, idx) => {
            if (!dateKey) return <div key={`empty_${idx}`} />;
            const mins = minutesByDate[dateKey] || 0;
            const isSelected = dateKey === selectedDate;
            const dayNum = Number(dateKey.split('-')[2]);
            return (
              <button
                key={dateKey}
                type="button"
                onClick={() => onSelectDate(dateKey)}
                className={`flex h-12 flex-col items-center justify-center rounded-xl border text-xs font-semibold transition ${
                  isSelected
                    ? 'border-[#D95338] bg-[#D95338] text-white'
                    : mins > 0
                    ? darkMode
                      ? 'border-stone-700 bg-stone-800 text-stone-100'
                      : 'border-stone-200 bg-[#F4F1EA] text-stone-900'
                    : darkMode
                    ? 'border-stone-800/80 text-stone-400 hover:border-stone-700'
                    : 'border-stone-100 text-stone-600 hover:border-stone-300'
                }`}
              >
                <span>{dayNum}</span>
                {mins > 0 && (
                  <span
                    className={`mt-0.5 h-1.5 w-1.5 rounded-full ${
                      isSelected ? 'bg-white' : 'bg-[#D95338]'
                    }`}
                  />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* 90-Day Consistency Heatmap */}
      <div
        className={`rounded-2xl border p-5 ${
          darkMode ? 'border-stone-800 bg-[#1C1917]' : 'border-stone-200/90 bg-white'
        }`}
      >
        <div className="flex items-center justify-between">
          <h3 className="font-serif text-lg font-bold">90-Day Consistency</h3>
          <span className="text-xs text-stone-400">Tap any square to open day</span>
        </div>

        <div className="mt-4 grid grid-cols-15 gap-1.5 sm:grid-cols-18">
          {heatmapDays.map((item) => {
            const intensity =
              item.mins === 0
                ? darkMode
                  ? 'bg-stone-800'
                  : 'bg-[#F0EDE6]'
                : item.mins < 45
                ? 'bg-[#D95338]/35'
                : item.mins < 120
                ? 'bg-[#D95338]/70'
                : 'bg-[#D95338]';
            return (
              <button
                key={item.dateKey}
                type="button"
                title={`${item.dateKey}: ${formatDuration(item.mins)}`}
                onClick={() => onSelectDate(item.dateKey)}
                className={`aspect-square rounded-sm transition hover:scale-110 ${intensity}`}
              />
            );
          })}
        </div>
      </div>
    </div>
  );
}
