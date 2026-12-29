// Public storefront — owner-approved animated model (2026-12-27), applied
// literally: cinematic dark/gold, borderless full-screen Hero showcasing
// each program with its real screenshot + features, autoplay showcase with
// progress tabs, living background (particles/orbs/beams), marquee, trust
// band, filterable catalog, animated steps, FAQ, help band, legal footer.
// Data is the live public catalog only (/api/storefront/programs+settings);
// prices/features are never hardcoded. Guests browse with NO account;
// trial CTAs carry the chosen program into the platform gate.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Smartphone, ShoppingCart, Wrench, Stethoscope, Sofa, Shirt, BookOpen, MonitorSmartphone, Gamepad2,
  Check, ChevronLeft, ChevronRight, Pause, Play, MessageCircle, Phone, Download, KeyRound,
  ShieldCheck, CreditCard, Lock, RefreshCw, Headphones, BadgeCheck, Plus, Sparkles, Star,
} from 'lucide-react';
import type { Language, LicenseTier, MyProgramLicense, StoreProgram, StorefrontPublicSettings } from '../../types';
import { t } from '../../lib/i18n';
import { api, setAuthCredentials } from '../../lib/api';
import './StorefrontView.css';

interface Props {
  lang: Language;
  onEnterPlatform: (programId?: string) => void;
  onToast: (msg: string) => void;
}

const AUTOPLAY_MS = 6800;
const EXIT_MS = 310;
const fmtDzd = (n: number) => Math.round(Number(n || 0)).toLocaleString('en-US');

// Real program screenshots shipped in public/store-shots/<file>.webp.
// Only programs with a safe real screenshot map here; the rest render an
// honest drawn panel, never a fake shot.
const SHOTS: Record<string, string> = {
  phonepro: '/store-shots/phonepro.webp',
  smartstore: '/store-shots/smartstore.webp',
  quincaillerie: '/store-shots/quincaillerie.webp',
  clinicpro: '/store-shots/clinicpro.webp',
  librairie: '/store-shots/librairie.webp',
};
const ACCENTS: Record<string, string> = {
  phonepro: '#d4af37',
  smartstore: '#3ecf8e',
  quincaillerie: '#e8933c',
  clinicpro: '#4cc3c7',
  electro: '#b18cff',
  electromeuble: '#b18cff',
  fashion: '#ff7ab6',
  librairie: '#6ea8ff',
  gaming: '#8b5cf6',
};
const accentOf = (p: StoreProgram) => ACCENTS[p.id] || '#d4af37';

function ProgramIcon({ program, size = 26 }: { program: StoreProgram; size?: number }) {
  const props = { width: size, height: size };
  switch (program.icon || program.id) {
    case 'phone': case 'phonepro': return <Smartphone {...props} />;
    case 'cart': case 'smartstore': return <ShoppingCart {...props} />;
    case 'wrench': case 'quincaillerie': return <Wrench {...props} />;
    case 'clinic': case 'clinicpro': return <Stethoscope {...props} />;
    case 'sofa': case 'electro': case 'electromeuble': return <Sofa {...props} />;
    case 'shirt': case 'fashion': return <Shirt {...props} />;
    case 'book': case 'librairie': return <BookOpen {...props} />;
    case 'gamepad': case 'gaming': return <Gamepad2 {...props} />;
    default: return <MonitorSmartphone {...props} />;
  }
}

function useReducedMotion() {
  const [reduced, setReduced] = useState(() =>
    typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = () => setReduced(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);
  return reduced;
}

function useCountUp(value: number, resetKey: string, reduced: boolean) {
  const [shown, setShown] = useState(reduced ? value : 0);
  useEffect(() => {
    if (reduced) { setShown(value); return; }
    let raf = 0;
    const t0 = performance.now();
    const tick = (now: number) => {
      const p = Math.min(1, (now - t0) / 1100);
      setShown(Math.round(value * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, resetKey, reduced]);
  return shown;
}

/** Scroll-reveal wrapper: rises once when it enters the viewport. */
function Reveal({ children, className = '', delay = 0, variant = '' }: {
  children: React.ReactNode; className?: string; delay?: number; variant?: string;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) => { if (entries[0].isIntersecting) { setInView(true); io.disconnect(); } },
      { threshold: 0.14, rootMargin: '0px 0px -6% 0px' },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <div ref={ref} className={`sf-reveal ${variant} ${inView ? 'is-in' : ''} ${className}`}
      style={{ '--d': `${delay}s` } as React.CSSProperties}>
      {children}
    </div>
  );
}

/** Connected-particle canvas; color lerps toward the active program accent. */
function Particles({ accent, reduced }: { accent: string; reduced: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const accentRef = useRef(accent);
  accentRef.current = accent;

  useEffect(() => {
    if (reduced) return;
    // Phone smoothness: no particle canvas at all on small screens
    // (owner field verdict); desktop keeps the living background.
    if (window.matchMedia('(max-width: 920px)').matches) return;
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    let raf = 0;
    let running = true;
    let visible = true;
    let pts: { x: number; y: number; vx: number; vy: number; r: number }[] = [];
    let color = [212, 175, 55];
    const hexToRgb = (hex: string) => {
      const n = parseInt(hex.replace('#', ''), 16);
      return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    };
    const w0Mobile = (el: HTMLElement) => el.clientWidth < 720;
    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const mobile = w0Mobile(parent);
      const dpr = mobile ? 1 : Math.min(1.25, window.devicePixelRatio || 1);
      const w = parent.clientWidth;
      const h = parent.clientHeight;
      canvas.width = w * dpr;
      canvas.height = h * dpr;
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const count = mobile
        ? Math.max(14, Math.min(22, Math.round((w * h) / 42000)))
        : Math.max(34, Math.min(72, Math.round((w * h) / 30000)));
      pts = Array.from({ length: count }, () => ({
        x: Math.random() * w, y: Math.random() * h,
        vx: (Math.random() - 0.5) * 0.32, vy: (Math.random() - 0.5) * 0.32,
        r: 0.7 + Math.random() * 1.9,
      }));
    };
    let resizeTimer = 0;
    const onResize = () => { window.clearTimeout(resizeTimer); resizeTimer = window.setTimeout(resize, 180); };
    const io = new IntersectionObserver((e) => { visible = e[0].isIntersecting; }, { threshold: 0.05 });
    io.observe(canvas);
    let lastDraw = 0;
    const draw = (now: number) => {
      raf = requestAnimationFrame(draw);
      if (!running || !visible || document.hidden) return;
      // Phone budget: cap the canvas at ~30fps; motion stays, cost halves.
      if (canvas.clientWidth < 720 && now - lastDraw < 33) return;
      lastDraw = now;
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      const target = hexToRgb(accentRef.current);
      color = color.map((c, i) => c + (target[i] - c) * 0.045);
      const [r, g, b] = color.map(Math.round);
      ctx.clearRect(0, 0, w, h);
      for (const p of pts) {
        p.x += p.vx; p.y += p.vy;
        if (p.x < -4) p.x = w + 4; if (p.x > w + 4) p.x = -4;
        if (p.y < -4) p.y = h + 4; if (p.y > h + 4) p.y = -4;
      }
      for (let i = 0; i < pts.length; i++) {
        for (let j = i + 1; j < pts.length; j++) {
          const dx = pts[i].x - pts[j].x;
          const dy = pts[i].y - pts[j].y;
          const d2 = dx * dx + dy * dy;
          if (d2 < 110 * 110) {
            const a = 0.13 * (1 - d2 / 12100);
            ctx.strokeStyle = `rgba(${r},${g},${b},${a.toFixed(3)})`;
            ctx.lineWidth = 1;
            ctx.beginPath(); ctx.moveTo(pts[i].x, pts[i].y); ctx.lineTo(pts[j].x, pts[j].y); ctx.stroke();
          }
        }
      }
      ctx.fillStyle = `rgba(${r},${g},${b},0.75)`;
      for (const p of pts) { ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill(); }
    };
    resize();
    raf = requestAnimationFrame(draw);
    window.addEventListener('resize', onResize);
    return () => {
      running = false;
      cancelAnimationFrame(raf);
      io.disconnect();
      window.removeEventListener('resize', onResize);
      window.clearTimeout(resizeTimer);
    };
  }, [reduced]);

  if (reduced) return null;
  return <canvas ref={canvasRef} className="sf-particles" aria-hidden="true" />;
}

function FaqItem({ q, a, open, onToggle }: { q: string; a: string; open: boolean; onToggle: () => void }) {
  const bodyRef = useRef<HTMLDivElement | null>(null);
  const [height, setHeight] = useState(0);
  useEffect(() => {
    setHeight(open ? (bodyRef.current?.scrollHeight || 0) : 0);
  }, [open]);
  return (
    <div className={`sf-faq-item ${open ? 'is-open' : ''}`}>
      <button type="button" className="sf-faq-q" onClick={onToggle} aria-expanded={open}>
        <span>{q}</span>
        <span className="sf-faq-plus"><Plus className="w-4 h-4" /></span>
      </button>
      <div className="sf-faq-a" style={{ height, opacity: open ? 1 : 0 }}>
        <div ref={bodyRef} className="px-[22px] pb-5 text-[14.5px] leading-[1.95]" style={{ color: 'var(--sf-muted)' }}>{a}</div>
      </div>
    </div>
  );
}

export function StorefrontView({ lang, onEnterPlatform: _onEnterPlatform, onToast }: Props) {
  void _onEnterPlatform; // customer flow stays on the storefront (2026-12-28)
  const tr = useCallback((ar: string, en: string, fr: string) => t(lang, ar, en, fr), [lang]);
  const reduced = useReducedMotion();
  const [programs, setPrograms] = useState<StoreProgram[]>([]);
  const [trialDays, setTrialDays] = useState(7);
  const [settings, setSettings] = useState<StorefrontPublicSettings | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [activeIdx, setActiveIdx] = useState(0);
  const [leaving, setLeaving] = useState(false);
  const [manualPause, setManualPause] = useState(false);
  const [hoverPause, setHoverPause] = useState(false);
  const [focusPause, setFocusPause] = useState(false);
  const [heroVisible, setHeroVisible] = useState(true);
  const [progress, setProgress] = useState(0);
  const [shotOk, setShotOk] = useState<Record<string, boolean>>({});
  const [category, setCategory] = useState('');
  const [faqOpen, setFaqOpen] = useState<number | null>(0);
  const [scrolled, setScrolled] = useState(false);
  const [scrollPct, setScrollPct] = useState(0);
  const [stepsIn, setStepsIn] = useState(false);
  // Customer account ON the storefront (2026-12-28 fix): register/login,
  // trial start and gated download all use allowlisted storefront APIs, so
  // a customer never needs the control plane (cloud.*) to install.
  const [accountOpen, setAccountOpen] = useState(false);
  const [authMode, setAuthMode] = useState<'register' | 'login'>('register');
  const [signedIn, setSignedIn] = useState(false);
  const [myLicenses, setMyLicenses] = useState<MyProgramLicense[]>([]);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState('');
  const [pendingProgram, setPendingProgram] = useState<StoreProgram | null>(null);
  const [busyProgram, setBusyProgram] = useState('');
  const [buyBusy, setBuyBusy] = useState('');
  const [tierChoice, setTierChoice] = useState<Record<string, LicenseTier>>({});
  const [upgradeFor, setUpgradeFor] = useState<MyProgramLicense | null>(null);
  const [form, setForm] = useState({ orgNameAr: '', fullName: '', email: '', password: '' });
  // Personal-installer flow (2026-12-28): consent modal first, then
  // Google/WhatsApp account, then a small installer minted in the
  // customer's name that installs + signs in with one click.
  const [consentProgram, setConsentProgram] = useState<StoreProgram | null>(null);
  const [installDone, setInstallDone] = useState<{
    program: StoreProgram; url: string; fileName: string; sizeBytes: number;
    sha256: string; customerName: string; expiresAt: string;
  } | null>(null);
  const [authCfg, setAuthCfg] = useState<{ google: boolean; whatsapp: boolean } | null>(null);
  const [emailOpen, setEmailOpen] = useState(false);
  const [waStep, setWaStep] = useState<'phone' | 'code'>('phone');
  const [wa, setWa] = useState({ phone: '', code: '', fullName: '', orgNameAr: '' });
  const [waBusy, setWaBusy] = useState(false);
  const [waError, setWaError] = useState('');
  const [waNeedsProfile, setWaNeedsProfile] = useState(false);
  // Program awaiting completion after the Google redirect returns; set
  // from the URL fragment / sessionStorage, consumed once programs load.
  const [returnProgram, setReturnProgram] = useState<{ id: string; consented: boolean } | null>(null);

  const heroRef = useRef<HTMLElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const watermarkRef = useRef<HTMLDivElement | null>(null);
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const stepsRef = useRef<HTMLDivElement | null>(null);
  const leavingRef = useRef(false);
  const queuedRef = useRef<number | null>(null);
  const exitTimerRef = useRef(0);
  const elapsedRef = useRef(0);
  const lastProgressRef = useRef(0);
  const touchXRef = useRef<number | null>(null);
  const scrollPctRef = useRef(0);
  const scrolledRef = useRef(false);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const [progRes, setRes] = await Promise.all([
          api.getStorefrontPrograms(),
          api.getStorefrontSettings().catch(() => null),
        ]);
        if (!alive) return;
        setPrograms(progRes.programs || []);
        setTrialDays(progRes.trialDays || 7);
        if (setRes) setSettings(setRes.settings);
      } catch {
        if (alive) setLoadError(true);
      }
    })();
    return () => { alive = false; };
  }, []);

  const active = programs[activeIdx] || programs[0];
  const accent = active ? accentOf(active) : '#d4af37';
  const shownPrice = useCountUp(active?.priceDzd || 0, active?.id || '', reduced);
  const categories = useMemo(() => [...new Set(programs.map((p) => p.category).filter(Boolean))], [programs]);
  const filtered = useMemo(
    () => (category ? programs.filter((p) => p.category === category) : programs),
    [programs, category],
  );

  const name = (p: StoreProgram) => (lang === 'ar' ? p.nameAr : p.name);
  const desc = (p: StoreProgram) => (lang === 'ar' ? p.descAr : p.descEn);
  const feats = (p: StoreProgram) => (lang === 'ar' ? p.featsAr : p.featsEn) || [];
  const activity = (p: StoreProgram) => (lang === 'ar' ? p.activityAr : p.activityEn) || p.category;

  const switchTo = useCallback((idx: number) => {
    if (!programs.length) return;
    const next = ((idx % programs.length) + programs.length) % programs.length;
    elapsedRef.current = 0;
    setProgress(0);
    if (next === activeIdx) return;
    if (leavingRef.current) { queuedRef.current = next; return; }
    if (reduced) { setActiveIdx(next); return; }
    leavingRef.current = true;
    setLeaving(true);
    exitTimerRef.current = window.setTimeout(() => {
      leavingRef.current = false;
      setLeaving(false);
      setActiveIdx(next);
      const queued = queuedRef.current;
      queuedRef.current = null;
      if (queued !== null && queued !== next) {
        window.setTimeout(() => switchTo(queued), 60);
      }
    }, EXIT_MS);
  }, [programs.length, activeIdx, reduced]);

  useEffect(() => () => window.clearTimeout(exitTimerRef.current), []);

  // Autoplay: rAF-driven so pause reasons freeze progress exactly.
  const paused = reduced || manualPause || hoverPause || focusPause || !heroVisible || leaving;
  useEffect(() => {
    if (programs.length < 2) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      const dt = now - last;
      last = now;
      if (paused || document.hidden) return;
      elapsedRef.current += dt;
      // Progress bar updates at ~10fps: a setState per frame re-renders the
      // whole storefront 60x/s and is the main phone jank source.
      if (now - lastProgressRef.current > 100) {
        lastProgressRef.current = now;
        setProgress(Math.min(1, elapsedRef.current / AUTOPLAY_MS));
      }
      if (elapsedRef.current >= AUTOPLAY_MS) {
        elapsedRef.current = 0;
        setProgress(0);
        switchTo(activeIdx + 1);
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [programs.length, paused, activeIdx, switchTo]);

  // Hero visibility (autoplay + particles pause off-screen).
  useEffect(() => {
    const el = heroRef.current;
    if (!el) return;
    const io = new IntersectionObserver((e) => setHeroVisible(e[0].intersectionRatio > 0.12), { threshold: [0, 0.12, 0.5] });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // Scroll progress + glass header.
  useEffect(() => {
    let raf = 0;
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const max = document.documentElement.scrollHeight - window.innerHeight;
        const pct = max > 0 ? Math.min(1, window.scrollY / max) : 0;
        if (Math.abs(pct - scrollPctRef.current) > 0.004) {
          scrollPctRef.current = pct;
          setScrollPct(pct);
        }
        const heroH = heroRef.current?.clientHeight || window.innerHeight;
        const isScrolled = window.scrollY > heroH - 110;
        if (isScrolled !== scrolledRef.current) {
          scrolledRef.current = isScrolled;
          setScrolled(isScrolled);
        }
      });
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => { window.removeEventListener('scroll', onScroll); cancelAnimationFrame(raf); };
  }, []);

  // Steps line draw trigger.
  useEffect(() => {
    const el = stepsRef.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (e) => { if (e[0].isIntersecting) { setStepsIn(true); io.disconnect(); } },
      { threshold: 0.3 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [programs.length]);

  // 3D tilt following the pointer across the Hero (fine pointers only).
  const onHeroPointer = (e: React.PointerEvent) => {
    if (reduced || e.pointerType !== 'mouse' || !heroRef.current) return;
    const rect = heroRef.current.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
    const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    const dirSign = lang === 'ar' ? 1 : -1;
    if (panelRef.current) {
      panelRef.current.style.transition = 'transform 0.18s ease-out';
      panelRef.current.style.transform =
        `rotateY(${(-nx * 7 * dirSign).toFixed(2)}deg) rotateX(${(ny * 5).toFixed(2)}deg) translate(${(-nx * 10).toFixed(1)}px, ${(-ny * 8).toFixed(1)}px)`;
    }
    if (watermarkRef.current) {
      watermarkRef.current.style.translate = `${(nx * 22).toFixed(1)}px 0`;
    }
  };
  const onHeroLeave = () => {
    setHoverPause(false);
    if (panelRef.current) {
      panelRef.current.style.transition = 'transform 0.7s cubic-bezier(0.22,1,0.36,1)';
      panelRef.current.style.transform = 'rotateY(0deg) rotateX(0deg) translate(0,0)';
    }
    if (watermarkRef.current) watermarkRef.current.style.translate = '0 0';
  };

  const onTabsKey = (e: React.KeyboardEvent) => {
    if (!programs.length) return;
    const rtl = lang === 'ar';
    let next: number | null = null;
    if (e.key === 'ArrowRight') next = activeIdx + (rtl ? -1 : 1);
    else if (e.key === 'ArrowLeft') next = activeIdx + (rtl ? 1 : -1);
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = programs.length - 1;
    if (next === null) return;
    e.preventDefault();
    const wrapped = ((next % programs.length) + programs.length) % programs.length;
    switchTo(wrapped);
    tabRefs.current[wrapped]?.focus();
  };

  const waLink = (text: string) =>
    settings?.whatsappIntl ? `https://wa.me/${settings.whatsappIntl}?text=${encodeURIComponent(text)}` : null;
  const refreshLicenses = useCallback(async () => {
    try {
      const r = await api.getMyLicenses();
      setMyLicenses(r.licenses || []);
      setSignedIn(true);
      return r.licenses || [];
    } catch {
      setSignedIn(false);
      setMyLicenses([]);
      return [];
    }
  }, []);

  useEffect(() => {
    let hasToken = false;
    try { hasToken = Boolean(localStorage.getItem('bizflow_vip_token')); } catch { /* storage unavailable */ }
    if (hasToken) void refreshLicenses();
  }, [refreshLicenses]);

  // ── Personal installer flow (2026-12-28) ─────────────────────────────
  // Trial/download press → consent modal → (account if needed) → server
  // mints a small installer in the customer's name → native download →
  // run instructions + SHA-256 fingerprint. Android/WhatsApp programs
  // without an installer keep the previous behaviour untouched.
  const noInstallerToast = useCallback((p: StoreProgram) => {
    onToast(tr(`${p.name} تطبيق أندرويد/خدمة — تواصل معنا على واتساب للتفعيل`, `${p.name} is an Android/service app — contact us on WhatsApp`, `${p.name} est une application Android/service`));
  }, [onToast, tr]);

  const triggerNativeDownload = (url: string, fileName: string) => {
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  const personalInstall = useCallback(async (p: StoreProgram) => {
    if (!p.installerAvailable) { noInstallerToast(p); return; }
    setBusyProgram(p.id);
    try {
      let minted;
      try {
        minted = await api.requestPersonalInstaller(p.id);
      } catch (err) {
        if ((err as { code?: string })?.code !== 'license_required') throw err;
        // No license yet: start the free trial, then mint again.
        try {
          await api.startProgramTrial(p.id);
          onToast(tr(`بدأت تجربتك المجانية ${trialDays} يومًا لـ${p.name}`, `Your ${trialDays}-day free trial of ${p.name} started`, `Essai gratuit de ${p.name} démarré`));
        } catch (trialErr) {
          const code = (trialErr as { code?: string })?.code;
          const msg = trialErr instanceof Error ? trialErr.message : '';
          if (code === 'trial_already_used') { onToast(msg); return; }
          if (code !== 'trial_exists') {
            onToast(msg || tr('تعذّر بدء التجربة', 'Could not start the trial', "Impossible de démarrer l'essai"));
            return;
          }
          onToast(msg); // 409 trial_exists: trial already running, mint below.
        }
        minted = await api.requestPersonalInstaller(p.id);
      }
      triggerNativeDownload(minted.url, minted.fileName);
      setInstallDone({ program: p, ...minted });
      void refreshLicenses();
    } catch (err) {
      onToast(err instanceof Error ? err.message : tr('تعذّر تجهيز المثبت الشخصي', 'Could not prepare your personal installer', "Impossible de préparer l'installeur"));
    } finally {
      setBusyProgram('');
    }
  }, [noInstallerToast, onToast, refreshLicenses, tr, trialDays]);

  // Trial → annual activation (2026-12-29): the buy path lives in the
  // customer's storefront account, never only in the developer console.
  // Chargily checkout when configured; until the owner's Chargily account
  // is live the gateway answers 503 and we fall back to the manual path:
  // a prefilled sales-WhatsApp message identifying program, price and
  // licence, which the owner activates from HQ (issueManualLicense
  // converts the trial in place — same licence, same local key, so the
  // installed program picks the extension up on its next online open,
  // no reinstall).
  const manualActivationLink = useCallback((l: MyProgramLicense, prog?: StoreProgram, tier: LicenseTier = 'base') => {
    const name = prog?.name || l.programName || l.programId;
    const tierPrice = prog?.tiers?.[tier]?.annualPriceDzd ?? prog?.priceDzd;
    const price = tierPrice ? `${fmtDzd(tierPrice)} دج` : '';
    const tierAr = tier === 'premium' ? 'المميزة' : 'الأساسية';
    const tierEn = tier === 'premium' ? 'Premium' : 'Base';
    const text = tr(
      `مرحبًا، جرّبت ${name} وأريد تفعيل النسخة السنوية ${tierAr} (${price}/سنة) بالدفع اليدوي. ترخيصي: ${l.id}${l.userEmail ? ` — حسابي: ${l.userEmail}` : ''}`,
      `Hello, I trialled ${name} and want to activate the annual ${tierEn} licence (${price}/year) with manual payment. My licence: ${l.id}${l.userEmail ? ` — account: ${l.userEmail}` : ''}`,
      `Bonjour, j'ai essayé ${name} et je veux activer la licence annuelle ${tierEn} (${price}/an) en paiement manuel. Ma licence : ${l.id}${l.userEmail ? ` — compte : ${l.userEmail}` : ''}`,
    );
    return waLink(text);
  }, [settings, tr]);

  const buyAnnual = useCallback(async (l: MyProgramLicense, prog?: StoreProgram, tier: LicenseTier = 'base') => {
    setBuyBusy(l.id);
    try {
      const res = await api.purchaseProgram(l.programId, 12, tier);
      if (res.status === 'paid') {
        onToast(tr('تم تفعيل النسخة السنوية — افتح برنامجك متصلًا بالإنترنت ليصله التمديد بلا إعادة تسطيب', 'Annual licence activated — open your program online and the extension reaches it, no reinstall', 'Licence annuelle activée — ouvrez le programme en ligne, sans réinstallation'));
        await refreshLicenses();
      } else if (res.checkoutUrl) {
        window.location.href = res.checkoutUrl;
      } else {
        onToast(tr('جارٍ تأكيد الدفع — سيُفعَّل ترخيصك السنوي فور التأكيد', 'Confirming payment — your annual licence activates on confirmation', 'Confirmation en cours — activation dès confirmation'));
      }
    } catch (err) {
      const e = err as { code?: string; status?: number };
      if (e?.status === 503 || e?.code === 'chargily_not_configured') {
        // Chargily not live yet (owner account pending): manual path now.
        const link = manualActivationLink(l, prog, tier);
        onToast(tr('الدفع الإلكتروني يُفعَّل قريبًا — أكمل التفعيل السنوي يدويًا عبر واتساب المبيعات', 'Online payment is coming soon — complete annual activation manually via sales WhatsApp', 'Paiement en ligne bientôt — activation manuelle via WhatsApp'));
        if (link) window.open(link, '_blank', 'noopener');
      } else {
        onToast(err instanceof Error ? err.message : tr('تعذّر بدء الشراء — جرّب التفعيل اليدوي عبر واتساب', 'Could not start purchase — try manual WhatsApp activation', "Échec de l'achat — essayez l'activation manuelle"));
      }
    } finally {
      setBuyBusy('');
    }
  }, [manualActivationLink, onToast, refreshLicenses, tr]);

  // Pro-rata Premium upgrade (owner decision 2026-12-29): locked-but-visible
  // features; upgrade pays only the remaining-span difference, end unchanged.
  const manualUpgradeLink = useCallback((l: MyProgramLicense, prog?: StoreProgram) => {
    const q = l.upgradeQuote; if (!q) return null;
    const name = prog?.name || l.programName || l.programId;
    const amount = q.amountDzd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    return waLink(tr(
      `مرحبًا، عندي ${name} بالنسخة الأساسية وأريد الترقية إلى المميزة (Premium) بفرق السعر التناسبي: ${amount} دج عن ${q.remainingDays} يومًا متبقيًا حتى ${q.endsAt.slice(0, 10)}، بالدفع اليدوي. ترخيصي: ${l.id}${l.userEmail ? ` — حسابي: ${l.userEmail}` : ''}`,
      `Hello, I have ${name} Base and want the pro-rata Premium upgrade: ${amount} DZD for ${q.remainingDays} remaining days until ${q.endsAt.slice(0, 10)}, manual payment. Licence: ${l.id}`,
      `Bonjour, upgrade Premium prorata ${name} : ${amount} DA, licence ${l.id}`,
    ));
  }, [settings, tr]);
  const buyUpgrade = useCallback(async (l: MyProgramLicense, prog?: StoreProgram) => {
    setBuyBusy(l.id);
    try {
      const res = await api.purchaseProgram(l.programId, 12, 'premium', true);
      if (res.status === 'paid') {
        onToast(tr('رُقّي ترخيصك إلى المميزة — نفس تاريخ الانتهاء، والمزايا فُتحت', 'Upgraded to Premium — same end date, features unlocked', 'Upgrade Premium activé'));
        setUpgradeFor(null); await refreshLicenses();
      } else if (res.checkoutUrl) { window.location.href = res.checkoutUrl; }
    } catch (err) {
      const e = err as { code?: string; status?: number };
      if (e?.status === 503 || e?.code === 'chargily_not_configured') {
        const link = manualUpgradeLink(l, prog);
        onToast(tr('الدفع الإلكتروني يُفعَّل قريبًا — أكمل الترقية يدويًا عبر واتساب المبيعات', 'Online payment soon — complete the upgrade manually via sales WhatsApp', 'Paiement en ligne bientôt — upgrade manuel WhatsApp'));
        if (link) window.open(link, '_blank', 'noopener');
      } else onToast(err instanceof Error ? err.message : tr('تعذّرت الترقية', 'Upgrade failed', 'Échec upgrade'));
    } finally { setBuyBusy(''); }
  }, [manualUpgradeLink, onToast, refreshLicenses, tr]);

  // After any successful sign-in (email / WhatsApp / Google return) the
  // consented pending program completes immediately.
  const completePending = useCallback((pending: StoreProgram | null) => {
    if (pending) void personalInstall(pending);
  }, [personalInstall]);

  const enterWith = (p?: StoreProgram) => {
    if (!p) {
      if (signedIn) { void refreshLicenses(); setAccountOpen(true); }
      else { setAuthMode('register'); setAccountOpen(true); }
      return;
    }
    if (!p.installerAvailable) {
      // No installer (Android/WhatsApp service): previous behaviour.
      if (!signedIn) {
        setPendingProgram(p);
        setAuthMode('register');
        setAccountOpen(true);
        return;
      }
      noInstallerToast(p);
      return;
    }
    setConsentProgram(p);
  };

  const confirmConsent = () => {
    const p = consentProgram;
    if (!p) return;
    setConsentProgram(null);
    if (!signedIn) {
      setPendingProgram(p);
      setAuthMode('register');
      setAccountOpen(true);
      return;
    }
    void personalInstall(p);
  };

  const closeAccount = () => {
    setAccountOpen(false);
    setPendingProgram(null);
    setWaError('');
    setAuthError('');
  };

  const submitAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthBusy(true);
    setAuthError('');
    try {
      const res = authMode === 'register'
        ? await api.registerTenant({
            orgNameAr: form.orgNameAr.trim(),
            fullName: form.fullName.trim(),
            email: form.email.trim(),
            password: form.password,
            industry: 'business',
            paymentProvider: 'chargily',
          })
        : await api.login(form.email.trim(), form.password);
      setAuthCredentials(res.token, res.tenant.id);
      setSignedIn(true);
      await refreshLicenses();
      onToast(authMode === 'register'
        ? tr('تم فتح حسابك بنجاح — مرحبًا بك', 'Your account is ready — welcome', 'Votre compte est prêt — bienvenue')
        : tr('تم تسجيل الدخول', 'Signed in', 'Connecté'));
      const pending = pendingProgram;
      setPendingProgram(null);
      setAccountOpen(false);
      completePending(pending);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : tr('تعذّر إتمام العملية', 'Something went wrong', 'Une erreur est survenue'));
    } finally {
      setAuthBusy(false);
    }
  };

  const signOut = () => {
    setAuthCredentials(null, null);
    setSignedIn(false);
    setMyLicenses([]);
    setAccountOpen(false);
    setPendingProgram(null);
    onToast(tr('تم تسجيل الخروج', 'Signed out', 'Déconnecté'));
  };

  // Which sign-in providers the server actually has configured; an
  // unconfigured one renders disabled with an honest «يُفعّل قريبًا».
  useEffect(() => {
    let alive = true;
    api.authConfig()
      .then((r) => { if (alive) setAuthCfg({ google: Boolean(r.google), whatsapp: Boolean(r.whatsapp) }); })
      .catch(() => { if (alive) setAuthCfg({ google: false, whatsapp: false }); });
    return () => { alive = false; };
  }, []);

  const PENDING_INSTALL_KEY = 'elgolea-pending-install';

  const startGoogle = () => {
    try {
      if (pendingProgram) {
        sessionStorage.setItem(PENDING_INSTALL_KEY, JSON.stringify({ programId: pendingProgram.id, consented: true }));
      } else {
        sessionStorage.removeItem(PENDING_INSTALL_KEY);
      }
    } catch { /* storage unavailable */ }
    const q = pendingProgram ? `?programId=${encodeURIComponent(pendingProgram.id)}` : '';
    window.location.href = `/api/storefront/auth/google/start${q}`;
  };

  // Google return: /#authToken=..&tenantId=..&programId=.. (or authError).
  // Save the session, scrub the fragment from the URL, then resume the
  // pending program (consent was given before the redirect).
  useEffect(() => {
    const hash = window.location.hash.replace(/^#/, '');
    if (!hash.includes('authToken=') && !hash.includes('authError=')) return;
    const params = new URLSearchParams(hash);
    const authError = params.get('authError');
    const authToken = params.get('authToken');
    const tenantId = params.get('tenantId');
    const fragmentProgramId = params.get('programId');
    window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}`);
    let stored: { programId?: string; consented?: boolean } | null = null;
    try {
      const raw = sessionStorage.getItem(PENDING_INSTALL_KEY);
      if (raw) stored = JSON.parse(raw) as { programId?: string; consented?: boolean };
      sessionStorage.removeItem(PENDING_INSTALL_KEY);
    } catch { /* storage unavailable */ }
    if (authError || !authToken) {
      onToast(tr('تعذّر الدخول عبر Google — جرّب واتساب أو البريد', 'Google sign-in failed — try WhatsApp or email', 'Échec Google — essayez WhatsApp ou e-mail'));
      return;
    }
    setAuthCredentials(authToken, tenantId);
    setSignedIn(true);
    void refreshLicenses();
    onToast(tr('تم تسجيل الدخول عبر Google — مرحبًا بك', 'Signed in with Google — welcome', 'Connecté avec Google — bienvenue'));
    const targetId = stored?.programId || fragmentProgramId;
    if (targetId) setReturnProgram({ id: targetId, consented: Boolean(stored?.consented) });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Resume the Google-return program once the catalog has loaded.
  useEffect(() => {
    if (!returnProgram || !programs.length) return;
    const prog = programs.find((x) => x.id === returnProgram.id);
    setReturnProgram(null);
    if (!prog) return;
    if (returnProgram.consented) void personalInstall(prog);
    else setConsentProgram(prog);
  }, [returnProgram, programs, personalInstall]);

  const waRequestCode = async () => {
    const phone = wa.phone.replace(/[\s-]/g, '');
    if (phone.replace(/\D/g, '').length < 9) {
      setWaError(tr('أدخل رقم هاتف صحيحًا فيه واتساب', 'Enter a valid WhatsApp phone number', 'Numéro WhatsApp invalide'));
      return;
    }
    setWaBusy(true);
    setWaError('');
    try {
      await api.whatsappRequest(phone);
      setWa((w) => ({ ...w, phone, code: '' }));
      setWaStep('code');
      onToast(tr('أُرسل رمز من 6 خانات إلى واتسابك', 'A 6-digit code was sent to your WhatsApp', 'Code à 6 chiffres envoyé sur WhatsApp'));
    } catch (err) {
      setWaError(err instanceof Error ? err.message : tr('تعذّر إرسال الرمز', 'Could not send the code', "Impossible d'envoyer le code"));
    } finally {
      setWaBusy(false);
    }
  };

  const waVerifyCode = async () => {
    const code = wa.code.replace(/\D/g, '');
    if (code.length !== 6) {
      setWaError(tr('أدخل الرمز المكوّن من 6 خانات', 'Enter the 6-digit code', 'Entrez le code à 6 chiffres'));
      return;
    }
    if (waNeedsProfile && (!wa.fullName.trim() || !wa.orgNameAr.trim())) {
      setWaError(tr('أول مرة: أدخل اسمك واسم المحل لإتمام فتح الحساب', 'First time: enter your name and shop name', 'Première fois : nom et commerce requis'));
      return;
    }
    setWaBusy(true);
    setWaError('');
    try {
      const res = await api.whatsappVerify({
        phone: wa.phone,
        code,
        ...(wa.fullName.trim() ? { fullName: wa.fullName.trim() } : {}),
        ...(wa.orgNameAr.trim() ? { orgNameAr: wa.orgNameAr.trim() } : {}),
      });
      setAuthCredentials(res.token, res.tenant.id);
      setSignedIn(true);
      await refreshLicenses();
      onToast(tr('تم تسجيل الدخول عبر واتساب — مرحبًا بك', 'Signed in with WhatsApp — welcome', 'Connecté avec WhatsApp — bienvenue'));
      const pending = pendingProgram;
      setPendingProgram(null);
      setAccountOpen(false);
      setWaStep('phone');
      setWa({ phone: '', code: '', fullName: '', orgNameAr: '' });
      setWaNeedsProfile(false);
      completePending(pending);
    } catch (err) {
      const code2 = (err as { code?: string })?.code || '';
      if (/profile|name|org|register/i.test(code2)) {
        // First sign-in for this number: the account needs a name + shop.
        setWaNeedsProfile(true);
        setWaError(tr('أول مرة بهذا الرقم: أدخل اسمك واسم المحل ثم أكّد', 'First time with this number: add your name and shop, then confirm', 'Première fois : ajoutez nom et commerce'));
      } else {
        setWaError(err instanceof Error ? err.message : tr('تعذّر التحقق من الرمز', 'Could not verify the code', 'Vérification impossible'));
      }
    } finally {
      setWaBusy(false);
    }
  };
  const shotOf = (p: StoreProgram) => (SHOTS[p.id] && shotOk[p.id] !== false ? SHOTS[p.id] : null);

  // Preload + async-decode only the NEXT program's screenshot so the
  // autoplay swap never blocks a frame on image decode.
  useEffect(() => {
    if (programs.length < 2) return;
    const next = programs[(activeIdx + 1) % programs.length];
    const src = next && SHOTS[next.id];
    if (!src) return;
    const img = new Image();
    img.decoding = 'async';
    img.src = src;
    img.decode?.().catch(() => {});
  }, [programs, activeIdx]);

  const trustItems = [
    { icon: <BadgeCheck className="w-6 h-6" />, title: tr('ترخيص رسمي باسمك', 'Official license in your name', 'Licence officielle à votre nom'), body: tr('ترخيصك مسجل في حسابك ويرتبط بجهازك، تجدده وتنقله من نفس الحساب.', 'Your license lives in your account, bound to your device, renewable and transferable.', 'Votre licence est dans votre compte, liée à votre appareil.') },
    { icon: <CreditCard className="w-6 h-6" />, title: tr('دفع جزائري آمن', 'Secure Algerian payment', 'Paiement algérien sécurisé'), body: tr('CIB والذهبية عبر Chargily، أو الدفع اليدوي عند التسطيب.', 'CIB & Edahabia via Chargily, or manual payment on installation.', 'CIB et Edahabia via Chargily, ou paiement manuel.') },
    { icon: <RefreshCw className="w-6 h-6" />, title: tr('تحديثات مستمرة', 'Continuous updates', 'Mises à jour continues'), body: tr('برامج تتطور مع ملاحظات الزبائن، وإصدارات جديدة تصل حسابك.', 'Programs evolve with customer feedback; new versions reach your account.', 'Les programmes évoluent avec vos retours.') },
    { icon: <Headphones className="w-6 h-6" />, title: tr('دعم عربي قريب', 'Close Arabic support', 'Support arabe proche'), body: tr('دعم بالعربية والدارجة من فريق جزائري يفهم نشاطك.', 'Support in Arabic and Darija from an Algerian team that knows your trade.', 'Support en arabe et darija par une équipe algérienne.') },
  ];

  const steps = [
    { title: tr('نزّل وجرّب', 'Download & trial', 'Téléchargez & essayez'), body: tr(`تجربة مجانية ${trialDays} يومًا بكل الخصائص — بلا بطاقة بنكية وبلا التزام.`, `${trialDays}-day free trial with every feature — no card, no commitment.`, `Essai gratuit ${trialDays} jours, toutes fonctions — sans carte.`) },
    { title: tr('اشترِ وفعّل', 'Buy & activate', 'Achetez & activez'), body: tr('ادفع بـCIB أو الذهبية أو يدويًا، ويُفعَّل ترخيصك فورًا على جهازك.', 'Pay by CIB, Edahabia or manually; your license activates instantly on your device.', 'Payez par CIB, Edahabia ou manuellement ; activation immédiate.') },
    { title: tr('اعمل بأمان', 'Work safely', 'En sécurité'), body: tr('بياناتك تبقى عندك على جهازك، والبرنامج يعمل حتى دون اتصال.', 'Your data stays on your machine, and the program works even offline.', 'Vos données restent chez vous, même hors-ligne.') },
  ];

  const faqs = [
    { q: tr('هل التجربة مجانية فعلًا؟', 'Is the trial really free?', "L'essai est-il vraiment gratuit ?"), a: tr(`نعم — ${trialDays} يومًا كاملة بكل الخصائص، دون بطاقة بنكية ودون التزام. جرّب على جهازك الحقيقي وبياناتك تبقى عندك.`, `Yes — a full ${trialDays} days with every feature, no card and no commitment. Try on your real machine; your data stays yours.`, `Oui — ${trialDays} jours complets, sans carte ni engagement.`) },
    { q: tr('كيف أفعّل النسخة السنوية بعد التجربة؟', 'How do I activate the annual licence after the trial?', "Comment activer la licence annuelle après l'essai ?"), a: tr('من «حسابي وبرامجي» في هذا المتجر اضغط «فعّل النسخة السنوية»: الدفع اليدوي عبر واتساب المبيعات متاح الآن فيُفعَّل ترخيصك سنة كاملة فور الدفع، والدفع بـCIB أو الذهبية عبر Chargily يُفعَّل قريبًا. التمديد يصل برنامجك المسطّب عند فتحه متصلًا بالإنترنت — بلا إعادة تسطيب وبلا فقدان بيانات.', 'From "My account & programs" in this store press "Activate annual licence": manual payment via sales WhatsApp is available now and activates a full year on payment; CIB/Edahabia via Chargily is coming soon. The extension reaches your installed program when you open it online — no reinstall, no data loss.', "Depuis « Mon compte » dans cette boutique : paiement manuel via WhatsApp disponible maintenant, Chargily bientôt. Sans réinstallation ni perte de données.") },
    { q: tr('هل يعمل البرنامج دون إنترنت؟', 'Does the program work offline?', 'Le programme fonctionne-t-il hors-ligne ?'), a: tr('نعم. بعد التفعيل يعمل محليًا على جهازك بسماح دون اتصال، ويتجدد الترخيص عند عودة الاتصال — محلك لا يتوقف بسبب الشبكة.', 'Yes. After activation it runs locally with an offline grace period and renews when you reconnect — your shop never stops for the network.', 'Oui. Après activation, il fonctionne localement et se renouvelle à la reconnexion.') },
    { q: tr('هل بياناتي تبقى عندي؟', 'Does my data stay with me?', 'Mes données restent-elles chez moi ?'), a: tr('نعم، بيانات محلك على جهازك أنت. حسابك في المنصة يدير تراخيصك وأجهزتك فقط.', 'Yes — your shop data lives on your machine. Your platform account only manages licenses and devices.', 'Oui — vos données sont sur votre machine ; le compte gère licences et appareils.') },
  ];

  const cardSpotlight = (e: React.MouseEvent<HTMLElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty('--sf-mx', `${((e.clientX - rect.left) / rect.width) * 100}%`);
    e.currentTarget.style.setProperty('--sf-my', `${((e.clientY - rect.top) / rect.height) * 100}%`);
  };

  return (
    <div dir={lang === 'ar' ? 'rtl' : 'ltr'} className="sf-root min-h-screen"
      style={{ '--sf-accent': accent } as React.CSSProperties}>
      <div className="sf-scroll-progress" style={{ width: `${scrollPct * 100}%` }} aria-hidden="true" />

      {/* ── Floating header ── */}
      <header className={`sf-header ${scrolled ? 'is-scrolled' : ''}`}>
        <div className="sf-wrap sf-header-inner">
          <a href="#top" className="sf-brand flex items-center gap-3">
            <span className="sf-brand-mark">EG</span>
            <span className="leading-tight">
              <span className="block sf-display font-black text-[17px]" dir="ltr">EL GOLEA DEV</span>
              <span className="block text-[12px] font-bold" style={{ color: 'var(--sf-gold2)' }}>
                {tr('متجر البرامج الرسمي', 'Official Program Store', 'Boutique officielle')}
              </span>
            </span>
          </a>
          <nav className="sf-nav hidden md:flex items-center gap-8 mx-auto" aria-label={tr('تنقل المتجر', 'Store navigation', 'Navigation')}>
            <a className="sf-nav-link" href="#programs">{tr('البرامج', 'Programs', 'Programmes')}</a>
            <a className="sf-nav-link" href="#how">{tr('كيف يعمل', 'How it works', 'Comment ça marche')}</a>
            <a className="sf-nav-link" href="#faq">{tr('الأسئلة', 'FAQ', 'Questions')}</a>
            <a className="sf-nav-link" href="#support">{tr('الدعم', 'Support', 'Support')}</a>
          </nav>
          <div className="flex items-center gap-2.5 ms-auto md:ms-0">
            {waLink(tr('مرحبًا، أريد الاستفسار عن برامج EL GOLEA DEV', 'Hello, I would like to ask about EL GOLEA DEV programs', 'Bonjour, je souhaite des informations sur les programmes EL GOLEA DEV')) && (
              <a className="sf-btn sf-btn-wa !min-h-[46px] !px-4" target="_blank" rel="noreferrer"
                href={waLink(tr('مرحبًا، أريد الاستفسار عن برامج EL GOLEA DEV', 'Hello, I would like to ask about EL GOLEA DEV programs', 'Bonjour, je souhaite des informations sur les programmes EL GOLEA DEV')) || '#'}>
                <MessageCircle className="w-4 h-4" />
                <span className="sf-wa-label">{tr('واتساب المبيعات', 'Sales WhatsApp', 'Vente WhatsApp')}</span>
              </a>
            )}
            <button type="button" className="sf-btn sf-btn-ghost !min-h-[46px]" onClick={() => enterWith()}>
              {signedIn ? tr('حسابي وبرامجي', 'My account & programs', 'Mon compte') : tr('فتح حساب / دخول', 'Create account / Sign in', 'Créer un compte / Connexion')}
            </button>
          </div>
        </div>
      </header>

      {/* ── Cinematic full-screen Hero ── */}
      <section id="top" ref={heroRef} className={`sf-hero ${heroVisible ? '' : 'is-offscreen'}`}
        onPointerMove={onHeroPointer}
        onPointerEnter={() => setHoverPause(true)}
        onPointerLeave={onHeroLeave}
        onFocus={() => setFocusPause(true)}
        onBlur={() => setFocusPause(false)}>
        <div className="sf-hero-grid-bg" aria-hidden="true" />
        <div className="sf-orb sf-orb-a" aria-hidden="true" />
        <div className="sf-orb sf-orb-b" aria-hidden="true" />
        <div className="sf-orb sf-orb-c" aria-hidden="true" />
        <div className="sf-beam" aria-hidden="true" />
        <div className="sf-beam sf-beam-b" aria-hidden="true" />
        <Particles accent={accent} reduced={reduced} />
        <div className="sf-vignette" aria-hidden="true" />
        {active && (
          <div ref={watermarkRef} key={`wm-${active.id}`} dir="ltr" aria-hidden="true"
            className={`sf-watermark ${leaving ? 'is-leaving' : ''}`}>
            {active.name}
          </div>
        )}

        <div className="sf-showcase">
          <div className={`sf-info ${leaving ? 'is-leaving' : ''}`}>
            <span className="sf-trial-badge sf-rise" style={{ '--d': '0.02s' } as React.CSSProperties}>
              <span className="sf-pulse-dot" />
              {tr(`تجربة ${trialDays} يومًا — بلا بطاقة بنكية`, `${trialDays}-day trial — no bank card`, `Essai ${trialDays} jours — sans carte`)}
            </span>
            <h1 className="sf-h1 sf-rise" style={{ '--d': '0.1s' } as React.CSSProperties}>
              {lang === 'ar' ? (
                <>برامج عربية تدير <span className="sf-hl">محلك</span> من البيع إلى الحساب</>
              ) : tr('Arabic programs that run your shop, sale to ledger', 'Arabic programs that run your shop, sale to ledger', 'Des programmes arabes pour gérer votre commerce, de la vente au compte')}
            </h1>

            {active ? (
              <div key={active.id}>
                <div className="flex flex-wrap items-end gap-x-4 gap-y-2">
                  <h2 dir="ltr" className="sf-program-name sf-rise" style={{ '--d': '0.18s' } as React.CSSProperties}>{active.name}</h2>
                  <span className="sf-version-badge sf-rise" dir="ltr" style={{ '--d': '0.22s' } as React.CSSProperties}>v{active.version}</span>
                </div>
                <div className="sf-activity sf-rise" style={{ '--d': '0.26s' } as React.CSSProperties}>{activity(active)}</div>
                <p className="sf-desc sf-rise" style={{ '--d': '0.33s' } as React.CSSProperties}>{desc(active)}</p>
                <ul className="sf-feats">
                  {feats(active).slice(0, 4).map((f, i) => (
                    <li key={i} className="sf-feat sf-rise" style={{ '--d': `${0.4 + i * 0.08}s` } as React.CSSProperties}>
                      <Check className="w-[18px] h-[18px]" /> <span>{f}</span>
                    </li>
                  ))}
                </ul>
                <div className="sf-buy sf-rise" style={{ '--d': '0.74s' } as React.CSSProperties}>
                  <div>
                    <div className="flex items-baseline gap-2">
                      <span className="sf-price" dir="ltr">{fmtDzd(shownPrice)}</span>
                      <span className="sf-price-unit">{tr('دج / سنة', 'DZD / year', 'DA / an')}</span>
                    </div>
                    {active.tiers && (
                      <div className="sf-tier-prices" data-testid="hero-tier-prices">
                        <span>{tr('الأساسية', 'Base', 'Base')} <b dir="ltr">{fmtDzd(active.tiers.base.annualPriceDzd)}</b> {tr('دج/سنة', 'DZD/year', 'DA/an')}</span>
                        <span className="sf-tier-sep" aria-hidden="true">·</span>
                        <span>{tr('المميزة', 'Premium', 'Premium')} <b dir="ltr">{fmtDzd(active.tiers.premium.annualPriceDzd)}</b> {tr('دج/سنة', 'DZD/year', 'DA/an')}</span>
                      </div>
                    )}
                    <div className="sf-price-note">
                      {tr(`تجربة مجانية ${trialDays} يومًا قبل الشراء`, `${trialDays}-day free trial before buying`, `Essai gratuit ${trialDays} jours avant achat`)}
                      {active.sample && <span className="sf-sample-note"> · {tr('سعر تجريبي بانتظار الاعتماد النهائي', 'sample price pending final approval', 'prix indicatif')}</span>}
                    </div>
                  </div>
                  <button type="button" className="sf-btn sf-btn-gold !px-7 !py-4 !text-[15px]" onClick={() => enterWith(active)}>
                    <Download className="w-5 h-5" />
                    {tr(`جرّب ${active.name} مجانًا`, `Try ${active.name} free`, `Essayez ${active.name} gratuitement`)}
                  </button>
                  <a href="#programs" className="sf-btn sf-btn-ghost !py-4">
                    {tr('كل البرامج', 'All programs', 'Tous les programmes')}
                  </a>
                </div>
                <div className="sf-trust-line sf-rise" style={{ '--d': '0.84s' } as React.CSSProperties}>
                  <span><CreditCard className="w-4 h-4" />{tr('دفع Chargily أو يدوي', 'Chargily or manual payment', 'Chargily ou manuel')}</span>
                  <span><KeyRound className="w-4 h-4" />{tr('تفعيل فوري', 'Instant activation', 'Activation immédiate')}</span>
                  <span><ShieldCheck className="w-4 h-4" />{tr('يعمل دون اتصال', 'Works offline', 'Fonctionne hors-ligne')}</span>
                </div>
              </div>
            ) : (
              <p className="sf-desc mt-8">
                {loadError
                  ? tr('تعذّر تحميل البرامج حاليًا — حدّث الصفحة.', 'Programs could not be loaded — refresh.', 'Programmes indisponibles — actualisez.')
                  : tr('جارٍ تحميل البرامج…', 'Loading programs…', 'Chargement des programmes…')}
              </p>
            )}
          </div>

          {/* Stage: real screenshot inside the glass panel */}
          <div className={`sf-stage-wrap ${leaving ? 'is-leaving' : ''}`}
            onTouchStart={(e) => { touchXRef.current = e.touches[0].clientX; }}
            onTouchEnd={(e) => {
              if (touchXRef.current === null) return;
              const dx = e.changedTouches[0].clientX - touchXRef.current;
              touchXRef.current = null;
              if (Math.abs(dx) < 55) return;
              const rtl = lang === 'ar';
              switchTo(activeIdx + ((dx > 0) === rtl ? 1 : -1));
            }}>
            <div className="sf-ring" aria-hidden="true" />
            <div className="sf-stage-glow" aria-hidden="true" />
            {active && (
              <div key={active.id} className="sf-stage-in">
                <div ref={panelRef} className="sf-panel">
                  <div className="sf-panel-head">
                    <span className="sf-win-dot is-accent" />
                    <span className="sf-win-dot" />
                    <span className="sf-win-dot" />
                    <span className="text-[13px] font-extrabold ms-2">
                      <span dir="ltr">{active.name}</span> — {tr('واجهة البرنامج', 'Program interface', 'Interface du programme')}
                    </span>
                    <span className="ms-auto text-[11px] font-black px-2.5 py-1 rounded-full"
                      style={{ color: 'var(--sf-accent)', border: '1px solid color-mix(in srgb, var(--sf-accent) 50%, transparent)' }}>
                      {shotOf(active) ? tr('لقطة حقيقية', 'Real screenshot', 'Capture réelle') : tr('معاينة', 'Preview', 'Aperçu')}
                    </span>
                  </div>
                  {shotOf(active) ? (
                    <img src={shotOf(active) || ''} alt={`${active.name} — ${activity(active)}`}
                      className="sf-shot" loading="eager" decoding="async" fetchPriority="high"
                      onError={() => setShotOk((s) => ({ ...s, [active.id]: false }))} />
                  ) : (
                    <div className="sf-shot-fallback">
                      <span style={{ color: 'var(--sf-accent)' }}><ProgramIcon program={active} size={64} /></span>
                      <div className="sf-display font-black text-2xl" dir="ltr">{active.name}</div>
                      <div className="text-sm" style={{ color: 'var(--sf-muted)' }}>{activity(active)}</div>
                      <div className="text-xs font-bold" style={{ color: 'var(--sf-faint)' }}>
                        {tr('لقطة البرنامج الحقيقية قريبًا', 'Real screenshot coming soon', 'Capture réelle bientôt')}
                      </div>
                    </div>
                  )}
                </div>
                <span className="sf-float-badge sf-badge-trial">
                  <Sparkles className="w-4 h-4" />
                  {tr(`تجربة ${trialDays} يومًا مجانًا`, `${trialDays}-day free trial`, `Essai gratuit ${trialDays} jours`)}
                </span>
                <span className="sf-float-badge sf-badge-price">
                  <span dir="ltr">{fmtDzd(active.priceDzd)}</span> {tr('دج / سنة', 'DZD / year', 'DA / an')}
                </span>
              </div>
            )}
          </div>
        </div>

        <div className="sf-scroll-cue" aria-hidden="true" />

        {/* Controls */}
        {programs.length > 1 && (
          <div className="sf-controls">
            <button type="button" className="sf-arrow" onClick={() => switchTo(activeIdx - 1)}
              aria-label={tr('البرنامج السابق', 'Previous program', 'Programme précédent')}>
              {lang === 'ar' ? <ChevronRight className="w-5 h-5" /> : <ChevronLeft className="w-5 h-5" />}
            </button>
            <button type="button" className="sf-arrow" onClick={() => switchTo(activeIdx + 1)}
              aria-label={tr('البرنامج التالي', 'Next program', 'Programme suivant')}>
              {lang === 'ar' ? <ChevronLeft className="w-5 h-5" /> : <ChevronRight className="w-5 h-5" />}
            </button>
            <span className="sf-counter" dir="ltr">
              <b>{String(activeIdx + 1).padStart(2, '0')}</b> / {String(programs.length).padStart(2, '0')}
            </span>
            <button type="button" className="sf-pause-btn" aria-pressed={manualPause || reduced}
              onClick={() => { setManualPause((v) => !v); elapsedRef.current = 0; setProgress(0); }}>
              {manualPause || reduced ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
              {manualPause || reduced
                ? tr('تشغيل العرض', 'Play showcase', "Lire l'aperçu")
                : tr('إيقاف العرض', 'Pause showcase', "Pause de l'aperçu")}
            </button>
          </div>
        )}

        {/* Program tabs — full-width strip at the Hero foot */}
        <div className="sf-tabs" role="tablist" aria-label={tr('برامج المتجر', 'Store programs', 'Programmes')}
          onKeyDown={onTabsKey}>
          {programs.map((p, i) => (
            <button key={p.id} type="button" role="tab" aria-selected={i === activeIdx}
              ref={(el) => { tabRefs.current[i] = el; }}
              className={`sf-tab ${i === activeIdx ? 'is-active' : ''}`}
              style={{
                '--sf-tab-accent': accentOf(p),
                '--sf-progress': i === activeIdx ? progress : 0,
              } as React.CSSProperties}
              onClick={() => switchTo(i)}>
              <span className="sf-tab-icon"><ProgramIcon program={p} size={24} /></span>
              <span className="sf-tab-name block" dir="ltr">{p.name}</span>
              <span className="sf-tab-activity block">{activity(p)}</span>
            </button>
          ))}
        </div>
      </section>

      {/* ── Marquee ── */}
      {programs.length > 0 && (
        <div className="sf-marquee" dir="ltr" aria-hidden="true">
          <div className="sf-marquee-track">
            {[0, 1].map((half) => (
              <span key={half} className="flex">
                {[0, 1].map((rep) => (
                  <span key={rep} className="flex">
                    {programs.map((p) => (
                      <span key={`${half}-${rep}-${p.id}`} className="sf-marquee-item">
                        <b>{p.name}</b> <span dir={lang === 'ar' ? 'rtl' : 'ltr'}>{activity(p)}</span>
                        <span className="sf-marquee-dot" />
                      </span>
                    ))}
                  </span>
                ))}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* ── Trust band ── */}
      <section className="sf-section !pb-0">
        <div className="sf-wrap">
          <Reveal>
            <span className="sf-eyebrow">{tr('لماذا EL GOLEA DEV؟', 'Why EL GOLEA DEV?', 'Pourquoi EL GOLEA DEV ?')}</span>
            <h2 className="sf-section-title sf-title-mask">
              <span>{tr('برامج جزائرية تُشترى بثقة', 'Algerian programs bought with confidence', 'Des logiciels algériens en confiance')}</span>
            </h2>
          </Reveal>
          <div className="sf-trust-grid">
            {trustItems.map((item, i) => (
              <Reveal key={i} delay={i * 0.1}>
                <div className="sf-trust-card h-full">
                  <span className="sf-trust-icon">{item.icon}</span>
                  <h3 className="font-black text-[17px] mt-4">{item.title}</h3>
                  <p className="text-[13.5px] leading-[1.85] mt-2" style={{ color: 'var(--sf-muted)' }}>{item.body}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ── Catalog ── */}
      <section id="programs" className="sf-section scroll-mt-20">
        <div className="sf-wrap">
          <Reveal>
            <span className="sf-eyebrow">{tr('الكتالوج', 'Catalog', 'Catalogue')}</span>
            <h2 className="sf-section-title sf-title-mask">
              <span>{tr('برامج لكل نشاط', 'Programs for every trade', 'Des programmes pour chaque activité')}</span>
            </h2>
            <p className="sf-section-sub">
              {tr('اختر برنامج نشاطك، جرّبه مجانًا على جهازك، ثم فعّل ترخيصك من حسابك. الأسعار سنوية واضحة بلا مفاجآت.',
                'Pick your trade program, trial it free on your machine, then activate from your account. Clear yearly prices, no surprises.',
                'Choisissez votre programme, essayez-le gratuitement, puis activez depuis votre compte.')}
            </p>
          </Reveal>

          <Reveal delay={0.1}>
            <div className="sf-filters" role="group" aria-label={tr('فلاتر الفئات', 'Category filters', 'Filtres')}>
              <button type="button" className={`sf-filter ${!category ? 'is-active' : ''}`} onClick={() => setCategory('')}>
                {tr('الكل', 'All', 'Tous')}
              </button>
              {categories.map((c) => (
                <button key={c} type="button" className={`sf-filter ${category === c ? 'is-active' : ''}`}
                  onClick={() => setCategory(c)}>
                  {c}
                </button>
              ))}
            </div>
          </Reveal>

          <div key={category || 'all'} className="sf-catalog-grid">
            {filtered.map((p, i) => {
              const featured = i === 0;
              return (
                <article key={p.id} onMouseMove={cardSpotlight}
                  className={`sf-card ${featured ? 'is-featured' : ''}`}
                  style={{ '--sf-c': accentOf(p), '--d': `${i * 0.09}s` } as React.CSSProperties}>
                  <div className="relative z-[1]">
                    <div className="flex items-start gap-4">
                      <span className="sf-card-icon"><ProgramIcon program={p} size={27} /></span>
                      <div>
                        <h3 className="sf-display font-black text-[22px] leading-tight" dir="ltr">{p.name}</h3>
                        <div className="text-[13px] font-extrabold mt-1" style={{ color: accentOf(p) }}>{activity(p)}</div>
                      </div>
                      <span className="ms-auto text-[11px] font-black px-2.5 py-1 rounded-full border" dir="ltr"
                        style={{ borderColor: 'var(--sf-line)', color: 'var(--sf-faint)' }}>v{p.version}</span>
                    </div>
                    {featured && (
                      <div className="mt-4 inline-flex items-center gap-2 text-[12.5px] font-black px-3 py-1.5 rounded-full"
                        style={{ background: `color-mix(in srgb, ${accentOf(p)} 14%, transparent)`, color: accentOf(p) }}>
                        <Star className="w-3.5 h-3.5" />
                        {tr(`مخصص لـ${activity(p)}`, `Built for ${activity(p)}`, `Conçu pour ${activity(p)}`)}
                      </div>
                    )}
                    <p className="mt-4 text-[14.5px] leading-[1.9]" style={{ color: 'var(--sf-muted)' }}>{desc(p)}</p>
                    <ul className="mt-4 grid gap-2.5">
                      {feats(p).slice(0, 3).map((f, fi) => (
                        <li key={fi} className="sf-card-feat" style={{ transitionDelay: `${fi * 0.05}s` }}>
                          <Check className="w-4 h-4" /> <span>{f}</span>
                        </li>
                      ))}
                    </ul>
                    {p.requirements && (
                      <div className="mt-4 text-[12px] font-bold" style={{ color: 'var(--sf-faint)' }}>
                        <span dir="ltr">{p.requirements.os} · {p.requirements.ram} · {p.requirements.disk}</span>
                      </div>
                    )}
                    {!featured && (
                      <div className="mt-6 flex flex-wrap items-center gap-4">
                        <div className="sf-card-tiers">
                          <div>
                            <span className="sf-card-tier-name">{tr('الأساسية', 'Base', 'Base')}</span>{' '}
                            <span className="sf-display font-black text-[24px]" dir="ltr">{fmtDzd(p.tiers?.base.annualPriceDzd ?? p.priceDzd)}</span>{' '}
                            <span className="text-[12px] font-extrabold" style={{ color: 'var(--sf-gold2)' }}>{tr('دج / سنة', 'DZD / year', 'DA / an')}</span>
                          </div>
                          {p.tiers && (
                            <div>
                              <span className="sf-card-tier-name is-premium">{tr('المميزة', 'Premium', 'Premium')}</span>{' '}
                              <span className="sf-display font-black text-[24px]" dir="ltr">{fmtDzd(p.tiers.premium.annualPriceDzd)}</span>{' '}
                              <span className="text-[12px] font-extrabold" style={{ color: 'var(--sf-gold2)' }}>{tr('دج / سنة', 'DZD / year', 'DA / an')}</span>
                            </div>
                          )}
                          {p.sample && <span className="block text-[11px] font-bold sf-sample-note">{tr('سعر تجريبي', 'sample price', 'prix indicatif')}</span>}
                        </div>
                        <button type="button" className="sf-btn sf-btn-gold ms-auto" onClick={() => enterWith(p)}>
                          {tr('جرّب مجانًا', 'Try free', 'Essai gratuit')}
                        </button>
                      </div>
                    )}
                  </div>
                  {featured && (
                    <div className="sf-featured-buy relative z-[1]">
                      <div className="sf-card-tier-name">{tr('الأساسية — جهاز واحد', 'Base — one device', 'Base — un appareil')}</div>
                      <div className="sf-display font-black text-[38px] leading-none" dir="ltr">{fmtDzd(p.tiers?.base.annualPriceDzd ?? p.priceDzd)}</div>
                      <div className="text-[13px] font-extrabold mt-2" style={{ color: 'var(--sf-gold2)' }}>
                        {tr('دج / سنة', 'DZD / year', 'DA / an')}
                        {p.sample && <span className="sf-sample-note"> · {tr('سعر تجريبي', 'sample price', 'prix indicatif')}</span>}
                      </div>
                      {p.tiers && (
                        <div className="mt-4">
                          <div className="sf-card-tier-name is-premium">{tr('المميزة — أجهزة غير محدودة ومزامنة', 'Premium — unlimited devices & sync', 'Premium — appareils illimités et synchro')}</div>
                          <div className="sf-display font-black text-[30px] leading-none mt-1" dir="ltr">{fmtDzd(p.tiers.premium.annualPriceDzd)}</div>
                          <div className="text-[13px] font-extrabold mt-1" style={{ color: 'var(--sf-gold2)' }}>{tr('دج / سنة', 'DZD / year', 'DA / an')}</div>
                        </div>
                      )}
                      <div className="text-[12.5px] font-bold mt-2" style={{ color: 'var(--sf-muted)' }}>
                        {tr(`تجربة مجانية ${trialDays} يومًا بكل الخصائص`, `${trialDays}-day free trial, every feature`, `Essai gratuit ${trialDays} jours`)}
                      </div>
                      <button type="button" className="sf-btn sf-btn-gold w-full mt-5 !py-4" onClick={() => enterWith(p)}>
                        <Download className="w-5 h-5" />
                        {tr(`جرّب ${p.name} مجانًا`, `Try ${p.name} free`, `Essayez ${p.name}`)}
                      </button>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
          {loadError && (
            <p className="mt-8 text-center font-bold" style={{ color: 'var(--sf-muted)' }}>
              {tr('تعذّر تحميل البرامج حاليًا — حدّث الصفحة.', 'Programs could not be loaded — refresh.', 'Programmes indisponibles — actualisez.')}
            </p>
          )}
        </div>
      </section>

      {/* ── Activation tiers: Base vs Premium (annual) ── */}
      {programs[0]?.tiers && (
        <section id="tiers" className="sf-section !pt-0 scroll-mt-20">
          <div className="sf-wrap">
            <Reveal>
              <span className="sf-eyebrow">{tr('نسختا التفعيل', 'Activation tiers', "Niveaux d'activation")}</span>
              <h2 className="sf-section-title sf-title-mask">
                <span>{tr('اختر نسختك السنوية', 'Choose your annual tier', 'Choisissez votre niveau annuel')}</span>
              </h2>
              <p className="sf-section-sub">
                {tr('كل برنامج متاح بنسختين سنويتين: الأساسية لجهاز واحد بكل العمل اليومي، والمميزة بأجهزة غير محدودة ومزامنة وخدمات إضافية. الميزة الموسومة «قيد التطوير» لم تُطلق بعد — لا تُباع على أنها موجودة اليوم.',
                  'Every program comes in two annual tiers: Base for one device with the full daily work, Premium with unlimited devices, sync and extra services. A feature marked "in development" is not launched yet — it is never sold as available today.',
                  'Chaque programme existe en deux niveaux annuels : Base pour un appareil, Premium avec appareils illimités et synchronisation. Une fonction « en développement » n’est pas encore lancée.')}
              </p>
            </Reveal>
            <div className="sf-tiers-grid">
              {(['base', 'premium'] as LicenseTier[]).map((tierKey) => {
                const tier = programs[0].tiers![tierKey];
                return (
                  <Reveal key={tierKey} delay={tierKey === 'premium' ? 0.1 : 0}>
                    <article className={`sf-tier-card ${tierKey === 'premium' ? 'is-premium' : ''}`}>
                      <h3 className="sf-display font-black text-[22px]">
                        {lang === 'ar' ? `النسخة ${tier.nameAr}` : lang === 'fr' ? tier.nameFr : tier.nameEn}
                      </h3>
                      <div className="text-[13px] font-extrabold mt-1" style={{ color: 'var(--sf-muted)' }}>
                        {tier.deviceLimit === null
                          ? tr('أجهزة غير محدودة', 'Unlimited devices', 'Appareils illimités')
                          : tr('جهاز واحد', 'One device', 'Un seul appareil')}
                        {' · '}{tr('ترخيص سنوي لكل برنامج', 'annual licence per program', 'licence annuelle par programme')}
                      </div>
                      <ul className="mt-5 grid gap-2.5">
                        {tier.features.map((feat) => (
                          <li key={feat.key} className="sf-card-feat">
                            <Check className="w-4 h-4 shrink-0" />
                            <span>
                              {lang === 'ar' ? feat.labelAr : lang === 'fr' ? feat.labelFr : feat.labelEn}
                              {feat.status === 'roadmap' && (
                                <span className="sf-roadmap-badge">{tr('قيد التطوير', 'In development', 'En développement')}</span>
                              )}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </article>
                  </Reveal>
                );
              })}
            </div>
            <Reveal delay={0.15}>
              <div className="sf-tiers-table-wrap">
                <table className="sf-tiers-table">
                  <thead>
                    <tr>
                      <th>{tr('البرنامج', 'Program', 'Programme')}</th>
                      <th>{tr('الأساسية — دج/سنة', 'Base — DZD/year', 'Base — DA/an')}</th>
                      <th>{tr('المميزة — دج/سنة', 'Premium — DZD/year', 'Premium — DA/an')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {programs.map((p) => (
                      <tr key={p.id}>
                        <td><span dir="ltr" className="font-black">{p.name}</span>{lang === 'ar' && p.nameAr ? ` — ${p.nameAr}` : ''}</td>
                        <td dir="ltr" className="font-black">{fmtDzd(p.tiers?.base.annualPriceDzd ?? p.priceDzd)}</td>
                        <td dir="ltr" className="font-black">{p.tiers ? fmtDzd(p.tiers.premium.annualPriceDzd) : '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Reveal>
          </div>
        </section>
      )}

      {/* ── Steps ── */}
      <section id="how" className="sf-section !pt-0 scroll-mt-20">
        <div className="sf-wrap">
          <Reveal>
            <span className="sf-eyebrow">{tr('كيف يعمل؟', 'How it works', 'Comment ça marche')}</span>
            <h2 className="sf-section-title sf-title-mask">
              <span>{tr('تبدأ في ثلاث خطوات', 'Start in three steps', 'Commencez en trois étapes')}</span>
            </h2>
          </Reveal>
          <div ref={stepsRef} className={`sf-steps ${stepsIn ? 'is-in' : ''}`}>
            <div className="sf-steps-line" aria-hidden="true" />
            {steps.map((s, i) => (
              <Reveal key={i} delay={i * 0.12}>
                <div className="sf-step h-full">
                  <span className="sf-step-num" style={{ '--d': `${0.3 + i * 0.55}s` } as React.CSSProperties}>{i + 1}</span>
                  <h3 className="font-black text-[18px] mt-5">{s.title}</h3>
                  <p className="text-[13.5px] leading-[1.9] mt-2.5" style={{ color: 'var(--sf-muted)' }}>{s.body}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ── Testimonials (real, owner-curated only) ── */}
      {!!settings?.testimonials?.length && (
        <section className="sf-section !pt-0">
          <div className="sf-wrap">
            <Reveal>
              <span className="sf-eyebrow">{tr('آراء الزبائن', 'Customer voices', 'Avis clients')}</span>
              <h2 className="sf-section-title">{tr('ماذا يقول زبائننا؟', 'What customers say', 'Ce que disent nos clients')}</h2>
            </Reveal>
            <div className="grid md:grid-cols-3 gap-5 mt-10">
              {settings.testimonials.slice(0, 6).map((tm, i) => (
                <Reveal key={tm.id} delay={i * 0.1}>
                  <figure className="sf-trust-card h-full">
                    <blockquote className="text-[14px] leading-[1.95]" style={{ color: 'var(--sf-muted)' }}>
                      {lang === 'ar' ? tm.textAr : lang === 'fr' ? tm.textFr : tm.textEn}
                    </blockquote>
                    <figcaption className="mt-4 text-[13px] font-black">
                      {tm.name} <span style={{ color: 'var(--sf-faint)' }}>· {tm.shop} — {tm.wilaya}</span>
                    </figcaption>
                  </figure>
                </Reveal>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* ── FAQ ── */}
      <section id="faq" className="sf-section !pt-0 scroll-mt-20">
        <div className="sf-wrap">
          <Reveal className="text-center">
            <span className="sf-eyebrow">{tr('الأسئلة الشائعة', 'FAQ', 'Questions fréquentes')}</span>
            <h2 className="sf-section-title">{tr('قبل أن تبدأ', 'Before you start', 'Avant de commencer')}</h2>
          </Reveal>
          <div className="sf-faq">
            {faqs.map((f, i) => (
              <Reveal key={i} delay={i * 0.08}>
                <FaqItem q={f.q} a={f.a} open={faqOpen === i}
                  onToggle={() => setFaqOpen(faqOpen === i ? null : i)} />
              </Reveal>
            ))}
          </div>

          {/* Help band */}
          <Reveal variant="is-scale">
            <div id="support" className="sf-help scroll-mt-28">
              <div className="relative z-[1]">
                <h2 className="sf-display font-black text-[clamp(24px,3.4vw,36px)] leading-snug">
                  {tr('محتار أي برنامج يناسب نشاطك؟', 'Not sure which program fits your trade?', 'Vous hésitez sur le programme adapté ?')}
                </h2>
                <p className="mt-3 text-[15px] leading-[1.9] max-w-xl" style={{ color: 'var(--sf-muted)' }}>
                  {settings?.notes?.[lang === 'ar' ? 'ar' : lang === 'fr' ? 'fr' : 'en'] ||
                    tr('كلّمنا ونوجّهك للبرنامج الصحيح قبل أي شراء — بلا ضغط وبلا التزام.',
                      'Talk to us and we will point you to the right program before any purchase — no pressure, no commitment.',
                      'Parlez-nous, nous vous orientons avant tout achat — sans pression.')}
                </p>
              </div>
              <div className="relative z-[1] flex flex-wrap items-center gap-3">
                {waLink(tr('مرحبًا، أحتاج مساعدة لاختيار البرنامج المناسب لنشاطي', 'Hello, I need help choosing the right program', "Bonjour, j'ai besoin d'aide pour choisir")) ? (
                  <a className="sf-btn sf-btn-wa-solid !px-7 !py-4 !text-[15px]" target="_blank" rel="noreferrer"
                    href={waLink(tr('مرحبًا، أحتاج مساعدة لاختيار البرنامج المناسب لنشاطي', 'Hello, I need help choosing the right program', "Bonjour, j'ai besoin d'aide pour choisir")) || '#'}>
                    <MessageCircle className="w-5 h-5" />
                    {tr('كلّمنا على واتساب', 'Chat on WhatsApp', 'Discuter sur WhatsApp')}
                  </a>
                ) : (
                  <button type="button" className="sf-btn sf-btn-gold !px-7 !py-4 !text-[15px]" onClick={() => enterWith()}>
                    {tr('ادخل حسابك وابدأ التجربة', 'Sign in and start the trial', "Connectez-vous et commencez l'essai")}
                  </button>
                )}
                {settings?.salesPhone && (
                  <span className="inline-flex items-center gap-2 font-black" dir="ltr">
                    <Phone className="w-4 h-4" style={{ color: 'var(--sf-gold2)' }} /> {settings.salesPhone}
                  </span>
                )}
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      {/* ── Footer ── */}
      <footer className="sf-footer">
        <div className="sf-wrap">
          <div className="sf-footer-grid">
            <div>
              <div className="flex items-center gap-3">
                <span className="sf-brand-mark">EG</span>
                <span className="sf-display font-black text-[17px]" dir="ltr">EL GOLEA DEV</span>
              </div>
              <p className="mt-4 text-[13.5px] leading-[1.9] max-w-xs" style={{ color: 'var(--sf-muted)' }}>
                {tr('برامج جزائرية لتسيير المحلات والعيادات والورشات، تُسطَّب على جهازك وتعمل حتى دون اتصال.',
                  'Algerian programs for shops, clinics and workshops — installed on your machine, working even offline.',
                  'Logiciels algériens pour commerces, cliniques et ateliers, même hors-ligne.')}
              </p>
            </div>
            <nav aria-label={tr('البرامج', 'Programs', 'Programmes')}>
              <h3 className="font-black mb-3">{tr('البرامج', 'Programs', 'Programmes')}</h3>
              {programs.slice(0, 6).map((p) => (
                <a key={p.id} href="#programs" className="sf-footer-link" dir="ltr">{p.name}</a>
              ))}
            </nav>
            <nav aria-label={tr('الشركة', 'Company', 'Entreprise')}>
              <h3 className="font-black mb-3">{tr('الشركة', 'Company', 'Entreprise')}</h3>
              <a href="#how" className="sf-footer-link">{tr('كيف يعمل', 'How it works', 'Comment ça marche')}</a>
              <a href="#faq" className="sf-footer-link">{tr('الأسئلة الشائعة', 'FAQ', 'Questions')}</a>
              <a href="#support" className="sf-footer-link">{tr('الدعم', 'Support', 'Support')}</a>
              <button type="button" className="sf-footer-link text-start" onClick={() => enterWith()}>
                {tr('دخول الزبائن', 'Customer Login', 'Connexion client')}
              </button>
            </nav>
            <nav aria-label={tr('قانوني', 'Legal', 'Légal')}>
              <h3 className="font-black mb-3">{tr('قانوني', 'Legal', 'Légal')}</h3>
              <a href="/privacy.html" className="sf-footer-link">{tr('الخصوصية', 'Privacy', 'Confidentialité')}</a>
              <a href="/terms.html" className="sf-footer-link">{tr('الشروط', 'Terms', 'Conditions')}</a>
              <a href="/refunds.html" className="sf-footer-link">{tr('الاسترجاع', 'Refunds', 'Remboursements')}</a>
              {settings?.salesPhone && (
                <span className="sf-footer-link" dir="ltr">{settings.salesPhone}</span>
              )}
            </nav>
          </div>
          <div className="mt-10 pt-6 flex flex-wrap items-center gap-3 justify-between text-[12.5px] font-bold"
            style={{ borderTop: '1px solid var(--sf-line)', color: 'var(--sf-faint)' }}>
            <span>© {new Date().getFullYear()} <span dir="ltr">EL GOLEA DEV</span> — {tr('كل الحقوق محفوظة', 'All rights reserved', 'Tous droits réservés')}</span>
            <span dir="ltr">elgoleadevl.com</span>
          </div>
        </div>
      </footer>

      {/* ── Customer account: register/login + my programs (storefront APIs) ── */}
      {accountOpen && (
        <div className="sf-account-backdrop" role="dialog" aria-modal="true"
          aria-label={tr('حساب الزبون', 'Customer account', 'Compte client')}
          onClick={closeAccount}>
          <div className="sf-account-card" onClick={(e) => e.stopPropagation()}>
            <button type="button" className="sf-account-close" aria-label={tr('إغلاق', 'Close', 'Fermer')}
              onClick={closeAccount}>×</button>
            {signedIn ? (
              <>
                <h2 className="sf-display font-black text-[22px]">{tr('حسابي وبرامجي', 'My account & programs', 'Mon compte et mes programmes')}</h2>
                <p className="mt-2 text-[13.5px] leading-[1.9]" style={{ color: 'var(--sf-muted)' }}>
                  {tr('تراخيصك وتجاربك هنا — نزّل أي برنامج وثبّته على جهازك.', 'Your licenses and trials live here — download and install on your machine.', 'Vos licences et essais sont ici.')}
                </p>
                {myLicenses.length === 0 ? (
                  <p className="mt-4 font-bold text-[14px]">{tr('لا تجربة أو ترخيص بعد — اختر برنامجًا واضغط «جرّب مجانًا».', 'No trial or license yet — pick a program and press Try free.', 'Aucun essai pour le moment.')}</p>
                ) : (
                  <ul className="mt-4 grid gap-3">
                    {myLicenses.map((l) => {
                      const prog = programs.find((x) => x.id === l.programId) || l.program || undefined;
                      const chosenTier: LicenseTier = tierChoice[l.id] || (l.tier === 'premium' ? 'premium' : 'base');
                      const chosenPrice = prog?.tiers?.[chosenTier]?.annualPriceDzd ?? prog?.priceDzd;
                      return (
                        <li key={l.id} className="sf-account-license">
                          <div>
                            <div className="font-black" dir="ltr">{prog?.name || l.programName || l.programId}</div>
                            <div className="text-[12.5px] font-bold" style={{ color: 'var(--sf-muted)' }}>
                              {l.effectiveStatus === 'trial'
                                ? <>{tr('تجربة مجانية', 'Free trial', 'Essai gratuit')} · {tr('متبقٍ', 'left', 'restant')} <span dir="ltr">{l.daysRemaining}</span> {tr('يومًا', 'days', 'jours')}</>
                                : l.effectiveStatus === 'active'
                                  ? <>{tr('نسخة سنوية مفعّلة', 'Annual licence active', 'Licence annuelle active')} · {tr('متبقٍ', 'left', 'restant')} <span dir="ltr">{l.daysRemaining}</span> {tr('يومًا', 'days', 'jours')}</>
                                  : tr('انتهت التجربة/الترخيص', 'Trial/licence ended', 'Essai/licence terminé')}
                              {l.effectiveStatus === 'active' ? <> · {l.tier === 'premium' ? tr('النسخة المميزة', 'Premium tier', 'Niveau Premium') : tr('النسخة الأساسية', 'Base tier', 'Niveau Base')}</> : null}
                              {l.localActivation?.key ? <> · {tr('مفتاح التفعيل', 'Activation key', "Clé d'activation")} <span dir="ltr">{l.localActivation.key}</span></> : null}
                            </div>
                            {l.effectiveStatus !== 'active' && (
                              <div className="text-[12px] font-bold mt-1" style={{ color: 'var(--sf-muted)' }}>
                                {tr('أعجبك البرنامج؟ فعّل النسخة السنوية هنا — التمديد يصل برنامجك المسطّب عند فتحه متصلًا، بلا إعادة تسطيب وبلا فقدان بيانات.', 'Liked it? Activate the annual licence here — the extension reaches your installed program when you open it online, no reinstall, no data loss.', "Le programme vous plaît ? Activez la licence annuelle ici — sans réinstallation ni perte de données.")}
                              </div>
                            )}
                            {l.trialWarning && (
                              <div className="text-[12.5px] font-bold mt-2" role="alert" style={{ color: 'var(--sf-gold2)' }}>
                                {tr(l.trialWarning.messageAr, 'Your trial ends soon: choosing Base locks Premium features (sync, invoice OCR, WhatsApp alerts…). Activate Premium to keep them.', "Essai bientôt terminé : Base verrouille les fonctions Premium.")}
                              </div>
                            )}
                            {l.effectiveStatus === 'active' && l.tier !== 'premium' && prog?.tiers && (
                              <div className="mt-2" data-testid="premium-locked-features">
                                <div className="text-[12.5px] font-black">{tr('مزايا المميزة — ظاهرة ومقفلة عندك', 'Premium features — visible, locked for you', 'Fonctions Premium — visibles, verrouillées')}</div>
                                <ul className="mt-1 grid gap-1">
                                  {prog.tiers.premium.features.filter((f) => f.status === 'available').map((f) => (
                                    <li key={f.key}>
                                      <button type="button" className="text-[12.5px] font-bold inline-flex items-center gap-1.5" onClick={() => setUpgradeFor(l)}>
                                        <Lock className="w-3.5 h-3.5" /> {lang === 'ar' ? f.labelAr : lang === 'fr' ? f.labelFr : f.labelEn}
                                        <span className="sf-auth-soon">Premium</span>
                                      </button>
                                    </li>
                                  ))}
                                </ul>
                                {l.upgradeQuote && (
                                  <button type="button" className="sf-btn sf-btn-gold !py-2 mt-2" onClick={() => setUpgradeFor(l)}>
                                    {tr(`رقِّ إلى المميزة بفرق تناسبي — ${l.upgradeQuote.amountDzd.toLocaleString('en-US', { minimumFractionDigits: 2 })} دج فقط`, `Upgrade to Premium pro-rata — only ${l.upgradeQuote.amountDzd.toFixed(2)} DZD`, 'Upgrade Premium prorata')}
                                  </button>
                                )}
                              </div>
                            )}
                          </div>
                          <div className="grid gap-2 shrink-0">
                            <div className="sf-tier-choice" role="group" aria-label={tr('اختر نسخة التفعيل', 'Choose activation tier', "Choisissez le niveau")}>
                              {(['base', 'premium'] as LicenseTier[]).map((tk) => (
                                <button key={tk} type="button" aria-pressed={chosenTier === tk}
                                  className={`sf-tier-choice-btn ${chosenTier === tk ? 'is-active' : ''}`}
                                  onClick={() => setTierChoice((prev) => ({ ...prev, [l.id]: tk }))}>
                                  {tk === 'premium' ? tr('المميزة', 'Premium', 'Premium') : tr('الأساسية', 'Base', 'Base')}
                                  {prog?.tiers ? <> · <span dir="ltr">{fmtDzd(prog.tiers[tk].annualPriceDzd)}</span></> : null}
                                </button>
                              ))}
                            </div>
                            <button type="button" className="sf-btn sf-btn-gold !py-2.5" disabled={buyBusy === l.id}
                              onClick={() => void buyAnnual(l, prog, chosenTier)}>
                              <CreditCard className="w-4 h-4" />
                              {buyBusy === l.id
                                ? tr('جارٍ التفعيل…', 'Activating…', 'Activation…')
                                : `${l.effectiveStatus === 'active' ? tr('جدّد سنة', 'Renew a year', 'Renouveler un an') : tr('فعّل النسخة السنوية', 'Activate annual licence', 'Activer la licence annuelle')} ${chosenTier === 'premium' ? tr('المميزة', 'Premium', 'Premium') : tr('الأساسية', 'Base', 'Base')}${chosenPrice ? ` — ${fmtDzd(chosenPrice)} ${tr('دج/سنة', 'DZD/year', 'DA/an')}` : ''}`}
                            </button>
                            {manualActivationLink(l, prog, chosenTier) && (
                              <a className="sf-btn sf-btn-wa !py-2.5" href={manualActivationLink(l, prog, chosenTier) || undefined} target="_blank" rel="noreferrer">
                                <MessageCircle className="w-4 h-4" />
                                {tr('تفعيل يدوي عبر واتساب', 'Manual activation via WhatsApp', 'Activation manuelle WhatsApp')}
                              </a>
                            )}
                            {prog?.installerAvailable && l.effectiveStatus !== 'expired' && (
                              <button type="button" className="sf-btn sf-btn-ghost !py-2.5" disabled={busyProgram === prog.id}
                                onClick={() => setConsentProgram(prog)}>
                                <Download className="w-4 h-4" />
                                {busyProgram === prog.id ? tr('جارٍ التجهيز…', 'Preparing…', 'Préparation…') : tr('سطّب الآن', 'Install now', 'Installer')}
                              </button>
                            )}
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
                <button type="button" className="sf-btn sf-btn-ghost w-full mt-5 !py-3" onClick={signOut}>
                  {tr('تسجيل الخروج', 'Sign out', 'Se déconnecter')}
                </button>
              </>
            ) : (
              <>
                <h2 className="sf-display font-black text-[22px]">
                  {tr('ادخل حسابك وابدأ التجربة', 'Sign in and start the trial', 'Connectez-vous et commencez')}
                </h2>
                {pendingProgram && (
                  <p className="mt-2 text-[13.5px] font-bold" style={{ color: 'var(--sf-gold2)' }}>
                    {tr(`وافقت على تسطيب ${pendingProgram.name} — بعد الدخول ينزل مثبتك الشخصي مباشرة.`, `You approved installing ${pendingProgram.name} — your personal installer downloads right after sign-in.`, `Installation de ${pendingProgram.name} approuvée.`)}
                  </p>
                )}

                {/* Google first (approved model) */}
                <button type="button" className="sf-auth-google" disabled={!authCfg?.google}
                  onClick={startGoogle}>
                  <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true">
                    <path fill="#FFC107" d="M43.6 20.1H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 8 3l5.7-5.7C34.3 6.1 29.3 4 24 4 13 4 4 13 4 24s9 20 20 20 20-9 20-20c0-1.3-.1-2.7-.4-3.9z" />
                    <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 8 3l5.7-5.7C34.3 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
                    <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
                    <path fill="#1976D2" d="M43.6 20.1H42V20H24v8h11.3c-.8 2.3-2.3 4.3-4.1 5.6l6.2 5.2C36.9 39.2 44 34 44 24c0-1.3-.1-2.7-.4-3.9z" />
                  </svg>
                  <span>{tr('المتابعة عبر Google', 'Continue with Google', 'Continuer avec Google')}</span>
                  {authCfg && !authCfg.google && <span className="sf-auth-soon">{tr('يُفعّل قريبًا', 'Coming soon', 'Bientôt')}</span>}
                </button>

                {/* WhatsApp code */}
                <div className="sf-auth-wa">
                  <div className="sf-auth-wa-head">
                    <MessageCircle className="w-5 h-5" />
                    <span>{tr('الدخول برمز واتساب', 'Sign in with a WhatsApp code', 'Code WhatsApp')}</span>
                    {authCfg && !authCfg.whatsapp && <span className="sf-auth-soon">{tr('يُفعّل قريبًا', 'Coming soon', 'Bientôt')}</span>}
                  </div>
                  {authCfg?.whatsapp && (waStep === 'phone' ? (
                    <div className="grid gap-2.5 mt-3">
                      <input type="tel" dir="ltr" inputMode="tel" autoComplete="tel"
                        value={wa.phone} onChange={(e) => setWa({ ...wa, phone: e.target.value })}
                        placeholder="05xxxxxxxx" className="sf-account-input sf-ltr-input" />
                      <button type="button" disabled={waBusy} className="sf-btn sf-btn-wa-solid w-full !py-3"
                        onClick={() => void waRequestCode()}>
                        {waBusy ? tr('جارٍ الإرسال…', 'Sending…', 'Envoi…') : tr('أرسل رمز واتساب', 'Send WhatsApp code', 'Envoyer le code')}
                      </button>
                    </div>
                  ) : (
                    <div className="grid gap-2.5 mt-3">
                      <p className="text-[13px] font-bold" style={{ color: 'var(--sf-muted)' }}>
                        {tr('أُرسل رمز من 6 خانات إلى', 'A 6-digit code was sent to', 'Code envoyé au')} <span dir="ltr">{wa.phone}</span>
                      </p>
                      <input dir="ltr" inputMode="numeric" autoComplete="one-time-code" maxLength={6}
                        value={wa.code}
                        onChange={(e) => setWa({ ...wa, code: e.target.value.replace(/\D/g, '').slice(0, 6) })}
                        placeholder="------" className="sf-account-input sf-code-input" />
                      <input value={wa.fullName} onChange={(e) => setWa({ ...wa, fullName: e.target.value })}
                        placeholder={waNeedsProfile
                          ? tr('اسمك الكامل (مطلوب أول مرة)', 'Your full name (required first time)', 'Nom complet (requis)')
                          : tr('اسمك الكامل (أول مرة فقط)', 'Your full name (first time only)', 'Nom complet (1re fois)')}
                        className="sf-account-input" />
                      <input value={wa.orgNameAr} onChange={(e) => setWa({ ...wa, orgNameAr: e.target.value })}
                        placeholder={waNeedsProfile
                          ? tr('اسم المحل (مطلوب أول مرة)', 'Shop name (required first time)', 'Nom du commerce (requis)')
                          : tr('اسم المحل (أول مرة فقط)', 'Shop name (first time only)', 'Nom du commerce (1re fois)')}
                        className="sf-account-input" />
                      <button type="button" disabled={waBusy} className="sf-btn sf-btn-wa-solid w-full !py-3"
                        onClick={() => void waVerifyCode()}>
                        {waBusy ? tr('جارٍ التحقق…', 'Verifying…', 'Vérification…') : tr('تأكيد والدخول', 'Confirm & sign in', 'Confirmer')}
                      </button>
                      <div className="flex flex-wrap gap-x-4 gap-y-1 text-[12.5px] font-bold">
                        <button type="button" className="sf-auth-link" disabled={waBusy}
                          onClick={() => void waRequestCode()}>
                          {tr('إعادة إرسال الرمز', 'Resend code', 'Renvoyer le code')}
                        </button>
                        <button type="button" className="sf-auth-link"
                          onClick={() => { setWaStep('phone'); setWaError(''); }}>
                          {tr('تغيير الرقم', 'Change number', 'Changer de numéro')}
                        </button>
                      </div>
                    </div>
                  ))}
                  {waError && <div className="mt-2.5 text-[13px] font-bold text-rose-300">{waError}</div>}
                </div>

                {/* Email/password: folded secondary option */}
                <div className="sf-auth-divider"><span>{tr('أو', 'or', 'ou')}</span></div>
                <button type="button" className="sf-auth-email-toggle" aria-expanded={emailOpen}
                  onClick={() => setEmailOpen((v) => !v)}>
                  {tr('الدخول بالبريد وكلمة المرور', 'Sign in with email & password', 'E-mail et mot de passe')}
                  <span aria-hidden="true">{emailOpen ? '▴' : '▾'}</span>
                </button>
                {emailOpen && (
                  <>
                    <div className="sf-account-tabs" role="tablist">
                      <button type="button" role="tab" aria-selected={authMode === 'register'}
                        className={authMode === 'register' ? 'is-active' : ''} onClick={() => setAuthMode('register')}>
                        {tr('حساب جديد', 'New account', 'Nouveau compte')}
                      </button>
                      <button type="button" role="tab" aria-selected={authMode === 'login'}
                        className={authMode === 'login' ? 'is-active' : ''} onClick={() => setAuthMode('login')}>
                        {tr('عندي حساب', 'I have an account', "J'ai un compte")}
                      </button>
                    </div>
                    <form onSubmit={submitAuth} className="mt-4 grid gap-3">
                      {authMode === 'register' && (
                        <>
                          <input required value={form.orgNameAr} onChange={(e) => setForm({ ...form, orgNameAr: e.target.value })}
                            placeholder={tr('اسم المحل / المؤسسة', 'Shop / organization name', 'Nom du commerce')} className="sf-account-input" />
                          <input required value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                            placeholder={tr('اسمك الكامل', 'Your full name', 'Votre nom complet')} className="sf-account-input" />
                        </>
                      )}
                      <input required type="email" dir="ltr" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })}
                        placeholder={tr('البريد الإلكتروني', 'Email', 'E-mail')} className="sf-account-input" />
                      <input required type="password" dir="ltr" minLength={authMode === 'register' ? 8 : undefined}
                        value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })}
                        placeholder={tr('كلمة المرور (8 أحرف على الأقل)', 'Password (8+ characters)', 'Mot de passe (8+ caractères)')} className="sf-account-input" />
                      {authError && <div className="text-[13px] font-bold text-rose-300">{authError}</div>}
                      <button type="submit" disabled={authBusy} className="sf-btn sf-btn-gold w-full !py-3.5">
                        {authBusy
                          ? tr('جارٍ الإتمام…', 'Working…', 'En cours…')
                          : authMode === 'register'
                            ? tr('فتح الحساب وبدء التجربة', 'Create account & start trial', 'Créer le compte')
                            : tr('تسجيل الدخول', 'Sign in', 'Connexion')}
                      </button>
                    </form>
                  </>
                )}
              </>
            )}
          </div>
        </div>
      )}

      {/* ── Premium pro-rata upgrade modal ── */}
      {upgradeFor?.upgradeQuote && (
        <div className="sf-account-backdrop sf-consent-backdrop" role="dialog" aria-modal="true"
          aria-label={tr('الترقية إلى المميزة', 'Upgrade to Premium', 'Upgrade Premium')}
          onClick={() => setUpgradeFor(null)}>
          <div className="sf-account-card" onClick={(e) => e.stopPropagation()}>
            <button type="button" className="sf-account-close" aria-label={tr('إغلاق', 'Close', 'Fermer')} onClick={() => setUpgradeFor(null)}>×</button>
            <span className="sf-consent-icon"><Lock className="w-6 h-6" /></span>
            <h2 className="sf-display font-black text-[22px] mt-3">{tr('الترقية إلى النسخة المميزة', 'Upgrade to Premium', 'Upgrade Premium')}</h2>
            <p className="mt-2.5 text-[14px] leading-[1.95]" style={{ color: 'var(--sf-muted)' }}>
              {tr(`تدفع فرق السعر عن المدة المتبقية فقط: ${upgradeFor.upgradeQuote.remainingDays} يومًا حتى ${upgradeFor.upgradeQuote.endsAt.slice(0, 10)}، وتاريخ انتهاء ترخيصك لا يتغير. تُفتح المزامنة وOCR الفواتير وتنبيهات واتساب وبقية مزايا المميزة فور التفعيل.`,
                `You pay only the difference for the remaining ${upgradeFor.upgradeQuote.remainingDays} days until ${upgradeFor.upgradeQuote.endsAt.slice(0, 10)}; your licence end date does not change.`,
                'Vous payez uniquement la différence prorata ; la date de fin ne change pas.')}
            </p>
            <div className="sf-display font-black text-[30px] mt-3" dir="ltr">
              {upgradeFor.upgradeQuote.amountDzd.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} {tr('دج', 'DZD', 'DA')}
            </div>
            <div className="sf-consent-actions">
              <button type="button" className="sf-btn sf-btn-gold !py-3.5" disabled={buyBusy === upgradeFor.id}
                onClick={() => void buyUpgrade(upgradeFor, programs.find((x) => x.id === upgradeFor.programId))}>
                <CreditCard className="w-5 h-5" /> {tr('ادفع ورقِّ الآن', 'Pay & upgrade now', 'Payer et upgrader')}
              </button>
              {manualUpgradeLink(upgradeFor, programs.find((x) => x.id === upgradeFor.programId)) && (
                <a className="sf-btn sf-btn-wa !py-3.5" target="_blank" rel="noreferrer"
                  href={manualUpgradeLink(upgradeFor, programs.find((x) => x.id === upgradeFor.programId)) || undefined}>
                  <MessageCircle className="w-5 h-5" /> {tr('ترقية يدوية عبر واتساب', 'Manual upgrade via WhatsApp', 'Upgrade manuel WhatsApp')}
                </a>
              )}
              <button type="button" className="sf-btn sf-btn-ghost !py-3.5" onClick={() => setUpgradeFor(null)}>{tr('إلغاء', 'Cancel', 'Annuler')}</button>
            </div>
          </div>
        </div>
      )}

      {/* ── Install consent (approved model): personal installer ── */}
      {consentProgram && (
        <div className="sf-account-backdrop sf-consent-backdrop" role="dialog" aria-modal="true"
          aria-label={tr(`موافقة تسطيب ${consentProgram.name}`, `Install consent ${consentProgram.name}`, 'Consentement')}
          onClick={() => setConsentProgram(null)}>
          <div className="sf-account-card" onClick={(e) => e.stopPropagation()}>
            <button type="button" className="sf-account-close" aria-label={tr('إغلاق', 'Close', 'Fermer')}
              onClick={() => setConsentProgram(null)}>×</button>
            <span className="sf-consent-icon"><Download className="w-6 h-6" /></span>
            <h2 className="sf-display font-black text-[22px] mt-3">
              {tr(`تسطيب ${consentProgram.name} على جهازك`, `Install ${consentProgram.name} on your machine`, `Installer ${consentProgram.name}`)}
            </h2>
            <p className="mt-2.5 text-[14px] leading-[1.95]" style={{ color: 'var(--sf-muted)' }}>
              {tr('مثبت صغير مولّد باسمك ومشفر بهويتك وترخيصك، لا يصلح لغيرك ولا يُشارك مع أحد.',
                'A small installer generated in your name, encrypted with your identity and license — it works for no one else and must not be shared.',
                'Un petit installeur généré à votre nom, chiffré avec votre identité et licence — inutilisable par autrui.')}
            </p>
            <ol className="sf-consent-steps">
              <li><b>1</b><span>{tr('نزّل المثبت الصغير — يبدأ التنزيل فور موافقتك.', 'Download the small installer — it starts as soon as you approve.', "Téléchargez le petit installeur.")}</span></li>
              <li><b>2</b><span>{tr('شغّله بضغطة واحدة على جهازك.', 'Run it with a single click on your machine.', 'Lancez-le en un clic.')}</span></li>
              <li><b>3</b><span>{tr('يسطّب البرنامج ويدخل بك مباشرة — بلا بطاقة دخول وبلا كلمة مرور.', 'It installs the program and signs you in directly — no login card, no password.', 'Il installe et vous connecte directement.')}</span></li>
            </ol>
            <p className="mt-3 text-[12.5px] font-bold" style={{ color: 'var(--sf-faint)' }}>
              {tr(`إن لم يكن عندك ترخيص بعد، تبدأ تجربتك المجانية ${trialDays} يومًا تلقائيًا.`,
                `Without a license yet, your ${trialDays}-day free trial starts automatically.`,
                `Sans licence, l'essai gratuit de ${trialDays} jours démarre automatiquement.`)}
            </p>
            <div className="sf-consent-actions">
              <button type="button" className="sf-btn sf-btn-gold !py-3.5" disabled={busyProgram === consentProgram.id}
                onClick={confirmConsent}>
                <Download className="w-5 h-5" />
                {tr('موافق، سطّب الآن', 'I agree — install now', "D'accord, installer")}
              </button>
              <button type="button" className="sf-btn sf-btn-ghost !py-3.5" onClick={() => setConsentProgram(null)}>
                {tr('إلغاء', 'Cancel', 'Annuler')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Personal installer downloaded: run instructions + fingerprint ── */}
      {installDone && (
        <div className="sf-account-backdrop sf-consent-backdrop" role="dialog" aria-modal="true"
          aria-label={tr('المثبت الشخصي جاهز', 'Your personal installer is ready', 'Installeur prêt')}
          onClick={() => setInstallDone(null)}>
          <div className="sf-account-card" onClick={(e) => e.stopPropagation()}>
            <button type="button" className="sf-account-close" aria-label={tr('إغلاق', 'Close', 'Fermer')}
              onClick={() => setInstallDone(null)}>×</button>
            <span className="sf-consent-icon"><ShieldCheck className="w-6 h-6" /></span>
            <h2 className="sf-display font-black text-[22px] mt-3">
              {tr(`بدأ تنزيل مثبت ${installDone.program.name} الشخصي`, `Your personal ${installDone.program.name} installer is downloading`, 'Téléchargement démarré')}
            </h2>
            <dl className="sf-install-meta">
              <div><dt>{tr('مولّد باسم', 'Generated for', 'Généré pour')}</dt><dd>{installDone.customerName}</dd></div>
              <div><dt>{tr('الملف', 'File', 'Fichier')}</dt><dd dir="ltr" className="sf-break">{installDone.fileName}</dd></div>
              <div><dt>{tr('الحجم', 'Size', 'Taille')}</dt><dd dir="ltr">{installDone.sizeBytes >= 1048576
                ? `${(installDone.sizeBytes / 1048576).toFixed(1)} MB`
                : `${Math.max(1, Math.round(installDone.sizeBytes / 1024))} KB`}</dd></div>
              <div><dt>{tr('صالح حتى', 'Valid until', "Valable jusqu'au")}</dt>
                <dd dir="ltr">{new Date(installDone.expiresAt).toLocaleString(lang === 'ar' ? 'ar-DZ' : lang)}</dd></div>
            </dl>
            <div className="sf-install-hash">
              <span>{tr('بصمة الملف SHA-256 للتحقق', 'SHA-256 fingerprint', 'Empreinte SHA-256')}</span>
              <code dir="ltr">{installDone.sha256}</code>
            </div>
            <ol className="sf-consent-steps">
              <li><b>1</b><span>{tr('افتح الملف المنزّل من تنزيلات المتصفح.', 'Open the downloaded file from your browser downloads.', 'Ouvrez le fichier téléchargé.')}</span></li>
              <li><b>2</b><span>{tr('شغّله بضغطة واحدة واتركه يكمل.', 'Run it with one click and let it finish.', 'Lancez-le en un clic.')}</span></li>
              <li><b>3</b><span>{tr('سيُسطّب البرنامج ويدخل بك مباشرة بحسابك.', 'It installs the program and signs you in with your account.', 'Il installe et vous connecte.')}</span></li>
            </ol>
            <div className="sf-consent-actions">
              <button type="button" className="sf-btn sf-btn-gold !py-3.5" onClick={() => setInstallDone(null)}>
                {tr('تم، فهمت', 'Done', 'Terminé')}
              </button>
              <button type="button" className="sf-btn sf-btn-ghost !py-3.5"
                onClick={() => triggerNativeDownload(installDone.url, installDone.fileName)}>
                <Download className="w-4 h-4" />
                {tr('إعادة التنزيل', 'Download again', 'Retélécharger')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
