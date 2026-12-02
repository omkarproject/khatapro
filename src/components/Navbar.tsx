'use client';

import React, { useState, useRef, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { useApp } from '@/context/AppContext';
import {
  Search,
  Sun,
  Moon,
  QrCode,
  Bell,
  Shield,
  ChevronDown,
  Sparkles,
  AlertTriangle,
  Clock,
  Menu,
  Database,
  LogIn,
  LogOut,
  User,
  Loader2,
  RefreshCw,
  PiggyBank,
  X,
  Plus,
  Paperclip,
  Upload,
  FileText,
  Image as ImageIcon,
  ArrowRight,
  CheckCircle2,
  Trash2,
  ClipboardList,
  CheckSquare,
  Coins,
  CreditCard,
  Globe,
  Headphones,
  MessageSquare,
  Cloud,
  Pause,
  Play,
  Folder,
  Users,
  RotateCcw,
  Laptop,
  ArrowDownLeft,
  ArrowUpRight
} from 'lucide-react';
import { formatINR, formatDate } from '@/lib/utils';
import { SavingsGoal, SavingsDeposit, SupportTicket } from '@/types';
import GlobalSearchModal from './GlobalSearchModal';
import CurrencyLanguageModal from './CurrencyLanguageModal';
import { BusinessCardModal } from './BusinessCardModal';
import { InvoiceTemplatesModal } from './InvoiceTemplatesModal';
import { DevicesModal } from './DevicesModal';
import { getActiveCurrency, getActiveLanguage, t } from '@/lib/i18n';
import { getLiveRateDisplay } from '@/lib/currencyService';

const NAVBAR_MOTIVATIONS = [
  { text: 'Boond boond se sagar banta hai! Har ek rupee aapke business ki suraksha hai.', emoji: '🌱' },
  { text: 'Emergency fund aapke business ka sabse majboot shield hai. Regular save karte rahein!', emoji: '🛡️' },
  { text: 'Sapne bade hain to reserves bhi strong hone chahiye. Aaj ki bachat, kal ka sukoon!', emoji: '🎯' },
  { text: 'Financial freedom ek din me nahi aati, par roz bachti hai. Keep growing!', emoji: '📈' },
  { text: 'Cash reserve business ki oxygen hai. Healthy business ke liye funds jodein!', emoji: '💎' },
  { text: 'Mushkil waqt aane se pehle tayyari hi samajhdari hai. Target bhot kareeb hai!', emoji: '🔥' },
  { text: 'Chhoti si shuruat bada parinaam laati hai. Keep going, you are doing amazing!', emoji: '🚀' },
  { text: 'Apne business ke khud malik hain, strong reserve funds hi asli taaqat hai!', emoji: '👑' },
];

interface NavbarProps {
  onToggleSidebar?: () => void;
}

export default function Navbar({ onToggleSidebar }: NavbarProps) {
  const {
    profile,
    darkMode,
    toggleDarkMode,
    openCollectModal,
    products,
    reminders,
    savingsGoals,
    notes,
    tasks,
    groupNotifications,
    dismissGroupNotification,
    p2pAlerts,
    dismissP2PAlert,
    clearAllP2PAlerts,
    saveSavingsGoal,
    addToast,
    expenses,
    settings,
    updateSettings,
    currentUser,
    openAuthModal,
    logout,
    activeDevicesCount,
    refreshActiveDevicesCount,
    playPaymentNotificationSound,
    cloudSyncStatus,
    syncPhase,
    syncProgress,
    lastSyncTime,
    manualSync,
    isOnline: appIsOnline,
  } = useApp();

  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const [isManualSyncing, setIsManualSyncing] = useState(false);
  const [brandGlow, setBrandGlow] = useState<{ x: number; y: number; active: boolean }>({ x: 0, y: 0, active: false });
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const [isOnline, setIsOnline] = useState(true);

  // Global keyboard shortcut to open search modal (Ctrl+K or Cmd+K)
  useEffect(() => {
    const handleGlobalSearchKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && (e.key === 'k' || e.key === 'K')) {
        e.preventDefault();
        setIsSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleGlobalSearchKey);
    return () => window.removeEventListener('keydown', handleGlobalSearchKey);
  }, []);

  // Realtime active device count refresh whenever user profile popover is opened
  useEffect(() => {
    if (isUserMenuOpen && currentUser) {
      refreshActiveDevicesCount();
      const interval = setInterval(() => {
        refreshActiveDevicesCount();
      }, 30000); // 30s check while popover is open
      return () => clearInterval(interval);
    }
  }, [isUserMenuOpen, currentUser, refreshActiveDevicesCount]);

  const [localBrand, setLocalBrand] = useState<any>(() => {
    if (typeof window !== 'undefined') {
      try {
        const init = (window as any).__INITIAL_BRANDING__;
        const raw = localStorage.getItem('skp_global_branding');
        return raw ? JSON.parse(raw) : (init || null);
      } catch {
        return (window as any).__INITIAL_BRANDING__ || null;
      }
    }
    return null;
  });

  useEffect(() => {
    const handler = (e: any) => {
      if (e.detail) setLocalBrand(e.detail);
    };
    window.addEventListener('skp_branding_updated', handler);
    window.addEventListener('khatapro_branding_changed', handler);
    return () => {
      window.removeEventListener('skp_branding_updated', handler);
      window.removeEventListener('khatapro_branding_changed', handler);
    };
  }, []);

  const websiteLogo = settings.websiteLogo || localBrand?.websiteLogo || '';
  const websiteName = settings.websiteName || localBrand?.websiteName || '';
  const websiteBadgeText = settings.websiteBadgeText !== undefined ? settings.websiteBadgeText : (localBrand?.websiteBadgeText || '');
  const websiteBadgeBg = settings.websiteBadgeBg || localBrand?.websiteBadgeBg || 'fintech-gradient-primary';
  const websiteTagline = settings.websiteTagline !== undefined ? settings.websiteTagline : (localBrand?.websiteTagline || '');

  // Currency & Language Selector Modal State
  const [isCurrencyLanguageOpen, setIsCurrencyLanguageOpen] = useState(false);
  const [isBusinessCardOpen, setIsBusinessCardOpen] = useState(false);
  const [isInvoiceTemplatesOpen, setIsInvoiceTemplatesOpen] = useState(false);
  const [isDevicesModalOpen, setIsDevicesModalOpen] = useState(false);
  const [currencyLanguageTab, setCurrencyLanguageTab] = useState<'language' | 'currency'>('language');
  const [activeCurrency, setActiveCurrencyState] = useState(() => getActiveCurrency());
  const [activeLanguage, setActiveLanguageState] = useState(() => getActiveLanguage());

  useEffect(() => {
    const updateCurrency = () => setActiveCurrencyState(getActiveCurrency());
    const updateLanguage = () => setActiveLanguageState(getActiveLanguage());

    window.addEventListener('khatapro_currency_changed', updateCurrency);
    window.addEventListener('khatapro_language_changed', updateLanguage);

    return () => {
      window.removeEventListener('khatapro_currency_changed', updateCurrency);
      window.removeEventListener('khatapro_language_changed', updateLanguage);
    };
  }, []);

  const notificationRef = useRef<HTMLDivElement>(null);
  const userMenuRef = useRef<HTMLDivElement>(null);

  // Online / Offline & Click Outside Listeners
  useEffect(() => {
    setIsOnline(typeof window !== 'undefined' ? navigator.onLine : true);

    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    const handleClickOutside = (event: MouseEvent) => {
      if (notificationRef.current && !notificationRef.current.contains(event.target as Node)) {
        setIsNotificationsOpen(false);
      }
      if (userMenuRef.current && !userMenuRef.current.contains(event.target as Node)) {
        setIsUserMenuOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  // User-scoped dismissed alerts tracking (merged with cloud settings)
  const dismissedAlertsKey = currentUser?.id ? `khatapro_dismissed_alerts_${currentUser.id}` : 'khatapro_dismissed_alerts';
  const [dismissedAlerts, setDismissedAlerts] = useState<string[]>([]);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(dismissedAlertsKey);
      const localIds: string[] = saved ? JSON.parse(saved) : [];
      const cloudIds: string[] = Array.isArray(settings?.paymentSettings?.dismissedAlertIds)
        ? settings.paymentSettings.dismissedAlertIds
        : [];
      const merged = Array.from(new Set([...localIds, ...cloudIds]));
      setDismissedAlerts(merged);
    } catch (e) {
      setDismissedAlerts([]);
    }
  }, [dismissedAlertsKey, settings?.paymentSettings?.dismissedAlertIds]);

  const handleDismissAlert = (alertKey: string) => {
    setDismissedAlerts((prev) => {
      const next = Array.from(new Set([...prev, alertKey]));
      try {
        localStorage.setItem(dismissedAlertsKey, JSON.stringify(next));
      } catch (e) {}

      // Persist to cloud settings for cross-device & post-logout retention
      if (updateSettings && settings) {
        const curPay = settings.paymentSettings || {};
        const existingCloud = Array.isArray(curPay.dismissedAlertIds) ? curPay.dismissedAlertIds : [];
        if (!existingCloud.includes(alertKey)) {
          updateSettings({
            paymentSettings: {
              ...curPay,
              dismissedAlertIds: [...existingCloud, alertKey].slice(-200),
            },
          });
        }
      }
      return next;
    });
  };

  // Add Funds Modal state inside Navbar
  const [activeDepositGoal, setActiveDepositGoal] = useState<SavingsGoal | null>(null);
  const [depositAmount, setDepositAmount] = useState('');
  const [depositDate, setDepositDate] = useState(new Date().toISOString().split('T')[0]);
  const [depositNote, setDepositNote] = useState('');
  const [depositReceiptUrl, setDepositReceiptUrl] = useState<string | null>(null);
  const [depositReceiptName, setDepositReceiptName] = useState('');
  const [depositReceiptType, setDepositReceiptType] = useState('');
  const [randomAddFundQuote, setRandomAddFundQuote] = useState(NAVBAR_MOTIVATIONS[0]);
  const depositFileInputRef = useRef<HTMLInputElement>(null);

  const handleOpenNavbarDepositModal = (goal: SavingsGoal) => {
    setActiveDepositGoal(goal);
    setDepositAmount('');
    setDepositDate(new Date().toISOString().split('T')[0]);
    setDepositNote('');
    setDepositReceiptUrl(null);
    setDepositReceiptName('');
    setDepositReceiptType('');
    setRandomAddFundQuote(NAVBAR_MOTIVATIONS[Math.floor(Math.random() * NAVBAR_MOTIVATIONS.length)]);
  };

  const processUploadedFile = (file: File) => {
    const maxBytes = 25 * 1024 * 1024;
    if (file.size > maxBytes) {
      addToast('File Too Large', 'Please select a file smaller than 25MB.', 'error');
      return;
    }
    const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
    const type = isPdf ? 'pdf' : file.type.startsWith('image/') ? 'image' : 'file';

    const reader = new FileReader();
    reader.onload = (e) => {
      const result = e.target?.result as string;
      setDepositReceiptUrl(result);
      setDepositReceiptName(file.name);
      setDepositReceiptType(type);
    };
    reader.readAsDataURL(file);
  };

  const handleDepositSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeDepositGoal) return;
    const dep = parseFloat(depositAmount);
    if (!dep || dep <= 0) {
      addToast('Invalid Deposit', 'Enter a valid amount to add.', 'error');
      return;
    }

    const newDeposit: SavingsDeposit = {
      id: `dep_${Date.now()}`,
      amount: dep,
      date: depositDate || new Date().toISOString().split('T')[0],
      notes: depositNote.trim() || undefined,
      receiptUrl: depositReceiptUrl || undefined,
      receiptName: depositReceiptName || undefined,
      receiptType: depositReceiptType || undefined,
      createdAt: new Date().toISOString(),
    };

    const updated: SavingsGoal = {
      ...activeDepositGoal,
      currentAmount: activeDepositGoal.currentAmount + dep,
      deposits: [newDeposit, ...(activeDepositGoal.deposits || [])],
    };

    saveSavingsGoal(updated);
    setActiveDepositGoal(null);
    setDepositAmount('');
    setDepositNote('');
    setDepositReceiptUrl(null);
    playPaymentNotificationSound();
    addToast('Funds Added', `Added ${formatINR(dep)} to ${activeDepositGoal.title}.`, 'success');
  };

  // Support Tickets for Admin / Merchant alerts
  const isAdmin = Boolean(
    currentUser?.role === 'admin' ||
    currentUser?.role === 'super_admin' ||
    currentUser?.email === 'anantyadav8924@gmail.com'
  );

  const [supportTickets, setSupportTickets] = useState<SupportTicket[]>([]);
  const prevTicketsCountRef = useRef<number | null>(null);

  const fetchSupportTickets = React.useCallback(async (isSilent = false) => {
    if (!currentUser) return;
    try {
      const res = await fetch(`/api/support/tickets?userId=${encodeURIComponent(currentUser.id)}&isAdmin=${isAdmin}`);
      const data = await res.json();
      if (data && data.success && Array.isArray(data.tickets)) {
        setSupportTickets(data.tickets);
        // Instant Alert: notify admin when a new unread inquiry arrives
        if (isAdmin && isSilent && prevTicketsCountRef.current !== null) {
          const prevCount = prevTicketsCountRef.current;
          const unreadList = data.tickets.filter((t: SupportTicket) => t.unreadByAdmin);
          if (unreadList.length > prevCount) {
            const newest = unreadList[0];
            addToast('New Support Inquiry! 🎫', `${newest.userName || 'Customer'}: ${newest.subject}`, 'warning');
          }
        }
        prevTicketsCountRef.current = data.tickets.filter((t: SupportTicket) => isAdmin ? t.unreadByAdmin : t.unreadByMerchant).length;
      }
    } catch (e) {
      // Ignore
    }
  }, [currentUser, isAdmin, addToast]);

  useEffect(() => {
    if (currentUser) {
      fetchSupportTickets();
      // Egress-friendly polling (30s for admin, 90s for merchant; instant updates via events)
      const pollMs = isAdmin ? 30000 : 90000;
      const interval = setInterval(() => {
        if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
          fetchSupportTickets(true);
        }
      }, pollMs);

      const ticketCreatedHandler = (e?: any) => {
        fetchSupportTickets(true);
        if (isAdmin && e?.detail) {
          addToast('New Support Inquiry! 🎫', `${e.detail.userName || 'Customer'}: ${e.detail.subject}`, 'warning');
        }
      };

      const storageHandler = (e: StorageEvent) => {
        if (e.key === 'khatapro_last_ticket_created' && e.newValue) {
          fetchSupportTickets(true);
          try {
            const parsed = JSON.parse(e.newValue);
            if (isAdmin && parsed.ticket) {
              addToast('New Support Inquiry! 🎫', `${parsed.ticket.userName || 'Customer'}: ${parsed.ticket.subject}`, 'warning');
            }
          } catch {}
        }
      };

      let bc: BroadcastChannel | null = null;
      try {
        bc = new BroadcastChannel('khatapro_support_channel');
        bc.onmessage = (event) => {
          if (event.data?.type === 'ticket_created') {
            fetchSupportTickets(true);
            if (isAdmin && event.data.ticket) {
              addToast('New Support Inquiry! 🎫', `${event.data.ticket.userName || 'Customer'}: ${event.data.ticket.subject}`, 'warning');
            }
          }
        };
      } catch {}

      window.addEventListener('khatapro_ticket_created', ticketCreatedHandler);
      window.addEventListener('storage', storageHandler);

      return () => {
        clearInterval(interval);
        window.removeEventListener('khatapro_ticket_created', ticketCreatedHandler);
        window.removeEventListener('storage', storageHandler);
        if (bc) bc.close();
      };
    }
  }, [currentUser, fetchSupportTickets, isAdmin, addToast]);

  const unreadSupportTickets = supportTickets.filter((t) => {
    const isUnread = isAdmin ? t.unreadByAdmin : t.unreadByMerchant;
    return isUnread && !dismissedAlerts.includes(`ticket_${t.id}`);
  });

  // Live Day's 1st Open Auto Backup Progress & Notification State
  const [autoBackupProgress, setAutoBackupProgress] = useState<any>(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem('skp_live_backup_progress');
        return saved ? JSON.parse(saved) : null;
      } catch {}
    }
    return null;
  });

  useEffect(() => {
    const handleProgress = (e: any) => {
      if (e.detail) {
        setAutoBackupProgress(e.detail);
      }
    };
    window.addEventListener('khatapro_backup_progress', handleProgress);
    return () => window.removeEventListener('khatapro_backup_progress', handleProgress);
  }, []);

  const isDriveGloballyEnabled = settings?.googleDriveSettings?.enabled !== false && (settings as any)?.googleDriveEnabled !== false;

  // Auto-clean stale or irrelevant "not connected" failed alerts
  useEffect(() => {
    if (autoBackupProgress?.status === 'failed') {
      const errText = (autoBackupProgress.error || autoBackupProgress.stepText || '').toLowerCase();
      if (!isDriveGloballyEnabled || errText.includes('not connected')) {
        try {
          localStorage.removeItem('skp_live_backup_progress');
          setAutoBackupProgress(null);
        } catch {}
      }
    }
  }, [autoBackupProgress, isDriveGloballyEnabled]);

  const handleCancelAutoBackup = () => {
    window.dispatchEvent(new CustomEvent('khatapro_backup_cancel'));
    addToast('Auto Backup Cancelled', "Today's auto backup has been cancelled.", 'info');
  };

  const handleLaterAutoBackup = () => {
    window.dispatchEvent(new CustomEvent('khatapro_backup_later'));
    addToast('Backup Postponed', 'Auto backup will run the next time you open KhataPro.', 'info');
  };

  const handleDismissBackupAlert = (dateKey: string) => {
    handleDismissAlert(`backup_${dateKey}`);
  };

  // Live Customer Cloud Drive Background Upload Progress & Control
  const [customerDriveProgress, setCustomerDriveProgress] = useState<any>(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem('skp_customer_drive_upload_progress');
        return saved ? JSON.parse(saved) : null;
      } catch {}
    }
    return null;
  });

  useEffect(() => {
    const handleDriveProgress = (e: any) => {
      if (e.detail) {
        setCustomerDriveProgress(e.detail);
      }
    };
    window.addEventListener('khatapro_customer_drive_upload_progress', handleDriveProgress);
    return () => window.removeEventListener('khatapro_customer_drive_upload_progress', handleDriveProgress);
  }, []);

  const handlePauseCustomerDriveUpload = () => {
    window.dispatchEvent(new CustomEvent('khatapro_customer_drive_upload_pause'));
    addToast('Upload Paused', 'Customer Cloud Drive upload has been paused.', 'info');
  };

  const handleResumeCustomerDriveUpload = () => {
    window.dispatchEvent(new CustomEvent('khatapro_customer_drive_upload_resume'));
    addToast('Upload Resumed', 'Customer Cloud Drive upload resumed.', 'info');
  };

  const handleCancelCustomerDriveUpload = () => {
    window.dispatchEvent(new CustomEvent('khatapro_customer_drive_upload_cancel'));
    addToast('Cancelling Upload...', 'Cancelling upload and deleting uploaded files from Cloud & Drive.', 'warning');
  };

  const handleDismissCustomerDriveAlert = (batchId: string) => {
    handleDismissAlert(`drive_upload_${batchId}`);
  };

  // Compute active non-dismissed alerts
  const lowStockProducts = products.filter(
    (p) => p.currentStock <= p.minStock && !dismissedAlerts.includes(`low_stock_${p.id}`)
  );
  const todayStr = new Date().toISOString().split('T')[0];
  const overdueReminders = reminders.filter((r) => {
    if (dismissedAlerts.includes(`overdue_${r.id}`) || dismissedAlerts.includes(`reminder_${r.id}`)) return false;
    if (r.status === 'sent') return false;
    // Reminder notification triggers strictly on or after set dueDate (never early for future dates)
    if (r.dueDate) {
      return r.dueDate <= todayStr;
    }
    return r.reminderType === 'overdue';
  });

  const dueSavingsGoals = savingsGoals.filter((g) => {
    if (dismissedAlerts.includes(`savings_${g.id}`)) return false;
    if (!g.deadline) return false;
    const now = new Date();
    const todayDay = now.getDate();
    const todayYear = now.getFullYear();
    const todayMonth = now.getMonth();

    const parts = g.deadline.split('-');
    const deadYear = parseInt(parts[0], 10);
    const deadMonth = parseInt(parts[1], 10) - 1;
    const targetDay = parseInt(parts[2], 10) || 1;
    const deadlineDate = new Date(deadYear, deadMonth, targetDay, 23, 59, 59);

    if (now.getTime() > deadlineDate.getTime()) return false;

    const hasDeposited = g.deposits?.some((dep) => {
      if (!dep.date && !dep.createdAt) return false;
      const d = new Date(dep.date || dep.createdAt);
      return d.getFullYear() === todayYear && d.getMonth() === todayMonth;
    });

    if (hasDeposited) return false;

    const maxDaysThisMonth = new Date(todayYear, todayMonth + 1, 0).getDate();
    const effectiveDay = Math.min(targetDay, maxDaysThisMonth);

    return todayDay >= effectiveDay;
  });

  const activeNoteReminders = (notes || []).filter((n) => {
    if (!n.reminderDate) return false;
    if (dismissedAlerts.includes(`note_${n.id}`)) return false;
    return n.reminderDate <= todayStr;
  });

  const activeTaskReminders = (tasks || []).filter((t) => {
    if (t.isCompleted) return false;
    if (!t.reminderDate && !t.dueDate) return false;
    if (dismissedAlerts.includes(`task_${t.id}`)) return false;
    const targetDate = t.reminderDate || t.dueDate;
    return targetDate! <= todayStr;
  });

  const isBackupRunning = autoBackupProgress?.status === 'running' && (!autoBackupProgress?.userId || autoBackupProgress.userId === currentUser?.id);
  const isBackupCompletedAlert =
    autoBackupProgress?.status === 'completed' &&
    autoBackupProgress?.date === todayStr &&
    (!autoBackupProgress?.userId || autoBackupProgress.userId === currentUser?.id) &&
    !dismissedAlerts.includes(`backup_${autoBackupProgress.date || todayStr}`);
  const isBackupFailedAlert =
    isDriveGloballyEnabled &&
    autoBackupProgress?.status === 'failed' &&
    autoBackupProgress?.date === todayStr &&
    (!autoBackupProgress?.userId || autoBackupProgress.userId === currentUser?.id) &&
    !dismissedAlerts.includes(`backup_failed_${autoBackupProgress.date || todayStr}`) &&
    !autoBackupProgress?.stepText?.toLowerCase().includes('not connected') &&
    !autoBackupProgress?.error?.toLowerCase().includes('not connected');

  const isDriveUploadRunning =
    customerDriveProgress?.status === 'uploading' || customerDriveProgress?.status === 'paused';
  const isDriveUploadCompletedAlert =
    customerDriveProgress?.status === 'completed' &&
    customerDriveProgress?.batchId &&
    !dismissedAlerts.includes(`drive_upload_${customerDriveProgress.batchId}`);

  const currentUserId = currentUser?.id;
  const unreadGroupAlerts = (groupNotifications || []).filter(
    (n) => {
      if (dismissedAlerts.includes(`grp_notif_${n.id}`)) return false;
      if (currentUserId && (n.actorUserId === currentUserId || (n.details && n.details.actorUserId === currentUserId))) {
        return false;
      }
      return true;
    }
  );

  const unreadP2PAlerts = (p2pAlerts || []).filter(
    (a) => !dismissedAlerts.includes(a.id) && !dismissedAlerts.includes(`p2p_${a.id}`)
  );

  const handleDismissP2PAlert = (alertId: string) => {
    handleDismissAlert(alertId);
    handleDismissAlert(`p2p_${alertId}`);
    dismissP2PAlert(alertId);
  };

  const handleDismissGroupAlert = (notifId: string) => {
    handleDismissAlert(`grp_notif_${notifId}`);
    dismissGroupNotification(notifId);
  };

  // Monthly Expense Budget Alert (2-Day Cadence Notification)
  const currentMonthExpenses = useMemo(() => {
    if (!expenses || expenses.length === 0) return 0;
    const now = new Date();
    const curYear = now.getFullYear();
    const curMonth = now.getMonth();
    return expenses
      .filter((e) => {
        try {
          const d = new Date(e.date);
          return d.getFullYear() === curYear && d.getMonth() === curMonth;
        } catch {
          return false;
        }
      })
      .reduce((sum, e) => sum + (Number(e.amount) || 0), 0);
  }, [expenses]);

  const monthlyBudgetCap = Number(settings?.monthlyBudgetCap) || 150000;
  const budgetPercentUsed = monthlyBudgetCap > 0 ? (currentMonthExpenses / monthlyBudgetCap) * 100 : 0;
  const availableBudget = Math.max(0, monthlyBudgetCap - currentMonthExpenses);

  // 2-day period bucket so a fresh alert appears every 2 days if budget is in risk/warning (>=50%)
  const twoDayPeriod = Math.floor(Date.now() / (2 * 24 * 60 * 60 * 1000));
  const budgetRiskLevel = budgetPercentUsed >= 70 ? 'danger' : budgetPercentUsed >= 50 ? 'warning' : 'ok';
  const budgetAlertId = `budget_${budgetRiskLevel}_period_${twoDayPeriod}`;

  const isBudgetRiskAlert =
    budgetPercentUsed >= 50 &&
    !dismissedAlerts.includes(budgetAlertId);

  const totalAlerts =
    lowStockProducts.length +
    overdueReminders.length +
    dueSavingsGoals.length +
    activeNoteReminders.length +
    activeTaskReminders.length +
    unreadSupportTickets.length +
    unreadGroupAlerts.length +
    unreadP2PAlerts.length +
    (isBudgetRiskAlert ? 1 : 0) +
    (isBackupRunning || isBackupCompletedAlert || isBackupFailedAlert ? 1 : 0) +
    (isDriveUploadRunning || isDriveUploadCompletedAlert ? 1 : 0);

  // 🔔 Play notification sound automatically whenever a new Notification/Alert ARRIVES (not on click)
  const knownAlertIdsRef = useRef<Set<string> | null>(null);

  useEffect(() => {
    const currentAlertIds = new Set<string>([
      ...lowStockProducts.map((p) => `low_stock_${p.id}`),
      ...overdueReminders.map((r) => `overdue_${r.id}`),
      ...dueSavingsGoals.map((g) => `savings_${g.id}`),
      ...activeNoteReminders.map((n) => `note_${n.id}`),
      ...activeTaskReminders.map((t) => `task_${t.id}`),
      ...unreadSupportTickets.map((t) => `ticket_${t.id}`),
      ...unreadGroupAlerts.map((n) => `grp_notif_${n.id}`),
      ...unreadP2PAlerts.map((a) => a.id),
    ]);
    if (isBackupCompletedAlert) currentAlertIds.add(`backup_${autoBackupProgress?.date || todayStr}`);
    if (isBackupFailedAlert) currentAlertIds.add(`backup_failed_${autoBackupProgress?.date || todayStr}`);
    if (isDriveUploadCompletedAlert && customerDriveProgress?.batchId) {
      currentAlertIds.add(`drive_upload_${customerDriveProgress.batchId}`);
    }
    if (isBudgetRiskAlert) {
      currentAlertIds.add(budgetAlertId);
    }

    if (knownAlertIdsRef.current === null) {
      // First mount: establish baseline without playing sound immediately on page refresh
      knownAlertIdsRef.current = currentAlertIds;
      return;
    }

    let hasNewAlert = false;
    for (const id of currentAlertIds) {
      if (!knownAlertIdsRef.current.has(id)) {
        hasNewAlert = true;
        break;
      }
    }

    knownAlertIdsRef.current = currentAlertIds;

    if (hasNewAlert) {
      playPaymentNotificationSound();
    }
  }, [
    lowStockProducts,
    overdueReminders,
    dueSavingsGoals,
    activeNoteReminders,
    activeTaskReminders,
    unreadSupportTickets,
    unreadGroupAlerts,
    unreadP2PAlerts,
    isBudgetRiskAlert,
    budgetAlertId,
    isBackupCompletedAlert,
    isBackupFailedAlert,
    isDriveUploadCompletedAlert,
    autoBackupProgress?.date,
    customerDriveProgress?.batchId,
    todayStr,
    playPaymentNotificationSound,
  ]);

  const handleClearAllAlerts = () => {
    const allIds: string[] = [
      ...dueSavingsGoals.map((g) => `savings_${g.id}`),
      ...lowStockProducts.map((p) => `low_stock_${p.id}`),
      ...overdueReminders.map((r) => `overdue_${r.id}`),
      ...activeNoteReminders.map((n) => `note_${n.id}`),
      ...activeTaskReminders.map((t) => `task_${t.id}`),
      ...unreadSupportTickets.map((t) => `ticket_${t.id}`),
      ...unreadGroupAlerts.map((n) => `grp_notif_${n.id}`),
      `backup_${autoBackupProgress?.date || todayStr}`,
      `backup_failed_${autoBackupProgress?.date || todayStr}`,
    ];
    if (isBudgetRiskAlert) {
      allIds.push(budgetAlertId);
    }
    if (customerDriveProgress?.batchId) {
      allIds.push(`drive_upload_${customerDriveProgress.batchId}`);
    }

    // Dismiss all unread group notifications in StorageService so they never return on reload/login
    unreadGroupAlerts.forEach((n) => {
      dismissGroupNotification(n.id);
    });

    // Dismiss all unread P2P alerts in StorageService
    unreadP2PAlerts.forEach((a) => {
      allIds.push(a.id);
      allIds.push(`p2p_${a.id}`);
    });
    clearAllP2PAlerts();

    // Clear stale completed or failed backup progress
    if (autoBackupProgress?.status === 'completed' || autoBackupProgress?.status === 'failed') {
      try {
        localStorage.removeItem('skp_live_backup_progress');
        setAutoBackupProgress(null);
      } catch {}
    }

    setDismissedAlerts((prev) => {
      const next = Array.from(new Set([...prev, ...allIds]));
      try {
        localStorage.setItem(dismissedAlertsKey, JSON.stringify(next));
      } catch (e) {}

      // Persist to cloud settings for cross-device & post-logout retention
      if (updateSettings && settings) {
        const curPay = settings.paymentSettings || {};
        const existingCloud = Array.isArray(curPay.dismissedAlertIds) ? curPay.dismissedAlertIds : [];
        const nextCloud = Array.from(new Set([...existingCloud, ...allIds])).slice(-300);
        updateSettings({
          paymentSettings: {
            ...curPay,
            dismissedAlertIds: nextCloud,
          },
        });
      }
      return next;
    });
    addToast('Alerts Cleared', 'All notifications and alerts have been dismissed.', 'info');
  };

  return (
    <>
      <header className="sticky top-0 z-40 w-full border-b border-slate-200/80 dark:border-slate-800 bg-white/80 dark:bg-slate-900/80 backdrop-blur-xl">
        <div className="flex items-center justify-between h-16 px-3 sm:px-4 md:px-6 lg:px-8 2xl:px-10">
          
          {/* Left: Mobile Menu Toggle & Brand */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <button
              onClick={onToggleSidebar}
              className="lg:hidden p-2 rounded-xl text-slate-500 hover:text-slate-800 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <Menu className="w-5 h-5" />
            </button>

            <Link
              href="/"
              prefetch={true}
              onMouseMove={(e) => {
                const rect = e.currentTarget.getBoundingClientRect();
                setBrandGlow({
                  x: e.clientX - rect.left,
                  y: e.clientY - rect.top,
                  active: true,
                });
              }}
              onMouseLeave={() => setBrandGlow((prev) => ({ ...prev, active: false }))}
              className="relative inline-flex items-center gap-2 sm:gap-2.5 px-3 py-1.5 -ml-2 rounded-2xl overflow-hidden group border border-transparent hover:border-indigo-400/35 dark:hover:border-indigo-500/35 hover:bg-white/70 dark:hover:bg-slate-800/40 hover:shadow-[0_0_24px_rgba(99,102,241,0.22)] transition-all duration-300"
            >
              {/* Cursor-following radial glow */}
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 rounded-2xl transition-opacity duration-300"
                style={{
                  opacity: brandGlow.active ? 1 : 0,
                  background: `radial-gradient(120px circle at ${brandGlow.x}px ${brandGlow.y}px, rgba(99, 102, 241, 0.28), rgba(236, 72, 153, 0.18) 45%, transparent 75%)`,
                }}
              />
              <div className="relative z-10 flex items-center gap-2 min-w-0">
                <span className="w-2 h-2 sm:w-2.5 sm:h-2.5 rounded-full bg-gradient-to-tr from-indigo-500 via-fuchsia-500 to-cyan-400 shadow-[0_0_10px_rgba(168,85,247,0.7)] group-hover:scale-125 transition-transform duration-300 shrink-0" />
                <div className="flex items-center font-black tracking-tight text-base sm:text-xl md:text-[22px] leading-none">
                  <span
                    className="truncate max-w-[200px] sm:max-w-xs md:max-w-md bg-gradient-to-r from-indigo-600 via-fuchsia-500 to-cyan-500 dark:from-indigo-400 dark:via-pink-400 dark:to-cyan-400 bg-clip-text text-transparent drop-shadow-[0_2px_10px_rgba(99,102,241,0.22)] group-hover:drop-shadow-[0_0_18px_rgba(168,85,247,0.55)] transition-all duration-300"
                    suppressHydrationWarning
                  >
                    {settings?.businessName || profile?.businessName || currentUser?.businessName || 'My Business'}
                  </span>
                </div>
              </div>
            </Link>
          </div>

          {/* Middle: Global Search Pill */}
          <div className="hidden md:flex flex-1 max-w-md mx-4 lg:mx-6">
            <button
              onClick={() => setIsSearchOpen(true)}
              className="w-full flex items-center justify-between px-3.5 py-2 text-xs text-black dark:text-slate-300 font-medium bg-slate-100/90 dark:bg-slate-800/80 hover:bg-slate-200/80 dark:hover:bg-slate-700/60 rounded-2xl border border-slate-300/80 dark:border-slate-700/50 transition-colors"
            >
              <span className="flex items-center gap-2">
                <Search className="w-4 h-4 text-slate-800 dark:text-slate-400" />
                <span className="text-black dark:text-slate-300">{t('searchPlaceholder', 'Search customers, invoices, products...')}</span>
              </span>
              <kbd className="px-2 py-0.5 text-[10px] font-mono bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-md text-black dark:text-slate-300 font-semibold">
                ⌘K
              </kbd>
            </button>
          </div>

          {/* Right: Actions */}
          <div className="flex items-center gap-1.5 sm:gap-2 md:gap-3 shrink-0">
            {/* Mobile Search Button */}
            <button
              onClick={() => setIsSearchOpen(true)}
              className="md:hidden p-2 rounded-2xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              title="Search everything"
            >
              <Search className="w-4 h-4" />
            </button>
            {/* Notification Bell */}
            <div ref={notificationRef} className="relative">
              <button
                onClick={() => {
                  setIsNotificationsOpen((prev) => !prev);
                }}
                className="relative p-2 sm:p-2.5 rounded-2xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                title="Notifications & Alerts"
              >
                <Bell className="w-4 h-4" />
                {totalAlerts > 0 && (
                  <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-rose-500 ring-2 ring-white dark:ring-slate-900 animate-pulse" />
                )}
              </button>

              {isNotificationsOpen && (
                <>
                  {/* Mobile backdrop to dismiss when clicking outside */}
                  <div
                    className="sm:hidden fixed inset-0 z-40 bg-black/25 backdrop-blur-[1px]"
                    onClick={() => setIsNotificationsOpen(false)}
                  />
                  <div className="fixed left-3 right-3 top-16 sm:absolute sm:left-auto sm:right-0 sm:top-auto sm:mt-2 sm:w-96 max-w-sm sm:max-w-none mx-auto sm:mx-0 p-3 sm:p-4 bg-white dark:bg-slate-900 rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 z-50 animate-in fade-in zoom-in-95 duration-100">
                    <div className="flex items-center justify-between pb-2.5 mb-2.5 border-b border-slate-100 dark:border-slate-800">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-slate-900 dark:text-white">
                          Notifications & Alerts
                        </span>
                        {totalAlerts > 0 ? (
                          <span className="text-[10px] px-2 py-0.5 rounded-full font-bold bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-400">
                            {totalAlerts} New
                          </span>
                        ) : (
                          <span className="text-[10px] px-2 py-0.5 rounded-full font-semibold bg-emerald-50 text-emerald-600 dark:bg-emerald-950 dark:text-emerald-400">
                            0 New
                          </span>
                        )}
                      </div>
                      {totalAlerts > 0 && (
                        <button
                          type="button"
                          onClick={handleClearAllAlerts}
                          className="text-[11px] font-semibold text-slate-500 hover:text-rose-600 dark:hover:text-rose-400 transition-colors flex items-center gap-1 cursor-pointer"
                          title="Dismiss all notifications"
                        >
                          <Trash2 className="w-3 h-3" />
                          <span>Clear All</span>
                        </button>
                      )}
                    </div>

                    <div className="space-y-2.5 max-h-[70vh] sm:max-h-80 overflow-y-auto pr-0.5">
                    {/* Customer Cloud Drive Background Upload in Progress / Paused */}
                    {isDriveUploadRunning && (
                      <div className="p-3 sm:p-3.5 rounded-2xl bg-gradient-to-r from-amber-50 to-orange-50/70 dark:from-amber-950/40 dark:to-orange-950/30 border border-amber-200/90 dark:border-amber-800/60 space-y-2.5 relative group shadow-sm">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <div className={`w-8 h-8 rounded-xl ${customerDriveProgress.status === 'paused' ? 'bg-amber-500' : 'bg-amber-600'} text-white flex items-center justify-center shrink-0 shadow-xs`}>
                              {customerDriveProgress.status === 'paused' ? (
                                <Pause className="w-4 h-4" />
                              ) : (
                                <Cloud className="w-4 h-4 animate-pulse" />
                              )}
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="text-xs font-black text-slate-900 dark:text-white truncate">
                                  {customerDriveProgress.customerName ? `${customerDriveProgress.customerName} - Drive Upload` : 'Customer Cloud Drive'}
                                </span>
                                <span className={`text-[9px] px-1.5 py-0.2 rounded font-bold uppercase tracking-wider font-mono ${
                                  customerDriveProgress.status === 'paused'
                                    ? 'bg-amber-500 text-white'
                                    : 'bg-emerald-500 text-white animate-pulse'
                                }`}>
                                  {customerDriveProgress.status === 'paused' ? 'Paused' : 'Uploading'}
                                </span>
                              </div>
                              <div className="text-[10px] text-amber-800/90 dark:text-amber-300 font-medium truncate flex items-center gap-1.5 mt-0.5">
                                <span>File {customerDriveProgress.currentFileIndex} of {customerDriveProgress.totalFiles}</span>
                                {customerDriveProgress.totalFolders > 0 && (
                                  <span className="flex items-center gap-0.5">
                                    • <Folder className="w-2.5 h-2.5 inline" /> {customerDriveProgress.totalFolders} {customerDriveProgress.totalFolders === 1 ? 'Folder' : 'Folders'}
                                  </span>
                                )}
                                {customerDriveProgress.currentFileName && (
                                  <span className="truncate max-w-[140px] text-slate-500 dark:text-slate-400">
                                    • {customerDriveProgress.currentFileName}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                          <span className="text-[9.5px] font-mono text-slate-400 shrink-0">
                            {customerDriveProgress.durationSeconds !== undefined ? `${customerDriveProgress.durationSeconds}s` : '0s'}
                          </span>
                        </div>

                        {/* Progress Bar & MB indicator */}
                        <div className="space-y-1">
                          <div className="flex items-center justify-between text-[10.5px] font-mono">
                            <span className="font-bold text-slate-700 dark:text-slate-300">
                              {Number(customerDriveProgress.uploadedMb || 0).toFixed(2)} MB / {Number(customerDriveProgress.totalMb || 0).toFixed(2)} MB
                            </span>
                            <span className="font-extrabold text-amber-600 dark:text-amber-400">
                              {customerDriveProgress.progressPercent || 0}%
                            </span>
                          </div>
                          <div className="w-full h-2 rounded-full bg-amber-100 dark:bg-amber-950/60 overflow-hidden">
                            <div
                              className={`h-full transition-all duration-300 rounded-full ${
                                customerDriveProgress.status === 'paused'
                                  ? 'bg-amber-400'
                                  : 'bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500 animate-pulse'
                              }`}
                              style={{ width: `${Math.min(100, Math.max(2, customerDriveProgress.progressPercent || 0))}%` }}
                            />
                          </div>
                        </div>

                        {/* 2 Action Buttons: Pause/Resume and Cancel */}
                        <div className="flex items-center justify-end gap-2 pt-1 border-t border-amber-100/80 dark:border-amber-900/40">
                          {/* Pause / Resume Button */}
                          {customerDriveProgress.status === 'paused' ? (
                            <button
                              type="button"
                              onClick={handleResumeCustomerDriveUpload}
                              className="px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/60 dark:hover:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-800 text-[10.5px] font-bold transition-colors cursor-pointer flex items-center gap-1 shadow-xs"
                              title="Resume background upload"
                            >
                              <Play className="w-3 h-3 fill-current" />
                              <span>Resume</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={handlePauseCustomerDriveUpload}
                              className="px-2.5 py-1 rounded-lg bg-amber-100/80 hover:bg-amber-200/80 dark:bg-amber-900/50 dark:hover:bg-amber-900/80 text-amber-900 dark:text-amber-200 border border-amber-300/80 dark:border-amber-700 text-[10.5px] font-bold transition-colors cursor-pointer flex items-center gap-1"
                              title="Pause uploading temporarily"
                            >
                              <Pause className="w-3 h-3" />
                              <span>Pause</span>
                            </button>
                          )}

                          {/* Cancel Button (Cancels & rolls back/deletes already uploaded files) */}
                          <button
                            type="button"
                            onClick={handleCancelCustomerDriveUpload}
                            className="px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/60 dark:hover:bg-rose-900/60 text-rose-700 dark:text-rose-300 border border-rose-200/80 dark:border-rose-800 text-[10.5px] font-bold transition-colors cursor-pointer flex items-center gap-1"
                            title="Cancel upload and delete already uploaded files"
                          >
                            <Trash2 className="w-3 h-3" />
                            <span>Cancel</span>
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Customer Cloud Drive Upload Completed Card */}
                    {isDriveUploadCompletedAlert && (
                      <div className="p-3 sm:p-3.5 rounded-2xl bg-gradient-to-r from-emerald-50 to-teal-50/70 dark:from-emerald-950/40 dark:to-teal-950/30 border border-emerald-200/90 dark:border-emerald-800/60 space-y-2 relative group shadow-sm">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <div className="w-8 h-8 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-xs">
                              <CheckCircle2 className="w-4 h-4" />
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="text-xs font-black text-emerald-950 dark:text-emerald-100 truncate">
                                  Drive Upload Completed
                                </span>
                                <span className="text-[9px] px-1.5 py-0.2 rounded font-bold uppercase tracking-wider bg-emerald-500 text-white font-mono">
                                  100% Synced
                                </span>
                              </div>
                              <div className="text-[10px] text-emerald-700/90 dark:text-emerald-300 font-medium truncate">
                                {customerDriveProgress.customerName || 'Customer'} - Saved to Cloud &amp; Google Drive
                              </div>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => handleDismissCustomerDriveAlert(customerDriveProgress.batchId)}
                            title="Dismiss notification"
                            className="p-1 rounded-lg text-emerald-400 hover:text-emerald-700 dark:hover:text-emerald-200 hover:bg-emerald-200/50 dark:hover:bg-emerald-900/50 transition-colors cursor-pointer shrink-0"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        {/* Detailed Metrics: Total Files/Folders, MB and Time Taken */}
                        <div className="p-2 rounded-xl bg-white/80 dark:bg-slate-900/80 border border-emerald-100/90 dark:border-emerald-900/40 grid grid-cols-3 gap-1.5 text-[10.5px] text-center font-mono">
                          <div>
                            <span className="text-slate-400 block text-[9px] font-sans">Uploaded</span>
                            <span className="font-bold text-slate-800 dark:text-slate-200">
                              {customerDriveProgress.totalFiles} {customerDriveProgress.totalFiles === 1 ? 'file' : 'files'}
                              {customerDriveProgress.totalFolders > 0 ? `, ${customerDriveProgress.totalFolders} fld` : ''}
                            </span>
                          </div>
                          <div className="border-x border-slate-100 dark:border-slate-800">
                            <span className="text-slate-400 block text-[9px] font-sans">Total Size</span>
                            <span className="font-bold text-emerald-700 dark:text-emerald-300">
                              {customerDriveProgress.finalSizeMb || customerDriveProgress.totalMb?.toFixed(2) || '0.00'} MB
                            </span>
                          </div>
                          <div>
                            <span className="text-slate-400 block text-[9px] font-sans">Time Taken</span>
                            <span className="font-bold text-slate-800 dark:text-slate-200">
                              {customerDriveProgress.durationSeconds || '0'}s
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center justify-between text-[9px] text-slate-400 font-mono pt-0.5">
                          <span className="truncate max-w-[200px]">Folder: {customerDriveProgress.customerName} CRM</span>
                          <span>{customerDriveProgress.timestamp ? new Date(customerDriveProgress.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Just now'}</span>
                        </div>
                      </div>
                    )}

                    {/* Customer Drive Upload Cancelled Notice (if not dismissed) */}
                    {customerDriveProgress?.status === 'cancelled' &&
                      customerDriveProgress?.batchId &&
                      !dismissedAlerts.includes(`drive_upload_${customerDriveProgress.batchId}`) && (
                        <div className="p-2.5 rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-900/60 flex items-center justify-between gap-2 text-[10.5px]">
                          <div className="flex items-center gap-2 min-w-0">
                            <X className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                            <span className="text-rose-700 dark:text-rose-300 truncate">
                              Upload for {customerDriveProgress.customerName || 'Customer'} was cancelled &amp; cleaned up.
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleDismissCustomerDriveAlert(customerDriveProgress.batchId)}
                            className="p-1 text-rose-400 hover:text-rose-600 dark:hover:text-rose-200 shrink-0"
                            title="Dismiss"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                      )}

                    {/* Live Day 1st Open Auto Backup in Progress */}
                    {isBackupRunning && (
                      <div className="p-3 sm:p-3.5 rounded-2xl bg-gradient-to-r from-blue-50 to-indigo-50/70 dark:from-blue-950/40 dark:to-indigo-950/30 border border-blue-200/90 dark:border-blue-800/60 space-y-2.5 relative group shadow-sm">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <div className="w-8 h-8 rounded-xl bg-blue-600 text-white flex items-center justify-center shrink-0 shadow-xs">
                              <Loader2 className="w-4 h-4 animate-spin" />
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="text-xs font-black text-slate-900 dark:text-white truncate">
                                  Day&apos;s 1st Auto Backup
                                </span>
                                <span className="text-[9px] px-1.5 py-0.2 rounded font-bold uppercase tracking-wider bg-blue-500 text-white font-mono animate-pulse">
                                  Running
                                </span>
                              </div>
                              <div className="text-[10px] text-blue-700/90 dark:text-blue-300 font-medium truncate">
                                {autoBackupProgress.stepText || 'Backing up ledger data to Cloud...'}
                              </div>
                            </div>
                          </div>
                          <span className="text-[9.5px] font-mono text-slate-400 shrink-0">
                            {autoBackupProgress.durationSeconds ? `${autoBackupProgress.durationSeconds}s` : 'Starting...'}
                          </span>
                        </div>

                        {/* Progress Bar & MB indicator */}
                        <div className="space-y-1">
                          <div className="flex items-center justify-between text-[10.5px] font-mono">
                            <span className="font-bold text-slate-700 dark:text-slate-300">
                              {autoBackupProgress.processedMb?.toFixed(2) || '0.20'} MB / {autoBackupProgress.totalMb?.toFixed(2) || '1.85'} MB
                            </span>
                            <span className="font-extrabold text-blue-600 dark:text-blue-400">
                              {autoBackupProgress.progressPercent || 15}%
                            </span>
                          </div>
                          <div className="w-full h-2 rounded-full bg-blue-100 dark:bg-blue-950/60 overflow-hidden">
                            <div
                              className="h-full bg-gradient-to-r from-blue-500 via-indigo-600 to-purple-600 transition-all duration-300 rounded-full"
                              style={{ width: `${autoBackupProgress.progressPercent || 15}%` }}
                            />
                          </div>
                        </div>

                        {/* 2 Options: Cancel and Later */}
                        <div className="flex items-center justify-end gap-2 pt-1 border-t border-blue-100/80 dark:border-blue-900/40">
                          <button
                            type="button"
                            onClick={handleCancelAutoBackup}
                            className="px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/60 dark:hover:bg-rose-900/60 text-rose-700 dark:text-rose-300 border border-rose-200/80 dark:border-rose-800 text-[10.5px] font-bold transition-colors cursor-pointer flex items-center gap-1"
                            title="Cancel auto backup for today"
                          >
                            <X className="w-3 h-3" />
                            <span>Cancel</span>
                          </button>

                          <button
                            type="button"
                            onClick={handleLaterAutoBackup}
                            className="px-2.5 py-1 rounded-lg bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 text-[10.5px] font-bold shadow-xs transition-colors cursor-pointer flex items-center gap-1"
                            title="Postpone auto backup to next app open"
                          >
                            <Clock className="w-3 h-3 text-slate-500" />
                            <span>Later (Next Open)</span>
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Auto Backup Failed Alert Card */}
                    {isBackupFailedAlert && (
                      <div className="p-3 sm:p-3.5 rounded-2xl bg-gradient-to-r from-rose-50 via-red-50 to-amber-50/50 dark:from-rose-950/40 dark:via-red-950/30 dark:to-amber-950/20 border border-rose-300 dark:border-rose-800/70 space-y-2.5 relative group shadow-sm">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div className="w-8 h-8 rounded-xl bg-rose-600 text-white flex items-center justify-center shrink-0 shadow-xs">
                              <AlertTriangle className="w-4 h-4 text-white animate-pulse" />
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="text-xs font-black text-rose-950 dark:text-rose-100 truncate">
                                  Auto Backup Failed
                                </span>
                                <span className="text-[9px] px-1.5 py-0.2 rounded font-bold uppercase tracking-wider bg-rose-600 text-white font-mono">
                                  Failed
                                </span>
                              </div>
                              <div className="text-[10.5px] text-rose-800/90 dark:text-rose-300 font-medium leading-tight mt-0.5">
                                {autoBackupProgress.error || autoBackupProgress.stepText || 'Cloud backup to Google Drive could not be completed.'}
                              </div>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => handleDismissBackupAlert(`failed_${autoBackupProgress.date || todayStr}`)}
                            title="Dismiss notification"
                            className="p-1 rounded-lg text-rose-400 hover:text-rose-700 dark:hover:text-rose-200 hover:bg-rose-200/50 dark:hover:bg-rose-900/50 transition-colors cursor-pointer shrink-0"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        {/* Action buttons: Reconnect Google Drive & Retry Backup */}
                        <div className="flex items-center gap-2 pt-0.5">
                          <a
                            href={`/api/backup/google-drive/auth?userId=${encodeURIComponent(currentUser?.id || '')}&returnUrl=${encodeURIComponent(typeof window !== 'undefined' ? window.location.pathname : '/khata')}`}
                            className="flex-1 py-1.5 px-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 active:scale-98 text-white text-[11px] font-bold text-center shadow-xs transition flex items-center justify-center gap-1.5"
                          >
                            <svg className="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24">
                              <path fill="#ffffff" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                              <path fill="#ffffff" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                              <path fill="#ffffff" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                              <path fill="#ffffff" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
                            </svg>
                            <span>Reconnect Google Drive</span>
                          </a>

                          <button
                            type="button"
                            onClick={() => {
                              window.dispatchEvent(new CustomEvent('khatapro_retry_daily_backup', { detail: { userId: currentUser?.id } }));
                              addToast('Retrying Backup', 'Initiating fresh backup attempt...', 'info');
                            }}
                            className="py-1.5 px-3 rounded-xl bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700 text-[11px] font-bold shadow-xs transition flex items-center gap-1 cursor-pointer"
                          >
                            <RefreshCw className="w-3 h-3 text-slate-600 dark:text-slate-300" />
                            <span>Retry</span>
                          </button>
                        </div>

                        <div className="flex items-center justify-between text-[9px] text-slate-400 font-mono pt-0.5">
                          <span>Recheck: Not verified in Drive</span>
                          <span>{autoBackupProgress.timestamp ? new Date(autoBackupProgress.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Today'}</span>
                        </div>
                      </div>
                    )}

                    {/* Auto Backup Completed Alert Card */}
                    {isBackupCompletedAlert && (
                      <div className="p-3 sm:p-3.5 rounded-2xl bg-gradient-to-r from-emerald-50 to-teal-50/70 dark:from-emerald-950/40 dark:to-teal-950/30 border border-emerald-200/90 dark:border-emerald-800/60 space-y-2 relative group shadow-sm">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2 min-w-0">
                            <div className="w-8 h-8 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0 shadow-xs">
                              <CheckCircle2 className="w-4 h-4" />
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="text-xs font-black text-emerald-950 dark:text-emerald-100 truncate">
                                  Auto Backup Completed
                                </span>
                                <span className="text-[9px] px-1.5 py-0.2 rounded font-bold uppercase tracking-wider bg-emerald-500 text-white font-mono">
                                  100% Synced
                                </span>
                              </div>
                              <div className="text-[10px] text-emerald-700/90 dark:text-emerald-300 font-medium">
                                Day&apos;s 1st auto backup saved to Cloud &amp; Google Drive
                              </div>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => handleDismissBackupAlert(autoBackupProgress.date || todayStr)}
                            title="Dismiss notification"
                            className="p-1 rounded-lg text-emerald-400 hover:text-emerald-700 dark:hover:text-emerald-200 hover:bg-emerald-200/50 dark:hover:bg-emerald-900/50 transition-colors cursor-pointer shrink-0"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        {/* Detailed Metrics: Total MB and Time Taken */}
                        <div className="p-2 rounded-xl bg-white/80 dark:bg-slate-900/80 border border-emerald-100/90 dark:border-emerald-900/40 grid grid-cols-2 gap-2 text-[10.5px] text-center font-mono">
                          <div>
                            <span className="text-slate-400 block text-[9px] font-sans">Total File Size</span>
                            <span className="font-bold text-emerald-700 dark:text-emerald-300">
                              {autoBackupProgress.finalSizeMb || autoBackupProgress.totalMb?.toFixed(2) || '1.85'} MB
                            </span>
                          </div>
                          <div className="border-l border-slate-100 dark:border-slate-800">
                            <span className="text-slate-400 block text-[9px] font-sans">Backup Time Taken</span>
                            <span className="font-bold text-slate-800 dark:text-slate-200">
                              {autoBackupProgress.durationSeconds || '2.1'}s
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center justify-between text-[9px] text-slate-400 font-mono pt-0.5">
                          <span className="truncate max-w-[200px]">{autoBackupProgress.filename || 'SmartKhata-Backup.zip'}</span>
                          <span>{autoBackupProgress.timestamp ? new Date(autoBackupProgress.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Today'}</span>
                        </div>
                      </div>
                    )}

                    {/* Postponed / Cancelled Notice (if not dismissed) */}
                    {(autoBackupProgress?.status === 'cancelled' || autoBackupProgress?.status === 'postponed') &&
                      !dismissedAlerts.includes(`backup_${autoBackupProgress.date || todayStr}`) && (
                        <div className="p-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-2 text-[10.5px]">
                          <div className="flex items-center gap-2 min-w-0">
                            <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                            <span className="text-slate-600 dark:text-slate-400 truncate">
                              {autoBackupProgress.status === 'cancelled'
                                ? "Today's auto backup was cancelled."
                                : 'Auto backup postponed to next open.'}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleDismissBackupAlert(autoBackupProgress.date || todayStr)}
                            className="p-1 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 shrink-0"
                            title="Dismiss"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                      )}

                    {/* Unread Khata Group Notifications & Alerts */}
                    {unreadGroupAlerts.length > 0 && (
                      <div className="space-y-2">
                        {unreadGroupAlerts.map((notif) => (
                          <div
                            key={notif.id}
                            className={`p-3 rounded-2xl border space-y-2 relative group shadow-xs ${
                              notif.type === 'record_edited'
                                ? 'bg-gradient-to-r from-amber-50 to-orange-50/70 dark:from-amber-950/40 dark:to-orange-950/30 border-amber-200/90 dark:border-amber-800/60'
                                : notif.type === 'member_joined'
                                ? 'bg-gradient-to-r from-purple-50 to-indigo-50/70 dark:from-purple-950/40 dark:to-indigo-950/30 border-purple-200/90 dark:border-purple-800/60'
                                : 'bg-gradient-to-r from-emerald-50 to-teal-50/70 dark:from-emerald-950/40 dark:to-teal-950/30 border-emerald-200/90 dark:border-emerald-800/60'
                            }`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex items-center gap-2 min-w-0">
                                <div className={`w-8 h-8 rounded-xl text-white flex items-center justify-center shrink-0 shadow-xs ${
                                  notif.type === 'record_edited' ? 'bg-amber-600' : notif.type === 'member_joined' ? 'bg-purple-600' : 'bg-emerald-600'
                                }`}>
                                  {notif.type === 'record_edited' ? (
                                    <RotateCcw className="w-4 h-4" />
                                  ) : notif.type === 'member_joined' ? (
                                    <Users className="w-4 h-4" />
                                  ) : (
                                    <Coins className="w-4 h-4" />
                                  )}
                                </div>
                                <div className="min-w-0">
                                  <div className="flex items-center gap-1.5 flex-wrap">
                                    <span className="text-xs font-black text-slate-900 dark:text-white truncate">
                                      {notif.groupName}
                                    </span>
                                    <span className="text-[9px] px-1.5 py-0.2 rounded font-bold uppercase tracking-wider font-mono bg-purple-500 text-white">
                                      @{notif.groupUsername}
                                    </span>
                                    <span className={`text-[9px] px-1.5 py-0.2 rounded font-bold uppercase tracking-wider text-white font-mono ${
                                      notif.type === 'member_joined' ? 'bg-purple-600 animate-pulse' : notif.type === 'record_edited' ? 'bg-amber-600' : 'bg-rose-500'
                                    }`}>
                                      {notif.type === 'record_edited' ? 'Record Edited' : notif.type === 'member_joined' ? 'New Merchant Joined' : 'Amount Divided'}
                                    </span>
                                  </div>
                                  <div className="text-[10px] text-slate-700 dark:text-slate-300 font-medium truncate mt-0.5">
                                    {notif.message}
                                  </div>
                                </div>
                              </div>

                              <button
                                type="button"
                                onClick={() => handleDismissGroupAlert(notif.id)}
                                title="Dismiss notification"
                                className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors cursor-pointer shrink-0"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>

                            <div className="flex items-center justify-between gap-2 pt-0.5">
                              <span className="text-[9px] text-slate-400 font-mono">
                                {new Date(notif.createdAt).toLocaleDateString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                              </span>

                              <Link
                                href={`/khata?groupId=${notif.groupId}`}
                                prefetch={true}
                                onClick={() => setIsNotificationsOpen(false)}
                                className="px-3 py-1.5 rounded-xl text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 shadow-sm shadow-indigo-600/30 active:scale-95 transition-all flex items-center gap-1 cursor-pointer"
                              >
                                <ArrowRight className="w-3.5 h-3.5" />
                                <span>Open Group Khata</span>
                              </Link>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Realtime P2P Peer Merchant Transaction Alerts */}
                    {unreadP2PAlerts.length > 0 && (
                      <div className="space-y-2">
                        {unreadP2PAlerts.map((alert) => {
                          const isMerchantAdded = alert.alertKind === 'merchant_added';
                          const isEdited = alert.alertKind === 'transaction_edited';
                          const isDeleted = alert.alertKind === 'transaction_deleted';
                          const isGot = alert.type === 'debit';
                          return (
                            <div
                              key={alert.id}
                              className={`p-3 rounded-2xl border space-y-2 relative group shadow-xs ${
                                isMerchantAdded
                                  ? 'bg-gradient-to-r from-emerald-50 to-indigo-50/70 dark:from-emerald-950/40 dark:to-indigo-950/30 border-emerald-200/90 dark:border-emerald-800/60'
                                  : isEdited
                                  ? 'bg-gradient-to-r from-amber-50 to-orange-50/70 dark:from-amber-950/40 dark:to-orange-950/30 border-amber-200/90 dark:border-amber-800/60'
                                  : isDeleted
                                  ? 'bg-gradient-to-r from-rose-50 to-red-50/70 dark:from-rose-950/40 dark:to-red-950/30 border-rose-300/90 dark:border-rose-800/60'
                                  : isGot
                                  ? 'bg-gradient-to-r from-emerald-50 to-teal-50/70 dark:from-emerald-950/40 dark:to-teal-950/30 border-emerald-200/90 dark:border-emerald-800/60'
                                  : 'bg-gradient-to-r from-rose-50 to-amber-50/70 dark:from-rose-950/40 dark:to-amber-950/30 border-rose-200/90 dark:border-rose-800/60'
                              }`}
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div className="flex items-center gap-2 min-w-0">
                                  <div
                                    className={`w-8 h-8 rounded-xl text-white flex items-center justify-center shrink-0 shadow-xs ${
                                      isMerchantAdded
                                        ? 'bg-indigo-600'
                                        : isEdited
                                        ? 'bg-amber-600'
                                        : isDeleted
                                        ? 'bg-rose-600'
                                        : isGot
                                        ? 'bg-emerald-600'
                                        : 'bg-rose-600'
                                    }`}
                                  >
                                    {isMerchantAdded ? (
                                      <Users className="w-4 h-4" />
                                    ) : isDeleted ? (
                                      <Trash2 className="w-4 h-4" />
                                    ) : isGot ? (
                                      <ArrowDownLeft className="w-4 h-4" />
                                    ) : (
                                      <ArrowUpRight className="w-4 h-4" />
                                    )}
                                  </div>
                                  <div className="min-w-0">
                                    <div className="flex items-center gap-1.5 flex-wrap">
                                      <span className="text-xs font-black text-slate-900 dark:text-white truncate">
                                        {alert.peerMerchantName}
                                      </span>
                                      {isMerchantAdded ? (
                                        <span className="text-[8.5px] px-1.5 py-0.5 rounded font-bold uppercase tracking-wider font-mono bg-emerald-600 text-white">
                                          Added You Khata
                                        </span>
                                      ) : isEdited ? (
                                        <>
                                          <span className="text-[8.5px] px-1.5 py-0.5 rounded font-bold uppercase tracking-wider font-mono bg-amber-600 text-white">
                                            Edited
                                          </span>
                                          <span className="text-[9px] px-1.5 py-0.5 rounded font-bold font-mono bg-slate-900 text-white dark:bg-white dark:text-slate-900">
                                            Old: ₹{alert.oldAmount ?? alert.amount} → New: ₹{alert.amount}
                                          </span>
                                        </>
                                      ) : isDeleted ? (
                                        <>
                                          <span className="text-[8.5px] px-1.5 py-0.5 rounded font-bold uppercase tracking-wider font-mono bg-rose-600 text-white">
                                            Deleted
                                          </span>
                                          <span className="text-[9px] px-1.5 py-0.5 rounded font-bold font-mono bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300">
                                            ₹{alert.oldAmount ?? alert.amount}
                                          </span>
                                        </>
                                      ) : (
                                        <>
                                          <span className="text-[8.5px] px-1.5 py-0.2 rounded font-bold uppercase tracking-wider font-mono bg-indigo-600 text-white">
                                            Verified Khata
                                          </span>
                                          <span
                                            className={`text-[9px] px-1.5 py-0.2 rounded font-bold uppercase tracking-wider text-white font-mono ${
                                              isGot ? 'bg-emerald-600 animate-pulse' : 'bg-rose-600 animate-pulse'
                                            }`}
                                          >
                                            {isGot ? `+ ₹${alert.amount} Received` : `- ₹${alert.amount} Given`}
                                          </span>
                                        </>
                                      )}
                                    </div>
                                    <div className="text-[10px] text-slate-700 dark:text-slate-300 font-medium truncate mt-0.5">
                                      {isMerchantAdded
                                        ? 'New Merchant Add KhataBook'
                                        : isEdited
                                        ? `${alert.peerMerchantName} edited transaction (Old: ₹${alert.oldAmount ?? alert.amount} → New: ₹${alert.amount})${alert.note ? ` • "${alert.note}"` : ''}`
                                        : isDeleted
                                        ? `${alert.peerMerchantName} deleted ₹${alert.oldAmount ?? alert.amount} transaction${alert.note ? ` • "${alert.note}"` : ''}`
                                        : alert.note
                                        ? `"${alert.note}"`
                                        : `${alert.peerMerchantName} recorded transaction in your Khata`}
                                    </div>
                                  </div>
                                </div>

                                <button
                                  type="button"
                                  onClick={() => handleDismissP2PAlert(alert.id)}
                                  title="Dismiss alert"
                                  className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors cursor-pointer shrink-0"
                                >
                                  <X className="w-3.5 h-3.5" />
                                </button>
                              </div>

                              <div className="flex items-center justify-between gap-2 pt-0.5">
                                <span className="text-[9px] text-slate-400 font-mono">
                                  {new Date(alert.createdAt || Date.now()).toLocaleDateString([], {
                                    month: 'short',
                                    day: 'numeric',
                                    hour: '2-digit',
                                    minute: '2-digit',
                                  })}
                                </span>

                                <Link
                                  href={`/khata?customerId=${alert.customerId}`}
                                  prefetch={true}
                                  onClick={() => setIsNotificationsOpen(false)}
                                  className="px-3 py-1.5 rounded-xl text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 shadow-sm shadow-indigo-600/30 active:scale-95 transition-all flex items-center gap-1 cursor-pointer"
                                >
                                  <ArrowRight className="w-3.5 h-3.5" />
                                  <span>Open Khata</span>
                                </Link>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* Unread Support Inquiries / Tickets (Admin & Merchant) */}
                    {unreadSupportTickets.length > 0 && (
                      <div className="space-y-2">
                        {unreadSupportTickets.map((ticket) => (
                          <div
                            key={ticket.id}
                            className="p-3 rounded-2xl bg-gradient-to-r from-indigo-50 to-purple-50/70 dark:from-indigo-950/40 dark:to-purple-950/30 border border-indigo-200/90 dark:border-indigo-800/60 space-y-2 relative group shadow-xs"
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex items-center gap-2 min-w-0">
                                <div className="w-8 h-8 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0 shadow-xs">
                                  <Headphones className="w-4 h-4" />
                                </div>
                                <div className="min-w-0">
                                  <div className="flex items-center gap-1.5 flex-wrap">
                                    <span className="text-xs font-black text-indigo-950 dark:text-indigo-200 truncate">
                                      {ticket.ticketNo}: {ticket.subject}
                                    </span>
                                    <span className="text-[9px] px-1.5 py-0.2 rounded font-bold uppercase tracking-wider bg-rose-500 text-white font-mono animate-pulse">
                                      {isAdmin ? 'New Customer Inquiry' : 'Support Update'}
                                    </span>
                                  </div>
                                  <div className="text-[10px] text-indigo-700/90 dark:text-indigo-300 font-medium truncate">
                                    Customer: <span className="font-bold">{ticket.userName || 'Customer'}</span>
                                    {ticket.userPhone ? ` • 📞 ${ticket.userPhone}` : ''}
                                    {ticket.userEmail ? ` • ✉️ ${ticket.userEmail}` : ''}
                                  </div>
                                </div>
                              </div>

                              <button
                                type="button"
                                onClick={() => handleDismissAlert(`ticket_${ticket.id}`)}
                                title="Dismiss this notification"
                                className="p-1 rounded-lg text-indigo-400 hover:text-indigo-700 dark:hover:text-indigo-200 hover:bg-indigo-200/50 dark:hover:bg-indigo-900/50 transition-colors cursor-pointer shrink-0"
                              >
                                <X className="w-3.5 h-3.5" />
                              </button>
                            </div>

                            {ticket.messages && ticket.messages.length > 0 && (
                              <p className="text-[11px] text-slate-600 dark:text-slate-300 bg-white/80 dark:bg-slate-900/80 p-2 rounded-xl border border-indigo-100/70 dark:border-indigo-900/40 line-clamp-2 leading-relaxed italic">
                                "{ticket.messages[0].text}"
                              </p>
                            )}

                            <div className="flex items-center justify-between gap-2 pt-0.5">
                              <span className="text-[9px] text-slate-400 font-mono">
                                {new Date(ticket.createdAt).toLocaleDateString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })}
                              </span>

                              <button
                                type="button"
                                onClick={() => {
                                  setIsNotificationsOpen(false);
                                  window.dispatchEvent(new CustomEvent('open_support_chat', { detail: { ticketId: ticket.id } }));
                                }}
                                className="px-3 py-1.5 rounded-xl text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 shadow-sm shadow-indigo-600/30 active:scale-95 transition-all flex items-center gap-1 cursor-pointer"
                              >
                                <MessageSquare className="w-3.5 h-3.5" />
                                <span>Open Full Inquiry &amp; Chat</span>
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Due Savings Goals Notifications */}
                    {dueSavingsGoals.length > 0 && (
                      <div className="space-y-2">
                        {dueSavingsGoals.map((goal) => {
                          const targetDay = goal.deadline ? parseInt(goal.deadline.split('-')[2], 10) : 1;
                          const remaining = Math.max(0, goal.targetAmount - goal.currentAmount);

                          return (
                            <div
                              key={goal.id}
                              className="p-3 rounded-2xl bg-gradient-to-r from-amber-50 to-orange-50/70 dark:from-amber-950/40 dark:to-orange-950/30 border border-amber-200/90 dark:border-amber-800/60 space-y-2 relative group shadow-xs"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div className="flex items-center gap-2 min-w-0">
                                  <div className="w-8 h-8 rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0 shadow-xs">
                                    <PiggyBank className="w-4 h-4" />
                                  </div>
                                  <div className="min-w-0">
                                    <div className="flex items-center gap-1.5 flex-wrap">
                                      <span className="text-xs font-black text-amber-950 dark:text-amber-200 truncate">
                                        {goal.title}
                                      </span>
                                      <span className="text-[9px] px-1.5 py-0.2 rounded font-bold uppercase tracking-wider bg-amber-200/80 dark:bg-amber-900/70 text-amber-900 dark:text-amber-200 font-mono">
                                        Day {targetDay}th
                                      </span>
                                    </div>
                                    <div className="text-[10px] text-amber-700/90 dark:text-amber-400 font-medium">
                                      Category: {goal.category}
                                    </div>
                                  </div>
                                </div>

                                {/* Individual Close / Dismiss Button */}
                                <button
                                  type="button"
                                  onClick={() => handleDismissAlert(`savings_${goal.id}`)}
                                  title="Dismiss this notification"
                                  className="p-1 rounded-lg text-amber-400 hover:text-amber-700 dark:hover:text-amber-200 hover:bg-amber-200/50 dark:hover:bg-amber-900/50 transition-colors cursor-pointer shrink-0"
                                >
                                  <X className="w-3.5 h-3.5" />
                                </button>
                              </div>

                              {/* Detailed Financial Breakdown */}
                              <div className="p-2 rounded-xl bg-white/80 dark:bg-slate-900/80 border border-amber-100/90 dark:border-amber-900/40 grid grid-cols-3 gap-1 text-[10px] text-center">
                                <div>
                                  <span className="text-slate-400 block text-[9px]">Saved</span>
                                  <span className="font-bold font-mono text-emerald-600">{formatINR(goal.currentAmount)}</span>
                                </div>
                                <div className="border-x border-slate-100 dark:border-slate-800">
                                  <span className="text-slate-400 block text-[9px]">Needed</span>
                                  <span className="font-bold font-mono text-amber-700 dark:text-amber-300">{formatINR(remaining)}</span>
                                </div>
                                <div>
                                  <span className="text-slate-400 block text-[9px]">Target</span>
                                  <span className="font-bold font-mono text-slate-700 dark:text-slate-300">{formatINR(goal.targetAmount)}</span>
                                </div>
                              </div>

                              {/* Direct Action Row */}
                              <div className="flex items-center justify-between gap-2 pt-0.5">
                                <Link
                                  href="/savings"
                                  prefetch={true}
                                  onClick={() => setIsNotificationsOpen(false)}
                                  className="text-[11px] font-semibold text-slate-500 hover:text-indigo-600 dark:hover:text-indigo-400 flex items-center gap-1 transition-colors"
                                >
                                  <span>View in Savings</span>
                                  <ArrowRight className="w-3 h-3" />
                                </Link>

                                <button
                                  type="button"
                                  onClick={() => {
                                    setIsNotificationsOpen(false);
                                    handleOpenNavbarDepositModal(goal);
                                  }}
                                  className="px-3 py-1.5 rounded-xl text-xs font-bold text-white bg-amber-600 hover:bg-amber-700 shadow-sm shadow-amber-600/30 active:scale-95 transition-all flex items-center gap-1 cursor-pointer"
                                >
                                  <Plus className="w-3.5 h-3.5" />
                                  <span>Add Funds</span>
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* Monthly Expense Budget Risk / Warning Alert (2-Day Cadence) */}
                    {isBudgetRiskAlert && (
                      <div className={`p-2.5 sm:p-3 rounded-2xl flex items-start justify-between gap-2 shadow-xs ${
                        budgetPercentUsed >= 70
                          ? 'bg-rose-50/90 dark:bg-rose-950/50 border border-rose-300 dark:border-rose-800'
                          : 'bg-amber-50/90 dark:bg-amber-950/50 border border-amber-300 dark:border-amber-800'
                      }`}>
                        <div className="flex items-start gap-2.5 min-w-0">
                          <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                            budgetPercentUsed >= 70
                              ? 'bg-rose-500 text-white'
                              : 'bg-amber-500 text-white'
                          }`}>
                            <AlertTriangle className="w-4 h-4" />
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span className={`text-xs font-bold ${
                                budgetPercentUsed >= 70
                                  ? 'text-rose-900 dark:text-rose-200'
                                  : 'text-amber-900 dark:text-amber-200'
                              }`}>
                                {budgetPercentUsed >= 70
                                  ? 'Budget Risk: Control Your Expense!'
                                  : 'Control Your Expense Budget'}
                              </span>
                              <span className={`text-[9px] px-1.5 py-0.5 rounded-full font-bold uppercase ${
                                budgetPercentUsed >= 70
                                  ? 'bg-rose-600 text-white animate-pulse'
                                  : 'bg-amber-500 text-white'
                              }`}>
                                {budgetPercentUsed >= 70 ? 'BUDGET RISK' : 'WARNING'}
                              </span>
                            </div>
                            <div className={`text-[11px] mt-0.5 leading-relaxed ${
                              budgetPercentUsed >= 70
                                ? 'text-rose-800 dark:text-rose-300'
                                : 'text-amber-800 dark:text-amber-300'
                            }`}>
                              Budget utilized: <strong className="font-mono">{Math.round(budgetPercentUsed)}%</strong> ({formatINR(currentMonthExpenses)} of {formatINR(monthlyBudgetCap)}). Available budget: <strong className="font-mono">{formatINR(availableBudget)}</strong>.
                            </div>
                            <div className="mt-2 flex items-center gap-2">
                              <Link
                                href="/expenses"
                                onClick={() => setIsNotificationsOpen(false)}
                                className={`text-[10px] font-bold px-2.5 py-1 rounded-lg transition-colors inline-flex items-center gap-1 ${
                                  budgetPercentUsed >= 70
                                    ? 'bg-rose-600 hover:bg-rose-700 text-white'
                                    : 'bg-amber-600 hover:bg-amber-700 text-white'
                                }`}
                              >
                                View Expenses & Budget →
                              </Link>
                            </div>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleDismissAlert(budgetAlertId)}
                          title="Dismiss"
                          className="p-1 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer shrink-0"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}

                    {/* Low Stock Notifications */}
                    {lowStockProducts.length > 0 && (
                      <div className="space-y-1.5">
                        {lowStockProducts.map((p) => (
                          <div
                            key={p.id}
                            className="p-2.5 rounded-2xl bg-amber-50/80 dark:bg-amber-950/40 border border-amber-200/80 dark:border-amber-800/60 flex items-start justify-between gap-2"
                          >
                            <div className="flex items-start gap-2.5 min-w-0">
                              <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                              <div className="min-w-0">
                                <div className="text-xs font-bold text-amber-900 dark:text-amber-200 truncate">
                                  Low Stock: {p.name}
                                </div>
                                <div className="text-[11px] text-amber-700 dark:text-amber-300">
                                  Only {p.currentStock} in stock (Min: {p.minStock}). Reorder soon.
                                </div>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleDismissAlert(`low_stock_${p.id}`)}
                              title="Dismiss"
                              className="p-1 rounded-lg text-amber-400 hover:text-amber-700 dark:hover:text-amber-200 hover:bg-amber-100 dark:hover:bg-amber-900/40 transition-colors cursor-pointer shrink-0"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Overdue Invoices Notifications */}
                    {overdueReminders.length > 0 && (
                      <div className="space-y-1.5">
                        {overdueReminders.map((r) => (
                          <div
                            key={r.id}
                            className="p-2.5 rounded-2xl bg-rose-50/80 dark:bg-rose-950/40 border border-rose-200/80 dark:border-rose-800/60 flex items-start justify-between gap-2"
                          >
                            <div className="flex items-start gap-2.5 min-w-0">
                              <Clock className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                              <div className="min-w-0">
                                <div className="text-xs font-bold text-rose-900 dark:text-rose-200 truncate">
                                  Payment Reminder: {r.customerName}
                                </div>
                                <div className="text-[11px] text-rose-700 dark:text-rose-300 font-semibold font-mono">
                                  {formatINR(r.amount)} • Due: {formatDate(r.dueDate)}
                                </div>
                                {(r.note || r.messageTemplate) && (
                                  <div className="text-[11px] text-slate-600 dark:text-slate-400 truncate mt-0.5 italic">
                                    Note: {r.note || r.messageTemplate}
                                  </div>
                                )}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleDismissAlert(`overdue_${r.id}`)}
                              title="Dismiss"
                              className="p-1 rounded-lg text-rose-400 hover:text-rose-700 dark:hover:text-rose-200 hover:bg-rose-100 dark:hover:bg-rose-900/40 transition-colors cursor-pointer shrink-0"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Note & Task Reminders */}
                    {activeNoteReminders.length > 0 && (
                      <div className="space-y-1.5">
                        {activeNoteReminders.map((n) => (
                          <div
                            key={n.id}
                            className="p-2.5 rounded-2xl bg-amber-50/90 dark:bg-amber-950/40 border border-amber-200/90 dark:border-amber-800/60 flex items-start justify-between gap-2"
                          >
                            <div className="flex items-start gap-2.5 min-w-0">
                              <div className="w-7 h-7 rounded-lg bg-amber-500 text-white flex items-center justify-center shrink-0 mt-0.5">
                                <ClipboardList className="w-3.5 h-3.5" />
                              </div>
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <span className="text-xs font-bold text-amber-950 dark:text-amber-200 truncate">
                                    📌 Note Reminder: {n.title}
                                  </span>
                                  {n.reminderTime && (
                                    <span className="text-[9px] px-1.5 py-0.2 rounded font-bold font-mono bg-amber-200/80 dark:bg-amber-900/70 text-amber-900 dark:text-amber-200">
                                      {n.reminderTime}
                                    </span>
                                  )}
                                </div>
                                <p className="text-[11px] text-slate-600 dark:text-slate-300 line-clamp-2 mt-0.5">
                                  {n.description}
                                </p>
                                <div className="mt-1 flex items-center gap-2">
                                  <Link
                                    href="/notes-tasks"
                                    prefetch={true}
                                    onClick={() => setIsNotificationsOpen(false)}
                                    className="text-[10px] font-bold text-amber-700 dark:text-amber-300 hover:underline flex items-center gap-1"
                                  >
                                    <span>Open in Notes & Tasks</span>
                                    <ArrowRight className="w-3 h-3" />
                                  </Link>
                                </div>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleDismissAlert(`note_${n.id}`)}
                              title="Dismiss"
                              className="p-1 rounded-lg text-amber-400 hover:text-amber-700 dark:hover:text-amber-200 hover:bg-amber-200/50 dark:hover:bg-amber-900/50 transition-colors cursor-pointer shrink-0"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Task Reminders */}
                    {activeTaskReminders.length > 0 && (
                      <div className="space-y-1.5">
                        {activeTaskReminders.map((t) => (
                          <div
                            key={t.id}
                            className="p-2.5 rounded-2xl bg-emerald-50/90 dark:bg-emerald-950/40 border border-emerald-200/90 dark:border-emerald-800/60 flex items-start justify-between gap-2"
                          >
                            <div className="flex items-start gap-2.5 min-w-0">
                              <div className="w-7 h-7 rounded-lg bg-emerald-600 text-white flex items-center justify-center shrink-0 mt-0.5">
                                <CheckSquare className="w-3.5 h-3.5" />
                              </div>
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <span className="text-xs font-bold text-emerald-950 dark:text-emerald-200 truncate">
                                    📋 Task: {t.title}
                                  </span>
                                  <span className="text-[9px] px-1.5 py-0.2 rounded font-bold uppercase tracking-wider bg-emerald-200/80 dark:bg-emerald-900/70 text-emerald-900 dark:text-emerald-200">
                                    {t.priority}
                                  </span>
                                  {t.reminderTime && (
                                    <span className="text-[9px] px-1.5 py-0.2 rounded font-mono font-bold bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                                      {t.reminderTime}
                                    </span>
                                  )}
                                </div>
                                {t.description && (
                                  <p className="text-[11px] text-slate-600 dark:text-slate-300 line-clamp-2 mt-0.5">
                                    {t.description}
                                  </p>
                                )}
                                <div className="mt-1 flex items-center gap-2">
                                  <Link
                                    href="/notes-tasks"
                                    prefetch={true}
                                    onClick={() => setIsNotificationsOpen(false)}
                                    className="text-[10px] font-bold text-emerald-700 dark:text-emerald-300 hover:underline flex items-center gap-1"
                                  >
                                    <span>Open in Notes &amp; Tasks</span>
                                    <ArrowRight className="w-3 h-3" />
                                  </Link>
                                </div>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleDismissAlert(`task_${t.id}`)}
                              title="Dismiss"
                              className="p-1 rounded-lg text-emerald-400 hover:text-emerald-700 dark:hover:text-emerald-200 hover:bg-emerald-200/50 dark:hover:bg-emerald-900/50 transition-colors cursor-pointer shrink-0"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* All Cleared / Empty State */}
                    {totalAlerts === 0 && (
                      <div className="py-7 text-center text-xs text-slate-400 space-y-1.5">
                        <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto opacity-75" />
                        <div className="font-bold text-slate-700 dark:text-slate-300">{t('everythingInOrder', 'Everything is in order')}</div>
                        <div className="text-[11px]">{t('noPendingAlerts', 'No pending alerts or notifications!')}</div>
                      </div>
                    )}
                  </div>
                </div>
              </>
            )}
            </div>

            {/* User Auth Dropdown */}
            <div ref={userMenuRef} className="relative pl-2 border-l border-slate-200 dark:border-slate-800">
              {currentUser ? (
                <div>
                  {/* Profile Button */}
                  {(() => {
                    const activeAvatar =
                      settings?.businessLogo ||
                      profile?.avatarUrl ||
                      currentUser?.avatarUrl ||
                      (typeof window !== 'undefined' ? localStorage.getItem('khatapro_business_logo') || '' : '');
                    return (
                      <>
                        <button
                          type="button"
                          onClick={() => setIsUserMenuOpen(!isUserMenuOpen)}
                          className="relative flex items-center justify-center p-0.5 rounded-full hover:ring-2 hover:ring-indigo-500/50 border border-slate-200/80 dark:border-slate-700/60 transition-all cursor-pointer group shrink-0"
                          title={`User Profile (${isOnline ? 'Online' : 'Offline'})`}
                        >
                          <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-full overflow-hidden shrink-0 bg-slate-100 dark:bg-slate-800 flex items-center justify-center">
                            {activeAvatar ? (
                              <img
                                src={activeAvatar}
                                alt="Profile Logo"
                                className="w-full h-full object-cover object-center"
                              />
                            ) : (
                              <div className="w-full h-full bg-gradient-to-tr from-cyan-500 via-indigo-600 to-purple-600 text-white font-extrabold text-xs flex items-center justify-center shadow-sm">
                                {currentUser.name.charAt(0).toUpperCase()}
                              </div>
                            )}
                          </div>
                          <span className="absolute bottom-0 right-0 flex h-2.5 w-2.5">
                            {isOnline && (
                              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-80" />
                            )}
                            <span
                              className={`relative inline-flex rounded-full h-2.5 w-2.5 border-2 border-white dark:border-slate-900 ${
                                isOnline ? 'bg-emerald-500 animate-pulse' : 'bg-rose-500'
                              }`}
                            />
                          </span>
                        </button>

                        {/* Dropdown Menu */}
                        {isUserMenuOpen && (
                          <div className="absolute right-0 mt-2 w-72 p-3 bg-white dark:bg-[#0B101D] rounded-2xl shadow-2xl border border-slate-200 dark:border-indigo-500/30 z-50 animate-in fade-in zoom-in-95 duration-100">
                            
                            {/* User Info Header */}
                            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200/60 dark:border-slate-800 space-y-2">
                              <div className="flex items-center gap-3">
                                {activeAvatar ? (
                                  <img
                                    src={activeAvatar}
                                    alt="Profile Logo"
                                    className="w-10 h-10 rounded-full object-cover border border-indigo-200 dark:border-indigo-800 shrink-0"
                                  />
                                ) : (
                                  <div className="w-10 h-10 rounded-full bg-indigo-100 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400 font-black text-sm flex items-center justify-center shrink-0 border border-indigo-200 dark:border-indigo-800">
                                    {currentUser.name.charAt(0).toUpperCase()}
                                  </div>
                                )}
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between">
                              <span className="text-xs font-black text-slate-900 dark:text-white truncate">
                                {currentUser.name}
                              </span>
                              <span className="text-[9px] uppercase px-1.5 py-0.5 rounded font-bold font-mono bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300">
                                Active
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-500 truncate font-mono">{currentUser.email}</p>
                          </div>
                        </div>
                        <p className="text-[11px] font-semibold text-indigo-600 dark:text-indigo-400 truncate">
                          {settings?.businessName || profile?.businessName || currentUser.businessName || settings?.websiteName || 'Merchant'}
                        </p>
                      </div>

                      {/* Menu Actions */}
                      <div className="space-y-1 pt-2 border-t border-slate-100 dark:border-slate-800 mt-2">
                        <button
                          type="button"
                          onClick={() => {
                            setIsUserMenuOpen(false);
                            setIsBusinessCardOpen(true);
                          }}
                          className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors cursor-pointer text-left"
                        >
                          <CreditCard className="w-3.5 h-3.5 text-indigo-500" />
                          <span>Business Card</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setIsUserMenuOpen(false);
                            setIsInvoiceTemplatesOpen(true);
                          }}
                          className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors cursor-pointer text-left"
                        >
                          <FileText className="w-3.5 h-3.5 text-emerald-500" />
                          <span>Invoice Templates</span>
                        </button>

                        {/* Dark / Light Mode Switch */}
                        <button
                          type="button"
                          onClick={toggleDarkMode}
                          className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors cursor-pointer text-left group"
                          title={`Switch to ${darkMode ? 'Light' : 'Dark'} Mode`}
                        >
                          <div className="flex items-center gap-2">
                            {darkMode ? (
                              <Sun className="w-3.5 h-3.5 text-amber-400" />
                            ) : (
                              <Moon className="w-3.5 h-3.5 text-indigo-500" />
                            )}
                            <span>Dark/Light</span>
                          </div>
                          {/* Switch Icon */}
                          <div
                            className={`relative inline-flex h-4.5 w-8 shrink-0 items-center rounded-full transition-colors duration-200 ease-in-out border ${
                              darkMode
                                ? 'bg-indigo-600 border-indigo-500'
                                : 'bg-slate-200 dark:bg-slate-700 border-slate-300 dark:border-slate-600'
                            }`}
                          >
                            <span
                              className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-sm transition duration-200 ease-in-out ${
                                darkMode ? 'translate-x-4' : 'translate-x-0.5'
                              }`}
                            />
                          </div>
                        </button>

                        <Link
                          href="/settings"
                          prefetch={true}
                          onClick={() => setIsUserMenuOpen(false)}
                          className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                        >
                          <Shield className="w-3.5 h-3.5 text-indigo-500" />
                          <span>{t('settings', 'Settings')}</span>
                        </Link>

                        <button
                          type="button"
                          onClick={() => {
                            setIsUserMenuOpen(false);
                            setIsDevicesModalOpen(true);
                          }}
                          className="w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-cyan-600 dark:hover:text-cyan-400 transition-colors cursor-pointer text-left"
                        >
                          <div className="flex items-center gap-2">
                            <Laptop className="w-3.5 h-3.5 text-cyan-500" />
                            <span>Devices</span>
                          </div>
                          <span className="flex items-center gap-1 text-[10px] font-bold text-emerald-500 bg-emerald-500/10 px-1.5 py-0.5 rounded-full">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                            {activeDevicesCount > 0 ? `${activeDevicesCount} Active` : '1 Active'}
                          </span>
                        </button>

                        {/* Manual Synchronise & Last Sync Time */}
                        {(() => {
                          const isSyncingNow =
                            isManualSyncing ||
                            cloudSyncStatus === 'syncing' ||
                            syncPhase === 'online_syncing';
                          const lastSyncLabel = (() => {
                            if (!lastSyncTime) return '';
                            const d = new Date(lastSyncTime);
                            const isToday = d.toDateString() === new Date().toDateString();
                            const timeStr = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
                            if (isToday) return `Today, ${timeStr}`;
                            const dateStr = d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
                            return `${dateStr}, ${timeStr}`;
                          })();
                          const handleManualSync = async (e: React.MouseEvent) => {
                            e.stopPropagation();
                            if (isSyncingNow) return;
                            setIsManualSyncing(true);
                            try {
                              await manualSync();
                            } finally {
                              setIsManualSyncing(false);
                            }
                          };

                          return (
                            <div className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors">
                              <div className="flex items-center gap-2 min-w-0">
                                <Cloud
                                  className={`w-3.5 h-3.5 shrink-0 ${
                                    !appIsOnline
                                      ? 'text-amber-500'
                                      : isSyncingNow
                                      ? 'text-indigo-500 animate-pulse'
                                      : 'text-emerald-500'
                                  }`}
                                />
                                <div className="min-w-0 flex flex-col">
                                  <span className="leading-tight">Synchronise</span>
                                  <span
                                    className="text-[10px] font-medium text-slate-400 dark:text-slate-500 truncate leading-tight mt-0.5"
                                    title={lastSyncTime ? new Date(lastSyncTime).toLocaleString() : 'Not synced yet'}
                                  >
                                    {isSyncingNow
                                      ? `Syncing${syncProgress > 0 ? ` ${Math.max(1, Math.min(100, syncProgress))}%` : '...'}`
                                      : !appIsOnline
                                      ? `Offline${lastSyncLabel ? ` • ${lastSyncLabel}` : ''}`
                                      : lastSyncLabel
                                      ? `Last: ${lastSyncLabel}`
                                      : 'Not synced yet'}
                                  </span>
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={handleManualSync}
                                disabled={isSyncingNow}
                                title={isSyncingNow ? 'Syncing with cloud...' : 'Click to synchronise now'}
                                aria-label="Manual Synchronise"
                                className={`p-1.5 rounded-lg border transition-all shrink-0 ${
                                  isSyncingNow
                                    ? 'bg-indigo-50 dark:bg-indigo-950/60 border-indigo-200 dark:border-indigo-800 text-indigo-500 cursor-wait'
                                    : 'bg-slate-100 dark:bg-slate-800/80 border-slate-200/80 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-indigo-50 dark:hover:bg-indigo-950/60 hover:text-indigo-600 dark:hover:text-indigo-400 hover:border-indigo-300 dark:hover:border-indigo-700 active:scale-95 cursor-pointer'
                                }`}
                              >
                                <RefreshCw className={`w-3.5 h-3.5 ${isSyncingNow ? 'animate-spin' : ''}`} />
                              </button>
                            </div>
                          );
                        })()}

                        <button
                          type="button"
                          onClick={() => {
                            setIsUserMenuOpen(false);
                            logout(false);
                          }}
                          className="w-full flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-bold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                        >
                          <LogOut className="w-3.5 h-3.5" />
                          <span>{t('logout', 'Sign Out')}</span>
                        </button>
                      </div>

                    </div>
                  )}
                </>
              );
            })()}
          </div>
        ) : (
                <button
                  type="button"
                  onClick={openAuthModal}
                  className="flex items-center gap-1.5 px-3 py-2 rounded-2xl bg-gradient-to-r from-cyan-500 via-indigo-600 to-purple-600 hover:from-cyan-400 hover:to-purple-500 text-white font-bold text-xs shadow-md shadow-indigo-600/20 active:scale-95 transition-all cursor-pointer"
                  title="Sign In / Register to sync with Supabase Cloud"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Sign In</span>
                  <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-white/20 font-mono uppercase tracking-wider font-extrabold hidden md:inline">
                    Cloud DB
                  </span>
                </button>
              )}
            </div>
          </div>

        </div>
      </header>

      {/* Global Search Modal */}
      <GlobalSearchModal isOpen={isSearchOpen} onClose={() => setIsSearchOpen(false)} />

      {/* Searchable Multi-Currency & Language Modal */}
      <CurrencyLanguageModal
        isOpen={isCurrencyLanguageOpen}
        onClose={() => setIsCurrencyLanguageOpen(false)}
        defaultTab={currencyLanguageTab}
      />

      {/* Direct Add Funds to Goal Modal triggered from Notifications */}
      {activeDepositGoal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
          <div className="bg-white dark:bg-slate-900 rounded-[28px] p-5 sm:p-6 max-w-sm w-full border border-slate-200 dark:border-slate-800 shadow-2xl space-y-4 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                <Plus className="w-5 h-5 text-emerald-500" />
                Add Funds to Goal
              </h3>
              <button
                onClick={() => setActiveDepositGoal(null)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="text-xs text-slate-500">
              Depositing towards: <strong className="text-slate-800 dark:text-slate-200">{activeDepositGoal.title}</strong>
            </div>

            {/* Dynamic Motivation Badge */}
            <div className="p-3 rounded-2xl bg-gradient-to-r from-emerald-500/10 via-teal-500/10 to-indigo-500/10 border border-emerald-500/20 flex items-center gap-2.5 text-xs text-slate-700 dark:text-slate-300">
              <span className="text-xl shrink-0">{randomAddFundQuote.emoji}</span>
              <p className="italic font-semibold text-[11px] leading-snug">
                "{randomAddFundQuote.text}"
              </p>
            </div>

            <form onSubmit={handleDepositSubmit} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  Deposit Amount (₹) *
                </label>
                <input
                  type="number"
                  required
                  value={depositAmount}
                  onChange={(e) => setDepositAmount(e.target.value)}
                  placeholder="e.g. 10000"
                  className="w-full px-3.5 py-2.5 text-base font-bold rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  autoFocus
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  Deposit Date *
                </label>
                <input
                  type="date"
                  required
                  value={depositDate}
                  onChange={(e) => setDepositDate(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  Note / Reference
                </label>
                <input
                  type="text"
                  value={depositNote}
                  onChange={(e) => setDepositNote(e.target.value)}
                  placeholder="e.g. Monthly transfer, UPI ref, etc."
                  className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              {/* Attach Images/PDF Receipt for this Deposit */}
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1 flex items-center justify-between">
                  <span className="flex items-center gap-1.5">
                    <Paperclip className="w-3.5 h-3.5 text-indigo-500" />
                    Attach Receipt / Proof (Image / PDF)
                  </span>
                  {depositReceiptUrl && (
                    <button
                      type="button"
                      onClick={() => {
                        setDepositReceiptUrl(null);
                        setDepositReceiptName('');
                        setDepositReceiptType('');
                      }}
                      className="text-[10px] text-rose-500 hover:underline cursor-pointer"
                    >
                      Remove
                    </button>
                  )}
                </label>

                <input
                  ref={depositFileInputRef}
                  type="file"
                  accept="image/*,application/pdf"
                  className="hidden"
                  onChange={(e) => {
                    if (e.target.files && e.target.files[0]) {
                      processUploadedFile(e.target.files[0]);
                    }
                  }}
                />

                {depositReceiptUrl ? (
                  <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-emerald-400 dark:border-emerald-700/60 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="w-7 h-7 rounded-lg bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                        {depositReceiptType === 'pdf' ? <FileText className="w-3.5 h-3.5" /> : <ImageIcon className="w-3.5 h-3.5" />}
                      </div>
                      <div className="truncate">
                        <div className="text-[11px] font-bold text-slate-800 dark:text-slate-200 truncate">{depositReceiptName}</div>
                        <div className="text-[9px] text-emerald-600 uppercase font-semibold">{depositReceiptType} Attached</div>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div
                    onClick={() => depositFileInputRef.current?.click()}
                    className="p-3 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 hover:border-indigo-400 bg-slate-50/50 dark:bg-slate-800/40 text-center cursor-pointer transition-all flex items-center justify-center gap-2 text-[11px] text-slate-500 hover:text-indigo-600"
                  >
                    <Upload className="w-3.5 h-3.5 text-indigo-500" />
                    <span>Attach Deposit Receipt or PDF</span>
                  </div>
                )}
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setActiveDepositGoal(null)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 shadow-md shadow-emerald-600/20 active:scale-95 transition-all cursor-pointer"
                >
                  Confirm Deposit
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      <BusinessCardModal isOpen={isBusinessCardOpen} onClose={() => setIsBusinessCardOpen(false)} />
      <InvoiceTemplatesModal isOpen={isInvoiceTemplatesOpen} onClose={() => setIsInvoiceTemplatesOpen(false)} />
      <DevicesModal isOpen={isDevicesModalOpen} onClose={() => setIsDevicesModalOpen(false)} />
    </>
  );
}
