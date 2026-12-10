'use client';

import React, { createContext, useContext, useEffect, useState, useMemo, useRef, useCallback } from 'react';
import {
  UserProfile,
  Customer,
  Transaction,
  Invoice,
  Product,
  Expense,
  SavingsGoal,
  PaymentReminder,
  DocumentItem,
  SystemSettings,
  PaymentSettings,
  UserRole,
  NoteItem,
  TaskItem,
  PasswordItem,
  AuthenticatorItem,
  KhataGroup,
  KhataGroupNotification,
  P2PTransactionAlert,
} from '@/types';
import { StorageService, getCleanDefaultSettings } from '@/services/storage';
import { deleteFromDriveFiles } from '@/lib/driveUploadClient';
import { isInvoicePaid } from '@/lib/utils';
import { setActiveLanguage, setActiveCurrency, getActiveLanguage, getActiveCurrency, LanguageOption, CurrencyOption, t } from '@/lib/i18n';
import { syncLiveExchangeRates } from '@/lib/currencyService';
import { getSupabaseClient } from '@/lib/supabase';
import { detectDeviceMetadata, getOrCreateDeviceId, broadcastSessionRevocation } from '@/lib/deviceUtils';

export const defaultEmptyProfile: UserProfile = {
  id: '',
  name: '',
  email: '',
  phone: '',
  role: 'business_owner',
  businessName: '',
  businessGst: '',
  businessAddress: '',
  createdAt: new Date().toISOString(),
};

export interface ToastMessage {
  id: string;
  title: string;
  message: string;
  type: 'success' | 'info' | 'warning' | 'error';
  transaction?: Transaction;
}

interface AppContextType {
  isMounted: boolean;
  profile: UserProfile;
  setProfile: (p: UserProfile, options?: { silent?: boolean }) => void;
  customers: Customer[];
  transactions: Transaction[];
  products: Product[];
  invoices: Invoice[];
  expenses: Expense[];
  savingsGoals: SavingsGoal[];
  reminders: PaymentReminder[];
  documents: DocumentItem[];
  notes: NoteItem[];
  tasks: TaskItem[];
  passwords: PasswordItem[];
  authenticators: AuthenticatorItem[];
  settings: SystemSettings;
  darkMode: boolean;
  activeRole: UserRole;
  setActiveRole: (role: UserRole) => void;
  toggleDarkMode: () => void;
  
  // Data actions
  saveCustomer: (cust: Customer) => void;
  deleteCustomer: (id: string) => void;
  restoreCustomer: (id: string) => void;
  hardDeleteCustomer: (id: string) => Promise<void>;
  addTransaction: (txn: Transaction) => void;
  updateTransaction: (txn: Transaction) => void;
  deleteTransaction: (id: string) => void;
  restoreTransaction: (id: string) => void;
  hardDeleteTransaction: (id: string) => Promise<void>;
  updateTransactionAttachments: (transactionId: string, attachments: string[]) => void;
  saveInvoice: (inv: Invoice) => void;
  deleteInvoice: (id: string) => void;
  saveProduct: (prod: Product) => void;
  saveProductsBatch: (prods: Product[]) => void;
  deleteProduct: (id: string) => void;
  adjustStock: (productId: string, delta: number) => void;
  addExpense: (exp: Expense) => void;
  updateExpense: (exp: Expense) => void;
  saveExpense: (exp: Expense) => void;
  deleteExpense: (id: string) => void;
  saveSavingsGoal: (goal: SavingsGoal) => void;
  deleteSavingsGoal: (id: string) => void;
  saveReminder: (rem: PaymentReminder, silent?: boolean) => void;
  deleteReminder: (id: string, silent?: boolean) => void;
  addDocument: (doc: DocumentItem) => void;
  deleteDocument: (id: string) => void;
  saveNote: (note: NoteItem) => void;
  deleteNote: (id: string) => void;
  saveTask: (task: TaskItem) => void;
  toggleTask: (id: string) => void;
  deleteTask: (id: string) => void;
  savePassword: (item: PasswordItem) => void;
  deletePassword: (id: string) => void;
  saveAuthenticator: (item: AuthenticatorItem) => void;
  deleteAuthenticator: (id: string) => void;
  updateSettings: (settings: Partial<SystemSettings>, options?: { silent?: boolean }) => void;
  
  // Khata Groups & Split Notifications
  groups: KhataGroup[];
  saveGroup: (group: KhataGroup) => void;
  deleteGroup: (id: string) => void;
  groupNotifications: KhataGroupNotification[];
  addGroupNotification: (notif: KhataGroupNotification) => void;
  dismissGroupNotification: (id: string) => void;
  
  // Realtime P2P Transaction Alerts
  p2pAlerts: P2PTransactionAlert[];
  addP2PAlert: (alert: P2PTransactionAlert) => void;
  dismissP2PAlert: (id: string) => void;
  clearAllP2PAlerts: () => void;
  
  // UPI and QR Default Persistence (Key User Requirement)
  saveDefaultUpiAndQr: (data: { upiId: string; payeeName: string; customQrUrl?: string }) => void;
  
  // Quick Collect Modal State
  isCollectModalOpen: boolean;
  collectModalData: {
    customerId?: string;
    customerName?: string;
    customerPhone?: string;
    amount?: number;
    note?: string;
  };
  openCollectModal: (data?: {
    customerId?: string;
    customerName?: string;
    customerPhone?: string;
    amount?: number;
    note?: string;
  }) => void;
  closeCollectModal: () => void;

  // Global Toast Notifications
  toasts: ToastMessage[];
  addToast: (title: string, message: string, type?: 'success' | 'info' | 'warning' | 'error', transaction?: Transaction) => void;
  removeToast: (id: string) => void;

  // Cloud Auth & Per-User Isolation
  currentUser: UserProfile | null;
  isAuthModalOpen: boolean;
  openAuthModal: () => void;
  closeAuthModal: () => void;
  login: (email: string, password: string) => Promise<void>;
  register: (data: { name: string; email: string; password: string; businessName?: string; phone?: string; role?: UserRole }) => Promise<void>;
  applyAuthenticatedUser: (user: UserProfile) => Promise<void>;
  logout: (allDevices?: boolean, options?: { skipServerRevoke?: boolean; reason?: string }) => void | Promise<void>;
  activeDevicesCount: number;
  refreshActiveDevicesCount: () => Promise<number>;
  cloudSyncStatus: 'synced' | 'syncing' | 'offline' | 'error';
  isOnline: boolean;
  syncProgress: number;
  syncPhase: 'idle' | 'offline' | 'online_syncing' | 'synced';
  hasPendingOfflineSync: boolean;
  lastSyncTime: number | null;
  syncWithDatabase: () => Promise<void>;
  manualSync: () => Promise<void>;
  loadUserDataFromCloud: (userId: string, silent?: boolean) => Promise<void>;

  // Payment Details Modal & Sound Notification
  activePaymentDetail: Transaction | null;
  openPaymentDetail: (txn: Transaction) => void;
  closePaymentDetail: () => void;
  playPaymentNotificationSound: () => void;

  // Localization & Multi-Currency
  activeLanguage: LanguageOption;
  activeCurrency: CurrencyOption;
  changeLanguage: (code: string) => LanguageOption;
  changeCurrency: (code: string) => CurrencyOption;
  t: (key: string, fallback?: string) => string;

  // Refresh / Reload
  refreshData: () => void;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export function AppProvider({ children, initialBranding }: { children: React.ReactNode; initialBranding?: any }) {
  const [mounted, setMounted] = useState(false);
  const [profile, setProfileState] = useState<UserProfile>(defaultEmptyProfile);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [savingsGoals, setSavingsGoals] = useState<SavingsGoal[]>([]);
  const [reminders, setReminders] = useState<PaymentReminder[]>([]);
  const [documents, setDocuments] = useState<DocumentItem[]>([]);
  const [notes, setNotes] = useState<NoteItem[]>([]);
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [passwords, setPasswords] = useState<PasswordItem[]>([]);
  const [authenticators, setAuthenticators] = useState<AuthenticatorItem[]>([]);
  const [groups, setGroups] = useState<KhataGroup[]>([]);
  const [groupNotifications, setGroupNotifications] = useState<KhataGroupNotification[]>([]);
  const [p2pAlerts, setP2PAlerts] = useState<P2PTransactionAlert[]>([]);
  const [settings, setSettingsState] = useState<SystemSettings>(() => {
    const s = StorageService.getSettings();
    if (initialBranding && typeof initialBranding === 'object') {
      return {
        ...s,
        websiteName: initialBranding.websiteName ?? s.websiteName,
        websiteLogo: initialBranding.websiteLogo ?? s.websiteLogo,
        websiteFavicon: initialBranding.websiteFavicon ?? s.websiteFavicon,
        websiteBadgeText: initialBranding.websiteBadgeText !== undefined ? initialBranding.websiteBadgeText : s.websiteBadgeText,
        websiteBadgeBg: initialBranding.websiteBadgeBg || s.websiteBadgeBg,
        websiteTagline: initialBranding.websiteTagline !== undefined ? initialBranding.websiteTagline : s.websiteTagline,
        websiteSupportLocation: initialBranding.websiteSupportLocation !== undefined ? initialBranding.websiteSupportLocation : s.websiteSupportLocation,
        websiteSupportPhone: initialBranding.websiteSupportPhone !== undefined ? initialBranding.websiteSupportPhone : s.websiteSupportPhone,
        websiteSupportEmail: initialBranding.websiteSupportEmail !== undefined ? initialBranding.websiteSupportEmail : s.websiteSupportEmail,
      };
    }
    return s;
  });
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      const storedTheme = localStorage.getItem('skp_theme');
      if (storedTheme === 'dark') return true;
      if (storedTheme === 'light') return false;
      const s = StorageService.getSettings();
      if (s && s.darkMode !== undefined) return Boolean(s.darkMode);
      if (typeof document !== 'undefined') {
        const matchCookie = document.cookie.match(/skp_theme=(dark|light)/);
        if (matchCookie) return matchCookie[1] === 'dark';
        return document.documentElement.classList.contains('dark');
      }
    }
    return false;
  });
  const [activeRole, setActiveRole] = useState<UserRole>('user');

  // Collect Modal
  const [isCollectModalOpen, setIsCollectModalOpen] = useState(false);
  const [collectModalData, setCollectModalData] = useState<{
    customerId?: string;
    customerName?: string;
    customerPhone?: string;
    amount?: number;
    note?: string;
  }>({});

  // Current Auth User & Cloud Sync
  const [currentUser, setCurrentUserState] = useState<UserProfile | null>(() => {
    if (typeof window !== 'undefined') {
      return StorageService.getCurrentUser();
    }
    return null;
  });
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [cloudSyncStatus, setCloudSyncStatus] = useState<'synced' | 'syncing' | 'offline' | 'error'>(() =>
    typeof navigator !== 'undefined' && !navigator.onLine ? 'offline' : 'synced'
  );
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [syncProgress, setSyncProgress] = useState<number>(0);
  const [syncPhase, setSyncPhase] = useState<'idle' | 'offline' | 'online_syncing' | 'synced'>(() =>
    typeof navigator !== 'undefined' && !navigator.onLine ? 'offline' : 'idle'
  );
  const [hasPendingOfflineSync, setHasPendingOfflineSync] = useState<boolean>(false);
  const [lastSyncTime, setLastSyncTime] = useState<number | null>(() => {
    if (typeof window !== 'undefined') {
      try {
        const activeUserRaw = localStorage.getItem('khatapro_active_user');
        if (activeUserRaw) {
          const u = JSON.parse(activeUserRaw);
          if (u?.id) {
            const saved = localStorage.getItem(`skp_last_sync_time_${u.id}`);
            if (saved) {
              const parsed = Number(saved);
              if (!Number.isNaN(parsed) && parsed > 0) return parsed;
            }
          }
        }
      } catch {}
    }
    return null;
  });
  const hasPendingOfflineSyncRef = useRef<boolean>(false);
  const isOnlineRef = useRef<boolean>(typeof navigator !== 'undefined' ? navigator.onLine : true);
  const syncPhaseRef = useRef<'idle' | 'offline' | 'online_syncing' | 'synced'>(
    typeof navigator !== 'undefined' && !navigator.onLine ? 'offline' : 'idle'
  );
  const syncAbortControllerRef = useRef<AbortController | null>(null);
  const syncProgressTimerRef = useRef<NodeJS.Timeout | null>(null);
  const syncedHideTimerRef = useRef<NodeJS.Timeout | null>(null);
  const isRecoverySyncingRef = useRef<boolean>(false);
  const mutationSeqRef = useRef<number>(0);

  const hasPendingDeletedRecords = () => {
    try {
      return Object.values(StorageService.getAllDeletedRecordIds()).some(
        (arr) => Array.isArray(arr) && arr.length > 0
      );
    } catch {
      return false;
    }
  };
  const [activeDevicesCount, setActiveDevicesCount] = useState<number>(1);
  const logoutRef = useRef<(allDevices?: boolean, options?: { skipServerRevoke?: boolean; reason?: string }) => void | Promise<void>>(() => {});
  const isLoggingOutRef = useRef<boolean>(false);

  useEffect(() => {
    isOnlineRef.current = isOnline;
  }, [isOnline]);

  useEffect(() => {
    syncPhaseRef.current = syncPhase;
  }, [syncPhase]);

  const setPendingOfflineFlag = useCallback((userId: string | undefined, pending: boolean) => {
    hasPendingOfflineSyncRef.current = pending;
    setHasPendingOfflineSync(pending);
    if (typeof window !== 'undefined' && userId) {
      try {
        const key = `skp_pending_offline_sync_${userId}`;
        if (pending) localStorage.setItem(key, '1');
        else localStorage.removeItem(key);
      } catch {}
    }
  }, []);

  const recordLastSyncTime = useCallback((userId?: string) => {
    const now = Date.now();
    setLastSyncTime(now);
    if (typeof window !== 'undefined' && userId) {
      try {
        localStorage.setItem(`skp_last_sync_time_${userId}`, String(now));
      } catch {}
    }
  }, []);

  useEffect(() => {
    if (!currentUser?.id) {
      setLastSyncTime(null);
      return;
    }
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem(`skp_last_sync_time_${currentUser.id}`);
        if (saved) {
          const parsed = Number(saved);
          if (!Number.isNaN(parsed) && parsed > 0) {
            setLastSyncTime(parsed);
            return;
          }
        }
      } catch {}
    }
    setLastSyncTime(null);
  }, [currentUser?.id]);

  const stopProgressTimers = useCallback(() => {
    if (syncProgressTimerRef.current) {
      clearInterval(syncProgressTimerRef.current);
      syncProgressTimerRef.current = null;
    }
    if (syncedHideTimerRef.current) {
      clearTimeout(syncedHideTimerRef.current);
      syncedHideTimerRef.current = null;
    }
  }, []);

  const refreshActiveDevicesCount = useCallback(async (): Promise<number> => {
    const curU = currentUser || StorageService.getCurrentUser();
    if (!curU) return 1;
    try {
      const meta = detectDeviceMetadata();
      const res = await fetch(`/api/auth/devices?deviceId=${encodeURIComponent(meta.deviceId)}&userId=${encodeURIComponent(curU.id)}`);
      const data = await res.json().catch(() => null);
      if (res.status === 401 || data?.forceLogout || data?.isCurrentRevoked) {
        logoutRef.current(false, { skipServerRevoke: true, reason: data?.accountDeleted ? 'account_deleted' : 'session_revoked' });
        return 0;
      }
      if (data && data.success && Array.isArray(data.devices)) {
        const activeList = data.devices.filter((d: any) => !d.isRevoked);
        const count = Math.max(1, activeList.length);
        setActiveDevicesCount(count);
        return count;
      }
    } catch (err) {
      console.warn('Failed to refresh active devices count:', err);
    }
    return 1;
  }, [currentUser]);

  useEffect(() => {
    if (currentUser) {
      refreshActiveDevicesCount();
    }
  }, [currentUser, refreshActiveDevicesCount]);

  // Localization & Multi-Currency State
  const [activeLanguage, setActiveLanguageState] = useState<LanguageOption>(() => getActiveLanguage());
  const [activeCurrency, setActiveCurrencyState] = useState<CurrencyOption>(() => getActiveCurrency());

  useEffect(() => {
    const handleLang = () => setActiveLanguageState(getActiveLanguage());
    const handleCurr = () => setActiveCurrencyState(getActiveCurrency());
    window.addEventListener('khatapro_language_changed', handleLang);
    window.addEventListener('khatapro_currency_changed', handleCurr);
    return () => {
      window.removeEventListener('khatapro_language_changed', handleLang);
      window.removeEventListener('khatapro_currency_changed', handleCurr);
    };
  }, []);

  const changeLanguage = (code: string) => {
    const item = setActiveLanguage(code);
    setActiveLanguageState(item);
    return item;
  };

  const changeCurrency = (code: string) => {
    const item = setActiveCurrency(code);
    setActiveCurrencyState(item);
    return item;
  };

  const openAuthModal = () => setIsAuthModalOpen(true);
  const closeAuthModal = () => setIsAuthModalOpen(false);

  const refreshData = () => {
    const curUser = StorageService.getCurrentUser();
    if (!curUser) {
      setProfileState(defaultEmptyProfile);
      setCustomers([]);
      setTransactions([]);
      setProducts([]);
      setInvoices([]);
      setExpenses([]);
      setSavingsGoals([]);
      setReminders([]);
      setDocuments([]);
      setNotes([]);
      setTasks([]);
      setPasswords([]);
      setAuthenticators([]);
      setGroups([]);
      setGroupNotifications([]);
      setP2PAlerts([]);
      setSettingsState(getCleanDefaultSettings());
      return;
    }
    StorageService.initializeDefaults();
    StorageService.reconcileInvoiceStock();
    StorageService.reconcileCustomerBalances();
    setProfileState(StorageService.getProfile());
    setCustomers(StorageService.getCustomers());
    setTransactions(StorageService.getTransactions());
    setProducts(StorageService.getProducts());
    setInvoices(StorageService.getInvoices());
    setExpenses(StorageService.getExpenses());
    setSavingsGoals(StorageService.getSavingsGoals());
    setReminders(StorageService.getReminders());
    setDocuments(StorageService.getDocuments());
    setNotes(StorageService.getNotes());
    setTasks(StorageService.getTasks());
    setPasswords(StorageService.getPasswords());
    setAuthenticators(StorageService.getAuthenticators());
    setGroups(StorageService.getGroups());
    setGroupNotifications(StorageService.getGroupNotifications());
    setP2PAlerts(StorageService.getP2PAlerts());
    const s = StorageService.getSettings();
    setSettingsState(s);
    if (s.darkMode !== undefined) {
      const isDark = Boolean(s.darkMode);
      setDarkMode(isDark);
      if (typeof document !== 'undefined') {
        if (isDark) document.documentElement.classList.add('dark');
        else document.documentElement.classList.remove('dark');
      }
    }
  };

  // --- REALTIME MULTI-DEVICE LIVE SYNC ENGINE ---
  const myDeviceIdRef = useRef<string>('');
  const realtimeChannelRef = useRef<any>(null);
  const broadcastChannelRef = useRef<BroadcastChannel | null>(null);
  const lastCloudSyncTimestampRef = useRef<number>(Date.now());
  const loadTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const isSyncingFromCloudRef = useRef<boolean>(false);
  const cloudReloadQueuedRef = useRef<{ userId: string; actionName?: string } | null>(null);
  const isSyncInFlightRef = useRef<boolean>(false);
  const syncPendingRef = useRef<boolean>(false);
  const syncDebounceTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const pendingSyncScopesRef = useRef<Set<string>>(new Set());
  const currentUserRef = useRef<UserProfile | null>(currentUser);
  const seenTransactionIdsRef = useRef<Set<string>>(new Set());
  const isInitialCloudLoadedRef = useRef<boolean>(false);
  const lastKnownCloudVersionRef = useRef<string>('');

  useEffect(() => {
    currentUserRef.current = currentUser;
  }, [currentUser]);

  // Broadcast data changes to other tabs and other devices in real time
  const broadcastRealtimeChange = (userId: string, action: string) => {
    if (!userId) return;
    const deviceId = myDeviceIdRef.current;
    const timestamp = Date.now();

    // 1. Supabase Realtime WebSocket broadcast to other devices (with httpSend fallback if socket not joined)
    try {
      const supabase = getSupabaseClient();
      const chan = realtimeChannelRef.current;
      if (chan && chan.state === 'joined') {
        chan.send({
          type: 'broadcast',
          event: 'khatapro_device_sync',
          payload: {
            userId,
            originDeviceId: deviceId,
            action,
            timestamp,
          },
        });
      } else if (supabase && userId) {
        const fallbackChan = supabase.channel(`khatapro_realtime_${userId}`);
        fallbackChan
          .httpSend('khatapro_device_sync', {
            userId,
            originDeviceId: deviceId,
            action,
            timestamp,
          })
          .catch(() => null)
          .finally(() => {
            try { supabase.removeChannel(fallbackChan); } catch {}
          });
      }

      // If broadcasting specifically to a peer merchant's channel
      if (supabase && userId && userId !== currentUserRef.current?.id) {
        const peerChan = supabase.channel(`khatapro_realtime_${userId}`);
        peerChan
          .httpSend('khatapro_device_sync', {
            userId,
            originDeviceId: deviceId,
            action,
            timestamp,
          })
          .catch(() => null)
          .finally(() => {
            try { supabase.removeChannel(peerChan); } catch {}
          });
      }
    } catch (wsErr) {
      console.warn('Realtime broadcast error:', wsErr);
    }

    // 2. Browser BroadcastChannel to all other tabs on the same machine
    try {
      if (broadcastChannelRef.current) {
        broadcastChannelRef.current.postMessage({
          userId,
          originDeviceId: deviceId,
          action,
          timestamp,
        });
      }
    } catch (bcErr) {
      console.warn('BroadcastChannel error:', bcErr);
    }

    // 3. Fallback localStorage ping for cross-tab storage listener
    try {
      if (typeof window !== 'undefined') {
        localStorage.setItem('khatapro_realtime_ping', `${deviceId}_${timestamp}`);
      }
    } catch {}
  };

  // Broadcast realtime updates to all members of a specific Khata group
  const broadcastToGroupMembers = (groupId: string, action: string) => {
    try {
      const allGroups = StorageService.getGroups();
      const targetGroup = allGroups.find(g => g.id === groupId);
      if (targetGroup) {
        const memberIds = new Set<string>();
        if (targetGroup.creatorId && targetGroup.creatorId !== currentUser?.id) {
          memberIds.add(targetGroup.creatorId);
        }
        if (Array.isArray(targetGroup.members)) {
          targetGroup.members.forEach(m => {
            const mId = m.merchantUserId || (m.customerId !== currentUser?.id ? m.customerId : null);
            if (mId && mId !== currentUser?.id) memberIds.add(mId);
          });
        }
        memberIds.forEach(targetId => {
          broadcastRealtimeChange(targetId, action);
        });
      }
    } catch {}
  };

  // Sync all in-memory and local data to Supabase Cloud PostgreSQL with request coalescing
  const executeDatabaseSync = async (targetUser?: UserProfile | null, showProgressNotch: boolean = false) => {
    const activeU = targetUser !== undefined ? targetUser : currentUserRef.current || currentUser;
    if (!activeU?.id) return;
    const userId = activeU.id;

    // Safeguard: Wait until initial cloud data has completed loading before pushing local state to cloud
    if (!isInitialCloudLoadedRef.current) {
      console.log('Database background sync deferred until initial cloud data is loaded.');
      return;
    }

    // If browser is offline right now, record pending offline changes and show Offline Work notch
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      stopProgressTimers();
      setIsOnline(false);
      setCloudSyncStatus('offline');
      setSyncPhase('offline');
      setSyncProgress(0);
      setPendingOfflineFlag(userId, true);
      return;
    }

    if (isSyncInFlightRef.current) {
      syncPendingRef.current = true;
      return;
    }

    const shouldShowProgress = showProgressNotch || hasPendingOfflineSyncRef.current;
    const syncStartSeq = mutationSeqRef.current;
    isSyncInFlightRef.current = true;
    let abortedOffline = false;

    const controller = new AbortController();
    syncAbortControllerRef.current = controller;

    try {
      setCloudSyncStatus('syncing');
      if (shouldShowProgress) {
        stopProgressTimers();
        setSyncPhase('online_syncing');
        setSyncProgress(1);
        syncProgressTimerRef.current = setInterval(() => {
          setSyncProgress(prev => {
            if (prev >= 68) return prev;
            const step = prev < 25 ? 6 : prev < 50 ? 4 : 2;
            return Math.min(68, prev + step);
          });
        }, 120);
      }

      const activeScopes = new Set(pendingSyncScopesRef.current);
      pendingSyncScopesRef.current.clear();
      const useFullSync = shouldShowProgress || activeScopes.size === 0 || activeScopes.has('__ALL__');
      const hasScope = (k: string) => useFullSync || activeScopes.has(k);

      // Read only required data synchronously from StorageService
      const syncData: Record<string, any> = {};
      if (hasScope('customers')) syncData.customers = StorageService.getCustomers();
      if (hasScope('transactions')) syncData.transactions = StorageService.getTransactions();
      if (hasScope('products')) syncData.products = StorageService.getProducts();
      if (hasScope('invoices')) syncData.invoices = StorageService.getInvoices();
      if (hasScope('expenses')) syncData.expenses = StorageService.getExpenses();
      if (hasScope('savingsGoals')) syncData.savingsGoals = StorageService.getSavingsGoals();
      if (hasScope('reminders')) syncData.reminders = StorageService.getReminders();
      if (hasScope('documents')) syncData.documents = StorageService.getDocuments();
      if (hasScope('notes')) syncData.notes = StorageService.getNotes();
      if (hasScope('tasks')) syncData.tasks = StorageService.getTasks();
      if (hasScope('passwords')) syncData.passwords = StorageService.getPasswords();
      if (hasScope('authenticators')) syncData.authenticators = StorageService.getAuthenticators();
      if (hasScope('customerDrive')) {
        const curCustomers = syncData.customers || StorageService.getCustomers();
        const allDriveFolders: any[] = [];
        const allDriveFiles: any[] = [];
        curCustomers.forEach((c: Customer) => {
          const cd = StorageService.getCustomerDriveData(c.id);
          if (Array.isArray(cd.folders)) {
            cd.folders.forEach(f => allDriveFolders.push({ ...f, customerId: c.id }));
          }
          if (Array.isArray(cd.files)) {
            cd.files.forEach(f => {
              const { dataUrl, ...fileMeta } = f;
              allDriveFiles.push({ ...fileMeta, dataUrl: '', customerId: c.id });
            });
          }
        });
        syncData.customerDriveFolders = allDriveFolders;
        syncData.customerDriveFiles = allDriveFiles;
      }
      if (hasScope('groups')) syncData.groups = StorageService.getGroups();
      if (hasScope('settings')) {
        syncData.settings = {
          ...StorageService.getSettings(),
          monthlyBudgetCap: StorageService.getSettings().monthlyBudgetCap ?? 150000,
          paymentSettings: {
            ...(StorageService.getSettings().paymentSettings || {}),
            monthlyBudgetCap: StorageService.getSettings().monthlyBudgetCap ?? 150000,
            khataGroups: StorageService.getGroups(),
            khataGroupNotifications: StorageService.getGroupNotifications(),
          },
        };
      }
      if (hasScope('profile')) syncData.profile = StorageService.getProfile();

      const syncedDeletedIds = StorageService.getAllDeletedRecordIds();
      const payload = {
        userId,
        originDeviceId: myDeviceIdRef.current,
        deletedRecordIds: syncedDeletedIds,
        data: syncData,
      };

      if (shouldShowProgress) setSyncProgress(p => Math.max(p, 18));

      const res = await fetch('/api/db/sync', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Auth-Session': userId,
        },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });

      if (res.status === 401) {
        try {
          const errJson = await res.json();
          if (errJson?.forceLogout) {
            stopProgressTimers();
            logoutRef.current(false, {
              skipServerRevoke: true,
              reason: errJson?.accountDeleted ? 'account_deleted' : 'force_logout',
            });
            return;
          }
        } catch {}
      }
      if (res.ok) {
        if (shouldShowProgress) {
          if (syncProgressTimerRef.current) {
            clearInterval(syncProgressTimerRef.current);
            syncProgressTimerRef.current = null;
          }
          setSyncProgress(78);
        }

        setIsOnline(true);
        setCloudSyncStatus('synced');
        lastCloudSyncTimestampRef.current = Date.now();
        recordLastSyncTime(userId);
        // Clear only the deleted IDs that were actually sent in this sync request
        Object.entries(syncedDeletedIds).forEach(([tbl, ids]) => {
          if (Array.isArray(ids) && ids.length > 0) {
            StorageService.clearDeletedRecordIds(tbl, ids);
          }
        });
        // ⚡ Instantly broadcast live update to all other devices & tabs!
        broadcastRealtimeChange(userId, 'database_update');

        try {
          const syncJson = await res.json();
          if (syncJson?.version) {
            lastKnownCloudVersionRef.current = syncJson.version;
          }
          if (shouldShowProgress) setSyncProgress(88);
          if (
            (syncJson.peerLinked && Array.isArray(syncJson.matchedPeers) && syncJson.matchedPeers.length > 0) ||
            shouldShowProgress
          ) {
            if (Array.isArray(syncJson.matchedPeers)) {
              syncJson.matchedPeers.forEach((mp: any) => {
                broadcastRealtimeChange(mp.id, 'peer_merchant_update');
              });
            }
            // Pull latest cloud state (including any peer updates) after offline changes are safely pushed
            await loadUserDataFromCloud(userId, true);
          }
        } catch {}

        // Only clear pending flag if no newer local mutations occurred while this sync was running
        if (mutationSeqRef.current === syncStartSeq) {
          setPendingOfflineFlag(userId, false);
        }

        if (shouldShowProgress) {
          setSyncProgress(100);
          setSyncPhase('synced');
          syncedHideTimerRef.current = setTimeout(() => {
            setSyncPhase(prev => (prev === 'synced' ? 'idle' : prev));
          }, 2500);
        }
      } else {
        stopProgressTimers();
        setPendingOfflineFlag(userId, true);
        setCloudSyncStatus('error');
        if (typeof navigator !== 'undefined' && !navigator.onLine) {
          setIsOnline(false);
          setSyncPhase('offline');
          setSyncProgress(0);
        } else if (shouldShowProgress) {
          setSyncPhase('offline');
          setSyncProgress(0);
        }
      }
    } catch (e: any) {
      abortedOffline = e?.name === 'AbortError' || (typeof navigator !== 'undefined' && !navigator.onLine);
      console.warn('Database background sync deferred:', e);
      stopProgressTimers();
      setPendingOfflineFlag(userId, true);
      setIsOnline(false);
      setCloudSyncStatus('offline');
      setSyncPhase('offline');
      setSyncProgress(0);
    } finally {
      if (syncAbortControllerRef.current === controller) {
        syncAbortControllerRef.current = null;
      }
      isSyncInFlightRef.current = false;
      if (syncPendingRef.current && !abortedOffline && (typeof navigator === 'undefined' || navigator.onLine)) {
        syncPendingRef.current = false;
        setTimeout(() => executeDatabaseSync(targetUser, shouldShowProgress), 40);
      } else {
        syncPendingRef.current = false;
      }
    }
  };

  const syncWithDatabase = async (targetUser?: UserProfile | null, scopes?: string[]) => {
    if (Array.isArray(scopes) && scopes.length > 0) {
      scopes.forEach(s => pendingSyncScopesRef.current.add(s));
    } else {
      pendingSyncScopesRef.current.add('__ALL__');
    }
    mutationSeqRef.current += 1;
    // ⚡ Instantly notify other open tabs on this machine in <5ms
    const user = targetUser || currentUserRef.current;
    if (user?.id) {
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        setIsOnline(false);
        setCloudSyncStatus('offline');
        setSyncPhase('offline');
        setSyncProgress(0);
        setPendingOfflineFlag(user.id, true);
      } else if (hasPendingOfflineSyncRef.current) {
        setPendingOfflineFlag(user.id, true);
      }

      try {
        if (broadcastChannelRef.current) {
          broadcastChannelRef.current.postMessage({
            userId: user.id,
            originDeviceId: myDeviceIdRef.current,
            action: 'local_mutation',
            timestamp: Date.now(),
          });
        }
        if (typeof window !== 'undefined') {
          localStorage.setItem('khatapro_realtime_ping', `${myDeviceIdRef.current}_${Date.now()}`);
        }
      } catch {}
    }

    // ⚡ Coalesce rapid calls into a single optimal database sync with 80ms debounce
    if (syncDebounceTimeoutRef.current) {
      clearTimeout(syncDebounceTimeoutRef.current);
    }
    syncDebounceTimeoutRef.current = setTimeout(() => {
      executeDatabaseSync(targetUser);
    }, 80);
  };

  // Load user data from Supabase Cloud PostgreSQL
  const loadUserDataFromCloud = async (userId: string, silent: boolean = false) => {
    try {
      if (!silent) setCloudSyncStatus('syncing');
      const res = await fetch(`/api/db/sync?userId=${userId}`, {
        cache: 'no-store',
        headers: {
          'X-Auth-Session': userId,
        },
      });
      if (res.status === 401) {
        try {
          const errJson = await res.json();
          if (errJson?.forceLogout) {
            logoutRef.current(false, {
              skipServerRevoke: true,
              reason: errJson?.accountDeleted ? 'account_deleted' : 'force_logout',
            });
            return;
          }
        } catch {}
      }
      if (res.ok) {
        const json = await res.json();
        if (json.success && json.data) {
          const d = json.data;

          // Universal entity merger to protect against stale data and eliminate multi-device conflicts
          const mergeEntities = <T extends { id: string }>(localList: T[], cloudList?: T[], tableName?: string): T[] => {
            if (!Array.isArray(cloudList)) return localList;
            const deletedIds = new Set<string>();
            if (tableName) {
              StorageService.getDeletedRecordIds(tableName).forEach(id => deletedIds.add(id));
              if (tableName === 'reminders' || tableName === 'payment_reminders') {
                StorageService.getDeletedRecordIds('reminders').forEach(id => deletedIds.add(id));
                StorageService.getDeletedRecordIds('payment_reminders').forEach(id => deletedIds.add(id));
              }
              if (tableName === 'savings_goals' || tableName === 'savingsGoals') {
                StorageService.getDeletedRecordIds('savings_goals').forEach(id => deletedIds.add(id));
                StorageService.getDeletedRecordIds('savingsGoals').forEach(id => deletedIds.add(id));
              }
            }

            // 1. Map all incoming cloud entities (excluding local pending deletions)
            const incomingMap = new Map<string, T>();
            cloudList.forEach(item => {
              if (item && item.id && !deletedIds.has(item.id)) {
                incomingMap.set(item.id, item);
              }
            });

            // 2. Map local entities (excluding local pending deletions)
            const localMap = new Map<string, T>();
            localList.forEach(item => {
              if (item && item.id && !deletedIds.has(item.id)) {
                localMap.set(item.id, item);
              }
            });

            const resultMap = new Map<string, T>();
            const now = Date.now();
            const hasLocalOfflineQueue = hasPendingOfflineSyncRef.current;

            // 3. Cloud records are authoritative base:
            // On live multi-device sync (silent / no pending offline queue), cloud updates always win
            // unless this device literally just edited the item in the last 5s.
            incomingMap.forEach((cloudItem, id) => {
              const localItem = localMap.get(id);
              if (!localItem) {
                resultMap.set(id, cloudItem);
              } else {
                const localTime = new Date((localItem as any).updatedAt || (localItem as any).updated_at || (localItem as any).deletedAt || (localItem as any).createdAt || 0).getTime();
                const cloudTime = new Date((cloudItem as any).updatedAt || (cloudItem as any).updated_at || (cloudItem as any).deletedAt || (cloudItem as any).createdAt || 0).getTime();

                const isLocalDeleted = (localItem as any).isDeleted || (localItem as any).status === 'deleted';
                const isCloudDeleted = (cloudItem as any).isDeleted || (cloudItem as any).status === 'deleted';
                const isFreshLocalEdit = hasLocalOfflineQueue || (localTime > 0 && now - localTime < 5000);

                if (isLocalDeleted && !isCloudDeleted && cloudTime <= localTime) {
                  // Local soft-delete is pending upload
                  resultMap.set(id, localItem);
                } else if (isFreshLocalEdit && localTime > cloudTime) {
                  // Local edit is genuinely newer and pending upload
                  resultMap.set(id, localItem);
                } else {
                  // Cloud is authoritative -> Cloud wins (ensures edits from other devices always propagate)
                  if (tableName === 'expenses') {
                    const localExp = localItem as any;
                    const cloudExp = cloudItem as any;
                    const localHasReceipts = (Array.isArray(localExp?.receiptUrls) && localExp.receiptUrls.length > 0) || Boolean(localExp?.receiptUrl);
                    const cloudHasReceipts = (Array.isArray(cloudExp?.receiptUrls) && cloudExp.receiptUrls.length > 0) || Boolean(cloudExp?.receiptUrl);
                    if (localHasReceipts && !cloudHasReceipts) {
                      cloudExp.receiptUrl = localExp.receiptUrl;
                      cloudExp.receiptUrls = localExp.receiptUrls;
                    }
                  }
                  resultMap.set(id, cloudItem);
                }
              }
            });

            // 4. Handle local records missing from cloud:
            // - If this device has pending offline changes OR item was created in the last 3s (in-flight push), preserve it.
            // - Otherwise, if cloud no longer has it (deleted on another device), DO NOT resurrect it!
            const seenTxnRefs = new Set<string>();
            if (tableName === 'transactions') {
              incomingMap.forEach((cloudItem: any) => {
                const r = (cloudItem.referenceNo || cloudItem.bill_number || '').trim();
                if (r) seenTxnRefs.add(r);
                const n = cloudItem.note || cloudItem.description || '';
                const m = n.match(/(?:Bank Ref \/ UTR|UTR)[:\s]+([A-Za-z0-9_-]+)/i);
                if (m) seenTxnRefs.add(m[1].trim());
              });
            }

            localMap.forEach((localItem, id) => {
              if (!incomingMap.has(id)) {
                if (tableName === 'transactions') {
                  const r = ((localItem as any).referenceNo || (localItem as any).bill_number || '').trim();
                  const n = (localItem as any).note || (localItem as any).description || '';
                  const m = n.match(/(?:Bank Ref \/ UTR|UTR)[:\s]+([A-Za-z0-9_-]+)/i);
                  const utr = m ? m[1].trim() : '';
                  if ((r && seenTxnRefs.has(r)) || (utr && seenTxnRefs.has(utr))) {
                    // Already in cloud list with server ID - do not duplicate
                    return;
                  }
                }
                const localItemTime = new Date((localItem as any).updatedAt || (localItem as any).updated_at || (localItem as any).createdAt || 0).getTime();
                const isBrandNewInFlight = localItemTime > 0 && now - localItemTime < 3000;
                const isLocalDeleted = (localItem as any).isDeleted || (localItem as any).status === 'deleted';
                if (!isLocalDeleted && !deletedIds.has(id) && (hasLocalOfflineQueue || isBrandNewInFlight)) {
                  resultMap.set(id, localItem);
                }
              }
            });

            return Array.from(resultMap.values());
          };

          // If silently received live update from another device, check for genuine new recent payment to chime
          if (silent && Array.isArray(d.transactions)) {
            try {
              const now = Date.now();
              const incomingPayment = d.transactions.find(
                (t: any) =>
                  t &&
                  t.id &&
                  !seenTransactionIdsRef.current.has(t.id) &&
                  (t.type === 'collection' || t.type === 'credit' || t.type === 'income') &&
                  !t.isDeleted &&
                  t.status !== 'deleted' &&
                  // Must be created recently (within last 90 seconds)
                  !isNaN(new Date(t.date || t.createdAt || '').getTime()) &&
                  (now - new Date(t.date || t.createdAt || '').getTime() < 90000)
              );
              if (incomingPayment) {
                seenTransactionIdsRef.current.add(incomingPayment.id);
                playPaymentNotificationSound();
                addToast(
                  '💰 Payment Received (Live Sync)',
                  `₹${Number(incomingPayment.amount).toLocaleString('en-IN')} received from ${incomingPayment.customerName || 'Customer'}.`,
                  'success',
                  incomingPayment
                );
              }
            } catch {}
          }

          // Mark all incoming cloud transaction IDs as seen
          if (Array.isArray(d.transactions)) {
            d.transactions.forEach((t: any) => {
              if (t && t.id) seenTransactionIdsRef.current.add(t.id);
            });
          }

          // Accurately reflect cloud state (merging with local to preserve soft-deletions and local groups)
          if (Array.isArray(d.customers)) {
            const mergedCusts = mergeEntities(StorageService.getCustomers(), d.customers, 'customers');
            StorageService.setCustomers(mergedCusts);
            setCustomers(mergedCusts);
          }

          if (Array.isArray(d.transactions)) {
            const mergedTxns = mergeEntities(StorageService.getTransactions(), d.transactions, 'transactions');
            StorageService.setTransactions(mergedTxns);
            setTransactions(mergedTxns);
          }

          const reconciledCusts = StorageService.reconcileCustomerBalances();
          setCustomers(reconciledCusts);
          if (Array.isArray(d.products)) {
            const merged = mergeEntities(StorageService.getProducts(), d.products, 'products');
            StorageService.setProducts(merged);
            setProducts(merged);
          }
          if (Array.isArray(d.invoices)) {
            const merged = mergeEntities(StorageService.getInvoices(), d.invoices, 'invoices');
            StorageService.setInvoices(merged);
            setInvoices(merged);
          }
          if (Array.isArray(d.expenses)) {
            const merged = mergeEntities(StorageService.getExpenses(), d.expenses, 'expenses');
            StorageService.setExpenses(merged);
            setExpenses(merged);
          }
          if (Array.isArray(d.savingsGoals)) {
            const merged = mergeEntities(StorageService.getSavingsGoals(), d.savingsGoals, 'savings_goals');
            StorageService.setSavingsGoals(merged);
            setSavingsGoals(merged);
          }
          if (Array.isArray(d.reminders)) {
            let merged = mergeEntities(StorageService.getReminders(), d.reminders, 'reminders');
            // Auto-clean reminders if customer is settled (<= 0 due) or invoice is paid
            const currentCusts = StorageService.getCustomers();
            const currentInvs = StorageService.getInvoices();
            const settledCustIds = new Set(currentCusts.filter(c => (c.outstandingBalance ?? 0) <= 0).map(c => c.id));
            const paidInvIds = new Set<string>();
            currentInvs.forEach(inv => {
              if (isInvoicePaid(inv)) {
                paidInvIds.add(inv.id);
                if (inv.invoiceNumber) paidInvIds.add(inv.invoiceNumber);
              }
            });

            merged = merged.filter(rem => {
              if (rem.customerId && settledCustIds.has(rem.customerId)) return false;
              if (rem.id.startsWith('rem_inv_')) {
                const targetId = rem.id.replace('rem_inv_', '');
                if (paidInvIds.has(targetId)) return false;
              }
              if (rem.note || rem.messageTemplate) {
                const text = `${rem.note || ''} ${rem.messageTemplate || ''}`;
                for (const invNum of paidInvIds) {
                  if (text.includes(invNum)) return false;
                }
              }
              return true;
            });

            StorageService.setReminders(merged);
            setReminders(merged);
          }
          if (Array.isArray(d.documents)) {
            const merged = mergeEntities(StorageService.getDocuments(), d.documents, 'documents');
            StorageService.setDocuments(merged);
            setDocuments(merged);
          }
          if (Array.isArray(d.notes)) {
            const merged = mergeEntities(StorageService.getNotes(), d.notes, 'notes');
            StorageService.setNotes(merged);
            setNotes(merged);
          }
          if (Array.isArray(d.tasks)) {
            const merged = mergeEntities(StorageService.getTasks(), d.tasks, 'tasks');
            StorageService.setTasks(merged);
            setTasks(merged);
          }
          if (Array.isArray(d.passwords)) {
            const merged = mergeEntities(StorageService.getPasswords(), d.passwords, 'passwords');
            StorageService.setPasswords(merged);
            setPasswords(merged);
          }
          if (Array.isArray(d.authenticators)) {
            const merged = mergeEntities(StorageService.getAuthenticators(), d.authenticators, 'authenticators');
            StorageService.setAuthenticators(merged);
            setAuthenticators(merged);
          }
          if (Array.isArray(d.customerDriveFolders) || Array.isArray(d.customerDriveFiles)) {
            const byCust: Record<string, { folders: any[]; files: any[] }> = {};
            (d.customerDriveFolders || []).forEach((f: any) => {
              if (f.customerId) {
                if (!byCust[f.customerId]) byCust[f.customerId] = { folders: [], files: [] };
                byCust[f.customerId].folders.push(f);
              }
            });
            (d.customerDriveFiles || []).forEach((f: any) => {
              if (f.customerId) {
                if (!byCust[f.customerId]) byCust[f.customerId] = { folders: [], files: [] };
                byCust[f.customerId].files.push(f);
              }
            });

            const targetCustomerIds = new Set<string>([
              ...Object.keys(byCust),
              ...((d.customers || []).map((c: any) => c.id).filter(Boolean)),
            ]);

            const deletedDriveFolderIds = new Set(StorageService.getDeletedRecordIds('customer_drive_folders'));
            const deletedDriveFileIds = new Set(StorageService.getDeletedRecordIds('customer_drive_files'));

            targetCustomerIds.forEach((cid) => {
              const cdata = byCust[cid] || { folders: [], files: [] };
              const localExisting = StorageService.getCustomerDriveData(cid);

              const defaultFolders = [
                { id: 'fld_aadhar', name: 'AADHAR CARD', createdAt: new Date().toISOString() },
                { id: 'fld_bills', name: 'BILLS', createdAt: new Date().toISOString() },
                { id: 'fld_docs', name: 'DOCUMENTS', createdAt: new Date().toISOString() },
              ];

              const cloudFolders = (cdata.folders || []).filter((f: any) => f?.id && !deletedDriveFolderIds.has(f.id));
              const localFolders = (localExisting.folders || []).filter((f: any) => f?.id && !deletedDriveFolderIds.has(f.id));
              const foldersToSave = cloudFolders.length > 0
                ? cloudFolders
                : (localFolders.length > 0 ? localFolders : defaultFolders.filter(f => !deletedDriveFolderIds.has(f.id)));

              const cloudFiles = (cdata.files || []).filter((f: any) => f?.id && !deletedDriveFileIds.has(f.id));
              const localFiles = (localExisting.files || []).filter((f: any) => f?.id && !deletedDriveFileIds.has(f.id));

              // If cloud returned 0 files, but cloud overall has 0 files (e.g. prior sync failure) and local has files, preserve local.
              let filesToSave = cloudFiles;
              if (filesToSave.length === 0 && (!d.customerDriveFiles || d.customerDriveFiles.length === 0) && localFiles.length > 0) {
                filesToSave = localFiles;
              }

              StorageService.saveCustomerDriveData(cid, {
                folders: foldersToSave,
                files: filesToSave,
              });
              if (typeof window !== 'undefined') {
                window.dispatchEvent(new CustomEvent('khatapro_customer_drive_updated', { detail: { customerId: cid } }));
              }
            });
          }
          if (d.settings) {
            if (d.settings.darkMode !== undefined) {
              const isDark = Boolean(d.settings.darkMode);
              setDarkMode(isDark);
              if (typeof document !== 'undefined') {
                if (isDark) document.documentElement.classList.add('dark');
                else document.documentElement.classList.remove('dark');
                try {
                  localStorage.setItem('skp_theme', isDark ? 'dark' : 'light');
                  document.cookie = `skp_theme=${isDark ? 'dark' : 'light'}; Path=/; Max-Age=31536000; SameSite=Lax;`;
                } catch {}
              }
            }
            if (d.settings.currency) setActiveCurrency(d.settings.currency);
            if (d.settings.language) setActiveLanguage(d.settings.language);

            setSettingsState(prev => {
              const globalLogo = typeof window !== 'undefined' ? localStorage.getItem('khatapro_business_logo') || '' : '';
              const incomingLogo = d.settings.businessLogo !== undefined 
                ? d.settings.businessLogo 
                : (d.user?.avatarUrl !== undefined ? d.user.avatarUrl : ((d.user as any)?.avatar_url || ''));
              const preservedLogo = incomingLogo !== undefined && incomingLogo !== null
                ? incomingLogo
                : (prev.businessLogo ?? globalLogo);

              let brandStored: any = {};
              if (typeof window !== 'undefined') {
                try {
                  const raw = localStorage.getItem('skp_global_branding');
                  if (raw) brandStored = JSON.parse(raw);
                } catch(e) {}
              }

              return {
                ...prev,
                ...d.settings,
                monthlyBudgetCap: d.settings.monthlyBudgetCap !== undefined 
                  ? d.settings.monthlyBudgetCap 
                  : (d.settings.paymentSettings?.monthlyBudgetCap !== undefined 
                      ? d.settings.paymentSettings.monthlyBudgetCap 
                      : (prev.monthlyBudgetCap || 150000)),
                websiteName: brandStored.websiteName !== undefined ? brandStored.websiteName : (d.settings.websiteName || prev.websiteName || ''),
                websiteLogo: brandStored.websiteLogo !== undefined ? brandStored.websiteLogo : (d.settings.websiteLogo || prev.websiteLogo || ''),
                websiteFavicon: brandStored.websiteFavicon !== undefined ? brandStored.websiteFavicon : (d.settings.websiteFavicon || prev.websiteFavicon || ''),
                websiteBadgeText: brandStored.websiteBadgeText !== undefined ? brandStored.websiteBadgeText : (d.settings.websiteBadgeText ?? prev.websiteBadgeText ?? ''),
                websiteBadgeBg: brandStored.websiteBadgeBg || d.settings.websiteBadgeBg || prev.websiteBadgeBg || 'fintech-gradient-primary',
                websiteTagline: brandStored.websiteTagline !== undefined ? brandStored.websiteTagline : (d.settings.websiteTagline ?? prev.websiteTagline ?? ''),
                websiteSupportLocation: brandStored.websiteSupportLocation !== undefined ? brandStored.websiteSupportLocation : (d.settings.websiteSupportLocation ?? prev.websiteSupportLocation ?? ''),
                websiteSupportPhone: brandStored.websiteSupportPhone !== undefined ? brandStored.websiteSupportPhone : (d.settings.websiteSupportPhone ?? prev.websiteSupportPhone ?? ''),
                websiteSupportEmail: brandStored.websiteSupportEmail !== undefined ? brandStored.websiteSupportEmail : (d.settings.websiteSupportEmail ?? prev.websiteSupportEmail ?? ''),
                businessLogo: preservedLogo,
                paymentSettings: (() => {
                  const cloudPS = d.settings.paymentSettings || {};
                  const localPS = prev.paymentSettings || {};
                  return {
                    ...localPS,
                    ...cloudPS,
                    collectionMode: cloudPS.collectionMode || localPS.collectionMode || 'direct_upi',
                    enabledGateways: cloudPS.enabledGateways || localPS.enabledGateways || {
                      direct_upi: (cloudPS.collectionMode || localPS.collectionMode || 'direct_upi') === 'direct_upi',
                      cashfree: (cloudPS.collectionMode || localPS.collectionMode) === 'cashfree',
                      razorpay: (cloudPS.collectionMode || localPS.collectionMode) === 'razorpay',
                      upi_gateway: (cloudPS.collectionMode || localPS.collectionMode) === 'upi_gateway',
                    },
                    upiId: (cloudPS.upiId || '').trim() || localPS.upiId || '',
                    payeeName: (cloudPS.payeeName || '').trim() || localPS.payeeName || prev.businessName || '',
                    customQrUrl: cloudPS.customQrUrl || localPS.customQrUrl || '',
                    isDefaultQrSaved: cloudPS.isDefaultQrSaved ?? localPS.isDefaultQrSaved ?? false,
                    cashfreeAppId: (cloudPS.cashfreeAppId || '').trim() || localPS.cashfreeAppId || '',
                    cashfreeSecretKey: (cloudPS.cashfreeSecretKey || '').trim() || localPS.cashfreeSecretKey || '',
                    cashfreeEnv: cloudPS.cashfreeEnv || localPS.cashfreeEnv || 'production',
                    razorpayKeyId: (cloudPS.razorpayKeyId || '').trim() || localPS.razorpayKeyId || '',
                    razorpayKeySecret: (cloudPS.razorpayKeySecret || '').trim() || localPS.razorpayKeySecret || '',
                    razorpayWebhookSecret: (cloudPS.razorpayWebhookSecret || '').trim() || localPS.razorpayWebhookSecret || '',
                    razorpayEnv: cloudPS.razorpayEnv || localPS.razorpayEnv || 'live',
                    upiGatewayProvider: (cloudPS.upiGatewayProvider && cloudPS.upiGatewayProvider !== 'Cashfree UPI Gateway' ? cloudPS.upiGatewayProvider : null) || (localPS.upiGatewayProvider && localPS.upiGatewayProvider !== 'Cashfree UPI Gateway' ? localPS.upiGatewayProvider : null) || 'custom_pg',
                    upiGatewayUrl: (cloudPS.upiGatewayUrl || '').trim() || localPS.upiGatewayUrl || '',
                    upiGatewayKey: (cloudPS.upiGatewayKey || '').trim() || localPS.upiGatewayKey || '',
                    upiGatewaySecret: (cloudPS.upiGatewaySecret || '').trim() || localPS.upiGatewaySecret || '',
                    upiGatewayWebhookUrl: (cloudPS.upiGatewayWebhookUrl || '').trim() || localPS.upiGatewayWebhookUrl || (typeof window !== 'undefined' ? `${window.location.origin}/api/webhook/upi-payment` : '/api/webhook/upi-payment'),
                    upiGatewayCreatePath: (cloudPS.upiGatewayCreatePath || '').trim() || localPS.upiGatewayCreatePath || '',
                    upiGatewayStatusPath: (cloudPS.upiGatewayStatusPath || '').trim() || localPS.upiGatewayStatusPath || '',
                    upiGatewayAuthField: (cloudPS.upiGatewayAuthField || '').trim() || localPS.upiGatewayAuthField || '',
                  };
                })(),
              };
            });

            // Note: Groups are fetched authoritatively below from /api/groups to prevent state flickering
            const dismissedNotifIds = StorageService.getDismissedNotificationIds();
            if (Array.isArray(d.settings.paymentSettings?.khataGroupNotifications)) {
              d.settings.paymentSettings.khataGroupNotifications
                .filter((n: any) => n && n.id && !dismissedNotifIds.has(n.id) && n.actorUserId !== userId && n.details?.actorUserId !== userId && n.details?.applicantId !== userId)
                .forEach((n: any) => StorageService.addGroupNotification(n));
              setGroupNotifications(StorageService.getGroupNotifications());
            }

            // Also fetch all cloud-shared groups where this user is creator, member, or auto-linked merchant
            try {
              const gRes = await fetch(`/api/groups?userId=${userId}`);
              if (gRes.ok) {
                const gData = await gRes.json();
                if (gData.success) {
                  if (Array.isArray(gData.groups)) {
                    const cloudGroupIds = new Set(gData.groups.map((g: any) => g.id));
                    const localGroups = StorageService.getGroups();
                    // Purge groups from local storage if the user was removed from members on the cloud
                    localGroups.forEach((lg: any) => {
                      if (lg.creatorId !== userId && !cloudGroupIds.has(lg.id)) {
                        StorageService.deleteGroup(lg.id);
                      }
                    });
                    gData.groups.forEach((g: any) => StorageService.saveGroup(g));
                    setGroups(StorageService.getGroups());
                  }
                  if (Array.isArray(gData.notifications)) {
                    gData.notifications
                      .filter((n: any) => n && n.id && !dismissedNotifIds.has(n.id) && n.actorUserId !== userId && n.details?.actorUserId !== userId && n.details?.applicantId !== userId)
                      .forEach((n: any) => StorageService.addGroupNotification(n));
                    setGroupNotifications(StorageService.getGroupNotifications());
                  }
                  if (Array.isArray(gData.transactions) && Array.isArray(gData.groups)) {
                    const currentTxns = StorageService.getTransactions();
                    const cloudGrpIds = new Set(gData.groups.map((g: any) => g.id));
                    const cloudTxnIds = new Set(gData.transactions.map((t: any) => t.id));
                    const txnMap = new Map<string, any>();
                    // Keep non-group transactions or transactions belonging to other groups
                    currentTxns.forEach((t: any) => {
                      if (!t.groupId || !cloudGrpIds.has(t.groupId)) {
                        txnMap.set(t.id, t);
                      } else if (cloudTxnIds.has(t.id)) {
                        txnMap.set(t.id, t);
                      }
                    });
                    // Merge authoritative group transactions from cloud
                    gData.transactions.forEach((gt: any) => {
                      const existing = txnMap.get(gt.id);
                      if (existing) {
                        const isExistingDeleted = existing.isDeleted || existing.status === 'deleted';
                        const isIncomingDeleted = gt.isDeleted || gt.status === 'deleted';
                        const cloudTime = new Date(gt.updatedAt || gt.updated_at || gt.createdAt || 0).getTime();
                        const localTime = new Date(existing.updatedAt || existing.updated_at || existing.deletedAt || existing.createdAt || 0).getTime();
                        if (isExistingDeleted && !isIncomingDeleted && cloudTime <= localTime) {
                          return;
                        }
                      }
                      txnMap.set(gt.id, gt);
                    });
                    const mergedTxns = Array.from(txnMap.values());
                    StorageService.setTransactions(mergedTxns);
                    setTransactions(mergedTxns);
                  }
                }
              }
            } catch (gErr) {
              console.warn('Could not load shared groups:', gErr);
            }
          }
          if (d.user) {
            if (d.user.language) setActiveLanguage(d.user.language);
            if (d.user.currency) setActiveCurrency(d.user.currency);
            setProfileState(prev => {
              const globalLogo = typeof window !== 'undefined' ? localStorage.getItem('khatapro_business_logo') || '' : '';
              const incomingAvatar = d.user.avatarUrl !== undefined 
                ? d.user.avatarUrl 
                : ((d.user as any)?.avatar_url !== undefined ? (d.user as any).avatar_url : (d.settings?.businessLogo || ''));
              const preservedAvatar = incomingAvatar !== undefined && incomingAvatar !== null
                ? incomingAvatar
                : (prev.avatarUrl ?? globalLogo);
              return {
                ...prev,
                ...d.user,
                avatarUrl: preservedAvatar,
              };
            });
            setCurrentUserState(prev => {
              if (!prev) return null;
              const globalLogo = typeof window !== 'undefined' ? localStorage.getItem('khatapro_business_logo') || '' : '';
              const incomingAvatar = d.user.avatarUrl !== undefined 
                ? d.user.avatarUrl 
                : ((d.user as any)?.avatar_url !== undefined ? (d.user as any).avatar_url : (d.settings?.businessLogo || ''));
              const preservedAvatar = incomingAvatar !== undefined && incomingAvatar !== null
                ? incomingAvatar
                : (prev.avatarUrl ?? globalLogo);
              const updated = {
                ...prev,
                ...d.user,
                avatarUrl: preservedAvatar,
              };
              StorageService.setCurrentUser(updated);
              return updated;
            });
          }

          // Update local cache
          StorageService.setAllUserData(d);
          isInitialCloudLoadedRef.current = true;
          setCloudSyncStatus('synced');
          lastCloudSyncTimestampRef.current = Date.now();
          recordLastSyncTime(userId);
          if (d.settings?.updated_at || d.settings?.updatedAt) {
            lastKnownCloudVersionRef.current = d.settings.updated_at || d.settings.updatedAt;
          }
          return;
        }
      }
      isInitialCloudLoadedRef.current = true;
      setCloudSyncStatus('synced');
      lastCloudSyncTimestampRef.current = Date.now();
      recordLastSyncTime(userId);
    } catch (err) {
      console.warn('Could not load user data from cloud:', err);
      setCloudSyncStatus('offline');
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        setIsOnline(false);
        setSyncPhase('offline');
        setSyncProgress(0);
      }
    }
  };

  // Debounced cloud reload when changes arrive from other devices/tabs
  const debouncedLoadFromCloud = (userId: string, actionName?: string) => {
    if (!userId) return;
    if (isSyncingFromCloudRef.current) {
      cloudReloadQueuedRef.current = { userId, actionName };
      return;
    }

    if (loadTimeoutRef.current) {
      clearTimeout(loadTimeoutRef.current);
    }

    loadTimeoutRef.current = setTimeout(async () => {
      try {
        isSyncingFromCloudRef.current = true;
        if (hasPendingOfflineSyncRef.current || hasPendingDeletedRecords()) {
          console.log(`⚡ [Offline Recovery Sync] Pushing pending offline changes before cloud refresh (${actionName || 'remote update'})...`);
          if (!isInitialCloudLoadedRef.current) {
            await loadUserDataFromCloud(userId, true);
          }
          await executeDatabaseSync(currentUserRef.current, true);
        } else {
          console.log(`⚡ [Realtime Live Sync] Refreshing ledger from Supabase Cloud (${actionName || 'remote update'})...`);
          await loadUserDataFromCloud(userId, true /* silent mode */);
        }
      } finally {
        isSyncingFromCloudRef.current = false;
        const queued = cloudReloadQueuedRef.current;
        if (queued && currentUserRef.current?.id === queued.userId) {
          cloudReloadQueuedRef.current = null;
          debouncedLoadFromCloud(queued.userId, queued.actionName);
        }
      }
    }, 60);
  };

  // --- REALTIME WEBSOCKET & MULTI-DEVICE LIVE SYNC LISTENER ---
  useEffect(() => {
    if (!currentUser?.id) return;
    const userId = currentUser.id;

    if (!myDeviceIdRef.current) {
      myDeviceIdRef.current = 'tab_' + Math.random().toString(36).substring(2, 9) + '_' + Date.now();
    }
    const persistentDeviceId = typeof window !== 'undefined' ? getOrCreateDeviceId() : myDeviceIdRef.current;
    let isEffectActive = true;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;

    const handleSessionRevocationPayload = (payload: any) => {
      if (!payload || payload.userId !== userId) return;
      if (payload.action === 'logout_all') {
        logoutRef.current(false, { skipServerRevoke: true, reason: payload.reason || 'logout_all' });
      } else if (payload.action === 'logout_others' && payload.originDeviceId !== persistentDeviceId) {
        logoutRef.current(false, { skipServerRevoke: true, reason: 'logout_others' });
      } else if (payload.action === 'logout_device' && payload.targetDeviceId === persistentDeviceId) {
        logoutRef.current(false, { skipServerRevoke: true, reason: 'logout_device' });
      } else {
        refreshActiveDevicesCount();
      }
    };

    // 1. Browser BroadcastChannel for instant same-device multi-tab sync (<5ms)
    let sessionBc: BroadcastChannel | null = null;
    if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
      try {
        const bc = new BroadcastChannel(`khatapro_sync_${userId}`);
        bc.onmessage = (event) => {
          const data = event.data;
          if (data && data.originDeviceId !== myDeviceIdRef.current && data.userId === userId) {
            // ⚡ Instant tab-to-tab UI update in <5ms directly from localStorage
            refreshData();
            // Silent cloud reload to ensure full consistency
            debouncedLoadFromCloud(userId, data.action || 'tab_sync');
          }
        };
        broadcastChannelRef.current = bc;

        // Dedicated session revocation channel across tabs in same browser (<5ms)
        sessionBc = new BroadcastChannel(`khatapro_session_sync_${userId}`);
        sessionBc.onmessage = (event) => {
          handleSessionRevocationPayload(event.data);
        };
      } catch (e) {
        console.warn('BroadcastChannel initialization error:', e);
      }
    }

    // 2. Storage event listener fallback for cross-tab sync
    const handleStorageEvent = (e: StorageEvent) => {
      if (e.key === 'khatapro_realtime_ping' && e.newValue) {
        const [originId] = e.newValue.split('_');
        if (originId !== myDeviceIdRef.current) {
          // ⚡ Instant tab-to-tab UI update in <5ms directly from localStorage
          refreshData();
          debouncedLoadFromCloud(userId, 'storage_event');
        }
      }
      if (e.key === 'khatapro_session_event' && e.newValue) {
        try {
          const payload = JSON.parse(e.newValue);
          handleSessionRevocationPayload(payload);
        } catch {}
      }
    };

    // 3. Connect Supabase Realtime WebSocket for cross-device live sync
    const supabase = getSupabaseClient();
    if (supabase) {
      try {
        const channelName = `khatapro_realtime_${userId}`;
        const channel = supabase.channel(channelName, {
          config: {
            broadcast: { self: false },
          },
        });

        // A. Listen for Realtime Broadcasts from other devices & peer merchants
        channel.on('broadcast', { event: 'khatapro_device_sync' }, (message) => {
          const payload = message.payload;
          if (payload && payload.userId === userId) {
            if (payload.action === 'p2p_transaction_alert' && payload.alert) {
              StorageService.addP2PAlert(payload.alert);
              setP2PAlerts(StorageService.getP2PAlerts());
              playPaymentNotificationSound();
              if (payload.alert.alertKind === 'merchant_added') {
                addToast(
                  `Added You Khata: ${payload.alert.peerMerchantName}`,
                  'New Merchant Add KhataBook',
                  'success'
                );
              } else if (payload.alert.alertKind === 'transaction_edited') {
                addToast(
                  `Transaction Edited: ${payload.alert.peerMerchantName}`,
                  `Old: ₹${Number(payload.alert.oldAmount ?? payload.alert.amount).toLocaleString('en-IN')} → New: ₹${Number(payload.alert.amount).toLocaleString('en-IN')} updated by ${payload.alert.peerMerchantName}.`,
                  'info'
                );
              } else if (payload.alert.alertKind === 'transaction_deleted') {
                addToast(
                  `Transaction Deleted: ${payload.alert.peerMerchantName}`,
                  `₹${Number(payload.alert.oldAmount ?? payload.alert.amount).toLocaleString('en-IN')} transaction deleted by ${payload.alert.peerMerchantName}.`,
                  'warning'
                );
              } else {
                addToast(
                  `Verified Khata: ${payload.alert.peerMerchantName}`,
                  `₹${Number(payload.alert.amount).toLocaleString('en-IN')} ${payload.alert.type === 'debit' ? 'Payment Received' : 'Credit Given'} recorded by ${payload.alert.peerMerchantName}.`,
                  'success'
                );
              }
            }
            if (payload.originDeviceId !== myDeviceIdRef.current) {
              if (payload.action === 'p2p_transaction_alert') {
                setTimeout(() => {
                  loadUserDataFromCloud(userId, true);
                }, 250);
              } else {
                debouncedLoadFromCloud(userId, payload.action || 'device_broadcast');
              }
            }
          }
        });

        // Instant Realtime Session Revocation / Logout events (<50ms)
        channel.on('broadcast', { event: 'khatapro_session_event' }, (message) => {
          const payload = message.payload;
          if (!payload || payload.userId !== userId) return;
          console.log(`⚡ [Realtime Session Event] Action: ${payload.action}, Origin: ${payload.originDeviceId}, Mine: ${persistentDeviceId}`);
          handleSessionRevocationPayload(payload);
        });

        // B. Listen for PostgreSQL Changes on user tables (CDC)
        channel.on(
          'postgres_changes',
          { event: '*', schema: 'public', filter: `user_id=eq.${userId}` },
          (payload) => {
            // Skip self-echo reload right after this device's own push to save Supabase transfer quota
            if (Date.now() - lastCloudSyncTimestampRef.current < 1500) return;
            debouncedLoadFromCloud(userId, `postgres_${payload.table}`);
          }
        );

        // B2. Listen for profile deletion or blocking directly in PostgreSQL
        channel.on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'profiles', filter: `id=eq.${userId}` },
          (payload: any) => {
            if (payload.eventType === 'DELETE' || (payload.eventType === 'UPDATE' && payload.new?.is_blocked)) {
              logoutRef.current(false, { skipServerRevoke: true, reason: 'account_deleted' });
            }
          }
        );

        // C. Listen for global config / branding changes
        channel.on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'global_config' },
          () => {
            if (typeof window !== 'undefined') {
              window.dispatchEvent(new CustomEvent('khatapro_branding_updated'));
              window.dispatchEvent(new CustomEvent('skp_branding_updated'));
            }
          }
        );

        channel.subscribe((status) => {
          if (status === 'SUBSCRIBED') {
            console.log(`🟢 [Realtime Live Sync] Connected to Supabase channel: ${channelName}`);
          } else if (isEffectActive && (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED')) {
            console.warn(`⚠️ [Realtime] Channel status: ${status}, retrying subscription in 3s...`);
            if (reconnectTimer) clearTimeout(reconnectTimer);
            reconnectTimer = setTimeout(() => {
              if (isEffectActive && currentUserRef.current?.id === userId && channel) {
                try { channel.subscribe(); } catch {}
              }
            }, 3000);
          }
        });

        realtimeChannelRef.current = channel;
      } catch (subErr) {
        console.warn('Supabase Realtime subscription error:', subErr);
      }
    }

    // 4. Smart lightweight version check fallback:
    // - If Realtime WebSocket is connected ('joined'), check rarely (60s) to keep Supabase transfer minimal.
    // - If WebSocket is NOT connected (sleeping/blocked), check every 15s (~100-byte checkVersion ping) so 1000+ users stay light.
    let lastVersionCheckAt = 0;
    const runLightweightVersionCheck = async (reason: string, minGapMs: number = 12000) => {
      const now = Date.now();
      if (now - lastVersionCheckAt < minGapMs) return;
      if (isSyncInFlightRef.current || isSyncingFromCloudRef.current || !isOnlineRef.current) return;
      lastVersionCheckAt = now;
      try {
        const res = await fetch(`/api/db/sync?userId=${encodeURIComponent(userId)}&checkVersion=true`, {
          cache: 'no-store',
          headers: { 'X-Auth-Session': userId },
        });
        if (res.status === 401) {
          try {
            const errJson = await res.json();
            if (errJson?.forceLogout) {
              logoutRef.current(false, {
                skipServerRevoke: true,
                reason: errJson?.accountDeleted ? 'account_deleted' : 'force_logout',
              });
              return;
            }
          } catch {}
        }
        if (res.ok) {
          const data = await res.json();
          if (data && data.success && data.version) {
            if (lastKnownCloudVersionRef.current && data.version !== lastKnownCloudVersionRef.current) {
              console.log(`⚡ [Realtime Live Sync] Version bump detected (${reason}: ${lastKnownCloudVersionRef.current} -> ${data.version}). Refreshing...`);
              lastKnownCloudVersionRef.current = data.version;
              debouncedLoadFromCloud(userId, reason);
            } else if (!lastKnownCloudVersionRef.current) {
              lastKnownCloudVersionRef.current = data.version;
            }
          }
        }
      } catch {}
    };

    const versionCheckInterval = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
        const isSocketJoined = realtimeChannelRef.current?.state === 'joined';
        runLightweightVersionCheck('live_poll_version_change', isSocketJoined ? 60000 : 15000);
      }
    }, 15000);

    // 5. Tab Focus & Visibility Change Listeners (uses lightweight version check — only fetches full DB if version actually changed!)
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        if (realtimeChannelRef.current) {
          const chanState = realtimeChannelRef.current.state;
          if (chanState === 'closed' || chanState === 'errored' || chanState === 'leaving') {
            try { realtimeChannelRef.current.subscribe(); } catch {}
          }
        }
        runLightweightVersionCheck('version_change_on_visible');
      }
    };
    const handleFocus = () => {
      if (realtimeChannelRef.current) {
        const chanState = realtimeChannelRef.current.state;
        if (chanState === 'closed' || chanState === 'errored' || chanState === 'leaving') {
          try { realtimeChannelRef.current.subscribe(); } catch {}
        }
      }
      runLightweightVersionCheck('version_change_on_focus');
    };
    // Restore pending offline sync flag on mount/user switch
    if (typeof window !== 'undefined') {
      try {
        const hadPending = localStorage.getItem(`skp_pending_offline_sync_${userId}`) === '1' ||
          hasPendingDeletedRecords();
        setPendingOfflineFlag(userId, hadPending);
        if (!navigator.onLine) {
          setIsOnline(false);
          setCloudSyncStatus('offline');
          setSyncPhase('offline');
          setSyncProgress(0);
        }
      } catch {}
    }

    const handleOffline = () => {
      stopProgressTimers();
      if (syncAbortControllerRef.current) {
        try { syncAbortControllerRef.current.abort(); } catch {}
      }
      setIsOnline(false);
      setCloudSyncStatus('offline');
      setSyncPhase('offline');
      setSyncProgress(0);
    };

    const runOnlineRecoverySync = async () => {
      if (isRecoverySyncingRef.current || isSyncInFlightRef.current) return;
      isRecoverySyncingRef.current = true;
      try {
        setIsOnline(true);
        if (realtimeChannelRef.current) {
          try { realtimeChannelRef.current.subscribe(); } catch {}
        }

        const hasDeletes = hasPendingDeletedRecords();
        if (hasPendingOfflineSyncRef.current || hasDeletes) {
          if (!isInitialCloudLoadedRef.current) {
            await loadUserDataFromCloud(userId, true);
          }
          await executeDatabaseSync(currentUserRef.current, true);
        } else {
          stopProgressTimers();
          setSyncPhase('online_syncing');
          setSyncProgress(1);
          syncProgressTimerRef.current = setInterval(() => {
            setSyncProgress(prev => (prev >= 82 ? prev : Math.min(82, prev + 9)));
          }, 90);
          try {
            await loadUserDataFromCloud(userId, true);
            if (typeof navigator !== 'undefined' && !navigator.onLine) {
              handleOffline();
              return;
            }
            stopProgressTimers();
            setCloudSyncStatus('synced');
            setSyncProgress(100);
            setSyncPhase('synced');
            syncedHideTimerRef.current = setTimeout(() => {
              setSyncPhase(prev => (prev === 'synced' ? 'idle' : prev));
            }, 2200);
          } catch {
            handleOffline();
          }
        }
        refreshActiveDevicesCount();
      } finally {
        isRecoverySyncingRef.current = false;
      }
    };

    const handleOnline = () => {
      runOnlineRecoverySync();
    };

    const handleSendSessionBroadcast = (e: Event) => {
      const customEvent = e as CustomEvent;
      const detail = customEvent.detail;
      if (realtimeChannelRef.current && detail) {
        try {
          realtimeChannelRef.current.send({
            type: 'broadcast',
            event: 'khatapro_session_event',
            payload: detail,
          });
        } catch {}
      }
    };

    if (typeof window !== 'undefined') {
      window.addEventListener('focus', handleFocus);
      window.addEventListener('online', handleOnline);
      window.addEventListener('offline', handleOffline);
      window.addEventListener('storage', handleStorageEvent);
      window.addEventListener('khatapro_send_session_broadcast', handleSendSessionBroadcast);
      document.addEventListener('visibilitychange', handleVisibility);
    }

    // Auto-retry & live connectivity probe every 2s ONLY when offline or pending offline sync
    let consecutivePingFails = 0;
    const offlineRetryInterval = setInterval(async () => {
      if (
        isSyncInFlightRef.current ||
        isRecoverySyncingRef.current ||
        syncPhaseRef.current === 'online_syncing'
      ) {
        return;
      }

      const needCheck =
        !isOnlineRef.current ||
        syncPhaseRef.current === 'offline' ||
        hasPendingOfflineSyncRef.current ||
        hasPendingDeletedRecords();

      if (!needCheck) {
        consecutivePingFails = 0;
        return;
      }

      // Verify real internet connectivity (Windows/Chrome often delays or skips 'online' event)
      let actuallyOnline = typeof navigator !== 'undefined' ? navigator.onLine : true;
      if (actuallyOnline) {
        try {
          const pingCtrl = new AbortController();
          const pingTimer = setTimeout(() => pingCtrl.abort(), 2500);
          const pingRes = await fetch(`/brand-favicon.png?__ping=${Date.now()}`, {
            method: 'HEAD',
            cache: 'no-store',
            signal: pingCtrl.signal,
          });
          clearTimeout(pingTimer);
          actuallyOnline = pingRes.ok;
        } catch {
          actuallyOnline = false;
        }
      }

      if (!actuallyOnline) {
        consecutivePingFails += 1;
        if (
          (typeof navigator !== 'undefined' && !navigator.onLine) ||
          consecutivePingFails >= 2
        ) {
          if (syncPhaseRef.current !== 'offline' || isOnlineRef.current) {
            setIsOnline(false);
            setCloudSyncStatus('offline');
            setSyncPhase('offline');
            setSyncProgress(0);
          }
        }
        return;
      }

      consecutivePingFails = 0;

      // Internet is genuinely back! Instantly recover & sync 1% -> 100%
      if (
        !isOnlineRef.current ||
        syncPhaseRef.current === 'offline' ||
        hasPendingOfflineSyncRef.current ||
        hasPendingDeletedRecords()
      ) {
        runOnlineRecoverySync();
      }
    }, 2000);

    // 6. Safe background device status & 10-minute fallback heartbeat (every 120s / 2m)
    const pollingInterval = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
        const elapsed = Date.now() - lastCloudSyncTimestampRef.current;
        if (elapsed > 600000) {
          debouncedLoadFromCloud(userId, 'heartbeat_poll');
        }

        // Remotely revoked device safety check & active devices count sync
        try {
          const meta = detectDeviceMetadata();
          fetch(`/api/auth/devices?deviceId=${encodeURIComponent(meta.deviceId)}&userId=${encodeURIComponent(userId)}`)
            .then(async r => {
              const res = await r.json().catch(() => null);
              if (r.status === 401 || res?.forceLogout || res?.isCurrentRevoked) {
                logoutRef.current(false, {
                  skipServerRevoke: true,
                  reason: res?.accountDeleted ? 'account_deleted' : 'session_revoked',
                });
                return;
              }
              if (res && Array.isArray(res.devices)) {
                const activeList = res.devices.filter((d: any) => !d.isRevoked);
                setActiveDevicesCount(Math.max(1, activeList.length));
              }
            })
            .catch(() => null);
        } catch {}
      }
    }, 120000);

    return () => {
      isEffectActive = false;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      clearInterval(versionCheckInterval);
      clearInterval(pollingInterval);
      clearInterval(offlineRetryInterval);
      stopProgressTimers();
      if (broadcastChannelRef.current) {
        try { broadcastChannelRef.current.close(); } catch {}
        broadcastChannelRef.current = null;
      }
      if (sessionBc) {
        try { sessionBc.close(); } catch {}
      }
      if (realtimeChannelRef.current && supabase) {
        try { supabase.removeChannel(realtimeChannelRef.current); } catch {}
        realtimeChannelRef.current = null;
      }
      if (typeof window !== 'undefined') {
        window.removeEventListener('focus', handleFocus);
        window.removeEventListener('online', handleOnline);
        window.removeEventListener('offline', handleOffline);
        window.removeEventListener('storage', handleStorageEvent);
        window.removeEventListener('khatapro_send_session_broadcast', handleSendSessionBroadcast);
        document.removeEventListener('visibilitychange', handleVisibility);
      }
    };
  }, [currentUser?.id]);

  // Startup / Reload / Login full sync: pulls cloud data, merges local offline changes, and pushes any pending updates (1% -> 100%)
  const syncOnStartupOrLogin = async (user: UserProfile) => {
    if (!user?.id) return;
    const userId = user.id;

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      stopProgressTimers();
      setIsOnline(false);
      setCloudSyncStatus('offline');
      setSyncPhase('offline');
      setSyncProgress(0);
      return;
    }

    stopProgressTimers();
    setIsOnline(true);
    setSyncPhase('online_syncing');
    setSyncProgress(1);
    syncProgressTimerRef.current = setInterval(() => {
      setSyncProgress(prev => {
        if (prev >= 85) return prev;
        const step = prev < 35 ? 8 : prev < 65 ? 5 : 2;
        return Math.min(85, prev + step);
      });
    }, 80);

    try {
      await loadUserDataFromCloud(userId, true);

      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        stopProgressTimers();
        setIsOnline(false);
        setCloudSyncStatus('offline');
        setSyncPhase('offline');
        setSyncProgress(0);
        return;
      }

      const hadPending =
        hasPendingOfflineSyncRef.current ||
        (typeof window !== 'undefined' && localStorage.getItem(`skp_pending_offline_sync_${userId}`) === '1') ||
        hasPendingDeletedRecords();

      if (hadPending) {
        setSyncProgress(p => Math.max(p, 75));
        await executeDatabaseSync(user, true);
        return;
      }

      stopProgressTimers();
      setCloudSyncStatus('synced');
      recordLastSyncTime(userId);
      setSyncProgress(100);
      setSyncPhase('synced');
      syncedHideTimerRef.current = setTimeout(() => {
        setSyncPhase(prev => (prev === 'synced' ? 'idle' : prev));
      }, 2200);
    } catch {
      stopProgressTimers();
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        setIsOnline(false);
        setCloudSyncStatus('offline');
        setSyncPhase('offline');
      } else {
        setSyncPhase('idle');
      }
      setSyncProgress(0);
    }
  };

  // Manual sync triggered from UI (e.g. User Profile menu)
  const manualSync = useCallback(async () => {
    const user = currentUserRef.current;
    if (!user?.id) return;

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setIsOnline(false);
      setCloudSyncStatus('offline');
      setSyncPhase('offline');
      setSyncProgress(0);
      addToast('Offline', 'You are offline. Changes are saved locally and will sync when online.', 'warning');
      return;
    }

    if (isSyncInFlightRef.current || isRecoverySyncingRef.current) {
      return;
    }

    await syncOnStartupOrLogin(user);
  }, []);

  // Login handler
  const login = async (loginEmail: string, loginPass: string) => {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: loginEmail.trim(), password: loginPass.trim() }),
    });

    const data = await res.json();
    if (!res.ok || !data.success) {
      const err: any = new Error(data.message || 'Login failed. Please check your credentials.');
      if (data.isLocked) {
        err.isLocked = true;
        err.lockedUntil = data.lockedUntil;
        err.remainingSeconds = data.remainingSeconds;
      }
      throw err;
    }

    const user: UserProfile = data.user;
    if (user.language) setActiveLanguage(user.language);
    if (user.currency) setActiveCurrency(user.currency);
    if (data.settings?.darkMode !== undefined) {
      const isDark = Boolean(data.settings.darkMode);
      setDarkMode(isDark);
      if (typeof document !== 'undefined') {
        if (isDark) document.documentElement.classList.add('dark');
        else document.documentElement.classList.remove('dark');
        try {
          localStorage.setItem('skp_theme', isDark ? 'dark' : 'light');
          document.cookie = `skp_theme=${isDark ? 'dark' : 'light'}; Path=/; Max-Age=31536000; SameSite=Lax;`;
        } catch {}
      }
    }
    isLoggingOutRef.current = false;
    setCurrentUserState(user);
    StorageService.setCurrentUser(user);
    if (typeof document !== 'undefined') {
      document.cookie = `skp_auth_session=${user.id || (user as any)._id}; Path=/; Max-Age=2592000; SameSite=Lax;`;
    }

    // Clean slate: reset all in-memory records so no prior user data lingers
    isInitialCloudLoadedRef.current = false;
    setCustomers([]);
    setTransactions([]);
    setProducts([]);
    setInvoices([]);
    setExpenses([]);
    setSavingsGoals([]);
    setReminders([]);
    setDocuments([]);
    setNotes([]);
    setTasks([]);
    setPasswords([]);
    setAuthenticators([]);
    setGroups([]);
    setGroupNotifications([]);
    setProfileState(user);
    setActiveRole(user.role || (user.email === 'anantyadav8924@gmail.com' ? 'super_admin' : 'user'));

    // Load isolated data from Supabase Cloud for this user (with 1%->100% sync notch)
    await syncOnStartupOrLogin(user);

    // Register active device session in background
    try {
      const meta = detectDeviceMetadata();
      fetch('/api/auth/devices', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'register',
          deviceId: meta.deviceId,
          deviceName: meta.deviceName,
          deviceType: meta.deviceType,
          browser: meta.browser,
          os: meta.os,
        }),
      }).then(() => refreshActiveDevicesCount()).catch(() => null);
    } catch {}

    // Notify AutoBackupGuardian to initiate Day's 1st Open Auto Backup with live progress & alerts
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('khatapro_check_daily_backup', { detail: { userId: user.id } }));
    }
  };

  // Register handler
  const register = async (userData: {
    name: string;
    email: string;
    password: string;
    businessName?: string;
    phone?: string;
    role?: UserRole;
  }) => {
    const res = await fetch('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(userData),
    });

    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.message || 'Registration failed.');
    }

    const user: UserProfile = data.user;
    if (user.language) setActiveLanguage(user.language);
    if (user.currency) setActiveCurrency(user.currency);
    if (data.settings?.darkMode !== undefined) {
      const isDark = Boolean(data.settings.darkMode);
      setDarkMode(isDark);
      if (typeof document !== 'undefined') {
        if (isDark) document.documentElement.classList.add('dark');
        else document.documentElement.classList.remove('dark');
        try {
          localStorage.setItem('skp_theme', isDark ? 'dark' : 'light');
          document.cookie = `skp_theme=${isDark ? 'dark' : 'light'}; Path=/; Max-Age=31536000; SameSite=Lax;`;
        } catch {}
      }
    }
    isLoggingOutRef.current = false;
    setCurrentUserState(user);
    StorageService.setCurrentUser(user);
    if (typeof document !== 'undefined') {
      document.cookie = `skp_auth_session=${user.id || (user as any)._id}; Path=/; Max-Age=2592000; SameSite=Lax;`;
    }

    isInitialCloudLoadedRef.current = false;
    setCustomers([]);
    setTransactions([]);
    setProducts([]);
    setInvoices([]);
    setExpenses([]);
    setSavingsGoals([]);
    setReminders([]);
    setDocuments([]);
    setNotes([]);
    setTasks([]);
    setPasswords([]);
    setAuthenticators([]);
    setGroups([]);
    setGroupNotifications([]);
    setProfileState(user);
    setActiveRole(user.role || (user.email === 'anantyadav8924@gmail.com' ? 'super_admin' : 'user'));

    // Load user's fresh database records from Supabase Cloud
    await syncOnStartupOrLogin(user);
  };

  // Direct authentication apply after OTP verification
  const applyAuthenticatedUser = async (user: UserProfile) => {
    if (user.language) setActiveLanguage(user.language);
    if (user.currency) setActiveCurrency(user.currency);
    isLoggingOutRef.current = false;
    setCurrentUserState(user);
    StorageService.setCurrentUser(user);
    if (typeof document !== 'undefined') {
      document.cookie = `skp_auth_session=${user.id || (user as any)._id}; Path=/; Max-Age=2592000; SameSite=Lax;`;
    }
    isInitialCloudLoadedRef.current = false;
    setCustomers([]);
    setTransactions([]);
    setProducts([]);
    setInvoices([]);
    setExpenses([]);
    setSavingsGoals([]);
    setReminders([]);
    setDocuments([]);
    setNotes([]);
    setTasks([]);
    setPasswords([]);
    setAuthenticators([]);
    setGroups([]);
    setGroupNotifications([]);
    setProfileState(user);
    setActiveRole(user.role || (user.email === 'anantyadav8924@gmail.com' ? 'super_admin' : 'user'));
    await syncOnStartupOrLogin(user);
  };

  // Logout handler (cleans all local browser storage & optionally revokes all devices in realtime)
  const logout = async (
    allDevices: boolean = false,
    options?: { skipServerRevoke?: boolean; reason?: string }
  ) => {
    if (isLoggingOutRef.current) return;
    isLoggingOutRef.current = true;
    const curU = currentUserRef.current || currentUser || StorageService.getCurrentUser();
    const myDevId = typeof window !== 'undefined' ? getOrCreateDeviceId() : '';
    if (!options?.skipServerRevoke && curU && myDevId) {
      try {
        broadcastSessionRevocation({
          action: allDevices ? 'logout_all' : 'logout_device',
          originDeviceId: myDevId,
          targetDeviceId: myDevId,
          userId: curU.id,
        });
        const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
        const abortTimer = ctrl ? setTimeout(() => ctrl.abort(), 2000) : null;
        await fetch('/api/auth/devices', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(
            allDevices
              ? { action: 'logout_all', keepCurrent: false, deviceId: myDevId }
              : { action: 'logout_device', deviceId: myDevId }
          ),
          keepalive: true,
          signal: ctrl?.signal,
        }).catch(() => null);
        if (abortTimer) clearTimeout(abortTimer);
      } catch {}
    } else if (options?.skipServerRevoke && curU && myDevId && typeof window !== 'undefined') {
      // Notify any other open tabs on the same browser to sign out immediately too
      try {
        if ('BroadcastChannel' in window) {
          const bc = new BroadcastChannel(`khatapro_session_sync_${curU.id}`);
          bc.postMessage({
            action: 'logout_all',
            originDeviceId: myDevId,
            userId: curU.id,
            reason: options.reason || 'force_logout',
            timestamp: Date.now(),
          });
          setTimeout(() => { try { bc.close(); } catch {} }, 300);
        }
      } catch {}
    }

    setCurrentUserState(null);
    StorageService.setCurrentUser(null);
    StorageService.clearAllGroupNotifications();
    isInitialCloudLoadedRef.current = false;
    if (typeof document !== 'undefined') {
      document.cookie = 'skp_auth_session=; Path=/; Expires=Thu, 01 Jan 1970 00:00:01 GMT; Max-Age=0;';
    }
    // Clean all browser storage on logout
    StorageService.clearOnLogout();
    setActiveRole('user');
    setProfileState(defaultEmptyProfile);
    setCustomers([]);
    setTransactions([]);
    setProducts([]);
    setInvoices([]);
    setExpenses([]);
    setSavingsGoals([]);
    setReminders([]);
    setDocuments([]);
    setNotes([]);
    setTasks([]);
    setPasswords([]);
    setAuthenticators([]);
    setGroups([]);
    setGroupNotifications([]);
    setSettingsState(getCleanDefaultSettings());
    setActiveDevicesCount(1);
    if (typeof window !== 'undefined') {
      try {
        localStorage.clear();
        sessionStorage.clear();
        if ('caches' in window) {
          caches.keys().then((names) => names.forEach((n) => caches.delete(n))).catch(() => {});
        }
      } catch {}
      // Perform hard reload to /login
      window.location.href = '/login';
    }
  };

  logoutRef.current = logout;

  // Toasts
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  // Payment Details Modal
  const [activePaymentDetail, setActivePaymentDetail] = useState<Transaction | null>(null);

  const openPaymentDetail = (txn: Transaction) => {
    setActivePaymentDetail(txn);
  };

  const closePaymentDetail = () => {
    setActivePaymentDetail(null);
  };

  // Synthesize fintech chime using Web Audio API
  const playPaymentNotificationSound = () => {
    try {
      if (typeof window === 'undefined') return;
      const AudioContextClass = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioContextClass) return;
      const ctx = new AudioContextClass();
      if (ctx.state === 'suspended') {
        ctx.resume();
      }

      const now = ctx.currentTime;
      // Tone 1: 587.33 Hz (D5)
      const osc1 = ctx.createOscillator();
      const gain1 = ctx.createGain();
      osc1.type = 'sine';
      osc1.frequency.setValueAtTime(587.33, now);
      gain1.gain.setValueAtTime(0.25, now);
      gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
      osc1.connect(gain1);
      gain1.connect(ctx.destination);
      osc1.start(now);
      osc1.stop(now + 0.22);

      // Tone 2: 880 Hz (A5)
      const osc2 = ctx.createOscillator();
      const gain2 = ctx.createGain();
      osc2.type = 'sine';
      osc2.frequency.setValueAtTime(880, now + 0.12);
      gain2.gain.setValueAtTime(0.3, now + 0.12);
      gain2.gain.exponentialRampToValueAtTime(0.0001, now + 0.5);
      osc2.connect(gain2);
      gain2.connect(ctx.destination);
      osc2.start(now + 0.12);
      osc2.stop(now + 0.5);
    } catch (err) {
      console.warn('Audio playback not permitted yet:', err);
    }
  };

  const addToast = (
    title: string,
    message: string,
    type: 'success' | 'info' | 'warning' | 'error' = 'info',
    transaction?: Transaction
  ) => {
    // Suppress routine success/info popup notifications; button spinners show action feedback directly.
    // Keep error, warning, and real-time payment transaction alerts.
    if (!transaction && (type === 'success' || type === 'info')) {
      return;
    }

    const id = Math.random().toString(36).substring(2, 9);
    setToasts(prev => {
      // Deduplicate identical active toasts & cap stack to 2 max so screen never overflows
      if (prev.some(t => t.title === title && t.message === message)) {
        return prev;
      }
      return [...prev.slice(-1), { id, title, message, type, transaction }];
    });
    setTimeout(() => {
      removeToast(id);
    }, transaction ? 5000 : 2500);
  };

  const removeToast = (id: string) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  };

  useEffect(() => {
    const handleGroupsUpdate = () => setGroups(StorageService.getGroups());
    const handleGroupNotifsUpdate = () => setGroupNotifications(StorageService.getGroupNotifications());
    const handleP2PAlertsUpdate = () => setP2PAlerts(StorageService.getP2PAlerts());
    window.addEventListener('khatapro_groups_updated', handleGroupsUpdate);
    window.addEventListener('khatapro_group_notifications_updated', handleGroupNotifsUpdate);
    window.addEventListener('khatapro_p2p_alerts_updated', handleP2PAlertsUpdate);

    const activeU = StorageService.getCurrentUser();
    if (activeU?.language) setActiveLanguage(activeU.language);
    if (activeU?.currency) setActiveCurrency(activeU.currency);
    syncLiveExchangeRates();
    setCurrentUserState(activeU);
    setActiveRole(activeU?.role || (activeU?.email === 'anantyadav8924@gmail.com' ? 'super_admin' : 'user'));
    refreshData();
    setMounted(true);

    // Seed seen transaction IDs with all initial transactions to prevent any false alarms
    const initTxns = StorageService.getTransactions();
    initTxns.forEach((t: any) => {
      if (t && t.id) seenTransactionIdsRef.current.add(t.id);
    });

    const curSettings = StorageService.getSettings();

    if (typeof document !== 'undefined') {
      if (activeU) {
        document.cookie = `skp_auth_session=${activeU.id || (activeU as any)._id}; Path=/; Max-Age=2592000; SameSite=Lax;`;
      } else {
        document.cookie = 'skp_auth_session=; Path=/; Expires=Thu, 01 Jan 1970 00:00:01 GMT; Max-Age=0;';
      }
    }

    // If user is logged in, sync with database on startup/reload (1% -> 100%)
    if (activeU) {
      syncOnStartupOrLogin(activeU);
    }

    const handleStorageChange = (e: StorageEvent) => {
      if (e.key?.startsWith('skp_invoices') || e.key === 'khatapro_realtime_ping') {
        refreshData();
      }

      if (e.key?.startsWith('skp_transactions') && e.newValue) {
        try {
          const freshTxns: Transaction[] = JSON.parse(e.newValue);
          const now = Date.now();
          const incoming = freshTxns.find((t: any) => {
            if (!t || !t.id) return false;
            if (seenTransactionIdsRef.current.has(t.id)) return false;
            const isPaymentType = t.type === 'collection' || t.type === 'credit' || t.type === 'income';
            if (!isPaymentType) return false;
            if (t.isDeleted || t.status === 'deleted') return false;
            const txnTime = new Date(t.date || t.createdAt || '').getTime();
            return !isNaN(txnTime) && (now - txnTime < 90000);
          });

          if (incoming) {
            seenTransactionIdsRef.current.add(incoming.id);
            playPaymentNotificationSound();
            addToast(
              '💰 Payment Received!',
              `₹${Number(incoming.amount).toLocaleString('en-IN')} received from ${incoming.customerName || 'Customer'}. Click to view details.`,
              'success',
              incoming
            );
          }
          freshTxns.forEach((t: any) => {
            if (t && t.id) seenTransactionIdsRef.current.add(t.id);
          });
          refreshData();
        } catch {
          refreshData();
        }
      }
    };

    const handleCustomEventRefresh = () => {
      refreshData();
    };

    window.addEventListener('storage', handleStorageChange);
    window.addEventListener('khatapro_invoices_updated', handleCustomEventRefresh);
    window.addEventListener('khatapro_transactions_updated', handleCustomEventRefresh);
    return () => {
      window.removeEventListener('storage', handleStorageChange);
      window.removeEventListener('khatapro_invoices_updated', handleCustomEventRefresh);
      window.removeEventListener('khatapro_transactions_updated', handleCustomEventRefresh);
      window.removeEventListener('khatapro_groups_updated', handleGroupsUpdate);
      window.removeEventListener('khatapro_group_notifications_updated', handleGroupNotifsUpdate);
      window.removeEventListener('khatapro_p2p_alerts_updated', handleP2PAlertsUpdate);
    };
  }, []);

  useEffect(() => {
    if (!mounted) return;
    if (darkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [darkMode, mounted]);

  // Synchronize Global System Config (Maintenance Mode, Beta Testing, & Global Branding) across all devices / browsers
  useEffect(() => {
    if (!mounted) return;

    const fetchGlobalSystemConfig = async () => {
      try {
        const res = await fetch('/api/system/config');
        if (!res.ok) return;
        const json = await res.json();
        if (json.success) {
          const driveEnabled = json.googleDriveEnabled !== undefined 
            ? Boolean(json.googleDriveEnabled) 
            : (json.googleDriveSettings?.enabled !== undefined ? Boolean(json.googleDriveSettings.enabled) : true);
          const globalPayload = {
            maintenanceMode: json.maintenanceMode,
            betaTestingEnabled: Boolean(json.betaTestingEnabled),
            googleDriveEnabled: driveEnabled,
            googleDriveSettings: json.googleDriveSettings ? {
              ...json.googleDriveSettings,
              enabled: driveEnabled,
            } : { enabled: driveEnabled },
            smtpSettings: json.smtpSettings,
            allowNewRegistrations: json.allowNewRegistrations !== undefined ? Boolean(json.allowNewRegistrations) : true,
            websiteBranding: json.websiteBranding || null,
          };
          if (typeof window !== 'undefined') {
            localStorage.setItem('skp_global_system_config', JSON.stringify(globalPayload));
            if (json.websiteBranding && typeof json.websiteBranding === 'object') {
              const b = json.websiteBranding;
              const effName = b.websiteName !== undefined ? b.websiteName.trim() : '';
              const effLogo = b.websiteLogo !== undefined ? b.websiteLogo.trim() : '';
              const effFavicon = b.websiteFavicon !== undefined ? (b.websiteFavicon.trim() || effLogo) : effLogo;
              const effBadge = b.websiteBadgeText !== undefined && b.websiteBadgeText !== null ? b.websiteBadgeText : '';
              const effBadgeBg = b.websiteBadgeBg || 'fintech-gradient-primary';
              const effTagline = b.websiteTagline !== undefined && b.websiteTagline !== null ? b.websiteTagline : '';
              const effSuppLoc = b.websiteSupportLocation !== undefined && b.websiteSupportLocation !== null ? b.websiteSupportLocation : '';
              const effSuppPhone = b.websiteSupportPhone !== undefined && b.websiteSupportPhone !== null ? b.websiteSupportPhone : '';
              const effSuppEmail = b.websiteSupportEmail !== undefined && b.websiteSupportEmail !== null ? b.websiteSupportEmail : '';

              const normalizedBrand = {
                websiteName: effName,
                websiteLogo: effLogo,
                websiteFavicon: effFavicon,
                websiteBadgeText: effBadge,
                websiteBadgeBg: effBadgeBg,
                websiteTagline: effTagline,
                websiteSupportLocation: effSuppLoc,
                websiteSupportPhone: effSuppPhone,
                websiteSupportEmail: effSuppEmail,
              };

              localStorage.setItem('skp_global_branding', JSON.stringify(normalizedBrand));
              localStorage.setItem('skp_brand_name', effName);
              localStorage.setItem('skp_brand_logo', effLogo);
              localStorage.setItem('skp_brand_favicon', effFavicon);
              localStorage.setItem('skp_brand_badge', effBadge);
              localStorage.setItem('skp_brand_badge_bg', effBadgeBg);
              localStorage.setItem('skp_brand_tagline', effTagline);
              localStorage.setItem('skp_brand_support_location', effSuppLoc);
              localStorage.setItem('skp_brand_support_phone', effSuppPhone);
              localStorage.setItem('skp_brand_support_email', effSuppEmail);

              try {
                const maxAge = '; path=/; max-age=31536000';
                document.cookie = 'skp_brand_name=' + encodeURIComponent(effName) + maxAge;
                document.cookie = 'skp_brand_logo=' + encodeURIComponent(effLogo) + maxAge;
                document.cookie = 'skp_brand_favicon=' + encodeURIComponent(effFavicon) + maxAge;
                document.cookie = 'skp_brand_badge=' + encodeURIComponent(effBadge) + maxAge;
                document.cookie = 'skp_brand_badge_bg=' + encodeURIComponent(effBadgeBg) + maxAge;
                document.cookie = 'skp_brand_tagline=' + encodeURIComponent(effTagline) + maxAge;
                document.cookie = 'skp_brand_support_location=' + encodeURIComponent(effSuppLoc) + maxAge;
                document.cookie = 'skp_brand_support_phone=' + encodeURIComponent(effSuppPhone) + maxAge;
                document.cookie = 'skp_brand_support_email=' + encodeURIComponent(effSuppEmail) + maxAge;
              } catch {}

              if (effName) {
                document.title = effName + (effTagline ? ` — ${effTagline}` : '');
              }
              if (effFavicon) {
                let link: HTMLLinkElement | null = document.querySelector("link[rel~='icon']");
                if (!link) {
                  link = document.createElement('link');
                  link.rel = 'icon';
                  document.head.appendChild(link);
                }
                link.href = effFavicon;
              }
              window.dispatchEvent(new CustomEvent('skp_branding_updated', { detail: normalizedBrand }));
            }
          }
          setSettingsState(prev => {
            const sameMaint = JSON.stringify(prev.maintenanceMode) === JSON.stringify(json.maintenanceMode);
            const sameBeta = prev.betaTestingEnabled === Boolean(json.betaTestingEnabled);
            const b = json.websiteBranding;
            const effName = b?.websiteName !== undefined ? b.websiteName.trim() : (prev.websiteName || '');
            const effLogo = b?.websiteLogo !== undefined ? b.websiteLogo.trim() : (prev.websiteLogo || '');
            const effFavicon = b?.websiteFavicon !== undefined ? (b.websiteFavicon.trim() || effLogo) : (prev.websiteFavicon || effLogo);
            const effBadge = b?.websiteBadgeText !== undefined && b?.websiteBadgeText !== null ? b.websiteBadgeText : (prev.websiteBadgeText ?? '');
            const effBadgeBg = b?.websiteBadgeBg || prev.websiteBadgeBg || 'fintech-gradient-primary';
            const effTagline = b?.websiteTagline !== undefined && b?.websiteTagline !== null ? b.websiteTagline : (prev.websiteTagline ?? '');
            const effSuppLoc = b?.websiteSupportLocation !== undefined && b?.websiteSupportLocation !== null ? b.websiteSupportLocation : (prev.websiteSupportLocation ?? '');
            const effSuppPhone = b?.websiteSupportPhone !== undefined && b?.websiteSupportPhone !== null ? b.websiteSupportPhone : (prev.websiteSupportPhone ?? '');
            const effSuppEmail = b?.websiteSupportEmail !== undefined && b?.websiteSupportEmail !== null ? b.websiteSupportEmail : (prev.websiteSupportEmail ?? '');

            return {
              ...prev,
              googleDriveEnabled: driveEnabled,
              googleDriveSettings: {
                ...(prev.googleDriveSettings || {}),
                ...(json.googleDriveSettings || {}),
                enabled: driveEnabled,
              },
              smtpSettings: json.smtpSettings || prev.smtpSettings,
              allowNewRegistrations: json.allowNewRegistrations !== undefined ? Boolean(json.allowNewRegistrations) : (prev.allowNewRegistrations !== false),
              maintenanceMode: json.maintenanceMode,
              betaTestingEnabled: Boolean(json.betaTestingEnabled),
              websiteName: effName,
              websiteLogo: effLogo,
              websiteFavicon: effFavicon,
              websiteBadgeText: effBadge,
              websiteBadgeBg: effBadgeBg,
              websiteTagline: effTagline,
              websiteSupportLocation: effSuppLoc,
              websiteSupportPhone: effSuppPhone,
              websiteSupportEmail: effSuppEmail,
            };
          });
        }
      } catch (err) {
        // Silently skip if network error
      }
    };

    fetchGlobalSystemConfig();
    const interval = setInterval(() => {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
        fetchGlobalSystemConfig();
      }
    }, 300000); // 5 minutes background check instead of 25 seconds
    return () => clearInterval(interval);
  }, [mounted]);

  const toggleDarkMode = () => {
    const nextMode = !darkMode;
    setDarkMode(nextMode);
    if (typeof document !== 'undefined') {
      if (nextMode) document.documentElement.classList.add('dark');
      else document.documentElement.classList.remove('dark');
      try {
        localStorage.setItem('skp_theme', nextMode ? 'dark' : 'light');
        document.cookie = `skp_theme=${nextMode ? 'dark' : 'light'}; Path=/; Max-Age=31536000; SameSite=Lax;`;
      } catch {}
    }
    const updated = {
      ...settings,
      darkMode: nextMode,
      paymentSettings: {
        ...(settings.paymentSettings || {}),
        darkMode: nextMode,
      },
    };
    setSettingsState(updated);
    StorageService.updateSettings(updated);
    syncWithDatabase();
  };

  const setProfile = (p: UserProfile, options?: { silent?: boolean }) => {
    if (p.language) setActiveLanguage(p.language);
    if (p.currency) setActiveCurrency(p.currency);
    setProfileState(p);
    StorageService.updateProfile(p);
    if (p.businessName !== undefined) {
      setSettingsState(prev => ({ ...prev, businessName: p.businessName.trim() }));
    }
    if (p.avatarUrl !== undefined) {
      setSettingsState(prev => ({ ...prev, businessLogo: p.avatarUrl }));
      if (p.avatarUrl) {
        try { localStorage.setItem('khatapro_business_logo', p.avatarUrl); } catch {}
      } else {
        try { localStorage.removeItem('khatapro_business_logo'); } catch {}
      }
    }
    if (p.phone !== undefined || p.email !== undefined || p.businessAddress !== undefined || p.businessGst !== undefined) {
      setSettingsState(prev => ({
        ...prev,
        businessPhone: p.phone !== undefined ? p.phone : prev.businessPhone,
        businessEmail: p.email !== undefined ? p.email : prev.businessEmail,
        businessAddress: p.businessAddress !== undefined ? p.businessAddress : prev.businessAddress,
        paymentSettings: {
          ...(prev.paymentSettings || {}),
          businessGst: p.businessGst !== undefined ? p.businessGst : prev.paymentSettings?.businessGst,
        },
      }));
    }
    if (currentUser) {
      const updatedUser = { ...currentUser, ...p };
      setCurrentUserState(updatedUser);
      StorageService.setCurrentUser(updatedUser);
    }
    syncWithDatabase();
  };

  const updateSettings = (newSettings: Partial<SystemSettings>, options?: { silent?: boolean }) => {
    const merged = StorageService.updateSettings(newSettings);
    setSettingsState(merged);

    if (newSettings.darkMode !== undefined) {
      const isDark = Boolean(newSettings.darkMode);
      setDarkMode(isDark);
      if (typeof document !== 'undefined') {
        if (isDark) document.documentElement.classList.add('dark');
        else document.documentElement.classList.remove('dark');
        try {
          localStorage.setItem('skp_theme', isDark ? 'dark' : 'light');
          document.cookie = `skp_theme=${isDark ? 'dark' : 'light'}; Path=/; Max-Age=31536000; SameSite=Lax;`;
        } catch {}
      }
    }

    // If Maintenance Mode, Beta Testing, or Website Branding was modified, broadcast immediately to Global System Config
    const hasBrandingUpdates = 
      newSettings.websiteName !== undefined ||
      newSettings.websiteLogo !== undefined ||
      newSettings.websiteFavicon !== undefined ||
      newSettings.websiteBadgeText !== undefined ||
      newSettings.websiteBadgeBg !== undefined ||
      newSettings.websiteTagline !== undefined ||
      newSettings.websiteSupportLocation !== undefined ||
      newSettings.websiteSupportPhone !== undefined ||
      newSettings.websiteSupportEmail !== undefined;

    if (hasBrandingUpdates || newSettings.maintenanceMode !== undefined || newSettings.betaTestingEnabled !== undefined || newSettings.googleDriveSettings !== undefined || (newSettings as any).googleDriveEnabled !== undefined || newSettings.smtpSettings !== undefined || newSettings.allowNewRegistrations !== undefined) {
      if (typeof window !== 'undefined') {
        const brandPayload = {
          websiteName: merged.websiteName || '',
          websiteLogo: merged.websiteLogo || '',
          websiteFavicon: merged.websiteFavicon || '',
          websiteBadgeText: merged.websiteBadgeText !== undefined ? merged.websiteBadgeText : '',
          websiteBadgeBg: merged.websiteBadgeBg || 'fintech-gradient-primary',
          websiteTagline: merged.websiteTagline || '',
          websiteSupportLocation: merged.websiteSupportLocation || '',
          websiteSupportPhone: merged.websiteSupportPhone || '',
          websiteSupportEmail: merged.websiteSupportEmail || '',
        };
        const isDriveActive = merged.googleDriveSettings?.enabled !== undefined 
          ? Boolean(merged.googleDriveSettings.enabled) 
          : ((merged as any).googleDriveEnabled !== undefined ? Boolean((merged as any).googleDriveEnabled) : true);

        const globalPayload: any = {
          maintenanceMode: merged.maintenanceMode,
          betaTestingEnabled: Boolean(merged.betaTestingEnabled),
          googleDriveEnabled: isDriveActive,
          googleDriveSettings: merged.googleDriveSettings ? {
            ...merged.googleDriveSettings,
            enabled: isDriveActive,
          } : { enabled: isDriveActive },
          smtpSettings: merged.smtpSettings,
          allowNewRegistrations: merged.allowNewRegistrations !== undefined ? Boolean(merged.allowNewRegistrations) : true,
        };
        if (hasBrandingUpdates) {
          globalPayload.websiteBranding = brandPayload;
        }
        localStorage.setItem('skp_global_system_config', JSON.stringify({
          ...globalPayload,
          websiteBranding: brandPayload,
        }));
        fetch('/api/system/config', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(globalPayload),
        }).catch(e => console.warn('Global config broadcast error:', e));
      }
    }

    if (merged.businessName && merged.businessName.trim()) {
      setProfileState(prev => ({ ...prev, businessName: merged.businessName.trim() }));
      if (currentUser) {
        const updatedUser = { ...currentUser, businessName: merged.businessName.trim() };
        setCurrentUserState(updatedUser);
      }
    }

    if (merged.businessLogo !== undefined) {
      setProfileState(prev => ({ ...prev, avatarUrl: merged.businessLogo }));
      if (merged.businessLogo) {
        try { localStorage.setItem('khatapro_business_logo', merged.businessLogo); } catch {}
      } else {
        try { localStorage.removeItem('khatapro_business_logo'); } catch {}
      }
      if (currentUser) {
        const updatedUser = { ...currentUser, avatarUrl: merged.businessLogo };
        setCurrentUserState(updatedUser);
        StorageService.setCurrentUser(updatedUser);
      }
    }

    syncWithDatabase();
  };

  // Dedicated Save Default UPI & QR
  const saveDefaultUpiAndQr = (data: { upiId: string; payeeName: string; customQrUrl?: string }) => {
    const updatedPaymentSettings = StorageService.saveDefaultUpiAndQr({
      upiId: data.upiId.trim(),
      payeeName: data.payeeName.trim(),
      customQrUrl: data.customQrUrl,
      isDefaultQrSaved: true,
    });
    setSettingsState(prev => ({
      ...prev,
      paymentSettings: updatedPaymentSettings,
    }));
    syncWithDatabase();
  };

  const saveCustomer = (cust: Customer) => {
    const updated = StorageService.saveCustomer(cust);
    setCustomers(updated);
    syncWithDatabase();
  };

  const deleteCustomer = (id: string) => {
    const updated = StorageService.deleteCustomer(id);
    setCustomers(updated);
    syncWithDatabase();
  };

  const restoreCustomer = (id: string) => {
    const updated = StorageService.restoreCustomer(id);
    setCustomers(updated);
    syncWithDatabase();
  };

  const hardDeleteCustomer = async (id: string) => {
    const cd = StorageService.getCustomerDriveData(id);
    if (cd && Array.isArray(cd.files) && cd.files.length > 0) {
      deleteFromDriveFiles({
        fileIds: cd.files.map((f: any) => f.driveFileId).filter(Boolean),
        fileNames: cd.files.map((f: any) => f.name).filter(Boolean),
      });
    }

    // If it's a peer customer or matched customer, record in deletedPeerIds so it never resurrects
    const targetCust = StorageService.getCustomers().find(c => c.id === id);
    let peerUserId = id.startsWith('peer_cust_') ? id.replace('peer_cust_', '') : null;

    if (!peerUserId && targetCust?.phone) {
      try {
        const cleanP = targetCust.phone.replace(/\D/g, '');
        if (cleanP.length >= 10) {
          const res = await fetch(`/api/users/lookup?phone=${encodeURIComponent(cleanP)}&currentUserId=${encodeURIComponent(currentUser?.id || '')}`);
          const lData = await res.json();
          if (lData?.found && lData?.merchant?.id) {
            peerUserId = lData.merchant.id;
          }
        }
      } catch {}
    }

    if (peerUserId) {
      const curSettings = StorageService.getSettings();
      const curPay = curSettings.paymentSettings || {};
      const deletedPeerIds = Array.isArray(curPay.deletedPeerIds) ? [...curPay.deletedPeerIds] : [];
      if (!deletedPeerIds.includes(peerUserId)) {
        deletedPeerIds.push(peerUserId);
        updateSettings({
          paymentSettings: {
            ...curPay,
            deletedPeerIds,
          },
        });
      }
    }

    const updated = StorageService.hardDeleteCustomer(id);
    setCustomers(updated);
    setTransactions(StorageService.getTransactions());
    await syncWithDatabase();
  };

  const addTransaction = (txn: Transaction) => {
    const updatedTxns = StorageService.addTransaction(txn);
    setTransactions(updatedTxns);
    setCustomers(StorageService.getCustomers()); // balance changed

    // Auto-remove Schedule Payment Reminder if payment received or customer is settled
    const txnType = txn.type as string;
    const isPaymentReceived = txnType === 'debit' || txnType === 'collection' || txnType === 'payment' || txnType === 'income' || txnType === 'got';
    const isInvoiceCreationTxn = Boolean(txn.id?.startsWith('txn_inv_') || txn.category === 'Sales Invoice' || txnType === 'credit');

    if (isPaymentReceived && !isInvoiceCreationTxn) {
      const curCust = StorageService.getCustomers().find(c => c.id === txn.customerId);
      const isSettled = curCust ? (curCust.outstandingBalance ?? 0) <= 0 : false;
      const allReminders = StorageService.getReminders();
      const remindersToKeep = allReminders.filter(r => {
        if (txn.customerId && r.customerId === txn.customerId) {
          if (isSettled) return false;
          if (r.amount === txn.amount || r.transactionId === txn.id) return false;
        }
        if (txn.referenceNo && (r.note?.includes(txn.referenceNo) || r.messageTemplate?.includes(txn.referenceNo) || r.id.includes(txn.referenceNo))) {
          return false;
        }
        return true;
      });

      if (remindersToKeep.length !== allReminders.length) {
        StorageService.setReminders(remindersToKeep);
        setReminders(remindersToKeep);
      }

      // If this transaction pays off a pending invoice, mark invoice as paid
      if (txn.referenceNo || txn.customerId) {
        const allInvs = StorageService.getInvoices();
        const matchingInv = allInvs.find(i =>
          (txn.referenceNo && (i.invoiceNumber === txn.referenceNo || i.id === txn.referenceNo)) ||
          (i.customerId === txn.customerId && i.total === txn.amount && !isInvoicePaid(i))
        );
        if (matchingInv && !isInvoicePaid(matchingInv)) {
          StorageService.saveInvoice({
            ...matchingInv,
            status: 'paid',
            paidAmount: matchingInv.total,
            paymentDate: txn.date || new Date().toISOString().split('T')[0],
          });
          setInvoices(StorageService.getInvoices());
        }
      }
    }

    syncWithDatabase(undefined, ['transactions', 'customers', 'reminders', 'invoices']);

    if (txn.groupId) {
      broadcastToGroupMembers(txn.groupId, 'group_transaction_added');
      fetch('/api/groups', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          transaction: txn,
          userId: currentUser?.id,
        }),
      }).catch(e => console.warn('Could not sync group transaction:', e));
    }

    if (txn.type === 'collection' || txn.type === 'credit' || txn.type === 'income') {
      playPaymentNotificationSound();
      addToast(
        '💰 Payment Received!',
        `₹${txn.amount.toLocaleString('en-IN')} received from ${txn.customerName || 'Customer'}. Click to view details.`,
        'success',
        txn
      );
    }
  };

  const notifyPeerMutation = (
    action: 'edit' | 'delete' | 'hard_delete',
    txn: Transaction,
    oldAmount?: number
  ) => {
    if (!currentUser?.id) return;
    const cust = StorageService.getCustomers().find((c) => c.id === txn.customerId);
    const isPeer =
      txn.id.startsWith('peer_txn_') ||
      (Array.isArray(txn.tags) && txn.tags.includes('__p2p_peer')) ||
      cust?.category === 'Merchant' ||
      cust?.id.startsWith('peer_cust_');
    if (!isPeer) return;

    const actorName = currentUser?.businessName || currentUser?.name || profile?.name || 'Merchant';
    fetch('/api/users/p2p-mutate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        currentUserId: currentUser.id,
        action,
        transaction: txn,
        oldAmount,
        customerPhone: cust?.phone || txn.customerPhone || txn.peerPhone,
        customerEmail: cust?.email || '',
        actorName,
      }),
    }).catch(() => {});
  };

  const updateTransaction = (txn: Transaction) => {
    const prevTxn = StorageService.getTransactions().find(t => t.id === txn.id);
    const oldAmount = prevTxn ? Number(prevTxn.amount) : Number(txn.amount);
    const updatedTxns = StorageService.updateTransaction(txn);
    setTransactions(updatedTxns);
    setCustomers(StorageService.getCustomers()); // balance updated

    if (txn.groupId) {
      broadcastToGroupMembers(txn.groupId, 'group_transaction_updated');
      fetch('/api/groups', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          transaction: txn,
          userId: currentUser?.id,
        }),
      }).catch(e => console.warn('Could not sync group transaction update:', e));
    } else {
      notifyPeerMutation('edit', txn, oldAmount);
    }

    syncWithDatabase(undefined, ['transactions', 'customers']);
  };

  const deleteTransaction = (id: string) => {
    const existing = StorageService.getTransactions().find(t => t.id === id);
    if (!existing) return;

    const actorName = currentUser?.businessName || currentUser?.name || profile?.name || 'User';

    if (existing.groupId) {
      broadcastToGroupMembers(existing.groupId, 'group_transaction_deleted');
      fetch('/api/groups', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          transaction: {
            ...existing,
            status: 'deleted',
            isDeleted: true,
            deletedAt: new Date().toISOString(),
            deletedBy: actorName,
            updatedAt: new Date().toISOString(),
          },
          userId: currentUser?.id,
        }),
      }).catch(e => console.warn('Could not sync group transaction soft-delete:', e));
    } else {
      notifyPeerMutation('delete', existing, Number(existing.amount));
    }

    const updatedTxns = StorageService.deleteTransaction(id, actorName);
    setTransactions(updatedTxns);
    setCustomers(StorageService.getCustomers()); // balance updated to exclude deleted txn
    syncWithDatabase(undefined, ['transactions', 'customers']);
  };

  const restoreTransaction = (id: string) => {
    const existing = StorageService.getTransactions().find(t => t.id === id);
    if (!existing) return;

    if (existing.groupId) {
      broadcastToGroupMembers(existing.groupId, 'group_transaction_restored');
      fetch('/api/groups', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          transaction: {
            ...existing,
            status: 'completed',
            isDeleted: false,
            deletedAt: undefined,
            deletedBy: undefined,
          },
          userId: currentUser?.id,
        }),
      }).catch(e => console.warn('Could not sync group transaction restore:', e));
    }

    const updatedTxns = StorageService.restoreTransaction(id);
    setTransactions(updatedTxns);
    setCustomers(StorageService.getCustomers()); // balance updated to re-include txn
    syncWithDatabase(undefined, ['transactions', 'customers']);
  };

  const hardDeleteTransaction = async (id: string) => {
    const existing = StorageService.getTransactions().find(t => t.id === id);
    if (existing && !existing.groupId) {
      notifyPeerMutation('hard_delete', existing, Number(existing.amount));
    }
    if (existing && Array.isArray(existing.attachments) && existing.attachments.length > 0) {
      const fileNames: string[] = [];
      const fileIds: string[] = [];
      existing.attachments.forEach(att => {
        try {
          const parsed = JSON.parse(att);
          if (parsed.driveFileId) fileIds.push(parsed.driveFileId);
          if (parsed.name) fileNames.push(parsed.name);
        } catch {
          if (att) fileNames.push(att);
        }
      });
      if (fileIds.length > 0 || fileNames.length > 0) {
        deleteFromDriveFiles({ fileIds, fileNames });
      }
    }

    if (existing?.groupId) {
      broadcastToGroupMembers(existing.groupId, 'group_transaction_removed');
      fetch('/api/groups', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          deleteTransactionId: id,
          userId: currentUser?.id,
        }),
      }).catch(e => console.warn('Could not delete group transaction:', e));
    }

    const updatedTxns = StorageService.hardDeleteTransaction(id);
    setTransactions(updatedTxns);
    setCustomers(StorageService.getCustomers());
    await syncWithDatabase(undefined, ['transactions', 'customers']);
  };

  const updateTransactionAttachments = (transactionId: string, attachments: string[]) => {
    const existing = StorageService.getTransactions().find(t => t.id === transactionId);
    if (existing && Array.isArray(existing.attachments)) {
      const remainingIds = new Set<string>();
      attachments.forEach(a => {
        try {
          const p = JSON.parse(a);
          if (p.id) remainingIds.add(p.id);
          if (p.driveFileId) remainingIds.add(p.driveFileId);
          if (p.name) remainingIds.add(p.name);
        } catch {
          remainingIds.add(a);
        }
      });

      const fileIdsToDelete: string[] = [];
      const fileNamesToDelete: string[] = [];

      existing.attachments.forEach(oldAtt => {
        try {
          const oldParsed = JSON.parse(oldAtt);
          const isKept = (oldParsed.id && remainingIds.has(oldParsed.id)) ||
                         (oldParsed.driveFileId && remainingIds.has(oldParsed.driveFileId)) ||
                         (oldParsed.name && remainingIds.has(oldParsed.name));
          if (!isKept) {
            if (oldParsed.driveFileId) fileIdsToDelete.push(oldParsed.driveFileId);
            if (oldParsed.name) fileNamesToDelete.push(oldParsed.name);
          }
        } catch {
          if (!remainingIds.has(oldAtt)) {
            fileNamesToDelete.push(oldAtt);
          }
        }
      });

      if (fileIdsToDelete.length > 0 || fileNamesToDelete.length > 0) {
        deleteFromDriveFiles({ fileIds: fileIdsToDelete, fileNames: fileNamesToDelete });
      }
    }

    const updatedTxns = StorageService.updateTransactionAttachments(transactionId, attachments);
    setTransactions(updatedTxns);
    syncWithDatabase(undefined, ['transactions']);
  };

  const saveInvoice = (inv: Invoice) => {
    const updated = StorageService.saveInvoice(inv);
    setInvoices(updated);
    setProducts(StorageService.getProducts());

    if (isInvoicePaid(inv)) {
      const allReminders = StorageService.getReminders();
      const linkedReminders = allReminders.filter(
        r =>
          r.id === `rem_inv_${inv.id}` ||
          r.id === `rem_inv_${inv.invoiceNumber}` ||
          (inv.invoiceNumber && (r.note?.includes(inv.invoiceNumber) || r.messageTemplate?.includes(inv.invoiceNumber))) ||
          (r.customerId === inv.customerId && r.amount === inv.total && r.dueDate === inv.dueDate)
      );
      if (linkedReminders.length > 0) {
        linkedReminders.forEach(rem => StorageService.deleteReminder(rem.id));
        setReminders(StorageService.getReminders());
      }
    }

    syncWithDatabase(undefined, ['invoices', 'products', 'reminders']);
  };

  const deleteInvoice = (id: string) => {
    const existing = StorageService.getInvoices().find(i => i.id === id);
    if (existing) {
      const fileNames: string[] = [];
      if (existing.receiptName) fileNames.push(existing.receiptName);
      (existing.statusHistory || []).forEach(h => {
        if (h.receiptName) fileNames.push(h.receiptName);
      });
      if (fileNames.length > 0) {
        deleteFromDriveFiles({ fileNames });
      }

      // Clean up linked ledger transaction in Khatabook if any
      const matchingTxn = StorageService.getTransactions().find(
        t => t.id === `txn_inv_${id}` || (existing.invoiceNumber && t.referenceNo === existing.invoiceNumber)
      );
      if (matchingTxn) {
        StorageService.hardDeleteTransaction(matchingTxn.id);
        setTransactions(StorageService.getTransactions());
        setCustomers(StorageService.getCustomers());
      }

      // Clean up linked payment reminders
      const allReminders = StorageService.getReminders();
      const linkedReminders = allReminders.filter(
        r =>
          r.id === `rem_inv_${id}` ||
          (existing.invoiceNumber && (r.note?.includes(existing.invoiceNumber) || r.messageTemplate?.includes(existing.invoiceNumber)))
      );
      if (linkedReminders.length > 0) {
        linkedReminders.forEach(rem => StorageService.deleteReminder(rem.id));
        setReminders(StorageService.getReminders());
      }
    }
    const updated = StorageService.deleteInvoice(id);
    setInvoices(updated);
    setProducts(StorageService.getProducts());
    syncWithDatabase(undefined, ['invoices', 'products', 'transactions', 'customers', 'reminders']);
  };

  const saveProduct = (prod: Product) => {
    const updated = StorageService.saveProduct(prod);
    setProducts(updated);
    syncWithDatabase(undefined, ['products']);
  };

  const saveProductsBatch = (prods: Product[]) => {
    const updated = StorageService.saveProductsBatch(prods);
    setProducts(updated);
    syncWithDatabase(undefined, ['products']);
  };

  const deleteProduct = (id: string) => {
    const updated = StorageService.deleteProduct(id);
    setProducts(updated);
    syncWithDatabase(undefined, ['products']);
  };

  const adjustStock = (productId: string, delta: number) => {
    const updated = StorageService.adjustStock(productId, delta);
    setProducts(updated);
    syncWithDatabase(undefined, ['products']);
  };

  const addExpense = (exp: Expense) => {
    const updated = StorageService.addExpense(exp);
    setExpenses(updated);
    syncWithDatabase(undefined, ['expenses']);
  };

  const updateExpense = (exp: Expense) => {
    const updated = StorageService.saveExpense(exp);
    setExpenses(updated);
    syncWithDatabase(undefined, ['expenses']);
  };

  const deleteExpense = (id: string) => {
    const existing = StorageService.getExpenses().find(e => e.id === id);
    if (existing && existing.title) {
      deleteFromDriveFiles({ fileName: existing.title });
    }
    const updated = StorageService.deleteExpense(id);
    setExpenses(updated);
    syncWithDatabase(undefined, ['expenses']);
  };

  const saveSavingsGoal = (goal: SavingsGoal) => {
    const updated = StorageService.saveSavingsGoal(goal);
    setSavingsGoals(updated);
    syncWithDatabase(undefined, ['savingsGoals']);
  };

  const deleteSavingsGoal = (id: string) => {
    const existing = StorageService.getSavingsGoals().find(s => s.id === id);
    if (existing) {
      const fileNames: string[] = [];
      if (existing.documentName) fileNames.push(existing.documentName);
      (existing.deposits || []).forEach(d => {
        if (d.receiptName) fileNames.push(d.receiptName);
      });
      if (fileNames.length > 0) {
        deleteFromDriveFiles({ fileNames });
      }
    }
    const updated = StorageService.deleteSavingsGoal(id);
    setSavingsGoals(updated);
    syncWithDatabase(undefined, ['savingsGoals']);
  };

  const saveReminder = (rem: PaymentReminder, _silent = false) => {
    const updated = StorageService.saveReminder(rem);
    setReminders(updated);
    syncWithDatabase(undefined, ['reminders']);
  };

  const deleteReminder = (id: string, _silent = false) => {
    const updated = StorageService.deleteReminder(id);
    setReminders(updated);
    syncWithDatabase(undefined, ['reminders']);
  };

  const addDocument = (doc: DocumentItem) => {
    const updated = StorageService.addDocument(doc);
    setDocuments(updated);
    syncWithDatabase(undefined, ['documents']);
  };

  const deleteDocument = (id: string) => {
    const existing = StorageService.getDocuments().find(d => d.id === id);
    if (existing && existing.title) {
      deleteFromDriveFiles({ fileName: existing.title });
    }
    const updated = StorageService.deleteDocument(id);
    setDocuments(updated);
    syncWithDatabase(undefined, ['documents']);
  };

  const saveNote = (note: NoteItem) => {
    const updated = StorageService.saveNote(note);
    setNotes(updated);
    const linkedRemId = `note_rem_${note.id}`;
    if (note.reminderDate) {
      const noteRem: PaymentReminder = {
        id: linkedRemId,
        customerId: 'notes_tasks_module',
        customerName: `📌 Note: ${note.title}`,
        customerPhone: '',
        amount: 0,
        dueDate: note.reminderDate,
        reminderType: 'custom',
        channels: ['sms'],
        status: 'pending',
        messageTemplate: note.description,
        note: `Note Reminder (${note.reminderTime || 'All Day'})`,
        createdAt: new Date().toISOString(),
      };
      saveReminder(noteRem, true);
    } else {
      if (StorageService.getReminders().some(r => r.id === linkedRemId)) {
        deleteReminder(linkedRemId, true);
      }
    }
    syncWithDatabase(undefined, ['notes', 'reminders']);
  };

  const deleteNote = (id: string) => {
    const updated = StorageService.deleteNote(id);
    setNotes(updated);
    const linkedRemId = `note_rem_${id}`;
    if (StorageService.getReminders().some(r => r.id === linkedRemId)) {
      deleteReminder(linkedRemId, true);
    }
    syncWithDatabase(undefined, ['notes', 'reminders']);
  };

  const saveTask = (task: TaskItem) => {
    const updated = StorageService.saveTask(task);
    setTasks(updated);
    const linkedRemId = `task_rem_${task.id}`;
    if (task.reminderDate) {
      const taskRem: PaymentReminder = {
        id: linkedRemId,
        customerId: 'notes_tasks_module',
        customerName: `📋 Task: ${task.title}`,
        customerPhone: '',
        amount: 0,
        dueDate: task.reminderDate,
        reminderType: 'custom',
        channels: ['sms'],
        status: task.isCompleted ? 'sent' : 'pending',
        messageTemplate: task.description || task.title,
        note: `Task Priority: ${task.priority.toUpperCase()}${task.reminderTime ? ` • Time: ${task.reminderTime}` : ''}`,
        createdAt: new Date().toISOString(),
      };
      saveReminder(taskRem, true);
    } else {
      if (StorageService.getReminders().some(r => r.id === linkedRemId)) {
        deleteReminder(linkedRemId, true);
      }
    }
    syncWithDatabase(undefined, ['tasks', 'reminders']);
  };

  const toggleTask = (id: string) => {
    const updated = StorageService.toggleTask(id);
    setTasks(updated);
    const target = updated.find(t => t.id === id);
    const linkedRem = StorageService.getReminders().find(r => r.id === `task_rem_${id}`);
    if (linkedRem) {
      saveReminder({
        ...linkedRem,
        status: target?.isCompleted ? 'sent' : 'pending',
        sentAt: target?.isCompleted ? new Date().toISOString() : undefined,
      }, true);
    }
    syncWithDatabase(undefined, ['tasks', 'reminders']);
  };

  const deleteTask = (id: string) => {
    const updated = StorageService.deleteTask(id);
    setTasks(updated);
    const linkedRemId = `task_rem_${id}`;
    if (reminders.some(r => r.id === linkedRemId)) {
      deleteReminder(linkedRemId);
    }
    syncWithDatabase(undefined, ['tasks', 'reminders']);
  };

  const savePassword = (item: PasswordItem) => {
    const updated = StorageService.savePassword(item);
    setPasswords(updated);
    syncWithDatabase(undefined, ['passwords']);
  };

  const deletePassword = (id: string) => {
    const updated = StorageService.deletePassword(id);
    setPasswords(updated);
    syncWithDatabase(undefined, ['passwords']);
  };

  const saveAuthenticator = (item: AuthenticatorItem) => {
    const updated = StorageService.saveAuthenticator(item);
    setAuthenticators(updated);
    syncWithDatabase(undefined, ['authenticators']);
  };

  const deleteAuthenticator = (id: string) => {
    const updated = StorageService.deleteAuthenticator(id);
    setAuthenticators(updated);
    syncWithDatabase(undefined, ['authenticators']);
  };

  const openCollectModal = (data: {
    customerId?: string;
    customerName?: string;
    customerPhone?: string;
    amount?: number;
    note?: string;
  } = {}) => {
    setCollectModalData(data);
    setIsCollectModalOpen(true);
  };

  const closeCollectModal = () => {
    setIsCollectModalOpen(false);
    setCollectModalData({});
  };

  const saveGroup = (group: KhataGroup) => {
    StorageService.saveGroup(group);
    setGroups(StorageService.getGroups());
    syncWithDatabase();
    if (group.id) {
      broadcastToGroupMembers(group.id, 'group_details_updated');
    }
    if (currentUser?.id) {
      fetch('/api/groups', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          group,
          userId: currentUser.id,
        }),
      }).catch(e => console.warn('Could not sync group to cloud:', e));
    }
  };

  const deleteGroup = (id: string) => {
    broadcastToGroupMembers(id, 'group_deleted');
    StorageService.deleteGroup(id);
    setGroups(StorageService.getGroups());
    syncWithDatabase();
    if (currentUser?.id) {
      fetch(`/api/groups?id=${id}&creatorUserId=${currentUser.id}`, {
        method: 'DELETE',
      }).catch(e => console.warn('Could not delete group from cloud:', e));
    }
  };

  const addGroupNotification = (notif: KhataGroupNotification) => {
    const currentUserId = currentUser?.id;
    // The user who performed the action should NOT receive their own notification
    if (!currentUserId || (notif.actorUserId !== currentUserId && notif.details?.actorUserId !== currentUserId)) {
      StorageService.addGroupNotification(notif);
      setGroupNotifications(StorageService.getGroupNotifications());
    }
    syncWithDatabase();
    if (notif.groupId) {
      broadcastToGroupMembers(notif.groupId, 'group_notification_added');
    }
    if (currentUserId) {
      fetch('/api/groups', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          notification: notif,
          userId: currentUserId,
        }),
      }).catch(e => console.warn('Could not sync notification to cloud:', e));
    }
  };

  const dismissGroupNotification = (id: string) => {
    StorageService.dismissGroupNotification(id);
    setGroupNotifications(StorageService.getGroupNotifications());
  };

  const addP2PAlert = (alert: P2PTransactionAlert) => {
    StorageService.addP2PAlert(alert);
    setP2PAlerts(StorageService.getP2PAlerts());
  };

  const dismissP2PAlert = (id: string) => {
    StorageService.dismissP2PAlert(id);
    setP2PAlerts(StorageService.getP2PAlerts());
  };

  const clearAllP2PAlerts = () => {
    StorageService.clearAllP2PAlerts();
    setP2PAlerts([]);
  };

  return (
    <AppContext.Provider
      value={{
        profile,
        setProfile,
        customers,
        transactions,
        products,
        invoices,
        expenses,
        savingsGoals,
        reminders,
        documents,
        notes,
        tasks,
        passwords,
        authenticators,
        groups,
        saveGroup,
        deleteGroup,
        groupNotifications,
        addGroupNotification,
        dismissGroupNotification,
        p2pAlerts,
        addP2PAlert,
        dismissP2PAlert,
        clearAllP2PAlerts,
        settings,
        darkMode,
        activeRole,
        setActiveRole,
        toggleDarkMode,
        saveCustomer,
        deleteCustomer,
        restoreCustomer,
        hardDeleteCustomer,
        addTransaction,
        updateTransaction,
        deleteTransaction,
        restoreTransaction,
        hardDeleteTransaction,
        updateTransactionAttachments,
        saveInvoice,
        deleteInvoice,
        saveProduct,
        saveProductsBatch,
        deleteProduct,
        adjustStock,
        addExpense,
        updateExpense,
        saveExpense: updateExpense,
        deleteExpense,
        saveSavingsGoal,
        deleteSavingsGoal,
        saveReminder,
        deleteReminder,
        addDocument,
        deleteDocument,
        saveNote,
        deleteNote,
        saveTask,
        toggleTask,
        deleteTask,
        savePassword,
        deletePassword,
        saveAuthenticator,
        deleteAuthenticator,
        updateSettings,
        saveDefaultUpiAndQr,
        isCollectModalOpen,
        collectModalData,
        openCollectModal,
        closeCollectModal,
        toasts,
        addToast,
        removeToast,
        activePaymentDetail,
        openPaymentDetail,
        closePaymentDetail,
        playPaymentNotificationSound,
        currentUser,
        isAuthModalOpen,
        openAuthModal,
        closeAuthModal,
        login,
        register,
        applyAuthenticatedUser,
        logout,
        activeDevicesCount,
        refreshActiveDevicesCount,
        cloudSyncStatus,
        isOnline,
        syncProgress,
        syncPhase,
        hasPendingOfflineSync,
        lastSyncTime,
        syncWithDatabase,
        manualSync,
        loadUserDataFromCloud,
        refreshData,
        isMounted: mounted,
        activeLanguage,
        activeCurrency,
        changeLanguage,
        changeCurrency,
        t,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
}
