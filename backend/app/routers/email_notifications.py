# app/routers/email_notifications.py
 
from fastapi import APIRouter, Depends, BackgroundTasks, HTTPException, Header
 
from sqlmodel import Session, select
 
from app.db.session import get_session
 
from app.models.ticket import SupportTicket
 
from app.models.ticket_message import TicketMessage
 
from app.models.user import User
 
from app.models.role import Role
 
router = APIRouter()
 
# ──────────────────────────────────────────────
 
# EMAIL SENDING LOGIC (same as before, but isolated)
 
# ──────────────────────────────────────────────
 
import smtplib
 
from email.mime.text import MIMEText
 
from email.mime.multipart import MIMEMultipart
 # app/routers/email_notifications.py
 
def _send_email(to: str, subject: str, html: str):
    FROM = "support@salesignoff.com"
   
    # ←←← FIX: Define these as constants at top!
    SMTP_USER = "ubtiprojecttracker@gmail.com"
    SMTP_PASS = "pkuk gryj hkhq izhu"   # ← Your Gmail App Password
 
    msg = MIMEMultipart()
    msg["From"] = FROM
    msg["To"] = to
    msg["Subject"] = subject
    msg.attach(MIMEText(html, "html"))
 
    try:
        server = smtplib.SMTP("smtp.gmail.com", 587)
        server.starttls()
        server.login(SMTP_USER, SMTP_PASS)   # ← Now it works!
        server.sendmail(FROM, to, msg.as_string())
        server.quit()
        print(f"EMAIL SENT SUCCESSFULLY → {to}")   # ← You’ll see this in terminal
    except Exception as e:
        print("EMAIL FAILED:", str(e))   # ← This will now show real error
        raise  # Optional: re-raise so background task logs it
# ──────────────────────────────────────────────
 
# 1. Notify when admin replies (call this from frontend or background)
 
# ──────────────────────────────────────────────
 
@router.post("/notify-reply/{ticket_id}")
 
async def notify_reply(
 
    ticket_id: int,
 
    background_tasks: BackgroundTasks,
 
    session: Session = Depends(get_session),
 
    Authorization: str = Header(None),  # email in header (same as your system)
 
):
 
    if not Authorization:
 
        raise HTTPException(401, "Missing Authorization")
 
    email = Authorization.strip().lower()
 
    user = session.exec(select(User).where(User.email == email)).first()
 
    if not user:
 
        raise HTTPException(403, "User not found")
 
    # Get the latest message (the one just posted)
 
    latest_msg = session.exec(
 
        select(TicketMessage)
 
        .where(TicketMessage.ticket_id == ticket_id)
 
        .order_by(TicketMessage.created_at.desc())
 
    ).first()
 
    if not latest_msg:
 
        return {"detail": "No message found"}
 
    # Only send if it's from admin/support
 
    role_name = "User"
 
    if user.roleId:
 
        role = session.exec(select(Role).where(Role.id == user.roleId)).first()
 
        if role:
 
            role_name = role.name
 
    if role_name.lower() not in ["admin", "administrator", "support"]:
 
        return {"detail": "Not an admin reply"}
 
    # Get customer email
 
    ticket = session.exec(select(SupportTicket).where(SupportTicket.id == ticket_id)).first()
 
    if not ticket or not ticket.customer_email:
 
        return {"detail": "No customer email"}
 
    message_html = latest_msg.message.replace("\n", "<br>")
 
    html = f"""
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 12px rgba(0,0,0,0.05);">
    <!-- Header -->
    <div style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 30px 20px; text-align: center; color: white;">
    <h2 style="margin: 0; font-size: 24px; font-weight: 600;">New Update on Your Support Ticket</h2>
    <p style="margin: 8px 0 0; font-size: 16px; opacity: 0.9;">Ticket #{ticket_id}</p>
    </div>
   
    <!-- Body -->
    <div style="padding: 32px 28px; color: #2d3748;">
    <p style="margin: 0 0 20px; font-size: 16px; line-height: 1.6;">
 
        Hello {ticket.customer_name.split()[0] if ticket.customer_name else "there"},
    </p>
    <p style="margin: 0 0 24px; font-size: 16px; line-height: 1.6;">
 
        Our support team has reviewed your ticket and sent you a new response:
    </p>
   
        <!-- Reply Quote -->
    <div style="background: #f8fafc; padding: 20px; border-left: 5px solid #667eea; border-radius: 0 8px 8px 0; margin: 24px 0; font-size: 15px; line-height: 1.7; color: #4a5568;">
 
        {message_html}
    </div>
   
        <p style="margin: 28px 0 0; font-size: 16px; line-height: 1.6; color: #4a5568;">
 
        We’re here to help until everything is fully resolved. Feel free to reply directly to this email or log in to your account if you have additional questions.
    </p>
    </div>
   
    <!-- Footer -->
    <div style="background: #f7fafc; padding: 24px; text-align: center; border-top: 1px solid #e2e8f0; color: #718096; font-size: 13px;">
    <p style="margin: 0;">
    <strong>SalesSignoff Support Team</strong><br>
 
        This is an automated notification • Please do not reply directly to this message
    </p>
    </div>
    </div>
 
    """
   
    background_tasks.add_task(_send_email, ticket.customer_email, f"New Reply on Ticket #{ticket_id}", html)
 
    return {"detail": "Reply notification sent"}
 
# ──────────────────────────────────────────────
 
# 2. Notify when ticket is closed
 
# ──────────────────────────────────────────────
 
@router.post("/notify-closed/{ticket_id}")
 
async def notify_closed(
 
    ticket_id: int,
 
    background_tasks: BackgroundTasks,
 
    session: Session = Depends(get_session),
 
    Authorization: str = Header(None),
 
):
 
    if not Authorization:
 
        raise HTTPException(401, "Missing Authorization")
 
    ticket = session.exec(select(SupportTicket).where(SupportTicket.id == ticket_id)).first()
 
    if not ticket or ticket.status != "Closed" or not ticket.customer_email:
 
        return {"detail": "Ticket not closed or no email"}
 
     
 
    html = f"""
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; background: #ffffff; border: 1px solid #d0ebff; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 12px rgba(0,0,0,0.05);">
    <div style="background: linear-gradient(135deg, #51cf66 0%, #37b24d 100%); padding: 30px 20px; text-align: center; color: white;">
    <h2 style="margin: 0; font-size: 24px; font-weight: 600;">Your Support Ticket Has Been Resolved</h2>
    <p style="margin: 8px 0 0; font-size: 16px; opacity: 0.9;">Ticket #{ticket_id} • Closed</p>
    </div>
   
    <div style="padding: 32px 28px; color: #2d3748;">
    <p style="margin: 0 0 20px; font-size: 16px; line-height: 1.6;">
 
        Hi {ticket.customer_name.split()[0] if ticket.customer_name else "there"},
    </p>
    <p style="margin: 0 0 24px; font-size: 16px; line-height: 1.6;">
 
        We’re happy to inform you that your support request has been successfully resolved and marked as closed.
    </p>
   
        <div style="background: #f0fff4; padding: 20px; border-left: 5px solid #51cf66; border-radius: 0 8px 8px 0; margin: 24px 0;">
    <strong style="color: #2f855a;">Issue:</strong> {ticket.issue_name}
    </div>
   
        <p style="margin: 28px 0 0; font-size: 16px; line-height: 1.6; color: #4a5568;">
 
        Thank you for your patience and for choosing SalesSignoff. If the issue comes up again or you have any new questions, don’t hesitate to open a new ticket — we’re always here to help.
    </p>
    </div>
      <div style="background: #f0fdf4; padding: 24px; text-align: center; border-top: 1px solid #9eebc5; color: #2b6c47; font-size: 13px;">
    <p style="margin: 0;">
    <strong>SalesSignoff Support</strong><br>
 
        We appreciate your business
    </p>
    </div>
    </div>
 
    """
   
 
    background_tasks.add_task(_send_email, ticket.customer_email, f"Ticket #{ticket_id} Closed", html)
 
    return {"detail": "Closure email sent"}
 
# ──────────────────────────────────────────────
# 3. NEW: Notify customer when ticket is CREATED
# ──────────────────────────────────────────────
 
@router.post("/notify-new-ticket/{ticket_id}")
async def notify_new_ticket(
    ticket_id: int,
    background_tasks: BackgroundTasks,
    session: Session = Depends(get_session),
    Authorization: str = Header(None),
):
    if not Authorization:
        raise HTTPException(401, "Missing Authorization")
 
    # Find the ticket
    ticket = session.exec(select(SupportTicket).where(SupportTicket.id == ticket_id)).first()
    if not ticket or not ticket.customer_email:
        return {"detail": "Ticket or customer email not found"}
 
    # Optional: Only send if status is Open (not already closed somehow)
    if ticket.status != "Open":
        return {"detail": "Ticket not open"}
 
    html = f"""
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 12px rgba(0,0,0,0.05);">
      <!-- Header -->
      <div style="background: linear-gradient(135deg, #4f46e5 0%, #7c3aed 100%); padding: 30px 20px; text-align: center; color: white;">
        <h2 style="margin: 0; font-size: 24px; font-weight: 600;">Ticket Received – We'll Get Back to You Soon!</h2>
        <p style="margin: 8px 0 0; font-size: 16px; opacity: 0.9;">Ticket #{ticket_id}</p>
      </div>
 
      <!-- Body -->
      <div style="padding: 32px 28px; color: #2d3748;">
        <p style="margin: 0 0 20px; font-size: 16px; line-height: 1.6;">
          Hello {ticket.customer_name.split()[0] if ticket.customer_name else "there"},
        </p>
        <p style="margin: 0 0 24px; font-size: 16px; line-height: 1.6;">
          Thank you for reaching out! Your support ticket has been successfully created and is now in our queue.
        </p>
 
        <!-- Ticket Summary -->
        <div style="background: #f8fafc; padding: 20px; border-left: 5px solid #6366f1; border-radius: 0 8px 8px 0; margin: 24px 0;">
          <strong style="color: #4c1d95;">Issue:</strong> {ticket.issue_name}<br><br>
          <strong style="color: #4c1d95;">Category:</strong> {ticket.category} •
          <strong style="color: #4c1d95;">Severity:</strong> {ticket.severity}
        </div>
 
        <p style="margin: 28px 0 0; font-size: 16px; line-height: 1.6; color: #4a5568;">
          Our support team will review your request and get back to you as soon as possible (usually within a few hours).<br><br>
          You can check the status anytime by logging into your account.
        </p>
      </div>
 
      <!-- Footer -->
      <div style="background: #f7fafc; padding: 24px; text-align: center; border-top: 1px solid #e2e8f0; color: #718096; font-size: 13px;">
        <p style="margin: 0;">
          <strong>SalesSignoff Support Team</strong><br>
          This is an automated confirmation • No reply needed
        </p>
      </div>
    </div>
    """
 
    background_tasks.add_task(
        _send_email,
        ticket.customer_email,
        f"Your Support Ticket #{ticket_id} Has Been Received",
        html
    )
 
    return {"detail": "New ticket confirmation email sent"}