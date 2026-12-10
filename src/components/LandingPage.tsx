'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useApp } from '@/context/AppContext';
import {
  Menu,
  X,
  BookOpen,
  Users,
  Wallet,
  FileText,
  StickyNote,
  Receipt,
  PiggyBank,
  Package,
  BellRing,
  BarChart3,
  Shield,
  Settings,
  ArrowRight,
  LayoutDashboard,
  TrendingUp,
  Clock,
  Lock,
  UserPlus,
  LineChart,
  Layers,
  MousePointerClick,
  Activity,
  HeartHandshake,
  Calculator,
  FolderCheck,
  Store,
  Briefcase,
  ShoppingBasket,
  Truck,
  Wrench,
  Building2,
  CheckCircle2,
  ChevronDown,
  Search,
  Bell,
  ArrowUpRight,
  ArrowUp,
  ArrowDown,
  Plus,
  Headphones,
  AlertTriangle,
  QrCode,
} from 'lucide-react';

const FEATURES = [
  { icon: BookOpen, title: 'Digital KhataBook', desc: 'Maintain digital ledgers, track daily transactions and record credit and debit entries.' },
  { icon: Users, title: 'Customers CRM', desc: 'Manage customer information, history and relationships. Track customer activity.' },
  { icon: Wallet, title: 'Collect Payment', desc: 'Simplify payment collection. Generate payment requests and track payment status.' },
  { icon: FileText, title: 'Billing & Invoices', desc: 'Create professional invoices. Manage billing, tax and payment records.' },
  { icon: StickyNote, title: 'Notes & Tasks', desc: 'Organize daily business tasks. Manage notes and important reminders.' },
  { icon: Receipt, title: 'Expense Tracker', desc: 'Record and categorize business expenses. Monitor your spending.' },
  { icon: PiggyBank, title: 'Savings Goals', desc: 'Set financial goals and track your savings progress.' },
  { icon: Package, title: 'Inventory & Stock', desc: 'Manage products and stock levels. Monitor inventory movement.' },
  { icon: BellRing, title: 'Payment Reminders', desc: 'Track pending payments and send timely payment reminders.' },
  { icon: Shield, title: 'Document Vault', desc: 'Store and organize important business documents securely.' },
  { icon: BarChart3, title: 'Financial Analytics', desc: 'View business performance. Understand revenue, expenses and profitability.' },
  { icon: Settings, title: 'Settings', desc: 'Manage account preferences and business configurations.' },
];

const MARQUEE_ITEMS = [
  { icon: BookOpen, label: 'Digital KhataBook' },
  { icon: Users, label: 'Customers CRM' },
  { icon: Wallet, label: 'Collect Payment' },
  { icon: FileText, label: 'Billing & Invoices' },
  { icon: Receipt, label: 'Expense Tracker' },
  { icon: Package, label: 'Inventory & Stock' },
  { icon: BellRing, label: 'Payment Reminders' },
  { icon: BarChart3, label: 'Financial Analytics' },
  { icon: Shield, label: 'Document Vault' },
  { icon: PiggyBank, label: 'Savings Goals' },
];

const BAR_DATA = [
  { month: 'Jan', rev: 50, exp: 32 },
  { month: 'Feb', rev: 62, exp: 38 },
  { month: 'Mar', rev: 55, exp: 40 },
  { month: 'Apr', rev: 75, exp: 42 },
  { month: 'May', rev: 84, exp: 48 },
  { month: 'Jun', rev: 95, exp: 50 },
];

const WHY_ITEMS = [
  { icon: Layers, title: 'All-in-One Business Management', desc: 'Ledger, billing, stock and payments in one place.' },
  { icon: MousePointerClick, title: 'Easy-to-Use Interface', desc: 'Simple screens anyone in your shop can learn in minutes.' },
  { icon: Activity, title: 'Real-Time Financial Tracking', desc: 'Live profit, expense and cash-flow numbers.' },
  { icon: HeartHandshake, title: 'Better Customer Management', desc: 'Full history and dues of every customer.' },
  { icon: Calculator, title: 'Simplified Billing & Accounting', desc: "GST-ready invoices without an accountant's help." },
  { icon: FolderCheck, title: 'Organized Business Operations', desc: 'Tasks, notes and documents neatly arranged.' },
];

const SOLUTIONS = [
  { icon: Store, title: 'Retail & Wholesale Businesses', desc: 'Track sales, stock and supplier dues across counters.' },
  { icon: Briefcase, title: 'Small Business Owners', desc: 'Run accounts and customers without extra staff.' },
  { icon: ShoppingBasket, title: 'Shopkeepers', desc: 'Replace the udhaar copy with a digital khata.' },
  { icon: Truck, title: 'Traders & Distributors', desc: 'Manage bulk orders, invoices and collections.' },
  { icon: Wrench, title: 'Service-Based Businesses', desc: 'Bill clients and follow up on payments on time.' },
  { icon: Building2, title: 'Growing Enterprises', desc: 'Keep operations organized as your team scales.' },
];

const FREE_PERKS = [
  'Digital KhataBook & Customers CRM',
  'Billing & GST-ready invoices',
  'Expense tracker & analytics',
  'Inventory & stock management',
  'Payment reminders',
  'Document Vault & Notes',
  'Unlimited customers & entries',
  'Secure cloud backup',
];

const MASCOT_GREETINGS = [
  'Namaste! 🙏',
  'Khata sambhalo, tension nahi!',
  "Psst — it's free forever.",
  'Bas, ab Get Started dabao :)',
];

export default function LandingPage() {
  const { settings } = useApp();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [openFaqIndex, setOpenFaqIndex] = useState<number>(0);
  const [mascotHappy, setMascotHappy] = useState(false);
  const [mascotBubble, setMascotBubble] = useState('Namaste!');
  const [mascotBubbleOn, setMascotBubbleOn] = useState(false);

  const [localBrand, setLocalBrand] = useState<any>(null);

  useEffect(() => {
    try {
      const init = (window as any).__INITIAL_BRANDING__;
      const raw = localStorage.getItem('skp_global_branding');
      setLocalBrand(raw ? JSON.parse(raw) : (init || null));
    } catch {
      setLocalBrand((window as any).__INITIAL_BRANDING__ || null);
    }

    const handler = (e: any) => {
      if (e.detail) {
        setLocalBrand(e.detail);
      } else {
        try {
          const raw = localStorage.getItem('skp_global_branding');
          if (raw) setLocalBrand(JSON.parse(raw));
        } catch {}
      }
    };
    window.addEventListener('skp_branding_updated', handler);
    window.addEventListener('khatapro_branding_changed', handler);
    return () => {
      window.removeEventListener('skp_branding_updated', handler);
      window.removeEventListener('khatapro_branding_changed', handler);
    };
  }, []);

  const websiteName = (settings.websiteName || localBrand?.websiteName || 'SmartKhata').trim();
  const websiteBadgeText =
    settings.websiteBadgeText !== undefined
      ? settings.websiteBadgeText
      : localBrand?.websiteBadgeText !== undefined
      ? localBrand.websiteBadgeText
      : 'ERP';
  const websiteBadgeBg = settings.websiteBadgeBg || localBrand?.websiteBadgeBg || '';
  const websiteLogo = settings.websiteLogo || localBrand?.websiteLogo || '';
  const websiteFavicon = settings.websiteFavicon || localBrand?.websiteFavicon || websiteLogo || '';
  const websiteTagline =
    settings.websiteTagline !== undefined
      ? settings.websiteTagline
      : localBrand?.websiteTagline || 'Manage Your Business. Simplify Your Growth.';
  const fullBrandName = websiteBadgeText ? `${websiteName}${websiteBadgeText}` : websiteName;

  useEffect(() => {
    if (typeof document === 'undefined') return;
    if (fullBrandName) {
      document.title = websiteTagline ? `${fullBrandName} – ${websiteTagline}` : fullBrandName;
    }
    if (websiteFavicon) {
      let link: HTMLLinkElement | null = document.querySelector("link[rel*='icon']");
      if (!link) {
        link = document.createElement('link');
        link.rel = 'icon';
        document.head.appendChild(link);
      }
      link.href = websiteFavicon;
    }
  }, [fullBrandName, websiteTagline, websiteFavicon]);

  const faqItems = [
    {
      q: `What is ${fullBrandName}?`,
      a: `${fullBrandName} is a free, all-in-one business management platform for accounts, customers, payments, invoices, expenses and inventory.`,
    },
    {
      q: `Who can use ${fullBrandName}?`,
      a: 'Shopkeepers, traders, retailers, distributors, service providers and growing companies.',
    },
    {
      q: 'Can I manage multiple customers?',
      a: "Yes. Add unlimited customers and see each one's history, dues and activity.",
    },
    {
      q: 'Can I generate invoices?',
      a: 'Yes. Create professional invoices with tax details and track their payment status.',
    },
    {
      q: 'Can I track expenses and profits?',
      a: 'Yes. Record expenses by category and view revenue, expenses and profit in Financial Analytics.',
    },
    {
      q: `Is ${fullBrandName} suitable for small businesses?`,
      a: 'Absolutely. It is built for small businesses, and it is free for everyone.',
    },
    {
      q: 'How can I get started?',
      a: 'Click Get Started Free, create your account, set up your workspace and start adding customers and invoices.',
    },
  ];

  const router = useRouter();
  const rootRef = useRef<HTMLDivElement | null>(null);
  const [brandCursor, setBrandCursor] = useState<{ x: number; y: number; active: boolean }>({ x: 50, y: 50, active: false });
  const [activePreviewTab, setActivePreviewTab] = useState<string>('Dashboard');
  const [demoKhataCustIdx, setDemoKhataCustIdx] = useState<number>(0);
  const [demoTaskDone, setDemoTaskDone] = useState<Record<number, boolean>>({ 0: true, 1: false, 2: false });

  // Proactively prefetch /login so clicking Login or Get Started Free opens instantaneously
  useEffect(() => {
    try {
      router.prefetch('/login');
    } catch {}
  }, [router]);
  const heroRef = useRef<HTMLElement | null>(null);
  const charBtnRef = useRef<HTMLButtonElement | null>(null);
  const barsRef = useRef<HTMLDivElement | null>(null);
  const mascotSayIdxRef = useRef(-1);
  const mascotTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Scroll reveal & bar chart IntersectionObservers
  useEffect(() => {
    const container = rootRef.current;
    if (!container) return;

    const revealEls = Array.from(container.querySelectorAll('.lp-rv'));
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('in');
            io.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12 }
    );
    revealEls.forEach((el) => io.observe(el));

    let bio: IntersectionObserver | null = null;
    if (barsRef.current) {
      bio = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              entry.target.classList.add('go');
              bio?.unobserve(entry.target);
            }
          });
        },
        { threshold: 0.3 }
      );
      bio.observe(barsRef.current);
    }

    return () => {
      io.disconnect();
      bio?.disconnect();
    };
  }, []);

  // Mascot pointer-tracking, blink & idle animation
  useEffect(() => {
    const heroEl = heroRef.current;
    const ch = charBtnRef.current;
    if (!heroEl || !ch) return;

    const layers: Record<string, Element> = {};
    heroEl.querySelectorAll('[data-l]').forEach((el) => {
      const key = el.getAttribute('data-l');
      if (key) layers[key] = el;
    });

    const sat = (v: number) => v / Math.sqrt(1 + v * v);
    const appr = (c: number, t: number, dt: number, r: number) => t + (c - t) * Math.exp(-r * dt);
    const tr = (x: number, y: number) => `translate(${x.toFixed(2)} ${y.toFixed(2)})`;

    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    let still = mq.matches;
    const onMotionChange = () => {
      still = mq.matches;
    };
    mq.addEventListener?.('change', onMotionChange);

    let px = 0;
    let py = 0;
    let last = -1e9;
    let gx = 0;
    let gy = 0;
    let near = 0;
    let prev = performance.now();
    let nextBlink = prev + 1800;
    let blinkAt = -1e9;
    let vis = true;
    let rafId = 0;

    const onPointerMove = (e: PointerEvent) => {
      px = e.clientX;
      py = e.clientY;
      last = performance.now();
    };
    const onPointerDown = (e: PointerEvent) => {
      px = e.clientX;
      py = e.clientY;
      last = performance.now();
    };
    const onPointerLeave = () => {
      last = -1e9;
    };
    const onBlur = () => {
      last = -1e9;
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    document.documentElement.addEventListener('pointerleave', onPointerLeave);
    window.addEventListener('blur', onBlur);

    const frame = (now: number) => {
      rafId = window.requestAnimationFrame(frame);
      if (!vis) return;

      const dt = Math.min(0.05, (now - prev) / 1000);
      prev = now;
      const r = ch.getBoundingClientRect();
      const cx = r.left + r.width * 0.5;
      const cy = r.top + r.height * 0.48;
      let tx = 0;
      let ty = 0;
      let tn = 0;

      if (now - last <= 3500) {
        const reach = Math.max(window.innerWidth, window.innerHeight);
        tx = sat((px - cx) / (reach * 0.3));
        ty = sat((py - cy) / (reach * 0.26));
        tn = Math.max(0, 1 - Math.hypot(px - cx, py - cy) / (r.width * 0.45));
      } else if (!still) {
        const t = now / 1000;
        tx = Math.sin(t * 0.45) * 0.55 + Math.sin(t * 1.1) * 0.1;
        ty = Math.sin(t * 0.31 + 1) * 0.25;
      }

      const rate = still ? 30 : 7;
      gx = appr(gx, tx, dt, rate);
      gy = appr(gy, ty, dt, rate);
      near = appr(near, tn, dt, 8);

      const x = gx;
      const y = gy;
      const br = still ? 0 : Math.sin(now / 620) * 1.6;
      if (!still && now > nextBlink) {
        blinkAt = now;
        nextBlink = now + (Math.random() < 0.2 ? 260 : 2200 + Math.random() * 3200);
      }
      const s = (now - blinkAt) / 1000;
      const open = s < 0 || s > 0.15 ? 1 : 1 - Math.sin((Math.PI * s) / 0.15) * 0.92;
      const es = 1 + near * 0.14;
      const fy = y * (y < 0 ? 11 : 20);

      layers.body?.setAttribute('transform', tr(x * 4, br * 0.4));
      layers.head?.setAttribute('transform', `${tr(x * 10, y * 7 + br)} rotate(${(x * 4).toFixed(2)} 300 560)`);
      layers.earL?.setAttribute('transform', `${tr(-x * 7, -y * 3)} translate(138 380) scale(${(1 + x * 0.16).toFixed(3)} 1) translate(-138 -380)`);
      layers.earR?.setAttribute('transform', `${tr(-x * 7, -y * 3)} translate(462 380) scale(${(1 - x * 0.16).toFixed(3)} 1) translate(-462 -380)`);
      layers.beanie?.setAttribute('transform', tr(x * 13, y * 4));
      layers.tag?.setAttribute('transform', tr(x * 7, 0));
      layers.blush?.setAttribute('transform', tr(x * 20, y * 14));
      layers.face?.setAttribute('transform', tr(x * 28, fy));
      layers.nose?.setAttribute('transform', tr(x * 10, y * 7));
      layers.brows?.setAttribute('transform', tr(x * 3, y * 2 + Math.min(0, y) * 3 - near * 9));
      layers.eyes?.setAttribute('transform', `${tr(x * 4, y * 4)} translate(300 350) scale(${es.toFixed(3)} ${(es * open).toFixed(3)}) translate(-300 -350)`);
    };

    rafId = window.requestAnimationFrame(frame);

    let io: IntersectionObserver | null = null;
    if ('IntersectionObserver' in window) {
      io = new IntersectionObserver((entries) => {
        vis = entries[0]?.isIntersecting ?? true;
        prev = performance.now();
      });
      io.observe(heroEl);
    }

    return () => {
      window.cancelAnimationFrame(rafId);
      io?.disconnect();
      mq.removeEventListener?.('change', onMotionChange);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerdown', onPointerDown);
      document.documentElement.removeEventListener('pointerleave', onPointerLeave);
      window.removeEventListener('blur', onBlur);
      if (mascotTimerRef.current) clearTimeout(mascotTimerRef.current);
    };
  }, []);

  const handleMascotClick = () => {
    mascotSayIdxRef.current = (mascotSayIdxRef.current + 1) % MASCOT_GREETINGS.length;
    setMascotBubble(MASCOT_GREETINGS[mascotSayIdxRef.current]);
    setMascotBubbleOn(true);
    setMascotHappy(true);
    if (mascotTimerRef.current) clearTimeout(mascotTimerRef.current);
    mascotTimerRef.current = setTimeout(() => {
      setMascotHappy(false);
      setMascotBubbleOn(false);
    }, 2200);
  };

  const scrollToSection = (e: React.MouseEvent<HTMLAnchorElement>, id: string) => {
    e.preventDefault();
    setMobileMenuOpen(false);
    const target = document.getElementById(id);
    if (target) {
      target.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <div ref={rootRef} className="lp-page antialiased bg-white text-[#1B1740]">
      {/* NAV */}
      <header className="sticky top-0 z-50 bg-white/85 backdrop-blur border-b border-[#EEEDFD]">
        <nav className="max-w-7xl mx-auto px-5 h-16 flex items-center justify-between" aria-label="Main">
          <a
            href="#home"
            onClick={(e) => scrollToSection(e, 'home')}
            onMouseMove={(e) => {
              const rect = e.currentTarget.getBoundingClientRect();
              setBrandCursor({
                x: e.clientX - rect.left,
                y: e.clientY - rect.top,
                active: true,
              });
            }}
            onMouseLeave={() => setBrandCursor((p) => ({ ...p, active: false }))}
            className="relative inline-flex items-center gap-2.5 px-3 py-1.5 -ml-2 rounded-2xl overflow-hidden group border border-transparent hover:border-indigo-400/40 hover:bg-white/75 hover:shadow-[0_0_24px_rgba(99,102,241,0.28)] hover:scale-105 active:scale-95 transition-all duration-300 ease-out font-extrabold text-lg text-[#1B1740]"
          >
            <span
              className="pointer-events-none absolute inset-0 rounded-2xl transition-opacity duration-300"
              style={{
                opacity: brandCursor.active ? 1 : 0,
                background: `radial-gradient(120px circle at ${brandCursor.x}px ${brandCursor.y}px, rgba(99,102,241,0.22), rgba(168,85,247,0.12) 45%, transparent 75%)`,
              }}
            />
            {websiteLogo ? (
              <img
                src={websiteLogo}
                alt={`${fullBrandName} logo`}
                className="relative z-10 w-9 h-9 rounded-xl object-cover transition-transform duration-300 group-hover:rotate-6 group-hover:scale-110 shadow-sm"
              />
            ) : (
              <span className="relative z-10 w-9 h-9 rounded-xl bg-[#5145E8] text-white grid place-items-center font-extrabold text-base shadow-sm transition-transform duration-300 group-hover:rotate-6 group-hover:scale-110">
                {websiteName.charAt(0).toUpperCase()}
              </span>
            )}
            <span className="relative z-10 bg-gradient-to-r from-[#1B1740] via-[#5145E8] to-[#06B6D4] bg-clip-text group-hover:text-transparent transition-all duration-300">
              {websiteName}
              {websiteBadgeText && (
                <span
                  className={
                    websiteBadgeBg && websiteBadgeBg !== 'fintech-gradient-primary'
                      ? `ml-0.5 px-1.5 py-0.5 rounded-md text-xs text-white ${websiteBadgeBg}`
                      : 'text-[#5145E8]'
                  }
                >
                  {websiteBadgeText}
                </span>
              )}
            </span>
          </a>

          <ul className="hidden lg:flex items-center gap-8 text-sm font-semibold text-slate-600">
            <li><a className="hover:text-[#5145E8] transition-colors" href="#home" onClick={(e) => scrollToSection(e, 'home')}>Home</a></li>
            <li><a className="hover:text-[#5145E8] transition-colors" href="#features" onClick={(e) => scrollToSection(e, 'features')}>Features</a></li>
            <li><a className="hover:text-[#5145E8] transition-colors" href="#solutions" onClick={(e) => scrollToSection(e, 'solutions')}>Solutions</a></li>
            <li><a className="hover:text-[#5145E8] transition-colors" href="#pricing" onClick={(e) => scrollToSection(e, 'pricing')}>Pricing</a></li>
            <li><a className="hover:text-[#5145E8] transition-colors" href="#about" onClick={(e) => scrollToSection(e, 'about')}>About Us</a></li>
            <li><Link className="hover:text-[#5145E8] transition-colors" href="/contact-us">Contact</Link></li>
          </ul>

          <div className="hidden lg:flex items-center gap-3">
            <Link
              href="/login"
              className="text-sm font-semibold px-4 py-2 rounded-xl hover:bg-[#EEEDFD] text-[#1B1740] transition-colors"
            >
              Login
            </Link>
            <Link
              href="/login?mode=signup"
              className="lp-shimmer-btn text-sm font-semibold px-5 py-2.5 rounded-xl bg-[#5145E8] text-white hover:bg-[#3F34C9] shadow-lg shadow-[#5145E8]/25 transition-colors"
            >
              Get Started Free
            </Link>
          </div>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="lg:hidden p-2 rounded-lg hover:bg-[#EEEDFD] text-[#1B1740] cursor-pointer"
            aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </nav>

        {mobileMenuOpen && (
          <div className="lg:hidden border-t border-[#EEEDFD] bg-white px-5 py-4 space-y-1 text-sm font-semibold text-[#1B1740]">
            <a className="block py-2.5 hover:text-[#5145E8]" href="#home" onClick={(e) => scrollToSection(e, 'home')}>Home</a>
            <a className="block py-2.5 hover:text-[#5145E8]" href="#features" onClick={(e) => scrollToSection(e, 'features')}>Features</a>
            <a className="block py-2.5 hover:text-[#5145E8]" href="#solutions" onClick={(e) => scrollToSection(e, 'solutions')}>Solutions</a>
            <a className="block py-2.5 hover:text-[#5145E8]" href="#pricing" onClick={(e) => scrollToSection(e, 'pricing')}>Pricing</a>
            <a className="block py-2.5 hover:text-[#5145E8]" href="#about" onClick={(e) => scrollToSection(e, 'about')}>About Us</a>
            <Link className="block py-2.5 hover:text-[#5145E8]" href="/contact-us" onClick={() => setMobileMenuOpen(false)}>Contact</Link>
            <div className="flex gap-3 pt-3">
              <Link
                href="/login"
                onClick={() => setMobileMenuOpen(false)}
                className="flex-1 text-center py-2.5 rounded-xl border border-[#EEEDFD] text-[#1B1740]"
              >
                Login
              </Link>
              <Link
                href="/login?mode=signup"
                onClick={() => setMobileMenuOpen(false)}
                className="flex-1 text-center py-2.5 rounded-xl bg-[#5145E8] text-white"
              >
                Get Started Free
              </Link>
            </div>
          </div>
        )}
      </header>

      <main>
        {/* HERO · mascot poster */}
        <section id="home" ref={heroRef} className="mph-root" aria-label={`${fullBrandName} introduction`}>
          <svg className="mph-room" viewBox="0 0 1000 1000" preserveAspectRatio="none" aria-hidden="true">
            <g stroke="currentColor" strokeWidth="0.8" fill="none" opacity="0.16">
              <line x1="95.0" y1="85.0" x2="95.0" y2="865.0" /><line x1="95.0" y1="85.0" x2="6.7" y2="0.0" /><line x1="95.0" y1="865.0" x2="0.0" y2="956.5" />
              <line x1="152.9" y1="85.0" x2="152.9" y2="865.0" /><line x1="152.9" y1="85.0" x2="77.2" y2="0.0" /><line x1="152.9" y1="865.0" x2="32.7" y2="1000.0" />
              <line x1="210.7" y1="85.0" x2="210.7" y2="865.0" /><line x1="210.7" y1="85.0" x2="147.7" y2="0.0" /><line x1="210.7" y1="865.0" x2="110.6" y2="1000.0" />
              <line x1="268.6" y1="85.0" x2="268.6" y2="865.0" /><line x1="268.6" y1="85.0" x2="218.1" y2="0.0" /><line x1="268.6" y1="865.0" x2="188.5" y2="1000.0" />
              <line x1="326.4" y1="85.0" x2="326.4" y2="865.0" /><line x1="326.4" y1="85.0" x2="288.6" y2="0.0" /><line x1="326.4" y1="865.0" x2="266.3" y2="1000.0" />
              <line x1="384.3" y1="85.0" x2="384.3" y2="865.0" /><line x1="384.3" y1="85.0" x2="359.1" y2="0.0" /><line x1="384.3" y1="865.0" x2="344.2" y2="1000.0" />
              <line x1="442.1" y1="85.0" x2="442.1" y2="865.0" /><line x1="442.1" y1="85.0" x2="429.5" y2="0.0" /><line x1="442.1" y1="865.0" x2="422.1" y2="1000.0" />
              <line x1="500.0" y1="85.0" x2="500.0" y2="865.0" /><line x1="500.0" y1="85.0" x2="500.0" y2="0.0" /><line x1="500.0" y1="865.0" x2="500.0" y2="1000.0" />
              <line x1="557.9" y1="85.0" x2="557.9" y2="865.0" /><line x1="557.9" y1="85.0" x2="570.5" y2="0.0" /><line x1="557.9" y1="865.0" x2="577.9" y2="1000.0" />
              <line x1="615.7" y1="85.0" x2="615.7" y2="865.0" /><line x1="615.7" y1="85.0" x2="640.9" y2="0.0" /><line x1="615.7" y1="865.0" x2="655.8" y2="1000.0" />
              <line x1="673.6" y1="85.0" x2="673.6" y2="865.0" /><line x1="673.6" y1="85.0" x2="711.4" y2="0.0" /><line x1="673.6" y1="865.0" x2="733.7" y2="1000.0" />
              <line x1="731.4" y1="85.0" x2="731.4" y2="865.0" /><line x1="731.4" y1="85.0" x2="781.9" y2="0.0" /><line x1="731.4" y1="865.0" x2="811.5" y2="1000.0" />
              <line x1="789.3" y1="85.0" x2="789.3" y2="865.0" /><line x1="789.3" y1="85.0" x2="852.3" y2="0.0" /><line x1="789.3" y1="865.0" x2="889.4" y2="1000.0" />
              <line x1="847.1" y1="85.0" x2="847.1" y2="865.0" /><line x1="847.1" y1="85.0" x2="922.8" y2="0.0" /><line x1="847.1" y1="865.0" x2="967.3" y2="1000.0" />
              <line x1="905.0" y1="85.0" x2="905.0" y2="865.0" /><line x1="905.0" y1="85.0" x2="993.3" y2="0.0" /><line x1="905.0" y1="865.0" x2="1000.0" y2="956.5" />
              <line x1="95.0" y1="85.0" x2="905.0" y2="85.0" /><line x1="95.0" y1="85.0" x2="6.7" y2="0.0" /><line x1="905.0" y1="85.0" x2="993.3" y2="0.0" />
              <line x1="95.0" y1="155.9" x2="905.0" y2="155.9" /><line x1="95.0" y1="155.9" x2="0.0" y2="81.1" /><line x1="905.0" y1="155.9" x2="1000.0" y2="81.1" />
              <line x1="95.0" y1="226.8" x2="905.0" y2="226.8" /><line x1="95.0" y1="226.8" x2="0.0" y2="168.6" /><line x1="905.0" y1="226.8" x2="1000.0" y2="168.6" />
              <line x1="95.0" y1="297.7" x2="905.0" y2="297.7" /><line x1="95.0" y1="297.7" x2="0.0" y2="256.1" /><line x1="905.0" y1="297.7" x2="1000.0" y2="256.1" />
              <line x1="95.0" y1="368.6" x2="905.0" y2="368.6" /><line x1="95.0" y1="368.6" x2="0.0" y2="343.7" /><line x1="905.0" y1="368.6" x2="1000.0" y2="343.7" />
              <line x1="95.0" y1="439.5" x2="905.0" y2="439.5" /><line x1="95.0" y1="439.5" x2="0.0" y2="431.2" /><line x1="905.0" y1="439.5" x2="1000.0" y2="431.2" />
              <line x1="95.0" y1="510.5" x2="905.0" y2="510.5" /><line x1="95.0" y1="510.5" x2="0.0" y2="518.8" /><line x1="905.0" y1="510.5" x2="1000.0" y2="518.8" />
              <line x1="95.0" y1="581.4" x2="905.0" y2="581.4" /><line x1="95.0" y1="581.4" x2="0.0" y2="606.3" /><line x1="905.0" y1="581.4" x2="1000.0" y2="606.3" />
              <line x1="95.0" y1="652.3" x2="905.0" y2="652.3" /><line x1="95.0" y1="652.3" x2="0.0" y2="693.9" /><line x1="905.0" y1="652.3" x2="1000.0" y2="693.9" />
              <line x1="95.0" y1="723.2" x2="905.0" y2="723.2" /><line x1="95.0" y1="723.2" x2="0.0" y2="781.4" /><line x1="905.0" y1="723.2" x2="1000.0" y2="781.4" />
              <line x1="95.0" y1="794.1" x2="905.0" y2="794.1" /><line x1="95.0" y1="794.1" x2="0.0" y2="868.9" /><line x1="905.0" y1="794.1" x2="1000.0" y2="868.9" />
              <line x1="95.0" y1="865.0" x2="905.0" y2="865.0" /><line x1="95.0" y1="865.0" x2="0.0" y2="956.5" /><line x1="905.0" y1="865.0" x2="1000.0" y2="956.5" />
              <path d="M66.6 57.7H933.4V892.3H66.6Z" />
              <path d="M30.2 22.6H969.8V927.4H30.2Z" />
              <path d="M-18.4 -24.2H1018.4V974.2H-18.4Z" />
              <path d="M-87.2 -90.5H1087.2V1040.5H-87.2Z" />
              <path d="M-188.5 -188.0H1188.5V1138.0H-188.5Z" />
            </g>
          </svg>

          <div className="mph-stage">
            <div className="mph-top">
              <span className="mph-index"><b>100%</b>Free ERP</span>
              <span className="mph-tagline">Make business simple</span>
              <span className="mph-brace">{'{Khata/Billing}'}</span>
              <span className="mph-reel"><i aria-hidden="true" /><span>Made for India<br />GST-ready billing</span></span>
            </div>

            <span className="mph-rule mph-rule-l" aria-hidden="true" />
            <span className="mph-rule mph-rule-r" aria-hidden="true" />

            <div className="mph-h1" role="heading" aria-level={1} aria-label="Smart ERP Business Made Simple">
              <span className="mph-line" aria-hidden="true">
                <span className="mph-ch">S</span><span className="mph-ch">m</span><span className="mph-ch">a</span><span className="mph-ch">r</span><span className="mph-ch">t</span>
                <svg className="mph-arrow" viewBox="0 0 100 100"><path d="M14 14 L84 84 M84 30 V84 H30" /></svg>
                <span className="mph-ch">E</span><span className="mph-ch">R</span><span className="mph-ch">P</span>
                <span className="mph-badge">Free forever</span>
              </span>
              <span className="mph-line" aria-hidden="true">
                <span className="mph-ch">B</span><span className="mph-ch">u</span><span className="mph-ch">s</span><span className="mph-ch">i</span><span className="mph-ch">n</span><span className="mph-ch">e</span><span className="mph-ch">s</span><span className="mph-ch">s</span>
              </span>
              <span className="mph-line" aria-hidden="true">
                <span className="mph-ch">M</span><span className="mph-ch">a</span><span className="mph-ch">d</span>
                <span className="mph-swash">
                  <span className="mph-ch">e</span>
                  <svg viewBox="0 0 255 72" preserveAspectRatio="none">
                    <path pathLength={1} d="M6 44 C40 18 150 4 222 14 C262 20 258 48 214 58 C150 72 60 70 30 60 C10 53 20 40 60 34" />
                  </svg>
                </span>
              </span>
              <span className="mph-line mph-l4" aria-hidden="true">
                <span className="mph-ch">S</span><span className="mph-ch">i</span><span className="mph-ch">m</span><span className="mph-ch">p</span><span className="mph-ch">l</span><span className="mph-ch">e</span>
                <span className="mph-vtag"><span>Khata</span><i /></span>
                <span className="mph-bracket">
                  <svg viewBox="0 0 100 120" preserveAspectRatio="none">
                    <path className="mph-arc-t" vectorEffect="non-scaling-stroke" d="M4 16 Q50 -8 96 16" />
                    <path className="mph-arc-b" vectorEffect="non-scaling-stroke" d="M4 104 Q50 128 96 104" />
                  </svg>
                  ₹
                </span>
                <span className="mph-star">*</span>
              </span>
            </div>

            <svg className="mph-curl" viewBox="0 0 100 100" aria-hidden="true">
              <path pathLength={1} d="M92 8 C70 6 52 22 58 40 C63 56 84 52 80 36 C76 22 50 30 40 48 C32 62 26 74 16 84 M14 66 L14 86 L34 86" />
            </svg>

            <div className="mph-pill">
              <span className="mph-pill-a">Free forever*</span>
              <Link className="mph-pill-b" href="/login?mode=signup">
                Get Started<em aria-hidden="true">→</em>
              </Link>
            </div>

            <div className="mph-flower" aria-hidden="true">
              <svg viewBox="0 0 120 120">
                <path d="M60.0 10.0L61.7 10.2L63.5 10.6L65.1 11.3L66.7 12.4L68.2 13.7L69.5 15.2L70.7 17.1L71.7 19.1L72.6 21.4L73.2 23.8L73.6 26.4L73.7 29.2L73.6 32.0L73.3 35.0L72.7 38.0L71.8 41.1L70.6 44.3L68.8 47.9L71.2 45.6L73.6 43.9L75.9 42.4L78.2 41.2L80.5 40.2L82.9 39.4L85.1 38.9L87.4 38.6L89.5 38.5L91.6 38.7L93.6 39.0L95.4 39.6L97.0 40.3L98.5 41.2L99.7 42.3L100.8 43.5L101.6 44.8L102.2 46.3L102.6 47.8L102.7 49.4L102.5 51.0L102.1 52.6L101.5 54.2L100.6 55.7L99.5 57.2L98.1 58.7L96.5 60.0L94.7 61.2L92.7 62.3L90.6 63.2L88.3 64.0L85.8 64.5L83.2 64.9L80.5 65.1L77.6 65.0L74.3 64.6L77.6 66.4L80.3 68.2L82.7 70.1L84.9 72.1L86.8 74.2L88.4 76.4L89.8 78.6L91.0 80.9L91.8 83.1L92.4 85.3L92.8 87.5L92.9 89.6L92.7 91.6L92.3 93.4L91.6 95.1L90.7 96.6L89.6 97.9L88.4 99.0L86.9 99.9L85.3 100.5L83.6 100.9L81.8 101.0L79.9 100.8L78.0 100.4L76.0 99.7L74.1 98.7L72.2 97.4L70.3 95.9L68.5 94.1L66.8 92.1L65.3 89.9L63.8 87.4L62.6 84.7L61.5 81.8L60.7 78.7L60.0 75.0L59.4 78.0L58.6 80.6L57.6 83.0L56.5 85.1L55.2 87.2L53.8 89.0L52.4 90.6L50.8 92.0L49.2 93.3L47.5 94.3L45.8 95.1L44.1 95.6L42.5 95.9L40.8 96.0L39.3 95.9L37.8 95.6L36.4 95.0L35.1 94.2L34.0 93.3L33.1 92.1L32.3 90.8L31.6 89.4L31.2 87.8L31.0 86.1L31.0 84.3L31.3 82.5L31.7 80.6L32.4 78.6L33.2 76.7L34.3 74.8L35.7 72.9L37.2 71.1L38.9 69.4L40.9 67.7L43.1 66.2L45.7 64.6L42.2 65.1L39.1 65.2L36.2 65.1L33.4 64.7L30.8 64.1L28.3 63.3L26.0 62.4L23.9 61.3L21.9 60.0L20.2 58.6L18.8 57.1L17.6 55.5L16.6 53.9L15.9 52.2L15.5 50.5L15.3 48.9L15.4 47.2L15.8 45.6L16.4 44.1L17.3 42.7L18.4 41.5L19.7 40.4L21.3 39.4L23.0 38.7L25.0 38.1L27.0 37.8L29.2 37.6L31.5 37.7L33.9 38.1L36.3 38.7L38.8 39.5L41.2 40.6L43.7 41.9L46.2 43.5L48.6 45.4L51.2 47.9L49.4 44.3L48.2 41.1L47.3 38.0L46.7 35.0L46.4 32.0L46.3 29.2L46.4 26.4L46.8 23.8L47.4 21.4L48.3 19.1L49.3 17.1L50.5 15.2L51.8 13.7L53.3 12.4L54.9 11.3L56.5 10.6L58.3 10.2L60.0 10.0Z" />
                <circle cx="60" cy="60" r="4" fill="none" stroke="#1B1740" strokeWidth="2" />
              </svg>
            </div>

            <ul className="mph-services">
              <li>Digital KhataBook</li>
              <li>GST Billing</li>
              <li>Inventory</li>
              <li>Payment Reminders</li>
            </ul>

            <button
              ref={charBtnRef}
              type="button"
              onClick={handleMascotClick}
              className={`mph-char ${mascotHappy ? 'mph-happy' : ''}`}
              aria-label={`Say hi to the ${fullBrandName} mascot`}
            >
              <svg viewBox="0 0 600 720" aria-hidden="true">
                <defs>
                  <radialGradient id="mph-shade" cx="46%" cy="40%" r="62%"><stop offset="0.55" stopColor="#7a2e14" stopOpacity="0" /><stop offset="1" stopColor="#7a2e14" stopOpacity="0.34" /></radialGradient>
                  <radialGradient id="mph-hi" cx="36%" cy="30%" r="42%"><stop offset="0" stopColor="#fff" stopOpacity="0.55" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></radialGradient>
                  <radialGradient id="mph-blush"><stop offset="0" stopColor="#ff6f6f" stopOpacity="0.55" /><stop offset="1" stopColor="#ff6f6f" stopOpacity="0" /></radialGradient>
                  <radialGradient id="mph-knit" cx="38%" cy="22%" r="80%"><stop offset="0" stopColor="#fff" stopOpacity="0.2" /><stop offset="0.6" stopColor="#fff" stopOpacity="0" /><stop offset="1" stopColor="#000" stopOpacity="0.35" /></radialGradient>
                  <radialGradient id="mph-eye" cx="40%" cy="35%" r="70%"><stop offset="0" stopColor="#3a3a3c" /><stop offset="1" stopColor="#050505" /></radialGradient>
                  <radialGradient id="mph-nose" cx="42%" cy="36%" r="66%"><stop offset="0" stopColor="#ff9c82" stopOpacity="0.18" /><stop offset="1" stopColor="#b8583a" stopOpacity="0.42" /></radialGradient>
                  <linearGradient id="mph-neck" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#6b2a14" stopOpacity="0.45" /><stop offset="0.5" stopColor="#6b2a14" stopOpacity="0.08" /></linearGradient>
                  <linearGradient id="mph-cloth" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff" stopOpacity="0.1" /><stop offset="1" stopColor="#000" stopOpacity="0.3" /></linearGradient>
                  <filter id="mph-fuzz" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves={2} seed={4} result="n" /><feDisplacementMap in="SourceGraphic" in2="n" scale={4} xChannelSelector="R" yChannelSelector="G" /></filter>
                  <clipPath id="mph-mouthclip"><path d="M218 440 Q300 458 382 440 Q376 524 300 530 Q224 524 218 440 Z" /></clipPath>
                  <clipPath id="mph-cuff"><path d="M114 262 Q300 222 486 262 L490 322 Q300 286 110 322 Z" /></clipPath>
                </defs>
                <ellipse cx="300" cy="712" rx="250" ry="16" fill="#000" opacity="0.08" />
                <g data-l="body">
                  <path d="M28 730 C40 646 104 604 206 588 L394 588 C496 604 560 646 572 730 Z" fill="#5145E8" />
                  <path d="M28 730 C40 646 104 604 206 588 L394 588 C496 604 560 646 572 730 Z" fill="url(#mph-cloth)" />
                  <path d="M246 500 L354 500 L360 600 Q300 624 240 600 Z" fill="#f7cfb0" />
                  <path d="M246 500 L354 500 L360 600 Q300 624 240 600 Z" fill="url(#mph-neck)" />
                  <path d="M236 566 Q262 604 300 628 L250 668 Q214 628 194 594 Z" fill="#5145E8" />
                  <path d="M364 566 Q338 604 300 628 L350 668 Q386 628 406 594 Z" fill="#5145E8" />
                  <path d="M236 566 Q262 604 300 628 L250 668 Q214 628 194 594 Z M364 566 Q338 604 300 628 L350 668 Q386 628 406 594 Z" fill="#fff" opacity="0.07" stroke="#000" strokeOpacity="0.4" strokeWidth="2" />
                  <rect x="288" y="628" width="24" height="102" fill="#fff" opacity="0.05" stroke="#000" strokeOpacity="0.35" strokeWidth="2" />
                  <circle cx="300" cy="656" r="6" fill="#2a2a2c" stroke="#000" strokeOpacity="0.5" />
                  <circle cx="300" cy="698" r="6" fill="#2a2a2c" stroke="#000" strokeOpacity="0.5" />
                </g>
                <g data-l="head">
                  <g data-l="earL">
                    <ellipse cx="138" cy="380" rx="46" ry="60" fill="#f7cfb0" />
                    <ellipse cx="138" cy="380" rx="46" ry="60" fill="url(#mph-shade)" />
                    <path d="M150 348 Q118 360 124 392 Q130 416 150 414" fill="none" stroke="#a24c2e" strokeOpacity="0.35" strokeWidth="7" strokeLinecap="round" />
                    <ellipse cx="136" cy="392" rx="24" ry="22" fill="url(#mph-blush)" />
                  </g>
                  <g data-l="earR">
                    <ellipse cx="462" cy="380" rx="46" ry="60" fill="#f7cfb0" />
                    <ellipse cx="462" cy="380" rx="46" ry="60" fill="url(#mph-shade)" />
                    <path d="M450 348 Q482 360 476 392 Q470 416 450 414" fill="none" stroke="#a24c2e" strokeOpacity="0.35" strokeWidth="7" strokeLinecap="round" />
                    <ellipse cx="464" cy="392" rx="24" ry="22" fill="url(#mph-blush)" />
                  </g>
                  <path d="M300 150 C402 150 470 226 470 348 C470 472 396 562 300 562 C204 562 130 472 130 348 C130 226 198 150 300 150 Z" fill="#f7cfb0" />
                  <path d="M300 150 C402 150 470 226 470 348 C470 472 396 562 300 562 C204 562 130 472 130 348 C130 226 198 150 300 150 Z" fill="url(#mph-shade)" />
                  <path d="M300 150 C402 150 470 226 470 348 C470 472 396 562 300 562 C204 562 130 472 130 348 C130 226 198 150 300 150 Z" fill="url(#mph-hi)" />
                  <g data-l="blush">
                    <ellipse className="mph-bl" cx="190" cy="430" rx="44" ry="30" fill="url(#mph-blush)" />
                    <ellipse className="mph-bl" cx="410" cy="430" rx="44" ry="30" fill="url(#mph-blush)" />
                  </g>
                  <g data-l="face">
                    <g data-l="brows">
                      <g className="mph-n">
                        <path d="M198 300 Q230 282 264 294" fill="none" stroke="#3b2518" strokeWidth="22" strokeLinecap="round" />
                        <path d="M336 294 Q370 282 402 300" fill="none" stroke="#3b2518" strokeWidth="22" strokeLinecap="round" />
                      </g>
                      <g className="mph-y">
                        <path d="M198 292 Q230 270 264 286" fill="none" stroke="#3b2518" strokeWidth="22" strokeLinecap="round" />
                        <path d="M336 286 Q370 270 402 292" fill="none" stroke="#3b2518" strokeWidth="22" strokeLinecap="round" />
                      </g>
                    </g>
                    <g data-l="eyes">
                      <g className="mph-n">
                        <ellipse cx="240" cy="350" rx="25" ry="31" fill="url(#mph-eye)" />
                        <circle cx="231" cy="336" r="8.5" fill="#fff" />
                        <circle cx="250" cy="361" r="3.5" fill="#fff" opacity="0.8" />
                        <ellipse cx="360" cy="350" rx="25" ry="31" fill="url(#mph-eye)" />
                        <circle cx="351" cy="336" r="8.5" fill="#fff" />
                        <circle cx="370" cy="361" r="3.5" fill="#fff" opacity="0.8" />
                      </g>
                      <g className="mph-y">
                        <path d="M214 356 Q240 324 266 356" fill="none" stroke="#111" strokeWidth="13" strokeLinecap="round" />
                        <path d="M334 356 Q360 324 386 356" fill="none" stroke="#111" strokeWidth="13" strokeLinecap="round" />
                      </g>
                    </g>
                    <path d="M420 382 L423.5 391 L433 391.5 L425.6 397.5 L428.2 406.8 L420 401.5 L411.8 406.8 L414.4 397.5 L407 391.5 L416.5 391 Z" fill="#2a1a14" />
                    <g className="mph-mouth">
                      <path d="M218 440 Q300 458 382 440 Q376 524 300 530 Q224 524 218 440 Z" fill="#3d0f0f" />
                      <g clipPath="url(#mph-mouthclip)">
                        <ellipse cx="300" cy="530" rx="46" ry="22" fill="#d9575a" />
                        <path d="M210 436 Q300 456 390 436 L390 474 Q300 490 210 474 Z" fill="#fff" />
                        <path d="M236 516 Q300 500 364 516 L364 540 L236 540 Z" fill="#f3efe9" />
                        <path d="M262 452 V484 M300 456 V488 M338 452 V484" stroke="#000" strokeOpacity="0.08" strokeWidth="2" />
                      </g>
                      <path d="M218 440 Q300 458 382 440 Q376 524 300 530 Q224 524 218 440 Z" fill="none" stroke="#8a3524" strokeOpacity="0.45" strokeWidth="3" />
                      <path d="M208 432 Q212 442 220 446 M392 432 Q388 442 380 446" fill="none" stroke="#a24c2e" strokeOpacity="0.4" strokeWidth="4" strokeLinecap="round" />
                    </g>
                    <g data-l="nose">
                      <ellipse cx="300" cy="414" rx="28" ry="12" fill="#6b2a14" opacity="0.14" />
                      <ellipse cx="300" cy="398" rx="29" ry="26" fill="#f7cfb0" />
                      <ellipse cx="300" cy="398" rx="29" ry="26" fill="url(#mph-nose)" />
                      <ellipse cx="291" cy="387" rx="10" ry="8" fill="#fff" opacity="0.45" />
                    </g>
                  </g>
                  <g data-l="beanie">
                    <g transform="translate(0 -22)">
                      <g filter="url(#mph-fuzz)">
                        <path d="M126 300 C112 168 196 88 300 88 C404 88 488 168 474 300 Z" fill="#1B1740" />
                        <path d="M126 300 C112 168 196 88 300 88 C404 88 488 168 474 300 Z" fill="url(#mph-knit)" />
                        <path d="M114 262 Q300 222 486 262 L490 322 Q300 286 110 322 Z" fill="#1B1740" />
                        <g clipPath="url(#mph-cuff)" stroke="#fff" strokeOpacity="0.08" strokeWidth="5">
                          {[112, 123.4, 134.8, 146.2, 157.6, 169, 180.4, 191.8, 203.2, 214.6, 226, 237.4, 248.8, 260.2, 271.6, 283, 294.4, 305.8, 317.2, 328.6, 340, 351.4, 362.8, 374.2, 385.6, 397, 408.4, 419.8, 431.2, 442.6, 454, 465.4, 476.8, 488.2].map((lx) => (
                            <line key={lx} x1={lx} y1="220" x2={lx} y2="330" />
                          ))}
                        </g>
                        <path d="M114 262 Q300 222 486 262 L490 322 Q300 286 110 322 Z" fill="#000" opacity="0.18" />
                        <path d="M112 292 Q300 254 488 292" fill="none" stroke="#000" strokeOpacity="0.25" strokeWidth="3" />
                      </g>
                      <g data-l="tag">
                        <g className="mph-tagwig">
                          <g transform="rotate(-7 190 272)">
                            <rect x="172" y="238" width="36" height="64" rx="5" fill="#F5B942" />
                            <rect x="172" y="238" width="36" height="64" rx="5" fill="url(#mph-cloth)" />
                            <rect x="177" y="243" width="26" height="54" rx="3" fill="none" stroke="#fff" strokeOpacity="0.5" strokeWidth="1.6" strokeDasharray="3 3" />
                            <text x="190" y="279" textAnchor="middle" fontSize="24" fontWeight="800" fill="#1B1740" fillOpacity="0.85" fontFamily="Plus Jakarta Sans, Arial, sans-serif">₹</text>
                          </g>
                        </g>
                      </g>
                    </g>
                  </g>
                </g>
              </svg>
              <span className="mph-bubble" data-on={mascotBubbleOn ? 'true' : 'false'} aria-live="polite">
                {mascotBubble}
              </span>
            </button>
          </div>
        </section>

        {/* MARQUEE */}
        <div className="border-y border-[#EEEDFD] bg-white py-4 overflow-hidden" aria-hidden="true">
          <div className="lp-marq">
            {[...MARQUEE_ITEMS, ...MARQUEE_ITEMS].map((item, idx) => {
              const Icon = item.icon;
              return (
                <span key={`${item.label}-${idx}`} className="lp-mq text-[#1B1740]">
                  <Icon className="w-4 h-4 text-[#5145E8]" />
                  {item.label}
                </span>
              );
            })}
          </div>
        </div>

        {/* FEATURES */}
        <section id="features" className="py-14 sm:py-20 bg-white">
          <div className="max-w-7xl mx-auto px-5">
            <div className="max-w-2xl mx-auto text-center">
              <h2 className="lp-rv text-3xl sm:text-4xl font-extrabold tracking-tight text-[#1B1740]">
                Everything You Need to Run Your Business
              </h2>
              <p className="mt-3 text-slate-600">
                Twelve connected modules, one login. No juggling between apps and notebooks.
              </p>
            </div>
            <div className="mt-12 grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
              {FEATURES.map((f, i) => {
                const Icon = f.icon;
                return (
                  <article
                    key={f.title}
                    className="lp-card lp-rv p-5 sm:p-6 group"
                    style={{ animationDelay: `${(i % 4) * 90}ms` }}
                  >
                    <div className="w-12 h-12 rounded-xl bg-[#EEEDFD] text-[#5145E8] grid place-items-center group-hover:bg-[#5145E8] group-hover:text-white transition">
                      <Icon className="w-5 h-5" />
                    </div>
                    <h3 className="mt-5 font-bold text-lg text-[#1B1740]">{f.title}</h3>
                    <p className="mt-2 text-sm text-slate-600 leading-relaxed">{f.desc}</p>
                    <Link
                      href="/login?mode=signup"
                      className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-[#5145E8]"
                    >
                      Learn More <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition" />
                    </Link>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        {/* DASHBOARD PREVIEW (Authentic SmartKhata Liquid Glass UI with Dummy Data) */}
        <section className="py-12 sm:py-16">
          <div className="max-w-7xl mx-auto px-4 sm:px-6">
            <div className="max-w-2xl mx-auto text-center">
              <h2 className="lp-rv text-3xl sm:text-4xl font-extrabold tracking-tight text-[#1B1740]">
                Your Entire Business at One Glance
              </h2>
              <p className="mt-3 text-slate-600 text-sm sm:text-base">
                Sales, expenses, customers and pending invoices on a single screen.
              </p>
            </div>

            {/* Authentic App Shell Frame */}
            <div className="mt-10 rounded-3xl overflow-hidden border border-white/80 shadow-2xl shadow-indigo-500/15 bg-gradient-to-br from-[#dbeafe] via-[#ede9fe] to-[#cffafe] relative">
              {/* Subtle Ambient Orbs inside Preview Frame */}
              <div className="pointer-events-none absolute -top-16 -left-16 w-64 h-64 rounded-full bg-sky-400/35 blur-3xl" />
              <div className="pointer-events-none absolute top-1/3 right-0 w-72 h-72 rounded-full bg-purple-400/30 blur-3xl" />
              <div className="pointer-events-none absolute -bottom-12 left-1/3 w-64 h-64 rounded-full bg-teal-300/30 blur-3xl" />

              {/* Preview Top Navbar */}
              <div className="relative z-10 flex items-center justify-between gap-3 px-3 sm:px-5 py-2.5 bg-white/65 backdrop-blur-md border-b border-white/80">
                <div className="flex items-center gap-2 min-w-0">
                  {websiteLogo ? (
                    <img src={websiteLogo} className="w-7 h-7 rounded-lg object-cover shrink-0" alt="" />
                  ) : (
                    <span className="w-7 h-7 rounded-lg bg-indigo-600 text-white grid place-items-center text-xs font-extrabold shrink-0">
                      {(websiteName || 'S').charAt(0).toUpperCase()}
                    </span>
                  )}
                  <span className="font-black text-xs sm:text-sm bg-gradient-to-r from-indigo-600 via-purple-600 to-pink-500 bg-clip-text text-transparent truncate">
                    {websiteName || 'SmartKhata'}
                  </span>
                </div>

                <div className="hidden sm:flex items-center justify-between w-64 md:w-80 px-3 py-1.5 rounded-xl bg-white/70 border border-white/90 text-[11px] text-slate-700 font-medium shadow-2xs">
                  <span className="flex items-center gap-1.5 truncate">
                    <Search className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                    <span className="truncate">Search ledger, invoices, customers...</span>
                  </span>
                  <kbd className="px-1.5 py-0.5 text-[9px] font-mono bg-white rounded border border-slate-200 text-slate-700 font-bold">⌘K</kbd>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <div className="w-7 h-7 rounded-xl bg-white/75 border border-white/90 flex items-center justify-center text-slate-700">
                    <Bell className="w-3.5 h-3.5" />
                  </div>
                  <div className="relative w-7 h-7 rounded-full bg-gradient-to-tr from-indigo-600 to-cyan-500 text-white text-[11px] font-black flex items-center justify-center shadow-sm">
                    A
                    <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-500 ring-2 ring-white" />
                  </div>
                </div>
              </div>

              {/* Preview Body: Responsive Sidebar + Real Dashboard Grid */}
              <div className="relative z-10 flex flex-col md:flex-row">
                {/* Desktop Crisp Liquid Glass Sidebar (All 13 Interactive Demo Modules) */}
                <div className="hidden md:flex w-48 lg:w-52 shrink-0 flex-col justify-between p-2.5 bg-white/60 backdrop-blur-md border-r border-white/80 select-none">
                  <div className="space-y-1">
                    {[
                      { label: 'Dashboard', icon: LayoutDashboard },
                      { label: 'Digital KhataBook', icon: BookOpen, badge: 'CORE' },
                      { label: 'Customers CRM', icon: Users },
                      { label: 'Collect Payment', icon: QrCode },
                      { label: 'Billing & Invoices', icon: FileText },
                      { label: 'Notes & Tasks', icon: StickyNote, badge: 'NEW' },
                      { label: 'Expense Tracker', icon: Receipt },
                      { label: 'Savings Goals', icon: PiggyBank },
                      { label: 'Inventory & Stock', icon: Package },
                      { label: 'Payment Reminders', icon: BellRing },
                      { label: 'Document Vault', icon: Shield },
                      { label: 'Financial Analytics', icon: LineChart },
                      { label: 'Settings', icon: Settings },
                    ].map((item) => {
                      const Icon = item.icon;
                      const isActive = activePreviewTab === item.label;
                      return (
                        <button
                          key={item.label}
                          type="button"
                          onClick={() => setActivePreviewTab(item.label)}
                          className={`w-full flex items-center gap-2 px-3 py-1.5 rounded-xl text-[11px] font-bold transition-all cursor-pointer text-left ${
                            isActive
                              ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/25'
                              : 'text-slate-900 hover:bg-white/75 hover:translate-x-0.5'
                          }`}
                        >
                          <Icon className={`w-3.5 h-3.5 shrink-0 ${isActive ? 'text-white' : 'text-slate-800'}`} />
                          <span className="truncate">{item.label}</span>
                          {item.badge && (
                            <span
                              className={`ml-auto text-[8px] font-extrabold px-1.5 py-0.5 rounded ${
                                isActive
                                  ? 'bg-white/20 text-white'
                                  : 'bg-indigo-50 text-indigo-600 border border-indigo-200/70'
                              }`}
                            >
                              {item.badge}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                  <div className="pt-2 mt-2 border-t border-white/70 flex items-center justify-between px-2 text-[9px] font-bold text-slate-700">
                    <span className="flex items-center gap-1">
                      <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                      <span>100% Secure</span>
                    </span>
                    <span className="font-mono">v1.0 ERP</span>
                  </div>
                </div>

                {/* Mobile Compact Interactive Module Strip */}
                <div className="flex md:hidden items-center gap-1.5 px-3 py-2 overflow-x-auto bg-white/55 border-b border-white/80 no-scrollbar">
                  {[
                    { label: 'Dashboard', short: 'Dashboard', icon: LayoutDashboard },
                    { label: 'Digital KhataBook', short: 'KhataBook', icon: BookOpen },
                    { label: 'Customers CRM', short: 'CRM', icon: Users },
                    { label: 'Collect Payment', short: 'Collect', icon: QrCode },
                    { label: 'Billing & Invoices', short: 'Invoices', icon: FileText },
                    { label: 'Notes & Tasks', short: 'Notes', icon: StickyNote },
                    { label: 'Expense Tracker', short: 'Expenses', icon: Receipt },
                    { label: 'Savings Goals', short: 'Savings', icon: PiggyBank },
                    { label: 'Inventory & Stock', short: 'Stock', icon: Package },
                    { label: 'Payment Reminders', short: 'Reminders', icon: BellRing },
                    { label: 'Document Vault', short: 'Vault', icon: Shield },
                    { label: 'Financial Analytics', short: 'Analytics', icon: LineChart },
                    { label: 'Settings', short: 'Settings', icon: Settings },
                  ].map((m) => {
                    const Icon = m.icon;
                    const isActive = activePreviewTab === m.label;
                    return (
                      <button
                        key={m.label}
                        type="button"
                        onClick={() => setActivePreviewTab(m.label)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10px] font-bold shrink-0 cursor-pointer transition-all ${
                          isActive
                            ? 'bg-indigo-600 text-white shadow-xs'
                            : 'bg-white/75 text-slate-900 border border-white/80'
                        }`}
                      >
                        <Icon className="w-3 h-3" />
                        <span>{m.short}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Main Dashboard / Interactive Module Content */}
                <div className="flex-1 p-3 sm:p-5 space-y-3.5 min-w-0">
                  {activePreviewTab === 'Dashboard' && (
                    <>
                  {/* Top 4 KPI Liquid Glass Cards */}
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
                    {/* KHATA */}
                    <div className="rounded-2xl p-3 bg-white/60 backdrop-blur-md border border-white/85 shadow-sm">
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-600">KHATA</span>
                        <span className="w-6 h-6 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
                          <ArrowUpRight className="w-3.5 h-3.5" />
                        </span>
                      </div>
                      <div className="text-lg sm:text-xl font-black text-emerald-600">₹1,42,500</div>
                      <div className="flex items-center justify-between mt-1.5 text-[10px] font-bold">
                        <span className="flex items-center gap-1.5 truncate">
                          <span className="text-rose-500 flex items-center"><ArrowUp className="w-2.5 h-2.5" />₹2.18L</span>
                          <span className="text-slate-400">•</span>
                          <span className="text-emerald-600 flex items-center"><ArrowDown className="w-2.5 h-2.5" />₹75.5K</span>
                        </span>
                        <span className="w-5 h-5 rounded-md bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0">
                          <BookOpen className="w-3 h-3" />
                        </span>
                      </div>
                    </div>

                    {/* EXPENSES */}
                    <div className="rounded-2xl p-3 bg-white/60 backdrop-blur-md border border-white/85 shadow-sm">
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-[10px] font-extrabold uppercase tracking-wider text-rose-600">EXPENSES</span>
                        <span className="w-6 h-6 rounded-lg bg-rose-50 text-rose-600 flex items-center justify-center">
                          <Wallet className="w-3.5 h-3.5" />
                        </span>
                      </div>
                      <div className="text-lg sm:text-xl font-black text-rose-600">₹34,200</div>
                      <div className="flex items-center justify-between mt-1.5 text-[10px] font-semibold text-slate-700">
                        <span className="truncate">W: ₹8,400 • D: ₹1,250</span>
                        <span className="w-5 h-5 rounded-md bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
                          <Receipt className="w-3 h-3" />
                        </span>
                      </div>
                    </div>

                    {/* NET AMOUNT */}
                    <div className="rounded-2xl p-3 bg-white/60 backdrop-blur-md border border-white/85 shadow-sm">
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-900">NET AMOUNT</span>
                        <span className="w-6 h-6 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
                          <Plus className="w-3.5 h-3.5" />
                        </span>
                      </div>
                      <div className="text-lg sm:text-xl font-black text-emerald-600">₹1,08,300</div>
                      <div className="flex items-center justify-between mt-1.5 text-[9.5px] font-bold">
                        <span className="truncate text-emerald-600">K: ₹1.42L • <span className="text-rose-500">E: ₹34.2K</span></span>
                        <span className="w-5 h-5 rounded-md bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
                          <TrendingUp className="w-3 h-3" />
                        </span>
                      </div>
                    </div>

                    {/* ONLINE COLLECTIONS */}
                    <div className="rounded-2xl p-3 bg-white/60 backdrop-blur-md border border-white/85 shadow-sm">
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-900 truncate">ONLINE COLLECTIONS</span>
                        <span className="w-6 h-6 rounded-lg bg-cyan-50 text-cyan-600 flex items-center justify-center">
                          <QrCode className="w-3.5 h-3.5" />
                        </span>
                      </div>
                      <div className="text-lg sm:text-xl font-black text-slate-900">₹48,900</div>
                      <div className="flex items-center justify-between mt-1.5 text-[10px] font-semibold text-slate-700">
                        <span className="truncate">Payment Collection Hub</span>
                        <span className="px-1.5 py-0.5 rounded bg-cyan-50 text-cyan-700 font-bold text-[9px] border border-cyan-200">Hub</span>
                      </div>
                    </div>
                  </div>

                  {/* Live Support Strip */}
                  <div className="rounded-2xl px-3.5 py-2 bg-white/60 backdrop-blur-md border border-white/85 shadow-xs flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    <div className="flex items-center gap-2 font-extrabold text-slate-900">
                      <span className="w-6 h-6 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
                        <Headphones className="w-3.5 h-3.5" />
                      </span>
                      <span>Live Support &amp; Help Desk</span>
                      <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[9px] font-bold">• Online 24/7</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-[9.5px] font-bold">
                      <span className="px-2 py-0.5 rounded-full bg-rose-50 text-rose-600">• 0 Alerts</span>
                      <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700">• 2 Open</span>
                      <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-700">• 1 In Progress</span>
                      <span className="px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700">• 14 Solved</span>
                    </div>
                  </div>

                  {/* Middle Row: Top Pending Accounts & Expense Category Breakdown */}
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                    <div className="rounded-2xl p-4 bg-white/60 backdrop-blur-md border border-white/85 shadow-sm space-y-3">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2">
                          <span className="font-extrabold text-xs sm:text-sm text-slate-900">Top Pending Accounts</span>
                          <span className="px-2 py-0.5 rounded-full bg-rose-50 text-rose-600 text-[9px] font-bold">Pending</span>
                        </div>
                        <span className="text-[11px] font-bold text-indigo-600">View Khata →</span>
                      </div>
                      <div className="divide-y divide-slate-200/60 text-xs">
                        {[
                          { name: 'Verma Traders', phone: '9876543210', due: '₹18,200', init: 'VT' },
                          { name: 'Mehta Electronics', phone: '9823411209', due: '₹14,500', init: 'ME' },
                          { name: 'Sharma Kirana Store', phone: '9765091234', due: '₹9,800', init: 'SK' },
                        ].map((acc) => (
                          <div key={acc.name} className="py-2 flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span className="w-7 h-7 rounded-xl bg-gradient-to-tr from-rose-500 to-amber-500 text-white text-[10px] font-black flex items-center justify-center shrink-0">
                                {acc.init}
                              </span>
                              <div className="min-w-0">
                                <p className="font-bold text-slate-900 truncate">{acc.name}</p>
                                <p className="text-[10px] text-slate-600 font-mono">{acc.phone}</p>
                              </div>
                            </div>
                            <span className="px-2 py-0.5 rounded-lg bg-rose-50 text-rose-600 font-mono font-extrabold text-[11px] shrink-0">
                              Due: {acc.due}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="rounded-2xl p-4 bg-white/60 backdrop-blur-md border border-white/85 shadow-sm flex flex-col justify-between space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="font-extrabold text-xs sm:text-sm text-slate-900">Expense Category Breakdown</span>
                        <span className="text-[11px] font-bold text-indigo-600">View All</span>
                      </div>
                      <div className="space-y-2.5 text-xs">
                        {[
                          { cat: 'Inventory & Stock Purchase', amt: '₹18,400', pct: '54%', color: 'bg-indigo-600' },
                          { cat: 'Shop Rent & Electricity', amt: '₹10,000', pct: '29%', color: 'bg-rose-500' },
                          { cat: 'Logistics & Delivery Fuel', amt: '₹5,800', pct: '17%', color: 'bg-amber-500' },
                        ].map((e) => (
                          <div key={e.cat}>
                            <div className="flex justify-between font-bold text-slate-900 mb-1 text-[11px]">
                              <span className="truncate">{e.cat}</span>
                              <span className="font-mono shrink-0">{e.amt}</span>
                            </div>
                            <div className="h-1.5 rounded-full bg-slate-200/80 overflow-hidden">
                              <div className={`h-full rounded-full ${e.color}`} style={{ width: e.pct }} />
                            </div>
                          </div>
                        ))}
                      </div>
                      <div className="pt-2 border-t border-slate-200/70 flex items-center justify-between text-[11px] font-bold text-slate-800">
                        <span>Total Monthly Burn</span>
                        <span className="font-mono text-rose-600">₹34,200</span>
                      </div>
                    </div>
                  </div>

                  {/* Bottom Row: Low Stock Thresholds & Savings & Reserve Progress */}
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                    <div className="rounded-2xl p-3.5 bg-white/60 backdrop-blur-md border border-white/85 shadow-sm space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="font-extrabold text-xs text-slate-900 flex items-center gap-1.5">
                          <AlertTriangle className="w-3.5 h-3.5 text-amber-500" />
                          <span>Low Stock Thresholds</span>
                        </span>
                        <span className="text-[11px] font-bold text-indigo-600">View All</span>
                      </div>
                      <div className="flex flex-wrap gap-2 text-[11px]">
                        <span className="px-2.5 py-1 rounded-xl bg-amber-50 text-amber-800 font-bold border border-amber-200/70">
                          Thermal Billing Rolls • 4 left
                        </span>
                        <span className="px-2.5 py-1 rounded-xl bg-rose-50 text-rose-700 font-bold border border-rose-200/70">
                          Packaging Tape Pack • 2 left
                        </span>
                      </div>
                    </div>

                    <div className="rounded-2xl p-3.5 bg-white/60 backdrop-blur-md border border-white/85 shadow-sm space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="font-extrabold text-xs text-slate-900 flex items-center gap-1.5">
                          <PiggyBank className="w-3.5 h-3.5 text-emerald-600" />
                          <span>Savings &amp; Reserve Progress</span>
                        </span>
                        <span className="text-[11px] font-bold text-indigo-600">View All</span>
                      </div>
                      <div>
                        <div className="flex justify-between text-[11px] font-bold text-slate-900 mb-1">
                          <span>Business Emergency Reserve</span>
                          <span className="font-mono text-emerald-600">₹1,65,000 / ₹2,50,000</span>
                        </div>
                        <div className="h-2 rounded-full bg-slate-200/80 overflow-hidden">
                          <div className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-500" style={{ width: '66%' }} />
                        </div>
                      </div>
                    </div>
                  </div>
                    </>
                  )}

                  {activePreviewTab === 'Digital KhataBook' && (() => {
                    const demoCustomers = [
                      { name: 'Verma Traders', phone: '9876543210', due: '₹18,200 DUE', rec: '₹42,000', giv: '₹60,200', txns: [{ t: 'gave', amt: '₹24,200', note: 'Wholesale stock supply', dt: 'Today, 11:20 AM' }, { t: 'got', amt: '₹6,000', note: 'UPI Settlement #6704', dt: 'Yesterday, 04:15 PM' }] },
                      { name: 'Mehta Electronics', phone: '9823411209', due: '₹14,500 DUE', rec: '₹30,500', giv: '₹45,000', txns: [{ t: 'gave', amt: '₹14,500', note: 'LED Display Units', dt: '09 Dec, 02:30 PM' }, { t: 'got', amt: '₹15,000', note: 'Cash Payment Received', dt: '07 Dec, 06:10 PM' }] },
                      { name: 'Sharma Kirana Store', phone: '9765091234', due: '₹9,800 DUE', rec: '₹18,200', giv: '₹28,000', txns: [{ t: 'gave', amt: '₹9,800', note: 'Monthly grocery lot', dt: '08 Dec, 01:00 PM' }] },
                    ];
                    const activeC = demoCustomers[demoKhataCustIdx] || demoCustomers[0];
                    return (
                      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
                        <div className="lg:col-span-5 rounded-2xl p-3 bg-white/60 backdrop-blur-md border border-white/85 space-y-2">
                          <div className="flex items-center justify-between text-xs font-extrabold text-slate-900">
                            <span>ALL CUSTOMERS (3)</span>
                            <span className="px-2 py-0.5 rounded-lg bg-indigo-600 text-white text-[10px]">+ Add</span>
                          </div>
                          <div className="space-y-1.5">
                            {demoCustomers.map((c, idx) => (
                              <button
                                key={c.name}
                                type="button"
                                onClick={() => setDemoKhataCustIdx(idx)}
                                className={`w-full p-2.5 rounded-xl flex items-center justify-between text-left cursor-pointer transition-all ${
                                  demoKhataCustIdx === idx ? 'bg-indigo-50/90 border border-indigo-300 shadow-xs' : 'bg-white/60 border border-white/80 hover:bg-white/85'
                                }`}
                              >
                                <div className="min-w-0">
                                  <p className="text-xs font-extrabold text-slate-900 truncate">{c.name}</p>
                                  <p className="text-[10px] text-slate-600 font-mono">{c.phone}</p>
                                </div>
                                <span className="text-[10px] font-extrabold text-rose-600 shrink-0">{c.due}</span>
                              </button>
                            ))}
                          </div>
                        </div>
                        <div className="lg:col-span-7 rounded-2xl p-3.5 bg-white/60 backdrop-blur-md border border-white/85 flex flex-col justify-between space-y-3">
                          <div className="flex items-center justify-between border-b border-slate-200/70 pb-2">
                            <div>
                              <p className="text-xs font-black text-slate-900">{activeC.name}</p>
                              <p className="text-[10px] text-emerald-600 font-bold">↓ Received: {activeC.rec} &nbsp;•&nbsp; <span className="text-rose-600">↑ Given: {activeC.giv}</span></p>
                            </div>
                            <span className="px-2 py-0.5 rounded-full bg-rose-50 text-rose-600 text-[10px] font-extrabold">{activeC.due}</span>
                          </div>
                          <div className="space-y-2">
                            {activeC.txns.map((tx, i) => (
                              <div key={i} className={`flex ${tx.t === 'gave' ? 'justify-end' : 'justify-start'}`}>
                                <div className="max-w-[85%] rounded-2xl px-3 py-2 bg-white/85 border border-white shadow-xs text-xs">
                                  <div className="flex items-center justify-between gap-4">
                                    <span className={`font-black ${tx.t === 'gave' ? 'text-rose-600' : 'text-emerald-600'}`}>
                                      {tx.t === 'gave' ? `↑ ${tx.amt}` : `↓ ${tx.amt}`}
                                    </span>
                                    <span className="text-[9px] text-slate-500">{tx.dt}</span>
                                  </div>
                                  <p className="text-[11px] text-slate-800 font-medium mt-0.5">{tx.note}</p>
                                </div>
                              </div>
                            ))}
                          </div>
                          <div className="grid grid-cols-2 gap-2 pt-1">
                            <div className="py-1.5 rounded-xl bg-emerald-50 text-emerald-700 font-extrabold text-[11px] text-center border border-emerald-200">↓ Received</div>
                            <div className="py-1.5 rounded-xl bg-rose-50 text-rose-700 font-extrabold text-[11px] text-center border border-rose-200">↑ Given</div>
                          </div>
                        </div>
                      </div>
                    );
                  })()}

                  {activePreviewTab === 'Customers CRM' && (
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <h3 className="text-xs sm:text-sm font-black text-slate-900">Customers CRM &amp; Cloud Drive (Demo)</h3>
                        <span className="px-2.5 py-1 rounded-xl bg-indigo-600 text-white text-[10px] font-bold">+ Add Customer</span>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        {[
                          { name: 'Verma Traders', biz: 'Verma Wholesale Co.', phone: '9876543210', due: '₹18,200', limit: '₹50,000', files: '4 Files • 50 MB' },
                          { name: 'Mehta Electronics', biz: 'Mehta Tech Hub', phone: '9823411209', due: '₹14,500', limit: '₹40,000', files: '2 Files • 50 MB' },
                          { name: 'Patel Foods', biz: 'Patel Agro Mart', phone: '9911223344', due: 'Settled', limit: '₹75,000', files: '6 Files • 50 MB' },
                        ].map((c) => (
                          <div key={c.name} className="rounded-2xl p-3 bg-white/65 backdrop-blur-md border border-white/85 space-y-2 text-xs">
                            <div className="flex items-center justify-between">
                              <span className="font-black text-slate-900">{c.name}</span>
                              <span className="px-1.5 py-0.5 rounded bg-amber-50 text-amber-700 text-[9px] font-bold">VAULT</span>
                            </div>
                            <p className="text-[10px] text-slate-600">{c.biz} • {c.phone}</p>
                            <div className="flex items-center justify-between pt-1 border-t border-slate-200/70 text-[10px] font-bold">
                              <span className={c.due === 'Settled' ? 'text-emerald-600' : 'text-rose-600'}>Bal: {c.due}</span>
                              <span className="text-indigo-600">{c.files}</span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {activePreviewTab === 'Collect Payment' && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="rounded-2xl p-4 bg-white/65 backdrop-blur-md border border-white/85 flex flex-col items-center text-center space-y-2">
                        <span className="px-3 py-0.5 rounded-full bg-indigo-600 text-white text-[10px] font-bold">Default UPI &amp; QR • 0% Fee</span>
                        <div className="w-28 h-28 rounded-2xl bg-white p-2 border border-slate-200 flex items-center justify-center shadow-inner">
                          <QrCode className="w-20 h-20 text-slate-900" />
                        </div>
                        <p className="text-xs font-black text-slate-900">UPI: smartkhata@ybl</p>
                        <p className="text-[10px] text-slate-600">Auto-settlement via Cashfree, Razorpay &amp; UPI PG</p>
                      </div>
                      <div className="rounded-2xl p-4 bg-white/65 backdrop-blur-md border border-white/85 space-y-2.5">
                        <p className="text-xs font-black text-slate-900">Payment Collection Ledger &amp; Inflow</p>
                        {[
                          { payer: 'Verma Traders', mode: 'UPI PG', amt: '+₹12,000', ref: '#67048921' },
                          { payer: 'Mehta Electronics', mode: 'Cashfree PG', amt: '+₹24,900', ref: '#CF982311' },
                          { payer: 'Gupta Stores', mode: 'Razorpay PG', amt: '+₹12,000', ref: '#RZP44120' },
                        ].map((p) => (
                          <div key={p.ref} className="p-2 rounded-xl bg-white/75 border border-white flex items-center justify-between text-xs">
                            <div>
                              <p className="font-bold text-slate-900">{p.payer}</p>
                              <p className="text-[9.5px] text-slate-600">{p.mode} • {p.ref}</p>
                            </div>
                            <span className="font-mono font-black text-emerald-600">{p.amt}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {activePreviewTab === 'Billing & Invoices' && (
                    <div className="rounded-2xl p-4 bg-white/65 backdrop-blur-md border border-white/85 space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs sm:text-sm font-black text-slate-900">GST Billing &amp; Invoicing (Demo)</span>
                        <span className="px-2.5 py-1 rounded-xl bg-indigo-600 text-white text-[10px] font-bold">+ Create Invoice</span>
                      </div>
                      <div className="space-y-2 text-xs">
                        {[
                          { id: 'SKP/2026/1042', cust: 'Verma Traders', date: '10 Dec 2026', amt: '₹18,200', status: 'PAID' },
                          { id: 'SKP/2026/1041', cust: 'Mehta Electronics', date: '09 Dec 2026', amt: '₹26,500', status: 'UNPAID' },
                          { id: 'SKP/2026/1040', cust: 'Patel Foods', date: '08 Dec 2026', amt: '₹11,450', status: 'PAID' },
                        ].map((inv) => (
                          <div key={inv.id} className="p-2.5 rounded-xl bg-white/75 border border-white flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <span className="font-mono font-extrabold text-indigo-700">{inv.id}</span>
                              <span className="mx-2 text-slate-400">•</span>
                              <span className="font-bold text-slate-900">{inv.cust}</span>
                            </div>
                            <div className="flex items-center gap-2.5">
                              <span className="text-[10px] text-slate-600">{inv.date}</span>
                              <span className="font-mono font-black text-slate-900">{inv.amt}</span>
                              <span className={`px-2 py-0.5 rounded-full text-[9px] font-black ${inv.status === 'PAID' ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700'}`}>
                                {inv.status}
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {activePreviewTab === 'Notes & Tasks' && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="rounded-2xl p-3.5 bg-white/65 backdrop-blur-md border border-white/85 space-y-2">
                        <p className="text-xs font-black text-slate-900">Pinned Business Notes</p>
                        <div className="p-2.5 rounded-xl bg-amber-50/80 border border-amber-200/80 text-xs">
                          <p className="font-extrabold text-slate-900">GST Filing Checklist (Q3)</p>
                          <p className="text-[10.5px] text-slate-700 mt-0.5">Collect B2B purchase invoices from Sharma Distributors before 20th.</p>
                        </div>
                        <div className="p-2.5 rounded-xl bg-indigo-50/80 border border-indigo-200/80 text-xs">
                          <p className="font-extrabold text-slate-900">Vendor Rate Contract</p>
                          <p className="text-[10.5px] text-slate-700 mt-0.5">2% cash discount negotiated on bulk thermal rolls.</p>
                        </div>
                      </div>
                      <div className="rounded-2xl p-3.5 bg-white/65 backdrop-blur-md border border-white/85 space-y-2">
                        <p className="text-xs font-black text-slate-900">Interactive Daily Tasks (Click to toggle)</p>
                        {['Verify UPI PG webhook settlement', 'Send invoice SKP/2026/1041 reminder', 'Restock packaging tape pack'].map((task, idx) => (
                          <button
                            key={task}
                            type="button"
                            onClick={() => setDemoTaskDone((prev) => ({ ...prev, [idx]: !prev[idx] }))}
                            className="w-full p-2 rounded-xl bg-white/75 border border-white flex items-center gap-2 text-left text-xs cursor-pointer hover:bg-white"
                          >
                            <span className={`w-4 h-4 rounded flex items-center justify-center text-[10px] font-bold ${demoTaskDone[idx] ? 'bg-emerald-600 text-white' : 'border border-slate-400 text-transparent'}`}>✓</span>
                            <span className={`font-semibold ${demoTaskDone[idx] ? 'line-through text-slate-500' : 'text-slate-900'}`}>{task}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {activePreviewTab === 'Expense Tracker' && (
                    <div className="rounded-2xl p-4 bg-white/65 backdrop-blur-md border border-white/85 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs sm:text-sm font-black text-slate-900">Expense Tracker &amp; Burn Log (Demo)</span>
                        <span className="font-mono text-xs font-black text-rose-600">Total: ₹34,200</span>
                      </div>
                      {[
                        { title: 'Inventory & Stock Purchase', cat: 'Stock', dt: '10 Dec 2026', amt: '₹18,400' },
                        { title: 'Shop Rent & Electricity', cat: 'Rent', dt: '05 Dec 2026', amt: '₹10,000' },
                        { title: 'Delivery Van Diesel', cat: 'Logistics', dt: '03 Dec 2026', amt: '₹5,800' },
                      ].map((ex) => (
                        <div key={ex.title} className="p-2.5 rounded-xl bg-white/75 border border-white flex items-center justify-between text-xs">
                          <div>
                            <p className="font-bold text-slate-900">{ex.title}</p>
                            <p className="text-[10px] text-slate-600">{ex.cat} • {ex.dt}</p>
                          </div>
                          <span className="font-mono font-black text-rose-600">-{ex.amt}</span>
                        </div>
                      ))}
                    </div>
                  )}

                  {activePreviewTab === 'Savings Goals' && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {[
                        { name: 'Business Emergency Reserve', saved: '₹1,65,000', target: '₹2,50,000', pct: '66%' },
                        { name: 'Annual GST & Tax Reserve', saved: '₹84,000', target: '₹1,20,000', pct: '70%' },
                      ].map((g) => (
                        <div key={g.name} className="rounded-2xl p-4 bg-white/65 backdrop-blur-md border border-white/85 space-y-2 text-xs">
                          <div className="flex items-center justify-between">
                            <span className="font-black text-slate-900">{g.name}</span>
                            <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-bold text-[10px]">{g.pct}</span>
                          </div>
                          <p className="font-mono font-bold text-emerald-700">{g.saved} / {g.target}</p>
                          <div className="h-2 rounded-full bg-slate-200/80 overflow-hidden">
                            <div className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-500" style={{ width: g.pct }} />
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {activePreviewTab === 'Inventory & Stock' && (
                    <div className="rounded-2xl p-4 bg-white/65 backdrop-blur-md border border-white/85 space-y-2.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs sm:text-sm font-black text-slate-900">Inventory &amp; Stock Levels (Demo)</span>
                        <span className="px-2.5 py-1 rounded-xl bg-indigo-600 text-white text-[10px] font-bold">+ Add Product</span>
                      </div>
                      {[
                        { name: 'Thermal Billing Rolls (80mm)', stock: '4 Units', price: '₹120', low: true },
                        { name: 'Packaging Tape Pack', stock: '2 Units', price: '₹280', low: true },
                        { name: 'Barcode Label Roll (1000 pcs)', stock: '42 Units', price: '₹350', low: false },
                      ].map((p) => (
                        <div key={p.name} className="p-2.5 rounded-xl bg-white/75 border border-white flex items-center justify-between text-xs">
                          <div>
                            <p className="font-bold text-slate-900">{p.name}</p>
                            <p className="text-[10px] text-slate-600">Rate: {p.price}</p>
                          </div>
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-black ${p.low ? 'bg-rose-50 text-rose-700' : 'bg-emerald-50 text-emerald-700'}`}>
                            {p.stock}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}

                  {activePreviewTab === 'Payment Reminders' && (
                    <div className="rounded-2xl p-4 bg-white/65 backdrop-blur-md border border-white/85 space-y-2.5">
                      <p className="text-xs sm:text-sm font-black text-slate-900">Payment Follow-up &amp; Reminders (Demo)</p>
                      {[
                        { cust: 'Verma Traders', due: '₹18,200', when: 'Tomorrow, 10:00 AM', ch: 'WhatsApp + SMS' },
                        { cust: 'Mehta Electronics', due: '₹14,500', when: '12 Dec 2026', ch: 'WhatsApp' },
                      ].map((r) => (
                        <div key={r.cust} className="p-2.5 rounded-xl bg-white/75 border border-white flex items-center justify-between text-xs">
                          <div>
                            <p className="font-bold text-slate-900">{r.cust}</p>
                            <p className="text-[10px] text-slate-600">{r.when} • {r.ch}</p>
                          </div>
                          <span className="font-mono font-black text-indigo-700">{r.due}</span>
                        </div>
                      ))}
                    </div>
                  )}

                  {activePreviewTab === 'Document Vault' && (
                    <div className="rounded-2xl p-4 bg-white/65 backdrop-blur-md border border-white/85 space-y-2.5">
                      <p className="text-xs sm:text-sm font-black text-slate-900">Document Vault &amp; Receipts (Demo)</p>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                        {[
                          { title: 'GST_Certificate_2026.pdf', size: '420 KB' },
                          { title: 'Shop_Trade_License.pdf', size: '1.1 MB' },
                          { title: 'Vendor_Agreement.pdf', size: '680 KB' },
                        ].map((d) => (
                          <div key={d.title} className="p-3 rounded-xl bg-white/75 border border-white space-y-1">
                            <p className="font-bold text-slate-900 truncate">{d.title}</p>
                            <p className="text-[10px] text-emerald-700 font-bold">{d.size} • Encrypted</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {activePreviewTab === 'Financial Analytics' && (
                    <div className="rounded-2xl p-4 bg-white/65 backdrop-blur-md border border-white/85 space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs sm:text-sm font-black text-slate-900">Financial &amp; Growth Analytics (Demo)</span>
                        <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-bold">Live FY 2026</span>
                      </div>
                      <div className="grid grid-cols-3 gap-2 text-center text-xs">
                        <div className="p-2.5 rounded-xl bg-white/75 border border-white"><p className="text-[10px] text-slate-600">Inflow</p><p className="font-black text-indigo-700">₹4,82,500</p></div>
                        <div className="p-2.5 rounded-xl bg-white/75 border border-white"><p className="text-[10px] text-slate-600">Expenses</p><p className="font-black text-rose-600">₹1,96,300</p></div>
                        <div className="p-2.5 rounded-xl bg-white/75 border border-white"><p className="text-[10px] text-slate-600">Net Profit</p><p className="font-black text-emerald-600">+₹2,86,200</p></div>
                      </div>
                      <div className="flex items-end gap-2 h-24 pt-2">
                        {BAR_DATA.map((m) => (
                          <div key={m.month} className="flex-1 flex flex-col items-center gap-1 h-full justify-end">
                            <div className="w-full max-w-[20px] bg-indigo-600 rounded-t-md" style={{ height: `${m.rev}%` }} />
                            <span className="text-[9px] font-bold text-slate-600">{m.month}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {activePreviewTab === 'Settings' && (
                    <div className="rounded-2xl p-4 bg-white/65 backdrop-blur-md border border-white/85 space-y-3 text-xs">
                      <p className="text-xs sm:text-sm font-black text-slate-900">Settings &amp; Payment Gateways (Demo)</p>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        {['Default UPI & QR', 'Cashfree PG', 'Razorpay PG', 'UPI PG'].map((gw, i) => (
                          <div key={gw} className={`p-2.5 rounded-xl border ${i === 0 || i === 3 ? 'bg-indigo-50/80 border-indigo-300' : 'bg-white/75 border-white'}`}>
                            <p className="font-extrabold text-slate-900">{gw}</p>
                            <p className={`text-[9.5px] font-bold mt-0.5 ${i === 0 || i === 3 ? 'text-emerald-600' : 'text-slate-500'}`}>
                              {i === 0 || i === 3 ? '● Active Mode' : 'Available'}
                            </p>
                          </div>
                        ))}
                      </div>
                      <div className="p-2.5 rounded-xl bg-white/75 border border-white flex items-center justify-between">
                        <span className="font-bold text-slate-900">Cloud Sync &amp; Google Drive Auto-Backup</span>
                        <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-bold text-[10px]">80ms Realtime ON</span>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* WHY */}
        <section id="about" className="py-14 sm:py-20 bg-white">
          <div className="max-w-7xl mx-auto px-5 grid lg:grid-cols-2 gap-14 items-center">
            <div>
              <h2 className="lp-rv text-3xl sm:text-4xl font-extrabold tracking-tight text-[#1B1740]">
                Why Choose {fullBrandName}?
              </h2>
              <p className="mt-3 text-slate-600 max-w-lg">
                Built for Indian businesses that want less paperwork and more clarity — and it costs nothing to start.
              </p>
              <ul className="mt-8 space-y-5">
                {WHY_ITEMS.map((w, i) => {
                  const Icon = w.icon;
                  return (
                    <li
                      key={w.title}
                      className="lp-rv flex gap-4"
                      style={{ animationDelay: `${(i % 4) * 90}ms` }}
                    >
                      <span className="w-11 h-11 shrink-0 rounded-xl bg-[#EEEDFD] text-[#5145E8] grid place-items-center">
                        <Icon className="w-5 h-5" />
                      </span>
                      <div>
                        <h3 className="font-bold text-[#1B1740]">{w.title}</h3>
                        <p className="text-sm text-slate-600">{w.desc}</p>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>

            <div className="relative">
              <div className="absolute -inset-3 bg-[#5145E8]/10 rounded-[2rem] blur-2xl" />
              <div className="relative lp-card lp-rv p-6 space-y-4">
                <div className="flex items-center gap-3">
                  {websiteLogo ? (
                    <img src={websiteLogo} className="w-12 h-12 rounded-2xl object-cover lp-pulse" alt="" />
                  ) : (
                    <span className="w-12 h-12 rounded-2xl bg-[#5145E8] text-white grid place-items-center font-extrabold text-lg lp-pulse">
                      {websiteName.charAt(0).toUpperCase()}
                    </span>
                  )}
                  <div>
                    <p className="font-extrabold text-[#1B1740]">{fullBrandName}</p>
                    <p className="text-xs text-slate-500">Free for every business</p>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-2xl bg-[#5145E8] text-white p-4">
                    <TrendingUp className="w-5 h-5" />
                    <p className="mt-6 text-2xl font-extrabold">+18%</p>
                    <p className="text-xs opacity-80">Profit growth</p>
                  </div>
                  <div className="rounded-2xl bg-[#EEEDFD] p-4 text-[#1B1740]">
                    <Clock className="w-5 h-5 text-[#5145E8]" />
                    <p className="mt-6 text-2xl font-extrabold">5 min</p>
                    <p className="text-xs text-slate-500">To create an invoice</p>
                  </div>
                  <div className="rounded-2xl bg-[#EEEDFD] p-4 text-[#1B1740]">
                    <Users className="w-5 h-5 text-[#5145E8]" />
                    <p className="mt-6 text-2xl font-extrabold">Unlimited</p>
                    <p className="text-xs text-slate-500">Customers</p>
                  </div>
                  <div className="rounded-2xl border border-[#ECEAFB] p-4 text-[#1B1740]">
                    <Lock className="w-5 h-5 text-[#5145E8]" />
                    <p className="mt-6 text-2xl font-extrabold">Secure</p>
                    <p className="text-xs text-slate-500">Cloud backups</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* HOW */}
        <section className="py-14 sm:py-20 bg-[#EEEDFD]/50">
          <div className="max-w-6xl mx-auto px-5">
            <h2 className="lp-rv text-3xl sm:text-4xl font-extrabold tracking-tight text-center text-[#1B1740]">
              How It Works
            </h2>
            <div className="mt-12 grid md:grid-cols-3 gap-6 relative">
              <div className="hidden md:block absolute top-9 left-[16%] right-[16%] border-t-2 border-dashed border-[#5145E8]/30" />
              <div className="relative text-center">
                <div className="mx-auto w-[4.5rem] h-[4.5rem] rounded-2xl bg-[#5145E8] text-white grid place-items-center shadow-lg shadow-[#5145E8]/30 relative">
                  <UserPlus className="w-6 h-6" />
                </div>
                <h3 className="mt-5 font-bold text-lg text-[#1B1740]">Step 1: Create Your Account</h3>
                <p className="mt-2 text-sm text-slate-600">Register your business and set up your workspace.</p>
              </div>
              <div className="relative text-center">
                <div className="mx-auto w-[4.5rem] h-[4.5rem] rounded-2xl bg-[#5145E8] text-white grid place-items-center shadow-lg shadow-[#5145E8]/30 relative">
                  <LayoutDashboard className="w-6 h-6" />
                </div>
                <h3 className="mt-5 font-bold text-lg text-[#1B1740]">Step 2: Manage Your Business</h3>
                <p className="mt-2 text-sm text-slate-600">Start managing customers, invoices, expenses, inventory and payments.</p>
              </div>
              <div className="relative text-center">
                <div className="mx-auto w-[4.5rem] h-[4.5rem] rounded-2xl bg-[#5145E8] text-white grid place-items-center shadow-lg shadow-[#5145E8]/30 relative">
                  <LineChart className="w-6 h-6" />
                </div>
                <h3 className="mt-5 font-bold text-lg text-[#1B1740]">Step 3: Track &amp; Grow</h3>
                <p className="mt-2 text-sm text-slate-600">Monitor reports, analytics and savings goals to grow your business.</p>
              </div>
            </div>
          </div>
        </section>

        {/* SOLUTIONS */}
        <section id="solutions" className="py-14 sm:py-20 bg-white">
          <div className="max-w-7xl mx-auto px-5">
            <h2 className="lp-rv text-3xl sm:text-4xl font-extrabold tracking-tight text-center text-[#1B1740]">
              Made for Every Kind of Business
            </h2>
            <div className="mt-12 grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {SOLUTIONS.map((s, i) => {
                const Icon = s.icon;
                return (
                  <article
                    key={s.title}
                    className="lp-card lp-rv p-6 flex gap-4"
                    style={{ animationDelay: `${(i % 4) * 90}ms` }}
                  >
                    <span className="w-12 h-12 shrink-0 rounded-xl bg-[#5145E8] text-white grid place-items-center">
                      <Icon className="w-5 h-5" />
                    </span>
                    <div>
                      <h3 className="font-bold text-[#1B1740]">{s.title}</h3>
                      <p className="mt-1 text-sm text-slate-600">{s.desc}</p>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        {/* PRICING (FREE) */}
        <section id="pricing" className="py-14 sm:py-20 bg-gradient-to-b from-white to-[#EEEDFD]/60">
          <div className="max-w-4xl mx-auto px-5">
            <div className="text-center">
              <h2 className="lp-rv text-3xl sm:text-4xl font-extrabold tracking-tight text-[#1B1740]">
                Free for Everyone. No Premium Plans.
              </h2>
              <p className="mt-3 text-slate-600">
                Every feature is included for every business. No subscription, no hidden charges.
              </p>
            </div>
            <div className="mt-12 rounded-3xl border-2 border-[#5145E8] bg-white p-8 sm:p-10 shadow-2xl shadow-[#5145E8]/20 relative">
              <span className="absolute -top-3.5 left-8 bg-[#5145E8] text-white text-xs font-bold px-3.5 py-1 rounded-full">
                100% Free
              </span>
              <div className="grid md:grid-cols-2 gap-8 items-center">
                <div>
                  <p className="font-bold text-[#5145E8]">{fullBrandName} for All</p>
                  <p className="mt-2 text-6xl font-extrabold text-[#1B1740]">
                    ₹0 <span className="text-base font-semibold text-slate-400">forever</span>
                  </p>
                  <p className="mt-3 text-slate-600">
                    For individuals, shopkeepers, traders and growing companies.
                  </p>
                  <Link
                    href="/login?mode=signup"
                    className="lp-shimmer-btn mt-6 inline-flex px-7 py-3.5 rounded-xl bg-[#5145E8] text-white font-semibold hover:bg-[#3F34C9] shadow-lg shadow-[#5145E8]/30 transition-colors"
                  >
                    Get Started Free
                  </Link>
                </div>
                <ul className="grid gap-3 text-sm font-medium text-[#1B1740]">
                  {FREE_PERKS.map((perk) => (
                    <li key={perk} className="flex items-center gap-2.5">
                      <CheckCircle2 className="w-5 h-5 text-[#5145E8] shrink-0" />
                      {perk}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </section>

        {/* TESTIMONIALS */}
        <section className="py-14 sm:py-20 bg-white">
          <div className="max-w-7xl mx-auto px-5">
            <h2 className="lp-rv text-3xl sm:text-4xl font-extrabold tracking-tight text-center text-[#1B1740]">
              Loved by Business Owners
            </h2>
            <div className="mt-12 grid md:grid-cols-3 gap-5">
              <figure className="lp-card lp-rv p-6">
                <div className="text-amber-400 flex gap-0.5" aria-label="5 stars">★★★★★</div>
                <blockquote className="mt-4 text-slate-700">
                  &ldquo;Pehle hisaab copy mein likhta tha. Ab sab kuch ek app mein hai aur udhaar ki reminders khud chali jaati hain.&rdquo;
                </blockquote>
                <figcaption className="mt-5 flex items-center gap-3">
                  <span className="w-10 h-10 rounded-full bg-[#5145E8] text-white grid place-items-center font-bold">R</span>
                  <div>
                    <p className="font-bold text-sm text-[#1B1740]">Rajesh Sharma</p>
                    <p className="text-xs text-slate-500">Kirana Store Owner</p>
                  </div>
                </figcaption>
              </figure>
              <figure className="lp-card lp-rv p-6">
                <div className="text-amber-400 flex gap-0.5" aria-label="5 stars">★★★★★</div>
                <blockquote className="mt-4 text-slate-700">
                  &ldquo;Invoices banana aur payment track karna bahut easy ho gaya. Month-end reports ab minutes mein ready hote hain.&rdquo;
                </blockquote>
                <figcaption className="mt-5 flex items-center gap-3">
                  <span className="w-10 h-10 rounded-full bg-indigo-400 text-white grid place-items-center font-bold">P</span>
                  <div>
                    <p className="font-bold text-sm text-[#1B1740]">Priya Mehta</p>
                    <p className="text-xs text-slate-500">Distributor, Pune</p>
                  </div>
                </figcaption>
              </figure>
              <figure className="lp-card lp-rv p-6">
                <div className="text-amber-400 flex gap-0.5" aria-label="5 stars">★★★★★</div>
                <blockquote className="mt-4 text-slate-700">
                  &ldquo;Inventory aur expenses ek jagah dikhte hain. Free hai, phir bhi premium software jaisa lagta hai.&rdquo;
                </blockquote>
                <figcaption className="mt-5 flex items-center gap-3">
                  <span className="w-10 h-10 rounded-full bg-violet-500 text-white grid place-items-center font-bold">A</span>
                  <div>
                    <p className="font-bold text-sm text-[#1B1740]">Amit Verma</p>
                    <p className="text-xs text-slate-500">Wholesale Trader</p>
                  </div>
                </figcaption>
              </figure>
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section className="py-14 sm:py-20 bg-[#EEEDFD]/50">
          <div className="max-w-3xl mx-auto px-5">
            <h2 className="lp-rv text-3xl sm:text-4xl font-extrabold tracking-tight text-center text-[#1B1740]">
              Frequently Asked Questions
            </h2>
            <div className="mt-10 space-y-3">
              {faqItems.map((item, idx) => {
                const isOpen = openFaqIndex === idx;
                return (
                  <div key={item.q} className="lp-card lp-rv px-6 py-4">
                    <button
                      type="button"
                      onClick={() => setOpenFaqIndex(isOpen ? -1 : idx)}
                      aria-expanded={isOpen}
                      className="w-full flex justify-between items-center gap-4 font-bold text-left text-[#1B1740] cursor-pointer"
                    >
                      <span>{item.q}</span>
                      <ChevronDown className={`w-5 h-5 text-[#5145E8] shrink-0 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`} />
                    </button>
                    {isOpen && (
                      <p className="mt-3 text-sm text-slate-600 leading-relaxed">{item.a}</p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* FINAL CTA */}
        <section id="contact" className="py-14 sm:py-20 bg-white">
          <div className="max-w-6xl mx-auto px-5">
            <div className="rounded-[2rem] bg-gradient-to-br from-[#5B4FF0] to-[#3A2FBF] text-white text-center px-6 py-16 sm:py-20 shadow-2xl shadow-[#5145E8]/30 relative overflow-hidden">
              <div className="absolute -top-20 -right-20 w-72 h-72 rounded-full bg-white/10" />
              <div className="absolute -bottom-24 -left-16 w-72 h-72 rounded-full bg-white/10" />
              <h2 className="relative text-3xl sm:text-5xl font-extrabold tracking-tight">
                Ready to Make Your Business Smarter?
              </h2>
              <p className="relative mt-4 max-w-2xl mx-auto text-indigo-100 text-lg">
                Take control of your business operations with {fullBrandName}. Simplify your daily work and focus on growing your business.
              </p>
              <div className="relative mt-8 flex flex-wrap justify-center gap-3">
                <Link
                  href="/login?mode=signup"
                  className="px-7 py-3.5 rounded-xl bg-white text-[#5145E8] font-bold hover:bg-[#EEEDFD] transition-colors"
                >
                  Get Started Free
                </Link>
                <Link
                  href="/contact-us"
                  className="px-7 py-3.5 rounded-xl border border-white/40 font-bold hover:bg-white/10 transition-colors"
                >
                  Contact Sales
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      <style jsx>{`
        .lp-page {
          font-family: 'Plus Jakarta Sans', Inter, system-ui, sans-serif;
          color: #1B1740;
          background: #fff;
        }
        .lp-card {
          background: #fff;
          border: 1px solid #ECEAFB;
          border-radius: 18px;
          box-shadow: 0 1px 2px rgba(81, 69, 232, 0.04), 0 8px 24px -12px rgba(81, 69, 232, 0.12);
          transition: transform 0.25s, box-shadow 0.25s, border-color 0.25s;
        }
        .lp-card:hover {
          transform: translateY(-4px);
          border-color: #CFCBF8;
          box-shadow: 0 18px 40px -16px rgba(81, 69, 232, 0.3);
        }
        .lp-marq {
          display: flex;
          gap: 14px;
          width: max-content;
          animation: lp-mq 38s linear infinite;
        }
        .lp-marq:hover {
          animation-play-state: paused;
        }
        .lp-mq {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          white-space: nowrap;
          padding: 8px 16px;
          border: 1px solid #ECEAFB;
          border-radius: 999px;
          font-size: 13px;
          font-weight: 600;
          background: #FAFAFF;
        }
        @keyframes lp-mq {
          to {
            transform: translateX(-50%);
          }
        }
        .lp-rv {
          opacity: 0;
        }
        .lp-rv.in {
          opacity: 1;
          animation: lp-up 0.7s cubic-bezier(0.2, 0.8, 0.2, 1) backwards;
        }
        @keyframes lp-up {
          from {
            opacity: 0;
            transform: translateY(26px);
          }
        }
        .lp-bars .lp-bar {
          transform: scaleY(0);
          transform-origin: bottom;
          transition: transform 1.1s cubic-bezier(0.2, 0.8, 0.2, 1);
        }
        .lp-bars.go .lp-bar {
          transform: scaleY(1);
        }
        .lp-shimmer-btn {
          position: relative;
          overflow: hidden;
        }
        .lp-shimmer-btn::after {
          content: "";
          position: absolute;
          top: 0;
          left: -70%;
          width: 40%;
          height: 100%;
          background: linear-gradient(100deg, transparent, rgba(255, 255, 255, 0.35), transparent);
          transform: skewX(-20deg);
          animation: lp-sh 3.6s ease-in-out infinite;
        }
        @keyframes lp-sh {
          60%, 100% {
            left: 130%;
          }
        }
        .lp-pulse {
          animation: lp-pu 2.4s ease-in-out infinite;
        }
        @keyframes lp-pu {
          0% {
            box-shadow: 0 0 0 0 rgba(81, 69, 232, 0.5);
          }
          70%, 100% {
            box-shadow: 0 0 0 16px rgba(81, 69, 232, 0);
          }
        }
        section[id] {
          scroll-margin-top: 4rem;
        }

        /* ===== Mascot hero ===== */
        .mph-root {
          height: calc(100svh - 4rem);
          min-height: 480px;
          --mph-accent: #5145E8;
          --mph-on: #fff;
          --mph-paper: #F4F3FF;
          --mph-ink: #1B1740;
          --mph-sans: 'Plus Jakarta Sans', Inter, system-ui, sans-serif;
          --mph-display: 'Plus Jakarta Sans', Inter, system-ui, sans-serif;
          position: relative;
          width: 100%;
          overflow: hidden;
          isolation: isolate;
          background: var(--mph-paper);
          color: var(--mph-ink);
          container: mph / size;
          font-family: var(--mph-sans);
          -webkit-font-smoothing: antialiased;
        }
        .mph-room {
          position: absolute;
          inset: 0;
          width: 100%;
          height: 100%;
          display: block;
          color: var(--mph-accent);
          pointer-events: none;
        }
        .mph-room line, .mph-room path {
          vector-effect: non-scaling-stroke;
        }
        .mph-stage {
          position: absolute;
          left: 50%;
          top: 50%;
          transform: translate(-50%, -50%);
          width: min(100cqw, 177.78cqh);
          aspect-ratio: 16/9;
          container: mphs / inline-size;
        }
        .mph-top {
          position: absolute;
          left: 4.6%;
          right: 4.6%;
          top: 4.4%;
          display: grid;
          grid-template-columns: auto auto 1fr auto auto;
          align-items: center;
          column-gap: 2.4cqw;
          font-size: max(1.05cqw, 12px);
          font-weight: 800;
          line-height: 1.1;
          text-transform: uppercase;
          letter-spacing: 0.02em;
        }
        .mph-index {
          display: inline-flex;
          align-items: center;
          gap: 0.9em;
          border: 0.12cqw solid var(--mph-ink);
          border-radius: 999px;
          padding: 0.12em 0.9em 0.12em 0.12em;
          font-size: 0.8em;
        }
        .mph-index b {
          background: var(--mph-accent);
          color: var(--mph-on);
          border-radius: 999px;
          padding: 0.3em 1.2em;
          font-weight: 800;
        }
        .mph-tagline {
          font-size: 1.18em;
          font-weight: 800;
          margin-left: 1cqw;
        }
        .mph-brace {
          grid-column: 4;
          font-size: 1.3em;
          font-weight: 700;
          letter-spacing: 0.04em;
          margin-right: 2.6cqw;
        }
        .mph-reel {
          grid-column: 5;
          display: flex;
          align-items: center;
          gap: 0.8em;
          font-size: 0.85em;
          text-align: right;
        }
        .mph-reel i {
          display: block;
          width: 1.9em;
          height: 1.9em;
          border-radius: 50%;
          background: #22c55e;
          border: 0.12cqw solid var(--mph-ink);
          flex: none;
        }
        .mph-h1 {
          position: absolute;
          left: 8.8%;
          top: 17.5%;
          margin: 0;
          font-family: var(--mph-display);
          font-weight: 800;
          font-size: 6.5cqw;
          line-height: 0.95;
          letter-spacing: -0.045em;
          text-transform: uppercase;
          color: var(--mph-ink);
        }
        .mph-line {
          display: block;
          width: max-content;
          white-space: nowrap;
          position: relative;
        }
        .mph-ch {
          display: inline-block;
          transition: transform 0.35s cubic-bezier(0.3, 1.6, 0.5, 1), color 0.2s;
        }
        .mph-ch:hover {
          transform: translateY(-0.08em) rotate(-4deg);
          color: var(--mph-accent);
        }
        .mph-arrow {
          display: inline-block;
          width: 0.6em;
          height: 0.6em;
          margin: 0 0.06em 0 0.1em;
          vertical-align: -0.02em;
        }
        .mph-arrow path {
          stroke: currentColor;
          stroke-width: 15;
          fill: none;
          stroke-linecap: square;
        }
        .mph-badge {
          position: absolute;
          top: -0.02em;
          left: calc(100% + 0.55em);
          font-family: var(--mph-sans);
          font-size: 0.2em;
          font-weight: 800;
          letter-spacing: 0;
          line-height: 1;
          text-transform: none;
          border: 0.13cqw solid var(--mph-ink);
          border-radius: 50%;
          padding: 0.75em 1.15em;
          transform: rotate(-9deg);
          transition: background 0.25s, color 0.25s, transform 0.4s cubic-bezier(0.3, 1.6, 0.5, 1);
          cursor: default;
          background: #fff;
        }
        .mph-badge:hover {
          background: var(--mph-accent);
          color: var(--mph-on);
          transform: rotate(6deg) scale(1.08);
        }
        .mph-swash {
          position: relative;
          display: inline-block;
        }
        .mph-swash svg {
          position: absolute;
          left: -0.95em;
          top: 0.3em;
          width: 2.55em;
          height: 0.72em;
          overflow: visible;
          pointer-events: none;
        }
        .mph-swash path {
          fill: none;
          stroke: var(--mph-accent);
          stroke-width: 0.22cqw;
          stroke-linecap: round;
          stroke-dasharray: 1;
          stroke-dashoffset: 0;
          animation: mph-draw 1.6s 0.5s cubic-bezier(0.6, 0, 0.2, 1) both;
        }
        .mph-h1:hover .mph-swash path {
          animation: mph-draw 1.1s cubic-bezier(0.6, 0, 0.2, 1) both;
        }
        .mph-l4 {
          font-size: 1.2em;
          letter-spacing: -0.02em;
          margin-top: 0.04em;
        }
        .mph-vtag {
          display: inline-flex;
          flex-direction: column;
          align-items: stretch;
          vertical-align: -0.02em;
          margin: 0 0.1em 0 0.06em;
          width: 0.2em;
        }
        .mph-vtag span {
          display: block;
          background: var(--mph-ink);
          color: var(--mph-paper);
          writing-mode: vertical-rl;
          font-family: var(--mph-sans);
          font-size: 0.105em;
          font-weight: 800;
          letter-spacing: 0.12em;
          padding: 0.55em 0;
          text-align: center;
        }
        .mph-vtag i {
          display: block;
          height: 0.34em;
          background: repeating-linear-gradient(to bottom, var(--mph-ink) 0 0.02em, transparent 0.02em 0.045em);
        }
        .mph-bracket {
          position: relative;
          display: inline-block;
          padding: 0 0.08em;
        }
        .mph-bracket svg {
          position: absolute;
          left: -0.02em;
          right: -0.02em;
          top: -0.1em;
          bottom: -0.12em;
          width: calc(100% + 0.04em);
          height: calc(100% + 0.22em);
          overflow: visible;
        }
        .mph-bracket path {
          fill: none;
          stroke: var(--mph-accent);
          stroke-width: 0.62cqw;
          stroke-linecap: butt;
          transition: transform 0.45s cubic-bezier(0.3, 1.6, 0.5, 1);
        }
        .mph-bracket:hover .mph-arc-t {
          transform: translateY(-10px);
        }
        .mph-bracket:hover .mph-arc-b {
          transform: translateY(10px);
        }
        .mph-star {
          display: inline-block;
          font-size: 0.66em;
          vertical-align: 0.5em;
          margin-left: 0.02em;
          color: var(--mph-accent);
          transition: transform 0.6s cubic-bezier(0.3, 1.6, 0.5, 1);
        }
        .mph-l4:hover .mph-star {
          transform: rotate(180deg) scale(1.2);
        }
        .mph-pill {
          position: absolute;
          left: 8.8%;
          top: 72.8%;
          display: flex;
          align-items: stretch;
          font-size: max(1.72cqw, 14px);
          font-weight: 800;
          line-height: 1;
        }
        .mph-pill-a {
          position: relative;
          z-index: 1;
          background: #fff;
          color: var(--mph-ink);
          border: 0.16cqw solid var(--mph-ink);
          border-radius: 999px;
          padding: 0.72em 1.25em;
        }
        .mph-pill-b {
          display: inline-flex;
          align-items: center;
          gap: 0.5em;
          margin-left: -1.4em;
          padding: 0.72em 3.4em 0.72em 3.1em;
          background: var(--mph-accent);
          color: var(--mph-on);
          border: 0.16cqw solid var(--mph-ink);
          border-radius: 0 999px 999px 0;
          text-decoration: none;
          transition: background 0.25s, color 0.25s, padding 0.35s cubic-bezier(0.3, 1.4, 0.5, 1);
        }
        .mph-pill-b em {
          font-style: normal;
          display: inline-block;
          width: 0;
          overflow: hidden;
          opacity: 0;
          transition: width 0.35s, opacity 0.25s;
        }
        .mph-pill-b:hover, .mph-pill-b:focus-visible {
          background: var(--mph-ink);
          color: var(--mph-paper);
          padding-right: 2.4em;
          outline: none;
        }
        .mph-pill-b:hover em, .mph-pill-b:focus-visible em {
          width: 1em;
          opacity: 1;
        }
        .mph-flower {
          position: absolute;
          left: 35.4%;
          top: 64%;
          width: 7.4%;
          aspect-ratio: 1;
          animation: mph-spin 22s linear infinite;
        }
        .mph-flower svg {
          display: block;
          width: 100%;
          height: 100%;
          overflow: visible;
          transition: transform 0.5s cubic-bezier(0.3, 1.8, 0.5, 1);
        }
        .mph-flower:hover svg {
          transform: scale(1.18) rotate(40deg);
        }
        .mph-flower path {
          fill: #fff;
          stroke: var(--mph-ink);
          stroke-width: 2.6;
          stroke-linejoin: round;
        }
        .mph-curl {
          position: absolute;
          left: 42.5%;
          top: 29%;
          width: 5.6%;
          aspect-ratio: 1;
          overflow: visible;
          pointer-events: none;
        }
        .mph-curl path {
          fill: none;
          stroke: var(--mph-ink);
          stroke-width: 2.4;
          stroke-linecap: round;
          stroke-linejoin: round;
          stroke-dasharray: 1;
          animation: mph-draw 1.4s 1s cubic-bezier(0.6, 0, 0.2, 1) both;
        }
        .mph-services {
          position: absolute;
          left: 4.6%;
          right: 46%;
          bottom: 4.6%;
          display: flex;
          flex-wrap: wrap;
          gap: 0.35em 3.2cqw;
          margin: 0;
          padding: 0;
          list-style: none;
          font-size: max(1.3cqw, 12px);
          font-weight: 800;
        }
        .mph-services li {
          position: relative;
          cursor: default;
          padding-bottom: 0.25em;
        }
        .mph-services li::after {
          content: "";
          position: absolute;
          left: 0;
          right: 0;
          bottom: 0;
          height: 0.18em;
          background: var(--mph-accent);
          transform: scaleX(0);
          transform-origin: left;
          transition: transform 0.35s cubic-bezier(0.6, 0, 0.2, 1);
        }
        .mph-services li:hover::after {
          transform: scaleX(1);
        }
        .mph-rule {
          position: absolute;
          width: 0;
          border-left: 0.1cqw solid var(--mph-ink);
        }
        .mph-rule::after {
          content: "";
          position: absolute;
          bottom: 0;
          left: -0.1cqw;
          width: 1.1cqw;
          border-top: 0.1cqw solid var(--mph-ink);
          transform: rotate(28deg);
          transform-origin: left;
        }
        .mph-rule-l {
          left: 3.7%;
          top: 23%;
          height: 13%;
        }
        .mph-rule-r {
          left: 94.8%;
          top: 66%;
          height: 13%;
        }
        .mph-char {
          position: absolute;
          left: 55.5%;
          bottom: -1.2%;
          width: 40.5%;
          aspect-ratio: 600/720;
          padding: 0;
          margin: 0;
          border: 0;
          background: none;
          cursor: pointer;
          -webkit-tap-highlight-color: transparent;
          border-radius: 40% 40% 8% 8%;
        }
        .mph-char:focus-visible {
          outline: 0.2cqw dashed var(--mph-ink);
          outline-offset: 0.4cqw;
        }
        .mph-char svg {
          display: block;
          width: 100%;
          height: 100%;
          overflow: visible;
        }
        .mph-tagwig {
          transform-box: fill-box;
          transform-origin: 50% 0;
        }
        .mph-happy .mph-tagwig {
          animation: mph-wiggle 0.9s cubic-bezier(0.3, 1.6, 0.5, 1);
        }
        .mph-y {
          display: none;
        }
        .mph-happy .mph-y {
          display: inline;
        }
        .mph-happy .mph-n {
          display: none;
        }
        .mph-mouth {
          transform-origin: 300px 440px;
          transition: transform 0.3s;
        }
        .mph-happy .mph-mouth {
          transform: scale(1.06, 1.12);
        }
        .mph-bl {
          transform-box: fill-box;
          transform-origin: center;
          transition: transform 0.3s;
        }
        .mph-happy .mph-bl {
          transform: scale(1.14, 1.13);
        }
        .mph-bubble {
          position: absolute;
          left: -4%;
          top: 6%;
          max-width: 46%;
          background: #fff;
          color: var(--mph-ink);
          border: 0.16cqw solid var(--mph-ink);
          border-radius: 1.4em 1.4em 1.4em 0.2em;
          padding: 0.8em 1.1em;
          font-size: max(1.3cqw, 12px);
          font-weight: 800;
          line-height: 1.2;
          text-align: left;
          box-shadow: 0.35cqw 0.35cqw 0 var(--mph-accent);
          transform-origin: 0 100%;
          transform: scale(0) rotate(-8deg);
          opacity: 0;
          transition: transform 0.45s cubic-bezier(0.3, 1.6, 0.5, 1), opacity 0.2s;
          pointer-events: none;
        }
        .mph-bubble[data-on="true"] {
          transform: scale(1) rotate(-4deg);
          opacity: 1;
        }
        @keyframes mph-draw {
          from { stroke-dashoffset: 1; }
          to { stroke-dashoffset: 0; }
        }
        @keyframes mph-spin {
          to { transform: rotate(360deg); }
        }
        @keyframes mph-wiggle {
          0% { transform: rotate(0); }
          25% { transform: rotate(-14deg); }
          55% { transform: rotate(9deg); }
          80% { transform: rotate(-4deg); }
          100% { transform: rotate(0); }
        }
        @container mph (orientation: portrait) {
          .mph-stage {
            top: 0;
            transform: translateX(-50%);
            width: min(100cqw, 52.63cqh);
            height: 100cqh;
            aspect-ratio: auto;
          }
          .mph-top {
            top: 5cqw;
            left: 6%;
            right: 6%;
            grid-template-columns: auto 1fr auto;
            font-size: 3.3cqw;
          }
          .mph-index { font-size: 0.85em; }
          .mph-tagline, .mph-brace { display: none; }
          .mph-reel { grid-column: 3; font-size: 0.85em; }
          .mph-h1 { left: 7%; top: 18cqw; font-size: 11.4cqw; }
          .mph-badge { left: calc(100% + 0.35em); top: 0.1em; font-size: 0.235em; }
          .mph-pill { left: 7%; top: 71cqw; font-size: 4cqw; }
          .mph-flower { left: auto; right: 6%; top: 56cqw; width: 13%; }
          .mph-curl { left: auto; right: 4%; top: 43cqw; width: 11%; }
          .mph-services { left: 7%; right: 7%; bottom: auto; top: 87cqw; flex-wrap: wrap; gap: 1.6cqw 4.5cqw; font-size: 3.7cqw; }
          .mph-rule-l { left: 3%; top: 22cqw; height: 12cqw; }
          .mph-rule-r { left: 95%; top: auto; bottom: 40cqw; height: 12cqw; }
          .mph-char { left: 12%; width: 76%; bottom: -0.6%; }
          .mph-bubble { font-size: 3.8cqw; left: -8%; top: 2%; max-width: 52%; }
        }
        @media (max-width: 599px) and (orientation: portrait) {
          .mph-root {
            height: max(calc(100svh - 4rem), 190vw);
          }
        }
        @media (orientation: landscape) and (max-height: 520px) {
          .mph-root { min-height: max(calc(100svh - 4rem), 340px); }
          .mph-tagline, .mph-flower { display: none; }
          .mph-reel { white-space: nowrap; }
          .mph-pill { font-size: 13px; }
          .mph-services { font-size: 11px; }
        }
        @media (prefers-reduced-motion: reduce) {
          .lp-marq, .lp-shimmer-btn::after, .lp-pulse, .mph-root *, .mph-root *::after {
            animation: none !important;
            transition: none !important;
          }
          .lp-rv { opacity: 1; }
          .lp-bars .lp-bar { transform: none; }
        }
      `}</style>
    </div>
  );
}
