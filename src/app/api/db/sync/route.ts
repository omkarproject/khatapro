import { NextRequest, NextResponse } from 'next/server';
import { getSupabaseAdmin, isSupabaseConfigured } from '@/lib/supabase';
import { offloadSyncMediaToStorage } from '@/lib/supabaseMedia';
import { getGlobalBrandingFromDb, saveGlobalBrandingToDb } from '@/lib/globalBranding';
import {
  buildTransactionDbRow,
  invertTransactionType,
  mirrorTransactionsFromDb,
  recalculateCustomerBalance,
  broadcastPeerAlert,
  backfillPeerTransactionsForUser,
} from '@/lib/p2pSync';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function normalizePhone(p?: string | null): string {
  if (!p) return '';
  const digits = p.replace(/\D/g, '');
  if (digits.length > 10) return digits.slice(-10);
  return digits;
}

// --- MAPPERS: Frontend camelCase -> Supabase snake_case ---

function withExcludeFlag(notes: string, excludeTransactions?: boolean): string {
  const clean = String(notes || '').replace(/__exclude_txns:true\s*/g, '').trim();
  return excludeTransactions ? (clean ? `${clean} __exclude_txns:true` : '__exclude_txns:true') : clean;
}

function customerToDb(c: any, userId: string) {
  // Store permanent URL or compact photo, avoid multi-MB strings
  let safeAvatar = c.avatar || c.avatarUrl || null;
  if (safeAvatar && typeof safeAvatar === 'string') {
    if (safeAvatar.includes('view-file?fileId=file_')) {
      safeAvatar = null;
    } else if (safeAvatar.startsWith('data:') && safeAvatar.length > 500000) {
      safeAvatar = (c.driveAvatarId && !c.driveAvatarId.startsWith('file_'))
        ? `/api/backup/google-drive/view-file?fileId=${c.driveAvatarId}`
        : safeAvatar;
    }
  }

  return {
    id: String(c.id),
    user_id: userId,
    name: c.name || '',
    phone: c.phone || '',
    email: c.email || '',
    business_name: c.businessName || '',
    gst_number: c.gstNumber || '',
    address: c.address || '',
    city: c.city || '',
    state: c.state || '',
    credit_limit: Number(c.creditLimit) || 0,
    outstanding_balance: Number(c.outstandingBalance) || 0,
    category: c.category || 'Regular',
    status: (c.isDeleted || c.status === 'deleted') ? 'deleted' : (c.status || 'active'),
    rating: Number(c.rating) || 5,
    notes: withExcludeFlag(c.notes || '', Boolean(c.excludeTransactions)),
    avatar: safeAvatar || null,
    bank_accounts: Array.isArray(c.bankAccounts) ? c.bankAccounts : [],
    upi_details: Array.isArray(c.upiDetails) ? c.upiDetails : [],
    created_at: c.createdAt || new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };
}

function parseFileSizeToBytes(size: any): number {
  if (typeof size === 'number' && !isNaN(size)) return Math.round(size);
  if (!size) return 1024;
  const s = String(size).toUpperCase().trim();
  const num = parseFloat(s) || 1;
  if (s.includes('GB')) return Math.round(num * 1024 * 1024 * 1024);
  if (s.includes('MB')) return Math.round(num * 1024 * 1024);
  if (s.includes('KB')) return Math.round(num * 1024);
  return Math.round(num);
}

function transactionToDb(t: any, userId: string) {
  // Map frontend types to Postgres check constraint: type IN ('give', 'got')
  const dbType = (t.type === 'debit' || t.type === 'received' || t.type === 'income' || t.type === 'collection' || t.type === 'got') ? 'got' : 'give';

  const baseTags = Array.isArray(t.tags) ? [...t.tags] : [];
  if (t.groupId) baseTags.push(`__grp_id:${t.groupId}`);
  if (t.groupName) baseTags.push(`__grp_name:${encodeURIComponent(t.groupName)}`);
  if (Array.isArray(t.splitMembers) && t.splitMembers.length > 0) baseTags.push(`__grp_split:${JSON.stringify(t.splitMembers)}`);
  if (Array.isArray(t.editHistory) && t.editHistory.length > 0) baseTags.push(`__grp_edits:${JSON.stringify(t.editHistory)}`);
  if (t.isDeleted || t.status === 'deleted') {
    baseTags.push('__is_deleted:true');
    if (t.deletedAt) baseTags.push(`__del_at:${t.deletedAt}`);
    if (t.deletedBy) baseTags.push(`__del_by:${encodeURIComponent(t.deletedBy)}`);
  }

  // Meta envelope to preserve frontend metadata safely across schema variations
  const metaObj = {
    __sk_meta: true,
    origType: t.type || (dbType === 'give' ? 'credit' : 'debit'),
    customerName: t.customerName || '',
    createdBy: t.createdBy || '',
    referenceNo: t.referenceNo || '',
    tags: baseTags,
  };

  // Persist attachments safely across schema variations; retain files whether Drive is ON or OFF
  const sanitizedAttachments = (t.attachments || []).map((att: any) => {
    let obj: any = null;
    if (typeof att === 'object' && att !== null) {
      if (att.__sk_meta) return null;
      obj = att;
    } else if (typeof att === 'string') {
      if (att.includes('__sk_meta')) return null;
      try {
        obj = JSON.parse(att);
      } catch {
        return att;
      }
    } else {
      return '';
    }

    if (obj) {
      let safeUrl = obj.url || '';
      if (safeUrl.startsWith('data:') && obj.driveFileId && !obj.driveFileId.startsWith('file_')) {
        safeUrl = `/api/backup/google-drive/view-file?fileId=${obj.driveFileId}`;
      }
      return JSON.stringify({
        ...obj,
        url: safeUrl,
      });
    }
    return '';
  }).filter(Boolean);

  sanitizedAttachments.push(JSON.stringify(metaObj));

  return {
    id: String(t.id),
    user_id: userId,
    customer_id: t.customerId || null,
    type: dbType,
    amount: Number(t.amount) || 0,
    date: t.date || new Date().toISOString().split('T')[0],
    description: t.note || t.description || '',
    category: t.category || 'General',
    payment_mode: t.paymentMode || 'cash',
    status: (t.isDeleted || t.status === 'deleted') ? 'deleted' : (t.status || 'completed'),
    bill_number: t.referenceNo || '',
    invoice_id: t.invoiceId || null,
    attachments: sanitizedAttachments,
    created_at: t.createdAt || new Date().toISOString(),
    updated_at: t.updatedAt || new Date().toISOString(),
  };
}

function productToDb(p: any, userId: string) {
  const images = Array.isArray(p.images) && p.images.length > 0 
    ? p.images 
    : (p.imageUrl ? [p.imageUrl] : []);

  return {
    id: String(p.id),
    user_id: userId,
    name: p.name || '',
    sku: p.sku || '',
    barcode: p.barcode || '',
    category: p.category || 'General',
    purchase_price: Number(p.purchasePrice) || 0,
    selling_price: Number(p.sellingPrice) || 0,
    mrp: Number(p.mrp || p.sellingPrice) || 0,
    current_stock: Number(p.currentStock) || 0,
    min_stock_alert: Number(p.minStock ?? p.minStockAlert ?? 0),
    unit: p.unit || 'pcs',
    images,
    description: p.description || (p.location ? `Loc: ${p.location}` : ''),
    is_active: p.isActive !== false,
    created_at: p.createdAt || new Date().toISOString(),
    updated_at: p.updatedAt || new Date().toISOString(),
  };
}

function invoiceToDb(inv: any, userId: string) {
  const invDate = inv.issueDate || inv.invoiceDate || inv.date || new Date().toISOString().split('T')[0];
  const grandTotal = Number(inv.total ?? inv.grandTotal ?? inv.totalAmount ?? 0);
  const paidAmt = Number(inv.paidAmount || 0);

  return {
    id: String(inv.id),
    user_id: userId,
    invoice_number: inv.invoiceNumber || '',
    type: inv.type || 'sales',
    customer_id: inv.customerId || '',
    customer_name: inv.customerName || '',
    customer_phone: inv.customerPhone || '',
    customer_gst: inv.customerGst || '',
    customer_address: inv.customerAddress || '',
    issue_date: invDate,
    due_date: inv.dueDate || invDate,
    items: Array.isArray(inv.items) ? inv.items : [],
    subtotal: Number(inv.subtotal) || 0,
    discount_amount: Number(inv.discountAmount ?? inv.discountTotal ?? 0),
    tax_amount: Number(inv.taxAmount ?? inv.totalTax ?? inv.taxTotal ?? 0),
    cgst: Number(inv.cgst ?? inv.cgstAmount ?? 0),
    sgst: Number(inv.sgst ?? inv.sgstAmount ?? 0),
    igst: Number(inv.igst ?? inv.igstAmount ?? 0),
    total: grandTotal,
    paid_amount: paidAmt,
    status: inv.status || inv.paymentStatus || 'unpaid',
    payment_date: inv.paymentDate || null,
    receipt_url: inv.receiptUrl || null,
    receipt_name: inv.receiptName || null,
    receipt_type: inv.receiptType || null,
    status_history: Array.isArray(inv.statusHistory) ? inv.statusHistory : [],
    applied_charges: Array.isArray(inv.appliedCharges) ? inv.appliedCharges : [],
    notes: inv.notes || '',
    terms: inv.terms || '',
    upi_payment_qr: inv.upiPaymentQr || null,
    stock_deducted: Boolean(inv.stockDeducted),
    created_at: inv.createdAt || new Date().toISOString(),
  };
}

function expenseToDb(e: any, userId: string) {
  const safeReceiptUrls = Array.isArray(e.receiptUrls) && e.receiptUrls.length > 0
    ? e.receiptUrls.filter((u: any) => typeof u === 'string' && u.trim().length > 0)
    : (e.receiptUrl && typeof e.receiptUrl === 'string' && e.receiptUrl.trim().length > 0 ? [e.receiptUrl.trim()] : []);

  const safeReceiptUrl = e.receiptUrl || safeReceiptUrls[0] || null;

  return {
    id: String(e.id),
    user_id: userId,
    title: e.title || '',
    amount: Number(e.amount) || 0,
    category: e.category || 'General',
    date: e.date || new Date().toISOString().split('T')[0],
    payment_mode: e.paymentMode || 'cash',
    notes: e.notes || e.note || (e.paidTo ? `Paid to: ${e.paidTo}` : ''),
    receipt_url: safeReceiptUrl,
    receipt_urls: safeReceiptUrls,
    is_recurring: Boolean(e.isRecurring),
    recurring_frequency: e.recurringFrequency || null,
    tags: Array.isArray(e.tags) ? e.tags : [],
    created_at: e.createdAt || new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };
}

function savingsGoalToDb(s: any, userId: string) {
  return {
    id: String(s.id),
    user_id: userId,
    title: s.title || '',
    target_amount: Number(s.targetAmount) || 0,
    current_amount: Number(s.currentAmount) || 0,
    category: s.category || 'Emergency Fund',
    deadline: s.deadline || s.targetDate || '',
    notes: s.notes || s.note || null,
    icon: s.icon || s.color || null,
    document_url: s.documentUrl || null,
    document_name: s.documentName || null,
    document_type: s.documentType || null,
    deposits: Array.isArray(s.deposits) ? s.deposits : [],
    created_at: s.createdAt || new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };
}

function reminderToDb(r: any, userId: string) {
  return {
    id: String(r.id),
    user_id: userId,
    customer_id: r.customerId || '',
    customer_name: r.customerName || '',
    customer_phone: r.customerPhone || '',
    customer_email: r.customerEmail || '',
    amount: Number(r.amount) || 0,
    due_date: r.dueDate || '',
    reminder_type: r.reminderType || r.type || 'upcoming',
    status: r.status || 'pending',
    custom_message: r.notes || r.note || r.customMessage || r.messageTemplate || '',
    sent_history: Array.isArray(r.sentHistory) ? r.sentHistory : [],
    created_at: r.createdAt || new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };
}

function documentToDb(d: any, userId: string) {
  let fileUrl = d.fileUrl || '';
  if (fileUrl.startsWith('data:') && d.driveFileId && !d.driveFileId.startsWith('file_')) {
    fileUrl = `/api/backup/google-drive/view-file?fileId=${d.driveFileId}`;
  }
  if (!fileUrl && d.driveFileId && !d.driveFileId.startsWith('file_')) {
    fileUrl = `/api/backup/google-drive/view-file?fileId=${d.driveFileId}`;
  }
  if (!fileUrl) {
    fileUrl = `/docs/${d.title || 'document'}`;
  }

  return {
    id: String(d.id),
    user_id: userId,
    title: d.title || 'Document',
    type: d.type || d.fileType || 'document',
    category: d.category || 'general',
    file_url: fileUrl,
    file_name: d.fileName || d.title || 'file',
    file_size: parseFileSizeToBytes(d.fileSize || d.size),
    mime_type: d.mimeType || d.type || 'application/pdf',
    tags: Array.isArray(d.tags) ? d.tags : [],
    notes: d.notes || '',
    is_locked: Boolean(d.isLocked),
    created_at: d.createdAt || d.uploadedAt || new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };
}

function noteToDb(n: any, userId: string) {
  const cleanTags = (Array.isArray(n.tags) ? n.tags : []).filter((tg: any) => typeof tg === 'string' && !tg.startsWith('__sk_img:'));
  if (n.attachedImage && typeof n.attachedImage === 'string') {
    cleanTags.push(`__sk_img:${n.attachedImage}`);
  }
  return {
    id: String(n.id),
    user_id: userId,
    title: n.title || '',
    content: n.content || n.description || '',
    category: n.category || 'General',
    color: n.color || 'amber',
    is_pinned: Boolean(n.isPinned),
    is_locked: Boolean(n.isLocked),
    tags: cleanTags,
    created_at: n.createdAt || new Date().toISOString(),
    updated_at: n.updatedAt || new Date().toISOString(),
  };
}

function taskToDb(t: any, userId: string) {
  const cleanTags = (Array.isArray(t.tags) ? t.tags : []).filter((tg: any) => typeof tg === 'string' && !tg.startsWith('__sk_img:'));
  if (t.attachedImage && typeof t.attachedImage === 'string') {
    cleanTags.push(`__sk_img:${t.attachedImage}`);
  }
  return {
    id: String(t.id),
    user_id: userId,
    title: t.title || '',
    description: t.description || '',
    priority: t.priority || 'medium',
    due_date: t.dueDate || null,
    completed: Boolean(t.isCompleted || t.completed || t.status === 'completed'),
    category: t.category || 'General',
    tags: cleanTags,
    created_at: t.createdAt || new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };
}

function passwordToDb(p: any, userId: string) {
  const baseNotes = String(p.notes || '').replace(/\n?__sk_img:[^\n]+/g, '').trim();
  const encodedNotes = p.attachedImage && typeof p.attachedImage === 'string'
    ? (baseNotes ? `${baseNotes}\n__sk_img:${p.attachedImage}` : `__sk_img:${p.attachedImage}`)
    : (baseNotes || null);
  return {
    id: String(p.id),
    user_id: userId,
    title: p.title || p.appName || 'Account',
    username: p.username || '',
    password_encrypted: p.password || p.password_encrypted || '',
    url: p.url || p.websiteUrl || null,
    category: p.category || 'Business',
    notes: encodedNotes,
    is_favorite: Boolean(p.isFavorite),
    created_at: p.createdAt || new Date().toISOString(),
    updated_at: p.updatedAt || new Date().toISOString(),
  };
}

function authenticatorToDb(a: any, userId: string) {
  return {
    id: String(a.id),
    user_id: userId,
    issuer: a.issuer || '',
    account_name: a.accountName || a.account_name || '',
    secret_encrypted: a.secret || a.secret_encrypted || '',
    digits: Number(a.digits) || 6,
    period: Number(a.period) || 30,
    algorithm: a.algorithm || 'SHA1',
    icon: a.icon || null,
    created_at: a.createdAt || a.created_at || new Date().toISOString(),
    updated_at: a.updatedAt || a.updated_at || new Date().toISOString(),
  };
}

function customerDriveFolderToDb(f: any, userId: string) {
  return {
    id: String(f.id),
    user_id: userId,
    customer_id: f.customerId || '',
    folder_id: f.folderId || f.id || '',
    folder_name: f.name || f.folderName || 'Folder',
    created_at: f.createdAt || new Date().toISOString(),
  };
}

function customerDriveFileToDb(f: any, userId: string) {
  const driveId = f.driveFileId || f.fileId || f.id || '';
  const proxyUrl = (driveId && !driveId.startsWith('file_')) ? `/api/backup/google-drive/view-file?fileId=${driveId}` : '';
  const safeUrl = f.dataUrl || f.url || '';
  const finalUrl = proxyUrl || safeUrl || '';

  return {
    id: String(f.id),
    user_id: userId,
    customer_id: f.customerId || '',
    file_id: driveId,
    file_name: f.name || f.fileName || 'Untitled File',
    file_size: parseFileSizeToBytes(f.size || f.fileSize),
    mime_type: f.mimeType || f.type || 'application/octet-stream',
    folder_id: f.folderId || null,
    view_link: finalUrl,
    created_at: f.createdAt || new Date().toISOString(),
  };
}

// --- MAPPERS: Supabase snake_case -> Frontend camelCase ---

function customerFromDb(row: any) {
  let avatarUrl = row.avatar || '';
  let driveAvatarId: string | undefined = undefined;
  if (avatarUrl) {
    if (avatarUrl.includes('view-file?fileId=')) {
      driveAvatarId = avatarUrl.split('view-file?fileId=')[1]?.split('&')[0];
      if (driveAvatarId && driveAvatarId.startsWith('file_')) {
        driveAvatarId = undefined;
        avatarUrl = '';
      }
    } else if (avatarUrl.includes('/file/d/')) {
      const match = avatarUrl.match(/\/file\/d\/([a-zA-Z0-9_-]+)/);
      if (match) {
        driveAvatarId = match[1];
        avatarUrl = `/api/backup/google-drive/view-file?fileId=${match[1]}`;
      }
    } else if (/^[a-zA-Z0-9_-]{25,}$/.test(avatarUrl)) {
      driveAvatarId = avatarUrl;
      avatarUrl = `/api/backup/google-drive/view-file?fileId=${avatarUrl}`;
    }
  }

  return {
    id: row.id,
    name: row.name,
    phone: row.phone || '',
    email: row.email || '',
    businessName: row.business_name || '',
    gstNumber: row.gst_number || '',
    address: row.address || '',
    city: row.city || '',
    state: row.state || '',
    creditLimit: Number(row.credit_limit) || 0,
    outstandingBalance: Number(row.outstanding_balance) || 0,
    category: row.category || 'Regular',
    status: row.status || 'active',
    isDeleted: Boolean(row.status === 'deleted'),
    rating: Number(row.rating) || 5,
    notes: (row.notes || '').replace(/__exclude_txns:true\s*/g, '').trim(),
    excludeTransactions: Boolean(row.exclude_transactions || (row.notes && row.notes.includes('__exclude_txns:true'))),
    avatar: avatarUrl,
    avatarUrl: avatarUrl,
    driveAvatarId,
    bankAccounts: row.bank_accounts || [],
    upiDetails: row.upi_details || [],
    createdAt: row.created_at,
    updatedAt: row.updated_at || row.created_at,
  };
}

function transactionFromDb(row: any) {
  let origType = row.type === 'give' ? 'credit' : 'debit';
  let customerName = row.customer_name || '';
  let createdBy = row.created_by || '';
  let referenceNo = row.bill_number || row.reference_no || '';
  let tags: string[] = Array.isArray(row.tags) ? [...row.tags] : [];
  let isDeleted = row.status === 'deleted';
  let deletedAt: string | undefined = undefined;
  let deletedBy: string | undefined = undefined;
  let groupId: string | undefined = undefined;
  let groupName: string | undefined = undefined;
  let splitMembers: any[] | undefined = undefined;
  let editHistory: any[] | undefined = undefined;
  let peerUserId: string | undefined = undefined;
  let peerPhone: string | undefined = undefined;
  let customerPhone: string | undefined = row.customer_phone || undefined;

  const cleanAttachments: string[] = [];

  (row.attachments || []).forEach((att: string) => {
    try {
      const obj = JSON.parse(att);
      if (obj && obj.__sk_meta) {
        if (obj.origType) origType = obj.origType;
        if (obj.customerName && !customerName) customerName = obj.customerName;
        if (obj.createdBy && !createdBy) createdBy = obj.createdBy;
        if (obj.referenceNo && !referenceNo) referenceNo = obj.referenceNo;
        if (Array.isArray(obj.tags)) tags = obj.tags;
        return;
      }

      let driveId = obj.driveFileId;
      if (!driveId && obj.url) {
        if (obj.url.includes('view-file?fileId=')) {
          driveId = obj.url.split('view-file?fileId=')[1]?.split('&')[0];
        } else if (obj.url.includes('/file/d/')) {
          const match = obj.url.match(/\/file\/d\/([a-zA-Z0-9_-]+)/);
          if (match) driveId = match[1];
        }
      }

      if (obj.url && (obj.url.startsWith('https://') || obj.url.startsWith('http://') || obj.url.startsWith('data:'))) {
        cleanAttachments.push(JSON.stringify(obj));
        return;
      }
      if (driveId) {
        cleanAttachments.push(JSON.stringify({
          ...obj,
          driveFileId: driveId,
          url: `/api/backup/google-drive/view-file?fileId=${driveId}`,
        }));
        return;
      }
      cleanAttachments.push(att);
    } catch {
      cleanAttachments.push(att);
    }
  });

  const finalTags: string[] = [];
  tags.forEach((t: string) => {
    if (t.startsWith('__grp_id:')) {
      groupId = t.replace('__grp_id:', '');
    } else if (t.startsWith('__grp_name:')) {
      try {
        groupName = decodeURIComponent(t.replace('__grp_name:', ''));
      } catch {
        groupName = t.replace('__grp_name:', '');
      }
    } else if (t.startsWith('__grp_split:')) {
      try {
        splitMembers = JSON.parse(t.replace('__grp_split:', ''));
      } catch {}
    } else if (t.startsWith('__grp_edits:')) {
      try {
        editHistory = JSON.parse(t.replace('__grp_edits:', ''));
      } catch {}
    } else if (t.startsWith('__del_at:')) {
      deletedAt = t.replace('__del_at:', '');
      isDeleted = true;
    } else if (t.startsWith('__del_by:')) {
      try {
        deletedBy = decodeURIComponent(t.replace('__del_by:', ''));
      } catch {
        deletedBy = t.replace('__del_by:', '');
      }
      isDeleted = true;
    } else if (t.startsWith('__is_deleted:')) {
      isDeleted = true;
    } else if (t.startsWith('__peer_user_id:')) {
      peerUserId = t.replace('__peer_user_id:', '');
    } else if (t.startsWith('__peer_phone:')) {
      peerPhone = t.replace('__peer_phone:', '');
    } else if (t.startsWith('__cust_phone:')) {
      customerPhone = t.replace('__cust_phone:', '');
    } else {
      finalTags.push(t);
    }
  });

  return {
    id: row.id,
    type: origType,
    amount: Number(row.amount) || 0,
    date: row.date,
    customerId: row.customer_id || undefined,
    customerName: customerName || '',
    customerPhone: customerPhone || peerPhone,
    peerUserId,
    peerPhone,
    category: row.category || 'General',
    paymentMode: row.payment_mode || 'cash',
    note: row.description || row.note || '',
    tags: finalTags,
    attachments: cleanAttachments,
    referenceNo: referenceNo,
    status: isDeleted ? 'deleted' : (row.status || 'completed'),
    isDeleted,
    deletedAt,
    deletedBy,
    createdBy: createdBy || '',
    createdAt: row.created_at,
    updatedAt: row.updated_at || row.created_at,
    groupId,
    groupName,
    splitMembers,
    editHistory,
  };
}

function productFromDb(row: any) {
  const img = Array.isArray(row.images) && row.images.length > 0 
    ? row.images[0] 
    : (row.image_url || '');

  return {
    id: row.id,
    name: row.name,
    sku: row.sku || '',
    barcode: row.barcode || '',
    category: row.category || 'General',
    purchasePrice: Number(row.purchase_price) || 0,
    sellingPrice: Number(row.selling_price) || 0,
    mrp: Number(row.mrp || row.selling_price) || 0,
    currentStock: Number(row.current_stock) || 0,
    minStock: Number(row.min_stock_alert ?? row.min_stock ?? 0),
    unit: row.unit || 'pcs',
    supplier: row.supplier || '',
    location: row.location || '',
    imageUrl: img,
    images: Array.isArray(row.images) ? row.images : (img ? [img] : []),
    description: row.description || '',
    isActive: row.is_active !== false,
    updatedAt: row.updated_at,
  };
}

function invoiceFromDb(row: any) {
  const invDate = row.invoice_date || row.issue_date || row.created_at;
  const grandTotal = Number(row.grand_total ?? row.total ?? 0);
  const paidAmt = Number(row.paid_amount || 0);
  const balAmt = Number(row.balance_amount ?? (grandTotal - paidAmt));
  const status = row.payment_status || row.status || 'unpaid';

  let receiptUrl = row.receipt_url || undefined;
  if (receiptUrl && receiptUrl.includes('/file/d/')) {
    const match = receiptUrl.match(/\/file\/d\/([a-zA-Z0-9_-]+)/);
    if (match) receiptUrl = `/api/backup/google-drive/view-file?fileId=${match[1]}`;
  }

  return {
    id: row.id,
    invoiceNumber: row.invoice_number,
    type: row.type || 'sales',
    customerId: row.customer_id,
    customerName: row.customer_name,
    customerPhone: row.customer_phone || '',
    customerGst: row.customer_gst || '',
    customerAddress: row.customer_address || '',
    date: invDate,
    issueDate: invDate,
    dueDate: row.due_date || invDate,
    items: Array.isArray(row.items) ? row.items : [],
    subtotal: Number(row.subtotal) || 0,
    discountAmount: Number(row.discount_amount) || 0,
    taxAmount: Number(row.total_tax ?? row.tax_amount ?? 0),
    cgst: Number(row.cgst_amount ?? row.cgst ?? 0),
    sgst: Number(row.sgst_amount ?? row.sgst ?? 0),
    igst: Number(row.igst_amount ?? row.igst ?? 0),
    total: grandTotal,
    grandTotal: grandTotal,
    totalAmount: grandTotal,
    paidAmount: paidAmt,
    balanceAmount: balAmt,
    status: status,
    paymentStatus: status,
    paymentDate: row.payment_date || undefined,
    paymentMode: row.payment_mode || 'cash',
    notes: row.notes || undefined,
    terms: row.terms || undefined,
    receiptUrl: receiptUrl,
    receiptName: row.receipt_name || undefined,
    receiptType: row.receipt_type || undefined,
    statusHistory: Array.isArray(row.status_history) ? row.status_history : [],
    appliedCharges: Array.isArray(row.applied_charges) ? row.applied_charges : [],
    upiPaymentQr: row.upi_payment_qr || undefined,
    stockDeducted: Boolean(row.stock_deducted),
    createdAt: row.created_at,
    updatedAt: row.updated_at || row.created_at,
  };
}

function expenseFromDb(row: any) {
  let receiptUrl = row.receipt_url || undefined;
  if (receiptUrl && receiptUrl.includes('/file/d/')) {
    const match = receiptUrl.match(/\/file\/d\/([a-zA-Z0-9_-]+)/);
    if (match) receiptUrl = `/api/backup/google-drive/view-file?fileId=${match[1]}`;
  }

  const receiptUrls = (Array.isArray(row.receipt_urls) ? row.receipt_urls : []).map((u: string) => {
    if (u && u.includes('/file/d/')) {
      const match = u.match(/\/file\/d\/([a-zA-Z0-9_-]+)/);
      if (match) return `/api/backup/google-drive/view-file?fileId=${match[1]}`;
    }
    return u;
  }).filter((u: any) => typeof u === 'string' && u.trim().length > 0);

  const finalReceiptUrls = receiptUrls.length > 0
    ? receiptUrls
    : (receiptUrl ? [receiptUrl] : []);

  return {
    id: row.id,
    title: row.title,
    amount: Number(row.amount) || 0,
    category: row.category || 'General',
    date: row.date,
    paymentMode: row.payment_mode || 'cash',
    notes: row.notes || undefined,
    receiptUrl: receiptUrl || finalReceiptUrls[0] || undefined,
    receiptUrls: finalReceiptUrls,
    isRecurring: Boolean(row.is_recurring),
    recurringFrequency: row.recurring_frequency || undefined,
    tags: row.tags || [],
    createdAt: row.created_at,
    updatedAt: row.updated_at || row.created_at,
  };
}

function savingsGoalFromDb(row: any) {
  let docUrl = row.document_url || undefined;
  if (docUrl && docUrl.includes('/file/d/')) {
    const match = docUrl.match(/\/file\/d\/([a-zA-Z0-9_-]+)/);
    if (match) docUrl = `/api/backup/google-drive/view-file?fileId=${match[1]}`;
  }

  return {
    id: row.id,
    title: row.title,
    targetAmount: Number(row.target_amount) || 0,
    currentAmount: Number(row.current_amount) || 0,
    category: row.category || 'Emergency Fund',
    deadline: row.deadline || '',
    targetDate: row.deadline || '',
    notes: row.notes || undefined,
    icon: row.icon || undefined,
    color: row.icon || '#4f46e5',
    documentUrl: docUrl,
    documentName: row.document_name || undefined,
    documentType: row.document_type || undefined,
    deposits: Array.isArray(row.deposits) ? row.deposits : [],
    isCompleted: Number(row.current_amount) >= Number(row.target_amount),
    createdAt: row.created_at,
    updatedAt: row.updated_at || row.created_at,
  };
}

function reminderFromDb(row: any) {
  return {
    id: row.id,
    customerId: row.customer_id,
    customerName: row.customer_name,
    customerPhone: row.customer_phone || '',
    customerEmail: row.customer_email || undefined,
    amount: Number(row.amount) || 0,
    dueDate: row.due_date,
    reminderType: row.reminder_type || 'upcoming',
    type: row.reminder_type || 'upcoming',
    channels: ['sms', 'whatsapp'],
    status: row.status || 'pending',
    messageTemplate: row.custom_message || '',
    customMessage: row.custom_message || '',
    note: row.custom_message || '',
    notes: row.custom_message || '',
    sentHistory: row.sent_history || [],
    createdAt: row.created_at,
    updatedAt: row.updated_at || row.created_at,
  };
}

function documentFromDb(row: any) {
  let fileUrl = row.file_url || '';
  let driveFileId: string | undefined = undefined;
  if (fileUrl.includes('view-file?fileId=')) {
    driveFileId = fileUrl.split('view-file?fileId=')[1]?.split('&')[0];
  } else if (fileUrl.includes('/file/d/')) {
    const match = fileUrl.match(/\/file\/d\/([a-zA-Z0-9_-]+)/);
    if (match) driveFileId = match[1];
  }

  const sizeBytes = Number(row.file_size) || 0;
  const displaySize = sizeBytes > 1048576 
    ? `${(sizeBytes / 1048576).toFixed(1)} MB` 
    : `${Math.round(sizeBytes / 1024) || 1} KB`;

  return {
    id: row.id,
    title: row.title,
    category: row.category || 'general',
    fileUrl: fileUrl,
    fileType: row.type || 'document',
    type: row.type || 'document',
    fileSize: displaySize,
    size: sizeBytes,
    fileName: row.file_name || row.title,
    mimeType: row.mime_type,
    tags: row.tags || [],
    notes: row.notes || '',
    isLocked: Boolean(row.is_locked),
    driveFileId,
    uploadedAt: row.created_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at || row.created_at,
  };
}

function noteFromDb(row: any) {
  const rawTags: string[] = Array.isArray(row.tags) ? row.tags : [];
  const imgTag = rawTags.find((tg: any) => typeof tg === 'string' && tg.startsWith('__sk_img:'));
  const cleanTags = rawTags.filter((tg: any) => typeof tg === 'string' && !tg.startsWith('__sk_img:'));
  return {
    id: row.id,
    title: row.title,
    content: row.content || row.description || '',
    description: row.content || row.description || '',
    category: row.category || 'General',
    color: row.color || 'amber',
    isPinned: Boolean(row.is_pinned),
    isLocked: Boolean(row.is_locked),
    tags: cleanTags,
    attachedImage: imgTag ? imgTag.slice('__sk_img:'.length) : (row.attached_image || undefined),
    createdAt: row.created_at,
    updatedAt: row.updated_at || row.created_at,
  };
}

function taskFromDb(row: any) {
  const isComp = Boolean(row.completed ?? row.is_completed);
  const rawTags: string[] = Array.isArray(row.tags) ? row.tags : [];
  const imgTag = rawTags.find((tg: any) => typeof tg === 'string' && tg.startsWith('__sk_img:'));
  const cleanTags = rawTags.filter((tg: any) => typeof tg === 'string' && !tg.startsWith('__sk_img:'));
  return {
    id: row.id,
    title: row.title,
    description: row.description || '',
    isCompleted: isComp,
    completed: isComp,
    status: isComp ? 'completed' : 'pending',
    dueDate: row.due_date || undefined,
    priority: row.priority || 'medium',
    category: row.category || 'General',
    tags: cleanTags,
    attachedImage: imgTag ? imgTag.slice('__sk_img:'.length) : (row.attached_image || undefined),
    createdAt: row.created_at,
    updatedAt: row.updated_at || row.created_at,
  };
}

function passwordFromDb(row: any) {
  const rawNotes = String(row.notes || '');
  const imgMatch = rawNotes.match(/__sk_img:([^\n]+)/);
  const cleanNotes = rawNotes.replace(/\n?__sk_img:[^\n]+/g, '').trim();
  return {
    id: row.id,
    title: row.title || row.app_name || 'Account',
    appName: row.title || row.app_name || 'Account',
    username: row.username || '',
    password: row.password_encrypted || row.password || '',
    url: row.url || row.website_url || undefined,
    websiteUrl: row.url || row.website_url || undefined,
    notes: cleanNotes || undefined,
    attachedImage: imgMatch?.[1]?.trim() || row.attached_image || undefined,
    category: row.category || 'Business',
    isFavorite: Boolean(row.is_favorite),
    createdAt: row.created_at,
    updatedAt: row.updated_at || row.created_at,
  };
}

function authenticatorFromDb(row: any) {
  return {
    id: String(row.id),
    issuer: row.issuer || '',
    accountName: row.account_name || row.accountName || '',
    secret: row.secret_encrypted || row.secret || '',
    digits: Number(row.digits) || 6,
    period: Number(row.period) || 30,
    algorithm: row.algorithm || 'SHA1',
    icon: row.icon || undefined,
    createdAt: row.created_at || new Date().toISOString(),
    updatedAt: row.updated_at || row.created_at || new Date().toISOString(),
  };
}

function customerDriveFolderFromDb(row: any) {
  return {
    id: row.id,
    customerId: row.customer_id,
    folderId: row.folder_id,
    name: row.folder_name || row.name || 'Folder',
    folderName: row.folder_name || row.name || 'Folder',
    createdAt: row.created_at,
    updatedAt: row.created_at,
  };
}

function customerDriveFileFromDb(row: any) {
  // Extract real Drive file ID (either raw ID or parsed from drive.google.com/file/d/ID/view or view-file)
  let extractedDriveFileId = '';
  const candidateUrl = row.view_link || row.url || row.data_url || '';
  if (candidateUrl.includes('view-file?fileId=')) {
    extractedDriveFileId = candidateUrl.split('view-file?fileId=')[1]?.split('&')[0];
  } else if (candidateUrl.includes('/file/d/')) {
    const match = candidateUrl.match(/\/file\/d\/([a-zA-Z0-9_-]+)/);
    if (match) extractedDriveFileId = match[1];
  } else if (/^[a-zA-Z0-9_-]{25,}$/.test(candidateUrl)) {
    extractedDriveFileId = candidateUrl;
  }

  // Streamable direct URL through our view-file proxy
  const proxyUrl = extractedDriveFileId ? `/api/backup/google-drive/view-file?fileId=${extractedDriveFileId}` : '';
  const finalDisplayUrl = proxyUrl || row.view_link || (row.data_url && row.data_url !== 'file' ? row.data_url : '') || row.url || '';

  const sizeBytes = Number(row.file_size ?? row.size) || 0;
  const displaySize = sizeBytes > 1048576 
    ? `${(sizeBytes / 1048576).toFixed(1)} MB` 
    : `${Math.round(sizeBytes / 1024) || 1} KB`;

  return {
    id: row.id,
    customerId: row.customer_id,
    name: row.file_name || row.name || 'File',
    fileName: row.file_name || row.name || 'File',
    size: sizeBytes,
    fileSize: displaySize,
    type: row.mime_type || row.type || '',
    mimeType: row.mime_type || row.type || undefined,
    url: proxyUrl || row.view_link || row.url || undefined,
    driveFileId: extractedDriveFileId || row.file_id || undefined,
    dataUrl: finalDisplayUrl,
    folderId: row.folder_id || undefined,
    createdAt: row.created_at,
    updatedAt: row.updated_at || row.created_at,
    uploadedAt: row.created_at || row.uploaded_at,
  };
}

function getCallerUserId(req: NextRequest): string | null {
  const header = req.headers.get('x-auth-session') || req.headers.get('authorization')?.replace(/^Bearer\s+/i, '');
  if (header) return header;
  const cookie = req.cookies.get('skp_auth_session')?.value;
  return cookie || null;
}

async function verifyUserAccountActive(
  supabase: any,
  userId: string,
  checkAuthAdmin: boolean = true
): Promise<{ active: boolean; accountDeleted: boolean }> {
  const { data: prof, error: profErr } = await supabase
    .from('profiles')
    .select('id')
    .eq('id', userId)
    .maybeSingle();

  if (!profErr && !prof) {
    return { active: false, accountDeleted: true };
  }

  let hasBlockColumn = true;
  try {
    const { data: blockRow, error: blockErr } = await supabase
      .from('profiles')
      .select('is_blocked')
      .eq('id', userId)
      .maybeSingle();

    if (blockErr) {
      hasBlockColumn = false;
    } else if (blockRow?.is_blocked) {
      return { active: false, accountDeleted: false };
    }
  } catch {
    hasBlockColumn = false;
  }

  if (checkAuthAdmin || !hasBlockColumn) {
    try {
      const { data: authRes, error: authErr } = await supabase.auth.admin.getUserById(userId);
      if (authErr) {
        const msg = String(authErr.message || '').toLowerCase();
        if (authErr.status === 404 || msg.includes('not found')) {
          return { active: false, accountDeleted: true };
        }
      } else if (!authRes?.user) {
        return { active: false, accountDeleted: true };
      } else if (authRes.user.user_metadata?.is_blocked) {
        return { active: false, accountDeleted: false };
      }
    } catch {}
  }

  return { active: true, accountDeleted: false };
}

// GET: Fetch all modules for a specific user from Supabase PostgreSQL (returns camelCase objects)
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const userId = searchParams.get('userId');

    if (!userId) {
      return NextResponse.json({ success: false, message: 'userId query parameter is required' }, { status: 400 });
    }

    if (!UUID_REGEX.test(userId)) {
      // Local/guest user session (not a UUID) -> return empty object gracefully
      return NextResponse.json({
        success: true,
        userId,
        provider: 'supabase',
        data: {},
      });
    }

    if (!isSupabaseConfigured()) {
      return NextResponse.json({ success: false, message: 'Supabase Cloud Database is not configured' }, { status: 500 });
    }

    const supabase = getSupabaseAdmin();
    if (!supabase) {
      return NextResponse.json({ success: false, message: 'Could not connect to Supabase Cloud Database' }, { status: 500 });
    }

    const isVersionCheck = searchParams.get('checkVersion') === 'true';

    // Abort sync & force logout if account was deleted or blocked by Admin
    const accountStatus = await verifyUserAccountActive(supabase, userId, !isVersionCheck);
    if (!accountStatus.active) {
      return NextResponse.json(
        {
          success: false,
          forceLogout: true,
          accountDeleted: accountStatus.accountDeleted,
          message: 'Account removed or blocked.',
        },
        { status: 401 }
      );
    }

    // Fast sub-25ms version check for lightweight cross-device change detection
    if (isVersionCheck) {
      const [setRes, txnRes, custRes] = await Promise.all([
        supabase.from('system_settings').select('updated_at').eq('user_id', userId).maybeSingle(),
        supabase.from('transactions').select('updated_at').eq('user_id', userId).order('updated_at', { ascending: false }).limit(1).maybeSingle(),
        supabase.from('customers').select('updated_at').eq('user_id', userId).order('updated_at', { ascending: false }).limit(1).maybeSingle(),
      ]);

      const v1 = setRes.data?.updated_at || '';
      const v2 = txnRes.data?.updated_at || '';
      const v3 = custRes.data?.updated_at || '';
      const finalVersion = [v1, v2, v3].sort().pop() || '';

      return NextResponse.json({
        success: true,
        version: finalVersion,
        timestamp: Date.now(),
      });
    }

    // Security check: Validate caller session against requested userId to prevent IDOR
    const callerId = getCallerUserId(req);
    if (callerId && callerId !== userId) {
      const { data: callerProfile } = await supabase.from('profiles').select('email, role').eq('id', callerId).maybeSingle();
      const isSuperAdmin = callerProfile?.email === 'anantyadav8924@gmail.com' || callerProfile?.role === 'super_admin';
      if (!isSuperAdmin) {
        return NextResponse.json({ success: false, message: 'Forbidden: You do not have permission to access this user ledger' }, { status: 403 });
      }
    }

    const [
      sbCust,
      sbTxn,
      sbInv,
      sbProd,
      sbExp,
      sbSavings,
      sbRem,
      sbDoc,
      sbNotes,
      sbTasks,
      sbPass,
      sbAuth,
      sbDriveFld,
      sbDriveFile,
      sbSet,
      sbProfile,
      globalBranding,
      grpCfgRes,
    ] = await Promise.all([
      supabase.from('customers').select('*').eq('user_id', userId),
      supabase.from('transactions').select('*').eq('user_id', userId),
      supabase.from('invoices').select('*').eq('user_id', userId),
      supabase.from('products').select('*').eq('user_id', userId),
      supabase.from('expenses').select('*').eq('user_id', userId),
      supabase.from('savings_goals').select('*').eq('user_id', userId),
      supabase.from('payment_reminders').select('*').eq('user_id', userId),
      supabase.from('documents').select('*').eq('user_id', userId),
      supabase.from('notes').select('*').eq('user_id', userId),
      supabase.from('tasks').select('*').eq('user_id', userId),
      supabase.from('passwords').select('*').eq('user_id', userId),
      supabase.from('authenticators').select('*').eq('user_id', userId),
      supabase.from('customer_drive_folders').select('*').eq('user_id', userId),
      supabase.from('customer_drive_files').select('*').eq('user_id', userId),
      supabase.from('system_settings').select('*').eq('user_id', userId).maybeSingle(),
      supabase.from('profiles').select('*').eq('id', userId).maybeSingle(),
      getGlobalBrandingFromDb().catch(() => null),
      supabase.from('global_config').select('maintenance_mode').eq('id', 'shared_khata_groups').maybeSingle(),
    ]);

    // Ensure any old/missing transactions from verified peer merchants (e.g., Kanhaiya07k) are mirrored before returning
    const didBackfill = await backfillPeerTransactionsForUser(
      supabase,
      userId,
      sbCust.data || [],
      sbProfile.data || null
    );
    let finalCustRows = sbCust.data || [];
    let finalTxnRows = sbTxn.data || [];
    if (didBackfill) {
      const [freshCust, freshTxn] = await Promise.all([
        supabase.from('customers').select('*').eq('user_id', userId),
        supabase.from('transactions').select('*').eq('user_id', userId),
      ]);
      if (freshCust.data) finalCustRows = freshCust.data;
      if (freshTxn.data) finalTxnRows = freshTxn.data;
    }

    const logo = sbProfile.data?.avatar_url || sbSet.data?.payment_settings?.businessLogo || sbSet.data?.business_logo || '';

    const finalUser = sbProfile.data ? {
      id: sbProfile.data.id,
      name: sbProfile.data.name || sbProfile.data.full_name || '',
      email: sbProfile.data.email || '',
      phone: sbProfile.data.phone || '',
      businessName: sbProfile.data.business_name || '',
      avatarUrl: logo,
      role: sbProfile.data.role || 'user',
      createdAt: sbProfile.data.created_at || new Date().toISOString(),
    } : null;

    const finalSettings = sbSet.data ? {
      businessName: sbSet.data.business_name || '',
      businessLogo: logo,
      businessTagline: sbSet.data.business_tagline || '',
      businessPhone: sbSet.data.business_phone || '',
      businessEmail: sbSet.data.business_email || '',
      businessAddress: sbSet.data.business_address || '',
      monthlyBudgetCap: sbSet.data.payment_settings?.monthlyBudgetCap ?? 150000,
      expenseCategories: sbSet.data.payment_settings?.expenseCategories,
      savingsCategories: sbSet.data.payment_settings?.savingsCategories,
      currency: sbSet.data.payment_settings?.currency || 'INR',
      language: sbSet.data.payment_settings?.language || 'en',
      gstin: sbSet.data.payment_settings?.gstin || '',
      paymentSettings: {
        ...(sbSet.data.payment_settings || {}),
        monthlyBudgetCap: sbSet.data.payment_settings?.monthlyBudgetCap ?? 150000,
        businessLogo: logo,
        darkMode: (sbSet.data.dark_mode !== undefined && sbSet.data.dark_mode !== null)
          ? Boolean(sbSet.data.dark_mode)
          : Boolean(sbSet.data.payment_settings?.darkMode),
      },
      darkMode: (sbSet.data.dark_mode !== undefined && sbSet.data.dark_mode !== null)
        ? Boolean(sbSet.data.dark_mode)
        : Boolean(sbSet.data.payment_settings?.darkMode),
      backendProvider: sbSet.data.backend_provider || 'supabase',
      websiteName: globalBranding?.websiteName || sbSet.data.payment_settings?.websiteName || '',
      websiteLogo: globalBranding?.websiteLogo || sbSet.data.payment_settings?.websiteLogo || '',
      websiteFavicon: globalBranding?.websiteFavicon || sbSet.data.payment_settings?.websiteFavicon || '',
      websiteBadgeText: globalBranding?.websiteBadgeText !== undefined ? globalBranding.websiteBadgeText : (sbSet.data.payment_settings?.websiteBadgeText ?? ''),
      websiteBadgeBg: globalBranding?.websiteBadgeBg || sbSet.data.payment_settings?.websiteBadgeBg || 'fintech-gradient-primary',
      websiteTagline: globalBranding?.websiteTagline !== undefined ? globalBranding.websiteTagline : (sbSet.data.payment_settings?.websiteTagline ?? ''),
      websiteSupportLocation: globalBranding?.websiteSupportLocation !== undefined ? globalBranding.websiteSupportLocation : (sbSet.data.payment_settings?.websiteSupportLocation ?? ''),
      websiteSupportPhone: globalBranding?.websiteSupportPhone !== undefined ? globalBranding.websiteSupportPhone : (sbSet.data.payment_settings?.websiteSupportPhone ?? ''),
      websiteSupportEmail: globalBranding?.websiteSupportEmail !== undefined ? globalBranding.websiteSupportEmail : (sbSet.data.payment_settings?.websiteSupportEmail ?? ''),
    } : null;

    let loadedAuthenticators: any[] = [];
    if (sbAuth?.data && Array.isArray(sbAuth.data) && sbAuth.data.length > 0) {
      loadedAuthenticators = sbAuth.data.map(authenticatorFromDb);
    } else if (Array.isArray(sbSet?.data?.payment_settings?.authenticators) && sbSet.data.payment_settings.authenticators.length > 0) {
      loadedAuthenticators = sbSet.data.payment_settings.authenticators;
    }

    let loadedNotes = (sbNotes?.data || []).map(noteFromDb);
    if (loadedNotes.length === 0 && Array.isArray(sbSet?.data?.payment_settings?.notesBackup) && sbSet.data.payment_settings.notesBackup.length > 0) {
      loadedNotes = sbSet.data.payment_settings.notesBackup;
    }

    let loadedTasks = (sbTasks?.data || []).map(taskFromDb);
    if (loadedTasks.length === 0 && Array.isArray(sbSet?.data?.payment_settings?.tasksBackup) && sbSet.data.payment_settings.tasksBackup.length > 0) {
      loadedTasks = sbSet.data.payment_settings.tasksBackup;
    }

    let loadedPasswords = (sbPass?.data || []).map(passwordFromDb);
    if (loadedPasswords.length === 0 && Array.isArray(sbSet?.data?.payment_settings?.passwordsBackup) && sbSet.data.payment_settings.passwordsBackup.length > 0) {
      loadedPasswords = sbSet.data.payment_settings.passwordsBackup;
    }

    const finalData = {
      customers: finalCustRows.map(customerFromDb),
      transactions: finalTxnRows.map(transactionFromDb),
      products: (sbProd.data || []).map(productFromDb),
      invoices: (sbInv.data || []).map(invoiceFromDb),
      expenses: (sbExp.data || []).map(expenseFromDb),
      savingsGoals: (sbSavings.data || []).map(savingsGoalFromDb),
      reminders: (sbRem.data || []).map(reminderFromDb),
      documents: (sbDoc.data || []).map(documentFromDb),
      notes: loadedNotes,
      tasks: loadedTasks,
      passwords: loadedPasswords,
      authenticators: loadedAuthenticators,
      customerDriveFolders: (sbDriveFld.data || []).map(customerDriveFolderFromDb),
      customerDriveFiles: (sbDriveFile.data || []).map(customerDriveFileFromDb),
      settings: finalSettings,
      user: finalUser,
    };

    // Always merge shared group transactions so client never drops group entries
    try {
      const grpCfg = grpCfgRes?.data;
      const shared = grpCfg?.maintenance_mode;
      if (shared && Array.isArray(shared.groupTransactions) && shared.groupTransactions.length > 0) {
        const uPhone = normalizePhone(finalUser?.phone);
        const uEmail = (finalUser?.email || '').toLowerCase().trim();
        const userGroups = Array.isArray(shared.groups) ? shared.groups.filter((g: any) => 
          g.creatorId === userId || (Array.isArray(g.members) && g.members.some((m: any) => {
            if (m.customerId === userId || m.merchantUserId === userId) return true;
            if (uPhone && normalizePhone(m.phone) === uPhone) return true;
            if (uEmail && (m.email || '').toLowerCase().trim() === uEmail) return true;
            return false;
          }))
        ) : [];
        const userGroupIds = new Set(userGroups.map((g: any) => g.id));
        const matchedGrpTxns = shared.groupTransactions.filter((t: any) => t.groupId && userGroupIds.has(t.groupId));

        if (matchedGrpTxns.length > 0) {
          const txnMap = new Map((finalData.transactions || []).map((t: any) => [t.id, t]));
          matchedGrpTxns.forEach((gt: any) => {
            const existing = txnMap.get(gt.id);
            if (existing) {
              const isExistingDeleted = (existing as any).isDeleted || (existing as any).status === 'deleted';
              const isIncomingDeleted = (gt as any).isDeleted || (gt as any).status === 'deleted';
              const cloudTime = new Date((gt as any).updatedAt || (gt as any).updated_at || (gt as any).createdAt || 0).getTime();
              const localTime = new Date((existing as any).updatedAt || (existing as any).updated_at || (existing as any).deletedAt || (existing as any).createdAt || 0).getTime();
              if (isExistingDeleted && !isIncomingDeleted && cloudTime <= localTime) {
                return;
              }
            }
            txnMap.set(gt.id, gt);
          });
          finalData.transactions = Array.from(txnMap.values());
        }
      }
    } catch (grpErr) {
      console.warn('Error merging shared group transactions in GET sync:', grpErr);
    }

    return NextResponse.json({
      success: true,
      userId,
      provider: 'supabase',
      data: finalData,
    });
  } catch (error: any) {
    console.error('Sync GET error:', error);
    return NextResponse.json({ success: false, message: error.message || 'Failed to fetch user data' }, { status: 500 });
  }
}

// WhatsApp-style Peer Merchant Sync
// When User A adds a customer whose phone/email matches registered Merchant B:
// 1. User A automatically appears in Merchant B's customer list (as peer_cust_${userIdA}).
// 2. Transactions recorded by User A mirror into Merchant B's ledger with inverted accounting (Credit <-> Debit).
// 3. Outstanding balance is automatically updated in real-time.
// WhatsApp-style Peer Merchant Sync
// When User A adds a customer whose phone/email matches registered Merchant B:
// 1. User A automatically appears in Merchant B's customer list (as peer_cust_${userIdA} or matched customer).
// 2. Transactions recorded by User A mirror into Merchant B's ledger with inverted accounting (Credit <-> Debit).
// 3. Outstanding balance is automatically updated in real-time.
async function syncPeerMerchants(
  supabase: any,
  currentUserId: string,
  customers: any[],
  transactions: any[]
): Promise<{ peerLinked: boolean; matchedPeers: Array<{ id: string; name: string; phone: string }> }> {
  const matchedPeers: Array<{ id: string; name: string; phone: string }> = [];

  try {
    let allProfiles: any[] = [];
    const { data: profData, error: profErr } = await supabase
      .from('profiles')
      .select('id, name, email, phone, business_name, avatar_url');

    if (!profErr && Array.isArray(profData)) {
      allProfiles = [...profData];
    }

    // Try fallback to auth.admin if available to ensure we have every registered merchant
    try {
      if (supabase.auth?.admin) {
        const { data: authList } = await supabase.auth.admin.listUsers({ page: 1, perPage: 1000 });
        if (authList?.users) {
          for (const u of authList.users) {
            const meta = u.user_metadata || {};
            const existing = allProfiles.find((p: any) => p.id === u.id);
            if (!existing) {
              allProfiles.push({
                id: u.id,
                name: meta.name || u.email?.split('@')[0] || 'Merchant',
                email: u.email || '',
                phone: meta.phone || u.phone || '',
                business_name: meta.business_name || '',
                avatar_url: meta.avatar_url || '',
              });
            } else {
              if (!existing.phone && (meta.phone || u.phone)) existing.phone = meta.phone || u.phone;
              if (!existing.business_name && meta.business_name) existing.business_name = meta.business_name;
              if (!existing.name && meta.name) existing.name = meta.name;
            }
          }
        }
      }
    } catch {}

    let currentProfile = allProfiles.find((p: any) => p.id === currentUserId);
    if (!currentProfile) {
      try {
        if (supabase.auth?.admin) {
          const { data: uData } = await supabase.auth.admin.getUserById(currentUserId);
          if (uData?.user) {
            const u = uData.user;
            const meta = u.user_metadata || {};
            currentProfile = {
              id: u.id,
              name: meta.name || u.email?.split('@')[0] || 'Merchant',
              email: u.email || '',
              phone: meta.phone || u.phone || '',
              business_name: meta.business_name || '',
              avatar_url: meta.avatar_url || '',
            };
            allProfiles.push(currentProfile);
          }
        }
      } catch {}
    }

    if (!currentProfile) {
      return { peerLinked: false, matchedPeers: [] };
    }

    const curPhone = normalizePhone(currentProfile.phone);
    const curEmail = (currentProfile.email || '').toLowerCase().trim();
    const curDisplayName = (
      currentProfile.business_name ||
      currentProfile.name ||
      'Merchant'
    ).trim();

    // 1. If any customer of currentUserId is deleted or soft-deleted, mirror deleted status to reciprocal peer customer
    for (const cust of customers) {
      if (cust && (cust.isDeleted || cust.status === 'deleted')) {
        const cPhone = normalizePhone(cust.phone);
        const cEmail = (cust.email || '').toLowerCase().trim();
        if (cPhone || cEmail) {
          const peer = allProfiles.find((p: any) => {
            if (p.id === currentUserId) return false;
            if (cPhone && normalizePhone(p.phone) === cPhone) return true;
            if (cEmail && (p.email || '').toLowerCase().trim() === cEmail) return true;
            return false;
          });
          if (peer) {
            await supabase.from('customers').update({
              status: 'deleted',
              updated_at: new Date().toISOString(),
            }).eq('id', `peer_cust_${currentUserId}`).eq('user_id', peer.id);
          }
        }
      }
    }

    // 2. Active peer merchants linking (both regular customers and reciprocal peer_cust_ entries)
    for (const cust of customers) {
      if (!cust || !cust.id || cust.isDeleted || cust.status === 'deleted') continue;

      const cPhone = normalizePhone(cust.phone);
      const cEmail = (cust.email || '').toLowerCase().trim();
      const isPeerCust = String(cust.id).startsWith('peer_cust_');

      if (!cPhone && !cEmail && !isPeerCust) continue;

      let peerProfile: any = null;
      if (isPeerCust) {
        const potentialPeerId = String(cust.id).replace('peer_cust_', '');
        peerProfile = allProfiles.find((p: any) => p.id === potentialPeerId);
      }

      if (!peerProfile) {
        peerProfile = allProfiles.find((p: any) => {
          if (p.id === currentUserId) return false;
          const pPhone = normalizePhone(p.phone);
          const pEmail = (p.email || '').toLowerCase().trim();
          if (cPhone && pPhone && cPhone === pPhone) return true;
          if (cEmail && pEmail && cEmail === pEmail) return true;
          return false;
        });
      }

      if (!peerProfile) {
        if (cust.category === 'Merchant') {
          const cleanNotes = String(cust.notes || '')
            .replace(/Verified Peer Merchant \(P2P Connected\)/gi, '')
            .replace(/Verified Merchant/gi, '')
            .trim();
          await supabase
            .from('customers')
            .update({
              category: 'Regular',
              notes: withExcludeFlag(cleanNotes, Boolean(cust.excludeTransactions)),
              updated_at: new Date().toISOString(),
            })
            .eq('id', cust.id)
            .eq('user_id', currentUserId);
        }
        continue;
      }
      const peerUserId = peerProfile.id;

      // Check if peerUserId has permanently deleted this peer in their settings
      const { data: peerSettings } = await supabase
        .from('system_settings')
        .select('payment_settings')
        .eq('user_id', peerUserId)
        .maybeSingle();

      const peerDeletedPeerIds = peerSettings?.payment_settings?.deletedPeerIds || [];
      if (Array.isArray(peerDeletedPeerIds) && peerDeletedPeerIds.includes(currentUserId)) {
        // Peer has permanently deleted currentUserId! Do not recreate!
        continue;
      }

      matchedPeers.push({
        id: peerUserId,
        name: peerProfile.business_name || peerProfile.name || 'Peer Merchant',
        phone: peerProfile.phone || '',
      });

      // Update current user's customer record to mark verified Merchant category
      await supabase.from('customers').update({
        category: 'Merchant',
        business_name: peerProfile.business_name || cust.businessName || cust.business_name || '',
        avatar: peerProfile.avatar_url || cust.avatar || null,
        notes: withExcludeFlag(cust.notes || 'Verified Peer Merchant (P2P Connected)', Boolean(cust.excludeTransactions)),
        updated_at: new Date().toISOString(),
      }).eq('id', cust.id).eq('user_id', currentUserId);

      // Ensure reciprocal customer exists for peerUserId (User B sees User A)
      const { data: peerCustomers } = await supabase
        .from('customers')
        .select('id, phone, email, status, notes')
        .eq('user_id', peerUserId);

      let reciprocalCust = (peerCustomers || []).find((pc: any) => {
        if (pc.id === `peer_cust_${currentUserId}`) return true;
        const pcPhone = normalizePhone(pc.phone);
        const pcEmail = (pc.email || '').toLowerCase().trim();
        if (curPhone && pcPhone && curPhone === pcPhone) return true;
        if (curEmail && pcEmail && curEmail === pcEmail) return true;
        return false;
      });

      // Preserve 'deleted' status if peer explicitly soft-deleted it
      const reciprocalStatus = reciprocalCust?.status === 'deleted' ? 'deleted' : 'active';
      const reciprocalCustId = reciprocalCust?.id || `peer_cust_${currentUserId}`;

      const reciprocalExcluded = Boolean(reciprocalCust?.notes && String(reciprocalCust.notes).includes('__exclude_txns:true'));

      await supabase.from('customers').upsert({
        id: reciprocalCustId,
        user_id: peerUserId,
        name: curDisplayName,
        phone: currentProfile.phone || '',
        email: currentProfile.email || '',
        business_name: currentProfile.business_name || '',
        avatar: currentProfile.avatar_url || null,
        category: 'Merchant',
        status: reciprocalStatus,
        rating: 5,
        notes: withExcludeFlag('Verified Peer Merchant (P2P Connected)', reciprocalExcluded),
        updated_at: new Date().toISOString(),
      }, { onConflict: 'id, user_id' });

      // Mirror transactions from currentUserId to peerUserId (match by customer ID, peer customer ID, phone, or peer ID)
      const directTxns = (transactions || []).filter((t: any) => {
        if (!t || !t.id) return false;
        const isNotMirrored = !String(t.id).startsWith('peer_txn_');
        if (!isNotMirrored) return false;
        const tCustId = String(t.customerId || t.customer_id || '');
        const tPhone = normalizePhone((t as any).customerPhone || (t as any).customer_phone);
        const isIdMatch = tCustId === String(cust.id) ||
          (cust.id && String(cust.id).startsWith('peer_cust_') && tCustId === String(cust.id).replace('peer_cust_', '')) ||
          (tCustId.startsWith('peer_cust_') && String(cust.id) === tCustId.replace('peer_cust_', ''));
        const isPhoneMatch = Boolean(cPhone && tPhone && cPhone === tPhone);
        const isPeerIdMatch = Boolean(peerUserId && (tCustId === peerUserId || tCustId === `peer_cust_${peerUserId}`));
        return isIdMatch || isPhoneMatch || isPeerIdMatch;
      });

      const isNewReciprocalLink = !reciprocalCust || reciprocalStatus === 'deleted';

      // Fetch pre-existing mirrored peer transactions BEFORE upserting so we only notify on genuinely new live txns
      const { data: existingPeerTxns } = await supabase
        .from('transactions')
        .select('id')
        .eq('user_id', peerUserId)
        .eq('customer_id', reciprocalCustId)
        .like('id', 'peer_txn_%');

      const preExistingPeerIds = new Set(
        (existingPeerTxns || []).map((pt: any) => String(pt.id))
      );

      const activePeerTxnIds = new Set<string>();
      const newlyCreatedLiveTxns: Array<{ txn: any; invertedType: string }> = [];
      const twoMinutesAgoMs = Date.now() - 120 * 1000;

      for (const t of directTxns) {
        const peerTxnId = `peer_txn_${t.id}`;
        activePeerTxnIds.add(peerTxnId);

        const invertedType = invertTransactionType(t.type);
        const isTxnDeleted = Boolean(t.isDeleted || t.status === 'deleted');
        let peerTags = Array.isArray(t.tags)
          ? t.tags.filter((tag: string) => !tag.startsWith('__del_') && tag !== '__is_deleted:true')
          : [];
        if (!peerTags.includes('__p2p_peer')) peerTags.push('__p2p_peer');
        if (!peerTags.some((tag: string) => tag.startsWith('__peer_user_id:'))) {
          peerTags.push(`__peer_user_id:${currentUserId}`);
        }
        if (curPhone && !peerTags.some((tag: string) => tag.startsWith('__peer_phone:'))) {
          peerTags.push(`__peer_phone:${curPhone}`);
        }
        if (cPhone && !peerTags.some((tag: string) => tag.startsWith('__cust_phone:'))) {
          peerTags.push(`__cust_phone:${cPhone}`);
        }

        // Preserve and sync editHistory on mirrored peer transactions
        if (Array.isArray(t.editHistory) && t.editHistory.length > 0) {
          peerTags = peerTags.filter((tag: string) => !tag.startsWith('__grp_edits:'));
          peerTags.push(`__grp_edits:${JSON.stringify(t.editHistory)}`);
        } else {
          const origEditTag = (t.tags || []).find((tag: string) => typeof tag === 'string' && tag.startsWith('__grp_edits:'));
          if (origEditTag && !peerTags.some((tag: string) => tag.startsWith('__grp_edits:'))) {
            peerTags.push(origEditTag);
          }
        }

        if (isTxnDeleted) {
          peerTags.push('__is_deleted:true');
          if (t.deletedAt) peerTags.push(`__del_at:${t.deletedAt}`);
          if (t.deletedBy) peerTags.push(`__del_by:${encodeURIComponent(t.deletedBy)}`);
        }

        const peerTxnObj = {
          id: peerTxnId,
          customerId: reciprocalCustId,
          customerName: curDisplayName,
          type: invertedType,
          amount: Number(t.amount) || 0,
          date: t.date || new Date().toISOString().split('T')[0],
          category:
            t.category === 'Credit Given' || t.category === 'Payment Received' || !t.category
              ? (invertedType === 'credit' ? 'Credit Given' : 'Payment Received')
              : t.category,
          paymentMode: t.paymentMode || t.payment_mode || 'upi',
          note: t.note || '',
          tags: peerTags,
          attachments: Array.isArray(t.attachments) ? t.attachments : [],
          status: isTxnDeleted ? 'deleted' : (t.status || 'completed'),
          isDeleted: isTxnDeleted,
          deletedAt: t.deletedAt,
          deletedBy: t.deletedBy,
          editHistory: t.editHistory,
          referenceNo: String(t.id),
          createdBy: curDisplayName,
          createdAt: t.createdAt || t.created_at || new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };

        const { error: peerUpsertErr } = await supabase
          .from('transactions')
          .upsert(buildTransactionDbRow(peerTxnObj, peerUserId), { onConflict: 'id, user_id' });

        if (peerUpsertErr) {
          console.warn('P2P transaction upsert warning:', peerUpsertErr.message);
        } else if (!preExistingPeerIds.has(peerTxnId) && !isTxnDeleted) {
          const createdMs = new Date(t.createdAt || t.created_at || 0).getTime();
          if (createdMs >= twoMinutesAgoMs) {
            newlyCreatedLiveTxns.push({ txn: t, invertedType });
          }
        }
      }

      // ⚡ Broadcast clean alert: real-time transaction alert whenever new txns arrive,
      // or deterministic "Added You Khata" only when newly linked with no new txns yet
      if (newlyCreatedLiveTxns.length > 0) {
        const latestItem = newlyCreatedLiveTxns[newlyCreatedLiveTxns.length - 1];
        const latestTxn = latestItem.txn;
        broadcastPeerAlert(supabase, peerUserId, {
          id: `p2p_alert_${latestTxn.id}`,
          alertKind: 'transaction',
          peerUserId: currentUserId,
          peerMerchantName: curDisplayName,
          peerPhone: currentProfile.phone || '',
          customerId: reciprocalCustId,
          transactionId: `peer_txn_${latestTxn.id}`,
          type: latestItem.invertedType,
          amount: Number(latestTxn.amount) || 0,
          note: latestTxn.note || '',
          date: latestTxn.date || new Date().toISOString().split('T')[0],
          createdAt: new Date().toISOString(),
        });
      } else if (isNewReciprocalLink && reciprocalStatus === 'active') {
        broadcastPeerAlert(supabase, peerUserId, {
          id: `p2p_added_${currentUserId}_${peerUserId}`,
          alertKind: 'merchant_added',
          peerUserId: currentUserId,
          peerMerchantName: curDisplayName,
          peerPhone: currentProfile.phone || '',
          customerId: reciprocalCustId,
          transactionId: '',
          type: 'debit',
          amount: 0,
          note: 'New Merchant Add KhataBook',
          date: new Date().toISOString().split('T')[0],
          createdAt: new Date().toISOString(),
        });
      }

      // Clean up deleted peer transactions
      if (existingPeerTxns && existingPeerTxns.length > 0) {
        const staleIds = existingPeerTxns
          .map((pt: any) => pt.id)
          .filter((pid: string) => !activePeerTxnIds.has(pid));

        if (staleIds.length > 0) {
          await supabase
            .from('transactions')
            .delete()
            .eq('user_id', peerUserId)
            .in('id', staleIds);
        }
      }

      // Recalculate peer's customer outstanding balance accurately (give/credit vs got/debit)
      await recalculateCustomerBalance(supabase, peerUserId, reciprocalCustId);

      // Also mirror peerUserId's existing/old direct transactions -> currentUserId so BOTH merchants see all transactions
      const peerSourceIds = (peerCustomers || [])
        .filter((pc: any) => {
          if (pc.id === reciprocalCustId || pc.id === `peer_cust_${currentUserId}`) return true;
          const pcPhone = normalizePhone(pc.phone);
          const pcEmail = (pc.email || '').toLowerCase().trim();
          if (curPhone && pcPhone && curPhone === pcPhone) return true;
          if (curEmail && pcEmail && curEmail === pcEmail) return true;
          return false;
        })
        .map((pc: any) => String(pc.id));

      if (!peerSourceIds.includes(reciprocalCustId)) {
        peerSourceIds.push(reciprocalCustId);
      }

      const peerDisplayName = (
        peerProfile.business_name ||
        peerProfile.full_name ||
        peerProfile.name ||
        cust.name ||
        'Peer Merchant'
      ).trim();

      await mirrorTransactionsFromDb({
        supabase,
        sourceUserId: peerUserId,
        sourceDisplayName: peerDisplayName,
        sourcePhone: normalizePhone(peerProfile.phone),
        sourceCustomerIds: peerSourceIds,
        targetUserId: currentUserId,
        targetCustomerId: String(cust.id),
        targetPhone: curPhone,
      });
    }
  } catch (err) {
    console.warn('syncPeerMerchants error:', err);
  }

  return { peerLinked: matchedPeers.length > 0, matchedPeers };
}

// POST: Save or bulk-sync all user data to Supabase Cloud PostgreSQL
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { userId, data, deletedRecordIds } = body;
    const allDeletedIds: Record<string, string[]> = deletedRecordIds || (data && (data as any).deletedRecordIds) || {};
    const syncTimestamp = new Date().toISOString();

    if (!userId) {
      return NextResponse.json({ success: false, message: 'userId is required' }, { status: 400 });
    }

    if (!UUID_REGEX.test(userId)) {
      // Guest or local mode without Supabase auth UUID
      return NextResponse.json({
        success: true,
        message: 'Local guest session preserved. Sign in to sync across devices.',
        provider: 'local',
      });
    }

    if (!isSupabaseConfigured()) {
      return NextResponse.json({ success: false, message: 'Supabase Cloud Database is not configured' }, { status: 500 });
    }

    const supabase = getSupabaseAdmin();
    if (!supabase) {
      return NextResponse.json({ success: false, message: 'Could not connect to Supabase Cloud Database' }, { status: 500 });
    }

    // Abort sync & force logout if account was deleted or blocked by Admin
    const accountStatus = await verifyUserAccountActive(supabase, userId, true);
    if (!accountStatus.active) {
      return NextResponse.json(
        {
          success: false,
          forceLogout: true,
          accountDeleted: accountStatus.accountDeleted,
          message: 'Account removed or blocked.',
        },
        { status: 401 }
      );
    }

    // Security check: Validate caller session against target userId
    const callerId = getCallerUserId(req);
    if (callerId && callerId !== userId) {
      const { data: callerProfile } = await supabase.from('profiles').select('email, role').eq('id', callerId).maybeSingle();
      const isSuperAdmin = callerProfile?.email === 'anantyadav8924@gmail.com' || callerProfile?.role === 'super_admin';
      if (!isSuperAdmin) {
        return NextResponse.json({ success: false, message: 'Forbidden: You do not have permission to modify this user ledger' }, { status: 403 });
      }
    }

    let peerSyncResult = { peerLinked: false, matchedPeers: [] as any[] };

    if (data) {
      const promises: Promise<any>[] = [];

      // 0. Direct removal of all explicitly registered deleted IDs across tables
      if (allDeletedIds && typeof allDeletedIds === 'object') {
        for (const [table, ids] of Object.entries(allDeletedIds)) {
          if (Array.isArray(ids) && ids.length > 0) {
            promises.push(
              Promise.resolve(supabase.from(table).delete().eq('user_id', userId).in('id', ids))
                .then(({ error }) => {
                  if (error) console.error(`[explicitDelete] Error deleting from ${table}:`, error.message);
                })
            );
          }
        }
      }

      // Helper to batch upsert converted rows and remove deleted records from Supabase
      const syncRowsWithDeletions = async (table: string, rows: any[]) => {
        const activeIds = new Set(rows.map(r => r.id));
        const aliasKeys = [table];
        if (table === 'payment_reminders') aliasKeys.push('reminders');
        if (table === 'reminders') aliasKeys.push('payment_reminders');
        if (table === 'savings_goals') aliasKeys.push('savingsGoals');

        const tableDeletedSet = new Set<string>();
        if (allDeletedIds) {
          aliasKeys.forEach(k => {
            if (Array.isArray(allDeletedIds[k])) {
              allDeletedIds[k].forEach((id: string) => tableDeletedSet.add(String(id)));
            }
          });
        }

        // 1. Delete rows in Supabase that the user has deleted
        const { data: existing, error: fetchErr } = await supabase
          .from(table)
          .select('id')
          .eq('user_id', userId);

        if (!fetchErr && existing && existing.length > 0) {
          // If incoming rows array is empty, delete explicitly marked deleted records, else preserve
          if (rows.length === 0) {
            if (tableDeletedSet && tableDeletedSet.size > 0) {
              const toDelete = existing.map(e => String(e.id)).filter(id => tableDeletedSet.has(id));
              if (toDelete.length > 0) {
                console.log(`[syncRowsWithDeletions] Deleting ${toDelete.length} explicitly deleted records from ${table} for user ${userId}:`, toDelete);
                for (let i = 0; i < toDelete.length; i += 50) {
                  const chunk = toDelete.slice(i, i + 50);
                  await supabase.from(table).delete().eq('user_id', userId).in('id', chunk);
                }
              }
            } else {
              console.warn(`[syncRowsWithDeletions] Preserving ${existing.length} records in table ${table} for user ${userId} (incoming rows was empty and no explicit deletion)`);
            }
          } else {
            const toDelete = existing
              .map(e => String(e.id))
              .filter(id => {
                // Safeguard: peer_txn_ rows are managed exclusively by syncPeerMerchants
                if (table === 'transactions' && id.startsWith('peer_txn_')) return false;
                return Boolean(tableDeletedSet && tableDeletedSet.has(id));
              });

            if (toDelete.length > 0) {
              console.log(`[syncRowsWithDeletions] Deleting ${toDelete.length} records from ${table} for user ${userId}:`, toDelete);
              for (let i = 0; i < toDelete.length; i += 50) {
                const chunk = toDelete.slice(i, i + 50);
                const { error: delErr } = await supabase.from(table).delete().eq('user_id', userId).in('id', chunk);
                if (delErr) {
                  console.error(`Error deleting from ${table}:`, delErr.message);
                }
              }
            }
          }
        }

        // 2. Upsert active rows in batches of 50 in parallel with automatic schema-drift recovery
        if (rows.length > 0) {
          const chunkSize = 50;
          const chunks: any[][] = [];
          for (let i = 0; i < rows.length; i += chunkSize) {
            chunks.push(rows.slice(i, i + chunkSize));
          }
          await Promise.all(
            chunks.map(async initialChunk => {
              let currentChunk = initialChunk.map(r => ({ ...r }));
              let conflictTarget = 'id, user_id';

              for (let attempt = 0; attempt < 12; attempt++) {
                const { error: upsertErr } = await supabase
                  .from(table)
                  .upsert(currentChunk, { onConflict: conflictTarget });

                if (!upsertErr) return;

                const errText = `${upsertErr.message || ''} ${upsertErr.details || ''}`;

                // Handle missing/unknown column in live Supabase schema cache (PostgREST PGRST204 / Postgres)
                const missingColMatch =
                  errText.match(/Could not find the '([^']+)' column/i) ||
                  errText.match(/column "([^"]+)" of relation "[^"]+" does not exist/i);
                if (missingColMatch && missingColMatch[1]) {
                  const badCol = missingColMatch[1];
                  if (currentChunk.some(row => badCol in row)) {
                    currentChunk = currentChunk.map(row => {
                      const copy = { ...row };
                      delete copy[badCol];
                      return copy;
                    });
                    continue;
                  }
                }

                // Handle NOT NULL constraint on legacy column names (e.g. invoice_date / grand_total)
                const notNullMatch = errText.match(/null value in column "([^"]+)"/i);
                if (notNullMatch && notNullMatch[1]) {
                  const reqCol = notNullMatch[1];
                  currentChunk = currentChunk.map(row => {
                    const copy = { ...row };
                    if (reqCol === 'invoice_date') copy.invoice_date = copy.issue_date || new Date().toISOString().split('T')[0];
                    else if (reqCol === 'issue_date') copy.issue_date = copy.invoice_date || new Date().toISOString().split('T')[0];
                    else if (reqCol === 'grand_total') copy.grand_total = copy.total ?? 0;
                    else if (reqCol === 'total') copy.total = copy.grand_total ?? 0;
                    else copy[reqCol] = '';
                    return copy;
                  });
                  continue;
                }

                // Handle ON CONFLICT target mismatch
                if (errText.includes('no unique or exclusion constraint matching') && conflictTarget !== 'id') {
                  conflictTarget = 'id';
                  continue;
                }

                console.error(`[syncRowsWithDeletions] ERROR upserting into ${table}:`, upsertErr.message, upsertErr.details);
                return;
              }
            })
          );
        }
      };

      // Offload any base64 data: URLs to per-user Supabase Storage bucket before saving to Postgres
      await offloadSyncMediaToStorage(supabase, userId, data);

      if (Array.isArray(data.customers)) {
        const rows = data.customers.filter((c: any) => c && c.id).map((c: any) => customerToDb(c, userId));
        promises.push(syncRowsWithDeletions('customers', rows));
      }

      if (Array.isArray(data.transactions)) {
        const rows = data.transactions.filter((t: any) => t && t.id).map((t: any) => transactionToDb(t, userId));
        promises.push(syncRowsWithDeletions('transactions', rows));
      }

      if (Array.isArray(data.products)) {
        const rows = data.products.filter((p: any) => p && p.id).map((p: any) => productToDb(p, userId));
        promises.push(syncRowsWithDeletions('products', rows));
      }

      if (Array.isArray(data.invoices)) {
        const rows = data.invoices.filter((inv: any) => inv && inv.id).map((inv: any) => invoiceToDb(inv, userId));
        promises.push(syncRowsWithDeletions('invoices', rows));
      }

      if (Array.isArray(data.expenses)) {
        const rows = data.expenses.filter((e: any) => e && e.id).map((e: any) => expenseToDb(e, userId));
        promises.push(syncRowsWithDeletions('expenses', rows));
      }

      if (Array.isArray(data.savingsGoals)) {
        const rows = data.savingsGoals.filter((s: any) => s && s.id).map((s: any) => savingsGoalToDb(s, userId));
        promises.push(syncRowsWithDeletions('savings_goals', rows));
      }

      if (Array.isArray(data.reminders)) {
        const rows = data.reminders.filter((r: any) => r && r.id).map((r: any) => reminderToDb(r, userId));
        promises.push(syncRowsWithDeletions('payment_reminders', rows));
      }

      if (Array.isArray(data.documents)) {
        const rows = data.documents.filter((d: any) => d && d.id).map((d: any) => documentToDb(d, userId));
        promises.push(syncRowsWithDeletions('documents', rows));
      }

      if (Array.isArray(data.notes)) {
        const rows = data.notes.filter((n: any) => n && n.id).map((n: any) => noteToDb(n, userId));
        promises.push(syncRowsWithDeletions('notes', rows));
      }

      if (Array.isArray(data.tasks)) {
        const rows = data.tasks.filter((t: any) => t && t.id).map((t: any) => taskToDb(t, userId));
        promises.push(syncRowsWithDeletions('tasks', rows));
      }

      if (Array.isArray(data.passwords)) {
        const rows = data.passwords.filter((p: any) => p && p.id).map((p: any) => passwordToDb(p, userId));
        promises.push(syncRowsWithDeletions('passwords', rows));
      }

      if (Array.isArray(data.authenticators)) {
        const rows = data.authenticators.filter((a: any) => a && a.id).map((a: any) => authenticatorToDb(a, userId));
        promises.push(
          syncRowsWithDeletions('authenticators', rows).catch((err) => {
            console.warn('Sync authenticators table warning (may not exist yet):', err);
          })
        );
      }

      if (Array.isArray(data.customerDriveFolders)) {
        const rows = data.customerDriveFolders.filter((f: any) => f && f.id).map((f: any) => customerDriveFolderToDb(f, userId));
        promises.push(syncRowsWithDeletions('customer_drive_folders', rows));
      }

      if (Array.isArray(data.customerDriveFiles)) {
        const rows = data.customerDriveFiles.filter((f: any) => f && f.id).map((f: any) => customerDriveFileToDb(f, userId));
        promises.push(syncRowsWithDeletions('customer_drive_files', rows));
      }

      const logoToSave = data.settings?.businessLogo !== undefined 
        ? data.settings.businessLogo 
        : (data.profile?.avatarUrl !== undefined ? data.profile.avatarUrl : '');

      if (data.settings) {
        const paymentSettingsWithLogo = {
          ...(data.settings.paymentSettings || {}),
          monthlyBudgetCap: data.settings.monthlyBudgetCap !== undefined 
            ? data.settings.monthlyBudgetCap 
            : (data.settings.paymentSettings?.monthlyBudgetCap ?? 150000),
          expenseCategories: data.settings.expenseCategories || data.settings.paymentSettings?.expenseCategories,
          savingsCategories: data.settings.savingsCategories || data.settings.paymentSettings?.savingsCategories,
          currency: data.settings.currency || data.settings.paymentSettings?.currency || 'INR',
          language: data.settings.language || data.settings.paymentSettings?.language || 'en',
          gstin: data.settings.gstin || data.settings.paymentSettings?.gstin || '',
          authenticators: Array.isArray(data.authenticators) 
            ? data.authenticators 
            : (data.settings?.paymentSettings?.authenticators || []),
          notesBackup: Array.isArray(data.notes) ? data.notes : undefined,
          tasksBackup: Array.isArray(data.tasks) ? data.tasks : undefined,
          passwordsBackup: Array.isArray(data.passwords) ? data.passwords : undefined,
          businessLogo: logoToSave,
          websiteName: data.settings.websiteName || '',
          websiteLogo: data.settings.websiteLogo || '',
          websiteFavicon: data.settings.websiteFavicon || '',
          websiteBadgeText: data.settings.websiteBadgeText !== undefined ? data.settings.websiteBadgeText : '',
          websiteBadgeBg: data.settings.websiteBadgeBg || 'fintech-gradient-primary',
          websiteTagline: data.settings.websiteTagline || '',
          websiteSupportLocation: data.settings.websiteSupportLocation || '',
          websiteSupportPhone: data.settings.websiteSupportPhone || '',
          websiteSupportEmail: data.settings.websiteSupportEmail || '',
          darkMode: Boolean(data.settings.darkMode),
        };

        if (
          data.syncGlobalBranding === true &&
          (
            data.settings.websiteName ||
            data.settings.websiteLogo ||
            data.settings.websiteFavicon ||
            data.settings.websiteBadgeText !== undefined ||
            data.settings.websiteTagline
          )
        ) {
          promises.push(
            saveGlobalBrandingToDb({
              websiteName: data.settings.websiteName,
              websiteLogo: data.settings.websiteLogo,
              websiteFavicon: data.settings.websiteFavicon,
              websiteBadgeText: data.settings.websiteBadgeText,
              websiteBadgeBg: data.settings.websiteBadgeBg,
              websiteTagline: data.settings.websiteTagline,
              websiteSupportLocation: data.settings.websiteSupportLocation,
              websiteSupportPhone: data.settings.websiteSupportPhone,
              websiteSupportEmail: data.settings.websiteSupportEmail,
            }).catch((e) => console.error('Error saving global branding during sync:', e))
          );
        }

        promises.push(
          Promise.resolve(
            supabase.from('system_settings').upsert({
              user_id: userId,
              business_name: data.settings.businessName,
              business_logo: logoToSave,
              business_tagline: data.settings.businessTagline,
              business_phone: data.settings.businessPhone,
              business_email: data.settings.businessEmail,
              business_address: data.settings.businessAddress,
              payment_settings: paymentSettingsWithLogo,
              dark_mode: Boolean(data.settings.darkMode),
              backend_provider: 'supabase',
              updated_at: syncTimestamp,
            }, { onConflict: 'user_id' })
          )
        );
      } else {
        // Lightweight version bump so checkVersion=true detects delta updates across all modules
        promises.push(
          Promise.resolve(
            supabase
              .from('system_settings')
              .update({ updated_at: syncTimestamp })
              .eq('user_id', userId)
          )
        );
      }

      if (data.profile) {
        promises.push(
          Promise.resolve(
            supabase.from('profiles').upsert({
              id: userId,
              name: data.profile.name,
              email: data.profile.email,
              phone: data.profile.phone,
              business_name: data.profile.businessName,
              business_gst: data.profile.businessGst || '',
              business_address: data.profile.businessAddress || '',
              avatar_url: logoToSave,
              updated_at: new Date().toISOString(),
            }, { onConflict: 'id' })
          )
        );
      }

      await Promise.all(promises);

      // WhatsApp-style reciprocal customer creation and mirrored transactions for matching merchants
      if (Array.isArray(data.customers)) {
        peerSyncResult = await syncPeerMerchants(supabase, userId, data.customers, Array.isArray(data.transactions) ? data.transactions : []);
      }

      // Instant server-side Supabase Realtime broadcast to wake up all active devices
      const liveChannel = supabase.channel(`khatapro_realtime_${userId}`);
      try {
        await liveChannel.httpSend('khatapro_device_sync', {
          userId,
          originDeviceId: body.originDeviceId || '',
          action: 'server_cloud_updated',
          timestamp: Date.now(),
        });
      } catch (bcErr) {
        console.warn('Server-side realtime broadcast warning:', bcErr);
      } finally {
        try {
          await supabase.removeChannel(liveChannel);
        } catch {}
      }
    }

    return NextResponse.json({
      success: true,
      message: 'All business data synchronized successfully to Supabase PostgreSQL!',
      provider: 'supabase',
      peerLinked: peerSyncResult.peerLinked,
      matchedPeers: peerSyncResult.matchedPeers,
      timestamp: syncTimestamp,
      version: syncTimestamp,
    });
  } catch (error: any) {
    console.error('Sync POST error:', error);
    return NextResponse.json({ success: false, message: error.message || 'Failed to sync data' }, { status: 500 });
  }
}
