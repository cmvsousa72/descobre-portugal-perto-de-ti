import nodemailer from "nodemailer";
import { CONTACT_EMAIL } from "@/lib/contact";

// PTisp's documented SMTP hostname; TLS certificate verification remains enabled.
const smtpHost = process.env["SMTP_HOST"]?.trim() || "mail.portugal365.pt";
const smtpPort = process.env["SMTP_PORT"] === "587" ? 587 : 465;
const smtpUser = CONTACT_EMAIL;
function smtpPassword() { return process.env["PT365_SMTP_PASSWORD"]; }
export function isPtispEmailConfigured() { return Boolean(smtpPassword()); }
export function isPasswordlessEnabled() {
  return process.env["PT365_PASSWORDLESS_ENABLED"] === "true" && isPtispEmailConfigured() && /^[0-9a-f]{64}$/.test(process.env["PT365_LOGIN_SERVER_SECRET"] || "");
}
let transport: ReturnType<typeof nodemailer.createTransport> | undefined;
function getTransport() {
  const password = smtpPassword();
  if (!password) return null;
  transport ??= nodemailer.createTransport({
    host: smtpHost,
    port: smtpPort,
    secure: smtpPort === 465,
    requireTLS: smtpPort === 587,
    auth: { user: smtpUser, pass: password },
    connectionTimeout: 8000, greetingTimeout: 8000, socketTimeout: 10000,
    tls: { minVersion: "TLSv1.2", rejectUnauthorized: true },
  });
  return transport;
}
export type PdfAttachment={filename:string;content:Buffer;contentType:"application/pdf"};
export async function sendPtispEmail(to: string, subject: string, html: string, attachments:PdfAttachment[]=[]): Promise<boolean> {
  const sender = getTransport();
  if (!sender || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(to) || /[\r\n]/.test(subject)) return false;
  try {
    const result = await sender.sendMail({
      from: { name: "Portugal365", address: smtpUser },
      to, subject, html, attachments,
      text: html.replace(/<a\s[^>]*href="([^"]*)"[^>]*>(.*?)<\/a>/gi, "$2 ($1)").replace(/<[^>]*>/g, " ").replace(/\s+/g," ").trim(),
      disableFileAccess: true, disableUrlAccess: true,
    });
    return result.accepted.length > 0;
  } catch (error) {
    // No recipient, SMTP password, token, body or raw server response in logs.
    const code = error && typeof error === "object" && "code" in error ? String(error.code) : "SMTP_ERROR";
    console.warn("[pt365-email] Entrega não aceite:", code);
    return false;
  }
}
export async function sendPortugal365Email(to: string, subject: string, html: string): Promise<boolean> {
  if (isPtispEmailConfigured()) return sendPtispEmail(to,subject,html);
  const apiKey = process.env["RESEND_API_KEY"];
  if (!apiKey) return false;
  try {
    const result = await fetch("https://api.resend.com/emails", {
      method:"POST", headers:{"Content-Type":"application/json",Authorization:`Bearer ${apiKey}`},
      body:JSON.stringify({from:`Portugal365 <${CONTACT_EMAIL}>`,to:[to],subject,html}),
      signal:AbortSignal.timeout(10000),
    });
    if(!result.ok) console.warn("[pt365-email] Resend não aceitou:",result.status);
    return result.ok;
  } catch { return false; }
}
