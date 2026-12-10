import { NextRequest, NextResponse } from 'next/server';
import nodemailer from 'nodemailer';
import { generateOtpEmailHtml, resolveEmailLogo } from '@/lib/emailService';
import { getGlobalBrandingFromDb } from '@/lib/globalBranding';
import { verifyAdminCaller } from '@/lib/serverAuth';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const auth = await verifyAdminCaller(req, body?.adminUserId);
    if (!auth.isAdmin) {
      return NextResponse.json({ success: false, message: 'Forbidden: Super Admin access required.' }, { status: 403 });
    }
    const { host, port, user, pass, from, testEmail = 'anantyadav8924@gmail.com' } = body;

    if (!host || !user || !pass) {
      return NextResponse.json(
        { success: false, message: 'SMTP Host, Username, and Password are required to test connection.' },
        { status: 400 }
      );
    }

    const cleanPort = Number(port) || 587;
    const isSecure = cleanPort === 465;

    const transporter = nodemailer.createTransport({
      host: host.trim(),
      port: cleanPort,
      secure: isSecure,
      auth: {
        user: user.trim(),
        pass: pass.trim(),
      },
      tls: {
        rejectUnauthorized: false,
      },
    });

    // 1. Verify connection
    await transporter.verify();

    // 2. Fetch live Brand Display Name & Badge from database
    const brand = await getGlobalBrandingFromDb().catch(() => null);
    const brandName = brand?.websiteName?.trim() || 'KhataPro';
    const badgeText = brand?.websiteBadgeText?.trim() || '';
    const brandLogo = brand?.websiteLogo?.trim() || '';

    // 3. Send test email
    const { imgTag: logoImgTag, attachments: logoAttachments } = resolveEmailLogo(brandLogo, brandName);

    const { subject, html, text } = generateOtpEmailHtml({
      otp: '984210',
      purpose: 'login',
      brandName,
      badgeText,
      brandLogo,
      logoImgTag,
      recipientEmail: testEmail,
      recipientName: 'Administrator',
    });

    // Display name: clean of any <email>, auto defaults to live Brand Display Name
    let displayName = from ? from.replace(/<[^>]+>/g, '').replace(/['"]/g, '').trim() : '';
    if (!displayName || displayName.toLowerCase() === 'khatapro' || displayName.toLowerCase() === 'smartkhata') {
      displayName = brandName;
    }

    // Auto background attach SMTP Username email
    const senderEmail = user.trim();
    const formattedFrom = `"${displayName}" <${senderEmail}>`;

    const info = await transporter.sendMail({
      from: formattedFrom,
      to: testEmail,
      replyTo: senderEmail,
      subject: `[SMTP Test Successful] ${subject}`,
      text,
      html,
      attachments: logoAttachments.length > 0 ? logoAttachments : undefined,
      headers: {
        'Auto-Submitted': 'auto-generated',
        'X-Auto-Response-Suppress': 'All',
      },
    });

    return NextResponse.json({
      success: true,
      message: `SMTP connection verified successfully! A test email was delivered to ${testEmail} using brand name "${brandName}".`,
      messageId: info.messageId,
    });
  } catch (error: any) {
    console.error('SMTP test error:', error);
    return NextResponse.json(
      { success: false, message: error.message || 'Failed to connect to SMTP mail server.' },
      { status: 500 }
    );
  }
}
