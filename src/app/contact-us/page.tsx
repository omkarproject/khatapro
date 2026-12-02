'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useApp } from '@/context/AppContext';
import {
  Phone,
  Mail,
  MapPin,
  Clock,
  ShieldCheck,
  Send,
  MessageCircle,
  Building2,
  CheckCircle2,
  ArrowLeft,
  Loader2,
  Ticket,
  Headphones
} from 'lucide-react';

export default function ContactUsPage() {
  const { settings, profile, currentUser, addToast } = useApp();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [subject, setSubject] = useState('Payment / Billing Inquiry');
  const [message, setMessage] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [createdTicketNo, setCreatedTicketNo] = useState<string | null>(null);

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
      if (e.detail) setLocalBrand(e.detail);
      else if (typeof window !== 'undefined') {
        const raw = localStorage.getItem('skp_global_branding');
        if (raw) {
          try { setLocalBrand(JSON.parse(raw)); } catch {}
        }
      }
    };
    window.addEventListener('skp_branding_updated', handler);
    window.addEventListener('khatapro_branding_changed', handler);
    return () => {
      window.removeEventListener('skp_branding_updated', handler);
      window.removeEventListener('khatapro_branding_changed', handler);
    };
  }, []);

  const websiteName = settings.websiteName?.trim() || localBrand?.websiteName?.trim() || '';
  const websiteLogo = settings.websiteLogo || localBrand?.websiteLogo || '';
  const websiteBadgeText = settings.websiteBadgeText !== undefined ? settings.websiteBadgeText : (localBrand?.websiteBadgeText || '');
  const websiteBadgeBg = settings.websiteBadgeBg || localBrand?.websiteBadgeBg || 'fintech-gradient-primary';
  const supportLocation = settings.websiteSupportLocation?.trim() || localBrand?.websiteSupportLocation?.trim() || '';
  const supportPhone = settings.websiteSupportPhone?.trim() || localBrand?.websiteSupportPhone?.trim() || '';
  const supportEmail = settings.websiteSupportEmail?.trim() || localBrand?.websiteSupportEmail?.trim() || '';

  const displayName = websiteName || settings.businessName || profile.businessName || currentUser?.businessName || 'Business';
  const displayAddress = supportLocation || settings.businessAddress || profile.businessAddress || 'India';
  const displayPhone = supportPhone || settings.businessPhone || profile.phone || currentUser?.phone || '';
  const displayEmail = supportEmail || settings.businessEmail || profile.email || currentUser?.email || 'support@khatapro.in';
  const businessGst = settings.paymentSettings?.businessGst || profile.businessGst || '';

  const targetWhatsAppPhone = supportPhone || displayPhone;
  const cleanWhatsAppNumber = (() => {
    let digits = targetWhatsAppPhone.replace(/\D/g, '');
    if (digits.startsWith('0') && digits.length === 11) {
      digits = digits.slice(1);
    }
    if (digits.length === 10) {
      digits = '91' + digits;
    }
    return digits;
  })();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.trim() || !message.trim()) {
      addToast('Missing Fields', 'Please fill in your name, email and message.', 'error');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch('/api/support/tickets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'create_ticket',
          userId: currentUser?.id || `guest_${Date.now()}`,
          userName: name.trim(),
          userEmail: email.trim(),
          userPhone: phone.trim() || undefined,
          subject: `[Inquiry: ${subject}] ${name.trim()}`,
          category: subject.includes('Payment') || subject.includes('Pricing') ? 'Billing' : 'General',
          priority: 'high',
          initialMessage: `[Inquiry Category: ${subject}]\nCustomer: ${name.trim()}\nEmail: ${email.trim()}\nPhone: ${phone.trim() || 'N/A'}\n\nInquiry Message / Details:\n${message.trim()}`,
        }),
      });

      const data = await res.json();
      if (res.ok && data.success && data.ticket) {
        setCreatedTicketNo(data.ticket.ticketNo);
        setSubmitted(true);
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('khatapro_ticket_created', { detail: data.ticket }));
          try {
            const bc = new BroadcastChannel('khatapro_support_channel');
            bc.postMessage({ type: 'ticket_created', ticket: data.ticket });
            bc.close();
            localStorage.setItem('khatapro_last_ticket_created', JSON.stringify({ ticket: data.ticket, time: Date.now() }));
          } catch {}
        }
        addToast('Inquiry Submitted! 🎫', `Ticket #${data.ticket.ticketNo} has been forwarded to the admin live support desk.`, 'success');
      } else {
        throw new Error(data.message || 'Failed to submit inquiry');
      }
    } catch (err: any) {
      addToast('Submission Error', err.message || 'Could not send inquiry. Please check your connection.', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto py-8 px-4 sm:px-6 lg:px-8 space-y-8 animate-in fade-in duration-200">
      
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-6 border-b border-slate-200 dark:border-slate-800">
        <div>
          <div className="flex items-center gap-2 mb-2">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-indigo-600 transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Back to Home
            </Link>
            <span className="text-slate-300 dark:text-slate-700">&bull;</span>
            <span className="text-xs font-bold text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/60 px-2 py-0.5 rounded-md">
              Official Support
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white tracking-tight">
            Contact Us &amp; Merchant Helpdesk
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Have questions regarding billing, invoices, payments, or merchant services? Reach out to us directly.
          </p>
        </div>

        {cleanWhatsAppNumber && (
          <a
            href={`https://wa.me/${cleanWhatsAppNumber}?text=Hello%20${encodeURIComponent(displayName)},%20I%20have%20an%20inquiry%20regarding%20billing%20and%20payment.`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl bg-[#25D366] hover:bg-[#20bd5a] text-white text-xs font-bold shadow-lg shadow-emerald-600/20 active:scale-95 transition-all cursor-pointer"
          >
            <MessageCircle className="w-4 h-4 fill-white" />
            <span>Chat on WhatsApp</span>
          </a>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        
        {/* Left Column: Official Registered Business Details */}
        <div className="lg:col-span-1 space-y-6">
          <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 border border-slate-200 dark:border-slate-800 shadow-sm space-y-5">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-2xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center font-black overflow-hidden border border-slate-200/80 dark:border-slate-700/80 shrink-0">
                {websiteLogo ? (
                  <img src={websiteLogo} alt={displayName} className="w-full h-full object-contain p-1.5" />
                ) : (
                  <Building2 className="w-6 h-6" />
                )}
              </div>
              <div className="min-w-0">
                <h2 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-1.5 flex-wrap">
                  <span className="truncate">{displayName}</span>
                  {websiteBadgeText && (
                    <span className={`text-[8px] px-1.5 py-0.5 rounded font-black uppercase tracking-wider text-white shadow-xs ${websiteBadgeBg}`}>
                      {websiteBadgeText}
                    </span>
                  )}
                </h2>
                <span className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold flex items-center gap-1 mt-0.5">
                  <ShieldCheck className="w-3.5 h-3.5 shrink-0" /> Verified Business Merchant
                </span>
              </div>
            </div>

            <div className="space-y-4 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
              
              <div className="flex items-start gap-3">
                <MapPin className="w-4 h-4 text-slate-400 shrink-0 mt-1" />
                <div>
                  <div className="font-bold text-slate-700 dark:text-slate-300">Registered Office Address / Location</div>
                  <div className="text-slate-500 dark:text-slate-400 leading-relaxed mt-0.5">{displayAddress}</div>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <Phone className="w-4 h-4 text-slate-400 shrink-0 mt-1" />
                <div>
                  <div className="font-bold text-slate-700 dark:text-slate-300">Telephone / Mobile Helpline</div>
                  {displayPhone ? (
                    <a href={`tel:${displayPhone}`} className="text-indigo-600 dark:text-indigo-400 font-semibold hover:underline block mt-0.5">
                      {displayPhone}
                    </a>
                  ) : (
                    <div className="text-slate-400 italic mt-0.5">Not specified</div>
                  )}
                  <div className="text-[10px] text-slate-400">Toll-free customer assistance</div>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <Mail className="w-4 h-4 text-slate-400 shrink-0 mt-1" />
                <div>
                  <div className="font-bold text-slate-700 dark:text-slate-300">Email Helpdesk</div>
                  {displayEmail ? (
                    <a href={`mailto:${displayEmail}`} className="text-indigo-600 dark:text-indigo-400 font-semibold hover:underline block mt-0.5">
                      {displayEmail}
                    </a>
                  ) : (
                    <div className="text-slate-400 italic mt-0.5">Not specified</div>
                  )}
                  <div className="text-[10px] text-slate-400">Average response time &lt; 2 hours</div>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <Clock className="w-4 h-4 text-slate-400 shrink-0 mt-1" />
                <div>
                  <div className="font-bold text-slate-700 dark:text-slate-300">Operating Support Hours</div>
                  <div className="text-slate-500 dark:text-slate-400 mt-0.5">Monday – Saturday: 9:00 AM – 7:00 PM IST</div>
                  <div className="text-[10px] text-slate-400">Sunday: Closed (Emergency ticket support active)</div>
                </div>
              </div>

              {businessGst && (
                <div className="p-3 bg-slate-50 dark:bg-slate-800/50 rounded-2xl border border-slate-100 dark:border-slate-700/60">
                  <div className="text-[10px] uppercase font-bold text-slate-400">GST Registration Number</div>
                  <div className="font-mono font-bold text-xs text-slate-800 dark:text-slate-200 mt-0.5">{businessGst}</div>
                </div>
              )}

            </div>
          </div>
        </div>

        {/* Right Column: Contact Inquiry Form */}
        <div className="lg:col-span-2">
          <div className="bg-white dark:bg-slate-900 rounded-3xl p-6 sm:p-8 border border-slate-200 dark:border-slate-800 shadow-sm">
            <h2 className="text-base font-bold text-slate-900 dark:text-white mb-2">Send Us an Inquiry / Ticket</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 mb-6">
              Please provide your invoice or payment reference if you are inquiring about a specific transaction.
            </p>

            {submitted ? (
              <div className="p-8 text-center space-y-4 bg-emerald-50 dark:bg-emerald-950/40 rounded-3xl border border-emerald-200 dark:border-emerald-800 animate-in zoom-in-95">
                <div className="w-14 h-14 bg-emerald-500 text-white rounded-full flex items-center justify-center mx-auto shadow-lg shadow-emerald-500/30">
                  <CheckCircle2 className="w-8 h-8" />
                </div>
                <div>
                  <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-100 dark:bg-emerald-900/60 text-emerald-800 dark:text-emerald-200 font-mono font-black text-xs mb-2">
                    <Ticket className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Ticket #{createdTicketNo || 'GENERATED'}</span>
                  </div>
                  <h3 className="text-base font-bold text-emerald-900 dark:text-emerald-100">Inquiry &amp; Ticket Submitted Successfully</h3>
                  <p className="text-xs text-emerald-700 dark:text-emerald-300 mt-1.5 max-w-md mx-auto leading-relaxed">
                    Your inquiry has been registered in our central database. Our admin live support desk has received the alert and will reach out to you at <strong>{email}</strong>{phone ? <> or <strong>{phone}</strong></> : ''} promptly.
                  </p>
                </div>

                <div className="flex items-center justify-center gap-3 pt-2 flex-wrap">
                  <button
                    type="button"
                    onClick={() => {
                      setSubmitted(false);
                      setMessage('');
                    }}
                    className="px-4 py-2.5 rounded-xl bg-white dark:bg-slate-800 text-xs font-bold text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-700 shadow-xs cursor-pointer hover:bg-emerald-50"
                  >
                    Submit Another Inquiry
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      window.dispatchEvent(new CustomEvent('open_support_chat'));
                    }}
                    className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-md shadow-indigo-600/20 active:scale-95 transition-all flex items-center gap-1.5 cursor-pointer"
                  >
                    <Headphones className="w-3.5 h-3.5" />
                    <span>Open Live Support Desk</span>
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4 text-xs">
                
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="font-bold text-slate-700 dark:text-slate-300 block mb-1">
                      Full Name *
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Customer Name"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>

                  <div>
                    <label className="font-bold text-slate-700 dark:text-slate-300 block mb-1">
                      Email Address *
                    </label>
                    <input
                      type="email"
                      required
                      placeholder="e.g. rajesh@example.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="font-bold text-slate-700 dark:text-slate-300 block mb-1">
                      Phone / WhatsApp Number
                    </label>
                    <input
                      type="tel"
                      placeholder="e.g. +91 9820111223"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>

                  <div>
                    <label className="font-bold text-slate-700 dark:text-slate-300 block mb-1">
                      Inquiry Category
                    </label>
                    <select
                      value={subject}
                      onChange={(e) => setSubject(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500"
                    >
                      <option value="Payment / Billing Inquiry">Payment / Billing Inquiry</option>
                      <option value="Refund & Cancellation Request">Refund &amp; Cancellation Request</option>
                      <option value="Payment Failure Assistance">Payment Failure Assistance</option>
                      <option value="Product / Service Pricing (INR)">Product / Service Pricing (INR)</option>
                      <option value="Merchant Partnership">Merchant Partnership</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="font-bold text-slate-700 dark:text-slate-300 block mb-1">
                    Your Message / Transaction Details *
                  </label>
                  <textarea
                    required
                    rows={5}
                    placeholder="Please include your Invoice #, Order ID, or Transaction UTR if inquiring about a payment..."
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-indigo-500 leading-relaxed"
                  />
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full sm:w-auto px-8 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white font-bold text-xs flex items-center justify-center gap-2 shadow-lg shadow-indigo-600/20 active:scale-95 transition-all cursor-pointer"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Sending Inquiry...</span>
                    </>
                  ) : (
                    <>
                      <Send className="w-4 h-4" />
                      <span>Submit Inquiry</span>
                    </>
                  )}
                </button>
              </form>
            )}
          </div>
        </div>

      </div>

    </div>
  );
}
