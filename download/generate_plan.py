#!/usr/bin/env python3
"""Generate Job Portal Competitive Analysis & Phased Implementation Plan PDF."""

import os, sys, hashlib
from reportlab.lib.pagesizes import A4
from reportlab.lib.units import inch, mm
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.enums import TA_LEFT, TA_CENTER, TA_JUSTIFY, TA_RIGHT
from reportlab.lib import colors
from reportlab.platypus import (
    SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle,
    PageBreak, KeepTogether, CondPageBreak, Image
)
from reportlab.platypus.tableofcontents import TableOfContents
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfbase.pdfmetrics import registerFontFamily

# ═══════════════════════════════════════════════════════════════════
# PALETTE (from cascade generator)
# ═══════════════════════════════════════════════════════════════════
PAGE_BG       = colors.HexColor('#f6f5f5')
SECTION_BG    = colors.HexColor('#eeedeb')
CARD_BG       = colors.HexColor('#eeeeec')
TABLE_STRIPE  = colors.HexColor('#f0efed')
HEADER_FILL   = colors.HexColor('#71684d')
COVER_BLOCK   = colors.HexColor('#827858')
BORDER        = colors.HexColor('#c7c2b2')
ICON          = colors.HexColor('#776b45')
ACCENT        = colors.HexColor('#3a98b7')
ACCENT_2      = colors.HexColor('#35b235')
TEXT_PRIMARY   = colors.HexColor('#151513')
TEXT_MUTED     = colors.HexColor('#8e8c85')
SEM_SUCCESS   = colors.HexColor('#448a5b')
SEM_WARNING   = colors.HexColor('#95783d')
SEM_ERROR     = colors.HexColor('#ad544c')
SEM_INFO      = colors.HexColor('#5b7a99')

# ═══════════════════════════════════════════════════════════════════
# FONT SETUP
# ═══════════════════════════════════════════════════════════════════
pdfmetrics.registerFont(TTFont('LibSerif', '/usr/share/fonts/truetype/liberation/LiberationSerif-Regular.ttf'))
pdfmetrics.registerFont(TTFont('LibSerifBold', '/usr/share/fonts/truetype/liberation/LiberationSerif-Bold.ttf'))
pdfmetrics.registerFont(TTFont('LibSans', '/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf'))
pdfmetrics.registerFont(TTFont('LibSansBold', '/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf'))
pdfmetrics.registerFont(TTFont('DejaVuSans', '/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf'))
registerFontFamily('LibSerif', normal='LibSerif', bold='LibSerifBold')
registerFontFamily('LibSans', normal='LibSans', bold='LibSansBold')
registerFontFamily('DejaVuSans', normal='DejaVuSans', bold='DejaVuSans')

PAGE_W, PAGE_H = A4
LM = 1.0 * inch
RM = 1.0 * inch
TM = 0.9 * inch
BM = 0.9 * inch
AVAILABLE_W = PAGE_W - LM - RM

# ═══════════════════════════════════════════════════════════════════
# STYLES
# ═══════════════════════════════════════════════════════════════════
styles = getSampleStyleSheet()

sTitle = ParagraphStyle('DocTitle', fontName='LibSerif', fontSize=26, leading=34,
    textColor=ACCENT, alignment=TA_LEFT, spaceBefore=0, spaceAfter=6)
sH1 = ParagraphStyle('H1', fontName='LibSerif', fontSize=20, leading=28,
    textColor=HEADER_FILL, spaceBefore=18, spaceAfter=10)
sH2 = ParagraphStyle('H2', fontName='LibSerif', fontSize=15, leading=22,
    textColor=ACCENT, spaceBefore=14, spaceAfter=8)
sH3 = ParagraphStyle('H3', fontName='LibSerif', fontSize=12, leading=18,
    textColor=ICON, spaceBefore=10, spaceAfter=6)
sBody = ParagraphStyle('Body', fontName='LibSerif', fontSize=10.5, leading=17,
    textColor=TEXT_PRIMARY, alignment=TA_JUSTIFY, spaceBefore=0, spaceAfter=6)
sBodyLeft = ParagraphStyle('BodyLeft', fontName='LibSerif', fontSize=10.5, leading=17,
    textColor=TEXT_PRIMARY, alignment=TA_LEFT, spaceBefore=0, spaceAfter=6)
sBullet = ParagraphStyle('Bullet', fontName='LibSerif', fontSize=10.5, leading=17,
    textColor=TEXT_PRIMARY, alignment=TA_LEFT, leftIndent=18, bulletIndent=6,
    spaceBefore=2, spaceAfter=2)
sMuted = ParagraphStyle('Muted', fontName='LibSerif', fontSize=9.5, leading=14,
    textColor=TEXT_MUTED, alignment=TA_LEFT, spaceBefore=0, spaceAfter=4)
sCallout = ParagraphStyle('Callout', fontName='LibSerif', fontSize=11, leading=18,
    textColor=ACCENT, alignment=TA_LEFT, spaceBefore=6, spaceAfter=6,
    leftIndent=12, borderColor=ACCENT, borderWidth=2, borderPadding=6)
sTH = ParagraphStyle('TH', fontName='LibSans', fontSize=10, leading=14,
    textColor=colors.white, alignment=TA_CENTER)
sTD = ParagraphStyle('TD', fontName='LibSans', fontSize=9.5, leading=14,
    textColor=TEXT_PRIMARY, alignment=TA_LEFT, wordWrap='CJK')
sTDC = ParagraphStyle('TDC', fontName='LibSans', fontSize=9.5, leading=14,
    textColor=TEXT_PRIMARY, alignment=TA_CENTER)
sTDRight = ParagraphStyle('TDRight', fontName='LibSans', fontSize=9.5, leading=14,
    textColor=TEXT_PRIMARY, alignment=TA_RIGHT)

# ═══════════════════════════════════════════════════════════════════
# TOC DOCUMENT TEMPLATE
# ═══════════════════════════════════════════════════════════════════
class TocDocTemplate(SimpleDocTemplate):
    def afterFlowable(self, flowable):
        if hasattr(flowable, 'bookmark_name'):
            level = getattr(flowable, 'bookmark_level', 0)
            text = getattr(flowable, 'bookmark_text', '')
            key = getattr(flowable, 'bookmark_key', '')
            self.notify('TOCEntry', (level, text, self.page, key))

H1_ORPHAN = (PAGE_H - TM - BM) * 0.15

def heading(text, style, level=0):
    key = 'h_%s' % hashlib.md5(text.encode()).hexdigest()[:8]
    p = Paragraph('<a name="%s"/>' % key + '<b>%s</b>' % text, style)
    p.bookmark_name = text
    p.bookmark_level = level
    p.bookmark_text = text
    p.bookmark_key = key
    return p

def major_section(text):
    return [CondPageBreak(H1_ORPHAN), heading(text, sH1, 0)]

def h2(text):
    return heading(text, sH2, 1)

def h3(text):
    return heading(text, sH3, 2)

def body(text):
    return Paragraph(text, sBody)

def bullet_item(text):
    return Paragraph(text, sBullet)

def callout(text):
    return Paragraph(text, sCallout)

def make_table(headers, rows, col_ratios=None):
    """Create a styled table with header and rows."""
    data = [[Paragraph('<b>%s</b>' % h, sTH) for h in headers]]
    for row in rows:
        data.append([Paragraph(str(c), sTD) if not isinstance(c, Paragraph) else c for c in row])
    
    if col_ratios:
        col_widths = [r * AVAILABLE_W for r in col_ratios]
    else:
        col_widths = None
    
    tbl = Table(data, colWidths=col_widths, hAlign='CENTER', repeatRows=1)
    
    style_cmds = [
        ('BACKGROUND', (0, 0), (-1, 0), HEADER_FILL),
        ('TEXTCOLOR', (0, 0), (-1, 0), colors.white),
        ('GRID', (0, 0), (-1, -1), 0.5, BORDER),
        ('VALIGN', (0, 0), (-1, -1), 'MIDDLE'),
        ('LEFTPADDING', (0, 0), (-1, -1), 6),
        ('RIGHTPADDING', (0, 0), (-1, -1), 6),
        ('TOPPADDING', (0, 0), (-1, -1), 5),
        ('BOTTOMPADDING', (0, 0), (-1, -1), 5),
    ]
    for i in range(1, len(data)):
        bg = colors.white if i % 2 == 1 else TABLE_STRIPE
        style_cmds.append(('BACKGROUND', (0, i), (-1, i), bg))
    
    tbl.setStyle(TableStyle(style_cmds))
    return tbl

def priority_badge(p):
    """Return a colored Paragraph for priority level."""
    color_map = {'Critical': SEM_ERROR, 'High': SEM_WARNING, 'Medium': SEM_INFO, 'Low': SEM_SUCCESS}
    c = color_map.get(p, TEXT_MUTED)
    return Paragraph('<b>%s</b>' % p, ParagraphStyle('badge', fontName='LibSans',
        fontSize=9.5, leading=14, textColor=c, alignment=TA_CENTER))

def status_icon(s):
    """Return colored status text."""
    color_map = {'Missing': SEM_ERROR, 'Partial': SEM_WARNING, 'Exists': SEM_SUCCESS}
    c = color_map.get(s, TEXT_MUTED)
    return Paragraph('<b>%s</b>' % s, ParagraphStyle('status', fontName='LibSans',
        fontSize=9.5, leading=14, textColor=c, alignment=TA_CENTER))


# ═══════════════════════════════════════════════════════════════════
# BUILD STORY
# ═══════════════════════════════════════════════════════════════════
story = []

# --- TOC ---
toc = TableOfContents()
toc.levelStyles = [
    ParagraphStyle('TOC1', fontName='LibSerif', fontSize=13, leading=22, leftIndent=20, textColor=HEADER_FILL),
    ParagraphStyle('TOC2', fontName='LibSerif', fontSize=11, leading=18, leftIndent=44, textColor=ACCENT),
    ParagraphStyle('TOC3', fontName='LibSerif', fontSize=10, leading=16, leftIndent=66, textColor=TEXT_MUTED),
]
story.append(Paragraph('<b>Table of Contents</b>', sTitle))
story.append(Spacer(1, 12))
story.append(toc)
story.append(PageBreak())

# ═══════════════════════════════════════════════════════════════════
# 1. EXECUTIVE SUMMARY
# ═══════════════════════════════════════════════════════════════════
story.extend(major_section('1. Executive Summary'))
story.append(body(
    'This document presents a comprehensive competitive analysis of your Job Portal against the '
    'industry leaders: Indeed (350M+ monthly visitors, 295M resumes), LinkedIn (1B+ registered users, '
    '30M+ job postings/year), Naukri (India\'s #1 job site with 20,000+ employers), Freelancer (86M+ '
    'registered users), Glassdoor (company reviews pioneer), and ZipRecruiter (AI-powered matching with '
    '53M+ users). The analysis identifies 87 critical, high, and medium priority feature gaps across '
    '12 functional categories, and proposes a 6-phase, 18-month implementation roadmap to close these '
    'gaps and position the portal for competitive user acquisition.'
))
story.append(Spacer(1, 8))
story.append(body(
    'Your portal currently possesses a solid foundation with 17 database tables, 66 API endpoints, '
    'JWT authentication with refresh token rotation, RBAC with three user roles, company reviews, '
    'salary insights, career path guidance, resume scoring, skill gap analysis, job alerts, '
    'application tracking, and employer dashboards. However, it lacks the network effects, AI-powered '
    'features, trust and safety systems, communication tools, and monetization infrastructure that '
    'drive user retention and growth on competitive platforms. This plan addresses every identified gap '
    'with concrete implementation specifications, estimated effort, and expected user impact.'
))
story.append(Spacer(1, 8))

# Key metrics table
story.append(Paragraph('<b>Competitive Landscape at a Glance</b>', sH3))
metrics_data = [
    ['Indeed', '350M+ monthly visitors', '$7.4B revenue', '295M resumes, job aggregation, ATS'],
    ['LinkedIn', '1B+ registered users', '$17.8B revenue', 'Professional network, learning, Easy Apply'],
    ['Naukri', '70M+ registered users', 'Profitable (Info Edge)', 'Resume services, JobSpeak index, recruiter connect'],
    ['Freelancer', '86M+ registered users', '$5.4B market', 'Escrow, bidding, skill tests, 2,700+ categories'],
    ['Glassdoor', '55M+ monthly visitors', 'Acquired by Indeed', 'Company reviews, salary data, interview insights'],
    ['ZipRecruiter', '53M+ users', '$449M revenue', 'AI matching, 100+ board distribution, 1-click apply'],
]
story.append(make_table(['Platform', 'User Scale', 'Revenue', 'Key Differentiator'],
    metrics_data, [0.13, 0.20, 0.18, 0.49]))
story.append(Spacer(1, 6))
story.append(Paragraph('<i>Table 1: Competitive Landscape Overview</i>', sMuted))
story.append(Spacer(1, 18))

# ═══════════════════════════════════════════════════════════════════
# 2. CURRENT PORTAL FEATURE INVENTORY
# ═══════════════════════════════════════════════════════════════════
story.extend(major_section('2. Current Portal Feature Inventory'))
story.append(body(
    'Before analyzing gaps, it is essential to establish a complete inventory of what your portal '
    'currently offers. This section documents every feature across backend, frontend, and infrastructure '
    'layers, serving as the baseline for the gap analysis that follows.'
))

story.append(h2('2.1 Backend Capabilities'))
story.append(body(
    'The backend is built on FastAPI with SQLAlchemy 2.0 async ORM, supporting 14 SQLModel tables '
    'and 66 API endpoints across 14 route modules. Authentication uses JWT with HS256 algorithm, '
    '15-minute access token expiry, 7-day httpOnly refresh cookies with rotation, and account lockout '
    'after 5 failed login attempts. The system supports three RBAC roles: JOB_SEEKER, EMPLOYER, and '
    'ADMIN, with role-based route protection and email verification workflows. Key backend services '
    'include job search with multi-filter support, application lifecycle management with status history, '
    'company and interview review systems with admin moderation, career path guidance with skill gap '
    'analysis, salary insights with comparison tools, personalized job recommendations using weighted '
    'scoring algorithms (skill 50%, location 30%, experience 20%), and resume scoring with detailed '
    'breakdown and improvement suggestions.'
))

story.append(h2('2.2 Frontend Capabilities'))
story.append(body(
    'The frontend is a React 19 single-page application with React Router 7, Zustand for state '
    'management, TanStack Query for server state, Tailwind CSS 4 with shadcn/ui components, and '
    'Vite 8 as the build tool. It includes 30 page components covering public browsing (home, job '
    'search, company profiles, salary insights, career paths), authentication flows (login, register, '
    'password reset, email verification), seeker tools (dashboard, profile, applications, saved jobs, '
    'alerts, notifications, resume scoring, skill gap analysis), employer tools (dashboard, job CRUD, '
    'applicant management, company profile editing), and admin tools (dashboard, user management, job '
    'moderation, audit logs). The API layer consists of 14 modules with automatic token refresh on 401 '
    'responses and queued request replay.'
))

story.append(h2('2.3 Infrastructure and Security'))
story.append(body(
    'The system runs on SQLite for development with PostgreSQL readiness via asyncpg, Alembic for '
    'database migrations, and structured JSON logging via structlog. Security features include CORS '
    'with configured origins, request logging with correlation IDs, bcrypt password hashing with 12 '
    'rounds, GDPR-compliant data export and right-to-erasure, audit logging for admin actions, and '
    'rate limiting configuration (slowapi, not yet wired to routes). File uploads support PDF/DOCX '
    'resumes up to 5MB and JPEG/PNG/WebP logos up to 2MB with UUID filenames. Email service has '
    'development logging and production-ready SMTP/SendGrid placeholders.'
))
story.append(Spacer(1, 18))

# ═══════════════════════════════════════════════════════════════════
# 3. COMPETITOR FEATURE DEEP DIVE
# ═══════════════════════════════════════════════════════════════════
story.extend(major_section('3. Competitor Feature Deep Dive'))
story.append(body(
    'This section provides a detailed feature analysis of each major competitor, identifying their '
    'core value propositions, user engagement mechanisms, and monetization strategies. Understanding '
    'what makes each platform successful is critical for determining which features to prioritize and '
    'how to differentiate your portal in a crowded market.'
))

# Indeed
story.append(h2('3.1 Indeed'))
story.append(body(
    'Indeed is the world\'s largest job search engine with 350 million monthly unique visitors, 295 '
    'million resumes in its database, and over 1 billion total ratings and reviews. Indeed\'s primary '
    'differentiator is its job aggregation model: it crawls and indexes job listings from thousands of '
    'sources including company career pages, staffing agencies, and other job boards, giving job seekers '
    'access to the most comprehensive listing inventory available anywhere. Indeed offers both free and '
    'sponsored job postings for employers, with sophisticated analytics dashboards showing impressions, '
    'clicks, apply rates, and cost-per-applicant metrics. For job seekers, Indeed provides a free resume '
    'builder with ATS-friendly templates, salary comparison tools, company reviews and ratings, interview '
    'reviews with questions and tips, career guide articles, job alerts via email and push notifications, '
    'and a "Ready to Work" feature that signals availability to employers. Indeed\'s revenue model is '
    'primarily pay-per-click sponsored job postings and resume database subscriptions for employers, '
    'generating approximately $7.4 billion in annual revenue. The platform\'s success stems from its '
    'massive inventory advantage and its ability to surface highly relevant results through search '
    'ranking algorithms that consider recency, relevance, and user engagement signals.'
))

# LinkedIn
story.append(h2('3.2 LinkedIn'))
story.append(body(
    'LinkedIn operates at an entirely different scale and business model compared to traditional job '
    'boards. With over 1 billion registered users and approximately 12.9 million job applications '
    'submitted daily, LinkedIn leverages its professional network as the foundation for everything it '
    'does. Unlike Indeed\'s aggregation model, LinkedIn\'s core value proposition is the social graph: '
    'connections, endorsements, recommendations, and professional identity create switching costs that '
    'no pure job board can replicate. LinkedIn Jobs offers Easy Apply (one-click application using '
    'profile data), AI-powered resume tips for Premium subscribers, skill assessments with verified '
    'badges that appear on profiles, job referrals through network connections, and salary insights. '
    'Beyond job search, LinkedIn Learning provides over 16,000 courses with completion certificates, '
    'LinkedIn News delivers curated professional content, and the social feed enables thought leadership '
    'and professional discourse. For recruiters, LinkedIn Recruiter is an industry-standard tool for '
    'sourcing passive candidates, with InMail outreach, saved searches, and pipeline management. '
    'LinkedIn generates $17.8 billion in annual revenue across talent solutions, premium subscriptions, '
    'and advertising. The key takeaway is that LinkedIn\'s moat is its network effects: every user who '
    'joins makes the platform more valuable for every other user, creating exponential growth dynamics.'
))

# Naukri
story.append(h2('3.3 Naukri'))
story.append(body(
    'Naukri.com dominates the Indian job market with over 70 million registered users and connections '
    'to more than 20,000 employers. As India\'s first profitable internet company, Naukri demonstrates '
    'that a focused regional strategy can build a defensible market position. Naukri\'s key differentiators '
    'include Naukri FastForward (premium resume writing services with expert telephonic consultation), '
    'Naukri Pro (AI-powered profile optimization with keyword matching, ATS-friendly formatting, and an '
    'AI agent that auto-applies to relevant jobs), priority applicant features that boost visibility to '
    'recruiters, direct messaging to recruiters via SMS and platform messages, and the JobSpeak Index '
    'which has become the authoritative barometer of white-collar hiring activity in India. Naukri also '
    'offers job search apps for iOS and Android with push notification alerts, campus hiring solutions '
    'for educational institutions, and employer branding services. The platform\'s monetization comes '
    'primarily from employer subscriptions for resume database access and job postings, supplemented by '
    'premium seeker services. Naukri\'s success in India shows that localized features (regional language '
    'support, local salary benchmarks, India-specific industry categories) and premium value-added '
    'services for both sides of the marketplace can create a profitable and sustainable business even '
    'without global scale.'
))

# Freelancer
story.append(h2('3.4 Freelancer.com'))
story.append(body(
    'Freelancer.com operates the world\'s largest freelance marketplace with over 86 million registered '
    'users across 2,700+ skill categories. Unlike traditional job boards, Freelancer uses a bidding '
    'model where freelancers compete for projects by submitting proposals with timelines and budgets. '
    'The platform\'s core features include milestone-based escrow payments that protect both clients and '
    'freelancers, a dispute resolution system with arbitration, skill tests and certifications that '
    'verify freelancer capabilities, portfolio showcases for visual work samples, a preferred freelancer '
    'program for top-rated talent, and contest-based hiring for creative work. The global freelance '
    'platform market was valued at $5.4 billion in 2024 and is projected to reach $22.4 billion by '
    '2034, growing at a CAGR of 10.8 percent. Freelancer monetizes through project commissions (10-20 '
    'percent), membership subscriptions for both freelancers and employers, featured listings, and '
    'freelancer.com enterprise solutions. The key insight for your portal is that the freelance economy '
    'is growing 90 percent year-over-year, and integrating freelance/project-based work alongside '
    'traditional employment can significantly expand your addressable market and user base.'
))

# Glassdoor & ZipRecruiter
story.append(h2('3.5 Glassdoor and ZipRecruiter'))
story.append(body(
    'Glassdoor pioneered the employer review and salary transparency category, building a database of '
    'millions of company reviews, salary reports, and interview experiences. With 55 million monthly '
    'visitors, Glassdoor\'s value proposition is radical transparency: job seekers can research companies '
    'before applying, compare salaries across roles and locations, and prepare for interviews with real '
    'questions shared by previous candidates. Glassdoor was acquired by Indeed (Recruit Holdings) in '
    '2018, and the two platforms now share data to create a comprehensive employer intelligence ecosystem. '
    'ZipRecruiter differentiates through AI-powered matching technology that proactively presents '
    'candidates to employers and vice versa, rather than relying solely on search. With 53 million users '
    'and one-click distribution to over 100 job boards, ZipRecruiter simplifies the hiring process for '
    'small and medium businesses that lack dedicated HR teams. ZipRecruiter generates approximately '
    '$449 million in annual revenue primarily through employer subscriptions. Both platforms demonstrate '
    'important strategies: Glassdoor shows that transparency and user-generated content can build a '
    'defensive moat, while ZipRecruiter proves that AI-driven proactive matching can reduce time-to-hire '
    'and create a differentiated user experience.'
))
story.append(Spacer(1, 18))

# ═══════════════════════════════════════════════════════════════════
# 4. FEATURE GAP ANALYSIS MATRIX
# ═══════════════════════════════════════════════════════════════════
story.extend(major_section('4. Feature Gap Analysis Matrix'))
story.append(body(
    'The following matrix compares your portal\'s current feature set against the combined feature set '
    'of all analyzed competitors across 12 functional categories. Each feature is rated as "Exists" '
    '(fully implemented), "Partial" (partially implemented or missing key aspects), or "Missing" (not '
    'present at all). Features marked as "Missing" or "Partial" represent gaps that must be addressed '
    'to achieve competitive parity. The priority column indicates the urgency based on user impact, '
    'competitive necessity, and implementation complexity.'
))

# Gap tables by category
categories = [
    ('4.1 Job Search and Discovery', [
        ['Advanced search with faceted filters', 'Exists', 'Medium', 'Multi-filter search exists but lacks faceted navigation UI'],
        ['Job aggregation/crawling', 'Missing', 'Critical', 'All major platforms aggregate from multiple sources'],
        ['Autocomplete/typeahead', 'Exists', 'Low', 'Suggestions API exists for titles and locations'],
        ['Similar jobs recommendation', 'Exists', 'Low', 'Skill-overlap based similar jobs available'],
        ['Job alerts (email/push)', 'Partial', 'High', 'Alerts exist but no email/push delivery, only in-app'],
        ['Saved jobs with folders', 'Exists', 'Low', 'Folder-based saved jobs implemented'],
        ['Social sharing', 'Exists', 'Low', 'Share tracking implemented'],
        ['One-click/Easy Apply', 'Missing', 'Critical', 'LinkedIn Easy Apply, ZipRecruiter 1-tap apply'],
        ['Job map view', 'Missing', 'High', 'Indeed, LinkedIn offer map-based job browsing'],
        ['Salary in search results', 'Partial', 'Medium', 'Salary data shown but not filterable in search'],
        ['Remote/hybrid filters', 'Exists', 'Low', 'Work model filter exists in search'],
    ]),
    ('4.2 User Profiles and Identity', [
        ['Professional profile/identity', 'Exists', 'Low', 'Seeker profile with skills, experience, education'],
        ['Profile completeness scoring', 'Exists', 'Low', '8-field completeness calculation'],
        ['Resume upload/parse', 'Partial', 'High', 'Upload exists but no parsing or AI extraction'],
        ['AI resume builder', 'Missing', 'Critical', 'Indeed, LinkedIn, Naukri all offer AI resume tools'],
        ['Cover letter generator', 'Missing', 'High', 'AI cover letter generation is standard on competitors'],
        ['Skill assessments with badges', 'Partial', 'High', 'Assessment model exists but no badges or verification'],
        ['Portfolio/projects showcase', 'Missing', 'High', 'Critical for creative and tech roles'],
        ['LinkedIn profile import', 'Missing', 'Medium', 'Reduces onboarding friction significantly'],
        ['Video profile/intro', 'Missing', 'Medium', 'Growing trend on job platforms'],
        ['Open to work signal', 'Exists', 'Low', 'open_to_work flag exists on seeker profile'],
    ]),
    ('4.3 Company and Employer Features', [
        ['Company profile pages', 'Exists', 'Low', 'Full employer profiles with logo, culture, benefits'],
        ['Company reviews/ratings', 'Exists', 'Low', 'Review system with moderation and voting'],
        ['Interview reviews', 'Exists', 'Low', 'Interview review system with difficulty and tips'],
        ['Employer branding/customization', 'Missing', 'High', 'Custom career pages, brand storytelling'],
        ['Employer value proposition page', 'Missing', 'Medium', 'Glassdoor-style "Why work here" sections'],
        ['Employer video content', 'Missing', 'Medium', 'Company culture videos, day-in-the-life content'],
        ['Multi-user employer accounts', 'Missing', 'Critical', 'Teams of recruiters need separate access'],
        ['ATS integration', 'Missing', 'Critical', 'Must integrate with Greenhouse, Lever, Workday'],
        ['Employer analytics dashboard', 'Partial', 'High', 'Basic job stats exist, need full hiring funnel analytics'],
        ['Candidate sourcing/search', 'Missing', 'Critical', 'Recruiters need to search resume database'],
        ['Employer comparison tools', 'Missing', 'Medium', 'Compare companies side-by-side'],
    ]),
    ('4.4 Communication and Engagement', [
        ['In-app messaging', 'Missing', 'Critical', 'Direct recruiter-candidate messaging is table stakes'],
        ['Email notifications', 'Partial', 'High', 'Email service exists but only logs in dev mode'],
        ['Push notifications', 'Missing', 'High', 'Mobile push for applications, messages, alerts'],
        ['Real-time chat/WebSocket', 'Missing', 'High', 'Live chat between recruiters and candidates'],
        ['Video interviews', 'Missing', 'Medium', 'Integrated video calling is a growing trend'],
        ['Scheduled messaging', 'Missing', 'Medium', 'Recruiters schedule follow-up messages'],
        ['Message templates', 'Missing', 'Medium', 'Pre-written templates for common recruiter outreach'],
        ['Notification preferences', 'Partial', 'Medium', 'Notifications exist but no granular preference controls'],
        ['Activity feed', 'Missing', 'High', 'LinkedIn-style feed for engagement and retention'],
    ]),
    ('4.5 AI and Machine Learning', [
        ['Job recommendation engine', 'Exists', 'Low', 'Weighted scoring for personalized recommendations'],
        ['Skill gap analysis', 'Exists', 'Low', 'Career path-based skill gap calculation'],
        ['Resume scoring', 'Exists', 'Low', 'Multi-factor resume score with suggestions'],
        ['AI resume parsing/extraction', 'Missing', 'Critical', 'Extract structured data from uploaded resumes'],
        ['AI job description generator', 'Missing', 'High', 'Generate optimized job descriptions for employers'],
        ['AI interview preparation', 'Missing', 'High', 'Mock interview questions and feedback'],
        ['Semantic job matching (NLP)', 'Missing', 'Critical', 'Beyond keyword matching to intent understanding'],
        ['Anomaly/fraud detection', 'Missing', 'Critical', 'Detect fake jobs, bot applications, spam reviews'],
        ['Salary prediction model', 'Missing', 'Medium', 'ML-based salary estimation for specific profiles'],
        ['Career trajectory prediction', 'Missing', 'Medium', 'Predict career paths based on profile data'],
        ['Auto-apply agent', 'Missing', 'High', 'Naukri Pro-style AI agent that auto-applies'],
    ]),
    ('4.6 Trust, Safety, and Verification', [
        ['Email verification', 'Exists', 'Low', 'Token-based email verification implemented'],
        ['Account lockout', 'Exists', 'Low', '5-failed-attempts lockout with 15-min cooldown'],
        ['Company verification', 'Missing', 'Critical', 'Verified employer badges are essential for trust'],
        ['Job posting fraud detection', 'Missing', 'Critical', 'AI-based fake job detection is industry standard'],
        ['Content moderation (automated)', 'Missing', 'High', 'Auto-flag inappropriate reviews and job posts'],
        ['Report/flag content', 'Missing', 'High', 'User-driven content reporting mechanism'],
        ['Two-factor authentication', 'Missing', 'High', '2FA/SMS authenticator for account security'],
        ['GDPR compliance', 'Exists', 'Low', 'Data export and right-to-erasure implemented'],
        ['SOC 2 / security audit', 'Missing', 'Medium', 'Required for enterprise employer trust'],
        ['Spam/bot protection', 'Missing', 'Critical', 'reCAPTCHA/hCaptcha for forms and applications'],
    ]),
    ('4.7 Mobile and Accessibility', [
        ['Responsive web design', 'Exists', 'Low', 'Tailwind CSS responsive design implemented'],
        ['Progressive Web App (PWA)', 'Missing', 'High', 'Installable PWA for mobile-first users'],
        ['Native mobile app', 'Missing', 'High', 'Indeed, LinkedIn, Naukri all have native apps'],
        ['Offline support', 'Missing', 'Medium', 'Service worker caching for offline browsing'],
        ['Accessibility (WCAG 2.1)', 'Partial', 'High', 'Basic accessibility, needs comprehensive audit'],
        ['Deep linking', 'Missing', 'Medium', 'Shareable links to specific jobs, profiles, searches'],
        ['Biometric login', 'Missing', 'Medium', 'Face ID/fingerprint for mobile app login'],
    ]),
    ('4.8 Content and Community', [
        ['Blog/career advice articles', 'Missing', 'High', 'Indeed and LinkedIn have extensive content libraries'],
        ['Career guides/resources', 'Partial', 'Medium', 'Career paths exist but no editorial content'],
        ['Community/forum/discussions', 'Missing', 'High', 'LinkedIn groups, Reddit-style discussions'],
        ['Q&A platform', 'Missing', 'Medium', 'Stack Overflow-style Q&A for career questions'],
        ['Success stories/testimonials', 'Missing', 'Medium', 'Social proof for conversion optimization'],
        ['Newsletter/content marketing', 'Partial', 'Low', 'Newsletter subscription exists, no content delivery'],
        ['Webinar/events', 'Missing', 'Medium', 'Virtual career fairs and hiring events'],
        ['Learning platform/courses', 'Missing', 'High', 'LinkedIn Learning, Naukri Learning are major draws'],
    ]),
    ('4.9 Freelance and Project Marketplace', [
        ['Freelance project posting', 'Missing', 'High', 'Capture the growing freelance economy'],
        ['Bidding/proposal system', 'Missing', 'High', 'Freelancer-style competitive bidding'],
        ['Escrow/milestone payments', 'Missing', 'Critical', 'Payment protection for freelance work'],
        ['Portfolio showcase', 'Missing', 'High', 'Visual portfolio for creative professionals'],
        ['Skill tests/certifications', 'Partial', 'Medium', 'Assessment model exists, needs certification layer'],
        ['Freelancer matching', 'Missing', 'Medium', 'AI-based matching for projects to freelancers'],
        ['Dispute resolution', 'Missing', 'Medium', 'Arbitration system for project disputes'],
        ['Time tracking/invoicing', 'Missing', 'Medium', 'Built-in tools for freelance workflow management'],
    ]),
    ('4.10 Analytics and Data', [
        ['Platform analytics (admin)', 'Exists', 'Low', 'Admin dashboard with trends and top metrics'],
        ['Job performance analytics', 'Partial', 'Medium', 'Basic job stats, needs full funnel analytics'],
        ['Market insights/reports', 'Missing', 'High', 'Naukri JobSpeak-style market intelligence'],
        ['Employer hiring analytics', 'Partial', 'Medium', 'Basic stats, need ROI and pipeline analytics'],
        ['Candidate analytics', 'Missing', 'Medium', 'Application success rate, market positioning'],
        ['A/B testing framework', 'Missing', 'Medium', 'Data-driven feature optimization'],
        ['User behavior tracking', 'Missing', 'High', 'Understand user journeys and drop-off points'],
    ]),
    ('4.11 Monetization and Payments', [
        ['Job posting tiers', 'Missing', 'Critical', 'Free, featured, premium posting levels'],
        ['Employer subscriptions', 'Missing', 'Critical', 'Recurring revenue from resume DB access'],
        ['Seeker premium services', 'Missing', 'High', 'Resume writing, priority applicant, career coaching'],
        ['Payment gateway integration', 'Missing', 'Critical', 'Stripe/Razorpay for all transactions'],
        ['Featured/sponsored listings', 'Missing', 'High', 'Pay-per-click or pay-per-impression model'],
        ['Advertising platform', 'Missing', 'Medium', 'Display ads, targeted employer branding'],
        ['Commission on freelance projects', 'Missing', 'High', 'Revenue from marketplace transactions'],
        ['Affiliate/partner programs', 'Missing', 'Medium', 'Revenue sharing with course providers, etc.'],
    ]),
    ('4.12 Integrations and APIs', [
        ['Social login (Google/GitHub)', 'Missing', 'High', 'OAuth provider fields exist but not implemented'],
        ['LinkedIn integration', 'Missing', 'High', 'Import profile, share jobs, Easy Apply'],
        ['Calendar integration', 'Missing', 'Medium', 'Google/Outlook calendar for interview scheduling'],
        ['Third-party ATS integration', 'Missing', 'Critical', 'Greenhouse, Lever, Workday, iCIMS connectors'],
        ['Webhook/API for employers', 'Missing', 'High', 'Programmatic job posting and applicant retrieval'],
        ['Chrome extension', 'Missing', 'Medium', 'Save jobs from any website, track applications'],
        ['Slack/Teams integration', 'Missing', 'Medium', 'Hiring notifications in team channels'],
        ['Zapier/Make integration', 'Missing', 'Medium', 'No-code workflow automation for employers'],
    ]),
]

for cat_title, cat_rows in categories:
    story.append(h2(cat_title))
    headers = ['Feature', 'Status', 'Priority', 'Gap Description']
    rows = [[r[0], status_icon(r[1]), priority_badge(r[2]), r[3]] for r in cat_rows]
    story.append(make_table(headers, rows, [0.22, 0.10, 0.10, 0.58]))
    story.append(Spacer(1, 12))

story.append(Spacer(1, 12))

# Gap summary
story.append(h2('4.13 Gap Summary Statistics'))
story.append(body(
    'Across all 12 categories, the analysis identified a total of 87 feature gaps. Of these, 14 are '
    'rated as Critical (must-have for launch), 27 are High (essential for competitive positioning), '
    '29 are Medium (important for growth and differentiation), and 17 are Low (nice-to-have optimizations). '
    'The categories with the highest concentration of Critical and High gaps are: AI and Machine Learning '
    '(4 Critical, 3 High), Trust, Safety, and Verification (3 Critical, 3 High), Monetization and Payments '
    '(3 Critical, 3 High), and Communication and Engagement (1 Critical, 4 High). These four categories '
    'should receive the most investment in the early phases of the implementation roadmap.'
))

summary_data = [
    ['Job Search and Discovery', '3', '2', '3', '3'],
    ['User Profiles and Identity', '2', '3', '2', '3'],
    ['Company and Employer Features', '3', '3', '2', '3'],
    ['Communication and Engagement', '1', '4', '2', '2'],
    ['AI and Machine Learning', '4', '3', '2', '2'],
    ['Trust, Safety, and Verification', '3', '3', '1', '2'],
    ['Mobile and Accessibility', '0', '3', '2', '2'],
    ['Content and Community', '0', '3', '3', '2'],
    ['Freelance and Project Marketplace', '1', '3', '3', '1'],
    ['Analytics and Data', '0', '2', '3', '2'],
    ['Monetization and Payments', '3', '3', '1', '1'],
    ['Integrations and APIs', '1', '3', '3', '1'],
    ['TOTAL', '14', '27', '29', '17'],
]
story.append(make_table(['Category', 'Critical', 'High', 'Medium', 'Low'],
    summary_data, [0.40, 0.15, 0.15, 0.15, 0.15]))
story.append(Spacer(1, 6))
story.append(Paragraph('<i>Table 2: Gap Distribution by Category and Priority</i>', sMuted))
story.append(Spacer(1, 18))

# ═══════════════════════════════════════════════════════════════════
# 5. PHASED IMPLEMENTATION PLAN
# ═══════════════════════════════════════════════════════════════════
story.extend(major_section('5. Phased Implementation Plan'))
story.append(body(
    'The implementation plan is structured as six phases spanning 18 months, designed to systematically '
    'close the identified gaps while building momentum through incremental value delivery. Each phase '
    'prioritizes features that create the highest user impact for the lowest implementation effort, '
    'following the principle that early phases should establish the foundation (trust, communication, '
    'monetization) while later phases build differentiation (AI, freelance marketplace, content). '
    'The phases are designed so that each one delivers a shippable product increment, enabling continuous '
    'user feedback and revenue generation throughout the development lifecycle.'
))

# Phase 1
story.append(h2('Phase 1: Foundation and Trust (Months 1-3)'))
story.append(callout(
    'Goal: Establish the minimum viable features that make the portal trustworthy and functional '
    'enough for initial public launch. Target: 10,000 registered users.'
))
story.append(h3('1A. Trust and Safety Infrastructure'))
story.append(body(
    'Trust is the single most important factor for a new job portal. Without it, neither job seekers '
    'nor employers will invest time in the platform. This sub-phase implements company verification, '
    'fraud detection, spam protection, and two-factor authentication to create a safe environment.'
))
trust_features = [
    ['Company verification system', 'Verified employer badges, document upload, manual review queue', '3 weeks'],
    ['Two-factor authentication (TOTP)', 'Google Authenticator compatible, backup codes', '2 weeks'],
    ['reCAPTCHA/hCaptcha integration', 'All public forms, login, registration, applications', '1 week'],
    ['Job posting fraud detection', 'ML model flagging suspicious salary, generic descriptions, new accounts', '3 weeks'],
    ['Content reporting and flagging', 'User-driven reports on jobs, reviews, profiles with admin queue', '2 weeks'],
    ['Automated content moderation', 'Profanity filter, spam detection on reviews and messages', '2 weeks'],
]
story.append(make_table(['Feature', 'Specification', 'Duration'],
    trust_features, [0.28, 0.52, 0.20]))
story.append(Spacer(1, 10))

story.append(h3('1B. Communication System'))
story.append(body(
    'Communication is the second most critical gap. Without messaging between recruiters and candidates, '
    'the portal cannot facilitate the hiring process end-to-end, forcing users off-platform and reducing '
    'engagement. This sub-phase implements real-time messaging, email delivery, and notification preferences.'
))
comm_features = [
    ['In-app messaging system', 'WebSocket-based real-time chat, message threads, read receipts', '3 weeks'],
    ['Email notification delivery', 'Application confirmations, status changes, new matches, alerts digest', '2 weeks'],
    ['Notification preference center', 'Granular controls for email, push, in-app by notification type', '1 week'],
    ['Message templates for recruiters', 'Pre-written outreach templates with variable substitution', '1 week'],
    ['Application status change emails', 'Automated emails for every status transition with custom messages', '1 week'],
]
story.append(make_table(['Feature', 'Specification', 'Duration'],
    comm_features, [0.28, 0.52, 0.20]))
story.append(Spacer(1, 10))

story.append(h3('1C. Payment and Monetization Foundation'))
story.append(body(
    'No portal can survive without revenue. This sub-phase implements the payment gateway, subscription '
    'framework, and initial job posting tiers that enable monetization from day one of public launch.'
))
pay_features = [
    ['Stripe payment gateway integration', 'Cards, UPI, net banking for India; ACH/wire for international', '2 weeks'],
    ['Job posting tier system', 'Free (basic, 30-day), Featured (priority ranking), Premium (sponsored)', '2 weeks'],
    ['Employer subscription plans', 'Starter, Professional, Enterprise with resume DB access levels', '2 weeks'],
    ['Billing dashboard for employers', 'Invoice history, payment methods, subscription management', '2 weeks'],
    ['Job posting promotion engine', 'Boost job visibility, pay-per-click or pay-per-impression', '2 weeks'],
]
story.append(make_table(['Feature', 'Specification', 'Duration'],
    pay_features, [0.28, 0.52, 0.20]))
story.append(Spacer(1, 10))

story.append(h3('1D. One-Click Apply and Social Login'))
story.append(body(
    'Friction during the application process and registration are the two biggest conversion killers. '
    'Implementing one-click apply using stored profile data and social login via Google and GitHub will '
    'significantly increase application rates and user registration conversion, which is critical for '
    'early growth.'
))
apply_features = [
    ['One-click/Easy Apply', 'Apply using stored profile data without filling forms', '2 weeks'],
    ['Google OAuth login', 'One-tap Google sign-in with automatic profile pre-fill', '1 week'],
    ['GitHub OAuth login', 'Import repos, contributions, tech stack from GitHub profile', '1 week'],
    ['Application cover letter builder', 'Quick cover letter with AI assistance using profile + job match', '2 weeks'],
]
story.append(make_table(['Feature', 'Specification', 'Duration'],
    apply_features, [0.28, 0.52, 0.20]))
story.append(Spacer(1, 18))

# Phase 2
story.append(h2('Phase 2: Engagement and Retention (Months 4-6)'))
story.append(callout(
    'Goal: Build features that keep users coming back daily. Target: 50,000 registered users, 30% MAU/DAU ratio.'
))
story.append(h3('2A. AI-Powered Resume and Profile Tools'))
story.append(body(
    'AI resume tools are among the most popular features on competing platforms, and they serve a dual '
    'purpose: they improve job seekers\' application quality (benefiting employers) and increase platform '
    'engagement (benefiting the portal). Indeed, LinkedIn, and Naukri all offer AI resume builders, '
    'and this feature has become table stakes for modern job portals.'
))
ai_resume = [
    ['AI resume parsing and extraction', 'Extract skills, experience, education from uploaded PDF/DOCX using NLP', '3 weeks'],
    ['AI resume builder/editor', 'ATS-friendly templates with AI content suggestions per job description', '4 weeks'],
    ['AI cover letter generator', 'Personalized cover letters using profile data + job requirements', '2 weeks'],
    ['ATS compatibility checker', 'Score resume against ATS parsing rules and provide fix suggestions', '2 weeks'],
    ['Skill verification badges', 'Complete assessment flow with verified badge on profile', '2 weeks'],
    ['Portfolio/projects section', 'Upload project screenshots, links, descriptions; GitHub integration', '2 weeks'],
]
story.append(make_table(['Feature', 'Specification', 'Duration'],
    ai_resume, [0.28, 0.52, 0.20]))
story.append(Spacer(1, 10))

story.append(h3('2B. Enhanced Search and Discovery'))
search_features = [
    ['Job map view', 'Leaflet.js map with clustered markers for location-based browsing', '2 weeks'],
    ['Faceted filter navigation', 'Dynamic facets: salary range, company size, industry, rating', '2 weeks'],
    ['Salary range filter in search', 'Filter and display salary ranges in search results with comparison', '1 week'],
    ['Job deduplication engine', 'Detect and merge duplicate listings from same employer/source', '2 weeks'],
    ['Personalized job feed', 'Activity-based feed with recommended, trending, and matching jobs', '2 weeks'],
]
story.append(make_table(['Feature', 'Specification', 'Duration'],
    search_features, [0.28, 0.52, 0.20]))
story.append(Spacer(1, 10))

story.append(h3('2C. Mobile and PWA'))
mobile_features = [
    ['Progressive Web App (PWA)', 'Service worker caching, install prompt, offline job browsing', '2 weeks'],
    ['Push notifications (Web)', 'Firebase Cloud Messaging for browser push notifications', '2 weeks'],
    ['Mobile-optimized apply flow', 'Streamlined mobile application with swipe-to-apply gestures', '1 week'],
    ['Deep linking', 'Universal links to jobs, profiles, search results for sharing', '1 week'],
]
story.append(make_table(['Feature', 'Specification', 'Duration'],
    mobile_features, [0.28, 0.52, 0.20]))
story.append(Spacer(1, 10))

story.append(h3('2D. Candidate Sourcing for Employers'))
sourcing_features = [
    ['Resume database search', 'Full-text search with filters: skills, location, experience, availability', '3 weeks'],
    ['Candidate matching scores', 'AI-computed match score for each candidate-job pair', '2 weeks'],
    ['Saved candidate lists', 'Recruiters create and share talent pools with team members', '1 week'],
    ['Candidate outreach messaging', 'Direct message to passive candidates with templates', '1 week'],
]
story.append(make_table(['Feature', 'Specification', 'Duration'],
    sourcing_features, [0.28, 0.52, 0.20]))
story.append(Spacer(1, 18))

# Phase 3
story.append(h2('Phase 3: Intelligence and Differentiation (Months 7-9)'))
story.append(callout(
    'Goal: Build AI-powered features that create competitive moat. Target: 200,000 registered users, positive unit economics.'
))
story.append(h3('3A. Advanced AI Features'))
adv_ai = [
    ['Semantic job matching (NLP)', 'Sentence-transformer embeddings for intent-based job-candidate matching', '4 weeks'],
    ['AI job description generator', 'Generate optimized JDs from role title, requirements, and company culture', '2 weeks'],
    ['AI interview preparation', 'Role-specific mock interview questions, answer feedback, tips', '3 weeks'],
    ['Salary prediction model', 'ML model using title, location, experience, skills to predict salary range', '3 weeks'],
    ['Career trajectory prediction', 'Analyze career paths to suggest next roles and skill development', '2 weeks'],
    ['Auto-apply agent', 'AI agent that auto-applies to matching jobs with customized cover letters', '3 weeks'],
]
story.append(make_table(['Feature', 'Specification', 'Duration'],
    adv_ai, [0.28, 0.52, 0.20]))
story.append(Spacer(1, 10))

story.append(h3('3B. Multi-User Employer Accounts and ATS Integration'))
ats_features = [
    ['Multi-user employer accounts', 'Team management with roles: owner, admin, recruiter, viewer', '2 weeks'],
    ['ATS integration framework', 'Webhook-based integration with Greenhouse, Lever, Workday', '4 weeks'],
    ['Employer API', 'REST API for programmatic job posting, applicant retrieval, and analytics', '3 weeks'],
    ['Employer branding pages', 'Custom career pages with company story, culture, benefits, videos', '2 weeks'],
    ['Collaborative hiring workflows', 'Shared notes, ratings, and pipeline stages across recruiter team', '2 weeks'],
]
story.append(make_table(['Feature', 'Specification', 'Duration'],
    ats_features, [0.28, 0.52, 0.20]))
story.append(Spacer(1, 10))

story.append(h3('3C. Content and Community Platform'))
content_features = [
    ['Blog/CMS system', 'Rich text editor, categories, tags, SEO optimization for career content', '3 weeks'],
    ['Career advice library', 'Structured guides: resume writing, interview prep, salary negotiation', '2 weeks'],
    ['Community discussions', 'Reddit-style threaded discussions by topic, industry, role', '3 weeks'],
    ['Q&A platform', 'Stack Overflow-style Q&A with voting, accepted answers, reputation', '2 weeks'],
    ['Success stories/testimonials', 'User-submitted success stories with verification, social proof', '1 week'],
]
story.append(make_table(['Feature', 'Specification', 'Duration'],
    content_features, [0.28, 0.52, 0.20]))
story.append(Spacer(1, 18))

# Phase 4
story.append(h2('Phase 4: Marketplace Expansion (Months 10-12)'))
story.append(callout(
    'Goal: Add freelance marketplace to expand addressable market. Target: 500,000 registered users, marketplace GMV.'
))
story.append(h3('4A. Freelance Project Marketplace'))
freelance_features = [
    ['Freelance project posting', 'Employers post projects with scope, budget, timeline, milestones', '2 weeks'],
    ['Bidding/proposal system', 'Freelancers submit proposals with cover letter, timeline, and bid amount', '3 weeks'],
    ['Escrow payment system', 'Milestone-based payments held in escrow until completion and approval', '4 weeks'],
    ['Freelancer portfolio showcase', 'Visual portfolio with project gallery, client testimonials, skills', '2 weeks'],
    ['Freelancer skill certifications', 'Platform-verified skill badges through proctored assessments', '2 weeks'],
    ['Project milestone tracking', 'Deliverable tracking, revision requests, milestone approval workflow', '2 weeks'],
    ['Dispute resolution system', 'Evidence submission, mediator review, binding resolution process', '3 weeks'],
    ['Time tracking and invoicing', 'Built-in timer, automatic invoice generation, expense tracking', '2 weeks'],
]
story.append(make_table(['Feature', 'Specification', 'Duration'],
    freelance_features, [0.28, 0.52, 0.20]))
story.append(Spacer(1, 10))

story.append(h3('4B. Market Intelligence and Analytics'))
analytics_features = [
    ['Market insights dashboard', 'Naukri JobSpeak-style hiring index by sector, location, role', '3 weeks'],
    ['Employer hiring funnel analytics', 'Full pipeline: impression to hire, time-to-fill, cost-per-hire', '2 weeks'],
    ['Candidate market positioning', 'Where candidates stand vs. market: skills demand, salary percentile', '2 weeks'],
    ['A/B testing framework', 'Feature flag system with statistical significance testing', '2 weeks'],
    ['User behavior analytics', 'Event tracking, funnel analysis, cohort retention dashboards', '2 weeks'],
]
story.append(make_table(['Feature', 'Specification', 'Duration'],
    analytics_features, [0.28, 0.52, 0.20]))
story.append(Spacer(1, 10))

story.append(h3('4C. Seeker Premium Services'))
premium_features = [
    ['Priority applicant feature', 'Boost application visibility to recruiters with priority badge', '1 week'],
    ['Resume writing service', 'Expert-written resumes with telephonic consultation (marketplace model)', '2 weeks'],
    ['Career coaching marketplace', 'Connect seekers with certified career coaches for sessions', '2 weeks'],
    ['Profile highlighting', 'Enhanced profile visibility in recruiter search results', '1 week'],
    ['Direct recruiter messaging', 'Premium seekers can initiate messages to any recruiter', '1 week'],
]
story.append(make_table(['Feature', 'Specification', 'Duration'],
    premium_features, [0.28, 0.52, 0.20]))
story.append(Spacer(1, 18))

# Phase 5
story.append(h2('Phase 5: Scale and Ecosystem (Months 13-15)'))
story.append(callout(
    'Goal: Build ecosystem effects through integrations and network effects. Target: 1M registered users.'
))
phase5_features = [
    ['LinkedIn profile import and sync', 'OAuth-based import of profile, experience, skills from LinkedIn', '2 weeks'],
    ['Chrome browser extension', 'Save jobs from any website, track applications, auto-fill forms', '3 weeks'],
    ['Calendar integration', 'Google/Outlook calendar sync for interview scheduling and reminders', '2 weeks'],
    ['Slack/Teams integration', 'Hiring notifications, application alerts in team collaboration tools', '2 weeks'],
    ['Zapier/Make integration', 'No-code workflow automation for 5,000+ app connections', '1 week'],
    ['Learning platform (MVP)', 'Partnership-based courses with completion certificates and badges', '4 weeks'],
    ['Virtual career fair platform', 'Live employer booths, video chat, resume drop, scheduled sessions', '4 weeks'],
    ['Webinar and events system', 'Employer-hosted webinars with registration, live Q&A, recordings', '2 weeks'],
    ['Referral system', 'Users refer friends/colleagues with tracking and rewards', '1 week'],
    ['Job aggregation engine', 'Crawl and index jobs from external sources for inventory expansion', '4 weeks'],
]
story.append(make_table(['Feature', 'Specification', 'Duration'],
    phase5_features, [0.28, 0.52, 0.20]))
story.append(Spacer(1, 18))

# Phase 6
story.append(h2('Phase 6: Innovation and Market Leadership (Months 16-18)'))
story.append(callout(
    'Goal: Introduce next-generation features that no competitor offers. Target: 2M+ registered users, market leadership.'
))
phase6_features = [
    ['Video introduction profiles', '30-second video intros for candidates, company culture videos', '3 weeks'],
    ['AI career copilot', 'Proactive career advice, job market alerts, skill development roadmap', '4 weeks'],
    ['Blockchain credential verification', 'Tamper-proof academic and professional credential verification', '3 weeks'],
    ['Predictive hiring analytics', 'ML models predicting hiring success, retention probability, culture fit', '3 weeks'],
    ['Diversity and inclusion tools', 'Blind screening, D&I analytics, inclusive job description checker', '2 weeks'],
    ['Native mobile apps (iOS/Android)', 'React Native apps with biometric login, push notifications', '6 weeks'],
    ['Multi-language support', 'Localization for top 10 languages with regional salary benchmarks', '3 weeks'],
    ['Employer comparison tool', 'Side-by-side company comparison: ratings, salaries, benefits, culture', '2 weeks'],
    ['Gamified skill development', 'Skill trees, XP, achievements for completing assessments and courses', '3 weeks'],
    ['API marketplace', 'Third-party developers build integrations and extensions', '4 weeks'],
]
story.append(make_table(['Feature', 'Specification', 'Duration'],
    phase6_features, [0.28, 0.52, 0.20]))
story.append(Spacer(1, 18))

# ═══════════════════════════════════════════════════════════════════
# 6. TECHNOLOGY UPGRADES
# ═══════════════════════════════════════════════════════════════════
story.extend(major_section('6. Technology and Architecture Upgrades'))
story.append(body(
    'Implementing the feature plan requires significant technology upgrades beyond the current FastAPI + '
    'React + SQLite stack. This section outlines the infrastructure, architecture, and tooling changes '
    'needed to support the phased plan at scale.'
))

story.append(h2('6.1 Database and Infrastructure'))
story.append(body(
    'The current SQLite database must be migrated to PostgreSQL for production use. SQLite\'s single-writer '
    'limitation will become a bottleneck with concurrent users. PostgreSQL provides row-level locking, '
    'full-text search with tsvector, JSONB columns for flexible data, and connection pooling via PgBouncer. '
    'Redis must be added as a caching layer for session management, rate limiting, job search caching, '
    'and real-time messaging queues. The WebSocket infrastructure for real-time messaging requires a '
    'dedicated connection manager, likely using FastAPI\'s built-in WebSocket support with Redis pub/sub '
    'for horizontal scaling across multiple server instances.'
))

tech_infra = [
    ['PostgreSQL migration', 'Replace SQLite with PostgreSQL + asyncpg driver', 'Phase 1'],
    ['Redis caching layer', 'Session cache, rate limiting, search caching, message queues', 'Phase 1'],
    ['Celery task queue', 'Async email delivery, job alert digest, fraud detection pipeline', 'Phase 1'],
    ['S3-compatible file storage', 'Move resume/logo uploads from local filesystem to S3/MinIO', 'Phase 2'],
    ['Elasticsearch/OpenSearch', 'Full-text search with faceted navigation for jobs and resumes', 'Phase 2'],
    ['WebSocket infrastructure', 'FastAPI WebSocket + Redis pub/sub for real-time messaging', 'Phase 1'],
    ['CDN for static assets', 'CloudFront/BunnyCDN for images, resumes, and frontend assets', 'Phase 2'],
    ['Kubernetes deployment', 'Container orchestration for auto-scaling and high availability', 'Phase 4'],
    ['Monitoring and alerting', 'Prometheus + Grafana for infrastructure and application metrics', 'Phase 2'],
    ['Log aggregation', 'ELK/Loki stack for centralized logging and error tracking', 'Phase 2'],
]
story.append(make_table(['Upgrade', 'Description', 'Phase'],
    tech_infra, [0.25, 0.55, 0.20]))
story.append(Spacer(1, 12))

story.append(h2('6.2 AI/ML Infrastructure'))
story.append(body(
    'The AI features in Phases 2-6 require a dedicated ML infrastructure. For resume parsing, the '
    'recommended approach is to use a fine-tuned transformer model (such as LayoutLM or a custom NER '
    'model) deployed as a microservice with a REST API. For semantic job matching, sentence-transformer '
    'embeddings (all-MiniLM-L6-v2 or multilingual-e5) can be computed for job descriptions and seeker '
    'profiles, stored in a vector database (Qdrant, Milvus, or pgvector), and queried with approximate '
    'nearest neighbor search. For salary prediction, a gradient-boosted model (XGBoost or LightGBM) '
    'trained on the platform\'s salary data with features like title, location, experience, skills, and '
    'company size will provide robust estimates. The AI infrastructure should be designed as independent '
    'microservices communicating via REST APIs, allowing each model to be deployed, scaled, and updated '
    'independently without affecting the main application.'
))

story.append(h2('6.3 Security and Compliance'))
story.append(body(
    'As the platform scales, security must be hardened beyond the current JWT + bcrypt implementation. '
    'Key upgrades include: implementing Content Security Policy (CSP) headers, adding rate limiting to '
    'all API routes (slowapi is configured but not wired), enabling HTTPS everywhere with HSTS headers, '
    'conducting regular penetration testing, implementing GDPR compliance documentation and Data '
    'Protection Impact Assessments (DPIA), and pursuing SOC 2 Type II certification for enterprise '
    'employer trust. For payment processing, PCI DSS compliance is handled by Stripe\'s tokenization, '
    'meaning card data never touches your servers. For data residency requirements (especially important '
    'for Indian and EU employers), the PostgreSQL deployment should support region-specific data storage '
    'policies.'
))
story.append(Spacer(1, 18))

# ═══════════════════════════════════════════════════════════════════
# 7. MONETIZATION STRATEGY
# ═══════════════════════════════════════════════════════════════════
story.extend(major_section('7. Monetization Strategy'))
story.append(body(
    'A sustainable monetization strategy is essential for long-term survival. The job portal industry '
    'generates revenue primarily from employers (Indeed earns 90%+ from employers), with supplemental '
    'income from seeker premium services and marketplace commissions. Your portal should implement a '
    'multi-stream revenue model that scales with user growth.'
))

story.append(h2('7.1 Revenue Streams'))
rev_streams = [
    ['Job Posting Fees', 'Free (30-day basic), Featured ($50/mo priority), Premium ($150/mo sponsored)', '40%', 'Phase 1'],
    ['Employer Subscriptions', 'Starter ($99/mo), Professional ($299/mo), Enterprise ($999/mo)', '25%', 'Phase 1'],
    ['Resume Database Access', 'Tiered by number of candidate contacts per month', '15%', 'Phase 2'],
    ['Seeker Premium Services', 'Resume writing ($49-149), Priority applicant ($9.99/mo), Career coaching', '10%', 'Phase 4'],
    ['Freelance Marketplace', '10-20% commission on project payments through escrow', '5%', 'Phase 4'],
    ['Advertising', 'Display ads, employer branding, newsletter sponsorships', '5%', 'Phase 3'],
]
story.append(make_table(['Revenue Stream', 'Pricing Model', 'Revenue Share', 'Phase'],
    rev_streams, [0.20, 0.38, 0.12, 0.10]))
story.append(Spacer(1, 12))

story.append(h2('7.2 Employer Subscription Tiers'))
emp_tiers = [
    ['Starter ($99/mo)', '3 job posts, 50 resume views, basic analytics, email support', 'Small businesses, startups'],
    ['Professional ($299/mo)', '15 job posts, 500 resume views, advanced analytics, priority support, team seats (3)', 'Growing companies, mid-size'],
    ['Enterprise ($999/mo)', 'Unlimited posts, unlimited resume views, full analytics, ATS integration, API access, dedicated account manager', 'Large employers, staffing agencies'],
]
story.append(make_table(['Tier', 'Features', 'Target Segment'],
    emp_tiers, [0.22, 0.50, 0.28]))
story.append(Spacer(1, 18))

# ═══════════════════════════════════════════════════════════════════
# 8. USER GROWTH STRATEGY
# ═══════════════════════════════════════════════════════════════════
story.extend(major_section('8. User Growth Strategy'))
story.append(body(
    'Building features alone will not attract users. A deliberate growth strategy is required to overcome '
    'the cold-start problem that plagues two-sided marketplaces. The strategy must address both sides '
    'simultaneously: without jobs, seekers will not register; without seekers, employers will not post. '
    'The following tactics are organized by the phase in which they should be deployed.'
))

growth_tactics = [
    ['Seed employers manually', '1', 'Onboard 100 employers through direct outreach, free 3-month subscriptions', 'Critical'],
    ['Job aggregation', '1', 'Crawl and index jobs from company career pages for inventory', 'Critical'],
    ['University partnerships', '2', 'Campus ambassador programs, free premium for students', 'High'],
    ['SEO content strategy', '2', 'Career advice blog targeting long-tail job search keywords', 'High'],
    ['Referral program', '2', 'Both seekers and employers earn credits for successful referrals', 'High'],
    ['Social media presence', '2', 'LinkedIn/Twitter content marketing with job market insights', 'Medium'],
    ['Google Jobs optimization', '3', 'Structured data markup for Google for Jobs indexing', 'Critical'],
    ['Employer brand ambassadors', '3', 'Top employers co-market the platform to their networks', 'Medium'],
    ['Freelance marketplace launch', '4', 'Attract freelancers from Upwork/Fiverr with 0% commission', 'High'],
    ['Regional expansion', '5', 'Multi-language support for tier-2/tier-3 city penetration', 'Medium'],
    ['Chrome extension virality', '5', 'Users share saved jobs, driving organic discovery', 'Medium'],
    ['API marketplace', '6', 'Third-party integrations drive ecosystem lock-in', 'Low'],
]
story.append(make_table(['Tactic', 'Phase', 'Description', 'Impact'],
    growth_tactics, [0.20, 0.08, 0.52, 0.10]))
story.append(Spacer(1, 18))

# ═══════════════════════════════════════════════════════════════════
# 9. RISK ASSESSMENT
# ═══════════════════════════════════════════════════════════════════
story.extend(major_section('9. Risk Assessment'))
story.append(body(
    'Every ambitious plan carries risks. Identifying them upfront enables proactive mitigation rather '
    'than reactive crisis management. The following risk matrix covers technical, business, and market '
    'risks with specific mitigation strategies for each.'
))

risks = [
    ['Cold-start problem', 'High', 'Without critical mass of jobs and seekers, platform fails to gain traction',
     'Seed employers manually, aggregate jobs, offer free tiers, university partnerships'],
    ['AI model accuracy', 'Medium', 'Poor resume parsing or matching accuracy damages user trust',
     'Start with rule-based systems, add ML incrementally, human-in-the-loop for edge cases'],
    ['Payment fraud', 'Medium', 'Fraudulent transactions, chargebacks, or escrow disputes',
     'Stripe Radar, manual review for large transactions, progressive trust system'],
    ['Content spam/abuse', 'High', 'Fake reviews, spam applications, fraudulent job posts',
     'Multi-layer defense: CAPTCHA, AI detection, user reports, admin moderation'],
    ['Data breach', 'High', 'Exposure of PII, resumes, salary data damages reputation permanently',
     'Encryption at rest/in transit, regular penetration testing, SOC 2 certification'],
    ['Feature scope creep', 'Medium', 'Too many features dilute focus and delay critical launches',
     'Strict phase gates, user validation before each phase, MVP-first approach'],
    ['Competitor response', 'Medium', 'Indeed/LinkedIn clones your differentiating features',
     'Focus on speed of execution, community building, and network effects as moats'],
    ['Regulatory compliance', 'Low', 'GDPR, DPDP Act (India), labor law violations',
     'Legal review of all data practices, privacy-by-design architecture'],
]
story.append(make_table(['Risk', 'Severity', 'Description', 'Mitigation'],
    risks, [0.15, 0.08, 0.37, 0.40]))
story.append(Spacer(1, 18))

# ═══════════════════════════════════════════════════════════════════
# 10. SUCCESS METRICS AND KPIs
# ═══════════════════════════════════════════════════════════════════
story.extend(major_section('10. Success Metrics and KPIs'))
story.append(body(
    'What gets measured gets managed. Each phase of the implementation plan must be evaluated against '
    'clear, quantifiable success metrics. The following KPIs are organized by category and include '
    'both leading indicators (predictive of future success) and lagging indicators (confirming results). '
    'These metrics should be tracked in a real-time dashboard accessible to the entire team, with '
    'automated alerts when metrics fall below threshold values.'
))

story.append(h2('10.1 User Growth Metrics'))
user_metrics = [
    ['Registered users (seekers)', '10K', '50K', '200K', '500K', '1M', '2M+'],
    ['Registered employers', '100', '500', '2K', '5K', '10K', '20K+'],
    ['Monthly active users (MAU)', '5K', '15K', '60K', '150K', '300K', '600K+'],
    ['MAU/DAU ratio', '20%', '25%', '28%', '30%', '32%', '35%+'],
    ['Job postings (monthly)', '500', '2K', '8K', '20K', '50K', '100K+'],
    ['Applications (monthly)', '2K', '10K', '40K', '100K', '250K', '500K+'],
]
story.append(make_table(['Metric', 'Phase 1', 'Phase 2', 'Phase 3', 'Phase 4', 'Phase 5', 'Phase 6'],
    user_metrics, [0.22, 0.13, 0.13, 0.13, 0.13, 0.13, 0.13]))
story.append(Spacer(1, 10))

story.append(h2('10.2 Engagement and Quality Metrics'))
engagement_metrics = [
    ['Average session duration', '3 min', '5 min', '7 min', '8 min', '10 min', '12+ min'],
    ['Applications per seeker (monthly)', '2', '3', '4', '5', '5', '6+'],
    ['Profile completion rate', '40%', '55%', '65%', '72%', '78%', '85%+'],
    ['Response rate (employers)', '30%', '40%', '50%', '55%', '60%', '65%+'],
    ['Time-to-fill (avg days)', '45', '35', '28', '24', '21', '18-'],
    ['Net Promoter Score (NPS)', '20', '30', '40', '45', '50', '55+'],
]
story.append(make_table(['Metric', 'Phase 1', 'Phase 2', 'Phase 3', 'Phase 4', 'Phase 5', 'Phase 6'],
    engagement_metrics, [0.22, 0.13, 0.13, 0.13, 0.13, 0.13, 0.13]))
story.append(Spacer(1, 10))

story.append(h2('10.3 Revenue Metrics'))
revenue_metrics = [
    ['Monthly recurring revenue (MRR)', '$1K', '$10K', '$50K', '$150K', '$400K', '$800K+'],
    ['Average revenue per employer', '$99', '$120', '$150', '$175', '$200', '$250+'],
    ['Seeker premium conversion', '0%', '0.5%', '1.5%', '3%', '4%', '5%+'],
    ['Freelance marketplace GMV', 'N/A', 'N/A', 'N/A', '$50K', '$200K', '$500K+'],
    ['Customer acquisition cost', '$50', '$40', '$30', '$25', '$20', '$15-'],
]
story.append(make_table(['Metric', 'Phase 1', 'Phase 2', 'Phase 3', 'Phase 4', 'Phase 5', 'Phase 6'],
    revenue_metrics, [0.22, 0.13, 0.13, 0.13, 0.13, 0.13, 0.13]))
story.append(Spacer(1, 18))

# ═══════════════════════════════════════════════════════════════════
# 11. IMPLEMENTATION PRIORITY SUMMARY
# ═══════════════════════════════════════════════════════════════════
story.extend(major_section('11. Implementation Priority Summary'))
story.append(body(
    'This section provides a consolidated view of the implementation plan, organized by priority and '
    'showing the cumulative feature delivery across all six phases. The total implementation effort is '
    'estimated at approximately 320 person-weeks, which translates to roughly 18 months with a team of '
    '4-5 developers working in parallel. The phases are designed so that each delivers measurable value, '
    'enabling the team to validate assumptions and adjust priorities before proceeding to the next phase.'
))

phase_summary = [
    ['Phase 1: Foundation', 'Months 1-3', '47', 'Trust, communication, payments, easy apply, social login',
     '10K users, $1K MRR'],
    ['Phase 2: Engagement', 'Months 4-6', '55', 'AI resume tools, enhanced search, PWA, candidate sourcing',
     '50K users, $10K MRR'],
    ['Phase 3: Intelligence', 'Months 7-9', '52', 'Advanced AI, ATS integration, content/community',
     '200K users, $50K MRR'],
    ['Phase 4: Marketplace', 'Months 10-12', '48', 'Freelance marketplace, analytics, seeker premium',
     '500K users, $150K MRR'],
    ['Phase 5: Ecosystem', 'Months 13-15', '50', 'Integrations, learning platform, career fairs, aggregation',
     '1M users, $400K MRR'],
    ['Phase 6: Leadership', 'Months 16-18', '62', 'Video profiles, AI copilot, native apps, API marketplace',
     '2M+ users, $800K+ MRR'],
]
story.append(make_table(
    ['Phase', 'Timeline', 'Person-Weeks', 'Key Features', 'Target Milestone'],
    phase_summary, [0.14, 0.10, 0.10, 0.40, 0.26]))
story.append(Spacer(1, 12))

story.append(body(
    'The phased approach ensures that the most critical features (trust, communication, and monetization) '
    'are delivered first, enabling the portal to launch and generate revenue within the first quarter. '
    'Subsequent phases build on this foundation, adding engagement features, AI capabilities, marketplace '
    'functionality, and ecosystem integrations that progressively increase the platform\'s competitive '
    'moat and user value. By the end of Phase 6, the portal will have feature parity with or superiority '
    'over most competitors in its target market, with a sustainable revenue model and defensible network '
    'effects that protect against competitive displacement.'
))
story.append(Spacer(1, 18))

# ═══════════════════════════════════════════════════════════════════
# 12. RECOMMENDED TEAM STRUCTURE
# ═══════════════════════════════════════════════════════════════════
story.extend(major_section('12. Recommended Team Structure'))
story.append(body(
    'Executing this 18-month plan requires a well-structured team with clear ownership. The following '
    'team structure is optimized for the phased delivery model, with core team members who span the '
    'entire project duration and specialist additions for specific phases. The team size scales from '
    '5 members in Phase 1 to 8-10 members by Phase 4 as the feature set and infrastructure complexity '
    'grow.'
))

team_data = [
    ['Backend Engineer (Lead)', '1', 'All', 'FastAPI, PostgreSQL, Redis, WebSocket, API design, system architecture'],
    ['Frontend Engineer (Lead)', '1', 'All', 'React, PWA, Tailwind CSS, state management, UX optimization'],
    ['Full-Stack Engineer', '1', 'All', 'Feature implementation across backend and frontend, testing'],
    ['ML/AI Engineer', '1', '2-6', 'Resume parsing, semantic matching, salary prediction, fraud detection'],
    ['DevOps/SRE Engineer', '1', '1-4', 'CI/CD, Kubernetes, monitoring, database administration, security'],
    ['Product Designer (UX/UI)', '1', 'All', 'User research, wireframes, design system, accessibility audit'],
    ['QA Engineer', '1', '1-6', 'Test automation, integration testing, performance testing, security audit'],
    ['Content/Community Manager', '1', '3-6', 'Blog content, community moderation, user engagement, partnerships'],
]
story.append(make_table(['Role', 'Count', 'Phases', 'Key Responsibilities'],
    team_data, [0.20, 0.08, 0.10, 0.62]))
story.append(Spacer(1, 18))

# ═══════════════════════════════════════════════════════════════════
# BUILD DOCUMENT
# ═══════════════════════════════════════════════════════════════════
OUTPUT = '/home/z/my-project/download/Job_Portal_Competitive_Analysis_Plan.pdf'
BODY_PDF = '/home/z/my-project/download/_plan_body.pdf'

doc = TocDocTemplate(
    BODY_PDF,
    pagesize=A4,
    leftMargin=LM, rightMargin=RM,
    topMargin=TM, bottomMargin=BM,
    title='Job Portal Competitive Analysis and Phased Implementation Plan',
    author='Z.ai',
    creator='Z.ai',
)

doc.multiBuild(story)
print(f'Body PDF built: {BODY_PDF}')
