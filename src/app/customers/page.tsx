'use client';

import React, { useState, useMemo, useRef, useEffect } from 'react';
import Link from 'next/link';
import { useApp } from '@/context/AppContext';
import Loading from '@/components/Loading';
import { formatINR, formatDate, buildUpiUri, getQrCodeUrl } from '@/lib/utils';
import { getActiveCurrency, t } from '@/lib/i18n';
import { Customer, CustomerDriveFolder, CustomerDriveFile, CustomerBankAccount, CustomerUpiDetail } from '@/types';
import { StorageService } from '@/services/storage';
import { uploadToDriveFiles, deleteFromDriveFiles, renameInDriveFiles } from '@/lib/driveUploadClient';
import {
  Users,
  Search,
  Plus,
  Phone,
  Mail,
  Building,
  MapPin,
  Star,
  QrCode,
  Share2,
  Edit2,
  Trash2,
  ShieldCheck,
  CreditCard,
  X,
  FileText,
  BookOpen,
  HardDrive,
  Folder,
  FolderPlus,
  FolderOpen,
  Upload,
  Download,
  Eye,
  Pencil,
  ArrowLeft,
  ChevronRight,
  File,
  Image as ImageIcon,
  Check,
  LayoutGrid,
  List as ListIcon,
  CheckSquare,
  Square,
  Camera,
  User,
  Landmark,
  Copy,
  Scissors,
  ClipboardPaste,
  Loader2,
  RotateCcw,
  BadgeCheck,
  AlertTriangle,
} from 'lucide-react';

const POPULAR_BANKS = [
  'State Bank of India (SBI)',
  'HDFC Bank',
  'ICICI Bank',
  'Punjab National Bank (PNB)',
  'Bank of Baroda (BOB)',
  'Axis Bank',
  'Kotak Mahindra Bank',
  'Canara Bank',
  'Union Bank of India',
  'IndusInd Bank',
  'Bank of India',
  'Central Bank of India',
  'Indian Bank',
  'YES Bank',
  'IDBI Bank',
  'Federal Bank',
  'IDFC FIRST Bank',
  'Bandhan Bank',
  'Other Bank',
];

const UPI_APPS = [
  'Google Pay',
  'PhonePe',
  'Paytm',
  'BHIM UPI',
  'Amazon Pay',
  'CRED',
  'WhatsApp Pay',
  'Other',
];

function WindowsFolderIcon({ className = "w-12 h-12" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M4 11C4 8.79086 5.79086 7 8 7H18.5C19.8261 7 21.0979 7.52678 22.0355 8.46447L24.5711 11H40C42.2091 11 44 12.7909 44 15V18H4V11Z" fill="#F59E0B" />
      <path d="M4 16H44V38C44 40.2091 42.2091 42 40 42H8C5.79086 42 4 40.2091 4 38V16Z" fill="#FBBF24" />
      <path d="M4 17C4 16.4477 4.44772 16 5 16H43C43.5523 16 44 16.4477 44 17V19H4V17Z" fill="#FEF08A" fillOpacity="0.8" />
      <path d="M8 22H24" stroke="#D97706" strokeWidth="2" strokeLinecap="round" strokeOpacity="0.4" />
    </svg>
  );
}

function formatFileSize(bytes: number): string {
  if (!bytes || bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
}

function formatFullDateTime(isoString?: string): string {
  if (!isoString) return '';
  const d = new Date(isoString);
  if (isNaN(d.getTime())) return isoString;
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  });
}

export default function CustomersPage() {
  const {
    customers,
    saveCustomer,
    deleteCustomer,
    restoreCustomer,
    hardDeleteCustomer,
    openCollectModal,
    transactions,
    settings,
    currentUser,
    profile,
    addToast,
    syncWithDatabase,
    loadUserDataFromCloud,
    activeCurrency,
    activeLanguage,
  } = useApp();

  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [activeCustomer, setActiveCustomer] = useState<Customer | null>(null);
  const [peerDeleteBlockModal, setPeerDeleteBlockModal] = useState<{ open: boolean; merchantName: string }>({
    open: false,
    merchantName: '',
  });

  const isBlockedByPeerFirstTxn = (cust: Customer): boolean => {
    const normPhone = (cust.phone || '').replace(/\D/g, '').slice(-10);
    const custTxns = transactions
      .filter((t) => {
        if (!t) return false;
        if (String(t.customerId || '') === String(cust.id)) return true;
        if (cust.id.startsWith('peer_cust_') && String(t.customerId || '') === cust.id.replace('peer_cust_', '')) return true;
        const tPhone = (t.customerPhone || t.peerPhone || '').replace(/\D/g, '').slice(-10);
        if (normPhone && tPhone && normPhone === tPhone) return true;
        return false;
      })
      .sort((a, b) => {
        const timeA = new Date(a.date).getTime();
        const timeB = new Date(b.date).getTime();
        if (timeA !== timeB) return timeA - timeB;
        return (a.createdAt ? new Date(a.createdAt).getTime() : 0) - (b.createdAt ? new Date(b.createdAt).getTime() : 0);
      });
    const firstTxn = custTxns[0];
    return Boolean(
      firstTxn &&
        (firstTxn.id.startsWith('peer_txn_') ||
          (Array.isArray(firstTxn.tags) && firstTxn.tags.includes('__p2p_peer')))
    );
  };

  // Customer Cloud Drive State
  const [driveCustomer, setDriveCustomer] = useState<Customer | null>(null);
  const [driveFolders, setDriveFolders] = useState<CustomerDriveFolder[]>([]);
  const [driveFiles, setDriveFiles] = useState<CustomerDriveFile[]>([]);
  const [currentFolderId, setCurrentFolderId] = useState<string | null>(null);
  const [driveSearch, setDriveSearch] = useState('');
  const [driveViewMode, setDriveViewMode] = useState<'grid' | 'list'>('grid');

  // Multi-Select State
  const [selectedFileIds, setSelectedFileIds] = useState<string[]>([]);
  const [selectedFolderIds, setSelectedFolderIds] = useState<string[]>([]);

  // Drive Clipboard for Copy / Cut / Paste
  const [driveClipboard, setDriveClipboard] = useState<{
    operation: 'copy' | 'cut';
    fileIds: string[];
    folderIds: string[];
    sourceCustomerId: string;
    sourceFolderId: string | null;
  } | null>(null);

  // New folder modal
  const [isNewFolderModalOpen, setIsNewFolderModalOpen] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');

  // Rename modal
  const [renamingItem, setRenamingItem] = useState<{ type: 'folder' | 'file'; id: string; name: string } | null>(null);
  const [renameValue, setRenameValue] = useState('');

  // File preview modal
  const [previewFile, setPreviewFile] = useState<CustomerDriveFile | null>(null);

  // Hidden File & Folder input refs
  const driveFileInputRef = useRef<HTMLInputElement>(null);
  const driveFolderInputRef = useRef<HTMLInputElement>(null);

  // Live Upload Progress inside Customer Cloud Drive Modal
  const [driveUploadProgress, setDriveUploadProgress] = useState<any>(null);

  // Customer Bank Accounts & UPI Modal State
  const [bankCustomer, setBankCustomer] = useState<Customer | null>(null);
  const [bankAccounts, setBankAccounts] = useState<CustomerBankAccount[]>([]);
  const [upiDetails, setUpiDetails] = useState<CustomerUpiDetail[]>([]);
  const [isBankModalOpen, setIsBankModalOpen] = useState(false);
  const [activeBankTab, setActiveBankTab] = useState<'accounts' | 'upi'>('accounts');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Bank Form State
  const [isAddingAccount, setIsAddingAccount] = useState(false);
  const [bankFormName, setBankFormName] = useState('State Bank of India (SBI)');
  const [bankFormCustomName, setBankFormCustomName] = useState('');
  const [bankFormHolder, setBankFormHolder] = useState('');
  const [bankFormAccNumber, setBankFormAccNumber] = useState('');
  const [bankFormIfsc, setBankFormIfsc] = useState('');
  const [bankFormBranch, setBankFormBranch] = useState('');
  const [bankFormType, setBankFormType] = useState<'Savings' | 'Current' | 'Corporate'>('Savings');

  // UPI Form State
  const [isAddingUpi, setIsAddingUpi] = useState(false);
  const [upiFormId, setUpiFormId] = useState('');
  const [upiFormHolder, setUpiFormHolder] = useState('');
  const [upiFormApp, setUpiFormApp] = useState('Google Pay');
  const [upiFormQrImage, setUpiFormQrImage] = useState<string | null>(null);
  const upiQrInputRef = useRef<HTMLInputElement>(null);

  // Enlarged QR modal
  const [enlargedQr, setEnlargedQr] = useState<{ upiId: string; qrUrl: string; holderName?: string; appName?: string } | null>(null);

  // Modal State for Add / Edit
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formAvatar, setFormAvatar] = useState<string | null>(null);
  const [formDriveAvatarId, setFormDriveAvatarId] = useState<string | null>(null);
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
  const [isSavingCustomer, setIsSavingCustomer] = useState(false);
  const avatarInputRef = useRef<HTMLInputElement>(null);
  const [formName, setFormName] = useState('');
  const [formPhone, setFormPhone] = useState('');
  const [formEmail, setFormEmail] = useState('');
  const [formBusiness, setFormBusiness] = useState('');
  const [formGst, setFormGst] = useState('');
  const [formAddress, setFormAddress] = useState('');
  const [formCity, setFormCity] = useState('');
  const [formCreditLimit, setFormCreditLimit] = useState('150000');
  const [formCategory, setFormCategory] = useState<'VIP' | 'Regular' | 'Wholesale' | 'Retail' | 'Merchant'>('Regular');
  const [formRating, setFormRating] = useState('5');
  const [formNotes, setFormNotes] = useState('');
  const [isP2PMatched, setIsP2PMatched] = useState(false);
  const [matchedPeer, setMatchedPeer] = useState<any>(null);
  const [isCheckingPhone, setIsCheckingPhone] = useState(false);

  // Customer Profile Photo Review / Change / Delete Modal State
  const [reviewAvatarCustomer, setReviewAvatarCustomer] = useState<Customer | null>(null);
  const [isUpdatingAvatarInReview, setIsUpdatingAvatarInReview] = useState(false);
  const reviewAvatarInputRef = useRef<HTMLInputElement>(null);

  const handleOpenAvatarReview = (cust: Customer) => {
    setReviewAvatarCustomer(cust);
  };

  // Helper to compress customer profile avatar to lightweight, fast-loading image (< 60KB)
  const compressAvatar = (file: File): Promise<string> => {
    return new Promise((resolve) => {
      if (!file.type.startsWith('image/')) {
        const reader = new FileReader();
        reader.onload = (e) => resolve((e.target?.result as string) || '');
        reader.readAsDataURL(file);
        return;
      }
      const reader = new FileReader();
      reader.onload = (e) => {
        const img = new Image();
        img.onload = () => {
          const MAX_SIZE = 400;
          let width = img.width;
          let height = img.height;
          if (width > height) {
            if (width > MAX_SIZE) {
              height = Math.round((height * MAX_SIZE) / width);
              width = MAX_SIZE;
            }
          } else {
            if (height > MAX_SIZE) {
              width = Math.round((width * MAX_SIZE) / height);
              height = MAX_SIZE;
            }
          }
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.drawImage(img, 0, 0, width, height);
            const compressed = canvas.toDataURL('image/jpeg', 0.85);
            resolve(compressed);
          } else {
            resolve((e.target?.result as string) || '');
          }
        };
        img.onerror = () => resolve((e.target?.result as string) || '');
        img.src = (e.target?.result as string) || '';
      };
      reader.onerror = () => resolve('');
      reader.readAsDataURL(file);
    });
  };

  const handleChangeAvatarInReview = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !reviewAvatarCustomer) return;
    if (file.size > 15 * 1024 * 1024) {
      addToast('File too large', 'Please select an image under 15MB.', 'warning');
      return;
    }

    try {
      setIsUpdatingAvatarInReview(true);
      const compressed = await compressAvatar(file);
      const finalAvatar = compressed || '';
      let driveAvatarId = reviewAvatarCustomer.driveAvatarId;

      const isDriveActive = Boolean(
        settings.googleDriveEnabled &&
        settings.googleDriveSettings?.enabled
      );

      if (isDriveActive && finalAvatar) {
        try {
          const driveRes = await uploadToDriveFiles(
            `${reviewAvatarCustomer.name.replace(/\s+/g, '_')}_profile.jpg`,
            finalAvatar,
            'image/jpeg',
            {
              customerName: reviewAvatarCustomer.name,
              customerId: reviewAvatarCustomer.id,
              folderName: 'Profile Picture',
              category: 'Profile Picture',
              appFileId: `avatar_${reviewAvatarCustomer.id}`,
              uploadedAt: new Date().toISOString(),
            }
          );
          if (driveRes.success && driveRes.fileId) {
            driveAvatarId = driveRes.fileId;
          }
        } catch (driveErr) {
          console.warn('Optional background drive avatar upload warning:', driveErr);
        }
      }

      const updatedCustomer: Customer = {
        ...reviewAvatarCustomer,
        avatar: finalAvatar,
        avatarUrl: finalAvatar,
        driveAvatarId,
      };

      saveCustomer(updatedCustomer);
      setReviewAvatarCustomer(updatedCustomer);
      if (activeCustomer && activeCustomer.id === updatedCustomer.id) {
        setActiveCustomer(updatedCustomer);
      }
    } catch (err) {
      console.error('Error changing avatar:', err);
      addToast('Upload Failed', 'Could not update profile photo.', 'error');
    } finally {
      setIsUpdatingAvatarInReview(false);
      e.target.value = '';
    }
  };

  const handleDeleteAvatarInReview = async () => {
    if (!reviewAvatarCustomer) return;
    if (!confirm(`Are you sure you want to remove ${reviewAvatarCustomer.name}'s profile photo?`)) return;

    if (reviewAvatarCustomer.driveAvatarId) {
      deleteFromDriveFiles({ fileId: reviewAvatarCustomer.driveAvatarId });
    } else if (reviewAvatarCustomer.avatar && reviewAvatarCustomer.avatar.includes('view-file?fileId=')) {
      const match = reviewAvatarCustomer.avatar.match(/fileId=([a-zA-Z0-9_-]+)/);
      if (match) deleteFromDriveFiles({ fileId: match[1] });
    }

    const updatedCustomer: Customer = {
      ...reviewAvatarCustomer,
      avatar: undefined,
      avatarUrl: undefined,
      driveAvatarId: undefined,
    };

    saveCustomer(updatedCustomer);
    setReviewAvatarCustomer(null);
    if (activeCustomer && activeCustomer.id === updatedCustomer.id) {
      setActiveCustomer(updatedCustomer);
    }
  };

  // Handle avatar upload in customer Add/Edit modal (purely local preview until Save is clicked)
  const handleFormAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 15 * 1024 * 1024) {
        addToast('File too large', 'Please select an image under 15MB.', 'warning');
        return;
      }
      try {
        const compressedBase64 = await compressAvatar(file);
        if (compressedBase64) {
          setFormAvatar(compressedBase64);
        }
      } catch {
        const reader = new FileReader();
        reader.onload = (evt) => {
          setFormAvatar(evt.target?.result as string);
        };
        reader.readAsDataURL(file);
      }
    }
  };

  // Filtered customers
  const filteredCustomers = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    return customers.filter(c => {
      const isCustDeleted = Boolean(c.isDeleted || c.status === 'deleted');
      if (selectedCategory === 'Deleted') {
        if (!isCustDeleted) return false;
      } else {
        if (isCustDeleted) return false;
        if (selectedCategory !== 'all' && c.category !== selectedCategory) return false;
      }

      const matchSearch =
        !term ||
        c.name.toLowerCase().includes(term) ||
        c.phone.includes(term) ||
        (c.email && c.email.toLowerCase().includes(term)) ||
        (c.businessName && c.businessName.toLowerCase().includes(term)) ||
        (c.gstNumber && c.gstNumber.toLowerCase().includes(term)) ||
        (c.city && c.city.toLowerCase().includes(term));
      return matchSearch;
    });
  }, [customers, searchTerm, selectedCategory]);

  // Auto-detect registered merchant on phone number input (P2P auto-fill)
  useEffect(() => {
    if (!isModalOpen) {
      setIsP2PMatched(false);
      setMatchedPeer(null);
      return;
    }

    const cleanDigits = formPhone.replace(/\D/g, '');
    if (cleanDigits.length < 10) {
      setIsP2PMatched(false);
      setMatchedPeer(null);
      return;
    }

    let cancelled = false;
    const controller = new AbortController();

    const timer = setTimeout(async () => {
      try {
        setIsCheckingPhone(true);
        const res = await fetch(
          `/api/users/lookup?phone=${encodeURIComponent(cleanDigits)}&currentUserId=${encodeURIComponent(currentUser?.id || '')}`,
          { signal: controller.signal }
        );
        const data = await res.json();
        if (cancelled) return;
        if (data.success && data.found && data.merchant) {
          setIsP2PMatched(true);
          setMatchedPeer(data.merchant);
          // Auto fill fields
          if (data.merchant.avatarUrl) setFormAvatar(data.merchant.avatarUrl);
          if (data.merchant.name) setFormName(data.merchant.name);
          if (data.merchant.email) setFormEmail(data.merchant.email);
          if (data.merchant.businessName) setFormBusiness(data.merchant.businessName);
          if (data.merchant.businessGst) setFormGst(data.merchant.businessGst);
          setFormCategory('Merchant');
          if (data.merchant.businessAddress) {
            setFormAddress(data.merchant.businessAddress);
          }
          addToast(
            '⚡ P2P Merchant Matched',
            `Auto-filled details for ${data.merchant.name} (${data.merchant.businessName || 'Merchant'}). P2P Enabled!`,
            'success'
          );
        } else {
          setIsP2PMatched(false);
          setMatchedPeer(null);
        }
      } catch (err: any) {
        if (err?.name !== 'AbortError') {
          console.warn('Phone lookup error:', err);
        }
      } finally {
        if (!cancelled) {
          setIsCheckingPhone(false);
        }
      }
    }, 350);

    return () => {
      cancelled = true;
      controller.abort();
      clearTimeout(timer);
    };
  }, [formPhone, isModalOpen, currentUser?.id]);

  const openAddModal = () => {
    setEditingId(null);
    setFormAvatar(null);
    setFormDriveAvatarId(null);
    setIsUploadingAvatar(false);
    setIsP2PMatched(false);
    setMatchedPeer(null);
    setFormName('');
    setFormPhone('');
    setFormEmail('');
    setFormBusiness('');
    setFormGst('');
    setFormAddress('');
    setFormCity('');
    setFormCreditLimit('100000');
    setFormCategory('Regular');
    setFormRating('5');
    setFormNotes('');
    setIsModalOpen(true);
  };

  const openEditModal = (c: Customer) => {
    setEditingId(c.id);
    setFormAvatar(c.avatar || c.avatarUrl || null);
    setFormDriveAvatarId(c.driveAvatarId || null);
    setIsUploadingAvatar(false);
    setIsP2PMatched(c.category === 'Merchant' || c.id.startsWith('peer_cust_'));
    setMatchedPeer(null);
    setFormName(c.name);
    setFormPhone(c.phone);
    setFormEmail(c.email || '');
    setFormBusiness(c.businessName || '');
    setFormGst(c.gstNumber || '');
    setFormAddress(c.address || '');
    setFormCity(c.city || '');
    setFormCreditLimit(c.creditLimit.toString());
    setFormCategory(c.category);
    setFormRating(c.rating.toString());
    setFormNotes(c.notes || '');
    setIsModalOpen(true);
  };

  const handleSaveCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSavingCustomer) return;
    if (!formName.trim()) {
      addToast('Validation Error', 'Customer name is required.', 'error');
      return;
    }

    setIsSavingCustomer(true);
    try {

    const customerId = editingId || `cust_${Date.now()}`;
    const finalAvatar = formAvatar || undefined;
    let finalDriveAvatarId = formDriveAvatarId || undefined;

    const isDriveActive = Boolean(
      settings.googleDriveEnabled &&
      settings.googleDriveSettings?.enabled
    );

    // If Google Drive integration is ON and formAvatar is raw base64, back up to Drive
    if (isDriveActive && formAvatar && formAvatar.startsWith('data:')) {
      try {
        setIsUploadingAvatar(true);
        const driveRes = await uploadToDriveFiles(
          `${formName.trim().replace(/\s+/g, '_')}_profile.jpg`,
          formAvatar,
          'image/jpeg',
          {
            customerName: formName.trim(),
            customerId: customerId,
            folderName: 'Profile Picture',
            category: 'Profile Picture',
            appFileId: `avatar_${customerId}`,
            uploadedAt: new Date().toISOString(),
          }
        );
        if (driveRes.success && driveRes.fileId) {
          finalDriveAvatarId = driveRes.fileId;
        }
      } catch (err) {
        console.warn('Avatar upload on save deferred:', err);
      } finally {
        setIsUploadingAvatar(false);
      }
    }

    const customerData: Customer = {
      id: customerId,
      name: formName.trim(),
      phone: formPhone.trim() || '+91 98000 00000',
      email: formEmail.trim(),
      businessName: formBusiness.trim(),
      gstNumber: formGst.trim(),
      address: formAddress.trim(),
      city: formCity.trim(),
      creditLimit: parseFloat(formCreditLimit) || 50000,
      outstandingBalance: editingId
        ? customers.find(c => c.id === editingId)?.outstandingBalance || 0
        : 0,
      category: formCategory,
      status: 'active',
      rating: parseInt(formRating) || 5,
      excludeTransactions: editingId
        ? customers.find(c => c.id === editingId)?.excludeTransactions || false
        : false,
      notes: formNotes.trim(),
      avatar: finalAvatar,
      avatarUrl: finalAvatar,
      driveAvatarId: finalDriveAvatarId,
      createdAt: editingId
        ? customers.find(c => c.id === editingId)?.createdAt || new Date().toISOString()
        : new Date().toISOString(),
    };

    saveCustomer(customerData);
    if (activeCustomer && activeCustomer.id === customerData.id) {
      setActiveCustomer(customerData);
    }
    setIsModalOpen(false);

    // Bi-directional P2P linking: auto-add current merchant into other merchant's customer list
    if (isP2PMatched || matchedPeer || formCategory === 'Merchant') {
      fetch('/api/users/p2p-link', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          currentUserId: currentUser?.id,
          peerUserId: matchedPeer?.id,
          peerPhone: customerData.phone,
          peerEmail: customerData.email,
          currentUserProfile: {
            name: profile?.name || currentUser?.name || profile?.businessName || 'Merchant',
            phone: profile?.phone || currentUser?.phone || settings?.businessPhone || '',
            email: profile?.email || currentUser?.email || settings?.businessEmail || '',
            businessName: profile?.businessName || currentUser?.businessName || settings?.businessName || '',
            businessGst: profile?.businessGst || settings?.paymentSettings?.businessGst || '',
            businessAddress: profile?.businessAddress || settings?.businessAddress || '',
            avatarUrl: profile?.avatarUrl || currentUser?.avatarUrl || settings?.businessLogo || '',
          },
          peerCustomerData: customerData,
        }),
      })
        .then((r) => r.json())
        .then((data) => {
          if (data.success && data.linked) {
            if (currentUser?.id) {
              loadUserDataFromCloud(currentUser.id).catch(() => {});
            }
          }
        })
        .catch((err) => console.warn('P2P linking error:', err));
    }
    } finally {
      setIsSavingCustomer(false);
    }
  };

  // Customer Cloud Drive Handlers
  const handleOpenDriveModal = (cust: Customer) => {
    setDriveCustomer(cust);
    const data = StorageService.getCustomerDriveData(cust.id);
    setDriveFolders(data.folders);
    setDriveFiles(data.files);
    setCurrentFolderId(null);
    setDriveSearch('');
    setSelectedFileIds([]);
    setSelectedFolderIds([]);
  };

  const handleNavigateFolder = (folderId: string | null) => {
    setCurrentFolderId(folderId);
    setSelectedFileIds([]);
    setSelectedFolderIds([]);
  };

  const handleCreateFolder = (e: React.FormEvent) => {
    e.preventDefault();
    if (!driveCustomer || !newFolderName.trim()) return;
    const name = newFolderName.trim().toUpperCase();
    if (driveFolders.some(f => f.name.toUpperCase() === name)) {
      addToast('Folder Exists', `Folder "${name}" already exists.`, 'error');
      return;
    }
    const newFolder: CustomerDriveFolder = {
      id: `fld_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      name,
      createdAt: new Date().toISOString(),
      color: '#F59E0B',
    };
    const updatedFolders = [...driveFolders, newFolder];
    setDriveFolders(updatedFolders);
    StorageService.saveCustomerDriveData(driveCustomer.id, {
      folders: updatedFolders,
      files: driveFiles,
    });
    syncWithDatabase();
    setNewFolderName('');
    setIsNewFolderModalOpen(false);
  };

  const handleDeleteFolder = (folderId: string, folderName: string) => {
    if (!driveCustomer) return;
    if (!confirm(`Are you sure you want to delete folder "${folderName}" and all files inside it?`)) return;

    const updatedFolders = driveFolders.filter(f => f.id !== folderId);
    const filesToDelete = driveFiles.filter(f => f.folderId === folderId);
    const updatedFiles = driveFiles.filter(f => f.folderId !== folderId);
    setDriveFolders(updatedFolders);
    setDriveFiles(updatedFiles);
    if (currentFolderId === folderId) {
      setCurrentFolderId(null);
    }
    StorageService.saveCustomerDriveData(driveCustomer.id, {
      folders: updatedFolders,
      files: updatedFiles,
    });
    if (selectedFolderIds.length > 0) {
      StorageService.addDeletedRecordIds('customer_drive_folders', selectedFolderIds);
    }
    if (filesToDelete.length > 0) {
      StorageService.addDeletedRecordIds('customer_drive_files', filesToDelete.map(f => f.id));
    }
    syncWithDatabase();
    if (filesToDelete.length > 0) {
      deleteFromDriveFiles({
        fileIds: filesToDelete.map(f => f.driveFileId).filter(Boolean) as string[],
        fileNames: filesToDelete.map(f => f.name),
      });
    }
  };

  const handleStartRename = (type: 'folder' | 'file', id: string, name: string) => {
    setRenamingItem({ type, id, name });
    setRenameValue(name);
  };

  const handleSaveRename = (e: React.FormEvent) => {
    e.preventDefault();
    if (!driveCustomer || !renamingItem || !renameValue.trim()) return;
    const trimmed = renameValue.trim();

    if (renamingItem.type === 'folder') {
      const upperName = trimmed.toUpperCase();
      const updatedFolders = driveFolders.map(f =>
        f.id === renamingItem.id ? { ...f, name: upperName } : f
      );
      setDriveFolders(updatedFolders);
      StorageService.saveCustomerDriveData(driveCustomer.id, {
        folders: updatedFolders,
        files: driveFiles,
      });
      syncWithDatabase();
    } else {
      const targetFile = driveFiles.find(f => f.id === renamingItem.id);
      const updatedFiles = driveFiles.map(f =>
        f.id === renamingItem.id ? { ...f, name: trimmed, updatedAt: new Date().toISOString() } : f
      );
      setDriveFiles(updatedFiles);
      StorageService.saveCustomerDriveData(driveCustomer.id, {
        folders: driveFolders,
        files: updatedFiles,
      });
      syncWithDatabase();

      // Rename file in Google Drive via Drive API
      renameInDriveFiles({
        fileId: targetFile?.driveFileId,
        oldFileName: renamingItem.name,
        newFileName: trimmed,
      });
    }
    setRenamingItem(null);
    setRenameValue('');
  };

  // Live update drive folders and files when background upload adds or removes items
  useEffect(() => {
    const handleDriveUpdated = (e: any) => {
      if (driveCustomer && e.detail?.customerId === driveCustomer.id) {
        const data = StorageService.getCustomerDriveData(driveCustomer.id);
        setDriveFolders(data.folders || []);
        setDriveFiles(data.files || []);
      }
    };
    const handleDriveProgress = (e: any) => {
      if (e.detail) {
        setDriveUploadProgress(e.detail);
      }
    };
    window.addEventListener('khatapro_customer_drive_updated', handleDriveUpdated);
    window.addEventListener('khatapro_customer_drive_upload_progress', handleDriveProgress);
    return () => {
      window.removeEventListener('khatapro_customer_drive_updated', handleDriveUpdated);
      window.removeEventListener('khatapro_customer_drive_upload_progress', handleDriveProgress);
    };
  }, [driveCustomer]);

  const CUSTOMER_DRIVE_LIMIT_BYTES = 50 * 1024 * 1024; // 50 MB per customer
  const driveUsedBytes = useMemo(
    () => driveFiles.reduce((sum, f) => sum + (Number(f.size) || 0), 0),
    [driveFiles]
  );
  const driveRemainingBytes = Math.max(0, CUSTOMER_DRIVE_LIMIT_BYTES - driveUsedBytes);
  const driveUsedPercent = Math.min(100, (driveUsedBytes / CUSTOMER_DRIVE_LIMIT_BYTES) * 100);

  const handleUploadFiles = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!driveCustomer || !e.target.files || e.target.files.length === 0) return;
    const fileList = Array.from(e.target.files);
    e.target.value = '';

    const incomingBytes = fileList.reduce((sum, f) => sum + (f.size || 0), 0);
    if (driveUsedBytes + incomingBytes > CUSTOMER_DRIVE_LIMIT_BYTES) {
      const remMb = (driveRemainingBytes / (1024 * 1024)).toFixed(2);
      const reqMb = (incomingBytes / (1024 * 1024)).toFixed(2);
      addToast(
        '50 MB Storage Limit Exceeded',
        `Customer Cloud Drive has only ${remMb} MB left out of 50 MB (selected: ${reqMb} MB).`,
        'error'
      );
      return;
    }

    const currentFolder = driveFolders.find(f => f.id === currentFolderId);
    const subfolderName = currentFolder ? currentFolder.name : undefined;

    window.dispatchEvent(
      new CustomEvent('khatapro_start_customer_drive_upload', {
        detail: {
          customerId: driveCustomer.id,
          customerName: driveCustomer.name,
          files: fileList,
          targetFolderId: currentFolderId,
          targetFolderName: subfolderName,
          currentFolders: driveFolders,
        },
      })
    );
  };

  const handleUploadFolder = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!driveCustomer || !e.target.files || e.target.files.length === 0) return;
    const fileList = Array.from(e.target.files);
    e.target.value = '';

    const incomingBytes = fileList.reduce((sum, f) => sum + (f.size || 0), 0);
    if (driveUsedBytes + incomingBytes > CUSTOMER_DRIVE_LIMIT_BYTES) {
      const remMb = (driveRemainingBytes / (1024 * 1024)).toFixed(2);
      const reqMb = (incomingBytes / (1024 * 1024)).toFixed(2);
      addToast(
        '50 MB Storage Limit Exceeded',
        `Customer Cloud Drive has only ${remMb} MB left out of 50 MB (folder size: ${reqMb} MB).`,
        'error'
      );
      return;
    }

    const currentFolder = driveFolders.find(f => f.id === currentFolderId);
    const subfolderName = currentFolder ? currentFolder.name : undefined;

    window.dispatchEvent(
      new CustomEvent('khatapro_start_customer_drive_upload', {
        detail: {
          customerId: driveCustomer.id,
          customerName: driveCustomer.name,
          files: fileList,
          targetFolderId: currentFolderId,
          targetFolderName: subfolderName,
          currentFolders: driveFolders,
        },
      })
    );
  };

  const handleDeleteFile = (fileId: string, fileName: string) => {
    if (!driveCustomer) return;
    if (!confirm(`Are you sure you want to delete "${fileName}"?`)) return;

    const targetFile = driveFiles.find(f => f.id === fileId);
    const updatedFiles = driveFiles.filter(f => f.id !== fileId);
    setDriveFiles(updatedFiles);
    StorageService.saveCustomerDriveData(driveCustomer.id, {
      folders: driveFolders,
      files: updatedFiles,
    });
    StorageService.addDeletedRecordIds('customer_drive_files', [fileId]);
    if (previewFile?.id === fileId) {
      setPreviewFile(null);
    }

    // Only pass fileId if present so Drive NEVER deletes other files with the same name!
    if (targetFile?.driveFileId) {
      deleteFromDriveFiles({
        fileId: targetFile.driveFileId,
      });
    } else {
      deleteFromDriveFiles({
        fileName,
      });
    }

    syncWithDatabase();
    addToast('File Deleted', `"${fileName}" has been deleted.`, 'info');
  };

  const getDriveFileViewUrl = (file: CustomerDriveFile, download = false): string => {
    if (file.dataUrl && file.dataUrl.trim()) return file.dataUrl;
    const rawUrl = (file.url || '').trim();
    if (rawUrl && !rawUrl.includes('drive.google.com') && !rawUrl.includes('/api/backup/google-drive/view-file')) {
      return rawUrl;
    }
    let driveId = file.driveFileId && !file.driveFileId.startsWith('file_') ? file.driveFileId : '';
    if (!driveId && rawUrl) {
      const m =
        rawUrl.match(/\/file\/d\/([a-zA-Z0-9_-]+)/) ||
        rawUrl.match(/[?&](?:id|fileId)=([a-zA-Z0-9_-]+)/);
      if (m && m[1] && !m[1].startsWith('file_')) driveId = m[1];
    }
    if (driveId) {
      return `/api/backup/google-drive/view-file?fileId=${encodeURIComponent(driveId)}${download ? '&download=true' : ''}`;
    }
    return rawUrl;
  };

  const handleDownloadFile = (file: CustomerDriveFile) => {
    const fileSource = getDriveFileViewUrl(file, true);
    if (!fileSource) {
      addToast('Download Failed', 'File URL is not available.', 'error');
      return;
    }
    const link = document.createElement('a');
    link.href = fileSource;
    link.download = file.name;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const currentFolder = useMemo(() => {
    if (!currentFolderId) return null;
    return driveFolders.find(f => f.id === currentFolderId) || null;
  }, [driveFolders, currentFolderId]);

  const displayedFolders = useMemo(() => {
    if (currentFolderId !== null) return [];
    if (!driveSearch.trim()) return driveFolders;
    return driveFolders.filter(f => f.name.toLowerCase().includes(driveSearch.toLowerCase()));
  }, [driveFolders, currentFolderId, driveSearch]);

  const displayedFiles = useMemo(() => {
    const inCurrentScope = driveFiles.filter(f => {
      if (currentFolderId === null) {
        return !f.folderId;
      }
      return f.folderId === currentFolderId;
    });
    if (!driveSearch.trim()) return inCurrentScope;
    return inCurrentScope.filter(f => f.name.toLowerCase().includes(driveSearch.toLowerCase()));
  }, [driveFiles, currentFolderId, driveSearch]);

  // Multi-Select Helpers & Handlers
  const toggleSelectFile = (fileId: string) => {
    setSelectedFileIds(prev =>
      prev.includes(fileId) ? prev.filter(id => id !== fileId) : [...prev, fileId]
    );
  };

  const toggleSelectFolder = (folderId: string) => {
    setSelectedFolderIds(prev =>
      prev.includes(folderId) ? prev.filter(id => id !== folderId) : [...prev, folderId]
    );
  };

  const totalSelectedCount = selectedFileIds.length + selectedFolderIds.length;

  const allVisibleFileIds = useMemo(() => displayedFiles.map(f => f.id), [displayedFiles]);
  const allVisibleFolderIds = useMemo(
    () => (currentFolderId === null ? displayedFolders.map(f => f.id) : []),
    [currentFolderId, displayedFolders]
  );

  const isAllSelected = useMemo(() => {
    const totalVisible = allVisibleFileIds.length + allVisibleFolderIds.length;
    if (totalVisible === 0) return false;
    const allFilesSelected = allVisibleFileIds.every(id => selectedFileIds.includes(id));
    const allFoldersSelected = allVisibleFolderIds.every(id => selectedFolderIds.includes(id));
    return allFilesSelected && allFoldersSelected;
  }, [allVisibleFileIds, allVisibleFolderIds, selectedFileIds, selectedFolderIds]);

  const handleToggleSelectAll = () => {
    if (isAllSelected) {
      setSelectedFileIds([]);
      setSelectedFolderIds([]);
    } else {
      setSelectedFileIds(Array.from(new Set([...selectedFileIds, ...allVisibleFileIds])));
      setSelectedFolderIds(Array.from(new Set([...selectedFolderIds, ...allVisibleFolderIds])));
    }
  };

  const handleClearSelection = () => {
    setSelectedFileIds([]);
    setSelectedFolderIds([]);
  };

  const handleBatchDownload = async () => {
    if (!driveCustomer) return;

    // Direct files selected
    const directFiles = driveFiles.filter(f => selectedFileIds.includes(f.id));
    // Files inside selected folders
    const folderFiles = driveFiles.filter(f => f.folderId && selectedFolderIds.includes(f.folderId));

    const filesMap = new Map<string, CustomerDriveFile>();
    directFiles.forEach(f => filesMap.set(f.id, f));
    folderFiles.forEach(f => filesMap.set(f.id, f));
    const toDownload = Array.from(filesMap.values());

    if (toDownload.length === 0) {
      addToast('Download', 'No files found in selected items to download.', 'info');
      return;
    }

    addToast('Downloading', `Starting download for ${toDownload.length} file(s)...`, 'info');
    for (let i = 0; i < toDownload.length; i++) {
      const file = toDownload[i];
      const fileSource = file.dataUrl || file.url || (file.driveFileId ? `/api/backup/google-drive/view-file?fileId=${file.driveFileId}&download=true` : '');
      if (!fileSource) continue;
      const link = document.createElement('a');
      link.href = fileSource;
      link.download = file.name;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      if (i < toDownload.length - 1) {
        await new Promise(res => setTimeout(res, 250));
      }
    }
  };

  const handleBatchDelete = () => {
    if (!driveCustomer) return;
    const totalCount = selectedFileIds.length + selectedFolderIds.length;
    if (totalCount === 0) return;

    const folderCount = selectedFolderIds.length;
    const fileCount = selectedFileIds.length;

    let confirmMsg = `Are you sure you want to delete ${totalCount} selected items?`;
    if (folderCount > 0 && fileCount > 0) {
      confirmMsg = `Are you sure you want to delete ${folderCount} folder(s) (including all documents inside) and ${fileCount} file(s)?`;
    } else if (folderCount > 0) {
      confirmMsg = `Are you sure you want to delete ${folderCount} folder(s) and all documents inside them?`;
    } else {
      confirmMsg = `Are you sure you want to delete ${fileCount} selected file(s)?`;
    }

    if (!confirm(confirmMsg)) return;

    const filesToDelete = driveFiles.filter(f => {
      if (selectedFileIds.includes(f.id)) return true;
      if (f.folderId && selectedFolderIds.includes(f.folderId)) return true;
      return false;
    });

    const updatedFolders = driveFolders.filter(f => !selectedFolderIds.includes(f.id));
    const updatedFiles = driveFiles.filter(f => {
      if (selectedFileIds.includes(f.id)) return false;
      if (f.folderId && selectedFolderIds.includes(f.folderId)) return false;
      return true;
    });

    setDriveFolders(updatedFolders);
    setDriveFiles(updatedFiles);
    setSelectedFileIds([]);
    setSelectedFolderIds([]);

    StorageService.saveCustomerDriveData(driveCustomer.id, {
      folders: updatedFolders,
      files: updatedFiles,
    });
    if (selectedFolderIds.length > 0) {
      StorageService.addDeletedRecordIds('customer_drive_folders', selectedFolderIds);
    }
    if (filesToDelete.length > 0) {
      StorageService.addDeletedRecordIds('customer_drive_files', filesToDelete.map(f => f.id));
    }
    syncWithDatabase();

    if (filesToDelete.length > 0) {
      deleteFromDriveFiles({
        fileIds: filesToDelete.map(f => f.driveFileId).filter(Boolean) as string[],
        fileNames: filesToDelete.map(f => f.name),
      });
    }

    addToast('Deleted', `${totalCount} item(s) deleted successfully.`, 'info');
  };

  // Copy, Cut, Paste Handlers for Customer Cloud Drive
  const handleCopyItem = (type: 'file' | 'folder', id: string, name: string) => {
    if (!driveCustomer) return;
    setDriveClipboard({
      operation: 'copy',
      fileIds: type === 'file' ? [id] : [],
      folderIds: type === 'folder' ? [id] : [],
      sourceCustomerId: driveCustomer.id,
      sourceFolderId: currentFolderId,
    });
    addToast('Copied', `"${name}" copied. Open destination and click Paste.`, 'info');
  };

  const handleCutItem = (type: 'file' | 'folder', id: string, name: string) => {
    if (!driveCustomer) return;
    setDriveClipboard({
      operation: 'cut',
      fileIds: type === 'file' ? [id] : [],
      folderIds: type === 'folder' ? [id] : [],
      sourceCustomerId: driveCustomer.id,
      sourceFolderId: currentFolderId,
    });
    addToast('Cut', `"${name}" cut. Open destination and click Paste.`, 'info');
  };

  const handleBatchCopy = () => {
    if (!driveCustomer) return;
    const totalCount = selectedFileIds.length + selectedFolderIds.length;
    if (totalCount === 0) return;
    setDriveClipboard({
      operation: 'copy',
      fileIds: [...selectedFileIds],
      folderIds: [...selectedFolderIds],
      sourceCustomerId: driveCustomer.id,
      sourceFolderId: currentFolderId,
    });
    addToast('Copied to Clipboard', `${totalCount} item(s) copied. Open destination and click Paste.`, 'info');
    setSelectedFileIds([]);
    setSelectedFolderIds([]);
  };

  const handleBatchCut = () => {
    if (!driveCustomer) return;
    const totalCount = selectedFileIds.length + selectedFolderIds.length;
    if (totalCount === 0) return;
    setDriveClipboard({
      operation: 'cut',
      fileIds: [...selectedFileIds],
      folderIds: [...selectedFolderIds],
      sourceCustomerId: driveCustomer.id,
      sourceFolderId: currentFolderId,
    });
    addToast('Cut to Clipboard', `${totalCount} item(s) cut. Open destination and click Paste.`, 'info');
    setSelectedFileIds([]);
    setSelectedFolderIds([]);
  };

  const handleClearClipboard = () => {
    setDriveClipboard(null);
    addToast('Clipboard Cleared', 'Clipboard has been cleared.', 'info');
  };

  const handlePasteItems = () => {
    if (!driveCustomer || !driveClipboard) return;

    const isCrossCustomer = driveClipboard.sourceCustomerId !== driveCustomer.id;
    const sourceData = isCrossCustomer
      ? StorageService.getCustomerDriveData(driveClipboard.sourceCustomerId)
      : { folders: driveFolders, files: driveFiles };

    let updatedFolders = [...driveFolders];
    let updatedFiles = [...driveFiles];
    let pastedCount = 0;

    if (driveClipboard.operation === 'copy') {
      // 1. Copy Files (supports both same-customer and cross-customer copy)
      const filesToCopy = (sourceData.files || []).filter(f => driveClipboard.fileIds.includes(f.id));
      const newFiles: CustomerDriveFile[] = filesToCopy.map((f) => {
        let newName = f.name;
        if (!isCrossCustomer && (f.folderId === currentFolderId || (!f.folderId && currentFolderId === null))) {
          const dotIdx = newName.lastIndexOf('.');
          if (dotIdx > 0) {
            newName = `${newName.substring(0, dotIdx)} - Copy${newName.substring(dotIdx)}`;
          } else {
            newName = `${newName} - Copy`;
          }
        }
        return {
          ...f,
          id: `file_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
          name: newName,
          folderId: currentFolderId,
          uploadedAt: new Date().toISOString(),
        };
      });

      // 2. Copy Folders
      const foldersToCopy = (sourceData.folders || []).filter(f => driveClipboard.folderIds.includes(f.id));
      foldersToCopy.forEach((folder) => {
        const folderFiles = (sourceData.files || []).filter(f => f.folderId === folder.id);
        if (currentFolderId === null) {
          const newFolderId = `fld_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
          let newFolderName = isCrossCustomer ? folder.name : `${folder.name} (Copy)`;
          let copyIdx = 1;
          while (updatedFolders.some(f => f.name.toUpperCase() === newFolderName.toUpperCase())) {
            copyIdx++;
            newFolderName = `${folder.name} (Copy ${copyIdx})`;
          }
          const duplicatedFolder: CustomerDriveFolder = {
            ...folder,
            id: newFolderId,
            name: newFolderName,
            createdAt: new Date().toISOString(),
          };
          updatedFolders.push(duplicatedFolder);

          folderFiles.forEach((ff) => {
            newFiles.push({
              ...ff,
              id: `file_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
              folderId: newFolderId,
              uploadedAt: new Date().toISOString(),
            });
          });
          pastedCount++;
        } else {
          folderFiles.forEach((ff) => {
            newFiles.push({
              ...ff,
              id: `file_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
              folderId: currentFolderId,
              uploadedAt: new Date().toISOString(),
            });
          });
          pastedCount++;
        }
      });

      const incomingBytes = newFiles.reduce((sum, f) => sum + (Number(f.size) || 0), 0);
      if (driveUsedBytes + incomingBytes > CUSTOMER_DRIVE_LIMIT_BYTES) {
        const remMb = (driveRemainingBytes / (1024 * 1024)).toFixed(2);
        const reqMb = (incomingBytes / (1024 * 1024)).toFixed(2);
        addToast('50 MB Storage Limit Exceeded', `Only ${remMb} MB left out of 50 MB (paste size: ${reqMb} MB).`, 'error');
        return;
      }

      updatedFiles = [...newFiles, ...updatedFiles];
      pastedCount += filesToCopy.length;

      setDriveFolders(updatedFolders);
      setDriveFiles(updatedFiles);

      StorageService.saveCustomerDriveData(driveCustomer.id, {
        folders: updatedFolders,
        files: updatedFiles,
      });
      syncWithDatabase();

      addToast('Pasted Successfully', `${pastedCount} item(s) copied to this location.`, 'success');

    } else if (driveClipboard.operation === 'cut') {
      if (isCrossCustomer) {
        const movedFiles = (sourceData.files || []).filter(f => driveClipboard.fileIds.includes(f.id));
        const movedFolders = (sourceData.folders || []).filter(f => driveClipboard.folderIds.includes(f.id));
        const extraFolderFiles = (sourceData.files || []).filter(
          f => f.folderId && driveClipboard.folderIds.includes(f.folderId) && !driveClipboard.fileIds.includes(f.id)
        );
        const allIncoming = [...movedFiles, ...extraFolderFiles];
        const incomingBytes = allIncoming.reduce((sum, f) => sum + (Number(f.size) || 0), 0);
        if (driveUsedBytes + incomingBytes > CUSTOMER_DRIVE_LIMIT_BYTES) {
          const remMb = (driveRemainingBytes / (1024 * 1024)).toFixed(2);
          addToast('50 MB Storage Limit Exceeded', `Only ${remMb} MB left in destination customer Drive.`, 'error');
          return;
        }

        const newMovedFiles: CustomerDriveFile[] = [];
        movedFiles.forEach(f => {
          newMovedFiles.push({ ...f, id: `file_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`, folderId: currentFolderId });
          pastedCount++;
        });
        movedFolders.forEach(fld => {
          const newFldId = currentFolderId === null ? `fld_${Date.now()}_${Math.random().toString(36).substring(2, 6)}` : currentFolderId;
          if (currentFolderId === null) {
            updatedFolders.push({ ...fld, id: newFldId });
          }
          (sourceData.files || []).filter(f => f.folderId === fld.id).forEach(ff => {
            newMovedFiles.push({ ...ff, id: `file_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`, folderId: newFldId });
          });
          pastedCount++;
        });

        updatedFiles = [...newMovedFiles, ...updatedFiles];

        // Remove moved items from source customer and mark deleted IDs
        const removedFileIds = allIncoming.map(f => f.id);
        const remainingSourceFiles = (sourceData.files || []).filter(f => !removedFileIds.includes(f.id));
        const remainingSourceFolders = (sourceData.folders || []).filter(f => !driveClipboard.folderIds.includes(f.id));
        StorageService.saveCustomerDriveData(driveClipboard.sourceCustomerId, {
          folders: remainingSourceFolders,
          files: remainingSourceFiles,
        });
        if (removedFileIds.length > 0) StorageService.addDeletedRecordIds('customer_drive_files', removedFileIds);
        if (driveClipboard.folderIds.length > 0) StorageService.addDeletedRecordIds('customer_drive_folders', driveClipboard.folderIds);
      } else {
        // 1. Move Files (Cut) within same customer
        updatedFiles = updatedFiles.map((f) => {
          if (driveClipboard.fileIds.includes(f.id)) {
            pastedCount++;
            return { ...f, folderId: currentFolderId };
          }
          return f;
        });

        // 2. Move Folders (Cut) within same customer
        const cutFolders = updatedFolders.filter(f => driveClipboard.folderIds.includes(f.id));
        if (cutFolders.length > 0) {
          if (currentFolderId !== null) {
            cutFolders.forEach((fld) => {
              updatedFiles = updatedFiles.map(f => (f.folderId === fld.id ? { ...f, folderId: currentFolderId } : f));
            });
            const removedFolderIds = cutFolders.map(f => f.id);
            updatedFolders = updatedFolders.filter(f => !removedFolderIds.includes(f.id));
            StorageService.addDeletedRecordIds('customer_drive_folders', removedFolderIds);
            pastedCount += cutFolders.length;
          } else {
            pastedCount += cutFolders.length;
          }
        }
      }

      setDriveFolders(updatedFolders);
      setDriveFiles(updatedFiles);

      StorageService.saveCustomerDriveData(driveCustomer.id, {
        folders: updatedFolders,
        files: updatedFiles,
      });
      syncWithDatabase();

      setDriveClipboard(null);
      addToast('Moved Successfully', `${pastedCount} item(s) moved to this location.`, 'success');
    }
  };

  // Keyboard Shortcuts (Ctrl+C, Ctrl+X, Ctrl+V) for Cloud Drive
  useEffect(() => {
    if (!driveCustomer) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes((e.target as HTMLElement)?.tagName)) {
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'c') {
        if (selectedFileIds.length > 0 || selectedFolderIds.length > 0) {
          e.preventDefault();
          handleBatchCopy();
        }
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'x') {
        if (selectedFileIds.length > 0 || selectedFolderIds.length > 0) {
          e.preventDefault();
          handleBatchCut();
        }
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'v') {
        if (driveClipboard) {
          e.preventDefault();
          handlePasteItems();
        }
      } else if (e.key === 'Escape') {
        if (driveClipboard) {
          handleClearClipboard();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [driveCustomer, selectedFileIds, selectedFolderIds, driveClipboard, currentFolderId, driveFolders, driveFiles]);

  // Banking & UPI Handlers
  const handleOpenBankModal = (cust: Customer) => {
    setBankCustomer(cust);
    const data = StorageService.getCustomerBankingData(cust.id);
    setBankAccounts(data.bankAccounts || []);
    setUpiDetails(data.upiDetails || []);
    setActiveBankTab('accounts');
    setIsAddingAccount(false);
    setIsAddingUpi(false);
    setBankFormName('State Bank of India (SBI)');
    setBankFormCustomName('');
    setBankFormHolder(cust.name);
    setBankFormAccNumber('');
    setBankFormIfsc('');
    setBankFormBranch('');
    setBankFormType('Savings');
    setUpiFormId('');
    setUpiFormHolder(cust.name);
    setUpiFormApp('Google Pay');
    setUpiFormQrImage(null);
    setIsBankModalOpen(true);
  };

  const handleCopyValue = (text: string, label: string, keyId: string) => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    setCopiedKey(keyId);
    setTimeout(() => {
      setCopiedKey(null);
    }, 1500);
    addToast('Copied to Clipboard', `${label}: ${text}`, 'success');
  };

  const handleUpiQrImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 5 * 1024 * 1024) {
        addToast('File too large', 'Please choose a QR image under 5MB.', 'warning');
        return;
      }
      const reader = new FileReader();
      reader.onload = (evt) => {
        setUpiFormQrImage(evt.target?.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSaveBankAccount = (e: React.FormEvent) => {
    e.preventDefault();
    if (!bankCustomer) return;
    if (!bankFormAccNumber.trim()) {
      addToast('Validation Error', 'Account Number is required.', 'error');
      return;
    }
    if (!bankFormIfsc.trim()) {
      addToast('Validation Error', 'IFSC Code is required.', 'error');
      return;
    }
    const finalBank = bankFormName === 'Other Bank' ? (bankFormCustomName.trim() || 'Other Bank') : bankFormName;
    const newAccount: CustomerBankAccount = {
      id: `acc_${Date.now()}`,
      bankName: finalBank,
      accountHolderName: bankFormHolder.trim() || bankCustomer.name,
      accountNumber: bankFormAccNumber.trim(),
      ifscCode: bankFormIfsc.trim().toUpperCase(),
      branchName: bankFormBranch.trim(),
      accountType: bankFormType,
      createdAt: new Date().toISOString(),
    };
    const updated = [newAccount, ...bankAccounts];
    setBankAccounts(updated);
    StorageService.saveCustomerBankingData(bankCustomer.id, {
      bankAccounts: updated,
      upiDetails,
    });
    setIsAddingAccount(false);
    setBankFormAccNumber('');
    setBankFormIfsc('');
    setBankFormBranch('');
  };

  const handleDeleteBankAccount = (accId: string) => {
    if (!bankCustomer) return;
    const updated = bankAccounts.filter((a) => a.id !== accId);
    setBankAccounts(updated);
    StorageService.saveCustomerBankingData(bankCustomer.id, {
      bankAccounts: updated,
      upiDetails,
    });
  };

  const handleSaveUpiDetail = (e: React.FormEvent) => {
    e.preventDefault();
    if (!bankCustomer) return;
    if (!upiFormId.trim()) {
      addToast('Validation Error', 'UPI ID is required.', 'error');
      return;
    }
    const newUpi: CustomerUpiDetail = {
      id: `upi_${Date.now()}`,
      upiId: upiFormId.trim().toLowerCase(),
      holderName: upiFormHolder.trim() || bankCustomer.name,
      appName: upiFormApp.trim() || 'UPI',
      qrImageUrl: upiFormQrImage || undefined,
      createdAt: new Date().toISOString(),
    };
    const updated = [newUpi, ...upiDetails];
    setUpiDetails(updated);
    StorageService.saveCustomerBankingData(bankCustomer.id, {
      bankAccounts,
      upiDetails: updated,
    });
    setIsAddingUpi(false);
    setUpiFormId('');
    setUpiFormQrImage(null);
  };

  const handleDeleteUpiDetail = (upiId: string) => {
    if (!bankCustomer) return;
    const updated = upiDetails.filter((u) => u.id !== upiId);
    setUpiDetails(updated);
    StorageService.saveCustomerBankingData(bankCustomer.id, {
      bankAccounts,
      upiDetails: updated,
    });
  };

  const handleDownloadQrImage = (url: string, filename: string) => {
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Active customer transactions (exclude deleted)
  const activeCustomerTxns = useMemo(() => {
    if (!activeCustomer) return [];
    return transactions.filter(t => !t.isDeleted && t.status !== 'deleted' && t.customerId === activeCustomer.id);
  }, [transactions, activeCustomer]);

  return (
    <div className="space-y-6">
      
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2.5">
            <Users className="w-6 h-6 text-indigo-600 dark:text-indigo-400" />
            CRM
          </h1>
        </div>

        <button
          onClick={openAddModal}
          className="flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs font-bold text-white fintech-gradient-primary shadow-md shadow-indigo-500/20 active:scale-95 transition-all self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          Add Customer
        </button>
      </div>

      {/* Filter & Search Toolbar */}
      <div className="glass-card p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search by name, phone, email, or company..."
            className="w-full pl-10 pr-4 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>

        <div className="flex items-center gap-2 overflow-x-auto">
          {['all', 'VIP', 'Wholesale', 'Regular', 'Retail', 'Merchant', 'Deleted'].map((cat) => {
            const isDeletedTab = cat === 'Deleted';
            const deletedCount = customers.filter(c => c.isDeleted || c.status === 'deleted').length;
            return (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold capitalize transition-all shrink-0 flex items-center gap-1.5 ${
                  selectedCategory === cat
                    ? isDeletedTab
                      ? 'bg-rose-600 text-white shadow-sm'
                      : 'bg-indigo-600 text-white shadow-sm'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                <span>{cat}</span>
                {isDeletedTab && deletedCount > 0 && (
                  <span
                    className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
                      selectedCategory === cat
                        ? 'bg-white/25 text-white'
                        : 'bg-rose-100 text-rose-600 dark:bg-rose-950 dark:text-rose-400'
                    }`}
                  >
                    {deletedCount}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Customers Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
        {filteredCustomers.map((cust) => {
          const isCustDeleted = Boolean(cust.isDeleted || cust.status === 'deleted');
          const creditUtilization = cust.creditLimit > 0
            ? Math.min(100, Math.round((Math.max(0, cust.outstandingBalance) / cust.creditLimit) * 100))
            : 0;

          return (
            <div
              key={cust.id}
              className={`glass-card p-3.5 space-y-2.5 hover:border-indigo-300 dark:hover:border-indigo-700 transition-all flex flex-col justify-between ${
                isCustDeleted ? 'border-dashed border-rose-300 dark:border-rose-800/80 bg-rose-50/20 dark:bg-rose-950/15' : ''
              }`}
            >
              <div>
                {/* Header */}
                <div className="flex items-start justify-between gap-2.5">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      onClick={(e) => {
                        e.stopPropagation();
                        handleOpenAvatarReview(cust);
                      }}
                      className="w-10 h-10 rounded-full fintech-gradient-primary text-white font-extrabold flex items-center justify-center text-sm shadow-md overflow-hidden relative shrink-0 aspect-square border border-slate-200/60 dark:border-slate-700/60 cursor-pointer hover:ring-2 hover:ring-indigo-500 hover:scale-105 transition-all group"
                      title="Click to view full photo / change / delete"
                    >
                      <span className="font-extrabold text-sm select-none">{cust.name?.charAt(0)?.toUpperCase() || 'C'}</span>
                      {(cust.avatar || cust.avatarUrl) && (
                        <img
                          src={cust.avatar || cust.avatarUrl}
                          alt={cust.name}
                          className="w-full h-full object-cover object-center rounded-full absolute inset-0"
                          onError={(e) => { (e.target as HTMLElement).style.display = 'none'; }}
                        />
                      )}
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1">
                        <span className="truncate">{cust.name}</span>
                        {cust.category === 'Merchant' && (
                          <span title="Verified Merchant" className="inline-flex items-center text-emerald-500 shrink-0">
                            <BadgeCheck className="w-3.5 h-3.5 text-emerald-500 fill-emerald-500/20" />
                          </span>
                        )}
                      </h3>
                      <div className="text-[10px] text-slate-400 flex items-center gap-1 truncate">
                        <Building className="w-2.5 h-2.5 text-slate-400 shrink-0" />
                        <span className="truncate">{cust.businessName || 'Individual Client'}</span>
                      </div>
                    </div>
                  </div>

                  {isCustDeleted ? (
                    <span className="text-[9px] px-1.5 py-0.5 rounded-full font-bold uppercase bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-400 border border-rose-200 dark:border-rose-900 shrink-0">
                      Deleted
                    </span>
                  ) : (
                    <div className="flex items-center gap-1 shrink-0">
                      {cust.excludeTransactions && (
                        <span className="text-[8.5px] px-1.5 py-0.5 rounded-md font-bold uppercase bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400 border border-rose-200/50">
                          Excluded
                        </span>
                      )}
                      <span className={`text-[9px] px-1.5 py-0.5 rounded-full font-bold uppercase inline-flex items-center gap-0.5 ${
                        cust.category === 'VIP' ? 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-400' :
                        cust.category === 'Wholesale' ? 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-400' :
                        cust.category === 'Merchant' ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/80 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800' :
                        'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                      }`}>
                        {cust.category === 'Merchant' && (
                          <BadgeCheck className="w-2.5 h-2.5 text-emerald-600 dark:text-emerald-400 fill-emerald-500/20 shrink-0" />
                        )}
                        {cust.category === 'Merchant' ? 'VERIFIED' : cust.category}
                      </span>
                    </div>
                  )}
                </div>

                {/* Contact & GST info */}
                <div className="mt-2 space-y-1 text-[11px] text-slate-600 dark:text-slate-400">
                  <div className="flex items-center gap-2 flex-wrap">
                    <div className="flex items-center gap-1">
                      <Phone className="w-3 h-3 text-slate-400 shrink-0" />
                      <span>{cust.phone}</span>
                    </div>
                    {cust.email && (
                      <div className="flex items-center gap-1 text-slate-500 dark:text-slate-400 min-w-0">
                        <span className="text-slate-300 dark:text-slate-600">•</span>
                        <Mail className="w-3 h-3 text-slate-400 shrink-0" />
                        <span className="truncate max-w-[140px]" title={cust.email}>{cust.email}</span>
                      </div>
                    )}
                  </div>
                  {cust.gstNumber && (
                    <div className="flex items-center gap-1 text-[10px] font-mono">
                      <ShieldCheck className="w-3 h-3 text-emerald-500 shrink-0" />
                      <span>GST: {cust.gstNumber}</span>
                    </div>
                  )}
                  {cust.city && (
                    <div className="flex items-center gap-1 text-[10px]">
                      <MapPin className="w-3 h-3 text-slate-400 shrink-0" />
                      <span>{cust.city}, {cust.state || 'India'}</span>
                    </div>
                  )}
                </div>

                {/* Financial Balance & Credit Utilization */}
                <div className="mt-2 p-2 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800 space-y-1">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="text-slate-500">Outstanding Balance</span>
                    <span className={`font-mono font-bold ${
                      cust.outstandingBalance > 0 ? 'text-rose-600' :
                      cust.outstandingBalance < 0 ? 'text-emerald-600' : 'text-slate-400'
                    }`}>
                      {formatINR(Math.abs(cust.outstandingBalance))}
                      <span className="text-[9px] ml-1 uppercase">
                        {cust.outstandingBalance > 0 ? 'Due' : cust.outstandingBalance < 0 ? 'Advance' : 'Nil'}
                      </span>
                    </span>
                  </div>

                  <div className="space-y-0.5">
                    <div className="flex items-center justify-between text-[9px] text-slate-400 font-mono">
                      <span>Credit: {creditUtilization}%</span>
                      <span>Limit: {formatINR(cust.creditLimit)}</span>
                    </div>
                    <div className="w-full h-1 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          creditUtilization > 80 ? 'bg-rose-500' : creditUtilization > 50 ? 'bg-amber-500' : 'bg-indigo-500'
                        }`}
                        style={{ width: `${creditUtilization}%` }}
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-1.5">
                {isCustDeleted ? (
                  <>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          if (confirm(`Restore ${cust.name} back to active customers?`)) {
                            restoreCustomer(cust.id);
                            addToast('Customer Restored', `${cust.name} is now restored and active.`, 'success');
                          }
                        }}
                        className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1.5 shadow-sm active:scale-95 transition-all cursor-pointer"
                        title="Restore / Retrieve Customer (वापस लाएं)"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Restore (वापस लाएं)</span>
                      </button>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={async () => {
                          if (isBlockedByPeerFirstTxn(cust)) {
                            setPeerDeleteBlockModal({ open: true, merchantName: cust.name });
                            return;
                          }
                          if (confirm(`Are you sure you want to permanently delete ${cust.name}? This action cannot be undone.`)) {
                            await hardDeleteCustomer(cust.id);
                          }
                        }}
                        className="px-2.5 py-1.5 rounded-xl bg-rose-50 dark:bg-rose-950/60 hover:bg-rose-100 dark:hover:bg-rose-900/60 text-rose-600 dark:text-rose-400 text-xs font-semibold flex items-center gap-1 transition-colors cursor-pointer"
                        title="Delete Permanently"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Delete Forever</span>
                      </button>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setActiveCustomer(cust)}
                        className="p-1.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 hover:bg-indigo-100 text-indigo-600 dark:text-indigo-400 transition-colors cursor-pointer"
                        title="Customer Profile"
                        aria-label="Customer Profile"
                      >
                        <User className="w-4 h-4" />
                      </button>
                      <Link
                        href={`/khata?id=${cust.id}`}
                        className="p-1.5 text-emerald-600 dark:text-emerald-400 hover:text-emerald-700 hover:bg-emerald-50 dark:hover:bg-emerald-950/60 rounded-xl transition-colors cursor-pointer"
                        title="Open Khata Ledger"
                      >
                        <BookOpen className="w-4 h-4" />
                      </Link>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={() => handleOpenDriveModal(cust)}
                        className="p-1.5 rounded-xl bg-amber-50 dark:bg-amber-950/60 hover:bg-amber-100 text-amber-600 dark:text-amber-400 transition-colors"
                        title="Customer Cloud Drive / Documents"
                      >
                        <HardDrive className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleOpenBankModal(cust)}
                        className="p-1.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 hover:bg-indigo-100 text-indigo-600 dark:text-indigo-400 transition-colors"
                        title="Customer Bank Accounts & UPI QRs"
                      >
                        <Landmark className="w-4 h-4" />
                      </button>
                      {cust.outstandingBalance > 0 && (
                        <button
                          onClick={() =>
                            openCollectModal({
                              customerId: cust.id,
                              customerName: cust.name,
                              customerPhone: cust.phone,
                              amount: cust.outstandingBalance,
                              note: `Collection for ${cust.name}`,
                            })
                          }
                          className="p-1.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 hover:bg-indigo-100 text-indigo-600 dark:text-indigo-400 transition-colors"
                          title="Collect UPI"
                        >
                          <QrCode className="w-4 h-4" />
                        </button>
                      )}
                      <button
                        onClick={() => openEditModal(cust)}
                        className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                        title="Edit Customer"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => {
                          if (isBlockedByPeerFirstTxn(cust)) {
                            setPeerDeleteBlockModal({ open: true, merchantName: cust.name });
                            return;
                          }
                          if (confirm(`Are you sure you want to delete ${cust.name}?`)) {
                            deleteCustomer(cust.id);
                          }
                        }}
                        className="p-1.5 rounded-xl text-slate-400 hover:text-rose-600"
                        title="Delete Customer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </>
                )}
              </div>
            </div>
          );
        })}

        {filteredCustomers.length === 0 && (
          <div className="col-span-full py-16 text-center space-y-2 glass-card">
            <div className="w-12 h-12 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-400 flex items-center justify-center mx-auto">
              <Users className="w-6 h-6" />
            </div>
            <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
              {selectedCategory === 'Deleted' ? 'No deleted customers' : 'No customers found'}
            </p>
            <p className="text-xs text-slate-400">
              {selectedCategory === 'Deleted'
                ? 'Any customer you delete will appear here, and you can retrieve/restore or delete them permanently.'
                : 'Try adjusting your search or category filter, or add a new customer.'}
            </p>
          </div>
        )}
      </div>

      {/* 360° Customer Profile Drawer Modal */}
      {activeCustomer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-white dark:bg-slate-900 rounded-[28px] p-6 max-w-2xl w-full border border-slate-200 dark:border-slate-800 shadow-2xl space-y-5 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-3">
                <div 
                  onClick={() => handleOpenAvatarReview(activeCustomer)}
                  className="w-12 h-12 rounded-full fintech-gradient-primary text-white font-black flex items-center justify-center text-lg overflow-hidden relative shrink-0 shadow-md cursor-pointer hover:ring-2 hover:ring-emerald-500/50 transition-all group"
                  title="Click to view, change, or remove profile picture"
                >
                  <span className="font-black select-none text-lg">{activeCustomer.name?.charAt(0)?.toUpperCase() || 'C'}</span>
                  {(activeCustomer.avatar || activeCustomer.avatarUrl) && (
                    <img
                      src={activeCustomer.avatar || activeCustomer.avatarUrl}
                      alt={activeCustomer.name}
                      className="w-full h-full object-cover object-center group-hover:scale-105 transition-transform absolute inset-0 rounded-full"
                      onError={(e) => { (e.target as HTMLElement).style.display = 'none'; }}
                    />
                  )}
                </div>
                <div>
                  <h2 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                    <span>{activeCustomer.name}</span>
                    {activeCustomer.category === 'Merchant' && (
                      <span title="Verified Merchant" className="inline-flex items-center text-emerald-500 shrink-0">
                        <BadgeCheck className="w-5 h-5 text-emerald-500 fill-emerald-500/20" />
                      </span>
                    )}
                  </h2>
                  <p className="text-xs text-slate-400 flex items-center gap-1.5 flex-wrap">
                    <span>{activeCustomer.phone}</span>
                    {activeCustomer.email && (
                      <>
                        <span>•</span>
                        <span>{activeCustomer.email}</span>
                      </>
                    )}
                    <span>•</span>
                    <span>{activeCustomer.businessName || 'Individual'}</span>
                    <span>•</span>
                    <span>Member since {formatDate(activeCustomer.createdAt)}</span>
                  </p>
                </div>
              </div>
              <button
                onClick={() => setActiveCustomer(null)}
                className="text-slate-400 hover:text-slate-600 p-2"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Metrics */}
            <div className="grid grid-cols-3 gap-3">
              <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800 text-center">
                <div className="text-[10px] text-slate-400 uppercase font-bold">Outstanding</div>
                <div className="text-base font-extrabold font-mono text-rose-600 mt-1">
                  {formatINR(activeCustomer.outstandingBalance)}
                </div>
              </div>
              <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800 text-center">
                <div className="text-[10px] text-slate-400 uppercase font-bold">Credit Limit</div>
                <div className="text-base font-extrabold font-mono text-slate-900 dark:text-white mt-1">
                  {formatINR(activeCustomer.creditLimit)}
                </div>
              </div>
              <div className="p-3 rounded-2xl bg-slate-50 dark:bg-slate-800 text-center">
                <div className="text-[10px] text-slate-400 uppercase font-bold">Rating Score</div>
                <div className="text-base font-extrabold text-amber-500 mt-1 flex items-center justify-center gap-1">
                  <Star className="w-4 h-4 fill-amber-400 text-amber-400" />
                  {activeCustomer.rating}.0 / 5.0
                </div>
              </div>
            </div>

            {/* Customer Notes */}
            {activeCustomer.notes && (
              <div className="p-3 rounded-2xl bg-indigo-50/50 dark:bg-indigo-950/20 border border-indigo-100 dark:border-indigo-900/40 text-xs text-indigo-900 dark:text-indigo-200">
                <span className="font-bold">Merchant Notes: </span>
                {activeCustomer.notes}
              </div>
            )}

            {/* Transaction History for Customer */}
            <div>
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
                Recent Customer Ledger Transactions ({activeCustomerTxns.length})
              </h4>
              <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-48 overflow-y-auto">
                {activeCustomerTxns.map((t) => (
                  <div key={t.id} className="py-2.5 flex items-center justify-between text-xs">
                    <div>
                      <div className="font-semibold text-slate-900 dark:text-white">{t.category}</div>
                      <div className="text-[10px] text-slate-400">{formatDate(t.date)} • {t.paymentMode.toUpperCase()}</div>
                    </div>
                    <div className={`font-mono font-bold ${t.type === 'credit' ? 'text-rose-600' : 'text-emerald-600'}`}>
                      {t.type === 'credit' ? '+' : '-'}{formatINR(t.amount)}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Footer Buttons */}
            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex items-center gap-2">
                <Link
                  href={`/khata?id=${activeCustomer.id}`}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 shadow-md flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <BookOpen className="w-4 h-4" /> Open Khata Ledger
                </Link>
                <button
                  onClick={() => {
                    const c = activeCustomer;
                    setActiveCustomer(null);
                    handleOpenDriveModal(c);
                  }}
                  className="px-3.5 py-2 rounded-xl text-xs font-bold text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/60 hover:bg-amber-100 dark:hover:bg-amber-900/60 border border-amber-200 dark:border-amber-800 flex items-center gap-1.5 transition-colors"
                >
                  <HardDrive className="w-4 h-4 text-amber-500" /> Cloud Drive
                </button>
                <button
                  onClick={() => {
                    const c = activeCustomer;
                    setActiveCustomer(null);
                    handleOpenBankModal(c);
                  }}
                  className="px-3.5 py-2 rounded-xl text-xs font-bold text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-950/60 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 border border-indigo-200 dark:border-indigo-800 flex items-center gap-1.5 transition-colors"
                >
                  <Landmark className="w-4 h-4 text-indigo-500" /> Bank & UPI
                </button>
              </div>

              {activeCustomer.outstandingBalance > 0 && (
                <button
                  onClick={() => {
                    const c = activeCustomer;
                    setActiveCustomer(null);
                    openCollectModal({
                      customerId: c.id,
                      customerName: c.name,
                      customerPhone: c.phone,
                      amount: c.outstandingBalance,
                      note: `Collection for ${c.name}`,
                    });
                  }}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-white fintech-gradient-primary shadow-md shadow-indigo-500/20 flex items-center gap-1.5"
                >
                  <QrCode className="w-4 h-4" /> Collect Payment
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Modal: Add or Edit Customer */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-white dark:bg-slate-900 rounded-[28px] p-6 max-w-lg w-full border border-slate-200 dark:border-slate-800 shadow-2xl space-y-4 max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                {editingId ? 'Edit Customer Profile' : 'Add New Customer Profile'}
              </h3>
              <button
                onClick={() => setIsModalOpen(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveCustomer} className="space-y-3.5">
              {/* Profile Picture Uploader */}
              <div className="flex items-center gap-4 p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700/80">
                <div className="relative shrink-0">
                  <div className="w-16 h-16 rounded-full fintech-gradient-primary text-white font-black text-xl flex items-center justify-center shadow-md overflow-hidden relative border-2 border-white dark:border-slate-800 shrink-0 aspect-square">
                    <span className="font-extrabold text-xl select-none">
                      {formName.trim() ? formName.trim().charAt(0).toUpperCase() : <Camera className="w-7 h-7 text-white/80" />}
                    </span>
                    {formAvatar && (
                      <img
                        src={formAvatar}
                        alt="Profile preview"
                        className="w-full h-full object-cover object-center rounded-full absolute inset-0"
                        onError={(e) => {
                          (e.target as HTMLElement).style.display = 'none';
                        }}
                      />
                    )}
                  </div>
                  <input
                    type="file"
                    ref={avatarInputRef}
                    accept="image/*"
                    onChange={handleFormAvatarUpload}
                    className="hidden"
                  />
                </div>
                <div className="flex-1 space-y-1">
                  <div className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-2">
                    <span>Customer Profile Photo</span>
                    {isUploadingAvatar && (
                      <span className="text-[10px] text-indigo-600 dark:text-indigo-400 font-semibold animate-pulse">
                        • Saving...
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    PNG, JPG, WEBP
                  </p>
                  <div className="flex items-center gap-2 pt-0.5">
                    <button
                      type="button"
                      disabled={isUploadingAvatar}
                      onClick={() => avatarInputRef.current?.click()}
                      className="px-3 py-1 text-[11px] font-bold rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer disabled:opacity-50"
                    >
                      <Camera className="w-3 h-3" />
                      {formAvatar ? 'Change Photo' : 'Upload Photo'}
                    </button>
                    {formAvatar && (
                      <button
                        type="button"
                        onClick={() => {
                          setFormAvatar(null);
                          setFormDriveAvatarId(null);
                        }}
                        className="px-2.5 py-1 text-[11px] font-semibold rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors cursor-pointer"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    Customer Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    placeholder="e.g. Ramesh Chandra"
                    className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1 flex items-center justify-between">
                    <span className="flex items-center gap-1.5">
                      Phone Number *
                      {isP2PMatched && (
                        <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-emerald-500 text-white shadow-xs">
                          <BadgeCheck className="w-3 h-3 text-white" />
                          Verified
                        </span>
                      )}
                    </span>
                    {isCheckingPhone && (
                      <span className="text-[10px] text-indigo-500 font-semibold animate-pulse">Verifying...</span>
                    )}
                    {!isCheckingPhone && isP2PMatched && (
                      <span className="text-[10px] text-emerald-600 dark:text-emerald-400 font-bold">
                        ✓ Verified Merchant
                      </span>
                    )}
                  </label>
                  <input
                    type="tel"
                    required
                    value={formPhone}
                    onChange={(e) => setFormPhone(e.target.value)}
                    placeholder="e.g. +91 98765 43210"
                    className={`w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border transition-colors ${
                      isP2PMatched
                        ? 'border-emerald-500 dark:border-emerald-500 ring-2 ring-emerald-500/20'
                        : 'border-slate-300 dark:border-slate-700'
                    }`}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    Email Address
                  </label>
                  <input
                    type="email"
                    value={formEmail}
                    onChange={(e) => setFormEmail(e.target.value)}
                    placeholder="e.g. ramesh@gmail.com"
                    className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    Business / Firm Name
                  </label>
                  <input
                    type="text"
                    value={formBusiness}
                    onChange={(e) => setFormBusiness(e.target.value)}
                    placeholder="e.g. Chandra Electronics"
                    className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    GSTIN (Tax ID)
                  </label>
                  <input
                    type="text"
                    value={formGst}
                    onChange={(e) => setFormGst(e.target.value)}
                    placeholder="e.g. 27AABCS1429B1Z8"
                    className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    {t('creditLimit', 'Credit Limit')} ({getActiveCurrency().symbol})
                  </label>
                  <input
                    type="number"
                    value={formCreditLimit}
                    onChange={(e) => setFormCreditLimit(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    Category
                  </label>
                  <select
                    value={formCategory}
                    onChange={(e: any) => setFormCategory(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700"
                  >
                    <option value="VIP">VIP</option>
                    <option value="Wholesale">Wholesale</option>
                    <option value="Regular">Regular</option>
                    <option value="Retail">Retail</option>
                    <option value="Merchant">Merchant (Verified)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                    Relationship Rating
                  </label>
                  <select
                    value={formRating}
                    onChange={(e) => setFormRating(e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700"
                  >
                    <option value="5">⭐⭐⭐⭐⭐ (5 - Excellent)</option>
                    <option value="4">⭐⭐⭐⭐ (4 - Very Good)</option>
                    <option value="3">⭐⭐⭐ (3 - Average)</option>
                    <option value="2">⭐⭐ (2 - Delayed Payments)</option>
                    <option value="1">⭐ (1 - High Risk)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  Address & City
                </label>
                <input
                  type="text"
                  value={formAddress}
                  onChange={(e) => setFormAddress(e.target.value)}
                  placeholder="Street address, Market area, City"
                  className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  Notes
                </label>
                <textarea
                  value={formNotes}
                  onChange={(e) => setFormNotes(e.target.value)}
                  rows={2}
                  placeholder="Special instructions or terms..."
                  className="w-full px-3 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700"
                />
              </div>

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSavingCustomer || isUploadingAvatar}
                  className="px-5 py-2 rounded-xl text-xs font-bold text-white fintech-gradient-primary shadow-md shadow-indigo-500/20 disabled:opacity-60 disabled:cursor-not-allowed inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {(isSavingCustomer || isUploadingAvatar) && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{isSavingCustomer ? 'Saving...' : (editingId ? 'Update Customer' : 'Save Customer')}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* CUSTOMER CLOUD DRIVE (DOCUMENT VAULT) MODAL */}
      {/* ======================================================== */}
      {driveCustomer && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-2 sm:p-4 bg-black/70 backdrop-blur-sm animate-fadeIn">
          <div className="bg-white dark:bg-slate-900 rounded-3xl max-w-4xl w-full border border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col max-h-[92dvh] overflow-hidden">
            
            {/* Modal Header */}
            <div className="px-4 sm:px-5 py-3.5 sm:py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2 bg-slate-50/80 dark:bg-slate-800/80 shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-2xl bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center shadow-inner shrink-0">
                  <HardDrive className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white truncate">
                      Customer Cloud Drive
                    </h3>
                    <span className="text-[10px] px-2 py-0.5 rounded-full font-bold uppercase bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-400 border border-amber-200 dark:border-amber-800 shrink-0">
                      Vault
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                    {driveCustomer.name} {driveCustomer.businessName ? `• ${driveCustomer.businessName}` : ''}
                  </p>
                </div>
              </div>

              <button
                onClick={() => setDriveCustomer(null)}
                className="p-2 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-200/50 dark:hover:bg-slate-800 transition-colors shrink-0 cursor-pointer"
                title="Close Drive"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Slim 50 MB Storage Progress Bar */}
            <div className="px-5 py-2 bg-slate-50/90 dark:bg-slate-900/90 border-b border-slate-200/80 dark:border-slate-800 flex items-center gap-3 text-[11px]">
              <span className="font-bold text-slate-600 dark:text-slate-300 shrink-0 font-mono">
                {(driveUsedBytes / (1024 * 1024)).toFixed(1)} MB / 50 MB
              </span>
              <div className="flex-1 h-1.5 bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    driveUsedPercent >= 90
                      ? 'bg-rose-500'
                      : driveUsedPercent >= 75
                      ? 'bg-amber-500'
                      : 'bg-emerald-500'
                  }`}
                  style={{ width: `${Math.max(driveUsedBytes > 0 ? 2 : 0, driveUsedPercent)}%` }}
                />
              </div>
              <span
                className={`font-semibold shrink-0 font-mono ${
                  driveUsedPercent >= 90
                    ? 'text-rose-500'
                    : driveUsedPercent >= 75
                    ? 'text-amber-500'
                    : 'text-emerald-600 dark:text-emerald-400'
                }`}
              >
                {(driveRemainingBytes / (1024 * 1024)).toFixed(1)} MB left
              </span>
            </div>

            {/* Windows Explorer Style Action Ribbon / Toolbar */}
            <div className="px-4 sm:px-5 py-2.5 bg-slate-100/70 dark:bg-slate-800/50 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2.5 sm:gap-3 text-xs shrink-0">
              
              {/* Left: Navigation Breadcrumb & Select All */}
              <div className="flex flex-wrap items-center gap-2">
                {currentFolderId ? (
                  <button
                    onClick={() => handleNavigateFolder(null)}
                    className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 transition-colors shadow-sm cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    Back
                  </button>
                ) : null}

                {/* Select All Toggle Button */}
                <button
                  type="button"
                  onClick={handleToggleSelectAll}
                  className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border font-semibold transition-all shadow-sm cursor-pointer ${
                    isAllSelected
                      ? 'bg-indigo-600 text-white border-indigo-600'
                      : totalSelectedCount > 0
                      ? 'bg-indigo-50 dark:bg-indigo-950/60 border-indigo-400 text-indigo-700 dark:text-indigo-300'
                      : 'bg-white dark:bg-slate-700 border-slate-200 dark:border-slate-600 text-slate-700 dark:text-slate-200 hover:bg-slate-50'
                  }`}
                  title="Select or deselect all items in view"
                >
                  {isAllSelected ? (
                    <CheckSquare className="w-3.5 h-3.5 text-white" />
                  ) : totalSelectedCount > 0 ? (
                    <CheckSquare className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                  ) : (
                    <Square className="w-3.5 h-3.5 text-slate-400" />
                  )}
                  <span>{isAllSelected ? 'Deselect All' : 'Select All'}</span>
                </button>

                <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 font-medium">
                  <span
                    onClick={() => handleNavigateFolder(null)}
                    className="hover:text-indigo-600 dark:hover:text-indigo-400 cursor-pointer flex items-center gap-1"
                  >
                    <HardDrive className="w-3.5 h-3.5 text-slate-400" />
                    Root (Drive)
                  </span>
                  {currentFolder && (
                    <>
                      <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                      <span className="font-bold text-amber-600 dark:text-amber-400 flex items-center gap-1">
                        <FolderOpen className="w-3.5 h-3.5 fill-amber-400 text-amber-500" />
                        {currentFolder.name}
                      </span>
                    </>
                  )}
                </div>
              </div>

              {/* Right: Actions, Search & View Toggle */}
              <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto sm:ml-auto">
                {/* Search */}
                <div className="relative flex-1 min-w-[140px] sm:flex-none">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
                  <input
                    type="text"
                    value={driveSearch}
                    onChange={(e) => setDriveSearch(e.target.value)}
                    placeholder="Search files / folders..."
                    className="w-full sm:w-44 pl-8 pr-7 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs focus:outline-none focus:ring-1 focus:ring-amber-500"
                  />
                  {driveSearch && (
                    <button
                      onClick={() => setDriveSearch('')}
                      className="absolute right-2 top-2 text-slate-400 hover:text-slate-600"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  )}
                </div>

                {/* View toggle */}
                <div className="flex items-center rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-0.5">
                  <button
                    onClick={() => setDriveViewMode('grid')}
                    className={`p-1.5 rounded-lg ${driveViewMode === 'grid' ? 'bg-amber-500 text-white shadow-sm' : 'text-slate-400 hover:text-slate-600'}`}
                    title="Grid View"
                  >
                    <LayoutGrid className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => setDriveViewMode('list')}
                    className={`p-1.5 rounded-lg ${driveViewMode === 'list' ? 'bg-amber-500 text-white shadow-sm' : 'text-slate-400 hover:text-slate-600'}`}
                    title="List View"
                  >
                    <ListIcon className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Paste Button (shown when clipboard has cut/copied items) */}
                {driveClipboard && (
                  <div className="flex items-center gap-1 bg-indigo-50 dark:bg-indigo-950/70 border border-indigo-300 dark:border-indigo-700 p-0.5 rounded-xl shadow-sm">
                    <button
                      onClick={handlePasteItems}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs transition-all shadow-sm cursor-pointer animate-pulse"
                      title={`Paste ${driveClipboard.fileIds.length + driveClipboard.folderIds.length} item(s) here into ${currentFolder ? currentFolder.name : 'Root'}`}
                    >
                      <ClipboardPaste className="w-3.5 h-3.5" />
                      <span>
                        Paste ({driveClipboard.fileIds.length + driveClipboard.folderIds.length})
                      </span>
                    </button>
                    <span className="text-[10px] font-bold uppercase px-1.5 text-indigo-700 dark:text-indigo-300">
                      {driveClipboard.operation}
                    </span>
                    <button
                      onClick={handleClearClipboard}
                      className="p-1 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-200/50 dark:hover:bg-slate-800 transition-colors"
                      title="Clear Clipboard"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </div>
                )}

                {/* New Folder Button */}
                <button
                  onClick={() => {
                    setNewFolderName('');
                    setIsNewFolderModalOpen(true);
                  }}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white dark:bg-slate-700 hover:bg-amber-50 dark:hover:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-300 dark:border-amber-700 font-bold transition-all shadow-sm cursor-pointer"
                >
                  <FolderPlus className="w-3.5 h-3.5 text-amber-500" />
                  <span>+ New Folder</span>
                </button>

                {/* Upload Files Button */}
                <button
                  onClick={() => driveFileInputRef.current?.click()}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-bold transition-all shadow-md shadow-amber-500/20 cursor-pointer"
                  title="Upload individual or multiple files"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Upload Files</span>
                </button>
                <input
                  type="file"
                  multiple
                  ref={driveFileInputRef}
                  onChange={handleUploadFiles}
                  className="hidden"
                />

                {/* Upload Folder Button */}
                <button
                  onClick={() => driveFolderInputRef.current?.click()}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold transition-all shadow-md shadow-amber-600/20 cursor-pointer"
                  title="Upload an entire folder (with subfolders & files)"
                >
                  <Folder className="w-3.5 h-3.5" />
                  <span>Upload Folder</span>
                </button>
                <input
                  type="file"
                  multiple
                  ref={driveFolderInputRef}
                  onChange={handleUploadFolder}
                  {...({ webkitdirectory: '', directory: '' } as any)}
                  className="hidden"
                />
              </div>
            </div>

            {/* Multi-Select Floating Action Banner (Shown when items are selected) */}
            {totalSelectedCount > 0 && (
              <div className="mx-5 my-2.5 px-4 py-2.5 rounded-2xl bg-indigo-600 dark:bg-indigo-700 text-white flex flex-wrap items-center justify-between gap-3 shadow-lg shadow-indigo-500/25 animate-fadeIn">
                <div className="flex items-center gap-2.5">
                  <div className="w-6 h-6 rounded-lg bg-white/20 flex items-center justify-center font-extrabold text-xs">
                    {totalSelectedCount}
                  </div>
                  <div>
                    <span className="text-xs font-bold">
                      {totalSelectedCount} {totalSelectedCount === 1 ? 'item' : 'items'} selected
                    </span>
                    <span className="text-[11px] text-indigo-200 ml-2 hidden sm:inline">
                      ({selectedFolderIds.length} folders, {selectedFileIds.length} files)
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={handleBatchCopy}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-500 hover:bg-indigo-400 text-white text-xs font-bold transition-all shadow-sm cursor-pointer"
                    title="Copy selected items"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copy</span>
                  </button>
                  <button
                    onClick={handleBatchCut}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-white text-xs font-bold transition-all shadow-sm cursor-pointer"
                    title="Cut / Move selected items"
                  >
                    <Scissors className="w-3.5 h-3.5" />
                    <span>Cut</span>
                  </button>
                  <button
                    onClick={handleBatchDownload}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white text-indigo-700 hover:bg-indigo-50 text-xs font-bold transition-all shadow-sm cursor-pointer"
                    title="Download all selected files"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download</span>
                  </button>
                  <button
                    onClick={handleBatchDelete}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-500 hover:bg-rose-600 text-white text-xs font-bold transition-all shadow-sm cursor-pointer"
                    title="Delete all selected items"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Delete</span>
                  </button>
                  <button
                    onClick={handleClearSelection}
                    className="p-1.5 rounded-xl text-indigo-200 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
                    title="Clear selection"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {/* Drive Explorer Body */}
            <div className="p-5 overflow-y-auto flex-1 min-h-[380px] max-h-[62vh] space-y-6 bg-slate-50/50 dark:bg-slate-900/50">

              {/* Live Upload Progress & Spinner Indicator inside Customer Cloud Drive */}
              {driveUploadProgress &&
                driveUploadProgress.customerId === driveCustomer.id &&
                (driveUploadProgress.status === 'uploading' || driveUploadProgress.status === 'paused') && (
                  <div className="p-3.5 rounded-2xl bg-amber-50/90 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 space-y-2.5 shadow-sm">
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-8 h-8 rounded-xl bg-amber-500 text-white flex items-center justify-center shrink-0">
                          <Loader2 className={`w-4 h-4 ${driveUploadProgress.status === 'paused' ? '' : 'animate-spin'}`} />
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                            <span>
                              {driveUploadProgress.status === 'paused' ? 'Upload Paused' : 'Uploading to Cloud Drive...'}
                            </span>
                            <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-700 dark:text-amber-300 font-mono font-bold">
                              {driveUploadProgress.progressPercent ?? 0}%
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-600 dark:text-slate-300 truncate mt-0.5">
                            {driveUploadProgress.currentFileIndex || 0} / {driveUploadProgress.totalFiles || 0} files
                            {driveUploadProgress.currentFileName ? ` • ${driveUploadProgress.currentFileName}` : ''}
                            {typeof driveUploadProgress.uploadedMb === 'number' && typeof driveUploadProgress.totalMb === 'number'
                              ? ` (${driveUploadProgress.uploadedMb.toFixed(2)} / ${driveUploadProgress.totalMb.toFixed(2)} MB)`
                              : ''}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {driveUploadProgress.status === 'paused' ? (
                          <button
                            type="button"
                            onClick={() => window.dispatchEvent(new CustomEvent('khatapro_customer_drive_upload_resume'))}
                            className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-bold cursor-pointer"
                          >
                            Resume
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => window.dispatchEvent(new CustomEvent('khatapro_customer_drive_upload_pause'))}
                            className="px-2.5 py-1 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-[10px] font-bold cursor-pointer"
                          >
                            Pause
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => window.dispatchEvent(new CustomEvent('khatapro_customer_drive_upload_cancel'))}
                          className="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[10px] font-bold cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-amber-200/70 dark:bg-amber-900/50 overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-amber-500 to-emerald-500 transition-all duration-300"
                        style={{ width: `${Math.min(100, Math.max(0, Number(driveUploadProgress.progressPercent || 0)))}%` }}
                      />
                    </div>
                  </div>
                )}
              
              {/* If at Root level, display Folders */}
              {currentFolderId === null && (
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                      <Folder className="w-3.5 h-3.5 text-amber-500" />
                      Folders ({displayedFolders.length})
                    </h4>
                  </div>

                  {displayedFolders.length === 0 ? (
                    <div className="p-8 rounded-2xl border-2 border-dashed border-slate-200 dark:border-slate-800 text-center">
                      <p className="text-xs text-slate-400">
                        {driveSearch ? 'No folders matching search.' : 'No folders created yet. Click "+ New Folder" to organize documents.'}
                      </p>
                    </div>
                  ) : driveViewMode === 'grid' ? (
                    <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-2.5">
                      {displayedFolders.map((folder) => {
                        const folderFileCount = driveFiles.filter(f => f.folderId === folder.id).length;
                        const isFolderSelected = selectedFolderIds.includes(folder.id);
                        const isCutFolder = driveClipboard?.operation === 'cut' && driveClipboard.folderIds.includes(folder.id);

                        return (
                          <div
                            key={folder.id}
                            onDoubleClick={() => handleNavigateFolder(folder.id)}
                            onClick={() => handleNavigateFolder(folder.id)}
                            className={`group relative p-2.5 rounded-xl bg-white dark:bg-slate-800/80 border transition-all flex flex-col items-center text-center cursor-pointer select-none ${
                              isCutFolder
                                ? 'opacity-50 border-dashed border-amber-400 bg-amber-50/20'
                                : isFolderSelected
                                ? 'border-indigo-500 ring-2 ring-indigo-500/30 bg-indigo-50/40 dark:bg-indigo-950/30 shadow-md'
                                : 'border-slate-200/90 dark:border-slate-700/80 hover:border-amber-400 dark:hover:border-amber-500 hover:shadow-lg hover:shadow-amber-500/10'
                            }`}
                          >
                            {/* Checkbox button */}
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                toggleSelectFolder(folder.id);
                              }}
                              className={`absolute top-2.5 left-2.5 z-10 p-1 rounded-lg transition-all ${
                                isFolderSelected
                                  ? 'opacity-100 text-indigo-600 dark:text-indigo-400 bg-white dark:bg-slate-900 shadow-sm'
                                  : 'opacity-0 group-hover:opacity-100 text-slate-400 hover:text-slate-600 bg-white/90 dark:bg-slate-900/90'
                              }`}
                              title={isFolderSelected ? 'Deselect folder' : 'Select folder'}
                            >
                              {isFolderSelected ? (
                                <CheckSquare className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                              ) : (
                                <Square className="w-4 h-4" />
                              )}
                            </button>

                            {/* Action overlay buttons (Copy, Cut, Rename, Delete) */}
                            <div className="absolute top-2 right-2 flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity bg-white/95 dark:bg-slate-900/95 p-1 rounded-xl shadow-md border border-slate-200 dark:border-slate-700">
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleCopyItem('folder', folder.id, folder.name);
                                }}
                                className="p-1 rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-slate-800 transition-colors"
                                title="Copy Folder"
                              >
                                <Copy className="w-3 h-3" />
                              </button>
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleCutItem('folder', folder.id, folder.name);
                                }}
                                className="p-1 rounded-lg text-slate-400 hover:text-amber-600 hover:bg-amber-50 dark:hover:bg-slate-800 transition-colors"
                                title="Cut / Move Folder"
                              >
                                <Scissors className="w-3 h-3" />
                              </button>
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleStartRename('folder', folder.id, folder.name);
                                }}
                                className="p-1 rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-slate-800 transition-colors"
                                title="Rename Folder"
                              >
                                <Pencil className="w-3 h-3" />
                              </button>
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleDeleteFolder(folder.id, folder.name);
                                }}
                                className="p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-slate-800 transition-colors"
                                title="Delete Folder"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </div>

                            {/* Windows Yellow Folder Icon */}
                            <div className="mb-1 group-hover:scale-105 transition-transform">
                              <WindowsFolderIcon className="w-9 h-9 drop-shadow" />
                            </div>

                            {/* Folder Name - Windows Uppercase styling */}
                            <div className="font-extrabold text-[11px] text-slate-800 dark:text-slate-100 tracking-wide uppercase line-clamp-1 px-1">
                              {folder.name}
                            </div>

                            {/* Items count badge */}
                            <div className="text-[9.5px] text-slate-400 mt-0.5 flex items-center gap-1">
                              <span>{folderFileCount} {folderFileCount === 1 ? 'file' : 'files'}</span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    /* List View for Folders */
                    <div className="bg-white dark:bg-slate-800/80 rounded-2xl border border-slate-200 dark:border-slate-700 divide-y divide-slate-100 dark:divide-slate-700/60 overflow-hidden">
                      {displayedFolders.map((folder) => {
                        const folderFileCount = driveFiles.filter(f => f.folderId === folder.id).length;
                        const isFolderSelected = selectedFolderIds.includes(folder.id);
                        const isCutFolder = driveClipboard?.operation === 'cut' && driveClipboard.folderIds.includes(folder.id);

                        return (
                          <div
                            key={folder.id}
                            onClick={() => handleNavigateFolder(folder.id)}
                            className={`p-3 flex items-center justify-between transition-colors cursor-pointer group ${
                              isCutFolder
                                ? 'opacity-50 bg-amber-50/20'
                                : isFolderSelected
                                ? 'bg-indigo-50/50 dark:bg-indigo-950/30'
                                : 'hover:bg-amber-500/5'
                            }`}
                          >
                            <div className="flex items-center gap-3">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  toggleSelectFolder(folder.id);
                                }}
                                className="p-1 rounded-lg text-slate-400 hover:text-indigo-600"
                              >
                                {isFolderSelected ? (
                                  <CheckSquare className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                                ) : (
                                  <Square className="w-4 h-4" />
                                )}
                              </button>
                              <WindowsFolderIcon className="w-8 h-8" />
                              <div>
                                <div className="text-xs font-bold text-slate-900 dark:text-white uppercase">
                                  {folder.name}
                                </div>
                                <div className="text-[10px] text-slate-400">
                                  {folderFileCount} files • Created {formatDate(folder.createdAt)}
                                </div>
                              </div>
                            </div>
                            <div className="flex items-center gap-1.5 opacity-0 group-hover:opacity-100 transition-opacity">
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleCopyItem('folder', folder.id, folder.name);
                                }}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-slate-100 dark:hover:bg-slate-700"
                                title="Copy Folder"
                              >
                                <Copy className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleCutItem('folder', folder.id, folder.name);
                                }}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-amber-600 hover:bg-slate-100 dark:hover:bg-slate-700"
                                title="Cut / Move Folder"
                              >
                                <Scissors className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleStartRename('folder', folder.id, folder.name);
                                }}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-slate-100 dark:hover:bg-slate-700"
                                title="Rename"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleDeleteFolder(folder.id, folder.name);
                                }}
                                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-slate-100 dark:hover:bg-slate-700"
                                title="Delete"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* Files Section (Either inside current folder or root loose files) */}
              <div>
                <div className="flex items-center justify-between mb-3">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                    <FileText className="w-3.5 h-3.5 text-indigo-500" />
                    {currentFolder ? `Files in ${currentFolder.name} (${displayedFiles.length})` : `Root Files (${displayedFiles.length})`}
                  </h4>
                </div>

                {displayedFiles.length === 0 ? (
                  <div className="p-10 rounded-2xl border-2 border-dashed border-slate-200 dark:border-slate-800 bg-white/50 dark:bg-slate-800/30 text-center flex flex-col items-center justify-center space-y-3">
                    <div className="w-12 h-12 rounded-2xl bg-amber-500/10 text-amber-500 flex items-center justify-center">
                      <Upload className="w-6 h-6" />
                    </div>
                    <div>
                      <h5 className="text-xs font-bold text-slate-700 dark:text-slate-300">
                        {driveSearch ? 'No files match your search' : 'No documents in this folder yet'}
                      </h5>
                      <p className="text-[11px] text-slate-400 mt-0.5 max-w-sm">
                        Upload customer Aadhar cards, PAN copies, GST registration certificates, invoices, or billing receipts.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center justify-center gap-2">
                      <button
                        onClick={() => driveFileInputRef.current?.click()}
                        className="px-4 py-2 rounded-xl text-xs font-bold bg-amber-500 hover:bg-amber-600 text-white shadow-md shadow-amber-500/20 flex items-center gap-1.5 cursor-pointer"
                      >
                        <Upload className="w-3.5 h-3.5" />
                        Upload Files
                      </button>
                      <button
                        onClick={() => driveFolderInputRef.current?.click()}
                        className="px-4 py-2 rounded-xl text-xs font-bold bg-amber-600 hover:bg-amber-700 text-white shadow-md shadow-amber-600/20 flex items-center gap-1.5 cursor-pointer"
                      >
                        <Folder className="w-3.5 h-3.5" />
                        Upload Folder
                      </button>
                      {driveClipboard && (
                        <button
                          onClick={handlePasteItems}
                          className="px-4 py-2 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white shadow-md shadow-indigo-500/20 flex items-center gap-1.5 cursor-pointer animate-pulse"
                        >
                          <ClipboardPaste className="w-3.5 h-3.5" />
                          Paste ({driveClipboard.fileIds.length + driveClipboard.folderIds.length}) Items Here
                        </button>
                      )}
                    </div>
                  </div>
                ) : driveViewMode === 'grid' ? (
                  /* Grid View of Files */
                  <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-2.5">
                    {displayedFiles.map((file) => {
                      const isImage = (file.type && file.type.startsWith('image/')) || /\.(jpg|jpeg|png|webp|gif|bmp|svg)$/i.test(file.name || '');
                      const isPdf = file.type === 'application/pdf' || (file.name || '').toLowerCase().endsWith('.pdf');
                      const isFileSelected = selectedFileIds.includes(file.id);
                      const isCutFile = driveClipboard?.operation === 'cut' && driveClipboard.fileIds.includes(file.id);

                      return (
                        <div
                          key={file.id}
                          className={`group relative p-2 rounded-xl bg-white dark:bg-slate-800/80 border transition-all flex flex-col justify-between ${
                            isCutFile
                              ? 'opacity-50 border-dashed border-indigo-400 bg-indigo-50/20'
                              : isFileSelected
                              ? 'border-indigo-500 ring-2 ring-indigo-500/30 bg-indigo-50/40 dark:bg-indigo-950/30 shadow-md'
                              : 'border-slate-200/90 dark:border-slate-700/80 hover:border-indigo-400 dark:hover:border-indigo-500 hover:shadow-lg hover:shadow-indigo-500/10'
                          }`}
                        >
                          {/* Checkbox button */}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleSelectFile(file.id);
                            }}
                            className={`absolute top-2.5 left-2.5 z-10 p-1 rounded-lg transition-all ${
                              isFileSelected
                                ? 'opacity-100 text-indigo-600 dark:text-indigo-400 bg-white dark:bg-slate-900 shadow-sm'
                                : 'opacity-0 group-hover:opacity-100 text-slate-400 hover:text-slate-600 bg-white/90 dark:bg-slate-900/90'
                            }`}
                            title={isFileSelected ? 'Deselect file' : 'Select file'}
                          >
                            {isFileSelected ? (
                              <CheckSquare className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                            ) : (
                              <Square className="w-4 h-4" />
                            )}
                          </button>

                          {/* File Preview / Thumbnail Box */}
                          <div
                            onClick={() => setPreviewFile(file)}
                            className="w-full h-14 rounded-lg bg-slate-100 dark:bg-slate-900 flex items-center justify-center overflow-hidden cursor-pointer relative mb-1.5 border border-slate-200/50 dark:border-slate-700/50"
                          >
                            {isImage ? (
                              <img
                                src={getDriveFileViewUrl(file)}
                                alt={file.name}
                                className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                                onError={(e) => {
                                  (e.target as HTMLElement).style.display = 'none';
                                }}
                              />
                            ) : isPdf ? (
                              <div className="flex flex-col items-center gap-0.5 text-rose-500">
                                <FileText className="w-6 h-6" />
                                <span className="text-[8px] font-bold uppercase bg-rose-100 dark:bg-rose-950 px-1 py-0.2 rounded text-rose-700 dark:text-rose-300">
                                  PDF
                                </span>
                              </div>
                            ) : (
                              <div className="flex flex-col items-center gap-0.5 text-indigo-500">
                                <File className="w-6 h-6" />
                                <span className="text-[8px] font-bold uppercase bg-indigo-100 dark:bg-indigo-950 px-1 py-0.2 rounded text-indigo-700 dark:text-indigo-300">
                                  DOC
                                </span>
                              </div>
                            )}

                            {/* Hover Eye overlay */}
                            <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center text-white">
                              <Eye className="w-4 h-4 drop-shadow" />
                            </div>
                          </div>

                          {/* File Meta */}
                          <div className="space-y-0.5">
                            <div
                              onClick={() => setPreviewFile(file)}
                              title={file.name}
                              className="text-[11px] font-bold text-slate-800 dark:text-slate-100 truncate cursor-pointer hover:text-indigo-600"
                            >
                              {file.name}
                            </div>
                            <div className="flex items-center justify-between text-[9px] text-slate-400">
                              <span>{formatFileSize(file.size)}</span>
                              <span title={file.uploadedAt} className="truncate max-w-[75px]">{formatFullDateTime(file.uploadedAt)}</span>
                            </div>
                          </div>

                          {/* Actions Bar */}
                          <div className="mt-2.5 pt-2 border-t border-slate-100 dark:border-slate-700/60 flex items-center justify-between">
                            <div className="flex items-center gap-1">
                              <button
                                onClick={() => setPreviewFile(file)}
                                className="p-1 rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
                                title="Preview Document"
                              >
                                <Eye className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => handleDownloadFile(file)}
                                className="p-1 rounded-lg text-slate-400 hover:text-emerald-600 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
                                title="Download File"
                              >
                                <Download className="w-3.5 h-3.5" />
                              </button>
                            </div>
                            <div className="flex items-center gap-1">
                              <button
                                onClick={() => handleCopyItem('file', file.id, file.name)}
                                className="p-1 rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
                                title="Copy File"
                              >
                                <Copy className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => handleCutItem('file', file.id, file.name)}
                                className="p-1 rounded-lg text-slate-400 hover:text-amber-600 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
                                title="Cut / Move File"
                              >
                                <Scissors className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => handleStartRename('file', file.id, file.name)}
                                className="p-1 rounded-lg text-slate-400 hover:text-amber-600 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
                                title="Rename File"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              <button
                                onClick={() => handleDeleteFile(file.id, file.name)}
                                className="p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
                                title="Delete File"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  /* List View of Files */
                  <div className="bg-white dark:bg-slate-800/80 rounded-2xl border border-slate-200 dark:border-slate-700 divide-y divide-slate-100 dark:divide-slate-700/60 overflow-hidden">
                    {displayedFiles.map((file) => {
                      const isImage = (file.type && file.type.startsWith('image/')) || /\.(jpg|jpeg|png|webp|gif|bmp|svg)$/i.test(file.name || '');
                      const isPdf = file.type === 'application/pdf' || (file.name || '').toLowerCase().endsWith('.pdf');
                      const isFileSelected = selectedFileIds.includes(file.id);
                      const isCutFile = driveClipboard?.operation === 'cut' && driveClipboard.fileIds.includes(file.id);

                      return (
                        <div
                          key={file.id}
                          className={`p-3 flex items-center justify-between transition-colors group ${
                            isCutFile
                              ? 'opacity-50 bg-indigo-50/20'
                              : isFileSelected
                              ? 'bg-indigo-50/50 dark:bg-indigo-950/30'
                              : 'hover:bg-slate-50 dark:hover:bg-slate-800'
                          }`}
                        >
                          <div
                            onClick={() => setPreviewFile(file)}
                            className="flex items-center gap-3 cursor-pointer flex-1 min-w-0"
                          >
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                toggleSelectFile(file.id);
                              }}
                              className="p-1 rounded-lg text-slate-400 hover:text-indigo-600"
                            >
                              {isFileSelected ? (
                                <CheckSquare className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                              ) : (
                                <Square className="w-4 h-4" />
                              )}
                            </button>
                            <div className="w-9 h-9 rounded-xl bg-slate-100 dark:bg-slate-700 flex items-center justify-center shrink-0">
                              {isImage ? (
                                <ImageIcon className="w-4 h-4 text-emerald-500" />
                              ) : isPdf ? (
                                <FileText className="w-4 h-4 text-rose-500" />
                              ) : (
                                <File className="w-4 h-4 text-indigo-500" />
                              )}
                            </div>
                            <div className="min-w-0">
                              <div className="text-xs font-bold text-slate-900 dark:text-white truncate">
                                {file.name}
                              </div>
                              <div className="text-[10px] text-slate-400">
                                {formatFileSize(file.size)} • <span title={file.uploadedAt}>{formatFullDateTime(file.uploadedAt)}</span>
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0 ml-3">
                            <button
                              onClick={() => setPreviewFile(file)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-slate-100 dark:hover:bg-slate-700"
                              title="Preview"
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => handleDownloadFile(file)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-emerald-600 hover:bg-slate-100 dark:hover:bg-slate-700"
                              title="Download"
                            >
                              <Download className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => handleCopyItem('file', file.id, file.name)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-indigo-600 hover:bg-slate-100 dark:hover:bg-slate-700"
                              title="Copy"
                            >
                              <Copy className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => handleCutItem('file', file.id, file.name)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-amber-600 hover:bg-slate-100 dark:hover:bg-slate-700"
                              title="Cut / Move"
                            >
                              <Scissors className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => handleStartRename('file', file.id, file.name)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-amber-600 hover:bg-slate-100 dark:hover:bg-slate-700"
                              title="Rename"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => handleDeleteFile(file.id, file.name)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-slate-100 dark:hover:bg-slate-700"
                              title="Delete"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* Modal Footer Bar */}
            <div className="px-5 py-3 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-between text-xs text-slate-500">
              <div className="flex items-center gap-3">
                <span>
                  Total Files: <strong className="text-slate-800 dark:text-slate-200">{driveFiles.length}</strong> | Total Folders: <strong className="text-slate-800 dark:text-slate-200">{driveFolders.length}</strong>
                </span>
                {totalSelectedCount > 0 && (
                  <span className="font-bold text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/60 px-2 py-0.5 rounded-full border border-indigo-200 dark:border-indigo-800">
                    {totalSelectedCount} selected
                  </span>
                )}
              </div>
              <div className="flex items-center gap-2">
                {totalSelectedCount > 0 && (
                  <>
                    <button
                      onClick={handleBatchDownload}
                      className="px-3 py-1.5 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-700 text-white flex items-center gap-1 cursor-pointer transition-colors shadow-sm"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Download ({totalSelectedCount})
                    </button>
                    <button
                      onClick={handleBatchDelete}
                      className="px-3 py-1.5 rounded-xl text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white flex items-center gap-1 cursor-pointer transition-colors shadow-sm"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Delete ({totalSelectedCount})
                    </button>
                  </>
                )}
                <button
                  onClick={() => setDriveCustomer(null)}
                  className="px-4 py-1.5 rounded-xl text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 transition-colors cursor-pointer"
                >
                  Close Drive
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* NEW FOLDER CREATION MODAL */}
      {/* ======================================================== */}
      {isNewFolderModalOpen && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fadeIn">
          <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 max-w-sm w-full border border-slate-200 dark:border-slate-800 shadow-2xl space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-amber-500/10 text-amber-500 flex items-center justify-center">
                <FolderPlus className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-sm font-extrabold text-slate-900 dark:text-white">
                  Create New Folder
                </h4>
                <p className="text-[11px] text-slate-400">
                  Folder will be created in Windows style
                </p>
              </div>
            </div>

            <form onSubmit={handleCreateFolder} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  Folder Name
                </label>
                <input
                  type="text"
                  required
                  autoFocus
                  value={newFolderName}
                  onChange={(e) => setNewFolderName(e.target.value)}
                  placeholder="e.g. AADHAR CARD, BILLS, GST PAPERS"
                  className="w-full px-3.5 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 font-bold uppercase tracking-wide focus:outline-none focus:ring-2 focus:ring-amber-500"
                />
              </div>

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setIsNewFolderModalOpen(false)}
                  className="px-3.5 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!newFolderName.trim()}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-amber-500 hover:bg-amber-600 disabled:opacity-50 transition-all shadow-md shadow-amber-500/20"
                >
                  Create Folder
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* RENAME FOLDER / FILE MODAL */}
      {/* ======================================================== */}
      {renamingItem && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fadeIn">
          <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 max-w-sm w-full border border-slate-200 dark:border-slate-800 shadow-2xl space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-indigo-500/10 text-indigo-500 flex items-center justify-center">
                <Pencil className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-sm font-extrabold text-slate-900 dark:text-white capitalize">
                  Rename {renamingItem.type}
                </h4>
                <p className="text-[11px] text-slate-400">
                  Enter new name for this {renamingItem.type}
                </p>
              </div>
            </div>

            <form onSubmit={handleSaveRename} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  New Name
                </label>
                <input
                  type="text"
                  required
                  autoFocus
                  value={renameValue}
                  onChange={(e) => setRenameValue(e.target.value)}
                  className="w-full px-3.5 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 font-bold focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setRenamingItem(null)}
                  className="px-3.5 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!renameValue.trim()}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-white fintech-gradient-primary shadow-md shadow-indigo-500/20 disabled:opacity-50 transition-all"
                >
                  Save Name
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* HIGH-RES FILE PREVIEW MODAL */}
      {/* ======================================================== */}
      {previewFile && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-3 sm:p-6 bg-black/80 backdrop-blur-md animate-fadeIn">
          <div className="bg-white dark:bg-slate-900 rounded-3xl max-w-4xl w-full border border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col max-h-[95dvh] overflow-hidden">
            
            {/* Header */}
            <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-800/80">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-indigo-500/10 text-indigo-500 flex items-center justify-center shrink-0">
                  <Eye className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <h4 className="text-xs font-bold text-slate-900 dark:text-white truncate">
                    {previewFile.name}
                  </h4>
                  <p className="text-[10px] text-slate-400">
                    {formatFileSize(previewFile.size)} • Uploaded {formatFullDateTime(previewFile.uploadedAt)}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => handleDownloadFile(previewFile)}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-bold transition-all shadow-sm cursor-pointer"
                  title="Download File"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download</span>
                </button>
                <button
                  onClick={() => setPreviewFile(null)}
                  className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-200/50 dark:hover:bg-slate-800 transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Preview Viewport */}
            <div className="p-4 flex-1 overflow-auto flex items-center justify-center bg-slate-100 dark:bg-slate-950/40 min-h-[400px]">
              {(previewFile.type && previewFile.type.startsWith('image/')) || /\.(jpg|jpeg|png|webp|gif|bmp|svg)$/i.test(previewFile.name || '') ? (
                <img
                  src={getDriveFileViewUrl(previewFile)}
                  alt={previewFile.name}
                  className="max-h-[75vh] w-auto max-w-full object-contain rounded-xl shadow-lg border border-slate-200 dark:border-slate-700"
                />
              ) : previewFile.type === 'application/pdf' || (previewFile.name || '').toLowerCase().endsWith('.pdf') ? (
                <iframe
                  src={getDriveFileViewUrl(previewFile)}
                  title={previewFile.name}
                  className="w-full h-[75vh] rounded-xl border border-slate-200 dark:border-slate-700 bg-white"
                />
              ) : (
                <div className="text-center p-8 space-y-3">
                  <File className="w-16 h-16 text-indigo-400 mx-auto" />
                  <p className="text-xs text-slate-400">
                    Direct in-browser preview not supported for this file type.
                  </p>
                  <button
                    onClick={() => handleDownloadFile(previewFile)}
                    className="px-4 py-2 rounded-xl text-xs font-bold bg-indigo-600 text-white hover:bg-indigo-700"
                  >
                    Download to View
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* CUSTOMER BANK ACCOUNTS & UPI QR MODAL */}
      {/* ======================================================== */}
      {isBankModalOpen && bankCustomer && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-3 sm:p-5 bg-black/75 backdrop-blur-sm animate-fadeIn">
          <div className="bg-white dark:bg-slate-900 rounded-3xl max-w-3xl w-full border border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col max-h-[92dvh] overflow-hidden">
            
            {/* Modal Header */}
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-800/80">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
                  <Landmark className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                    Bank Accounts & UPI / QR
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-2 flex-wrap">
                    <span>Customer: <strong className="text-slate-800 dark:text-slate-200">{bankCustomer.name}</strong></span>
                    <span>•</span>
                    <span>{bankCustomer.phone}</span>
                    <span className="px-1.5 py-0.2 rounded text-[10px] font-semibold bg-indigo-100 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-400">
                      {bankCustomer.category}
                    </span>
                  </p>
                </div>
              </div>

              <button
                onClick={() => setIsBankModalOpen(false)}
                className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-200/50 dark:hover:bg-slate-800 transition-colors"
                title="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Navigation Tabs & Add Buttons */}
            <div className="px-6 py-3 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-slate-900">
              <div className="flex items-center gap-2 bg-slate-100 dark:bg-slate-800 p-1 rounded-2xl">
                <button
                  type="button"
                  onClick={() => setActiveBankTab('accounts')}
                  className={`flex items-center gap-2 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all ${
                    activeBankTab === 'accounts'
                      ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-400 shadow-sm'
                      : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Landmark className="w-3.5 h-3.5" />
                  <span>Bank Accounts ({bankAccounts.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveBankTab('upi')}
                  className={`flex items-center gap-2 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all ${
                    activeBankTab === 'upi'
                      ? 'bg-white dark:bg-slate-700 text-indigo-600 dark:text-indigo-400 shadow-sm'
                      : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <QrCode className="w-3.5 h-3.5" />
                  <span>UPI & QR Codes ({upiDetails.length})</span>
                </button>
              </div>

              {activeBankTab === 'accounts' ? (
                <button
                  type="button"
                  onClick={() => setIsAddingAccount(!isAddingAccount)}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition-all shadow-sm"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{isAddingAccount ? 'Cancel' : 'Add Bank Account'}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setIsAddingUpi(!isAddingUpi)}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-all shadow-sm"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{isAddingUpi ? 'Cancel' : 'Add UPI / QR'}</span>
                </button>
              )}
            </div>

            {/* Modal Body */}
            <div className="p-6 overflow-y-auto space-y-6 flex-1 bg-slate-50/50 dark:bg-slate-950/40">
              
              {/* TAB 1: BANK ACCOUNTS */}
              {activeBankTab === 'accounts' && (
                <div className="space-y-5">
                  {/* Add Account Form */}
                  {isAddingAccount && (
                    <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-slate-800 border-2 border-indigo-500/20 shadow-md space-y-4 animate-fadeIn">
                      <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-700">
                        <h4 className="text-xs font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400 flex items-center gap-1.5">
                          <Plus className="w-3.5 h-3.5" /> New Bank Account Details
                        </h4>
                        <span className="text-[11px] text-slate-400">Click to save in customer portfolio</span>
                      </div>

                      <form onSubmit={handleSaveBankAccount} className="space-y-4">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                          {/* Bank Name Dropdown */}
                          <div className="sm:col-span-2 space-y-1">
                            <label className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                              Select Bank <span className="text-rose-500">*</span>
                            </label>
                            <select
                              value={bankFormName}
                              onChange={(e) => setBankFormName(e.target.value)}
                              className="w-full px-3.5 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500"
                            >
                              {POPULAR_BANKS.map((b) => (
                                <option key={b} value={b}>{b}</option>
                              ))}
                            </select>
                            {bankFormName === 'Other Bank' && (
                              <input
                                type="text"
                                placeholder="Enter Bank Name"
                                value={bankFormCustomName}
                                onChange={(e) => setBankFormCustomName(e.target.value)}
                                className="mt-2 w-full px-3.5 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500"
                                required
                              />
                            )}
                          </div>

                          {/* Account Holder Name */}
                          <div className="space-y-1">
                            <label className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                              Account Holder Name
                            </label>
                            <input
                              type="text"
                              value={bankFormHolder}
                              onChange={(e) => setBankFormHolder(e.target.value)}
                              placeholder="Account Holder Name"
                              className="w-full px-3.5 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500"
                            />
                          </div>

                          {/* Account Type */}
                          <div className="space-y-1">
                            <label className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                              Account Type
                            </label>
                            <select
                              value={bankFormType}
                              onChange={(e) => setBankFormType(e.target.value as any)}
                              className="w-full px-3.5 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500"
                            >
                              <option value="Savings">Savings Account</option>
                              <option value="Current">Current Account</option>
                              <option value="Corporate">Corporate Account</option>
                            </select>
                          </div>

                          {/* Account Number */}
                          <div className="space-y-1">
                            <label className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                              Account Number <span className="text-rose-500">*</span>
                            </label>
                            <input
                              type="text"
                              value={bankFormAccNumber}
                              onChange={(e) => setBankFormAccNumber(e.target.value)}
                              placeholder="e.g. 100029384756"
                              required
                              className="w-full px-3.5 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 font-mono font-bold focus:outline-none focus:ring-2 focus:ring-indigo-500"
                            />
                          </div>

                          {/* IFSC Code */}
                          <div className="space-y-1">
                            <label className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                              IFSC Code <span className="text-rose-500">*</span>
                            </label>
                            <input
                              type="text"
                              value={bankFormIfsc}
                              onChange={(e) => setBankFormIfsc(e.target.value.toUpperCase())}
                              placeholder="e.g. SBIN0001234"
                              required
                              className="w-full px-3.5 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 font-mono font-bold uppercase focus:outline-none focus:ring-2 focus:ring-indigo-500"
                            />
                          </div>

                          {/* Branch Name */}
                          <div className="sm:col-span-2 space-y-1">
                            <label className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                              Branch Name (Optional)
                            </label>
                            <input
                              type="text"
                              value={bankFormBranch}
                              onChange={(e) => setBankFormBranch(e.target.value)}
                              placeholder="e.g. Connaught Place Branch, New Delhi"
                              className="w-full px-3.5 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 font-medium focus:outline-none focus:ring-2 focus:ring-indigo-500"
                            />
                          </div>
                        </div>

                        <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-700">
                          <button
                            type="button"
                            onClick={() => setIsAddingAccount(false)}
                            className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
                          >
                            Cancel
                          </button>
                          <button
                            type="submit"
                            className="px-5 py-2 rounded-xl text-xs font-bold text-white fintech-gradient-primary shadow-md shadow-indigo-500/20 hover:opacity-95 transition-all"
                          >
                            Save Bank Account
                          </button>
                        </div>
                      </form>
                    </div>
                  )}

                  {/* Saved Bank Accounts List */}
                  {bankAccounts.length === 0 && !isAddingAccount ? (
                    <div className="text-center py-12 px-4 rounded-3xl bg-white dark:bg-slate-800/60 border border-dashed border-slate-200 dark:border-slate-700 space-y-3">
                      <div className="w-12 h-12 rounded-2xl bg-indigo-50 dark:bg-indigo-950 text-indigo-500 flex items-center justify-center mx-auto">
                        <Landmark className="w-6 h-6" />
                      </div>
                      <h4 className="text-sm font-bold text-slate-800 dark:text-slate-200">
                        No Bank Accounts Added Yet
                      </h4>
                      <p className="text-xs text-slate-400 max-w-sm mx-auto">
                        Add this customer&apos;s bank account details to easily view and copy Account Number and IFSC Code during transactions.
                      </p>
                      <button
                        type="button"
                        onClick={() => setIsAddingAccount(true)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 shadow-sm"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add First Bank Account</span>
                      </button>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {bankAccounts.map((acc) => {
                        const accCopied = copiedKey === `${acc.id}_acc`;
                        const ifscCopied = copiedKey === `${acc.id}_ifsc`;

                        return (
                          <div
                            key={acc.id}
                            className="p-4 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700/80 shadow-sm space-y-3.5 hover:border-indigo-300 dark:hover:border-indigo-600 transition-all group"
                          >
                            {/* Card Top */}
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <div className="flex items-center gap-2">
                                  <span className="font-bold text-sm text-slate-900 dark:text-white truncate">
                                    {acc.bankName}
                                  </span>
                                  <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold uppercase ${
                                    acc.accountType === 'Current'
                                      ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                                      : acc.accountType === 'Corporate'
                                      ? 'bg-purple-100 text-purple-700 dark:bg-purple-950 dark:text-purple-300'
                                      : 'bg-blue-100 text-blue-700 dark:bg-blue-950 dark:text-blue-300'
                                  }`}>
                                    {acc.accountType}
                                  </span>
                                </div>
                                <div className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1 mt-0.5">
                                  <User className="w-3 h-3 text-slate-400" />
                                  <span className="truncate">{acc.accountHolderName}</span>
                                </div>
                              </div>

                              <button
                                type="button"
                                onClick={() => handleDeleteBankAccount(acc.id)}
                                className="p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition-colors"
                                title="Delete Account"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>

                            {/* Clickable Account Number Box */}
                            <div
                              onClick={() => handleCopyValue(acc.accountNumber, 'Account Number', `${acc.id}_acc`)}
                              className={`p-2.5 rounded-xl border transition-all cursor-pointer flex items-center justify-between gap-2 ${
                                accCopied
                                  ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-700'
                                  : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-700 hover:border-indigo-400 dark:hover:border-indigo-500'
                              }`}
                              title="Click to copy Account Number"
                            >
                              <div className="min-w-0">
                                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                                  Account Number
                                </div>
                                <div className="font-mono font-bold text-sm text-slate-900 dark:text-white truncate">
                                  {acc.accountNumber}
                                </div>
                              </div>

                              <div className="shrink-0 flex items-center gap-1 text-xs font-semibold">
                                {accCopied ? (
                                  <span className="flex items-center gap-1 text-emerald-600 dark:text-emerald-400 text-xs font-bold animate-fadeIn">
                                    <Check className="w-3.5 h-3.5" /> Copied!
                                  </span>
                                ) : (
                                  <span className="flex items-center gap-1 text-indigo-600 dark:text-indigo-400 text-xs">
                                    <Copy className="w-3.5 h-3.5" /> Copy
                                  </span>
                                )}
                              </div>
                            </div>

                            {/* Clickable IFSC Code Box */}
                            <div
                              onClick={() => handleCopyValue(acc.ifscCode, 'IFSC Code', `${acc.id}_ifsc`)}
                              className={`p-2.5 rounded-xl border transition-all cursor-pointer flex items-center justify-between gap-2 ${
                                ifscCopied
                                  ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-700'
                                  : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-700 hover:border-indigo-400 dark:hover:border-indigo-500'
                              }`}
                              title="Click to copy IFSC Code"
                            >
                              <div className="min-w-0">
                                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                                  IFSC Code
                                </div>
                                <div className="font-mono font-bold text-xs uppercase text-slate-900 dark:text-white truncate">
                                  {acc.ifscCode}
                                </div>
                              </div>

                              <div className="shrink-0 flex items-center gap-1 text-xs font-semibold">
                                {ifscCopied ? (
                                  <span className="flex items-center gap-1 text-emerald-600 dark:text-emerald-400 text-xs font-bold animate-fadeIn">
                                    <Check className="w-3.5 h-3.5" /> Copied!
                                  </span>
                                ) : (
                                  <span className="flex items-center gap-1 text-indigo-600 dark:text-indigo-400 text-xs">
                                    <Copy className="w-3.5 h-3.5" /> Copy
                                  </span>
                                )}
                              </div>
                            </div>

                            {/* Branch info */}
                            {acc.branchName && (
                              <div className="text-[11px] text-slate-400 flex items-center gap-1 pt-1">
                                <MapPin className="w-3 h-3 text-slate-400 shrink-0" />
                                <span className="truncate">{acc.branchName}</span>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* TAB 2: UPI & QR CODES */}
              {activeBankTab === 'upi' && (
                <div className="space-y-5">
                  {/* Add UPI Form */}
                  {isAddingUpi && (
                    <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-slate-800 border-2 border-emerald-500/20 shadow-md space-y-4 animate-fadeIn">
                      <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-700">
                        <h4 className="text-xs font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5">
                          <Plus className="w-3.5 h-3.5" /> Add UPI ID / QR Code
                        </h4>
                        <span className="text-[11px] text-slate-400">Save custom UPI or upload QR</span>
                      </div>

                      <form onSubmit={handleSaveUpiDetail} className="space-y-4">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                          {/* UPI ID */}
                          <div className="space-y-1">
                            <label className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                              UPI ID / VPA <span className="text-rose-500">*</span>
                            </label>
                            <input
                              type="text"
                              value={upiFormId}
                              onChange={(e) => setUpiFormId(e.target.value)}
                              placeholder="e.g. user@oksbi, 9876543210@paytm"
                              required
                              className="w-full px-3.5 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 font-mono font-bold focus:outline-none focus:ring-2 focus:ring-emerald-500"
                            />
                          </div>

                          {/* App Provider */}
                          <div className="space-y-1">
                            <label className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                              App / Provider
                            </label>
                            <select
                              value={upiFormApp}
                              onChange={(e) => setUpiFormApp(e.target.value)}
                              className="w-full px-3.5 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500"
                            >
                              {UPI_APPS.map((app) => (
                                <option key={app} value={app}>{app}</option>
                              ))}
                            </select>
                          </div>

                          {/* Payee Name */}
                          <div className="sm:col-span-2 space-y-1">
                            <label className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                              Payee / Holder Name
                            </label>
                            <input
                              type="text"
                              value={upiFormHolder}
                              onChange={(e) => setUpiFormHolder(e.target.value)}
                              placeholder="Payee Name"
                              className="w-full px-3.5 py-2 text-xs rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 font-medium focus:outline-none focus:ring-2 focus:ring-emerald-500"
                            />
                          </div>

                          {/* QR Upload */}
                          <div className="sm:col-span-2 space-y-2">
                            <label className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                              QR Code Image (Optional)
                            </label>
                            <div className="flex items-center gap-3">
                              <input
                                ref={upiQrInputRef}
                                type="file"
                                accept="image/*"
                                onChange={handleUpiQrImageUpload}
                                className="hidden"
                              />
                              <button
                                type="button"
                                onClick={() => upiQrInputRef.current?.click()}
                                className="flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-600 transition-colors cursor-pointer"
                              >
                                <Upload className="w-3.5 h-3.5 text-slate-500" />
                                <span>{upiFormQrImage ? 'Change QR Image' : 'Upload QR Image'}</span>
                              </button>
                              {upiFormQrImage && (
                                <div className="flex items-center gap-2">
                                  <img
                                    src={upiFormQrImage}
                                    alt="QR Preview"
                                    className="w-8 h-8 rounded-lg object-contain border border-slate-300 dark:border-slate-600 bg-white"
                                  />
                                  <button
                                    type="button"
                                    onClick={() => setUpiFormQrImage(null)}
                                    className="text-xs text-rose-500 hover:underline"
                                  >
                                    Remove
                                  </button>
                                </div>
                              )}
                            </div>
                            <p className="text-[11px] text-slate-400">
                              Upload customer&apos;s physical QR image, or leave empty to auto-generate a digital QR code from the UPI ID.
                            </p>
                          </div>
                        </div>

                        <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-700">
                          <button
                            type="button"
                            onClick={() => setIsAddingUpi(false)}
                            className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
                          >
                            Cancel
                          </button>
                          <button
                            type="submit"
                            className="px-5 py-2 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 shadow-md shadow-emerald-500/20 transition-all"
                          >
                            Save UPI / QR
                          </button>
                        </div>
                      </form>
                    </div>
                  )}

                  {/* Saved UPI / QR List */}
                  {upiDetails.length === 0 && !isAddingUpi ? (
                    <div className="text-center py-12 px-4 rounded-3xl bg-white dark:bg-slate-800/60 border border-dashed border-slate-200 dark:border-slate-700 space-y-3">
                      <div className="w-12 h-12 rounded-2xl bg-emerald-50 dark:bg-emerald-950 text-emerald-500 flex items-center justify-center mx-auto">
                        <QrCode className="w-6 h-6" />
                      </div>
                      <h4 className="text-sm font-bold text-slate-800 dark:text-slate-200">
                        No UPI IDs or QR Codes Added Yet
                      </h4>
                      <p className="text-xs text-slate-400 max-w-sm mx-auto">
                        Save multiple UPI IDs and QR codes for instant 1-click copying and scanning.
                      </p>
                      <button
                        type="button"
                        onClick={() => setIsAddingUpi(true)}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 shadow-sm"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Add First UPI / QR</span>
                      </button>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {upiDetails.map((upi) => {
                        const upiCopied = copiedKey === `${upi.id}_upi`;
                        const payeeName = upi.holderName || bankCustomer.name;
                        const qrCodeUrl = upi.qrImageUrl || getQrCodeUrl(buildUpiUri(upi.upiId, payeeName));

                        return (
                          <div
                            key={upi.id}
                            className="p-4 rounded-2xl bg-white dark:bg-slate-800 border border-slate-200/80 dark:border-slate-700/80 shadow-sm space-y-3 hover:border-emerald-300 dark:hover:border-emerald-600 transition-all flex flex-col justify-between"
                          >
                            <div>
                              {/* Card Top */}
                              <div className="flex items-start justify-between gap-2">
                                <div>
                                  <span className="text-[10px] px-2.5 py-0.5 rounded-full font-bold uppercase bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
                                    {upi.appName || 'UPI'}
                                  </span>
                                  <div className="text-xs font-semibold text-slate-800 dark:text-slate-200 mt-1 flex items-center gap-1">
                                    <User className="w-3 h-3 text-slate-400" />
                                    <span>{payeeName}</span>
                                  </div>
                                </div>

                                <button
                                  type="button"
                                  onClick={() => handleDeleteUpiDetail(upi.id)}
                                  className="p-1 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition-colors"
                                  title="Delete UPI"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>

                              {/* Clickable UPI Box */}
                              <div
                                onClick={() => handleCopyValue(upi.upiId, 'UPI ID', `${upi.id}_upi`)}
                                className={`mt-3 p-2.5 rounded-xl border transition-all cursor-pointer flex items-center justify-between gap-2 ${
                                  upiCopied
                                    ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-700'
                                    : 'bg-slate-50 dark:bg-slate-900 border-slate-200 dark:border-slate-700 hover:border-emerald-400 dark:hover:border-emerald-500'
                                }`}
                                title="Click to copy UPI ID"
                              >
                                <div className="min-w-0">
                                  <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                                    UPI ID / VPA
                                  </div>
                                  <div className="font-mono font-bold text-xs text-slate-900 dark:text-white truncate">
                                    {upi.upiId}
                                  </div>
                                </div>

                                <div className="shrink-0 flex items-center gap-1 text-xs font-semibold">
                                  {upiCopied ? (
                                    <span className="flex items-center gap-1 text-emerald-600 dark:text-emerald-400 text-xs font-bold animate-fadeIn">
                                      <Check className="w-3.5 h-3.5" /> Copied!
                                    </span>
                                  ) : (
                                    <span className="flex items-center gap-1 text-emerald-600 dark:text-emerald-400 text-xs">
                                      <Copy className="w-3.5 h-3.5" /> Copy
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>

                            {/* QR Code Section */}
                            <div className="pt-2 border-t border-slate-100 dark:border-slate-700 flex items-center gap-3">
                              <img
                                src={qrCodeUrl}
                                alt="UPI QR"
                                className="w-16 h-16 rounded-xl border border-slate-200 dark:border-slate-700 bg-white p-1 object-contain shrink-0 cursor-pointer shadow-sm hover:scale-105 transition-transform"
                                onClick={() => setEnlargedQr({ upiId: upi.upiId, qrUrl: qrCodeUrl, holderName: payeeName, appName: upi.appName })}
                                title="Click to enlarge QR"
                              />

                              <div className="space-y-1.5 flex-1 min-w-0">
                                <button
                                  type="button"
                                  onClick={() => setEnlargedQr({ upiId: upi.upiId, qrUrl: qrCodeUrl, holderName: payeeName, appName: upi.appName })}
                                  className="w-full flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-slate-100 hover:bg-slate-200 dark:bg-slate-700 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
                                >
                                  <Eye className="w-3 h-3" />
                                  <span>View QR</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDownloadQrImage(qrCodeUrl, `QR_${upi.upiId.replace(/[^a-zA-Z0-9]/g, '_')}.png`)}
                                  className="w-full flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/50 transition-colors cursor-pointer"
                                >
                                  <Download className="w-3 h-3" />
                                  <span>Download</span>
                                </button>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="px-6 py-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-800/80">
              <span className="text-xs text-slate-400">
                💡 Tip: Click on any Account No, IFSC Code, or UPI ID to copy instantly.
              </span>
              <button
                type="button"
                onClick={() => setIsBankModalOpen(false)}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-slate-200 dark:bg-slate-700 hover:bg-slate-300 dark:hover:bg-slate-600 text-slate-800 dark:text-white transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* ENLARGED UPI QR CODE VIEWER MODAL */}
      {/* ======================================================== */}
      {enlargedQr && (
        <div className="fixed inset-0 z-[75] flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fadeIn">
          <div className="bg-white dark:bg-slate-900 rounded-3xl max-w-sm w-full border border-slate-200 dark:border-slate-800 shadow-2xl p-6 text-center space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
              <div className="text-left">
                <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                  Scan &amp; Pay via UPI
                </h4>
                <p className="text-[11px] text-slate-400">
                  {enlargedQr.appName || 'UPI Payment'}
                </p>
              </div>
              <button
                onClick={() => setEnlargedQr(null)}
                className="p-1 rounded-xl text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-3 bg-white rounded-2xl shadow-inner border border-slate-200 dark:border-slate-700 inline-block">
              <img
                src={enlargedQr.qrUrl}
                alt="Enlarged UPI QR"
                className="w-56 h-56 object-contain mx-auto"
              />
            </div>

            {enlargedQr.holderName && (
              <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                Payee: {enlargedQr.holderName}
              </div>
            )}

            {/* Click to Copy UPI ID */}
            <div
              onClick={() => handleCopyValue(enlargedQr.upiId, 'UPI ID', 'enlarged_upi')}
              className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-between gap-2 cursor-pointer hover:border-emerald-500 transition-all"
              title="Click to copy UPI ID"
            >
              <div className="min-w-0 text-left">
                <span className="text-[10px] text-slate-400 font-bold uppercase block">UPI ID</span>
                <span className="font-mono text-xs font-bold text-slate-900 dark:text-white truncate block">
                  {enlargedQr.upiId}
                </span>
              </div>
              <div className="shrink-0">
                {copiedKey === 'enlarged_upi' ? (
                  <span className="flex items-center gap-1 text-emerald-600 dark:text-emerald-400 text-xs font-bold">
                    <Check className="w-3.5 h-3.5" /> Copied!
                  </span>
                ) : (
                  <span className="flex items-center gap-1 text-indigo-600 dark:text-indigo-400 text-xs">
                    <Copy className="w-3.5 h-3.5" /> Copy
                  </span>
                )}
              </div>
            </div>

            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => handleDownloadQrImage(enlargedQr.qrUrl, `QR_${enlargedQr.upiId.replace(/[^a-zA-Z0-9]/g, '_')}.png`)}
                className="flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 transition-all shadow-md shadow-emerald-500/20 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download QR</span>
              </button>
              <button
                type="button"
                onClick={() => setEnlargedQr(null)}
                className="px-4 py-2.5 rounded-xl text-xs font-bold bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Hidden File Input for Avatar Review Modal Change */}
      <input
        ref={reviewAvatarInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleChangeAvatarInReview}
      />

      {/* Customer Profile Photo Review Modal */}
      {reviewAvatarCustomer && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/75 backdrop-blur-md animate-fadeIn">
          <div className="bg-white dark:bg-slate-900 rounded-[28px] p-6 max-w-md w-full border border-slate-200 dark:border-slate-800 shadow-2xl space-y-5 text-center relative">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800 text-left">
              <div>
                <h3 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <User className="w-4 h-4 text-emerald-500" />
                  <span>Profile Photo</span>
                </h3>
                <p className="text-xs text-slate-400">
                  {reviewAvatarCustomer.name} ({reviewAvatarCustomer.id})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReviewAvatarCustomer(null)}
                className="p-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition-all"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Photo View Box */}
            <div className="relative mx-auto w-56 h-56 rounded-full overflow-hidden bg-slate-100 dark:bg-slate-800 border-2 border-dashed border-slate-200 dark:border-slate-700 flex items-center justify-center shadow-inner group shrink-0 aspect-square">
              <div className="text-center p-4">
                <div className="w-20 h-20 mx-auto rounded-full fintech-gradient-primary text-white font-black text-3xl flex items-center justify-center shadow-lg mb-2">
                  {reviewAvatarCustomer.name?.charAt(0)?.toUpperCase() || 'C'}
                </div>
                <p className="text-xs text-slate-400 font-semibold">{reviewAvatarCustomer.name}</p>
              </div>
              {(reviewAvatarCustomer.avatar || reviewAvatarCustomer.avatarUrl) && (
                <img
                  src={reviewAvatarCustomer.avatar || reviewAvatarCustomer.avatarUrl}
                  alt={reviewAvatarCustomer.name}
                  className="w-full h-full object-cover object-center absolute inset-0 rounded-full"
                  onError={(e) => { (e.target as HTMLElement).style.display = 'none'; }}
                />
              )}

              {isUpdatingAvatarInReview && (
                <div className="absolute inset-0 bg-black/80 backdrop-blur-sm flex flex-col items-center justify-center text-white z-20 p-2">
                  <Loading
                    variant="almost"
                    title="Almost"
                    subtitle="Updating Photo..."
                    size="sm"
                    minHeight="min-h-0"
                  />
                </div>
              )}
            </div>

            {/* Actions: Change / Delete / Close */}
            <div className="flex items-center gap-2 pt-2">
              <button
                type="button"
                disabled={isUpdatingAvatarInReview}
                onClick={() => reviewAvatarInputRef.current?.click()}
                className="flex-1 flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 transition-all shadow-md shadow-emerald-500/20 cursor-pointer disabled:opacity-50"
              >
                <Camera className="w-4 h-4" />
                <span>{(reviewAvatarCustomer.avatar || reviewAvatarCustomer.avatarUrl) ? 'Change Photo' : 'Upload Photo'}</span>
              </button>

              {(reviewAvatarCustomer.avatar || reviewAvatarCustomer.avatarUrl) && (
                <button
                  type="button"
                  disabled={isUpdatingAvatarInReview}
                  onClick={handleDeleteAvatarInReview}
                  className="flex items-center justify-center gap-1.5 py-2.5 px-3.5 rounded-xl text-xs font-bold text-rose-600 bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 dark:hover:bg-rose-900/60 dark:text-rose-400 transition-all cursor-pointer disabled:opacity-50"
                  title="Remove Profile Photo"
                >
                  <Trash2 className="w-4 h-4" />
                  <span>Remove</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setReviewAvatarCustomer(null)}
                className="py-2.5 px-4 rounded-xl text-xs font-bold bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Profile Delete Restriction Modal (First Transaction Creator Only) */}
      {peerDeleteBlockModal.open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl max-w-sm w-full p-6 text-center space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center mx-auto">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <div className="space-y-1.5">
              <h3 className="text-base font-black text-slate-900 dark:text-white">
                Please contact to {peerDeleteBlockModal.merchantName} to delete
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                1st transaction <span className="font-bold text-slate-800 dark:text-slate-200">{peerDeleteBlockModal.merchantName}</span> ne add kiya hai, isliye sirf wahi is profile ko delete kar sakte hain.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setPeerDeleteBlockModal({ open: false, merchantName: '' })}
              className="w-full py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold transition-colors cursor-pointer"
            >
              OK, Got It
            </button>
          </div>
        </div>
      )}

    </div>
  );
}
