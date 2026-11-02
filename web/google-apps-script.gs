/**
 * SPORT BARBECUE — Riyadh 2027 · Contact form backend (Google Apps Script)
 * ─────────────────────────────────────────────────────────────────────────
 * طريقة التفعيل (مرة واحدة):
 *  1. أنشئ Google Sheet جديد باسم "SPORT BARBECUE – Requests".
 *  2. من القائمة: Extensions ← Apps Script. احذف أي كود موجود والصق هذا الملف كاملًا، ثم Save.
 *  3. Deploy ← New deployment ← النوع: Web app
 *       Execute as: Me
 *       Who has access: Anyone
 *     ثم Deploy ووافق على الصلاحيات (Sheets + Gmail).
 *  4. انسخ رابط Web app (ينتهي بـ /exec) والصقه في web/content.js داخل:
 *       config.formEndpoint: 'https://script.google.com/macros/s/XXXX/exec'
 *  5. غيّر CACHE_VERSION في service-worker.js وارفع الملفات.
 *
 * كل طلب يُحفظ كصف جديد في ورقة "Requests"، ويُرسل إشعار بريدي للفريق.
 * عند تعديل هذا الكود لاحقًا: Deploy ← Manage deployments ← Edit ← Version: New version.
 */

const SHEET_NAME = 'Requests';
const NOTIFY_EMAIL = 'Ksa@alliance.sa'; // يمكن إضافة أكثر من بريد مفصولة بفاصلة
const HEADERS = ['Received at', 'Full name', 'Company', 'Job title', 'Email', 'Phone', 'Inquiry type', 'Message', 'Language', 'Page', 'Status'];

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.tryLock(10000);
  try {
    const p = (e && e.parameter) || {};
    if (p.website) return json_({ result: 'success' }); // spam trap

    const clean = (v, max) => {
      let s = String(v || '').trim().slice(0, max || 500);
      if (/^[=+\-@]/.test(s)) s = "'" + s; // block spreadsheet formula injection
      return s;
    };
    const row = {
      name: clean(p.full_name, 120),
      company: clean(p.company, 160),
      title: clean(p.job_title, 120),
      email: clean(p.email, 160),
      phone: clean(p.phone, 40),
      type: clean(p.inquiry_label || p.inquiry_type, 80),
      message: clean(p.message, 4000),
      lang: clean(p.lang, 5),
      page: clean(p.page, 300)
    };
    if (!row.name || !row.email || !row.message) return json_({ result: 'error', error: 'missing fields' });

    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sh = ss.getSheetByName(SHEET_NAME) || ss.insertSheet(SHEET_NAME);
    if (sh.getLastRow() === 0) {
      sh.appendRow(HEADERS);
      sh.getRange(1, 1, 1, HEADERS.length).setFontWeight('bold');
      sh.setFrozenRows(1);
    }
    sh.appendRow([new Date(), row.name, row.company, row.title, row.email, row.phone, row.type, row.message, row.lang, row.page, 'New']);

    const html = [
      '<h2 style="margin:0 0 12px">طلب جديد من موقع SPORT BARBECUE</h2>',
      '<table cellpadding="6" style="border-collapse:collapse;font-family:Arial,sans-serif;font-size:14px">',
      tr_('Full name', row.name), tr_('Company', row.company), tr_('Job title', row.title),
      tr_('Email', row.email), tr_('Phone', row.phone), tr_('Inquiry type', row.type),
      tr_('Message', row.message.replace(/\n/g, '<br>')),
      '</table>',
      '<p style="color:#888;font-size:12px">Saved to: ' + ss.getUrl() + '</p>'
    ].join('');
    MailApp.sendEmail({
      to: NOTIFY_EMAIL,
      replyTo: row.email,
      subject: 'SPORT BARBECUE · ' + row.type + ' · ' + row.name,
      htmlBody: html
    });

    return json_({ result: 'success' });
  } catch (err) {
    return json_({ result: 'error', error: String(err) });
  } finally {
    lock.releaseLock();
  }
}

function doGet() {
  return json_({ result: 'ok', service: 'SPORT BARBECUE contact form' });
}

function tr_(k, v) {
  const safe = String(v || '—').replace(/</g, '&lt;').replace(/&lt;br>/g, '<br>');
  return '<tr><td style="color:#666;border-bottom:1px solid #eee">' + k + '</td><td style="border-bottom:1px solid #eee">' + safe + '</td></tr>';
}

function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
