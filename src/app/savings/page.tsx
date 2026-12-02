'use client';

import React, { useState, useRef, useMemo, useEffect } from 'react';
import { useApp } from '@/context/AppContext';
import { formatINR, formatDate } from '@/lib/utils';
import { getActiveCurrency, t } from '@/lib/i18n';
import { convertCurrency, getExcelNumFmt, formatMoney } from '@/lib/currencyService';
import { SavingsGoal, SavingsDeposit } from '@/types';
import { uploadToDriveFiles } from '@/lib/driveUploadClient';
import {
  PiggyBank,
  Plus,
  ShieldCheck,
  Calendar,
  CheckCircle2,
  X,
  Sparkles,
  Pencil,
  Trash2,
  AlertTriangle,
  History,
  Paperclip,
  Eye,
  Download,
  FileDown,
  ChevronDown,
  Check,
  Bell,
  Clock,
  FileText,
  Upload,
  Image as ImageIcon,
  Search,
  Printer,
  FileSpreadsheet,
  Volume2,
  Flame,
  ArrowRight,
  Tags,
  Tag,
  RotateCcw,
  Loader2
} from 'lucide-react';

interface ReminderStatus {
  status: 'due' | 'upcoming' | 'paid_this_month' | 'expired';
  targetDay: number;
  dueDateThisMonth: string;
  message: string;
  daysRemaining?: number;
  depositFound?: boolean;
}

const MOTIVATIONAL_SAVINGS_QUOTES = [
  { text: 'Boond boond se sagar banta hai! Har ek rupee aapke business ki suraksha hai.', emoji: '🌱' },
  { text: 'Emergency fund aapke business ka sabse majboot shield hai. Regular save karte rahein!', emoji: '🛡️' },
  { text: 'Sapne bade hain to reserves bhi strong hone chahiye. Aaj ki bachat, kal ka sukoon!', emoji: '🎯' },
  { text: 'Financial freedom ek din me nahi aati, par roz bachti hai. Keep growing!', emoji: '📈' },
  { text: 'Cash reserve business ki oxygen hai. Healthy business ke liye funds jodein!', emoji: '💎' },
  { text: 'Mushkil waqt aane se pehle tayyari hi samajhdari hai. Target bhot kareeb hai!', emoji: '🔥' },
  { text: 'Chhoti si shuruat bada parinaam laati hai. Keep going, you are doing amazing!', emoji: '🚀' },
  { text: 'Apne business ke khud malik hain, strong reserve funds hi asli taaqat hai!', emoji: '👑' },
  { text: 'Har mahine ki regular savings aapke dhandhe ko invincible banati hai!', emoji: '🌟' },
  { text: 'Bachat darr se nahi, balki aane waale maukon ko capture karne ke liye hoti hai!', emoji: '🪙' }
];

function getGoalMotivation(goalId: string, index: number) {
  const seed = goalId.split('').reduce((acc, char) => acc + char.charCodeAt(0), index);
  return MOTIVATIONAL_SAVINGS_QUOTES[seed % MOTIVATIONAL_SAVINGS_QUOTES.length];
}

function getDaySuffix(d: number): string {
  if (d > 3 && d < 21) return 'th';
  switch (d % 10) {
    case 1: return 'st';
    case 2: return 'nd';
    case 3: return 'rd';
    default: return 'th';
  }
}

function getGoalReminderStatus(goal: SavingsGoal): ReminderStatus {
  if (!goal.deadline) {
    return { status: 'expired', targetDay: 1, dueDateThisMonth: '', message: 'No target date set' };
  }

  const now = new Date();
  const todayDay = now.getDate();
  const todayYear = now.getFullYear();
  const todayMonth = now.getMonth();

  const parts = goal.deadline.split('-');
  const deadYear = parseInt(parts[0], 10);
  const deadMonth = parseInt(parts[1], 10) - 1;
  const targetDay = parseInt(parts[2], 10) || 1;

  const deadlineDate = new Date(deadYear, deadMonth, targetDay, 23, 59, 59);

  if (now.getTime() > deadlineDate.getTime()) {
    return {
      status: 'expired',
      targetDay,
      dueDateThisMonth: '',
      message: `Target reached (${formatDate(goal.deadline)})`,
    };
  }

  const hasDepositedCurrentMonth = goal.deposits?.some((dep) => {
    if (!dep.date && !dep.createdAt) return false;
    const depDate = new Date(dep.date || dep.createdAt);
    return depDate.getFullYear() === todayYear && depDate.getMonth() === todayMonth;
  });

  const maxDaysThisMonth = new Date(todayYear, todayMonth + 1, 0).getDate();
  const effectiveDay = Math.min(targetDay, maxDaysThisMonth);
  const dueDateThisMonthObj = new Date(todayYear, todayMonth, effectiveDay);
  const dueDateThisMonthStr = dueDateThisMonthObj.toISOString().split('T')[0];

  if (hasDepositedCurrentMonth) {
    const nextMonth = (todayMonth + 1) % 12;
    const nextYear = todayMonth === 11 ? todayYear + 1 : todayYear;
    const nextMonthName = new Date(nextYear, nextMonth, 1).toLocaleString('default', { month: 'short' });
    return {
      status: 'paid_this_month',
      targetDay,
      dueDateThisMonth: dueDateThisMonthStr,
      message: `✓ Added this month • Next reminder: ${String(targetDay).padStart(2, '0')} ${nextMonthName}`,
      depositFound: true,
    };
  }

  if (todayDay >= effectiveDay) {
    return {
      status: 'due',
      targetDay,
      dueDateThisMonth: dueDateThisMonthStr,
      message: `Monthly Deposit Due (${effectiveDay}${getDaySuffix(effectiveDay)} of each month)`,
      depositFound: false,
    };
  } else {
    const daysLeft = effectiveDay - todayDay;
    return {
      status: 'upcoming',
      targetDay,
      dueDateThisMonth: dueDateThisMonthStr,
      daysRemaining: daysLeft,
      message: `Next reminder on ${String(effectiveDay).padStart(2, '0')} this month (${daysLeft} ${daysLeft === 1 ? 'day' : 'days'} left)`,
      depositFound: false,
    };
  }
}

export default function SavingsPage() {
  const { savingsGoals, saveSavingsGoal, deleteSavingsGoal, addToast, settings, updateSettings, activeCurrency, activeLanguage } = useApp();

  // Dialog States
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState<SavingsGoal | null>(null);
  const [goalToDelete, setGoalToDelete] = useState<SavingsGoal | null>(null);
  const [isDepositModalOpen, setIsDepositModalOpen] = useState(false);
  const [activeGoal, setActiveGoal] = useState<SavingsGoal | null>(null);
  const [historyGoal, setHistoryGoal] = useState<SavingsGoal | null>(null);
  const [historySearchTerm, setHistorySearchTerm] = useState('');
  const [previewFile, setPreviewFile] = useState<{ url: string; name: string; type: string } | null>(null);
  const [randomAddFundQuote, setRandomAddFundQuote] = useState(MOTIVATIONAL_SAVINGS_QUOTES[0]);

  // Form State: Create/Edit Goal
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
  const [newCategoryInput, setNewCategoryInput] = useState('');

  // Export Reserve Funds State
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);
  const [exportScope, setExportScope] = useState<'all' | 'selected' | 'single'>('all');
  const [selectedGoalIds, setSelectedGoalIds] = useState<string[]>([]);
  const [singleSelectedGoalId, setSingleSelectedGoalId] = useState<string>('');
  const [isExportingSavings, setIsExportingSavings] = useState(false);

  const toggleGoalSelection = (goalId: string) => {
    setSelectedGoalIds(prev =>
      prev.includes(goalId) ? prev.filter(id => id !== goalId) : [...prev, goalId]
    );
  };

  const getGoalsToExport = (): SavingsGoal[] => {
    if (exportScope === 'single') {
      const g = savingsGoals.find(item => item.id === singleSelectedGoalId);
      return g ? [g] : (savingsGoals.length > 0 ? [savingsGoals[0]] : []);
    }
    if (exportScope === 'selected') {
      const selected = savingsGoals.filter(item => selectedGoalIds.includes(item.id));
      return selected.length > 0 ? selected : savingsGoals;
    }
    return savingsGoals;
  };

  const DEFAULT_SAVINGS_CATEGORIES = useMemo(() => [
    'Emergency Fund',
    'Business Expansion',
    'Tax Reserve',
    'Equipment',
    'Personal',
  ], []);

  const savingsCategories = useMemo(() => {
    if (settings.savingsCategories && Array.isArray(settings.savingsCategories) && settings.savingsCategories.length > 0) {
      return settings.savingsCategories;
    }
    return DEFAULT_SAVINGS_CATEGORIES;
  }, [settings.savingsCategories, DEFAULT_SAVINGS_CATEGORIES]);

  const handleAddCategory = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmed = newCategoryInput.trim();
    if (!trimmed) return;
    if (savingsCategories.some(c => c.toLowerCase() === trimmed.toLowerCase())) {
      addToast('Category Exists', `"${trimmed}" category pehle se mojood hai.`, 'info');
      return;
    }
    const updated = [...savingsCategories, trimmed];
    updateSettings({ ...settings, savingsCategories: updated });
    setNewCategoryInput('');
    setCategory(trimmed);
  };

  const handleRemoveCategory = (catToRemove: string) => {
    if (savingsCategories.length <= 1) {
      addToast('Cannot Delete', 'Kam se kam ek category hona zaroori hai.', 'warning');
      return;
    }
    const updated = savingsCategories.filter(c => c !== catToRemove);
    updateSettings({ ...settings, savingsCategories: updated });
    if (category === catToRemove) {
      setCategory(updated[0]);
    }
  };

  const handleResetCategories = () => {
    updateSettings({ ...settings, savingsCategories: DEFAULT_SAVINGS_CATEGORIES });
    setCategory(DEFAULT_SAVINGS_CATEGORIES[0]);
  };

  const [title, setTitle] = useState('');
  const [targetAmount, setTargetAmount] = useState('');
  const [currentAmount, setCurrentAmount] = useState('');
  const [category, setCategory] = useState<string>('Emergency Fund');
  const [deadline, setDeadline] = useState(
    new Date(Date.now() + 180 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]
  );
  const [notes, setNotes] = useState('');
  const [goalDocUrl, setGoalDocUrl] = useState<string | null>(null);
  const [goalDocName, setGoalDocName] = useState('');
  const [goalDocType, setGoalDocType] = useState('');
  const goalFileInputRef = useRef<HTMLInputElement>(null);

  // Form State: Add Deposit
  const [depositAmount, setDepositAmount] = useState('');
  const [depositDate, setDepositDate] = useState(new Date().toISOString().split('T')[0]);
  const [depositNote, setDepositNote] = useState('');
  const [depositReceiptUrl, setDepositReceiptUrl] = useState<string | null>(null);
  const [depositReceiptName, setDepositReceiptName] = useState('');
  const [depositReceiptType, setDepositReceiptType] = useState('');
  const depositFileInputRef = useRef<HTMLInputElement>(null);

  const totalSaved = savingsGoals.reduce((sum, g) => sum + g.currentAmount, 0);
  const totalTarget = savingsGoals.reduce((sum, g) => sum + g.targetAmount, 0);
  const overallProgress = totalTarget > 0 ? Math.round((totalSaved / totalTarget) * 100) : 0;

  // Due Goals calculation
  const dueGoals = useMemo(() => {
    return savingsGoals.filter((g) => getGoalReminderStatus(g).status === 'due');
  }, [savingsGoals]);

  // Play Reminder Chime (Rich 3-tone acoustic bell)
  const playReminderChime = () => {
    try {
      if (typeof window === 'undefined') return;
      const AudioContextClass =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioContextClass) return;
      const ctx = new AudioContextClass();
      if (ctx.state === 'suspended') ctx.resume();

      const now = ctx.currentTime;
      // Tone 1: E5 (659.25 Hz)
      const osc1 = ctx.createOscillator();
      const gain1 = ctx.createGain();
      osc1.frequency.setValueAtTime(659.25, now);
      gain1.gain.setValueAtTime(0.2, now);
      gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
      osc1.connect(gain1);
      gain1.connect(ctx.destination);
      osc1.start(now);
      osc1.stop(now + 0.25);

      // Tone 2: G#5 (830.61 Hz)
      const osc2 = ctx.createOscillator();
      const gain2 = ctx.createGain();
      osc2.frequency.setValueAtTime(830.61, now + 0.15);
      gain2.gain.setValueAtTime(0.25, now + 0.15);
      gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
      osc2.connect(gain2);
      gain2.connect(ctx.destination);
      osc2.start(now + 0.15);
      osc2.stop(now + 0.45);

      // Tone 3: B5 (987.77 Hz)
      const osc3 = ctx.createOscillator();
      const gain3 = ctx.createGain();
      osc3.frequency.setValueAtTime(987.77, now + 0.3);
      gain3.gain.setValueAtTime(0.3, now + 0.3);
      gain3.gain.exponentialRampToValueAtTime(0.0001, now + 0.75);
      osc3.connect(gain3);
      gain3.connect(ctx.destination);
      osc3.start(now + 0.3);
      osc3.stop(now + 0.75);
    } catch (err) {
      console.warn('Audio chime playback error:', err);
    }
  };

  // Process File helper (Image or PDF up to 25MB)
  const processUploadedFile = (file: File, onSuccess: (url: string, name: string, type: string) => void) => {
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
      onSuccess(result, file.name, type);
    };
    reader.readAsDataURL(file);
  };

  const handleOpenCreateModal = () => {
    setEditingGoal(null);
    setTitle('');
    setTargetAmount('');
    setCurrentAmount('');
    setCategory('Emergency Fund');
    setDeadline(new Date(Date.now() + 180 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]);
    setNotes('');
    setGoalDocUrl(null);
    setGoalDocName('');
    setGoalDocType('');
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (goal: SavingsGoal) => {
    setEditingGoal(goal);
    setTitle(goal.title);
    setTargetAmount(goal.targetAmount.toString());
    setCurrentAmount(goal.currentAmount.toString());
    setCategory(goal.category as any);
    setDeadline(goal.deadline ? goal.deadline.split('T')[0] : '');
    setNotes(goal.notes || '');
    setGoalDocUrl(goal.documentUrl || null);
    setGoalDocName(goal.documentName || '');
    setGoalDocType(goal.documentType || '');
    setIsModalOpen(true);
  };

  const [isSavingGoal, setIsSavingGoal] = useState(false);
  const [isSubmittingDeposit, setIsSubmittingDeposit] = useState(false);

  const handleSaveGoal = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSavingGoal) return;
    const tAmt = parseFloat(targetAmount);
    if (!tAmt || tAmt <= 0) {
      addToast('Invalid Target', 'Please enter a target amount.', 'error');
      return;
    }

    setIsSavingGoal(true);
    try {

    let finalDocUrl = goalDocUrl;
    if (goalDocUrl && goalDocUrl.startsWith('data:')) {
      try {
        const uploadRes = await uploadToDriveFiles(
          goalDocName || `savings_doc_${Date.now()}.pdf`,
          goalDocUrl,
          goalDocType === 'pdf' ? 'application/pdf' : 'image/jpeg',
          undefined,
          {
            category: 'Savings',
            uploadedAt: new Date().toISOString(),
          }
        );
        if (uploadRes.success && uploadRes.fileId) {
          finalDocUrl = `/api/backup/google-drive/view-file?fileId=${uploadRes.fileId}`;
        }
      } catch (err) {
        console.warn('Could not upload savings doc to drive:', err);
      }
    }

    if (editingGoal) {
      const updatedGoal: SavingsGoal = {
        ...editingGoal,
        title: title.trim(),
        targetAmount: tAmt,
        currentAmount: parseFloat(currentAmount) || 0,
        category,
        deadline,
        notes: notes.trim(),
        documentUrl: finalDocUrl || undefined,
        documentName: goalDocName || undefined,
        documentType: goalDocType || undefined,
      };

      saveSavingsGoal(updatedGoal);
    } else {
      const initialAmt = parseFloat(currentAmount) || 0;
      const initialDeposits: SavingsDeposit[] = [];
      if (initialAmt > 0) {
        initialDeposits.push({
          id: `dep_init_${Date.now()}`,
          amount: initialAmt,
          date: new Date().toISOString().split('T')[0],
          notes: 'Initial Reserve Deposit',
          createdAt: new Date().toISOString(),
        });
      }

      const newGoal: SavingsGoal = {
        id: `goal_${Date.now()}`,
        title: title.trim(),
        targetAmount: tAmt,
        currentAmount: initialAmt,
        category,
        deadline,
        notes: notes.trim(),
        documentUrl: finalDocUrl || undefined,
        documentName: goalDocName || undefined,
        documentType: goalDocType || undefined,
        deposits: initialDeposits,
        createdAt: new Date().toISOString(),
      };

      saveSavingsGoal(newGoal);
    }

    setIsModalOpen(false);
    setEditingGoal(null);
    } finally {
      setIsSavingGoal(false);
    }
  };

  const handleConfirmDelete = () => {
    if (!goalToDelete) return;
    deleteSavingsGoal(goalToDelete.id);
    if (historyGoal?.id === goalToDelete.id) {
      setHistoryGoal(null);
    }
    setGoalToDelete(null);
  };

  const handleOpenDepositModal = (goal: SavingsGoal) => {
    setActiveGoal(goal);
    setDepositAmount('');
    setDepositDate(new Date().toISOString().split('T')[0]);
    setDepositNote('');
    setDepositReceiptUrl(null);
    setDepositReceiptName('');
    setDepositReceiptType('');
    setRandomAddFundQuote(
      MOTIVATIONAL_SAVINGS_QUOTES[Math.floor(Math.random() * MOTIVATIONAL_SAVINGS_QUOTES.length)]
    );
    setIsDepositModalOpen(true);
  };

  const handleDepositSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeGoal || isSubmittingDeposit) return;
    const dep = parseFloat(depositAmount);
    if (!dep || dep <= 0) {
      addToast('Invalid Deposit', 'Enter a valid amount to add.', 'error');
      return;
    }

    setIsSubmittingDeposit(true);
    try {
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
        ...activeGoal,
        currentAmount: activeGoal.currentAmount + dep,
        deposits: [newDeposit, ...(activeGoal.deposits || [])],
      };

      await Promise.resolve(saveSavingsGoal(updated));
      if (historyGoal?.id === updated.id) {
        setHistoryGoal(updated);
      }
      setIsDepositModalOpen(false);
      setDepositAmount('');
      setDepositNote('');
      setDepositReceiptUrl(null);
      playReminderChime();
    } finally {
      setIsSubmittingDeposit(false);
    }
  };

  const handleDownloadFile = (url: string, filename: string) => {
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  // Search Filtered Deposits for History Modal
  const filteredHistoryDeposits = useMemo(() => {
    if (!historyGoal) return [];
    const all = historyGoal.deposits || [];
    if (!historySearchTerm.trim()) return all;
    const q = historySearchTerm.toLowerCase().trim();
    return all.filter((dep) => {
      const matchAmt = dep.amount.toString().includes(q) || formatINR(dep.amount).toLowerCase().includes(q);
      const matchDate = (dep.date || '').toLowerCase().includes(q) || formatDate(dep.date || dep.createdAt).toLowerCase().includes(q);
      const matchNote = (dep.notes || '').toLowerCase().includes(q);
      const matchReceipt = (dep.receiptName || '').toLowerCase().includes(q);
      return matchAmt || matchDate || matchNote || matchReceipt;
    });
  }, [historyGoal, historySearchTerm]);

  // Search suggestion tags based on existing deposits
  const historySearchSuggestions = useMemo(() => {
    if (!historyGoal || !historyGoal.deposits) return [];
    const tags = new Set<string>();
    historyGoal.deposits.forEach((dep) => {
      if (dep.notes && dep.notes.trim()) tags.add(dep.notes.trim());
      if (dep.date) tags.add(dep.date);
      if (dep.amount) tags.add(dep.amount.toString());
    });
    return Array.from(tags).slice(0, 5);
  }, [historyGoal]);

  // Helper: Ensure Image is compatible with ExcelJS (converts webp/avif/etc. to png/jpeg)
  const ensureExcelCompatibleImage = async (
    dataUrl: string
  ): Promise<{ extension: 'jpeg' | 'png' | 'gif'; base64: string } | null> => {
    if (!dataUrl || typeof dataUrl !== 'string' || !dataUrl.startsWith('data:image/')) {
      return null;
    }

    if (dataUrl.startsWith('data:image/jpeg') || dataUrl.startsWith('data:image/jpg')) {
      const parts = dataUrl.split(',');
      return parts[1] ? { extension: 'jpeg', base64: parts[1] } : null;
    }
    if (dataUrl.startsWith('data:image/png')) {
      const parts = dataUrl.split(',');
      return parts[1] ? { extension: 'png', base64: parts[1] } : null;
    }
    if (dataUrl.startsWith('data:image/gif')) {
      const parts = dataUrl.split(',');
      return parts[1] ? { extension: 'gif', base64: parts[1] } : null;
    }

    // Convert other formats (WebP, etc.) via canvas
    if (typeof window !== 'undefined' && typeof document !== 'undefined') {
      return new Promise((resolve) => {
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => {
          try {
            const canvas = document.createElement('canvas');
            canvas.width = img.naturalWidth || img.width || 800;
            canvas.height = img.naturalHeight || img.height || 600;
            const ctx = canvas.getContext('2d');
            if (ctx) {
              ctx.drawImage(img, 0, 0);
              const pngUrl = canvas.toDataURL('image/png');
              const parts = pngUrl.split(',');
              if (parts[1]) {
                resolve({ extension: 'png', base64: parts[1] });
                return;
              }
            }
            resolve(null);
          } catch {
            resolve(null);
          }
        };
        img.onerror = () => resolve(null);
        img.src = dataUrl;
      });
    }

    return null;
  };

  // Export History to Excel (.xlsx)
  const handleExportHistoryExcel = async (goal: SavingsGoal) => {
    try {
      const ExcelJSModule = await import('exceljs');
      const ExcelJS = ExcelJSModule.default || ExcelJSModule;
      const workbook = new ExcelJS.Workbook();
      workbook.creator = 'SmartKhata Pro';
      workbook.created = new Date();

      const worksheet = workbook.addWorksheet('Deposit History', {
        views: [{ showGridLines: true }],
      });

      // Columns
      worksheet.columns = [
        { key: 'sno', width: 8 },
        { key: 'date', width: 18 },
        { key: 'amount', width: 22 },
        { key: 'notes', width: 36 },
        { key: 'receipt', width: 24 },
      ];

      // Palette
      const NAVY_HEADER = '1E3A8A';
      const SUB_BLUE = '2563EB';
      const WHITE = 'FFFFFF';
      const TH_SLATE = '1E293B';
      const GREEN_TEXT = '15803D';
      const GREEN_BG = 'DCFCE7';
      const BORDER_COLOR = 'CBD5E1';

      // Title Banner
      worksheet.mergeCells('A1:E2');
      const titleCell = worksheet.getCell('A1');
      titleCell.value = 'SMARTKHATA PRO — RESERVE FUND DEPOSIT STATEMENT';
      titleCell.font = { name: 'Calibri', size: 14, bold: true, color: { argb: WHITE } };
      titleCell.alignment = { horizontal: 'center', vertical: 'middle' };
      titleCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: NAVY_HEADER } };

      // Subtitle
      worksheet.mergeCells('A3:E3');
      const subCell = worksheet.getCell('A3');
      subCell.value = `${settings.businessName || 'Business Enterprise'} • ${goal.title.toUpperCase()} (${goal.category.toUpperCase()}) • GENERATED ON ${new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}`;
      subCell.font = { name: 'Calibri', size: 9, bold: true, color: { argb: WHITE } };
      subCell.alignment = { horizontal: 'center', vertical: 'middle' };
      subCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: SUB_BLUE } };

      // Summary Stats Cards (Rows 5-8)
      const activeCurr = getActiveCurrency();
      const excelNumFmt = getExcelNumFmt(activeCurr.code);

      worksheet.mergeCells('A5:B5');
      worksheet.getCell('A5').value = 'Target Reserve Amount:';
      worksheet.getCell('A5').font = { bold: true };
      worksheet.getCell('C5').value = convertCurrency(goal.targetAmount, 'INR', activeCurr.code);
      worksheet.getCell('C5').numFmt = excelNumFmt;
      worksheet.getCell('C5').font = { bold: true, color: { argb: NAVY_HEADER } };

      worksheet.mergeCells('A6:B6');
      worksheet.getCell('A6').value = 'Current Accumulated Saved:';
      worksheet.getCell('A6').font = { bold: true };
      worksheet.getCell('C6').value = convertCurrency(goal.currentAmount, 'INR', activeCurr.code);
      worksheet.getCell('C6').numFmt = excelNumFmt;
      worksheet.getCell('C6').font = { bold: true, color: { argb: GREEN_TEXT } };

      worksheet.mergeCells('A7:B7');
      worksheet.getCell('A7').value = 'Progress Achieved:';
      worksheet.getCell('A7').font = { bold: true };
      const pct = goal.targetAmount > 0 ? Math.round((goal.currentAmount / goal.targetAmount) * 100) : 0;
      const remainingConverted = convertCurrency(Math.max(0, goal.targetAmount - goal.currentAmount), 'INR', activeCurr.code);
      worksheet.getCell('C7').value = `${pct}% Achieved (Remaining: ${activeCurr.symbol}${remainingConverted.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })})`;

      worksheet.mergeCells('A8:B8');
      worksheet.getCell('A8').value = 'Target Completion Date:';
      worksheet.getCell('A8').font = { bold: true };
      worksheet.getCell('C8').value = formatDate(goal.deadline);

      // Table Header Row 10
      const headerRow = worksheet.getRow(10);
      headerRow.values = ['S.No', 'Deposit Date', `Amount (${activeCurr.symbol})`, 'Particulars / Notes', 'Receipt Attachment'];
      headerRow.font = { name: 'Calibri', size: 11, bold: true, color: { argb: WHITE } };
      headerRow.alignment = { horizontal: 'center', vertical: 'middle' };
      headerRow.height = 24;

      ['A', 'B', 'C', 'D', 'E'].forEach((col) => {
        worksheet.getCell(`${col}10`).fill = {
          type: 'pattern',
          pattern: 'solid',
          fgColor: { argb: TH_SLATE },
        };
      });

      // Data Rows Setup
      const deposits = goal.deposits || [];
      const attachedDeposits = deposits.filter((d) => Boolean(d.receiptUrl));
      const hasAttachments = attachedDeposits.length > 0;

      // Pre-calculate target rows in 'Attached Receipts' worksheet
      const receiptTargetRowMap = new Map<string, number>();
      let estRow = 5;
      attachedDeposits.forEach((dep, aIdx) => {
        const key = dep.id || aIdx.toString();
        receiptTargetRowMap.set(key, estRow);
        const isImg = dep.receiptType === 'image' || dep.receiptUrl?.startsWith('data:image/');
        if (isImg) {
          estRow += 16; // 1 header + 1 note + 13 image rows + 1 spacer
        } else {
          estRow += 5; // 1 header + 1 note + 2 doc info + 1 spacer
        }
      });

      let rowIndex = 11;
      if (deposits.length === 0 && goal.currentAmount > 0) {
        const row = worksheet.getRow(rowIndex);
        row.values = [1, formatDate(goal.createdAt), convertCurrency(goal.currentAmount, 'INR', activeCurr.code), 'Initial Reserve Deposit', 'N/A'];
        row.getCell(1).alignment = { horizontal: 'center' };
        row.getCell(2).alignment = { horizontal: 'center' };
        row.getCell(3).numFmt = excelNumFmt;
        row.getCell(3).font = { bold: true, color: { argb: GREEN_TEXT } };
        row.getCell(5).alignment = { horizontal: 'center' };
        rowIndex++;
      } else {
        deposits.forEach((dep, idx) => {
          const row = worksheet.getRow(rowIndex);
          const isImg = dep.receiptType === 'image' || dep.receiptUrl?.startsWith('data:image/');
          const isPdf = dep.receiptType === 'pdf' || dep.receiptUrl?.startsWith('data:application/pdf');
          const typeLabel = isImg ? 'IMAGE' : isPdf ? 'PDF' : (dep.receiptType?.toUpperCase() || 'FILE');

          row.values = [
            idx + 1,
            formatDate(dep.date || dep.createdAt),
            convertCurrency(dep.amount, 'INR', activeCurr.code),
            dep.notes || 'Reserve Fund Contribution',
            dep.receiptUrl ? `Attached (${typeLabel})` : 'No Attachment',
          ];
          row.getCell(1).alignment = { horizontal: 'center' };
          row.getCell(2).alignment = { horizontal: 'center' };
          row.getCell(3).numFmt = excelNumFmt;
          row.getCell(3).font = { bold: true, color: { argb: GREEN_TEXT } };

          const receiptCell = row.getCell(5);
          receiptCell.alignment = { horizontal: 'center', vertical: 'middle' };

          if (dep.receiptUrl && hasAttachments) {
            const key = dep.id || idx.toString();
            const targetRow = receiptTargetRowMap.get(key) || 5;
            receiptCell.value = {
              text: `Attached (${typeLabel})`,
              hyperlink: `#'Attached Receipts'!A${targetRow}`,
            };
            receiptCell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: '2563EB' }, underline: true };
          } else {
            receiptCell.font = { name: 'Calibri', size: 10, color: { argb: '94A3B8' } };
          }

          if (idx % 2 === 1) {
            ['A', 'B', 'C', 'D', 'E'].forEach((col) => {
              worksheet.getCell(`${col}${rowIndex}`).fill = {
                type: 'pattern',
                pattern: 'solid',
                fgColor: { argb: 'F8FAFC' },
              };
            });
          }
          rowIndex++;
        });
      }

      // Total Row
      const totalRow = worksheet.getRow(rowIndex);
      worksheet.mergeCells(`A${rowIndex}:B${rowIndex}`);
      totalRow.getCell(1).value = 'TOTAL ACCUMULATED SAVINGS';
      totalRow.getCell(1).font = { bold: true, color: { argb: WHITE } };
      totalRow.getCell(1).alignment = { horizontal: 'center', vertical: 'middle' };
      totalRow.getCell(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: NAVY_HEADER } };

      totalRow.getCell(3).value = convertCurrency(goal.currentAmount, 'INR', activeCurr.code);
      totalRow.getCell(3).numFmt = excelNumFmt;
      totalRow.getCell(3).font = { bold: true, size: 12, color: { argb: GREEN_TEXT } };
      totalRow.getCell(3).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: GREEN_BG } };

      worksheet.mergeCells(`D${rowIndex}:E${rowIndex}`);
      const convertedTarget = convertCurrency(goal.targetAmount, 'INR', activeCurr.code);
      totalRow.getCell(4).value = `Target: ${activeCurr.symbol}${convertedTarget.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
      totalRow.getCell(4).alignment = { horizontal: 'center', vertical: 'middle' };
      totalRow.getCell(4).font = { bold: true, color: { argb: '475569' } };

      // Borders
      for (let r = 10; r <= rowIndex; r++) {
        ['A', 'B', 'C', 'D', 'E'].forEach((col) => {
          worksheet.getCell(`${col}${r}`).border = {
            top: { style: 'thin', color: { argb: BORDER_COLOR } },
            bottom: { style: 'thin', color: { argb: BORDER_COLOR } },
            left: { style: 'thin', color: { argb: BORDER_COLOR } },
            right: { style: 'thin', color: { argb: BORDER_COLOR } },
          };
        });
      }

      // Second Worksheet: Attached Receipts & Proof Gallery
      if (hasAttachments) {
        const receiptsSheet = workbook.addWorksheet('Attached Receipts', {
          views: [{ showGridLines: true }],
        });

        receiptsSheet.columns = [
          { key: 'colA', width: 6 },
          { key: 'colB', width: 22 },
          { key: 'colC', width: 25 },
          { key: 'colD', width: 35 },
          { key: 'colE', width: 24 },
        ];

        // Header Banner
        receiptsSheet.mergeCells('A1:E2');
        const recTitle = receiptsSheet.getCell('A1');
        recTitle.value = 'SMARTKHATA PRO — ATTACHED RECEIPTS & PROOF VAULT';
        recTitle.font = { name: 'Calibri', size: 13, bold: true, color: { argb: WHITE } };
        recTitle.alignment = { horizontal: 'center', vertical: 'middle' };
        recTitle.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: NAVY_HEADER } };

        receiptsSheet.mergeCells('A3:E3');
        const recSub = receiptsSheet.getCell('A3');
        recSub.value = `${settings.businessName || 'Business Enterprise'} • ${goal.title.toUpperCase()} • ${attachedDeposits.length} ATTACHED DOCUMENT(S)`;
        recSub.font = { name: 'Calibri', size: 9, bold: true, color: { argb: WHITE } };
        recSub.alignment = { horizontal: 'center', vertical: 'middle' };
        recSub.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: SUB_BLUE } };

        let rRow = 5;
        for (let aIdx = 0; aIdx < attachedDeposits.length; aIdx++) {
          const aDep = attachedDeposits[aIdx];
          const origIndex = deposits.indexOf(aDep) + 1;
          const historyRowNumber = 10 + origIndex;

          // Header row
          receiptsSheet.mergeCells(`A${rRow}:D${rRow}`);
          const cardHead = receiptsSheet.getCell(`A${rRow}`);
          cardHead.value = `#${origIndex} DEPOSIT PROOF — Date: ${formatDate(aDep.date || aDep.createdAt)} • Amount: ₹${aDep.amount.toLocaleString('en-IN')}`;
          cardHead.font = { name: 'Calibri', size: 11, bold: true, color: { argb: WHITE } };
          cardHead.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: TH_SLATE } };
          cardHead.alignment = { horizontal: 'left', vertical: 'middle', indent: 1 };

          const backCell = receiptsSheet.getCell(`E${rRow}`);
          backCell.value = { text: '⬅ Back to Statement', hyperlink: `#'Deposit History'!E${historyRowNumber}` };
          backCell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: '93C5FD' }, underline: true };
          backCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: TH_SLATE } };
          backCell.alignment = { horizontal: 'center', vertical: 'middle' };
          receiptsSheet.getRow(rRow).height = 24;
          rRow++;

          // Details row
          receiptsSheet.mergeCells(`A${rRow}:E${rRow}`);
          const noteCell = receiptsSheet.getCell(`A${rRow}`);
          noteCell.value = `Particulars: ${aDep.notes || 'Reserve Fund Contribution'} | Attached File: ${aDep.receiptName || 'Receipt Proof'}`;
          noteCell.font = { name: 'Calibri', size: 10, italic: true, color: { argb: '475569' } };
          noteCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'F1F5F9' } };
          noteCell.alignment = { vertical: 'middle', indent: 1 };
          receiptsSheet.getRow(rRow).height = 20;
          rRow++;

          // Image embedding or PDF display
          const isImg = aDep.receiptType === 'image' || aDep.receiptUrl?.startsWith('data:image/');
          if (isImg && aDep.receiptUrl) {
            try {
              const imgData = await ensureExcelCompatibleImage(aDep.receiptUrl);
              if (imgData) {
                const imgId = workbook.addImage({
                  base64: imgData.base64,
                  extension: imgData.extension,
                });

                const imageStartRow = rRow;
                receiptsSheet.addImage(imgId, {
                  tl: { col: 1, row: imageStartRow - 1 },
                  ext: { width: 380, height: 240 },
                });

                for (let i = 0; i < 12; i++) {
                  receiptsSheet.getRow(imageStartRow + i).height = 20;
                }
                rRow += 13;
              } else {
                receiptsSheet.mergeCells(`B${rRow}:D${rRow}`);
                receiptsSheet.getCell(`B${rRow}`).value = 'Attached Image (Format could not be embedded)';
                rRow += 2;
              }
            } catch (err) {
              console.warn('Excel image embedding error', err);
              receiptsSheet.mergeCells(`B${rRow}:D${rRow}`);
              receiptsSheet.getCell(`B${rRow}`).value = 'Image attachment present in digital record';
              rRow += 2;
            }
          } else if (aDep.receiptUrl) {
            receiptsSheet.mergeCells(`B${rRow}:D${rRow}`);
            const pdfCell = receiptsSheet.getCell(`B${rRow}`);
            pdfCell.value = `📄 PDF Document: ${aDep.receiptName || 'receipt.pdf'} (Attached to transaction)`;
            pdfCell.font = { name: 'Calibri', size: 11, bold: true, color: { argb: '1E293B' } };
            pdfCell.alignment = { vertical: 'middle', indent: 1 };
            receiptsSheet.getRow(rRow).height = 28;
            rRow += 2;
          }

          receiptsSheet.getRow(rRow).height = 14;
          rRow++;
        }
      }

      // Buffer & Download
      const buffer = await workbook.xlsx.writeBuffer();
      const blob = new Blob([buffer], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${goal.title.replace(/[^a-zA-Z0-9]/g, '_')}_Deposit_History_${new Date().toISOString().split('T')[0]}.xlsx`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Excel Export error:', err);
      addToast('Export Error', 'Failed to generate Excel file. Please retry.', 'error');
    }
  };

  // Export History to PDF (Clean Isolated Print Frame)
  const handlePrintHistoryPdf = (goal: SavingsGoal) => {
    const billEl = document.getElementById('printable-savings-statement');
    if (!billEl) return;

    const existingFrame = document.getElementById('smartkhata-savings-print-frame');
    if (existingFrame) existingFrame.remove();

    const printFrame = document.createElement('iframe');
    printFrame.id = 'smartkhata-savings-print-frame';
    printFrame.style.position = 'fixed';
    printFrame.style.right = '0';
    printFrame.style.bottom = '0';
    printFrame.style.width = '0';
    printFrame.style.height = '0';
    printFrame.style.border = '0';
    printFrame.style.visibility = 'hidden';
    document.body.appendChild(printFrame);

    const doc = printFrame.contentWindow?.document || printFrame.contentDocument;
    if (!doc) {
      window.print();
      return;
    }

    const billContent = billEl.innerHTML;
    doc.open();
    doc.write(`<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Reserve_Fund_Statement_${goal.title.replace(/[^a-zA-Z0-9]/g, '_')}</title>
  <style>
    @page { size: A4 portrait; margin: 15mm; }
    html { scroll-behavior: smooth; }
    * { box-sizing: border-box; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; }
    body { margin: 0; padding: 0; color: #0f172a; background: #fff; }
    .page { width: 100%; max-width: 800px; margin: 0 auto; }
    .header-bar { border-bottom: 2px solid #2563eb; padding-bottom: 12px; margin-bottom: 16px; display: flex; justify-content: space-between; }
    .biz-name { font-size: 20px; font-weight: 800; color: #1e3a8a; }
    .badge { display: inline-block; padding: 4px 10px; border-radius: 999px; font-size: 11px; font-weight: 700; text-transform: uppercase; background: #eff6ff; color: #1d4ed8; }
    .summary-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin: 16px 0; }
    .summary-card { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 10px; padding: 10px; text-align: center; }
    .summary-card .label { font-size: 10px; color: #64748b; font-weight: 600; text-transform: uppercase; }
    .summary-card .val { font-size: 15px; font-weight: 800; color: #0f172a; margin-top: 4px; }
    .summary-card .val.green { color: #15803d; }
    table { width: 100%; border-collapse: collapse; margin-top: 16px; font-size: 12px; }
    th { background: #1e293b; color: #fff; padding: 8px 10px; text-align: left; font-weight: 700; }
    td { padding: 8px 10px; border-bottom: 1px solid #e2e8f0; }
    tr:nth-child(even) td { background: #f8fafc; }
    .amount { font-weight: 800; color: #15803d; font-family: monospace; }
    .footer { margin-top: 30px; border-top: 1px solid #cbd5e1; padding-top: 10px; display: flex; justify-content: space-between; font-size: 10px; color: #64748b; }
    a { color: #2563eb; }
    @media print {
      body { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    }
  </style>
</head>
<body>
  <div class="page">
    ${billContent}
  </div>
</body>
</html>`);
    doc.close();

    setTimeout(() => {
      printFrame.contentWindow?.focus();
      printFrame.contentWindow?.print();
    }, 450);
  };

  // Export Reserve Funds to Excel
  const handleExportSavingsExcel = async () => {
    const goalsToExport = getGoalsToExport();
    if (goalsToExport.length === 0) {
      addToast('No Goals Selected', 'Export karne ke liye kam se kam ek fund select karein.', 'warning');
      return;
    }

    try {
      setIsExportingSavings(true);

      const ExcelJSModule = await import('exceljs');
      const ExcelJS = ExcelJSModule.default || ExcelJSModule;
      const workbook = new ExcelJS.Workbook();
      workbook.creator = 'SmartKhata ERP';
      workbook.created = new Date();

      // Sheet 1: Reserve Funds Portfolio Overview
      const summarySheet = workbook.addWorksheet('Funds Portfolio', {
        views: [{ showGridLines: true }]
      });

      summarySheet.columns = [
        { key: 'sno', width: 8 },
        { key: 'title', width: 30 },
        { key: 'category', width: 22 },
        { key: 'target', width: 20 },
        { key: 'saved', width: 20 },
        { key: 'remaining', width: 20 },
        { key: 'progress', width: 16 },
        { key: 'targetDate', width: 16 },
        { key: 'depositsCount', width: 16 },
        { key: 'status', width: 20 },
      ];

      const NAVY_HEADER = '1E3A8A';
      const SUB_NAVY = '2563EB';
      const WHITE = 'FFFFFF';
      const LIGHT_BG = 'F8FAFC';
      const BORDER_COLOR = 'CBD5E1';

      // Title & Branding
      summarySheet.mergeCells('A1:J1');
      const tCell = summarySheet.getCell('A1');
      tCell.value = (settings.businessName || 'Business Enterprise').toUpperCase();
      tCell.font = { name: 'Calibri', size: 16, bold: true, color: { argb: WHITE } };
      tCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: NAVY_HEADER } };
      tCell.alignment = { vertical: 'middle', horizontal: 'center' };
      summarySheet.getRow(1).height = 36;

      summarySheet.mergeCells('A2:J2');
      const subCell = summarySheet.getCell('A2');
      subCell.value = `BUSINESS RESERVE FUNDS & CAPITAL BUFFERS • ${goalsToExport.length} FUND(S) EXPORTED`;
      subCell.font = { name: 'Calibri', size: 11, bold: true, color: { argb: WHITE } };
      subCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: SUB_NAVY } };
      subCell.alignment = { vertical: 'middle', horizontal: 'center' };
      summarySheet.getRow(2).height = 24;

      summarySheet.mergeCells('A3:E3');
      summarySheet.getCell('A3').value = `Generated On: ${new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}`;
      summarySheet.getCell('A3').font = { name: 'Calibri', size: 9, italic: true, color: { argb: '64748B' } };
      summarySheet.getCell('A3').alignment = { vertical: 'middle', indent: 1 };

      summarySheet.mergeCells('F3:J3');
      summarySheet.getCell('F3').value = `Active Scope: ${exportScope === 'all' ? 'All Funds' : (exportScope === 'single' ? 'Single Fund' : 'Selected Checkboxes')}`;
      summarySheet.getCell('F3').font = { name: 'Calibri', size: 9, bold: true, color: { argb: '64748B' } };
      summarySheet.getCell('F3').alignment = { vertical: 'middle', horizontal: 'right' };
      summarySheet.getRow(3).height = 20;

      summarySheet.getRow(4).height = 8;

      // Table Headers
      const headers = ['#', 'Reserve Fund Name', 'Category', 'Target (₹)', 'Accumulated (₹)', 'Remaining (₹)', 'Progress %', 'Target Date', 'Deposits', 'Status'];
      const hRow = summarySheet.getRow(5);
      headers.forEach((h, idx) => {
        const c = hRow.getCell(idx + 1);
        c.value = h;
        c.font = { name: 'Calibri', size: 10, bold: true, color: { argb: WHITE } };
        c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: '334155' } };
        c.alignment = { vertical: 'middle', horizontal: idx === 0 || idx >= 6 ? 'center' : (idx >= 3 && idx <= 5 ? 'right' : 'left'), indent: idx >= 3 && idx <= 5 ? 0 : 1 };
        c.border = {
          top: { style: 'thin', color: { argb: BORDER_COLOR } },
          bottom: { style: 'medium', color: { argb: NAVY_HEADER } },
        };
      });
      hRow.height = 24;

      let sumTarget = 0;
      let sumSaved = 0;
      let rIdx = 6;

      goalsToExport.forEach((goal, i) => {
        sumTarget += goal.targetAmount;
        sumSaved += goal.currentAmount;
        const remaining = Math.max(0, goal.targetAmount - goal.currentAmount);
        const progress = Math.min(100, Math.round((goal.currentAmount / goal.targetAmount) * 100));
        const row = summarySheet.getRow(rIdx);

        row.getCell(1).value = i + 1;
        row.getCell(1).alignment = { vertical: 'middle', horizontal: 'center' };

        row.getCell(2).value = goal.title;
        row.getCell(2).font = { name: 'Calibri', size: 10, bold: true };
        row.getCell(2).alignment = { vertical: 'middle', indent: 1 };

        row.getCell(3).value = goal.category;
        row.getCell(3).alignment = { vertical: 'middle', indent: 1 };

        row.getCell(4).value = goal.targetAmount;
        row.getCell(4).numFmt = '₹#,##0.00';
        row.getCell(4).font = { name: 'Calibri', size: 10, bold: true };
        row.getCell(4).alignment = { vertical: 'middle', horizontal: 'right' };

        row.getCell(5).value = goal.currentAmount;
        row.getCell(5).numFmt = '₹#,##0.00';
        row.getCell(5).font = { name: 'Calibri', size: 10, bold: true, color: { argb: '16A34A' } };
        row.getCell(5).alignment = { vertical: 'middle', horizontal: 'right' };

        row.getCell(6).value = remaining;
        row.getCell(6).numFmt = '₹#,##0.00';
        row.getCell(6).alignment = { vertical: 'middle', horizontal: 'right' };

        row.getCell(7).value = `${progress}%`;
        row.getCell(7).alignment = { vertical: 'middle', horizontal: 'center' };

        row.getCell(8).value = goal.deadline ? formatDate(goal.deadline) : '-';
        row.getCell(8).alignment = { vertical: 'middle', horizontal: 'center' };

        row.getCell(9).value = (goal.deposits || []).length;
        row.getCell(9).alignment = { vertical: 'middle', horizontal: 'center' };

        row.getCell(10).value = progress >= 100 ? 'Goal Achieved 🎯' : 'Active Accumulating';
        row.getCell(10).font = { name: 'Calibri', size: 9, bold: true, color: { argb: progress >= 100 ? '16A34A' : '2563EB' } };
        row.getCell(10).alignment = { vertical: 'middle', horizontal: 'center' };

        if (i % 2 === 1) {
          for (let c = 1; c <= 10; c++) {
            row.getCell(c).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: LIGHT_BG } };
          }
        }
        for (let c = 1; c <= 10; c++) {
          row.getCell(c).border = { bottom: { style: 'thin', color: { argb: 'E2E8F0' } } };
        }
        row.height = 20;
        rIdx++;
      });

      // Total Row
      const totRow = summarySheet.getRow(rIdx);
      summarySheet.mergeCells(`A${rIdx}:C${rIdx}`);
      totRow.getCell(1).value = 'TOTAL ACCUMULATED RESERVES';
      totRow.getCell(1).font = { name: 'Calibri', size: 11, bold: true, color: { argb: WHITE } };
      totRow.getCell(1).alignment = { vertical: 'middle', horizontal: 'center' };

      totRow.getCell(4).value = sumTarget;
      totRow.getCell(4).numFmt = '₹#,##0.00';
      totRow.getCell(4).font = { name: 'Calibri', size: 11, bold: true, color: { argb: WHITE } };
      totRow.getCell(4).alignment = { vertical: 'middle', horizontal: 'right' };

      totRow.getCell(5).value = sumSaved;
      totRow.getCell(5).numFmt = '₹#,##0.00';
      totRow.getCell(5).font = { name: 'Calibri', size: 12, bold: true, color: { argb: WHITE } };
      totRow.getCell(5).alignment = { vertical: 'middle', horizontal: 'right' };

      const remTotal = Math.max(0, sumTarget - sumSaved);
      totRow.getCell(6).value = remTotal;
      totRow.getCell(6).numFmt = '₹#,##0.00';
      totRow.getCell(6).font = { name: 'Calibri', size: 11, bold: true, color: { argb: WHITE } };
      totRow.getCell(6).alignment = { vertical: 'middle', horizontal: 'right' };

      const overallProg = sumTarget > 0 ? Math.round((sumSaved / sumTarget) * 100) : 0;
      totRow.getCell(7).value = `${overallProg}%`;
      totRow.getCell(7).font = { name: 'Calibri', size: 11, bold: true, color: { argb: WHITE } };
      totRow.getCell(7).alignment = { vertical: 'middle', horizontal: 'center' };

      summarySheet.mergeCells(`H${rIdx}:J${rIdx}`);
      totRow.getCell(8).value = `Buffer Achieved: ${overallProg}%`;
      totRow.getCell(8).font = { name: 'Calibri', size: 10, bold: true, color: { argb: WHITE } };
      totRow.getCell(8).alignment = { vertical: 'middle', horizontal: 'center' };

      for (let c = 1; c <= 10; c++) {
        totRow.getCell(c).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: NAVY_HEADER } };
        totRow.getCell(c).border = {
          top: { style: 'medium', color: { argb: NAVY_HEADER } },
          bottom: { style: 'double', color: { argb: NAVY_HEADER } }
        };
      }
      totRow.height = 26;

      // Sheet 2: All Deposits Ledger
      const hasDeposits = goalsToExport.some(g => (g.deposits || []).length > 0);
      if (hasDeposits) {
        const depSheet = workbook.addWorksheet('Deposits Ledger', {
          views: [{ showGridLines: true }]
        });

        depSheet.columns = [
          { key: 'dno', width: 8 },
          { key: 'date', width: 16 },
          { key: 'fund', width: 28 },
          { key: 'category', width: 20 },
          { key: 'amount', width: 20 },
          { key: 'notes', width: 35 },
          { key: 'receipt', width: 16 },
        ];

        depSheet.mergeCells('A1:G1');
        const dt = depSheet.getCell('A1');
        dt.value = 'RESERVE FUNDS DEPOSIT TRANSACTION LEDGER';
        dt.font = { name: 'Calibri', size: 13, bold: true, color: { argb: WHITE } };
        dt.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: NAVY_HEADER } };
        dt.alignment = { vertical: 'middle', horizontal: 'center' };
        depSheet.getRow(1).height = 30;

        const depHeaders = ['#', 'Date', 'Reserve Fund', 'Category', 'Deposit Amount (₹)', 'Notes / Remarks', 'Receipt File'];
        const dhRow = depSheet.getRow(2);
        depHeaders.forEach((dh, idx) => {
          const c = dhRow.getCell(idx + 1);
          c.value = dh;
          c.font = { name: 'Calibri', size: 10, bold: true, color: { argb: WHITE } };
          c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: '334155' } };
          c.alignment = { vertical: 'middle', horizontal: idx === 0 || idx === 6 ? 'center' : (idx === 4 ? 'right' : 'left'), indent: idx === 4 ? 0 : 1 };
        });
        dhRow.height = 22;

        let dIdx = 3;
        let dCount = 1;
        let sumDeposits = 0;

        goalsToExport.forEach(goal => {
          (goal.deposits || []).forEach(dep => {
            sumDeposits += dep.amount;
            const r = depSheet.getRow(dIdx);
            r.getCell(1).value = dCount++;
            r.getCell(1).alignment = { vertical: 'middle', horizontal: 'center' };
            r.getCell(2).value = formatDate(dep.date);
            r.getCell(2).alignment = { vertical: 'middle', indent: 1 };
            r.getCell(3).value = goal.title;
            r.getCell(3).font = { name: 'Calibri', size: 10, bold: true };
            r.getCell(3).alignment = { vertical: 'middle', indent: 1 };
            r.getCell(4).value = goal.category;
            r.getCell(4).alignment = { vertical: 'middle', indent: 1 };
            r.getCell(5).value = dep.amount;
            r.getCell(5).numFmt = '₹#,##0.00';
            r.getCell(5).font = { name: 'Calibri', size: 10, bold: true, color: { argb: '16A34A' } };
            r.getCell(5).alignment = { vertical: 'middle', horizontal: 'right' };
            r.getCell(6).value = dep.notes || '-';
            r.getCell(6).alignment = { vertical: 'middle', indent: 1 };
            r.getCell(7).value = dep.receiptUrl ? 'Attached' : '-';
            r.getCell(7).alignment = { vertical: 'middle', horizontal: 'center' };

            for (let c = 1; c <= 7; c++) {
              r.getCell(c).border = { bottom: { style: 'thin', color: { argb: 'E2E8F0' } } };
            }
            r.height = 19;
            dIdx++;
          });
        });

        const dTotRow = depSheet.getRow(dIdx);
        depSheet.mergeCells(`A${dIdx}:D${dIdx}`);
        dTotRow.getCell(1).value = 'TOTAL DEPOSITS LOGGED';
        dTotRow.getCell(1).font = { name: 'Calibri', size: 10, bold: true, color: { argb: WHITE } };
        dTotRow.getCell(1).alignment = { vertical: 'middle', horizontal: 'right', indent: 1 };
        dTotRow.getCell(5).value = sumDeposits;
        dTotRow.getCell(5).numFmt = '₹#,##0.00';
        dTotRow.getCell(5).font = { name: 'Calibri', size: 11, bold: true, color: { argb: WHITE } };
        dTotRow.getCell(5).alignment = { vertical: 'middle', horizontal: 'right' };
        for (let c = 1; c <= 7; c++) {
          dTotRow.getCell(c).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: NAVY_HEADER } };
        }
        dTotRow.height = 24;
      }

      const buffer = await workbook.xlsx.writeBuffer();
      const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `Reserve_Funds_${exportScope}_${new Date().toISOString().split('T')[0]}.xlsx`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      setIsExportModalOpen(false);
    } catch (err) {
      console.error('Excel Export error:', err);
      addToast('Export Error', 'Failed to generate Excel file.', 'error');
    } finally {
      setIsExportingSavings(false);
    }
  };

  // Export Reserve Funds to PDF
  const handleExportSavingsPdf = () => {
    const goalsToExport = getGoalsToExport();
    if (goalsToExport.length === 0) {
      addToast('No Goals Selected', 'Export karne ke liye kam se kam ek fund select karein.', 'warning');
      return;
    }

    const existingFrame = document.getElementById('smartkhata-savings-export-frame');
    if (existingFrame) existingFrame.remove();

    const printFrame = document.createElement('iframe');
    printFrame.id = 'smartkhata-savings-export-frame';
    printFrame.style.position = 'fixed';
    printFrame.style.right = '0';
    printFrame.style.bottom = '0';
    printFrame.style.width = '0';
    printFrame.style.height = '0';
    printFrame.style.border = '0';
    printFrame.style.visibility = 'hidden';
    document.body.appendChild(printFrame);

    const doc = printFrame.contentWindow?.document || printFrame.contentDocument;
    if (!doc) {
      window.print();
      return;
    }

    const sumTarget = goalsToExport.reduce((s, g) => s + g.targetAmount, 0);
    const sumSaved = goalsToExport.reduce((s, g) => s + g.currentAmount, 0);
    const overallProg = sumTarget > 0 ? Math.round((sumSaved / sumTarget) * 100) : 0;

    const rowsHtml = goalsToExport.map((goal, idx) => {
      const prog = Math.min(100, Math.round((goal.currentAmount / goal.targetAmount) * 100));
      return `
        <tr style="${idx % 2 === 1 ? 'background: #f8fafc;' : ''}">
          <td style="padding: 8px 10px; border-bottom: 1px solid #e2e8f0; text-align: center; color: #64748b; font-size: 11px;">${idx + 1}</td>
          <td style="padding: 8px 10px; border-bottom: 1px solid #e2e8f0;">
            <div style="font-weight: 700; color: #0f172a; font-size: 12px;">${goal.title}</div>
            ${goal.notes ? `<div style="font-size: 10px; color: #64748b; margin-top: 2px;">${goal.notes}</div>` : ''}
          </td>
          <td style="padding: 8px 10px; border-bottom: 1px solid #e2e8f0;">
            <span style="display: inline-block; padding: 2px 8px; border-radius: 6px; font-size: 10px; font-weight: 700; background: #e0e7ff; color: #3730a3;">
              ${goal.category}
            </span>
          </td>
          <td style="padding: 8px 10px; border-bottom: 1px solid #e2e8f0; text-align: right; font-family: monospace; font-size: 11px; color: #475569;">
            ${formatINR(goal.targetAmount)}
          </td>
          <td style="padding: 8px 10px; border-bottom: 1px solid #e2e8f0; text-align: right; font-weight: 800; color: #16a34a; font-family: monospace; font-size: 12px;">
            ${formatINR(goal.currentAmount)}
          </td>
          <td style="padding: 8px 10px; border-bottom: 1px solid #e2e8f0; text-align: center;">
            <div style="font-weight: 800; font-size: 11px; color: #0f172a;">${prog}%</div>
            <div style="width: 100%; height: 5px; background: #e2e8f0; border-radius: 999px; overflow: hidden; margin-top: 3px;">
              <div style="width: ${prog}%; height: 100%; background: #16a34a; border-radius: 999px;"></div>
            </div>
          </td>
          <td style="padding: 8px 10px; border-bottom: 1px solid #e2e8f0; text-align: center; font-size: 11px; color: #64748b;">
            ${goal.deadline ? formatDate(goal.deadline) : '-'}
          </td>
        </tr>
      `;
    }).join('');

    doc.open();
    doc.write(`<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <title>Reserve_Funds_Statement</title>
  <style>
    @page { size: A4 portrait; margin: 12mm 15mm; }
    * { box-sizing: border-box; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; }
    body { margin: 0; padding: 0; color: #0f172a; background: #fff; }
    .page { width: 100%; max-width: 800px; margin: 0 auto; }
    .header-bar { border-bottom: 2px solid #059669; padding-bottom: 10px; margin-bottom: 12px; display: flex; justify-content: space-between; align-items: flex-start; }
    .biz-name { font-size: 20px; font-weight: 800; color: #064e3b; }
    .badge { display: inline-block; padding: 4px 10px; border-radius: 999px; font-size: 10px; font-weight: 800; text-transform: uppercase; background: #d1fae5; color: #065f46; }
    .summary-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin: 12px 0 16px 0; }
    .summary-card { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 10px; text-align: center; }
    .summary-card .label { font-size: 10px; color: #64748b; font-weight: 600; text-transform: uppercase; }
    .summary-card .val { font-size: 15px; font-weight: 800; color: #0f172a; margin-top: 3px; }
    .summary-card .val.green { color: #16a34a; font-family: monospace; }
    table { width: 100%; border-collapse: collapse; margin-top: 8px; font-size: 11px; }
    th { background: #1e293b; color: #fff; padding: 8px 10px; text-align: left; font-weight: 700; font-size: 10px; text-transform: uppercase; letter-spacing: 0.5px; }
    .total-bar { background: #064e3b; color: #fff; font-weight: 800; }
    .total-bar td { padding: 9px 10px; border: none; font-size: 12px; }
    .footer { margin-top: 24px; border-top: 1px solid #cbd5e1; padding-top: 8px; display: flex; justify-content: space-between; font-size: 10px; color: #64748b; }
    @media print {
      body { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    }
  </style>
</head>
<body>
  <div class="page">
    <div class="header-bar">
      <div>
        <div class="biz-name">${settings.businessName || 'Business Enterprise'}</div>
        <div style="font-size: 11px; color: #64748b; margin-top: 2px;">
          ${settings.businessAddress ? `${settings.businessAddress} • ` : ''}Phone: ${settings.businessPhone || 'N/A'}
        </div>
      </div>
      <div style="text-align: right;">
        <span class="badge">Reserve Funds & Capital Buffer Report</span>
        <div style="font-size: 10px; color: #64748b; margin-top: 4px;">
          Date: ${new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
        </div>
      </div>
    </div>

    <div style="background: #ecfdf5; border: 1px solid #a7f3d0; border-radius: 8px; padding: 6px 12px; font-size: 11px; color: #065f46; margin-bottom: 10px;">
      <strong>Report Scope:</strong> ${exportScope === 'all' ? `All (${goalsToExport.length}) Reserve Funds` : (exportScope === 'single' ? `Single Fund (${goalsToExport[0]?.title})` : `Selected Checkbox Funds (${goalsToExport.length} Funds)`)}
    </div>

    <div class="summary-grid">
      <div class="summary-card">
        <div class="label">Accumulated Reserves</div>
        <div class="val green">${formatINR(sumSaved)}</div>
      </div>
      <div class="summary-card">
        <div class="label">Target Capital Goal</div>
        <div class="val">${formatINR(sumTarget)}</div>
      </div>
      <div class="summary-card">
        <div class="label">Buffer Achieved</div>
        <div class="val green">${overallProg}%</div>
      </div>
      <div class="summary-card">
        <div class="label">Active Funds</div>
        <div class="val">${goalsToExport.length} Goals</div>
      </div>
    </div>

    <table>
      <thead>
        <tr>
          <th style="text-align: center; width: 35px;">#</th>
          <th>Reserve Fund Name</th>
          <th style="width: 110px;">Category</th>
          <th style="text-align: right; width: 95px;">Target</th>
          <th style="text-align: right; width: 100px;">Accumulated</th>
          <th style="text-align: center; width: 80px;">Progress</th>
          <th style="text-align: center; width: 85px;">Target Date</th>
        </tr>
      </thead>
      <tbody>
        ${rowsHtml}
        <tr class="total-bar">
          <td colspan="3" style="text-align: right; font-weight: 700;">TOTAL RESERVES PORTFOLIO:</td>
          <td style="text-align: right; font-family: monospace;">${formatINR(sumTarget)}</td>
          <td style="text-align: right; font-family: monospace;">${formatINR(sumSaved)}</td>
          <td style="text-align: center;">${overallProg}%</td>
          <td></td>
        </tr>
      </tbody>
    </table>

    <div class="footer">
      <div>SmartKhata ERP • Verified Capital Buffers Statement</div>
      <div>Page 1 of 1 • System Generated</div>
    </div>
  </div>
</body>
</html>`);
    doc.close();

    setIsExportModalOpen(false);

    setTimeout(() => {
      printFrame.contentWindow?.focus();
      printFrame.contentWindow?.print();
    }, 450);
  };

  return (
    <div className="space-y-6">
      
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2.5">
            <PiggyBank className="w-6 h-6 text-indigo-600 dark:text-indigo-400" />
            Savings & Reserve Funds
          </h1>
        </div>

        <div className="flex items-center gap-2.5 self-start sm:self-auto">
          {/* Export Button next to Categories */}
          <button
            type="button"
            onClick={() => {
              if (selectedGoalIds.length > 0) {
                setExportScope('selected');
              } else {
                setExportScope('all');
              }
              if (savingsGoals.length > 0 && !singleSelectedGoalId) {
                setSingleSelectedGoalId(savingsGoals[0].id);
              }
              setIsExportModalOpen(true);
            }}
            className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-2xl text-xs font-bold text-slate-700 dark:text-slate-200 bg-white hover:bg-slate-50 dark:bg-slate-800 dark:hover:bg-slate-700/80 border border-slate-200 dark:border-slate-700 shadow-sm active:scale-95 transition-all cursor-pointer"
            title="Export Reserve Funds to PDF or Excel"
          >
            <FileDown className="w-4 h-4 text-indigo-500" />
            <span>Export</span>
            {selectedGoalIds.length > 0 && (
              <span className="w-5 h-5 rounded-full bg-indigo-600 text-white text-[10px] flex items-center justify-center font-bold">
                {selectedGoalIds.length}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setIsCategoryModalOpen(true)}
            className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-2xl text-xs font-bold text-slate-700 dark:text-slate-200 bg-white hover:bg-slate-50 dark:bg-slate-800 dark:hover:bg-slate-700/80 border border-slate-200 dark:border-slate-700 shadow-sm active:scale-95 transition-all cursor-pointer"
            title="Manage Savings Categories"
          >
            <Tags className="w-4 h-4 text-indigo-500" />
            <span>Categories</span>
          </button>

          <button
            type="button"
            onClick={handleOpenCreateModal}
            className="flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs font-bold text-white fintech-gradient-primary shadow-md shadow-indigo-500/20 active:scale-95 transition-all cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Create Goal</span>
          </button>
        </div>
      </div>

      {/* Overview Banner Card (Compact Sleek Height) */}
      <div className="glass-card px-5 py-3.5 sm:px-6 sm:py-4 rounded-2xl sm:rounded-3xl bg-gradient-to-br from-emerald-500/10 via-indigo-500/10 to-cyan-500/10 border border-emerald-500/20 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="text-[11px] font-bold text-emerald-600 uppercase tracking-wider flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5" />
            Total Accumulated Business Reserves
          </div>
          <div className="text-2xl sm:text-3xl font-black font-mono text-slate-900 dark:text-white leading-tight">
            {formatINR(totalSaved)}
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Target Reserve: <span className="font-mono font-bold text-slate-700 dark:text-slate-300">{formatINR(totalTarget)}</span> ({overallProgress}% Achieved)
          </p>
        </div>

        {/* Capital Buffer Progress Display */}
        <div className="w-full md:w-64 space-y-1.5">
          <div className="flex justify-between text-xs font-bold">
            <span className="text-slate-500">Capital Buffer</span>
            <span className="text-emerald-600 font-mono">{overallProgress}%</span>
          </div>
          <div className="w-full h-2.5 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-emerald-500 via-teal-500 to-cyan-500 transition-all duration-700"
              style={{ width: `${overallProgress}%` }}
            />
          </div>
          <div className="text-[11px] text-slate-400 text-right">
            Remaining to save: {formatINR(Math.max(0, totalTarget - totalSaved))}
          </div>
        </div>
      </div>

      {/* Goals Grid or Empty State */}
      {savingsGoals.length === 0 ? (
        <div className="glass-card p-12 text-center rounded-3xl border border-dashed border-slate-300 dark:border-slate-700">
          <div className="w-16 h-16 mx-auto mb-4 rounded-2xl bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
            <PiggyBank className="w-8 h-8" />
          </div>
          <h3 className="text-base font-bold text-slate-800 dark:text-white mb-1">
            No Savings & Reserve Funds Yet
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto mb-6">
            Create an Emergency Fund, Tax Reserve, or Capital Expansion fund to protect and grow your business liquidity.
          </p>
          <button
            onClick={handleOpenCreateModal}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl text-xs font-bold text-white fintech-gradient-primary shadow-lg shadow-indigo-500/20 active:scale-95 transition-all cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Create First Fund
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5 sm:gap-4">
          {savingsGoals.map((goal, idx) => {
            const progress = Math.min(100, Math.round((goal.currentAmount / goal.targetAmount) * 100));
            const reminder = getGoalReminderStatus(goal);
            const motivation = getGoalMotivation(goal.id, idx);

            const isSelected = selectedGoalIds.includes(goal.id);
            return (
              <div
                key={goal.id}
                className={`glass-card p-3.5 sm:p-4 rounded-2xl flex flex-col justify-between transition-all relative group ${
                  isSelected
                    ? 'ring-2 ring-indigo-500/60 border-indigo-500/80 bg-indigo-500/[0.03]'
                    : 'hover:border-indigo-400 dark:hover:border-indigo-600 hover:shadow-md'
                }`}
              >
                <div>
                  {/* Top Bar: Checkbox, Icon, Category Badge & Action Icons */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-1.5 min-w-0 flex-wrap">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleGoalSelection(goal.id);
                        }}
                        className={`w-5 h-5 rounded-md flex items-center justify-center transition-all cursor-pointer border shrink-0 ${
                          isSelected
                            ? 'bg-indigo-600 border-indigo-600 text-white shadow-xs'
                            : 'bg-white/60 dark:bg-slate-800/60 border-slate-300 dark:border-slate-700 text-transparent hover:text-slate-400'
                        }`}
                        title={isSelected ? 'Deselect fund' : 'Select fund for export'}
                      >
                        <Check className="w-3 h-3 stroke-[3]" />
                      </button>

                      <div className="w-8 h-8 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                        <ShieldCheck className="w-4 h-4" />
                      </div>
                      <span className="text-[9px] px-2 py-0.5 rounded-full font-bold uppercase tracking-wider bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 truncate">
                        {goal.category}
                      </span>
                      {goal.documentUrl && (
                        <button
                          onClick={() =>
                            setPreviewFile({
                              url: goal.documentUrl!,
                              name: goal.documentName || `${goal.title}_Doc`,
                              type: goal.documentType || 'file',
                            })
                          }
                          title={`View Attached Document: ${goal.documentName || 'File'}`}
                          className="px-1.5 py-0.5 rounded-full text-[9px] font-semibold bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 hover:bg-indigo-100 flex items-center gap-1 transition-colors cursor-pointer"
                        >
                          <Paperclip className="w-2.5 h-2.5" />
                          <span>Doc</span>
                        </button>
                      )}
                    </div>

                    {/* Quick Action Icons: History, Edit, Delete next to Category */}
                    <div className="flex items-center gap-0.5 shrink-0">
                      <button
                        onClick={() => {
                          setHistoryGoal(goal);
                          setHistorySearchTerm('');
                        }}
                        title="Deposit History & Receipts"
                        className="p-1 rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 transition-colors cursor-pointer"
                      >
                        <History className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => handleOpenEditModal(goal)}
                        title="Edit Fund"
                        className="p-1 rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 transition-colors cursor-pointer"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => setGoalToDelete(goal)}
                        title="Delete Fund"
                        className="p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Title & Notes */}
                  <div className="mt-2.5">
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                      {goal.title}
                    </h3>
                    {goal.notes && (
                      <p className="text-[11px] text-slate-400 mt-0.5 line-clamp-1">
                        {goal.notes}
                      </p>
                    )}
                  </div>

                  {/* Amounts & Progress Bar */}
                  <div className="mt-2.5 space-y-1.5">
                    <div className="flex justify-between items-baseline">
                      <span className="text-base sm:text-lg font-black font-mono text-slate-900 dark:text-white">
                        {formatINR(goal.currentAmount)}
                      </span>
                      <span className="text-[11px] font-mono text-slate-400">
                        of {formatINR(goal.targetAmount)}
                      </span>
                    </div>

                    <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-cyan-500 transition-all duration-500"
                        style={{ width: `${progress}%` }}
                      />
                    </div>

                    <div className="flex justify-between text-[10px] text-slate-400">
                      <span>{progress}% Done</span>
                      <span>Target: {formatDate(goal.deadline)}</span>
                    </div>
                  </div>

                  {/* Monthly Reminder Status Pill */}
                  <div className="mt-2">
                    {reminder.status === 'due' && (
                      <div className="p-2 rounded-xl bg-amber-500/10 dark:bg-amber-500/20 border border-amber-500/30 flex items-center justify-between gap-1.5">
                        <div className="flex items-center gap-1.5 text-amber-700 dark:text-amber-300 font-bold text-[10px] truncate">
                          <Bell className="w-3 h-3 text-amber-500 shrink-0 animate-bounce" />
                          <span className="truncate">Due ({reminder.targetDay}{getDaySuffix(reminder.targetDay)})</span>
                        </div>
                        <button
                          onClick={() => handleOpenDepositModal(goal)}
                          className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-600 text-white hover:bg-amber-700 cursor-pointer shrink-0"
                        >
                          Deposit
                        </button>
                      </div>
                    )}

                    {reminder.status === 'paid_this_month' && (
                      <div className="px-2 py-1 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900/50 flex items-center gap-1 text-[10px] text-emerald-700 dark:text-emerald-300 font-medium">
                        <CheckCircle2 className="w-3 h-3 text-emerald-500 shrink-0" />
                        <span className="truncate">{reminder.message}</span>
                      </div>
                    )}

                    {reminder.status === 'upcoming' && (
                      <div className="px-2 py-1 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-700/60 flex items-center gap-1 text-[10px] text-slate-600 dark:text-slate-400">
                        <Clock className="w-3 h-3 text-indigo-500 shrink-0" />
                        <span className="truncate">{reminder.message}</span>
                      </div>
                    )}

                    {reminder.status === 'expired' && (
                      <div className="px-2 py-0.5 rounded-xl bg-slate-100 dark:bg-slate-800/40 text-[10px] text-slate-400">
                        <span className="truncate">{reminder.message}</span>
                      </div>
                    )}
                  </div>

                  {/* Motivational Tiny Quote at Bottom of Card */}
                  <div className="mt-2 p-1.5 rounded-xl bg-gradient-to-r from-amber-500/5 via-indigo-500/5 to-emerald-500/5 border border-slate-200/50 dark:border-slate-800/60 flex items-start gap-1.5 text-[10px] leading-snug text-slate-600 dark:text-slate-400 line-clamp-2">
                    <span className="text-xs shrink-0">{motivation.emoji}</span>
                    <div className="italic font-medium line-clamp-2">
                      "{motivation.text}"
                    </div>
                  </div>
                </div>

                {/* Card Footer: Add Funds button right aligned */}
                <div className="pt-2 mt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                  <button
                    onClick={() => {
                      setHistoryGoal(goal);
                      setHistorySearchTerm('');
                    }}
                    className="text-[10px] font-semibold text-slate-500 hover:text-indigo-600 flex items-center gap-1 cursor-pointer"
                  >
                    <History className="w-3 h-3" />
                    History ({goal.deposits?.length || (goal.currentAmount > 0 ? 1 : 0)})
                  </button>

                  <button
                    onClick={() => handleOpenDepositModal(goal)}
                    className="px-2.5 py-1 text-[11px] font-bold rounded-lg text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/60 hover:bg-indigo-100 dark:hover:bg-indigo-900/40 transition-colors flex items-center gap-1 shadow-xs cursor-pointer"
                  >
                    <Plus className="w-3 h-3" />
                    Add Funds
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal: Create / Edit Goal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
          <div className="bg-white dark:bg-slate-900 rounded-[28px] p-5 sm:p-6 max-w-md w-full border border-slate-200 dark:border-slate-800 shadow-2xl space-y-4 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                {editingGoal ? (
                  <>
                    <Pencil className="w-5 h-5 text-indigo-500" />
                    Edit Reserve Fund
                  </>
                ) : (
                  <>
                    <PiggyBank className="w-5 h-5 text-emerald-500" />
                    New Savings Goal
                  </>
                )}
              </h3>
              <button
                onClick={() => {
                  setIsModalOpen(false);
                  setEditingGoal(null);
                }}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveGoal} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  Goal Title *
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. New Delivery Vehicle Fund"
                  className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    Target ({getActiveCurrency().symbol}) *
                  </label>
                  <input
                    type="number"
                    required
                    value={targetAmount}
                    onChange={(e) => setTargetAmount(e.target.value)}
                    placeholder="e.g. 500000"
                    className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    {editingGoal ? `Current Saved (${getActiveCurrency().symbol})` : `Initial Deposit (${getActiveCurrency().symbol})`}
                  </label>
                  <input
                    type="number"
                    value={currentAmount}
                    onChange={(e) => setCurrentAmount(e.target.value)}
                    placeholder="e.g. 50000"
                    className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 font-bold text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400">
                      Category
                    </label>
                    <button
                      type="button"
                      onClick={() => setIsCategoryModalOpen(true)}
                      className="text-[10px] text-indigo-600 dark:text-indigo-400 hover:underline flex items-center gap-1 cursor-pointer font-bold"
                    >
                      <Plus className="w-2.5 h-2.5" />
                      <span>Manage</span>
                    </button>
                  </div>
                  <select
                    value={category}
                    onChange={(e: any) => setCategory(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500 font-medium"
                  >
                    {savingsCategories.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    Target Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={deadline}
                    onChange={(e) => setDeadline(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>
              <p className="text-[10px] text-slate-400">
                Monthly reminder will trigger on day <strong>{deadline ? deadline.split('-')[2] : '1'}</strong> of every month until the target date.
              </p>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  Notes
                </label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Where funds are parked (e.g. Liquid FD, Auto-Sweep)..."
                  className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              {/* Attach Images/PDF Option next to Notes */}
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1 flex items-center justify-between">
                  <span className="flex items-center gap-1.5">
                    <Paperclip className="w-3.5 h-3.5 text-indigo-500" />
                    Attach Document / Image / PDF (Optional)
                  </span>
                  {goalDocUrl && (
                    <button
                      type="button"
                      onClick={() => {
                        setGoalDocUrl(null);
                        setGoalDocName('');
                        setGoalDocType('');
                      }}
                      className="text-[10px] text-rose-500 hover:underline cursor-pointer"
                    >
                      Remove
                    </button>
                  )}
                </label>

                <input
                  ref={goalFileInputRef}
                  type="file"
                  accept="image/*,application/pdf"
                  className="hidden"
                  onChange={(e) => {
                    if (e.target.files && e.target.files[0]) {
                      processUploadedFile(e.target.files[0], (url, name, type) => {
                        setGoalDocUrl(url);
                        setGoalDocName(name);
                        setGoalDocType(type);
                      });
                    }
                  }}
                />

                {goalDocUrl ? (
                  <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-emerald-400 dark:border-emerald-700/60 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="w-8 h-8 rounded-lg bg-emerald-100 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                        {goalDocType === 'pdf' ? <FileText className="w-4 h-4" /> : <ImageIcon className="w-4 h-4" />}
                      </div>
                      <div className="truncate">
                        <div className="text-xs font-bold text-slate-800 dark:text-slate-200 truncate">{goalDocName}</div>
                        <div className="text-[10px] text-emerald-600 uppercase font-semibold">{goalDocType} Attached</div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => setPreviewFile({ url: goalDocUrl, name: goalDocName, type: goalDocType })}
                        className="p-1.5 rounded-lg text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 cursor-pointer"
                        title="Preview"
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ) : (
                  <div
                    onClick={() => goalFileInputRef.current?.click()}
                    className="p-3.5 rounded-xl border border-dashed border-slate-300 dark:border-slate-700 hover:border-indigo-400 bg-slate-50/50 dark:bg-slate-800/40 text-center cursor-pointer transition-all flex items-center justify-center gap-2 text-xs text-slate-500 hover:text-indigo-600"
                  >
                    <Upload className="w-4 h-4 text-indigo-500" />
                    <span>Click to attach FD certificate, agreement, image or PDF</span>
                  </div>
                )}
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setIsModalOpen(false);
                    setEditingGoal(null);
                  }}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSavingGoal}
                  className="px-5 py-2 rounded-xl text-xs font-bold text-white fintech-gradient-primary shadow-md shadow-indigo-500/20 active:scale-95 transition-all cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed inline-flex items-center gap-1.5"
                >
                  {isSavingGoal && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{isSavingGoal ? 'Saving...' : (editingGoal ? 'Update Fund' : 'Save Goal')}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Add Funds to Goal */}
      {isDepositModalOpen && activeGoal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
          <div className="bg-white dark:bg-slate-900 rounded-[28px] p-5 sm:p-6 max-w-sm w-full border border-slate-200 dark:border-slate-800 shadow-2xl space-y-4 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                <Plus className="w-5 h-5 text-emerald-500" />
                Add Funds to Goal
              </h3>
              <button
                onClick={() => setIsDepositModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="text-xs text-slate-500">
              Depositing towards: <strong className="text-slate-800 dark:text-slate-200">{activeGoal.title}</strong>
            </div>

            {/* Dynamic Motivation Badge inside Add Funds modal */}
            <div className="p-3 rounded-2xl bg-gradient-to-r from-emerald-500/10 via-teal-500/10 to-indigo-500/10 border border-emerald-500/20 flex items-center gap-2.5 text-xs text-slate-700 dark:text-slate-300">
              <span className="text-xl shrink-0">{randomAddFundQuote.emoji}</span>
              <p className="italic font-semibold text-[11px] leading-snug">
                "{randomAddFundQuote.text}"
              </p>
            </div>

            <form onSubmit={handleDepositSubmit} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  Deposit Amount ({getActiveCurrency().symbol}) *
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
                      processUploadedFile(e.target.files[0], (url, name, type) => {
                        setDepositReceiptUrl(url);
                        setDepositReceiptName(name);
                        setDepositReceiptType(type);
                      });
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
                    <button
                      type="button"
                      onClick={() => setPreviewFile({ url: depositReceiptUrl, name: depositReceiptName, type: depositReceiptType })}
                      className="p-1 rounded text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 cursor-pointer"
                      title="Preview"
                    >
                      <Eye className="w-3.5 h-3.5" />
                    </button>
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
                  onClick={() => setIsDepositModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingDeposit}
                  className="px-5 py-2 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 shadow-md shadow-emerald-600/20 active:scale-95 transition-all cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed inline-flex items-center gap-1.5"
                >
                  {isSubmittingDeposit && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{isSubmittingDeposit ? 'Depositing...' : 'Confirm Deposit'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Deposit History with Excel / PDF Export & Search Suggestions */}
      {historyGoal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/60 backdrop-blur-sm animate-fade-in">
          <div className="bg-white dark:bg-slate-900 rounded-[28px] p-5 sm:p-6 max-w-xl w-full border border-slate-200 dark:border-slate-800 shadow-2xl space-y-4 max-h-[92vh] flex flex-col">
            {/* Modal Header */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-10 h-10 rounded-2xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
                  <History className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-base font-extrabold text-slate-900 dark:text-white truncate">
                    Deposit History
                  </h3>
                  <p className="text-xs text-slate-400 truncate">{historyGoal.title}</p>
                </div>
              </div>

              {/* Action Buttons: Export Excel, Export PDF, Close */}
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => handleExportHistoryExcel(historyGoal)}
                  title="Export Styled Excel (.xlsx)"
                  className="px-2.5 py-1.5 rounded-xl text-xs font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/40 border border-emerald-200 dark:border-emerald-800/60 flex items-center gap-1 transition-all cursor-pointer"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
                  <span className="hidden sm:inline">Excel</span>
                </button>

                <button
                  type="button"
                  onClick={() => handlePrintHistoryPdf(historyGoal)}
                  title="Print / Save Statement PDF"
                  className="px-2.5 py-1.5 rounded-xl text-xs font-bold text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-950/60 hover:bg-indigo-100 dark:hover:bg-indigo-900/40 border border-indigo-200 dark:border-indigo-800/60 flex items-center gap-1 transition-all cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5 text-indigo-600" />
                  <span className="hidden sm:inline">PDF</span>
                </button>

                <button
                  onClick={() => setHistoryGoal(null)}
                  className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Quick Goal Overview */}
            <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-700/60 flex items-center justify-between text-xs">
              <div>
                <div className="text-[10px] text-slate-400 uppercase font-semibold">Total Saved</div>
                <div className="text-base font-bold font-mono text-emerald-600">{formatINR(historyGoal.currentAmount)}</div>
              </div>
              <div className="text-center">
                <div className="text-[10px] text-slate-400 uppercase font-semibold">Progress</div>
                <div className="text-sm font-bold text-indigo-600">
                  {historyGoal.targetAmount > 0
                    ? `${Math.round((historyGoal.currentAmount / historyGoal.targetAmount) * 100)}%`
                    : '0%'}
                </div>
              </div>
              <div className="text-right">
                <div className="text-[10px] text-slate-400 uppercase font-semibold">Target Goal</div>
                <div className="text-sm font-bold font-mono text-slate-700 dark:text-slate-300">{formatINR(historyGoal.targetAmount)}</div>
              </div>
            </div>

            {/* Attached Goal Document (if any) */}
            {historyGoal.documentUrl && (
              <div className="p-2.5 rounded-xl bg-indigo-50/70 dark:bg-indigo-950/40 border border-indigo-200/70 dark:border-indigo-800/60 flex items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 truncate">
                  <Paperclip className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
                  <span className="font-semibold text-slate-800 dark:text-slate-200 truncate">
                    Goal Document: {historyGoal.documentName || 'Attached File'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setPreviewFile({
                      url: historyGoal.documentUrl!,
                      name: historyGoal.documentName || `${historyGoal.title}_Doc`,
                      type: historyGoal.documentType || 'file',
                    })
                  }
                  className="px-2.5 py-1 rounded-lg text-xs font-bold text-indigo-600 dark:text-indigo-400 bg-white dark:bg-slate-800 hover:bg-indigo-50 border border-indigo-200 dark:border-indigo-800 flex items-center gap-1 cursor-pointer shrink-0"
                >
                  <Eye className="w-3.5 h-3.5" />
                  Preview
                </button>
              </div>
            )}

            {/* Search Input & Live Suggestions Bar */}
            <div className="space-y-2">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={historySearchTerm}
                  onChange={(e) => setHistorySearchTerm(e.target.value)}
                  placeholder="Search by amount, note, date or receipt..."
                  className="w-full pl-9 pr-8 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
                {historySearchTerm && (
                  <button
                    onClick={() => setHistorySearchTerm('')}
                    className="p-1 rounded text-slate-400 hover:text-slate-600 absolute right-2.5 top-1/2 -translate-y-1/2"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {/* Suggestions chips */}
              {historySearchSuggestions.length > 0 && !historySearchTerm && (
                <div className="flex items-center gap-1.5 flex-wrap text-[10px]">
                  <span className="text-slate-400 font-medium">Quick Suggestions:</span>
                  {historySearchSuggestions.map((tag, sIdx) => (
                    <button
                      key={sIdx}
                      onClick={() => setHistorySearchTerm(tag)}
                      className="px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-indigo-50 hover:text-indigo-600 dark:hover:bg-slate-700 cursor-pointer transition-colors"
                    >
                      {tag}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Deposits List */}
            <div className="flex-1 overflow-y-auto space-y-2 pr-1 min-h-[160px]">
              {filteredHistoryDeposits.length === 0 ? (
                historySearchTerm ? (
                  <div className="p-8 text-center text-xs text-slate-400 space-y-1">
                    <p>No deposit transactions found matching "{historySearchTerm}"</p>
                    <button
                      onClick={() => setHistorySearchTerm('')}
                      className="text-indigo-600 dark:text-indigo-400 underline font-semibold cursor-pointer"
                    >
                      Clear Search
                    </button>
                  </div>
                ) : historyGoal.currentAmount > 0 ? (
                  <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/40 dark:border-slate-700/40 flex items-center justify-between">
                    <div>
                      <div className="text-xs font-bold text-slate-800 dark:text-slate-200">Initial Reserve Fund</div>
                      <div className="text-[10px] text-slate-400">{formatDate(historyGoal.createdAt)}</div>
                    </div>
                    <div className="text-sm font-black font-mono text-emerald-600">
                      +{formatINR(historyGoal.currentAmount)}
                    </div>
                  </div>
                ) : (
                  <div className="p-8 text-center text-xs text-slate-400">
                    No deposit entries recorded yet.
                  </div>
                )
              ) : (
                filteredHistoryDeposits.map((dep, idx) => (
                  <div
                    key={dep.id || idx}
                    className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/60 dark:border-slate-700/60 flex items-center justify-between gap-3 text-xs hover:border-indigo-300 dark:hover:border-indigo-700 transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-slate-800 dark:text-slate-200 font-mono">
                          +{formatINR(dep.amount)}
                        </span>
                        <span className="text-[10px] text-slate-400">
                          {formatDate(dep.date || dep.createdAt)}
                        </span>
                      </div>
                      {dep.notes && (
                        <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                          {dep.notes}
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      {dep.receiptUrl ? (
                        <button
                          type="button"
                          onClick={() =>
                            setPreviewFile({
                              url: dep.receiptUrl!,
                              name: dep.receiptName || `Receipt_${formatDate(dep.date)}`,
                              type: dep.receiptType || 'file',
                            })
                          }
                          className="px-2.5 py-1 rounded-xl text-[11px] font-bold text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/60 hover:bg-indigo-100 flex items-center gap-1 transition-colors cursor-pointer"
                          title="Preview Receipt / PDF"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Receipt</span>
                        </button>
                      ) : (
                        <span className="text-[10px] text-slate-400 italic">No receipt</span>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Bottom Actions */}
            <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <button
                type="button"
                onClick={() => {
                  const target = historyGoal;
                  setHistoryGoal(null);
                  handleOpenDepositModal(target);
                }}
                className="px-3.5 py-2 rounded-xl text-xs font-bold text-white fintech-gradient-primary shadow-sm flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Add More Funds
              </button>

              <button
                type="button"
                onClick={() => setHistoryGoal(null)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Hidden Container for Isolated PDF Printing */}
      {historyGoal && (
        <div id="printable-savings-statement" className="hidden">
          <div id="top-statement" className="header-bar">
            <div>
              <div className="biz-name">{settings.businessName || 'Business Enterprise'}</div>
              <div style={{ fontSize: '11px', color: '#64748b', marginTop: '2px' }}>
                {settings.businessAddress && `${settings.businessAddress} • `}Phone: {settings.businessPhone || 'N/A'}
              </div>
            </div>
            <div style={{ textAlign: 'right' }}>
              <span className="badge">{historyGoal.category}</span>
              <div style={{ fontSize: '11px', color: '#64748b', marginTop: '4px' }}>
                Date: {new Date().toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
              </div>
            </div>
          </div>

          <div style={{ margin: '14px 0 8px 0' }}>
            <h2 style={{ margin: 0, fontSize: '18px', color: '#0f172a' }}>{historyGoal.title}</h2>
            {historyGoal.notes && (
              <p style={{ margin: '4px 0 0 0', fontSize: '11px', color: '#475569' }}>{historyGoal.notes}</p>
            )}
          </div>

          <div className="summary-grid">
            <div className="summary-card">
              <div className="label">Target Amount</div>
              <div className="val">{formatINR(historyGoal.targetAmount)}</div>
            </div>
            <div className="summary-card">
              <div className="label">Total Saved</div>
              <div className="val green">{formatINR(historyGoal.currentAmount)}</div>
            </div>
            <div className="summary-card">
              <div className="label">Achieved</div>
              <div className="val">
                {historyGoal.targetAmount > 0
                  ? `${Math.round((historyGoal.currentAmount / historyGoal.targetAmount) * 100)}%`
                  : '0%'}
              </div>
            </div>
            <div className="summary-card">
              <div className="label">Target Date</div>
              <div className="val">{formatDate(historyGoal.deadline)}</div>
            </div>
          </div>

          <table>
            <thead>
              <tr>
                <th style={{ width: '40px', textAlign: 'center' }}>#</th>
                <th style={{ width: '110px' }}>Date</th>
                <th style={{ width: '130px' }}>Amount</th>
                <th>Particulars / Notes</th>
                <th style={{ width: '130px', textAlign: 'center' }}>Receipt Status</th>
              </tr>
            </thead>
            <tbody>
              {(!historyGoal.deposits || historyGoal.deposits.length === 0) ? (
                historyGoal.currentAmount > 0 ? (
                  <tr>
                    <td style={{ textAlign: 'center' }}>1</td>
                    <td>{formatDate(historyGoal.createdAt)}</td>
                    <td className="amount">+{formatINR(historyGoal.currentAmount)}</td>
                    <td>Initial Reserve Deposit</td>
                    <td style={{ textAlign: 'center', color: '#94a3b8' }}>N/A</td>
                  </tr>
                ) : (
                  <tr>
                    <td colSpan={5} style={{ textAlign: 'center', padding: '16px', color: '#94a3b8' }}>
                      No deposit entries recorded yet.
                    </td>
                  </tr>
                )
              ) : (
                historyGoal.deposits.map((dep, idx) => {
                  const isImg = dep.receiptType === 'image' || dep.receiptUrl?.startsWith('data:image/');
                  const isPdf = dep.receiptType === 'pdf' || dep.receiptUrl?.startsWith('data:application/pdf');
                  const typeLabel = isImg ? 'IMAGE' : isPdf ? 'PDF' : (dep.receiptType?.toUpperCase() || 'FILE');

                  return (
                    <tr key={dep.id || idx}>
                      <td style={{ textAlign: 'center' }}>{idx + 1}</td>
                      <td>{formatDate(dep.date || dep.createdAt)}</td>
                      <td className="amount">+{formatINR(dep.amount)}</td>
                      <td>{dep.notes || 'Reserve Fund Contribution'}</td>
                      <td style={{ textAlign: 'center' }}>
                        {dep.receiptUrl ? (
                          <a
                            href={`#receipt-doc-${idx + 1}`}
                            style={{
                              color: '#2563eb',
                              fontWeight: 700,
                              textDecoration: 'underline',
                              cursor: 'pointer',
                            }}
                          >
                            Attached ({typeLabel})
                          </a>
                        ) : (
                          <span style={{ color: '#94a3b8' }}>No Attachment</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>

          {/* Attached Receipts & Proof Documents Gallery in PDF */}
          {historyGoal.deposits?.some((d) => Boolean(d.receiptUrl)) && (
            <div style={{ marginTop: '36px', pageBreakBefore: 'always' }}>
              <div
                style={{
                  borderBottom: '2px solid #2563eb',
                  paddingBottom: '8px',
                  marginBottom: '18px',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                }}
              >
                <h3 style={{ margin: 0, fontSize: '15px', fontWeight: 800, color: '#1e3a8a' }}>
                  Attached Receipts & Proof Documents
                </h3>
                <a
                  href="#top-statement"
                  style={{ fontSize: '11px', color: '#2563eb', textDecoration: 'underline', fontWeight: 600 }}
                >
                  ↑ Return to Statement
                </a>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '22px' }}>
                {historyGoal.deposits.map((dep, idx) => {
                  if (!dep.receiptUrl) return null;
                  const isPdf = dep.receiptType === 'pdf' || dep.receiptUrl.startsWith('data:application/pdf');

                  return (
                    <div
                      key={dep.id || idx}
                      id={`receipt-doc-${idx + 1}`}
                      style={{
                        padding: '16px',
                        border: '1px solid #cbd5e1',
                        borderRadius: '12px',
                        background: '#f8fafc',
                        pageBreakInside: 'avoid',
                      }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          borderBottom: '1px solid #e2e8f0',
                          paddingBottom: '8px',
                          marginBottom: '10px',
                        }}
                      >
                        <div>
                          <span style={{ fontSize: '13px', fontWeight: 800, color: '#0f172a' }}>
                            #{idx + 1} Deposit Receipt Proof
                          </span>
                          <span style={{ fontSize: '11px', color: '#64748b', marginLeft: '10px' }}>
                            Date: {formatDate(dep.date || dep.createdAt)}
                          </span>
                          {dep.receiptName && (
                            <span
                              style={{
                                fontSize: '10px',
                                color: '#4338ca',
                                background: '#e0e7ff',
                                padding: '2px 8px',
                                borderRadius: '4px',
                                marginLeft: '8px',
                                fontWeight: 600,
                              }}
                            >
                              {dep.receiptName}
                            </span>
                          )}
                        </div>
                        <div style={{ fontSize: '14px', fontWeight: 800, color: '#15803d', fontFamily: 'monospace' }}>
                          +{formatINR(dep.amount)}
                        </div>
                      </div>

                      {dep.notes && (
                        <div style={{ fontSize: '11px', color: '#475569', marginBottom: '10px' }}>
                          <strong>Particulars:</strong> {dep.notes}
                        </div>
                      )}

                      <div
                        style={{
                          textAlign: 'center',
                          background: '#ffffff',
                          border: '1px solid #e2e8f0',
                          borderRadius: '8px',
                          padding: '12px',
                        }}
                      >
                        {isPdf ? (
                          <div style={{ padding: '20px', textAlign: 'center' }}>
                            <div style={{ fontSize: '32px', marginBottom: '4px' }}>📄</div>
                            <div style={{ fontSize: '13px', fontWeight: 700, color: '#1e293b' }}>
                              {dep.receiptName || 'PDF Document Receipt'}
                            </div>
                            <div style={{ fontSize: '11px', color: '#64748b', marginTop: '4px' }}>
                              PDF attachment verified with deposit record
                            </div>
                          </div>
                        ) : (
                          /* eslint-disable-next-line @next/next/no-img-element */
                          <img
                            src={dep.receiptUrl}
                            alt={dep.receiptName || 'Deposit Receipt Proof'}
                            style={{
                              maxWidth: '100%',
                              maxHeight: '480px',
                              objectFit: 'contain',
                              borderRadius: '6px',
                              display: 'block',
                              margin: '0 auto',
                            }}
                          />
                        )}
                      </div>

                      <div
                        style={{
                          marginTop: '10px',
                          display: 'flex',
                          justifyContent: 'space-between',
                          fontSize: '10px',
                          color: '#64748b',
                        }}
                      >
                        <span>Verified Reserve Fund Deposit Proof</span>
                        <a href="#top-statement" style={{ color: '#2563eb', textDecoration: 'underline', fontWeight: 600 }}>
                          ↑ Return to Statement Table
                        </a>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <div className="footer">
            <span>{settings?.websiteName || 'SmartKhata'} • Official Digital Reserve Fund Ledger</span>
            <span>Verified System Record</span>
          </div>
        </div>
      )}

      {/* Modal: Document / Image / PDF Preview */}
      {previewFile && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/75 backdrop-blur-md animate-fade-in">
          <div className="bg-white dark:bg-slate-900 rounded-[28px] p-5 sm:p-6 max-w-2xl w-full border border-slate-200 dark:border-slate-800 shadow-2xl space-y-4 max-h-[94vh] flex flex-col">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 truncate">
                <FileText className="w-5 h-5 text-indigo-500 shrink-0" />
                <h3 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white truncate">
                  {previewFile.name}
                </h3>
              </div>
              <button
                onClick={() => setPreviewFile(null)}
                className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-auto rounded-2xl bg-slate-100 dark:bg-slate-950 flex items-center justify-center min-h-[300px]">
              {previewFile.url.startsWith('data:application/pdf') || previewFile.type === 'pdf' ? (
                <iframe
                  src={previewFile.url}
                  title={previewFile.name}
                  className="w-full h-[65vh] border-0 rounded-2xl"
                />
              ) : previewFile.url.startsWith('data:image/') || previewFile.type === 'image' ? (
                /* eslint-disable-next-line @next/next/no-img-element */
                <img
                  src={previewFile.url}
                  alt={previewFile.name}
                  className="max-h-[65vh] max-w-full object-contain rounded-2xl shadow-sm"
                />
              ) : (
                <div className="p-8 text-center space-y-2">
                  <FileText className="w-12 h-12 text-slate-400 mx-auto" />
                  <p className="text-xs text-slate-500">Document preview not directly renderable</p>
                </div>
              )}
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800">
              <span className="text-[11px] text-slate-400 uppercase font-bold">
                {previewFile.type} Preview
              </span>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => handleDownloadFile(previewFile.url, previewFile.name)}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-white fintech-gradient-primary flex items-center gap-1.5 shadow-sm active:scale-95 transition-all cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download
                </button>
                <button
                  onClick={() => setPreviewFile(null)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Confirm Delete Goal */}
      {goalToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
          <div className="bg-white dark:bg-slate-900 rounded-[28px] p-6 max-w-sm w-full border border-slate-200 dark:border-slate-800 shadow-2xl space-y-4">
            <div className="flex items-center gap-3 text-rose-600 dark:text-rose-400">
              <div className="w-10 h-10 rounded-2xl bg-rose-50 dark:bg-rose-950/60 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white">Delete Reserve Fund</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">Are you sure you want to delete this fund?</p>
              </div>
            </div>

            <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/60 dark:border-slate-700/60 text-xs space-y-1">
              <div className="font-bold text-slate-800 dark:text-slate-200">{goalToDelete.title}</div>
              <div className="text-slate-500 dark:text-slate-400 flex justify-between">
                <span>Category: {goalToDelete.category}</span>
                <span className="font-mono font-bold text-slate-700 dark:text-slate-300">{formatINR(goalToDelete.currentAmount)}</span>
              </div>
            </div>

            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              This will remove the reserve fund record from your cloud and local storage. This action cannot be undone.
            </p>

            <div className="pt-2 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setGoalToDelete(null)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 shadow-md shadow-rose-600/20 active:scale-95 transition-all flex items-center gap-1.5 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Delete Fund
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Category Management Modal (Add / Remove Savings Categories) */}
      {isCategoryModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-md animate-in fade-in">
          <div className="bg-white dark:bg-slate-900 rounded-[28px] p-6 max-w-md w-full border border-slate-200 dark:border-slate-800 shadow-2xl space-y-4 text-left">
            
            {/* Modal Header */}
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-2xl bg-indigo-500/10 dark:bg-indigo-500/20 text-indigo-600 dark:text-indigo-400 flex items-center justify-center border border-indigo-500/20 shrink-0">
                  <Tags className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                    <span>Manage Savings Categories</span>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-800 font-bold">
                      {savingsCategories.length} Total
                    </span>
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Category add ya remove karein, ye Create Goal me turant show hongi.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsCategoryModalOpen(false)}
                className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-400 hover:text-slate-600 dark:hover:text-white flex items-center justify-center transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Add New Category Form */}
            <form onSubmit={handleAddCategory} className="flex items-center gap-2">
              <input
                type="text"
                value={newCategoryInput}
                onChange={(e) => setNewCategoryInput(e.target.value)}
                placeholder="New Category (e.g. GST Reserve, Marketing)..."
                className="flex-1 px-3.5 py-2.5 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 font-medium"
              />
              <button
                type="submit"
                disabled={!newCategoryInput.trim()}
                className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 text-white font-bold text-xs flex items-center gap-1.5 shadow-md shadow-indigo-600/20 active:scale-95 transition-all cursor-pointer shrink-0"
              >
                <Plus className="w-4 h-4" />
                <span>Add</span>
              </button>
            </form>

            {/* Category Tags List */}
            <div className="space-y-2">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Active Categories ({savingsCategories.length})
              </div>
              <div className="flex flex-wrap gap-2 max-h-56 overflow-y-auto p-3 rounded-2xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800">
                {savingsCategories.map((cat) => (
                  <div
                    key={cat}
                    className="group inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700 text-xs font-semibold shadow-sm hover:border-indigo-300 dark:hover:border-indigo-600 transition-all"
                  >
                    <Tag className="w-3 h-3 text-indigo-500" />
                    <span>{cat}</span>
                    <button
                      type="button"
                      onClick={() => handleRemoveCategory(cat)}
                      className="ml-1 text-slate-400 hover:text-rose-500 p-0.5 rounded transition-colors cursor-pointer"
                      title={`Remove "${cat}"`}
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Modal Footer Actions */}
            <div className="pt-2 flex items-center justify-between border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={handleResetCategories}
                className="text-xs text-slate-500 hover:text-slate-800 dark:hover:text-slate-300 font-medium flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Reset Defaults</span>
              </button>

              <button
                type="button"
                onClick={() => setIsCategoryModalOpen(false)}
                className="px-5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-slate-100 dark:hover:bg-white text-white dark:text-slate-900 font-bold text-xs transition-colors cursor-pointer"
              >
                Done
              </button>
            </div>

          </div>
        </div>
      )}

      {/* Export Reserve Funds Modal (All, Single, or Checkboxes) */}
      {isExportModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-md animate-in fade-in">
          <div className="bg-white dark:bg-slate-900 rounded-[28px] p-6 max-w-lg w-full border border-slate-200 dark:border-slate-800 shadow-2xl space-y-4 text-left">
            
            {/* Header */}
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-2xl bg-indigo-500/10 dark:bg-indigo-500/20 text-indigo-600 dark:text-indigo-400 flex items-center justify-center border border-indigo-500/20 shrink-0">
                  <FileDown className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                    <span>Export Reserve Funds</span>
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800 font-bold">
                      {getGoalsToExport().length} Selected
                    </span>
                  </h3>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    PDF statement ya Excel (.xlsx) me download karein.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsExportModalOpen(false)}
                className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-400 hover:text-slate-600 dark:hover:text-white flex items-center justify-center transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Scope Selection Tabs */}
            <div className="space-y-1.5">
              <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider">
                Select Export Scope
              </label>
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => setExportScope('all')}
                  className={`py-2 px-3 rounded-xl text-xs font-bold transition-all border cursor-pointer ${
                    exportScope === 'all'
                      ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm shadow-indigo-600/30'
                      : 'bg-slate-50 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-indigo-400'
                  }`}
                >
                  All Funds ({savingsGoals.length})
                </button>
                <button
                  type="button"
                  onClick={() => setExportScope('selected')}
                  className={`py-2 px-3 rounded-xl text-xs font-bold transition-all border cursor-pointer ${
                    exportScope === 'selected'
                      ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm shadow-indigo-600/30'
                      : 'bg-slate-50 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-indigo-400'
                  }`}
                >
                  Checkboxes ({selectedGoalIds.length})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setExportScope('single');
                    if (!singleSelectedGoalId && savingsGoals.length > 0) {
                      setSingleSelectedGoalId(savingsGoals[0].id);
                    }
                  }}
                  className={`py-2 px-3 rounded-xl text-xs font-bold transition-all border cursor-pointer ${
                    exportScope === 'single'
                      ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm shadow-indigo-600/30'
                      : 'bg-slate-50 dark:bg-slate-800/80 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-indigo-400'
                  }`}
                >
                  Single Fund
                </button>
              </div>
            </div>

            {/* Scope Specific Details */}
            {exportScope === 'single' && (
              <div className="space-y-1.5 p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Choose Fund from Dropdown:
                </label>
                <select
                  value={singleSelectedGoalId}
                  onChange={(e) => setSingleSelectedGoalId(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-slate-900 dark:text-white font-medium"
                >
                  {savingsGoals.map(g => (
                    <option key={g.id} value={g.id}>
                      {g.title} ({g.category}) • {formatINR(g.currentAmount)} of {formatINR(g.targetAmount)}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {exportScope === 'selected' && (
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-[11px] font-semibold text-slate-500">
                    Tick funds to include ({selectedGoalIds.length} of {savingsGoals.length} checked):
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedGoalIds(savingsGoals.map(g => g.id))}
                      className="text-[10px] text-indigo-600 dark:text-indigo-400 font-bold hover:underline cursor-pointer"
                    >
                      Select All
                    </button>
                    <span className="text-slate-300 dark:text-slate-700">•</span>
                    <button
                      type="button"
                      onClick={() => setSelectedGoalIds([])}
                      className="text-[10px] text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 font-bold cursor-pointer"
                    >
                      Clear
                    </button>
                  </div>
                </div>

                <div className="max-h-48 overflow-y-auto space-y-1.5 p-2 rounded-xl bg-slate-50 dark:bg-slate-950/50 border border-slate-200 dark:border-slate-800">
                  {savingsGoals.map(g => {
                    const isChecked = selectedGoalIds.includes(g.id);
                    return (
                      <div
                        key={g.id}
                        onClick={() => toggleGoalSelection(g.id)}
                        className={`flex items-center justify-between p-2 rounded-lg cursor-pointer transition-colors text-xs ${
                          isChecked
                            ? 'bg-indigo-50 dark:bg-indigo-950/40 text-indigo-900 dark:text-indigo-200 border border-indigo-200 dark:border-indigo-800/50'
                            : 'hover:bg-slate-100 dark:hover:bg-slate-800/60 text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <div className={`w-4 h-4 rounded flex items-center justify-center border shrink-0 ${isChecked ? 'bg-indigo-600 border-indigo-600 text-white' : 'border-slate-400'}`}>
                            {isChecked && <Check className="w-3 h-3 stroke-[3]" />}
                          </div>
                          <span className="font-semibold truncate">{g.title}</span>
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400 font-mono shrink-0">
                            {g.category}
                          </span>
                        </div>
                        <span className="font-mono text-emerald-600 font-bold shrink-0 ml-2">
                          {formatINR(g.currentAmount)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Live KPI Summary Card */}
            {(() => {
              const goalsToExport = getGoalsToExport();
              const sumTarget = goalsToExport.reduce((s, g) => s + g.targetAmount, 0);
              const sumSaved = goalsToExport.reduce((s, g) => s + g.currentAmount, 0);
              const prog = sumTarget > 0 ? Math.round((sumSaved / sumTarget) * 100) : 0;
              return (
                <div className="p-3.5 rounded-2xl bg-gradient-to-br from-emerald-500/10 via-indigo-500/5 to-cyan-500/10 border border-emerald-500/20 flex items-center justify-between text-xs">
                  <div>
                    <div className="text-[10px] font-bold text-slate-400 uppercase">Exporting Reserves</div>
                    <div className="text-base font-extrabold font-mono text-emerald-600">{formatINR(sumSaved)}</div>
                    <div className="text-[10px] text-slate-500">Target: {formatINR(sumTarget)} ({prog}%)</div>
                  </div>
                  <div className="text-right">
                    <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-300/40 font-mono">
                      {goalsToExport.length} Fund{goalsToExport.length > 1 ? 's' : ''} Included
                    </span>
                  </div>
                </div>
              );
            })()}

            {/* Export Format Action Buttons */}
            <div className="pt-2 flex items-center justify-between border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setIsExportModalOpen(false)}
                className="px-4 py-2.5 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                Cancel
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleExportSavingsPdf}
                  disabled={isExportingSavings || getGoalsToExport().length === 0}
                  className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl font-bold text-xs text-white bg-indigo-600 hover:bg-indigo-500 shadow-md shadow-indigo-600/30 active:scale-95 transition-all cursor-pointer disabled:opacity-40"
                >
                  <Printer className="w-4 h-4" />
                  <span>Export PDF</span>
                </button>

                <button
                  type="button"
                  onClick={handleExportSavingsExcel}
                  disabled={isExportingSavings || getGoalsToExport().length === 0}
                  className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl font-bold text-xs text-white bg-emerald-600 hover:bg-emerald-500 shadow-md shadow-emerald-600/30 active:scale-95 transition-all cursor-pointer disabled:opacity-40"
                >
                  {isExportingSavings ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileSpreadsheet className="w-4 h-4" />}
                  <span>{isExportingSavings ? 'Exporting...' : 'Export Excel (.xlsx)'}</span>
                </button>
              </div>
            </div>

          </div>
        </div>
      )}

    </div>
  );
}
