import { NextRequest, NextResponse } from "next/server";
import nodemailer from "nodemailer";

export async function POST(request: NextRequest) {
  const user = process.env.GMAIL_USER;
  const password = process.env.GMAIL_APP_PASSWORD;
  if (!user || !password) {
    return NextResponse.json({ error: "Gmail SMTP no está configurado." }, { status: 503 });
  }

  const body = await request.json();
  const to = String(body.to || "");
  const subject = String(body.subject || "Notificación HW Soluciones");
  const text = String(body.text || "");
  if (!to) {
    return NextResponse.json({ error: "El destinatario es obligatorio." }, { status: 400 });
  }

  const transporter = nodemailer.createTransport({
    service: "gmail",
    auth: { user, pass: password },
  });

  await transporter.sendMail({ from: `"HW Soluciones" <${user}>`, to, subject, text });
  return NextResponse.json({ ok: true });
}
