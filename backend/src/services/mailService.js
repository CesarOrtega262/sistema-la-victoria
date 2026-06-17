/**
 * Mail Service — Nodemailer (equivalente funcional a PHPMailer en Node.js)
 *
 * Configura un transporter SMTP reutilizable para el envío de:
 *  1. Enlace de firma al cliente
 *  2. Notificación al asesor tras firma completada
 *  3. Alerta de reconciliación
 */

const nodemailer = require('nodemailer')
const logger     = require('../config/logger')
const { mail }   = require('../config/env')

let transporter

function getTransporter() {
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host:   mail.host,
      port:   mail.port,
      secure: mail.secure,
      auth:   mail.user ? { user: mail.user, pass: mail.pass } : undefined,
    })
  }
  return transporter
}

async function send({ to, subject, html, attachments = [] }) {
  if (!mail.user) {
    // Sin credenciales: sólo loguear (desarrollo)
    logger.warn(`MAIL MOCK → ${to}: ${subject}`)
    return { messageId: `mock-${Date.now()}` }
  }

  const info = await getTransporter().sendMail({
    from:  mail.from,
    to,
    subject,
    html,
    attachments,
  })

  logger.info('Email enviado', { to, subject, messageId: info.messageId })
  return info
}

// ── 1. Enlace de firma para el cliente ────────────────────────────────────────
function sendSigningLink({ clientName, clientEmail, signingUrl, vehicleModel, amountUsd, advisorName }) {
  const subject = `Motores La Victoria — Completa tu firma electrónica`
  const year    = new Date().getFullYear()
  const html = `
<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Firma Electrónica — Motores La Victoria</title>
</head>
<body style="margin:0;padding:0;background-color:#F1F5F9;font-family:'Segoe UI',Arial,sans-serif;">

  <!-- Wrapper -->
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#F1F5F9;padding:32px 16px;">
    <tr><td align="center">
      <table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;">

        <!-- ── HEADER ── -->
        <tr>
          <td style="background:linear-gradient(135deg,#0F172A 0%,#1E293B 60%,#DC2626 100%);
                     border-radius:16px 16px 0 0;padding:36px 40px 32px;">
            <table width="100%" cellpadding="0" cellspacing="0">
              <tr>
                <td>
                  <p style="margin:0 0 4px;color:rgba(255,255,255,0.45);font-size:10px;
                             letter-spacing:3px;text-transform:uppercase;">
                    Sistema de Firma Electrónica Segura
                  </p>
                  <h1 style="margin:0;color:#FFFFFF;font-size:22px;font-weight:800;
                              letter-spacing:2px;text-transform:uppercase;">
                    MOTORES LA VICTORIA
                  </h1>
                </td>
                <td align="right" style="vertical-align:middle;">
                  <div style="background:rgba(220,38,38,0.25);border:1px solid rgba(220,38,38,0.5);
                               border-radius:20px;padding:6px 14px;display:inline-block;">
                    <span style="color:#FCA5A5;font-size:11px;font-weight:700;letter-spacing:1px;">
                      ● FIRMA PENDIENTE
                    </span>
                  </div>
                </td>
              </tr>
            </table>
          </td>
        </tr>

        <!-- ── BODY ── -->
        <tr>
          <td style="background:#FFFFFF;padding:40px 40px 32px;">

            <!-- Saludo -->
            <h2 style="margin:0 0 8px;color:#0F172A;font-size:24px;font-weight:700;">
              Hola, ${clientName}
            </h2>
            <p style="margin:0 0 28px;color:#64748B;font-size:14px;line-height:1.7;">
              El asesor <strong style="color:#0F172A;">${advisorName}</strong> ha iniciado un proceso de
              firma electrónica para formalizar tu operación en Motores La Victoria.
              Por favor, completa los pasos a continuación para que tu transacción quede registrada oficialmente.
            </p>

            <!-- Detalles de la operación -->
            <table width="100%" cellpadding="0" cellspacing="0"
                   style="background:#F8FAFC;border:1px solid #E2E8F0;border-radius:12px;
                          margin-bottom:32px;overflow:hidden;">
              <tr>
                <td style="padding:20px 24px;border-bottom:1px solid #E2E8F0;">
                  <p style="margin:0 0 3px;color:#94A3B8;font-size:10px;letter-spacing:2px;
                             text-transform:uppercase;font-weight:700;">Detalle de la Operación</p>
                </td>
              </tr>
              <tr>
                <td style="padding:16px 24px;border-bottom:1px solid #F1F5F9;">
                  <table width="100%" cellpadding="0" cellspacing="0">
                    <tr>
                      <td style="color:#64748B;font-size:13px;">Vehículo</td>
                      <td align="right" style="color:#0F172A;font-size:13px;font-weight:600;">
                        ${vehicleModel}
                      </td>
                    </tr>
                  </table>
                </td>
              </tr>
              <tr>
                <td style="padding:16px 24px;border-bottom:1px solid #F1F5F9;">
                  <table width="100%" cellpadding="0" cellspacing="0">
                    <tr>
                      <td style="color:#64748B;font-size:13px;">Monto del Abono</td>
                      <td align="right">
                        <span style="background:#DCFCE7;color:#15803D;font-size:15px;font-weight:800;
                                     padding:3px 10px;border-radius:6px;">
                          USD ${amountUsd}
                        </span>
                      </td>
                    </tr>
                  </table>
                </td>
              </tr>
              <tr>
                <td style="padding:16px 24px;">
                  <table width="100%" cellpadding="0" cellspacing="0">
                    <tr>
                      <td style="color:#64748B;font-size:13px;">Asesor Responsable</td>
                      <td align="right" style="color:#0F172A;font-size:13px;font-weight:600;">
                        ${advisorName}
                      </td>
                    </tr>
                  </table>
                </td>
              </tr>
            </table>

            <!-- Pasos -->
            <p style="margin:0 0 16px;color:#0F172A;font-size:13px;font-weight:700;
                       letter-spacing:1px;text-transform:uppercase;">
              Lo que debes completar:
            </p>
            <table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:32px;">
              ${[
                ['01', '#EFF6FF', '#1D4ED8', 'Verificación de Identidad',  'Validamos tu identidad mediante reconocimiento biométrico.'],
                ['02', '#F0FDF4', '#15803D', 'Declaración de Transferencia','Confirma los datos de tu pago (banco, referencia, monto).'],
                ['03', '#FFF7ED', '#C2410C', 'Firma Electrónica',           'Firma digitalmente el documento para formalizar la operación.'],
              ].map(([num, bg, color, title, desc]) => `
              <tr>
                <td style="padding:0 0 12px;">
                  <table width="100%" cellpadding="0" cellspacing="0"
                         style="background:${bg};border-radius:10px;overflow:hidden;">
                    <tr>
                      <td style="padding:14px 16px;vertical-align:top;width:36px;">
                        <div style="width:28px;height:28px;background:${color};border-radius:50%;
                                    color:#fff;font-size:11px;font-weight:800;text-align:center;
                                    line-height:28px;">
                          ${num}
                        </div>
                      </td>
                      <td style="padding:14px 16px 14px 0;vertical-align:top;">
                        <p style="margin:0 0 2px;color:#0F172A;font-size:13px;font-weight:700;">${title}</p>
                        <p style="margin:0;color:#64748B;font-size:12px;line-height:1.5;">${desc}</p>
                      </td>
                    </tr>
                  </table>
                </td>
              </tr>`).join('')}
            </table>

            <!-- CTA Button -->
            <table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:28px;">
              <tr>
                <td align="center">
                  <a href="${signingUrl}"
                     style="display:inline-block;background:linear-gradient(135deg,#DC2626,#B91C1C);
                            color:#FFFFFF;text-decoration:none;font-size:15px;font-weight:800;
                            letter-spacing:1px;text-transform:uppercase;padding:18px 48px;
                            border-radius:12px;box-shadow:0 4px 14px rgba(220,38,38,0.4);">
                    COMPLETAR MI FIRMA ELECTRÓNICA →
                  </a>
                </td>
              </tr>
              <tr>
                <td align="center" style="padding-top:12px;">
                  <p style="margin:0;color:#94A3B8;font-size:11px;">
                    ¿El botón no funciona? Copia este enlace en tu navegador:
                  </p>
                  <p style="margin:4px 0 0;word-break:break-all;">
                    <a href="${signingUrl}"
                       style="color:#2563EB;font-size:11px;text-decoration:underline;">
                      ${signingUrl}
                    </a>
                  </p>
                </td>
              </tr>
            </table>

            <!-- Aviso de seguridad -->
            <table width="100%" cellpadding="0" cellspacing="0">
              <tr>
                <td style="background:#FEF2F2;border:1px solid #FECACA;border-radius:10px;
                            padding:16px 20px;">
                  <table cellpadding="0" cellspacing="0">
                    <tr>
                      <td style="vertical-align:top;padding-right:10px;font-size:18px;">⚠️</td>
                      <td>
                        <p style="margin:0 0 4px;color:#991B1B;font-size:12px;font-weight:700;">
                          Aviso de seguridad
                        </p>
                        <p style="margin:0;color:#B91C1C;font-size:12px;line-height:1.6;">
                          Este enlace es personal e intransferible. Expira en <strong>72 horas</strong>.
                          No lo compartas con nadie. Motores La Victoria nunca te pedirá contraseñas
                          ni datos bancarios por correo.
                        </p>
                      </td>
                    </tr>
                  </table>
                </td>
              </tr>
            </table>

          </td>
        </tr>

        <!-- ── FOOTER ── -->
        <tr>
          <td style="background:#0F172A;border-radius:0 0 16px 16px;padding:24px 40px;">
            <table width="100%" cellpadding="0" cellspacing="0">
              <tr>
                <td>
                  <p style="margin:0 0 4px;color:#FFFFFF;font-size:12px;font-weight:700;
                             letter-spacing:1px;">MOTORES LA VICTORIA, C.A.</p>
                  <p style="margin:0;color:rgba(255,255,255,0.35);font-size:11px;">
                    RIF J-29.876.543-2 · Sistema de Firma Electrónica Segura
                  </p>
                </td>
                <td align="right" style="vertical-align:middle;">
                  <p style="margin:0;color:rgba(255,255,255,0.25);font-size:10px;">
                    © ${year} · Todos los derechos reservados
                  </p>
                </td>
              </tr>
            </table>
          </td>
        </tr>

      </table>
    </td></tr>
  </table>

</body>
</html>`
  return send({ to: clientEmail, subject, html })
}

// ── 2. Notificación al asesor tras firma completada ───────────────────────────
function sendAdvisorSignedNotification({ advisorEmail, advisorName, clientName, requestToken, vehicleModel }) {
  const subject = `✓ Firma completada — ${clientName} · ${vehicleModel}`
  const html = `
    <div style="font-family:Inter,sans-serif;max-width:560px;margin:0 auto;">
      <div style="background:#1E293B;padding:24px 28px;border-radius:12px 12px 0 0;">
        <h2 style="color:#fff;font-size:16px;margin:0;">Motores La Victoria — Back-Office</h2>
      </div>
      <div style="background:#fff;border:1px solid #E2E8F0;padding:28px;border-radius:0 0 12px 12px;">
        <p style="color:#1E293B;font-size:15px;font-weight:700;">
          ✅ Firma electrónica completada
        </p>
        <p style="color:#475569;font-size:14px;">Hola ${advisorName},</p>
        <p style="color:#475569;font-size:14px;line-height:1.6;">
          El cliente <strong>${clientName}</strong> ha completado el proceso de firma para la solicitud
          <code style="background:#F1F5F9;padding:2px 6px;border-radius:4px;">${requestToken}</code>
          correspondiente a <strong>${vehicleModel}</strong>.
        </p>
        <p style="color:#475569;font-size:14px;">Ingresa al panel para revisar y conciliar la transacción.</p>
      </div>
    </div>
  `
  return send({ to: advisorEmail, subject, html })
}

// ── 3. Alerta de conciliación aprobada ───────────────────────────────────────
function sendReconciliationAlert({ advisorEmail, requestToken, clientName, status }) {
  const subject = `Solicitud ${requestToken} — ${status === 'RECONCILED' ? 'Conciliada y Aprobada' : status}`
  const html = `
    <div style="font-family:Inter,sans-serif;max-width:560px;margin:0 auto;background:#fff;
                border:1px solid #E2E8F0;border-radius:12px;padding:28px;">
      <h2 style="color:#1E293B;font-size:16px;">Actualización de Solicitud</h2>
      <p style="color:#475569;font-size:14px;">
        La solicitud <strong>${requestToken}</strong> del cliente <strong>${clientName}</strong>
        ha cambiado al estado: <strong style="color:#16A34A;">${status}</strong>.
      </p>
    </div>
  `
  return send({ to: advisorEmail, subject, html })
}

module.exports = {
  sendSigningLink,
  sendAdvisorSignedNotification,
  sendReconciliationAlert,
}
