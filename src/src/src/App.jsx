```react
import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  BookOpen,
  Sun,
  Moon,
  Eye,
  EyeOff,
  Plus,
  Check,
  RotateCcw,
  Trash2,
  Mic,
  Square,
  Play,
  Pause,
  Calendar,
  Flame,
  Shield,
  ChevronLeft,
  ChevronRight,
  Folder,
  Search,
  LogOut,
  UserPlus,
  Menu,
  X,
  ClipboardCheck,
  Copy,
  Clock,
  CheckCircle2,
  AlertCircle,
  Settings,
  User,
  Lock,
  Sliders,
  Globe
} from 'lucide-react';

// ============================================================================
// SAFE DUAL STORAGE (LOCALSTORAGE + WINDOW.NAME + IN-MEMORY FALLBACK)
// ============================================================================

const ACCOUNTS_KEY = 'chronicle_accounts_v4';
const ACTIVE_USER_KEY = 'chronicle_active_user_v4';
const THEME_KEY = 'chronicle_theme_v4';

const memoryStore = new Map();

function readWindowName() {
  try {
    if (typeof window !== 'undefined' && window.name && window.name.startsWith('__CHRONICLE_V4__:')) {
      return JSON.parse(window.name.slice('__CHRONICLE_V4__:'.length)) || {};
    }
  } catch {
    // Ignore sandbox restrictions or malformed JSON
  }
  return {};
}

function writeWindowName(obj) {
  try {
    if (typeof window !== 'undefined') {
      window.name = '__CHRONICLE_V4__:' + JSON.stringify(obj);
    }
  } catch {
    // Ignore sandbox restrictions
  }
}

function safeGet(key) {
  try {
    const val = window.localStorage.getItem(key);
    if (val !== null) {
      memoryStore.set(key, val);
      return val;
    }
  } catch {
    // Fallback when localStorage is blocked in sandboxed iframe
  }
  if (memoryStore.has(key)) return memoryStore.get(key);
  const wn = readWindowName();
  if (Object.prototype.hasOwnProperty.call(wn, key)) {
    memoryStore.set(key, wn[key]);
    return wn[key];
  }
  return null;
}

function safeSet(key, value) {
  memoryStore.set(key, value);
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Fallback kept in memoryStore & window.name
  }
  const wn = readWindowName();
  wn[key] = value;
  writeWindowName(wn);
}

function safeRemove(key) {
  memoryStore.delete(key);
  try {
    window.localStorage.removeItem(key);
  } catch {
    // Fallback kept in memoryStore & window.name
  }
  const wn = readWindowName();
  delete wn[key];
  writeWindowName(wn);
}

// ============================================================================
// CONSTANTS & HELPERS
// ============================================================================

const DEFAULT_SPACES = [
  { id: 'general', name: 'General', color: '#6B655E' },
  { id: 'work', name: 'Work', color: '#1D4ED8' },
  { id: 'study', name: 'Study', color: '#0D9488' },
  { id: 'personal', name: 'Personal', color: '#D94E28' }
];

const DEFAULT_PREFS = {
  defaultEntryType: 'log',
  defaultDurationMins: 45,
  defaultCategory: 'Deep Work',
  streakTargetMins: 0, // 0 = any 1 logged activity counts
  speechLang: 'en-US',
  saveVoiceAudio: true,
  whisperProvider: 'browser', // 'browser' | 'groq' | 'openai'
  whisperApiKey: ''
};

const SPEECH_LANGUAGES = [
  { value: 'en-US', label: 'English (US)' },
  { value: 'en-GB', label: 'English (UK)' },
  { value: 'en-NG', label: 'English (Nigeria)' }
];

const CATEGORIES = {
  'Deep Work': { label: 'Deep Work', color: '#1D4ED8' },
  Study: { label: 'Study', color: '#0D9488' },
  'Build/Code': { label: 'Build/Code', color: '#7C3AED' },
  Personal: { label: 'Personal', color: '#D94E28' },
  Health: { label: 'Health', color: '#16A34A' }
};

const HOURS = Array.from({ length: 18 }, (_, i) => i + 6); // 6 AM to 11 PM

function getUserDataKey(userId) {
  return `chronicle_userdata_v4_${userId}`;
}

function createEmptyUserData() {
  return {
    entries: [],
    reflections: {},
    spaces: DEFAULT_SPACES,
    prefs: { ...DEFAULT_PREFS }
  };
}

function loadAccounts() {
  try {
    const raw = safeGet(ACCOUNTS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // Ignore parse error
  }
  return [];
}

function saveAccounts(list) {
  try {
    safeSet(ACCOUNTS_KEY, JSON.stringify(list));
  } catch {
    // Ignore
  }
}

function loadUserData(userId) {
  if (!userId) return createEmptyUserData();
  try {
    const raw = safeGet(getUserDataKey(userId));
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        entries: Array.isArray(parsed.entries) ? parsed.entries : [],
        reflections: parsed.reflections && typeof parsed.reflections === 'object' ? parsed.reflections : {},
        spaces: Array.isArray(parsed.spaces) && parsed.spaces.length > 0 ? parsed.spaces : DEFAULT_SPACES,
        prefs: { ...DEFAULT_PREFS, ...(parsed.prefs && typeof parsed.prefs === 'object' ? parsed.prefs : {}) }
      };
    }
  } catch {
    // Ignore
  }
  return createEmptyUserData();
}

function saveUserData(userId, data) {
  if (!userId) return;
  try {
    safeSet(getUserDataKey(userId), JSON.stringify(data));
  } catch {
    // Ignore
  }
}

function toDateKey(dateObj) {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, '0');
  const d = String(dateObj.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function parseDateKey(dateKey) {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y, m - 1, d);
}

function addDays(dateKey, delta) {
  const d = parseDateKey(dateKey);
  d.setDate(d.getDate() + delta);
  return toDateKey(d);
}

function formatEditorialDate(dateKey) {
  const d = parseDateKey(dateKey);
  return d.toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric'
  });
}

function formatShortDate(dateKey) {
  const d = parseDateKey(dateKey);
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric'
  });
}

function formatHourLabel(hour24) {
  if (hour24 === 0) return '12 AM';
  if (hour24 < 12) return `${hour24} AM`;
  if (hour24 === 12) return '12 PM';
  return `${hour24 - 12} PM`;
}

function formatTime12h(time24) {
  if (!time24) return '';
  const [hStr, mStr] = time24.split(':');
  let h = parseInt(hStr, 10);
  const ampm = h >= 12 ? 'PM' : 'AM';
  h = h % 12 || 12;
  return `${h}:${mStr} ${ampm}`;
}

function formatDuration(minutes) {
  const mins = Number(minutes) || 0;
  if (mins < 60) return `${mins}m`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m > 0 ? `${h}h ${m}m` : `${h}h`;
}

function formatSeconds(sec) {
  const s = Math.max(0, Math.floor(sec || 0));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

function getInitials(name = '') {
  return (
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() || '')
      .join('') || 'U'
  );
}

// ============================================================================
// ICON-ONLY SLIDING THEME TOGGLE (NO TEXT LABELS)
// ============================================================================

function IconThemeSwitch({ isNight, onToggle }) {
  return (
    <button
      type="button"
      onClick={onToggle}
      role="switch"
      aria-checked={isNight}
      aria-label="Toggle color theme"
      className={`relative inline-flex h-7 w-13 shrink-0 items-center justify-between rounded-full border px-1.5 box-border transition-colors ${
        isNight
          ? 'bg-[#1E1D1B] border-[#36332E]'
          : 'bg-[#EFECE6] border-[#DDD8CE]'
      }`}
    >
      <Sun
        className={`h-3.5 w-3.5 transition-colors ${
          !isNight ? 'text-[#D94E28]' : 'text-stone-500'
        }`}
      />
      <Moon
        className={`h-3.5 w-3.5 transition-colors ${
          isNight ? 'text-amber-300' : 'text-stone-400'
        }`}
      />
      <span
        className={`pointer-events-none absolute top-0.5 h-5.5 w-5.5 rounded-full shadow-xs transition-transform duration-200 ${
          isNight ? 'translate-x-5.5 bg-[#32302C]' : 'translate-x-0 bg-white'
        }`}
      />
    </button>
  );
}

// ============================================================================
// INLINE VOICE NOTE WAVEFORM PLAYER
// ============================================================================

const WAVE_HEIGHTS = [35, 65, 90, 50, 80, 100, 60, 45, 85, 70, 55, 95, 75, 45, 65, 85, 50, 70, 45, 80];

function VoiceNotePlayer({ audioDataUrl, durationSec = 4, isNight }) {
  const audioRef = useRef(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [totalDuration, setTotalDuration] = useState(durationSec);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const onLoaded = () => {
      if (audio.duration && isFinite(audio.duration)) {
        setTotalDuration(Math.round(audio.duration));
      }
    };
    const onTime = () => {
      setCurrentTime(audio.currentTime);
      if (audio.duration && isFinite(audio.duration)) {
        setProgress((audio.currentTime / audio.duration) * 100);
      }
    };
    const onEnd = () => {
      setIsPlaying(false);
      setProgress(0);
      setCurrentTime(0);
    };

    audio.addEventListener('loadedmetadata', onLoaded);
    audio.addEventListener('timeupdate', onTime);
    audio.addEventListener('ended', onEnd);
    return () => {
      audio.removeEventListener('loadedmetadata', onLoaded);
      audio.removeEventListener('timeupdate', onTime);
      audio.removeEventListener('ended', onEnd);
    };
  }, [audioDataUrl]);

  const togglePlayback = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (isPlaying) {
      audio.pause();
      setIsPlaying(false);
    } else {
      audio.play().catch(() => setIsPlaying(false));
      setIsPlaying(true);
    }
  };

  const handleSeek = (e) => {
    const audio = audioRef.current;
    if (!audio || !audio.duration || !isFinite(audio.duration)) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    audio.currentTime = ratio * audio.duration;
    setProgress(ratio * 100);
  };

  return (
    <div
      className={`mt-2.5 flex w-full min-w-0 items-center gap-2.5 rounded-lg border px-2.5 py-2 box-border overflow-hidden ${
        isNight ? 'bg-[#111110] border-[#2E2C29]' : 'bg-[#FAF9F6] border-[#E7E3DC]'
      }`}
    >
      <audio ref={audioRef} src={audioDataUrl} preload="metadata" />
      <button
        type="button"
        onClick={togglePlayback}
        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#D94E28] text-white hover:opacity-90 transition"
        aria-label={isPlaying ? 'Pause voice note' : 'Play voice note'}
      >
        {isPlaying ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3 ml-0.5" />}
      </button>

      <div
        onClick={handleSeek}
        className="flex-1 min-w-0 flex items-center gap-[2px] h-6 cursor-pointer select-none overflow-hidden"
      >
        {WAVE_HEIGHTS.map((pct, idx) => {
          const threshold = (idx / WAVE_HEIGHTS.length) * 100;
          const active = progress > threshold;
          return (
            <div
              key={idx}
              className="flex-1 min-w-[2px] rounded-full transition-colors duration-150"
              style={{
                height: `${Math.max(24, pct)}%`,
                backgroundColor: active ? '#D94E28' : isNight ? '#3A3733' : '#D6D1C7'
              }}
            />
          );
        })}
      </div>

      <span className={`text-[11px] font-mono shrink-0 ${isNight ? 'text-stone-400' : 'text-stone-500'}`}>
        {formatSeconds(isPlaying ? currentTime : totalDuration)}
      </span>
    </div>
  );
}

// ============================================================================
// SIGN IN / CREATE ACCOUNT GATE
// ============================================================================

function AuthGate({ accounts, isNight, onToggleTheme, onSignIn, onSignUp, onSelectSavedAccount, t }) {
  const [mode, setMode] = useState(accounts.length > 0 ? 'signin' : 'signup');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [error, setError] = useState('');
  const [showQuickCreate, setShowQuickCreate] = useState(false);

  const switchMode = (next) => {
    setMode(next);
    setError('');
    setShowQuickCreate(false);
    setShowPassword(false);
    setShowConfirm(false);
  };

  const handleQuickCreate = () => {
    const cleanEmail = email.trim().toLowerCase();
    const cleanPass = password.trim();
    if (!cleanEmail || cleanPass.length < 4) {
      setError('Enter a valid email and a password of at least 4 characters.');
      setShowQuickCreate(false);
      return;
    }
    const inferredName = cleanEmail
      .split('@')[0]
      .replace(/[._-]+/g, ' ')
      .replace(/\b\w/g, (c) => c.toUpperCase());

    const err = onSignUp({
      name: inferredName || 'Chronicle User',
      email: cleanEmail,
      password: cleanPass
    });
    if (err) {
      setError(err);
    } else {
      setError('');
      setShowQuickCreate(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    setError('');
    setShowQuickCreate(false);
    const cleanEmail = email.trim().toLowerCase();
    const cleanPass = password.trim();

    if (mode === 'signup') {
      const cleanName = name.trim();
      if (!cleanName || !cleanEmail) {
        setError('Please enter your name and email address.');
        return;
      }
      if (cleanPass.length < 4) {
        setError('Password must be at least 4 characters.');
        return;
      }
      if (cleanPass !== confirmPassword.trim()) {
        setError('Passwords do not match.');
        return;
      }
      const err = onSignUp({ name: cleanName, email: cleanEmail, password: cleanPass });
      if (err) setError(err);
    } else {
      if (!cleanEmail || !cleanPass) {
        setError('Please enter your email and password.');
        return;
      }
      const err = onSignIn({ email: cleanEmail, password: cleanPass });
      if (err) {
        setError(err);
        if (err.includes('No account found')) {
          setShowQuickCreate(true);
        }
      }
    }
  };

  return (
    <div className={`min-h-screen w-full overflow-x-hidden box-border flex flex-col justify-between transition-colors ${t.canvas}`}>
      <header className={`w-full border-b box-border ${t.border}`}>
        <div className="mx-auto flex w-full max-w-5xl items-center justify-between px-4 sm:px-6 h-14 box-border">
          <div className="flex items-center gap-2.5">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#D94E28] text-white">
              <BookOpen className="h-3.5 w-3.5" />
            </div>
            <span className="font-serif text-lg font-semibold tracking-tight">Chronicle</span>
          </div>
          <IconThemeSwitch isNight={isNight} onToggle={onToggleTheme} />
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-5xl flex-1 items-center justify-center px-4 sm:px-6 py-10 box-border">
        <div className={`w-full max-w-sm rounded-2xl border p-6 sm:p-7 box-border space-y-5 shadow-xs ${t.card}`}>
          <div className="space-y-1">
            <h1 className="font-serif text-2xl font-semibold tracking-tight">
              {mode === 'signup' ? 'Create Account' : 'Sign In'}
            </h1>
            <p className={`text-xs leading-relaxed ${t.muted}`}>
              {mode === 'signup'
                ? 'Start your personal daily logbook and schedule.'
                : 'Sign in to open your daily logbook and schedule.'}
            </p>
          </div>

          <div className={`grid grid-cols-2 rounded-lg border p-0.5 box-border ${t.subtle} ${t.border}`}>
            <button
              type="button"
              onClick={() => switchMode('signin')}
              className={`h-8 rounded-md text-xs font-semibold transition ${
                mode === 'signin'
                  ? isNight
                    ? 'bg-[#2C2A27] text-white'
                    : 'bg-[#1C1917] text-white'
                  : t.muted
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => switchMode('signup')}
              className={`h-8 rounded-md text-xs font-semibold transition ${
                mode === 'signup'
                  ? isNight
                    ? 'bg-[#2C2A27] text-white'
                    : 'bg-[#1C1917] text-white'
                  : t.muted
              }`}
            >
              Create Account
            </button>
          </div>

          {error && (
            <div className="rounded-lg border border-[#D94E28]/40 bg-[#D94E28]/10 px-3 py-2.5 text-xs font-medium text-[#D94E28] box-border space-y-2">
              <div className="flex items-start gap-2">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
              {showQuickCreate && (
                <button
                  type="button"
                  onClick={handleQuickCreate}
                  className="w-full rounded-md bg-[#D94E28] px-3 py-1.5 text-[11px] font-semibold text-white hover:opacity-95 transition"
                >
                  Create &amp; Sign In with this email
                </button>
              )}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3.5">
            {mode === 'signup' && (
              <div className="space-y-1">
                <label className="block text-xs font-medium">Full Name</label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Alex Mercer"
                  className={`w-full rounded-lg border px-3 py-2 text-sm box-border focus:outline-none focus:border-[#1D4ED8] ${t.input}`}
                />
              </div>
            )}

            <div className="space-y-1">
              <label className="block text-xs font-medium">Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className={`w-full rounded-lg border px-3 py-2 text-sm box-border focus:outline-none focus:border-[#1D4ED8] ${t.input}`}
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-medium">Password</label>
              <div className="relative w-full">
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className={`w-full rounded-lg border pl-3 pr-10 py-2 text-sm box-border focus:outline-none focus:border-[#1D4ED8] ${t.input}`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((p) => !p)}
                  className={`absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-md ${t.muted}`}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {mode === 'sig
