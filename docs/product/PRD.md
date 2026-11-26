# EXTROLY — Product Requirements Document (PRD)

> **Tagline:** *Create your own circle.*  
> **Document Path:** `docs/product/PRD.md`  
> **Status:** Draft v1.0 — Ready for Founder Review & Stage-Gate Sign-off  
> **Stage:** Product Planning Only (Pre-TRD, Pre-App Flow, Pre-Schema)  
> **Initial Launch Market:** Pune, India  
> **Prepared On:** November 26, 2026

---

## Table of Contents

1. [Document Overview](#1-document-overview)
2. [Executive Summary](#2-executive-summary)
3. [Product Vision](#3-product-vision)
4. [Mission](#4-mission)
5. [Problem Statement](#5-problem-statement)
6. [Proposed Solution](#6-proposed-solution)
7. [Target Audience](#7-target-audience)
8. [User Personas](#8-user-personas)
9. [User Pain Points](#9-user-pain-points)
10. [Product Goals](#10-product-goals)
11. [Non-Goals](#11-non-goals)
12. [Product Principles](#12-product-principles)
13. [Feature / Module Overview](#13-feature--module-overview)
14. [Detailed MVP Requirements](#14-detailed-mvp-requirements)
15. [User Stories](#15-user-stories)
16. [Acceptance Criteria](#16-acceptance-criteria)
17. [Activity Lifecycle](#17-activity-lifecycle)
18. [Map Product Requirements](#18-map-product-requirements)
19. [Location Privacy Rules](#19-location-privacy-rules)
20. [Social Discovery Requirements](#20-social-discovery-requirements)
21. [Navigation Requirements](#21-navigation-requirements)
22. [Safety and Trust Requirements](#22-safety-and-trust-requirements)
23. [Business Model](#23-business-model)
24. [MVP vs Phase 2 vs Phase 3 (and Future Ideas)](#24-mvp-vs-phase-2-vs-phase-3-and-future-ideas)
25. [KPIs and Success Metrics](#25-kpis-and-success-metrics)
26. [Risks and Constraints](#26-risks-and-constraints)
27. [Open Questions Requiring Founder Decisions](#27-open-questions-requiring-founder-decisions)
28. [Glossary](#28-glossary)

---

## 1. Document Overview

### 1.1 Purpose & Scope
This Product Requirements Document (PRD) defines the product strategy, user experience, functional scope, product rules, safety baseline, phased roadmap, and success metrics for **EXTROLY**—a consumer mobile social activity and real-world friendship platform launching first in **Pune, India**.

This document serves as the single source of truth for founders, product, design, and engineering before initiating the Technical Requirements Document (TRD), App Flow, UI/UX Design Brief, Backend Schema, and Implementation Plan.

### 1.2 Planning Constraints
- **Greenfield Development:** EXTROLY is being built completely from scratch by a small startup engineering team.
- **Ruthless Scope Discipline:** Only essential, safe, high-leverage capabilities belong in the initial MVP launch; growth, monetization, and complex real-time/AI features are staged into Phase 2, Phase 3, and Future Ideas.
- **Reference Input:** Visual design references are stored locally in [`docs/design/stitch_application_ui_redesign/`](../design/stitch_application_ui_redesign/extroly_design_system.md) and indexed in [`docs/design/README.md`](../design/README.md) (`extroly_design_system.md` and 315 HTML screen concepts extracted from `stitch_application_ui_redesign (1).zip`). These define visual inspiration and broad product ambition, **not** confirmed MVP scope or functional implementation.

### 1.3 Document Conventions
- **MUST / SHALL:** Mandatory behavior required for the specified phase.
- **SHOULD:** Strongly recommended behavior unless overridden by a founder decision.
- **DEFERRED (Phase 2 / Phase 3 / Future):** Intentionally excluded from MVP to protect launch velocity, safety, and quality.
- **[FOUNDER DECISION REQUIRED]:** Policy, legal, or strategic choice explicitly surfaced in [Section 27](#27-open-questions-requiring-founder-decisions).

---

## 2. Executive Summary

Young adults in rapidly growing Indian urban hubs like Pune—especially college students, Gen Z graduates, and early-career professionals relocating for work or study—increasingly struggle to form genuine offline friendships. Existing digital options fall into three broken buckets: dating apps that bring romantic pressure and gender skew, legacy event/ticketing platforms built for large commercial shows rather than casual peer plans, and fragmented WhatsApp/Instagram groups that are hard to discover and awkward for newcomers to break into.

**EXTROLY** solves this by putting **shared real-world activities first**. Users discover nearby low-pressure plans (such as a Saturday 6:30 AM breathwork session in Koregaon Park, weekday badminton doubles in Deccan Gymkhana, or coffee and urban sketching in Baner), visually browse neighborhood activity density on the **EXTROLY Map**, coordinate safely in an activity group chat, meet in verified public spaces, and turn repeat co-participants into lasting real-world connections and communities.

To maximize launch velocity for a small team while safeguarding user trust under India's **Digital Personal Data Protection (DPDP) Act, 2023**, the **MVP** focuses strictly on the core offline-meetup loop:
1. Trust-first onboarding and email-verified authentication (18+ baseline recommended).
2. Lean interest/neighborhood profile setup with progressive completion.
3. Activity discovery via rule-based Home feed, filtered Explore list, and an **MVP Activity Map** (public activity pins only; no personal live-location tracking).
4. Complete free/informational-cost Activity Creation, Joining (Open or Approval-required), Activity Group Chat, and Lifecycle completion.
5. Post-activity friendship building (view co-participants, send connection requests, 1:1 chat with connections) and lean Pune community discovery.
6. An India-first Safety & Trust foundation (public-venue enforcement, block/report controls, Meet Safely checklist, Pune emergency helplines, and moderation queues).

Advanced social growth features—including **Spontaneous "I'm Free" Live Availability**, self-serve Community Posts/Chats, global People Search, and Waitlists—are staged for **Phase 2**, while **optional trusted-friend live location sharing (Ghost Mode)**, **paid hosted experiences**, and **organizer analytics/payouts** are staged for **Phase 3**. Monetization is intentionally excluded from MVP to optimize for liquidity, attendance reliability, and repeat real-world participation.

---

## 3. Product Vision

> **To become the most trusted real-world social discovery platform where anyone new to a city, campus, or phase of life can effortlessly step outside, share meaningful experiences, and build a genuine local circle without the pressure of dating or the noise of traditional social feeds.**

Within 3–5 years, EXTROLY aims to turn urban neighborhoods across India (and eventually global cities) from isolating transit zones into walkable, participatory communities—where finding four people for a Sunday morning trek or a Tuesday evening board game takes minutes, feels socially safe, and reliably produces friendships that outlive the app.

---

## 4. Mission

Help people turn online curiosity into safe, low-pressure, repeated real-world participation—starting neighborhood by neighborhood in Pune—by giving users clear activity context, privacy-preserving local map discovery, and built-in accountability from RSVP to check-in.

---

## 5. Problem Statement

Despite hyper-connectivity online, urban Gen Z and young professionals experience acute "social friction" when trying to build offline friendships:

1. **The "Want to Go, Nobody to Go With" Gap:** People want to play badminton, visit a specialty cafe, join a morning run, or attend a Sunday heritage walk, yet stay home because their existing friends have mismatched schedules or interests.
2. **Relocation Isolation in Cities like Pune:** Pune draws hundreds of thousands of students (Fergusson College/FC Road, Symbiosis/Viman Nagar, MIT/Kothrud, COEP/Shivajinagar) and IT/startup professionals (Hinjewadi, Baner, Kharadi, Magarpatta) every year. Once outside college orientation or workplace onboarding, structured ways to meet peers vanish.
3. **Dating-App Contamination:** Platforms marketed for "making friends" that rely on profile swiping (1:1 photo judgment) recreate dating anxiety, unsolicited romantic advances, and uncomfortable social dynamics—especially deterring women in India.
4. **High Social Friction of Existing Groups:** Discovering local hobby clubs relies on word-of-mouth, chaotic WhatsApp forwarding, or dormant Facebook Groups where strangers rarely convert into actual in-person plans.
5. **High Safety & No-Show Anxiety:** Meeting strangers offline triggers legitimate worries around personal safety (private addresses, unvetted hosts), flaky RSVPs (10 click "Going," 2 show up), and lack of clear venue/expectations before committing.

---

## 6. Proposed Solution

EXTROLY replaces profile-first swiping and passive social feeds with an **Activity-First Social Graph**:

1. **Concrete Plans Over Abstract Chat:** Every interaction starts around a specific time, public venue, participant cap, and vibe tag (e.g., *Beginner friendly*, *Alcohol-free*), eliminating the "so what should we do?" paralysis of 1:1 matching apps.
2. **Visual Neighborhood Discovery (EXTROLY Map):** Inspired by the spatial intuitiveness of map-first discovery, users see what is happening around Koregaon Park, Baner, Kothrud, or Viman Nagar right now, tonight, or this weekend—without exposing personal user locations.
3. **Structured Participation & Chat:** Hosts choose *Open to all* or *Approval required*, set participant caps (e.g., `6/10 going`), and get an automatic **Activity Group Chat** restricted to confirmed attendees so logistics happen cleanly in one place.
4. **Repeat Shared Experiences Build Real Circles:** Real friendships require repeated low-stakes exposure. EXTROLY surfaces mutual activities, encourages connecting after shared plans, and anchors recurring habits inside local **Communities**.
5. **India-First Safety Architecture:** Public-only venue rules, exact meetup pins gated until join confirmation, block/report controls, and integrated local emergency resources (`112`, `100`, `1091`, `108`) are built into the core flow—not bolted on later.

### 6.1 Competitor & Inspiration Analysis

> **Research Methodology Note:** Sourced market facts below come from live product/documentation research conducted during PRD authoring; strategic takeaways and differentiation gaps represent product strategy recommendations for EXTROLY.

| Platform | Primary Strength (Sourced) | Core Weakness / Friction (Sourced) | Strategic Lesson & EXTROLY Differentiation (Recommendation) |
| :--- | :--- | :--- | :--- |
| **Meetup** | Explicitly dedicated to offline local hobby/club gatherings with high physical-meeting intent; established trust for recurring clubs. | Organizer-paid subscription model (Standard starts at **\$29.99/month**, \$99.99/6 mo, or \$174.99/yr for up to 3 groups; Pro ~\$55–\$69/group/mo) pushes leaders away or forces ticket fees onto attendees; legacy desktop-first UX. *(Sources: Meetup, Kannect, Clubfinder, Eventship)* | **Free peer hosting** in MVP & Phase 2 eliminates organizer paywall friction; modern mobile-first UX built for casual 4–10 person Pune plans, not formal 50-person seminars. |
| **Bumble For Friends (BFF)** | Strong platonic positioning, photo verification (selfie check), profile prompts, lifestyle badges, interest groups, and a "Plans" tab to convert chats to IRL hangouts; core features free with optional premium swipes/filters. *(Sources: Bumble, Apple App Store, Google Play)* | Built around 1:1 profile swiping/matching mechanics inherited from dating; still requires matching on looks/bios before social momentum begins. *(Source: Bumble)* | EXTROLY eliminates swipe decks completely. Discovery starts with **what you want to do, where, and when**; 1:1 connections emerge naturally *after* shared activity intent or attendance. |
| **Geneva** *(acquired by Bumble)* | Clean mobile-first community hub uniting structured sub-chats, DMs, audio/video rooms, and native calendar RSVPs inside conversational flows; modern Gen Z aesthetic. *(Sources: Bumble, Geneva, CreatorStackClub, Business Insider)* | Historically relied heavily on invite links with weaker organic local discovery for newcomers; chat-centric layout buries structured info. *(Sources: Geneva, SaaSHub, CreatorStackClub)* | EXTROLY adopts clean chat + native RSVP utility while solving **hyper-local cold discovery** via the city feed and EXTROLY Map—no invite link required to find Pune plans. |
| **Snapchat Snap Map** | Spatial, intuitive map discovery; live location sharing is **off by default**, strictly opt-in, with **Ghost Mode** (3h / 24h / Until Turned Off) and granular audience allowlists/blocklists (*My Friends*, *Only These Friends*, *Friends Except*). *(Sources: Snapchat Support, Serus, 3rd-i)* | Built for existing close-friend graphs and public story entertainment—not structured plans, capacity limits, or meeting new activity partners safely. | EXTROLY adopts Snap Map's **spatial immediacy and strict default-off / Ghost Mode privacy discipline**, repurposing the map around **public Activity Pins** in MVP and deferring trusted-friend live sharing to Phase 3. |
| **Facebook Groups & Events** | Massive existing social graph, strong algorithmic local event recommendations, frictionless reach across cities. | Cluttered ad-heavy interface mixed with marketplace/video feeds; high spam, low accountability, and declining Gen Z organic usage. | EXTROLY provides a **dedicated, ad-free, high-intent space** for Pune Gen Z and young professionals with strict capacity caps and host accountability. |
| **Eventbrite** | Clear ticketing infrastructure (free events remain free; US paid tickets carry **3.7% + \$1.79 service fee + 2.9% processing fee**, absorbable or passed to buyer). *(Source: Eventbrite)* | Built for commercial concerts, conferences, and ticket buyers—not peer-to-peer casual outings, participant chatting, or recurring friend groups. *(Source: Eventbrite)* | EXTROLY is peer-first and social-first; commercial paid workshops/experiences and fee mechanics belong strictly to **Phase 3** after trust and peer density are established. |

---

## 7. Target Audience

### 7.1 Initial Geographic Beachhead: Pune, India
Pune is chosen as EXTROLY's launch city due to its dense concentration of universities, young migrant IT/design talent, walkable cafe/park neighborhoods, weekend trekking culture around the Sahyadris, and strong sports-turf/badminton ecosystem.

**Initial Seed Neighborhoods:** Koregaon Park (KP), Kalyani Nagar, Viman Nagar, Baner, Balewadi, Aundh, Kothrud, Deccan Gymkhana, Shivajinagar / FC Road, Wakad, Kharadi, and Pashan.

### 7.2 Primary Audience (Core Everyday Users)
1. **College Students (18–22):** Undergraduates and postgraduates new to Pune hostels/PGs seeking study buddies, weekend badminton, cafe hopping, photography walks, or cultural circles outside their immediate classroom.
2. **Young Professionals & Relocators (22–30):** Software engineers, designers, consultants, and analysts working hybrid/remote jobs in Pune who feel disconnected outside office hours and want sports, fitness, board games, or creative hobbies without dating-app awkwardness.
3. **Hobby & Sports Enthusiasts (18–35):** Locals with an existing friend circle whose friends don't share a niche hobby (e.g., sunrise breathwork, urban sketching, chess, pickleball, trail running, indie cinema).

### 7.3 Secondary Audience (Supply Builders & Catalysts)
1. **Peer Activity Hosts:** Proactive community-minded individuals who enjoy organizing Sunday runs, board game nights, or book discussions if given effortless scheduling and RSVP tools.
2. **Micro-Community Organizers (Phase 1.5 / Phase 2):** Existing Pune run clubs, book clubs, sketching collectives, and cycling groups currently struggling with fragmented WhatsApp/Instagram management.
3. **Independent Local Workshop & Sports Hosts (Phase 3):** Pottery teachers, yoga instructors, turf organizers, and heritage walk leaders seeking structured discovery, participant caps, and ticketing in future phases.

---

## 8. User Personas

### Persona 1: Aarav Kulkarni — The New-to-Pune Tech Relocator (Primary Participant & Emerging Host)
- **Demographics:** 24, Software Engineer moved from Nagpur to Baner, Pune 4 months ago; lives in a shared flat.
- **Goals:** Play badminton twice a week, find a board-game group on Friday nights, build a steady 5–6 person weekend circle.
- **Frustrations:** Colleagues are older or live across town in Kharadi; tired of scrolling Instagram reels alone on Saturdays; dislikes Bumble BFF because it feels like a dating profile audit.
- **EXTROLY Behavior:** Opens Explore Map on Thursday evening, filters *Sports & Turfs* + *Within 5 km*, joins a 5/6 badminton plan in Baner, chats in the activity group to split shuttle costs, and connects with two regular players afterward.

### Persona 2: Priya Deshmukh — The Safety-Conscious Creative & Student (Primary Participant & Selective Host)
- **Demographics:** 21, Final-year Design Student near FC Road / Deccan; active in sketching and specialty coffee.
- **Goals:** Discover Sunday morning sketching walks or cozy book/art meetups with respectful, vetted attendees; eventually host small 6-person cafe sketching sessions.
- **Frustrations:** Never shares her phone number on public Instagram/WhatsApp links due to spam and unsolicited DMs; avoids male-dominated open groups without clear participant visibility or host screening.
- **EXTROLY Behavior:** Chooses *Approval required* when hosting her *Coffee & Sketching* plan, inspects join requesters' shared interests and bio before approving, uses in-app Activity Chat instead of sharing WhatsApp numbers, and keeps her neighborhood set to *FC Road (approx.)*.

### Persona 3: Rohan Patil — The Neighborhood Sports & Club Catalyst (Secondary Host / Community Lead)
- **Demographics:** 27, Product Manager in Koregaon Park; informally organizes a Saturday 5K run and coffee meetup via a 180-person WhatsApp group.
- **Goals:** Stop chasing RSVPs in chaotic WhatsApp threads, prevent 30 people from showing up at a cafe table meant for 10, and welcome reliable new Pune runners without leaking members' phone numbers.
- **Frustrations:** WhatsApp caps visibility, newcomers hesitate to speak up in noisy 180-member groups, and Meetup charges high dollar-denominated organizer fees.
- **EXTROLY Behavior:** Publishes recurring Saturday morning runs capped at 12 spots, posts exact meeting gate instructions for approved attendees only, and uses reminders to reduce no-shows.

### Persona 4: Meera Joshi — The Curious Explorer Seeking Low-Pressure Socializing (Casual Participant)
- **Demographics:** 26, Marketing Specialist working remotely in Kothrud; has 2 close college friends who often travel.
- **Goals:** Try something new twice a month (pottery, birding walk in Pashan, beginner yoga) without feeling obligated to make lifelong best friends on day one.
- **Frustrations:** Feels intimidated showing up alone to established cliques; wants to know group size, skill level, and vibe upfront.
- **EXTROLY Behavior:** Browses Home feed tags (*Beginner friendly*, *Small circle 5–10*, *Free*), saves two weekend options, joins a Sunday Pashan birding walk after checking the Meet Safely tips and participant preview.

---

## 9. User Pain Points

| Pain Point Category | Specific User Pain | How EXTROLY Addresses It |
| :--- | :--- | :--- |
| **Discovery & Access** | Local hobbies exist in scattered Instagram stories and private WhatsApp groups invisible to newcomers. | Unified city feed + category filters + spatial EXTROLY Map anchored to Pune neighborhoods. |
| **Dating Ambiguity** | Platonic apps built on swiping trigger flirting, romantic expectations, and discomfort—especially for women. | Zero swipe decks, zero romantic attributes; interactions start around shared public activities and interest overlap. |
| **Privacy & Phone Leaks** | Joining a WhatsApp meetup group exposes personal mobile numbers to dozens of strangers immediately. | In-app Activity Chat & 1:1 messaging require no phone number sharing; approximate neighborhood precision only. |
| **Commitment & Flaking** | Uncapped RSVPs ("Interested" on Facebook) cause massive drop-off or awkward overcrowding at small venues. | Explicit participant caps (`4/8`), host-approval option, 24h/2h automated reminders, and lightweight leave/attendance norms. |
| **First-Time Awkwardness** | Walking up to strangers without knowing who is actually coming, skill level, or where precisely to stand. | Participant preview, comfort tags (*Beginner friendly*, *Alcohol-free*), and exact meetup point shown after confirmation. |
| **High Organizer Friction** | Hosting requires manual spreadsheets, DMs, or expensive Meetup subscriptions. | 3-step guided Activity Creation (<90 seconds), automatic group chat creation, and 100% free hosting in MVP. |

---

## 10. Product Goals

1. **Drive Real-World Participation Over Passive Browsing:** Optimize the entire product funnel toward users physically attending activities (`Activity Created -> Join Confirmed -> Actually Attended`), not endless feed scrolling.
2. **Establish High Trust & Safety in Pune from Day 1:** Ensure users—particularly women and young newcomers—feel confident joining public plans via transparent participant lists, public-venue enforcement, and responsive moderation.
3. **Seed Hyper-Local Liquidity in Target Neighborhoods:** Build reliable weekly activity supply in 4–6 core Pune clusters (KP, Baner/Aundh, Kothrud/Deccan, Viman Nagar) before expanding city-wide or to other cities.
4. **Enable Repeat Connection Formation:** Convert single-event strangers into recurring co-participants ("circles") via post-activity connection requests and mutual-activity visibility.
5. **Maintain Engineering Sustainability for a Small Team:** Ship a clean, reliable, low-defect mobile MVP without premature complexity (no custom AI pipelines, no live background GPS streaming, no payment gateway/payout compliance in v1).

---

## 11. Non-Goals

To protect focus and ship on schedule, EXTROLY explicitly **IS NOT** trying to do the following—especially in MVP:

1. **NOT a Dating or Romantic Matchmaking App:** No swipe cards, no romantic intent selectors, no gender-preference matchmaking filters, no "hot or not" photo rating.
2. **NOT a Passive Content / Short-Video Social Network:** No infinite photo/video reels feed, follower counts, or influencer vanity leaderboards.
3. **NOT an Eventbrite/BookMyShow Commercial Ticketing Marketplace (in MVP):** No payment processing, GST invoicing, escrow payouts, or refund workflows in MVP.
4. **NOT a Real-Time Friend Surveillance Map (in MVP):** No always-on background GPS tracking or live friend dots in MVP; even in Phase 3, live location is strictly opt-in, temporary, and audience-limited.
5. **NOT a Discord/WhatsApp Replacement for General Chat:** Messaging exists strictly to coordinate real-world activities and sustain connections formed through shared activities.
6. **NOT an AI-Driven Recommendation Platform (in MVP):** No ML embeddings or LLM concierge chatbots; MVP uses clean deterministic rules.
7. **NOT Multi-City at Launch:** Do not dilute supply by launching pan-India simultaneously; win Pune neighborhoods first.

---

## 12. Product Principles

1. **Activity First, Profile Second:** People bond more naturally side-by-side over an activity than face-to-face over profile bios. Every discovery and social flow centers on *what we are doing together*.
2. **Offline Safety Is Non-Negotiable:** Privacy and physical safety defaults (off-by-default location sharing, public venues only, no phone exposure, easy blocking) never get traded away for growth hacks.
3. **Low Pressure, High Clarity:** Every activity listing must answer *What, When, Where (neighborhood vs exact gate), Who, How Many, Cost, and Skill Vibe* in under 10 seconds of scanning.
4. **Warm, Local, Human Tone:** Copy and visual identity should feel like a trusted friend in Pune inviting you out—clear, welcoming, and free of corporate or dating-app jargon (consistent with `extroly_design_system.md` voice guidelines).
5. **Earned Complexity:** Features earn their place in the product only when real user density demands them. Ship the simplest mechanism that delivers safe real-world meetups, measure behavior, then expand.

---

## 13. Feature / Module Overview

### 13.1 Platform Modules Summary (Modules A–M + EXTROLY Map)

| ID | Module | Core Purpose | MVP Scope Summary | Deferred Scope (Phase 2 / 3 / Future) |
| :--- | :--- | :--- | :--- | :--- |
| **A** | **Splash & Onboarding** | Introduce EXTROLY's friendship-first, activity-led value and route to auth. | Branded Splash, Welcome, 3–4 value slides, Login/Sign-up CTAs, Terms/Privacy consent. | Localized multi-language onboarding (Marathi/Hindi), referral invite landing flows. |
| **B** | **Authentication** | Secure account creation, verification, and session lifecycle. | Email + Password registration, Email OTP verification, Login, Logout, Forgot/Reset Password, token session handling, error states. | Google Sign-In, Apple Sign-In, Phone/SMS OTP login, multi-device Active Sessions manager. |
| **C** | **Profile Setup** | Capture minimal identity, interests, neighborhood, and comfort preferences. | Lean 4-step setup (Name/DOB gate/Photo, Bio, 3+ Interests, Pune Neighborhood) + optional progressive completion (social/time prefs) & preview. No Aadhaar/PAN. | 9-step extended wizard parity, deep interest sub-tags, language preferences, verified ID badge. |
| **D** | **Home** | Personalized starting point showcasing nearby and relevant Pune plans. | Greeting + Pune neighborhood selector, Today/Upcoming highlights, rule-based "Recommended for you" & "Nearby" carousels, category quick-entry, seed Communities preview. | ML ranking, personalized spontaneous feed cards, curated seasonal collections. |
| **E** | **Explore** | Structured search, browsing, filtering, and sorting across Pune plans. | Keyword search, category chips, date filter (*Today, Tomorrow, This Weekend, Custom*), Free/Informational-cost filter, distance/soonest sort, Map/List toggle, empty/loading/error states. | Paid ticket price range sliders, advanced host-tier filters, saved searches, search suggestions history. |
| **F** | **Activities** | End-to-end creation, joining, management, chat, and completion of plans. | 3-step Create (Details/Public Venue/Cap & Rules), Preview, Publish, Edit, Cancel, Join (Open/Approval), Leave, Participant list, Auto Activity Chat, Reminders, Host completion + lightweight attendance toggle, Private post-activity feedback. | Waitlists, recurring series templates, QR/4-digit check-in codes, public host star ratings/reviews, paid bookings. |
| **G** | **Spontaneous Discovery** | Low-friction "I'm Free" / Quick Plans for last-minute meetups. | **Deferred from MVP** (replaced by *Happening Today / Tonight* filters in Explore & Home). | **Phase 2:** "I'm Free" status (mood, 1–4h expiry, neighborhood precision, audience privacy) + Quick Plans feed. |
| **H** | **People Discovery & Connections** | Turn shared activity attendees into trusted ongoing friends. | View co-participant profiles, Send/Accept/Reject Connection Request, Connections list, Remove connection, Block user, shared interests & mutual activities count. | **Phase 2:** Standalone People Search, Suggested People directory, people filters, mutual friend graphs. |
| **I** | **Messaging** | Coordinate logistics safely without exposing phone numbers. | Unified Inbox (*Plan Groups* & *Direct*), auto Activity Group Chats, 1:1 chat between Connections, delivery states, timestamps, unread badges, mute, block/report in chat. | **Phase 2:** Non-connection Message Requests, Community Group Chats, image sharing in chat. **Phase 3:** Voice/audio rooms (only if validated). |
| **J** | **Communities** | Anchor recurring interest circles (e.g., *KP Morning Runners*). | **Lean MVP:** Browse/search curated & approved communities, View community details/rules/member list, Join/Leave, View linked Community Activities, Report community. (Creator = Admin). | **Phase 2:** Self-serve user Community Creation, Community Posts feed, Community Group Chat, multi-moderator roles, Community Invites. |
| **K** | **Notifications** | Drive timely attendance and responsive coordination. | In-app Notification Centre + Push & Email notifications for join requests/approvals, activity updates/cancellations, 24h & 2h reminders, chat messages, connection requests; granular preferences. | Community post digests, spontaneous availability alerts, marketing/streak nudges. |
| **L** | **Profile & Personal Activity** | Personal hub for plans, circles, saves, and account controls. | View/Edit own profile, My Activities tabs (*Upcoming / Created / Past*), Saved Activities, My Connections, My Communities, Settings, Privacy/Safety links, Account Deletion. | Attendance reliability score badges, Saved Collections/Boards, Host Earnings & Payouts. |
| **M** | **Safety & Trust** | Enforce India-first physical and digital safety norms. | Report User/Activity/Message/Community, Block User, Safety Centre, Meet Safely Guide & Pre-join Checklist, Pune/India Emergency Helplines (`112`, `100`, `1091`, `108`), Email + basic selfie/profile integrity checks, internal Ops Moderation Queue. | Optional Govt ID KYC (Phase 3 paid hosts only), automated toxicity NLP, safety check-in ("I arrived safely") timer. |
| **MAP** | **EXTROLY Map** | Visual spatial discovery inspired by Snap Map's ease, tailored for plans. | Interactive Pune map, category-styled Activity Markers, marker clustering, List/Map toggle, category & time filters, Activity Preview bottom card, neighborhood privacy precision. | **Phase 2:** Activity hotspots / heat zones, quick-plan pins. **Phase 3:** Opt-in trusted-friend live location sharing, Ghost Mode, expiring sharing sessions. |

### 13.2 Stitch UI Reference & Design System Alignment
The Stitch design archive (extracted into [`docs/design/stitch_application_ui_redesign/`](../design/stitch_application_ui_redesign/extroly_design_system.md) and cataloged in [`docs/design/README.md`](../design/README.md)) contains:
- **`extroly_design_system.md`:** Defines the Pune-grounded visual language—Cobalt Blue (`#0037B0` / `#1D4ED8`) primary CTAs, Ocean Teal (`#00677F`) secondary accents, Ice Blue (`#F6FAFE`) canvas, crisp white cards (`#FFFFFF`), `Sora` headings, `Instrument Sans` body text, `Space Mono` tabular counters (`6/10`, `1.4 km`), `390px` mobile-first grid, and warm, direct Pune copy (*"Plan" / "Activity"*, *"Community"*, *"Host"*).
- **315 HTML Screen References:** Across the archive, roughly one-third map directly to MVP flows (Auth, Onboarding, Lean Profile Setup, Home, Explore, Explore Map, 3-Step Create Activity, Activity Detail, Participant List, Activity Chat, Messages, Connections, Saved Activities, Notifications, Safety Centre, Meet Safely Guide, Emergency Info, Reporting, Account Deletion, and Standard Empty/Loading/Offline states). The remaining ~200+ screens represent **Phase 2** (`spontaneous_*` 9 screens, `people_search`/`suggested_people`, `community_posts`/`community_chat`, `activity_check_in`, `rate_*`, `qr_invite`/`invite_contacts`), **Phase 3 Commercial Hosting & Payments** (`host_dashboard`, `host_earnings`, `host_payout_settings`, `create_hosted_experience`, `booking_*`, `payment_*`, `refund_status`, `referral_*`), and **Internal Operations/Admin Panels** (`admin_dashboard`, `admin_audit_logs`, `safety_incident_management`, `user_verification_queue`, `revenue_analytics`).

**Critical Gaps Identified in Stitch References (Resolved in This PRD):**
1. **Bottom Navigation Inconsistency:** Several Stitch screens (`explore_map`, `communities`, `profile`) place `Groups` in Tab 4, while `messages` places `Messages` in Tab 4. [Section 21](#21-navigation-requirements) resolves this cleanly in favor of `Home | Explore | Create | Inbox | Profile`.
2. **Auth Divergence:** Stitch `sign_up` displays `"Email or phone number"` and `"Sign up with Google"`. Per product strategy, MVP implements **Email + Password + Email OTP** first and defers Google/Apple OAuth and Phone OTP to Phase 2.
3. **Onboarding Length:** Stitch `setup_*` uses a 9-step wizard (`Step 2 of 9` to `Step 8 of 9`). MVP compresses mandatory setup to **4 brisk steps** so users reach Pune plans in under 2 minutes, keeping extra preferences optional inside Profile Completion.
4. **Verification Privacy Conflict:** Stitch `user_verification` depicts Aadhaar/PAN scanning. Per [Section 22](#22-safety-and-trust-requirements) and data-minimization rules, MVP **must not** collect government ID documents; ID KYC is deferred strictly to Phase 3 paid commercial hosts via a compliant third-party KYC provider.

---

## 14. Detailed MVP Requirements

### 14.1 Module A — Splash & Onboarding
1. **Splash Screen:** Display EXTROLY wordmark and tagline (*"Good plans start close by"*) while checking auth token validity and cached city preference (<2s target; gracefully handle network timeout with retry option).
2. **Welcome & Value Slides:** Unauthenticated users see a Welcome screen with 3 concise swipeable value slides (plus `Skip` and `I already have an account`):
   - *Slide 1 — Activity-First:* Make real local plans around hobbies and sports without endless small talk.
   - *Slide 2 — Find Your People:* Connect naturally with Pune locals who share your interests.
   - *Slide 3 — Safe & Public:* Public venues, clear group sizes, and verified members.
3. **Entry & Consent:** Direct CTAs to `Get started` (Sign up) and `Sign in`. Sign-up requires explicit checkbox acceptance of Terms of Service, Privacy Policy, Community Guidelines, and confirmation of meeting the minimum age requirement (`18+` recommended).

### 14.2 Module B — Authentication
1. **Email Registration (MVP):** Full Name, Email Address, Password (min 8 chars, complexity guidance, show/hide toggle), DOB (for age gate—stored privately, not publicly displayed), and initial Pune neighborhood selection.
2. **Email OTP Verification (MVP):** Send a 6-digit numeric OTP to the user's email expiring in 10 minutes; support `Resend OTP` with 60-second cooldown and max 5 verification attempts per OTP before requesting a new code. Unverified accounts cannot publish, join, or message.
3. **Login & Session Management (MVP):** Email + Password login issuing short-lived access tokens and refresh tokens stored securely on-device. Automatic token refresh; expired/revoked sessions redirect cleanly to Login with a clear `"Session expired"` banner without losing non-sensitive unsaved form context where feasible.
4. **Forgot & Reset Password (MVP):** Email-triggered OTP or single-use time-bound reset link (15-minute expiry), password update confirmation, and automatic revocation of prior sessions upon password reset.
5. **Logout:** Available in Settings with confirmation modal; clears local session tokens and push notification device bindings.
6. **Auth Error States:** Distinct, actionable messages for invalid credentials (without leaking whether email exists on forgot-password), unverified email, rate-limited attempts (`429`), expired OTP, and offline network failure.
7. **Later Releases (Deferred):** Google OAuth, Apple Sign-In (mandatory on iOS once third-party social login is introduced), Phone/SMS OTP, and multi-session management screen.

### 14.3 Module C — Profile Setup
1. **Lean Mandatory Setup (Steps 1–4):**
   - **Step 1 — Basics & Photo:** Display name (2–40 chars), optional/recommended profile photo (camera/gallery picker + basic square crop; avatar initials fallback if skipped temporarily, though photo strongly encouraged before hosting/joining), and short Bio (max 180 chars with optional conversation starter chips such as *New to Pune*, *Weekend trekker*, *Board games*).
   - **Step 2 — Interests:** Select at least **3** interests from curated Level-1 categories (e.g., *Sports & Fitness, Cafes & Food, Outdoors & Treks, Art & Design, Books & Films, Board Games, Wellness & Yoga, Music & Indie, Tech & Startups, Photography*).
   - **Step 3 — Neighborhood & Radius:** Select launch city (*Pune*) and home neighborhood (e.g., *Koregaon Park, Baner, Kothrud, Viman Nagar, Deccan, Aundh, Shivajinagar, Wakad, Kharadi*) + preferred discovery radius (default `5 km`; options `2 / 5 / 10 / 20 km`). Prompt for OS foreground location permission *only with an educational pre-prompt explaining approximate distance benefits*; allow skipping via manual neighborhood selection.
   - **Step 4 — Profile Preview & Completion:** Show how the user's card appears to others and land directly on the **Home** feed.
2. **Progressive Optional Setup (Editable in Profile):** Social preferences (*Preferred group size: 2–4 / 5–10 / 10+*, comfort tags: *Beginner friendly, Alcohol-free, Pet friendly*) and typical availability (*Weekday evenings, Weekend mornings, etc.*), tracked via a `Profile Completion %` prompt (`40% -> 100%`)—never blocking core browsing.
3. **Age & Privacy Guardrails:** Collect DOB once during registration to enforce the minimum age gate (`18+`). Store DOB securely; display **nothing** or an optional age range/decade or exact age **only if user opts in**—never expose full birth date publicly. Do **not** collect Aadhaar, PAN, passport, home street address, workplace email (unless opt-in later), religion, or relationship status.

### 14.4 Module D — Home
1. **Header Context:** Displays active city + selected neighborhood pill (`Pune · Baner` with quick switch), Notifications bell (unread dot), and Quick Search bar.
2. **Feed Sections (MVP):**
   - **Category Quick Chips:** Horizontal scroll (*All, Sports, Cafes, Wellness, Outdoors, Board Games, Creative*).
   - **Happening Today / Tonight:** Time-urgent local cards (`Starts in 3h`, `Tonight 7:30 PM`).
   - **Recommended For You:** Deterministic MVP recommendation list (defined in item 3 below).
   - **Nearby Plans:** Upcoming activities sorted by distance from user's selected neighborhood/foreground location.
   - **Trending in Pune:** Activities with high recent join velocity or healthy fill ratio (`60%–90%` full with spots still open).
   - **Explore Local Communities (Strip):** Curated Pune seed communities matching user interests.
3. **MVP Deterministic Recommendation Algorithm (No Complex AI Required):**
   Each published, non-full, future activity inside the user's city receives a deterministic score:

$$
\text{Score} = (3 \times \text{SharedInterestMatches}) + \text{ProximityScore} + \text{TimeUrgencyScore} + \text{AvailabilityBonus} + \text{HostTrustBonus}
$$

   - `SharedInterestMatches`: Count of overlapping category/sub-interest tags (`0` to `3+`).
   - `ProximityScore`: `+5` if inside user's selected neighborhood or `<= 3 km`; `+3` if `<= 8 km`; `+1` if `<= 15 km`; `0` beyond `15 km`.
   - `TimeUrgencyScore`: `+4` if happening within next 24h; `+3` if within next 3 days (or upcoming weekend); `+1` if 4–14 days out.
   - `AvailabilityBonus`: `+2` if `>= 1` spot left and at least 2 participants already joined (social proof); `-5` if full.
   - `HostTrustBonus`: `+2` if host has completed `>= 1` prior activity without moderation flags; `-10` if host has a recent late cancellation penalty.
   - **Cold-Start Fallback:** If a user skips or has zero matches within radius, fall back to *Upcoming Popular Pune Plans* sorted by soonest start time and healthy join count, with a one-tap option to expand radius.

### 14.5 Module E — Explore
1. **Dual View Mode:** Seamless `List` / `Map` toggle at top of Explore (retaining active query and filters across both modes).
2. **Search:** Debounced keyword search (`300ms`) matching Activity Title, Description, Venue Name, Neighborhood, Category, and Host Display Name.
3. **Filters (Bottom Sheet / Chip Bar):**
   - **Category:** Multi-select or single-select Level-1 categories.
   - **Date / Time:** `Anytime`, `Today`, `Tonight`, `Tomorrow`, `This Weekend`, `Custom Date Range`.
   - **Distance:** `Within 2 km`, `5 km`, `10 km`, `All Pune`.
   - **Cost Type (MVP Informational):** `All`, `Free Only`, `Shared / Venue Cost` (e.g., turf split).
   - **Vibe / Comfort Tags:** `Beginner friendly`, `Alcohol-free`, `Small group (<=6)`, `Open to join instantly`.
4. **Sorting:** `Recommended` (default heuristic), `Soonest`, `Nearest`, `Spots Filling Fast` (high fill %, still open).
5. **States:**
   - **Loading:** Skeleton shimmer cards matching card dimensions.
   - **Empty (No Results):** Clear message (*"No badminton plans in Kothrud tonight"*), active filter chips with one-tap `Reset filters` and secondary CTA `Create this plan` (turning failed supply into user-generated supply!).
   - **Error / Offline:** Non-destructive error card with `Retry` CTA and cached last-loaded list banner if offline.

### 14.6 Module F — Activities (Core Loop)
1. **Create Activity (3-Step Guided Flow):**
   - **Step 1 — Details:** Title (`5–70` chars), Category & optional Subcategory, Cover image (default curated category illustration provided automatically if user doesn't upload an image, plus custom upload with moderation check), Description (`20–800` chars), Join Rule (`Open to all` vs `Approval required`), Optional Comfort Tags (`Beginner friendly`, `Alcohol-free`, etc.).
   - **Step 2 — Schedule & Public Location:** Date (cannot be in past; max `60` days ahead in MVP to prevent stale listings), Start time (`>= 30 mins` from creation time), End time (optional or default `+2h`), **Public Venue Search / Pin** (area/neighborhood + public venue name + exact meetup point instructions, e.g., *"Outside Osho Teerth Park Main Gate"*). Explicit inline warning: *"Public venues only — never enter residential/private addresses."*
   - **Step 3 — Capacity & Cost Info:** Maximum participants (`2` to `30` for standard MVP peer plans; larger community runs capped at `50` with host confirmation), Skill level (`All levels / Beginner / Intermediate / Advanced`), Cost indicator (`Free` OR `Estimated Split / Pay-at-Venue`, e.g., `"₹200 court split paid at venue"` — zero in-app checkout in MVP), Participation guidelines/requirements text (optional).
2. **Preview & Publish:** Full card/detail preview before going live; `Edit` or `Publish`. Publishing auto-creates the Activity Group Chat and posts to Feed/Explore/Map.
3. **Edit & Cancel (Host Controls):**
   - Host can edit title, description, cover, meetup notes, or increase capacity anytime.
   - **Restricted Edits:** If participants have already joined (`count > 1`), changing Date, Time, or Venue triggers a mandatory confirmation modal and dispatches immediate push + in-app + Activity Chat system notifications to all confirmed participants; host cannot reduce capacity below current confirmed count.
   - Host can cancel with a required reason (*Weather, Personal emergency, Low turnout, Venue unavailable*); all joined/pending users are notified immediately, and Activity Chat switches to read-only archive after 24 hours.
4. **Discover & Join:**
   - **Open Activity:** One-tap `Join plan` -> instant spot reservation + Safety Tip bottom sheet (first 3 joins, dismissible afterward) + immediate access to exact meetup point & Activity Group Chat.
   - **Approval-Required Activity:** One-tap `Request to join` with optional 140-char intro note (*"Beginner runner staying near KP!"*). User sees `Pending` badge until host `Accepts` or `Declines` (auto-expires if activity starts or fills up).
5. **Leave Activity:** Participant can tap `Leave plan` with confirmation (and optional quick reason). Frees spot immediately, removes participant from active roster and Activity Group Chat.
6. **Participants View:** Displays host badge (`Host`) + confirmed attendees (avatar, display name, neighborhood, shared interests count). Pending requests visible **only** to Host.
7. **Reminders & Completion:** Automated reminders at `T-24h` and `T-2h`. At `End Time` (or `Start Time + 2h` if no end time), activity transitions to `Completed` (host can also mark `Completed` early after start time and optionally mark participant attendance: `Attended / No-show` internally for reliability tracking, without public shaming in MVP).
8. **Post-Activity Private Feedback:** 2 hours after completion, participants receive a quiet prompt to submit private quality feedback (*Did it happen? Did it match the description? Was the group welcoming? Optional comment / Safety flag*). Used purely for host trust health and moderation in MVP—public star ratings wait until Phase 2.

### 14.7 Module G — Spontaneous Social Discovery
- **MVP Decision:** Full `"I'm Free"` ambient live-user broadcasting and the 9-screen Spontaneous Live Feed are **DEFERRED to Phase 2 — Social Growth**.
- **MVP Alternative:** Home and Explore include prominent **"Today"** and **"Tonight"** quick filters, allowing hosts to spin up same-day plans (`>= 30 mins` lead time) safely around concrete venues rather than broadcasting idle solo users.
- **Phase 2 Scope Specification (Design Ready):** Users toggle `"I'm Free"` by choosing: (1) Availability duration (`1h, 2h, 3h, Tonight`), (2) Social mood (`Chill & Coffee, Sports, Food, Walk, Games`), (3) Preferred activity note, (4) Approximate neighborhood area (never GPS coordinates), and (5) Audience visibility (`My Connections Only`, `Community Members`, or `Nearby Shared Interests`). Automatically expires at timer end with instant one-tap off switch.

### 14.8 Module H — People Discovery & Connections
1. **MVP Activity-Anchored Connections:**
   - **No Global Stranger Directory / Swipe Deck in MVP:** Users cannot blindly browse or search all Pune users in MVP; people discovery happens strictly through **shared contexts**—host/participant cards inside activities the user views/joins, or members within joined communities.
   - **View Profile:** Shows display name, avatar, neighborhood (no street address), bio, interests (highlighting `Shared Interests` with viewer), `Mutual Activities` count, and number of hosted/attended activities.
   - **Connect Flow:** Users who share a joined/past activity or community can tap `Connect` (sends Connection Request; optional short note). Recipient can `Accept` or `Ignore/Decline` (declining never notifies sender negatively; sender faces cooldown before re-requesting).
   - **Manage Connections:** View `My Connections` list, open 1:1 chat, `Remove Connection` (silently removes bidirectional connection), or `Block User`.
2. **Phase 2 Expansion:** Interest-based **People Search** and **Suggested People** (filtered strictly by shared hobbies/mutual activities/communities, never appearance or gender-dating filters).

### 14.9 Module I — Messaging
1. **Inbox Structure:** Unified `Inbox` tab segmented by pills: `All`, `Plan Groups` (Activity Chats), and `Direct` (1:1 Connections).
2. **Activity Group Chats (MVP):** Automatically provisioned when an activity is published. Host + approved participants are added automatically; leaving/removal revokes access. Displays pinned activity header card (date, time, venue name, quick link to Activity Detail) and system messages (*"Priya joined"*, *"Host updated meetup point to Lane 7 gate"*).
3. **1:1 Direct Messaging (MVP):** Allowed **only** between accepted **Connections** (or, optionally if founder approves, between Host and an Approved/Pending Joiner strictly inside the context of an active activity thread). Strangers cannot cold-DM users in MVP.
4. **Message Capabilities (MVP):** Plain text (`up to 1,000 chars`) + emoji support, client-local optimistic send with explicit delivery states (`Sending`, `Sent`, `Delivered`, `Failed — Tap to retry`), local timestamps, unread badge counts, and `Mute conversation` (`8h / 1w / Forever`).
5. **Chat Safety:** Inline header menu to `Report message / conversation` and `Block user`. Blocked users cannot send DMs, and in shared Activity Chats their messages are hidden or gated with clear safety handling (see [Section 14.14](#1414-product-rules--edge-cases)).
6. **Deferred:** Voice notes, image/media attachments in chat, read receipts (`Seen` ticks—intentionally avoided or optional in Phase 2 to reduce social pressure), reactions, message requests inbox from non-connections (Phase 2), and voice/video calling (deferred indefinitely unless proven necessary).

### 14.10 Module J — Communities
1. **MVP Scope — Curated & Seed Communities (Lean Discovery):**
   - Users can browse and search Pune **Communities** (accessible from Home strip and Explore/Profile entry points), filter by category (*Sports, Outdoors, Learning, Creative, Cafes*), view Community Details (cover, description, neighborhood focus, member count, community rules, admin/host profile, upcoming **Community Activities**), and `Join` / `Leave` public communities.
   - Hosts/admins (seeded via ops or approved community-lead request form in MVP) can link their published Activities to a Community so members receive activity notifications.
   - Users can `Report Community`.
2. **Phase 2 Scope — Full Self-Serve Community Platform:**
   - Self-serve `Create Community` wizard for users with good standing, Community Posts/Announcements feed, Community Group Chat rooms, multi-role `Admin / Moderator` management, invite links/QR codes, and approval-gated private communities.

### 14.11 Module K — Notifications
1. **Notification Channels (MVP):** In-app Notification Centre (`All`, `Activities`, `Requests` tabs) + Mobile Push Notifications (with pre-permission rationale screen before OS prompt) + Transactional Emails (OTP, password reset, major activity cancellations).
2. **MVP Trigger Matrix:**
   - *Host:* New join request received; participant joined/left; new Activity Chat message (batched/collapsible).
   - *Participant:* Join request approved/declined; activity time/venue updated; activity cancelled; `T-24h` and `T-2h` reminders; post-activity feedback prompt.
   - *Social:* Connection request received; connection request accepted; new 1:1 direct message.
   - *Community:* New activity posted in a joined community (digest or opt-in per community).
3. **Preferences:** Granular toggles per category (`Activity Reminders`, `Join Updates`, `Chat Messages`, `Connections`, `Community Plans`) plus OS-respecting quiet hours (`11:00 PM – 7:00 AM` non-urgent suppression).

### 14.12 Module L — Profile & Personal Activity
1. **Profile Tab Hub:** Displays avatar, display name, city/neighborhood, `Profile Completion` prompt if `<100%`, quick stat tiles (`Activities`, `Communities`, `Connections`), `Edit Profile`, `My Activities` (`Upcoming`, `Created`, `Past`), `Saved Activities` (bookmarks), `My Communities`, and top-right `Settings` icon.
2. **Settings & Preferences:** Edit Interests, Activity/Social Preferences, Location Privacy, Notification Preferences, Privacy & Safety Controls (Blocked Users, Safety Centre, Community Guidelines), Change Password, Help/FAQ/Contact Support, Logout, and Delete Account.

### 14.13 Module M — Safety & Trust
Full specifications are detailed in [Section 22](#22-safety-and-trust-requirements). In MVP this covers:
- Report User / Report Activity / Report Chat Message / Report Community with structured reasons and context snapshot.
- Instant bidirectional Block User.
- Mandatory Public-Venue-Only activity rule + residential address warning.
- Safety Centre housing the *Meet Safely Guide*, pre-join checklist, *Report Incident* priority flow, and one-tap **Pune & National Emergency Helplines** (`112`, `100`, `1091`, `108`).
- Host Accountability (reliability tracking, no-show/cancellation guardrails, max concurrent active events limit for new accounts).
- Internal Ops Moderation Dashboard queue (view reports, warn, suspend, ban, hide/cancel unsafe activity).

### 14.14 Product Rules & Edge Cases

Every critical product rule and edge case below defines expected MVP system behavior; items marked **[FOUNDER DECISION REQUIRED]** must be confirmed prior to TRD freeze.

| Area | MVP Product Rule & Edge-Case Handling |
| :--- | :--- |
| **1. Minimum Age Policy** | **Strict `18+` policy recommended** at launch. Under India's **Digital Personal Data Protection (DPDP) Act, 2023** (Sec 2(f), Sec 9, Rule 10), users under 18 are legally "children" requiring verifiable parental consent and strict bans on tracking/behavioral profiling (carrying penalties up to ₹200 crore). Blocking `<18` at DOB entry avoids severe compliance/child-safety risk for a small startup. **[FOUNDER DECISION REQUIRED]** |
| **2. Profile Visibility** | Publicly logged-in members can view only: Display Name, Avatar, Neighborhood (approx), Bio, Interests, Social/Comfort tags, Completed count, Mutual Activities, and Communities. Email, exact DOB, phone (if ever added), and exact GPS coordinates are **never** exposed to other users. Optional toggle in Privacy Settings to hide profile from non-co-participants. |
| **3. Activity Visibility** | Published `Open` or `Approval-required` activities are visible to all authenticated users in the city across Home, Explore, and EXTROLY Map. Unauthenticated web/deep-link previews (Phase 2) show only title, time, neighborhood, and host first name—never participant lists. |
| **4. Public vs Private Activities** | **MVP supports Publicly Discoverable Activities only** (with two join modes: *Open* or *Host Approval*). Truly hidden/invite-only private plans (`Invite-link only`, hidden from Explore/Map) are deferred to **Phase 2** to keep MVP supply density high and moderation transparent. **[FOUNDER DECISION REQUIRED]** |
| **5. Host Permissions** | Host can: approve/reject join requests, remove a disruptive participant (with mandatory reason), edit non-breaking details, reschedule (triggers alerts), cancel activity, and mark completion. Host **cannot** message removed users outside existing blocks, extract user emails/IDs, or lower max capacity below current joined count. |
| **6. Participant Capacity** | Minimum `2` (host + 1), maximum `30` for peer MVP activities (`50` for verified seed community hosts). Host always counts as `1` towards capacity (`1/6 going` immediately upon publish) so advertised counts accurately reflect group size. |
| **7. Join Approval** | For `Approval required` plans, pending requests do **not** reserve a spot until approved. If remaining spots hit `0`, pending requests auto-transition to `Closed (Activity Full)` with a polite notification. Unanswered requests auto-expire at `Start Time`. |
| **8. Cancellation & Leaving** | **Participant Leaving:** Can leave anytime before Start Time; spots reopen instantly. Leaving `<2 hours` before start logs a silent late-cancel flag (used internally for reliability—never publicly shamed in MVP). **Host Cancellation:** Allowed anytime; cancelling `<4 hours` before start with `>= 2` other attendees triggers a soft reliability warning and rate-limits new hosting if repeated (`3+` late cancels in 30 days). |
| **9. Waitlist Consideration** | **Excluded from MVP.** When `Joined == Capacity`, activity displays `Activity Full` (`Save for later` / `Browse similar` instead). Auto-promotion Waitlists add race-condition complexity and poor user UX when a spot opens 15 minutes before start; Waitlist is scheduled for **Phase 2**. **[FOUNDER DECISION REQUIRED]** |
| **10. Activity Expiry** | Published activities automatically move from active feeds/map once `Start Time + 30 mins` passes (unless extended/in-progress) and transition to `Completed` at `End Time` (default `Start + 2h`). Drafts expire or persist privately in Creator's drafts tab. |
| **11. User Blocking** | Blocking is **instant and strictly bidirectional**: blocked user and blocker disappear from each other's feeds, search, participant previews, suggested/mutual views, and Activity/1:1 chats (`Direct chat` locked; if both are already in the same upcoming Activity, blocker sees a warning banner and blocked user's messages are hidden for blocker, and blocked user cannot join future activities hosted by blocker). |
| **12. Reporting** | Users can report an Activity, User, Chat Message, or Community using structured categories (*Harassment, Fake/Spam, Private Residence Listed, Commercial Solicitation, Unsafe Offline Conduct, Underage Suspected*). Submission captures immutable content snapshot, auto-hides the offending item from the reporter, and routes to Moderation Queue. `>= 3` unique credible reports on an activity auto-pauses public visibility pending human review. |
| **13. Location Privacy** | Exact coordinates of a user are **never** stored persistently or shared with peers. Activities display neighborhood + venue name broadly, revealing the exact map pin and meetup-gate instructions **only after join confirmation** (or keeping public park/cafe venues visible while never allowing private residential pins). See [Section 19](#19-location-privacy-rules). |
| **14. Community Permissions** | MVP: Authenticated users can `Join` / `Leave` open communities and view linked activities; only designated Community Admins (seed organizers/ops-approved hosts) can edit rules or attach official Community Activities. Phase 2 adds Co-moderators and Member Posts. |
| **15. Account Deletion** | In-app self-serve `Delete Account` flow (DPDP Act right to erasure). Soft-deletes account immediately (signs out, cancels any upcoming hosted activities with notification, leaves joined activities, anonymizes profile name/photo to `"Deleted User"`). Hard-purges PII (`email, DOB, bio, location history`) after a `14-day` recovery/safety-audit grace window, retaining anonymized safety/moderation logs as legally permitted. |
| **16. Empty States** | Every list (`Home nearby`, `Explore search`, `Inbox`, `My Activities`, `Saved`, `Notifications`, `Connections`, `Communities`) has a dedicated, helpful empty state with an illustration placeholder and a primary recovery CTA (e.g., *Expand radius*, *Create a plan*, *Explore Pune plans*). |
| **17. Failed Actions** | Network timeouts, join race conditions (`"Last spot was just taken"`), form validation failures, image upload failures, and failed chat sends preserve user input, show inline actionable feedback, and provide a `Retry` trigger without clearing the screen. |
| **18. Offline Behavior** | App detects offline state via a non-intrusive persistent status banner (`"You're offline — showing cached plans"`). Read-only access works for recently cached Home/My Activities/Chat history; write actions (Publish, Join, Send Message) disable or queue explicitly with clear retry prompts rather than failing silently. |

---

## 15. User Stories

### Module A — Splash & Onboarding
- **US-A1:** As a first-time visitor, I want to quickly understand what EXTROLY does and that it is for friendships (not dating), so that I feel comfortable creating an account.
- **US-A2:** As a returning user, I want the splash screen to verify my session and land me directly on my local Home feed, so that I don't repeat onboarding.

### Module B — Authentication
- **US-B1:** As a new user in Pune, I want to register using my email and verify it via OTP, so that my account is protected against bots and fake profiles.
- **US-B2:** As a user who forgot my password, I want to reset it safely via an email code, so that I can regain access to my upcoming plans.
- **US-B3:** As a security-conscious user, I want clear error states and reliable logout, so that my account cannot be accessed by others on a shared device.

### Module C — Profile Setup
- **US-C1:** As a new user, I want to set my display name, bio, interests, and Pune neighborhood in a few fast steps, so that I start seeing relevant plans right away.
- **US-C2:** As a privacy-conscious user, I want my birth date kept private and never shown on my public profile, so that I don't expose sensitive personal data.
- **US-C3:** As a newcomer with specific comfort needs, I want to set optional social preferences like "Beginner friendly" or "Small circle (5–10)", so that I feel confident about my profile fit.

### Module D — Home
- **US-D1:** As a user opening the app on Friday, I want to see personalized and nearby Pune activities happening today and this weekend, so that I can find a plan in under a minute.
- **US-D2:** As a user with specific hobbies like badminton or sketching, I want my Home feed to prioritize matching categories near my neighborhood, so that I don't have to search manually every time.

### Module E — Explore & EXTROLY Map
- **US-E1:** As a user looking for something specific, I want to search by keyword and filter by category, date, distance, and cost type, so that I only browse plans that fit my schedule and budget.
- **US-E2:** As a visual explorer, I want to toggle between a List view and the EXTROLY Map, so that I can see where activities are clustered across Pune neighborhoods before tapping to preview.
- **US-E3:** As a user searching a quiet area, I want helpful empty states suggesting a wider radius or creating my own plan, so that I don't hit a dead end.

### Module F — Activities (Host & Participant)
- **US-F1:** As an organizer, I want to create an activity with title, category, public venue, date/time, spot cap, and join rule, and preview it before publishing, so that attendees get clear expectations.
- **US-F2:** As an organizer of an intimate cafe meetup, I want to require host approval before someone joins, so that I can maintain a balanced, comfortable group.
- **US-F3:** As a participant, I want to join an open activity or send a join request with a short intro, so that I can commit to real-world plans effortlessly.
- **US-F4:** As a confirmed participant, I want automated reminders, exact meetup gate directions, and access to the activity chat, so that I arrive at the right spot on time.
- **US-F5:** As a host, I want to edit details or cancel an activity with automatic notifications to participants, so that nobody shows up to a cancelled plan.
- **US-F6:** As a participant, I want to submit private feedback after an activity ends, so that the platform rewards reliable hosts and flags poor experiences.

### Module G — Spontaneous Social Discovery *(Phase 2)*
- **US-G1:** As a user with an unexpectedly free Saturday evening, I want to temporarily mark myself "I'm Free" for 2 hours in my neighborhood for connections or community peers, so that someone nearby can invite me for coffee. *(Phase 2)*
- **US-G2:** As a user using "I'm Free", I want my availability to expire automatically and let me turn it off instantly, so that I never stay accidentally discoverable. *(Phase 2)*

### Module H — People Discovery & Connections
- **US-H1:** As a participant who enjoyed meeting someone at a sketch walk, I want to view their profile, see our shared interests and mutual activities, and send a connection request, so that we can plan again.
- **US-H2:** As a user receiving a connection request, I want to accept or decline it without awkwardness, so that I control who enters my direct circle.
- **US-H3:** As a user uncomfortable with someone, I want to remove a connection or block them immediately, so that they can no longer contact or see me.

### Module I — Messaging
- **US-I1:** As a confirmed activity participant, I want an automatic Activity Group Chat in my Inbox, so that I can coordinate logistics without sharing my phone number.
- **US-I2:** As a user with accepted connections, I want reliable 1:1 text messaging with timestamps, unread badges, and delivery status, so that we can plan future hangouts.
- **US-I3:** As a participant experiencing spam or rude messages in chat, I want to mute, report, or block inside the chat screen, so that conversations stay respectful.

### Module J — Communities
- **US-J1:** As a regular runner in Pune, I want to discover and join a local running community and see its upcoming plans, so that I can participate every week.
- **US-J2:** As a community organizer (Phase 2), I want to create a community with clear rules, moderators, and posts/chat spaces, so that my circle stays organized between events. *(MVP: curated/admin-assisted; Phase 2: self-serve)*

### Module K — Notifications
- **US-K1:** As a user, I want timely notifications for join approvals, activity updates, reminders, messages, and connection requests, so that I never miss an IRL commitment.
- **US-K2:** As a user, I want granular notification preferences, so that I can mute noisy alerts while keeping critical safety and reminder pings on.

### Module L — Profile & Personal Activity
- **US-L1:** As a user, I want one place to manage my upcoming, created, past, and saved activities alongside my connections and communities, so that my social calendar stays organized.
- **US-L2:** As a user leaving the platform, I want to permanently delete my account and personal data from Settings, so that my privacy rights are respected.

### Module M — Safety & Trust
- **US-M1:** As a hesitant first-time attendee, I want to read a Meet Safely checklist and access local Pune emergency numbers in two taps, so that I feel prepared before meeting strangers.
- **US-M2:** As any member spotting an unsafe listing or abusive person, I want to report them with context in seconds, so that moderators can act quickly.

---

## 16. Acceptance Criteria

Below are formal acceptance criteria for the highest-priority MVP user stories.

### AC-1: Email Registration, OTP Verification & Age Gate (`US-B1`)
- **Given** a new user submits the Sign-Up form with Name, Email, Password (`>= 8` chars), DOB, Pune Neighborhood, and accepted Terms/Privacy consent:
  - **When** the calculated age from DOB is `< 18` years:
    - **Then** the system **must** block account creation, display a polite message explaining EXTROLY is currently `18+` only, and **must not** store the user's personal profile record.
  - **When** age is `>= 18` and email is unregistered:
    - **Then** the system creates an unverified account, sends a 6-digit OTP to the email (`10-min` TTL), and navigates to OTP Verification.
  - **When** the user enters the correct unexpired OTP within 5 attempts:
    - **Then** the email is marked verified, a valid auth session is issued, and the user transitions to Profile Setup Step 1.
  - **When** an expired or wrong OTP is entered 5 times:
    - **Then** the code is invalidated and the user must tap `Resend OTP` (enforcing a `60s` cooldown).

### AC-2: Lean Profile Setup & Privacy (`US-C1`, `US-C2`)
- **Given** a verified user enters Profile Setup:
  - **When** the user adds Display Name, optional Bio (`<= 180` chars), selects `>= 3` interests, and picks a Pune neighborhood:
    - **Then** `Continue` activates and completes onboarding in `<= 4` screens, landing on `Home`.
  - **When** another user views that profile anywhere in the app:
    - **Then** the API response and UI **must not** expose Email, DOB, exact age (unless explicitly toggled on in future), or raw GPS coordinates—only Neighborhood string, Display Name, Avatar, Bio, Interests, and Mutual/Activity counts.

### AC-3: Activity Creation & Public-Venue Enforcement (`US-F1`)
- **Given** an authenticated user opens `Create` (`+`):
  - **When** the user fills Title, Category, Date/Time (`>= 30 mins` in future, `<= 60` days ahead), Capacity (`2–30`), Join Rule (`Open` or `Approval required`), and Venue:
    - **Then** the user can preview the full Activity Detail card before publishing.
  - **When** the user attempts to publish without a valid public venue pin/name or selects a past start time:
    - **Then** inline validation prevents submission and highlights the missing/invalid fields without clearing entered text.
  - **When** the user confirms `Publish`:
    - **Then** the activity enters `Open` state (`1/N going` counting Host), becomes searchable on Home/Explore/Map within 5 seconds, and provisions an empty Activity Group Chat with the Host as member.

### AC-4: Joining, Spot Cap Race Condition & Location Pin Reveal (`US-F3`, `US-F4`)
- **Given** an `Open` activity with `5/6` spots filled:
  - **When** two users tap `Join plan` concurrently:
    - **Then** the server enforces an atomic capacity check (`joined_count < max_capacity`): exactly one user receives confirmed membership (`6/6 going`), gains access to the Activity Group Chat and exact meetup gate note, and the activity immediately transitions to `Full`.
    - **And** the second user receives a clear `"Last spot was just taken"` error state with a CTA to browse similar activities.
  - **Given** an `Approval required` activity:
    - **When** a user taps `Request to join`:
      - **Then** spot count does **not** increment, user sees `Request Pending`, exact meetup-gate instructions remain hidden, and Host receives a push/in-app notification.

### AC-5: Host Edit / Cancellation Notification Guarantee (`US-F5`)
- **Given** a published activity with `>= 2` confirmed participants:
  - **When** the Host edits `Start Time`, `Date`, or `Venue`, or cancels the activity:
    - **Then** the system requires a confirmation dialog (plus cancellation reason if cancelling), updates the activity state atomically, inserts a system message into the Activity Group Chat, and dispatches immediate push + in-app notifications to every confirmed and pending user.

### AC-6: Activity Map Discovery & Neighborhood Privacy (`US-E2`)
- **Given** a user switches Explore to `Map` view (with or without OS location permission):
  - **When** OS location permission is denied:
    - **Then** the map centers cleanly on the user's selected Pune neighborhood without repeated modal nags and renders activity markers + clusters normally.
  - **When** the user taps a cluster marker:
    - **Then** the map smoothly zooms/expands or lists activities in that cluster; tapping an individual pin displays the Activity Preview bottom sheet (`Title, Category, Time, Cost label, Spots x/y, Distance/Area, View plan`).
  - **Then** **zero** personal user avatars or live user dots appear anywhere on the MVP map.

### AC-7: Messaging Safety, Delivery States & Bidirectional Blocking (`US-I1`, `US-I3`, `US-H3`)
- **Given** User A sends a text message in an Activity Chat or 1:1 Connection Chat while briefly offline:
  - **When** transmission fails:
    - **Then** the message appears locally with a `Failed` indicator and a `Tap to retry` action rather than silently disappearing.
  - **Given** User A blocks User B:
    - **Then** within `<2 seconds`, existing 1:1 chats lock, User B disappears from User A's feeds, search, connection lists, and participant views (and vice versa), and User B receives a generic unavailable state if attempting to open User A's profile or join User A's future activities.

### AC-8: Reporting & Moderation Intake (`US-M2`)
- **Given** a user submits a report on an Activity, User, or Chat Message:
  - **When** the user picks a reason and submits:
    - **Then** the backend persists a timestamped report with an immutable snapshot of the reported content, hides the reported activity/message from the reporter's view immediately, and displays a confirmation screen (`Report Submitted`) plus a status entry in Moderation Status.

---

## 17. Activity Lifecycle

Every activity in EXTROLY follows a deterministic, auditable state machine from creation through completion or cancellation.

```mermaid
stateDiagram-v2
    [*] --> Draft: User starts Create flow
    Draft --> Published_Open: Host taps Publish
    Published_Open --> Published_Full: joined_count == max_capacity
    Published_Full --> Published_Open: Participant leaves before Start Time
    Published_Open --> In_Progress: Current time >= Start Time
    Published_Full --> In_Progress: Current time >= Start Time
    Published_Open --> Cancelled: Host cancels OR Moderation removes
    Published_Full --> Cancelled: Host cancels OR Moderation removes
    In_Progress --> Completed: Host marks complete OR End Time reached
    Completed --> Archived: Post-activity window (7 days) closes
    Cancelled --> Archived: 24h notice window closes
```

### Lifecycle Stage Breakdown

| State | Trigger | Map & Feed Visibility | Chat State | Allowed User / Host Actions |
| :--- | :--- | :--- | :--- | :--- |
| **`Draft`** | Saved locally/server before Publish | Creator only (never public) | Not created | Edit all fields, Preview, Publish, Discard |
| **`Published (Open)`** | Host publishes (`joined < max`) | Visible on Home, Explore, EXTROLY Map | Active (Host + approved participants) | Join / Request to Join, Leave, Save, Share, Report; Host: Edit, Approve/Reject, Cancel |
| **`Published (Full)`** | `joined == max` | Visible in Explore/Home with `Full` badge (optional filter hide); **Phase 2:** Waitlist enabled | Active | Save, Report; Participant Leave (reopens to `Open`); Host: Increase capacity or Cancel |
| **`In Progress`** | `now >= start_time` | Hidden from discovery feeds & map (`start + 30m` grace cutoff) | Active for live coordination | Pending requests auto-expired; Host: Mark Complete early or Report emergency |
| **`Completed`** | Host marks complete OR `now >= end_time` | Hidden from discovery; shown in `Past Activities` | Open for `72h` post-event wrap-up, then read-only | Trigger Private Feedback prompt (`T+2h`), view co-participants, send Connection Requests |
| **`Cancelled`** | Host cancels OR Moderation takedown | Immediately removed from feeds & map | Read-only banner showing cancellation reason (`24h` retention) | View cancellation note; Report host if abrupt/misleading |
| **`Archived`** | `7 days` post-completion or `24h` post-cancel | Past history only (excluding deleted/banned) | Read-only archive (for safety audit & memory) | View past record, connect with past co-participants (unless blocked) |

---

## 18. Map Product Requirements

### 18.1 Product Concept — The EXTROLY Map
Inspired by the visual clarity and tactile neighborhood awareness of **Snapchat Snap Map**, the **EXTROLY Map** turns city exploration into a spatial experience—without mimicking Snapchat's ephemeral entertainment or friend-surveillance mechanics. Users open the map and instantly grasp *where energy is happening in Pune right now, tonight, or this weekend*.

### 18.2 Map Scope: MVP vs Phase 2 vs Phase 3

| Capability | MVP — Initial Launch | Phase 2 — Social Growth | Phase 3 — Advanced Platform |
| :--- | :--- | :--- | :--- |
| **Base Map & Navigation** | Interactive Pune map, smooth pan/zoom, `List <-> Map` toggle, `Recenter on me / my neighborhood`. | Fast bounding-box auto-refresh (`"Search this area"` chip), neighborhood boundary quick-jump chips (*KP, Baner, Kothrud, Viman Nagar*). | Custom branded vector style (Cobalt/Teal/Ice Blue tokens), indoor/campus mini-guides. |
| **Activity Markers** | Category color/icon pins showing key snippet (`Free · KP`, `₹150 · Baner`), badge if `1 spot left` or `Today`. | Quick-Plan / Spontaneous pins (`Bolt` badge for starting in `<2h`). | Paid Hosted Experience verified pins (`Verified Host` gold/teal ring). |
| **Clustering** | Numeric cluster bubbles when zoomed out (`5 plans`); tap zooms in or opens compact cluster list sheet. | Smart category breakdown rings on clusters. | Dynamic heat-layer / **"Activity Hotspots"** showing safe high-participation public zones (e.g., *Osho Teerth Park, FC Road*). |
| **Filters & Search** | Synchronized category chips, Date filter (*Today / Tonight / This Weekend*), Free/Cost filter, keyword search bar. | Distance-from-transit / mood tags. | Price range, verified-only commercial experiences. |
| **Preview Interaction** | Tapping a pin opens a single draggable bottom **Activity Preview Card** (`Title, Venue Area, Time, Host + Verified badge, Spots x/y, Price tag, View plan`). | Multi-card horizontal swipe across nearby pins while keeping map visible. | In-sheet quick-RSVP / instant booking preview. |
| **Personal / Friend Locations** | **EXCLUDED.** Zero personal user locations rendered on the map. | **EXCLUDED** (Spontaneous uses text/radius neighborhood areas, not live map dots). | **Optional Opt-In Trusted Friend Locations**, **Ghost Mode**, **Expiring Live Sessions** (e.g., *"Share with my Badminton circle for 2 hours while heading to turf"*). |

### 18.3 Map Performance & Fallback Rules
- Map queries **must** request pins strictly within the visible viewport bounding box + zoom level (paginated/clustered server-side) to keep mobile data usage and map-tile costs low on Indian 4G/5G connections.
- If map tiles fail to load due to connectivity or API limits, display an inline fallback CTA: `"Map couldn't load — Switch to List View"` so discovery is never blocked.

---

## 19. Location Privacy Rules

EXTROLY treats location data as high-sensitivity personal information under India's DPDP Act and consumer safety best practices. The following rules are **mandatory invariants**:

1. **Opt-In Only, Off by Default:** Personal live-location sharing (Phase 3) and even OS device GPS permission (MVP) are **strictly off by default**. Users can browse, create, and join plans entirely via manually selected Pune neighborhoods (`Kothrud`, `Baner`, etc.).
2. **Never Expose Precise Location to Strangers:** Other users **never** see a member's exact coordinates, live movement, home area, or distance finer than rounded approximations (e.g., neighborhood name + `~1.4 km` rounded to nearest `500 m` or `1 km`).
3. **Activity Locations Strictly Separate from Personal Locations:** An Activity Pin marks a **public venue** (cafe, park gate, sports turf, library)—never a user's personal location. Creating an activity at a residential building, PG/hostel room, or private flat is prohibited via UI warnings, venue-type checks, and moderation takedowns.
4. **Progressive Disclosure of Exact Meetup Point:** Broad neighborhood (`Koregaon Park`) and venue name (`Osho Teerth Park`) appear publicly so people can judge commute feasibility; the exact meeting-point instructions (`"Bamboo gate near Lane 2 parking"`) and exact navigation link are revealed **only after join confirmation** (or when `Open` RSVP succeeds).
5. **No Background GPS Tracking in MVP:** MVP requests location **only While Using the App** (foreground) if granted, solely to center the map and compute rounded distance to venues. Background tracking is technically disabled.
6. **Phase 3 Personal Location-Sharing Guardrails (Ghost Mode & Expiring Sessions):**
   - When trusted-friend sharing launches in Phase 3, sharing must require **mutual Connections** plus explicit audience selection (`Only Selected Friends`, `Connections in Same Activity`, never `Public/Everyone`).
   - **Mandatory Auto-Expiry:** Every live-sharing session must carry a hard countdown timer (`1h`, `2h`, `4h`, or `Until Activity Ends`)—no infinite "always-on" sharing to acquaintances.
   - **Instant Kill Switch (Ghost Mode):** A persistent one-tap `Ghost Mode` toggle immediately halts broadcasting, clears last-known coordinates from other users' clients, and confirms visually (`"Ghost Mode Active — You are hidden"`).

---

## 20. Social Discovery Requirements

### 20.1 Friendship-First Anti-Dating Architecture
To deliver on *"EXTROLY is NOT a dating app"*, all social discovery mechanisms obey four structural rules:
1. **Context-Anchored Profiles:** Profiles highlight *Hobbies, Availability, Neighborhood, Mutual Activities, and Shared Communities*—never dating prompts, body metrics, relationship status, or romantic preferences.
2. **Zero Swipe Mechanics:** No left/right card stacks, no "likes you" paywalls, and no solo photo carousels divorced from activity intent.
3. **No Gender/Appearance Filtering:** Users cannot filter people discovery by gender, age bracket (beyond `18+` platform gate), or physical attributes. *(Note: Safety-oriented optional women-only community activities hosted by verified community organizers can be evaluated as a dedicated safety tag with Founder sign-off—see Section 27.)*
4. **Earned 1:1 Access:** Strangers cannot cold-DM users out of nowhere. Direct 1:1 chat unlocks **only** after mutual Connection acceptance (or inside an active shared activity if permitted).

### 20.2 Social Discovery Phasing
- **MVP — Activity-Anchored Discovery:**
  - Users discover potential friends organically by inspecting **participant lists** on activities they browse/attend and **member lists** inside communities they join.
  - After attending (or while confirmed in) the same activity, users can send a **Connection Request** showing shared interests and mutual activity context (`"Met at Sunrise Breathwork"`).
- **Phase 2 — Dedicated People & Spontaneous Discovery:**
  - **People Discovery Tab/Directory (`Suggested People` & `People Search`):** Search Pune peers by shared interest, neighborhood, or mutual community—prioritizing people with mutual activities (`"2 mutual plans"`).
  - **Spontaneous "I'm Free" Mode:** Opt-in, auto-expiring (`1–4h`) availability cards showing Mood (`Coffee / Walk / Badminton`), Approximate Neighborhood, and Visibility (`Connections only` vs `Community peers` vs `Nearby shared interests`).

---

## 21. Navigation Requirements

### 21.1 Bottom Navigation Bar Evaluation & Resolution
**Prompt Proposal:** `Home`, `Explore`, `Create Activity (central action)`, `Inbox`, `Profile`.  
**Stitch Reference Audit:** Stitch screens exhibit an unresolved split—`communities` and `profile` put `Groups` in Tab 4, while `messages` puts `Messages` in Tab 4.

**PM Decision & Recommendation:** Adopt the **5-tab structure** with **`Inbox` in Tab 4**:

| Slot | Label | Icon Concept | Primary Role & Entry Points |
| :--- | :--- | :--- | :--- |
| **1** | **Home** | `home` | Personalized feed, quick category chips, Today's highlights, **Communities preview strip** (`See all -> Communities`), **Notifications bell** in top bar. |
| **2** | **Explore** | `explore` | Search, multi-filter activity browser, **`List | Map` toggle (EXTROLY Map)**, category tiles, and **Communities switcher/banner** (plus Phase 2 People/Spontaneous tabs). |
| **3** | **Create** *(Central Action)* | `+` (`add` pill/FAB) | Prominent Cobalt Blue central action opening the **3-Step Create Activity** flow (Phase 2: quick choice between *Standard Plan* and *Quick Plan*). |
| **4** | **Inbox** | `chat_bubble` | Unified `Activity Group Chats` & `1:1 Direct Messages` with live unread badge count. *(Why `Inbox` over `Groups`: real-world coordination requires instant message visibility to drive attendance and cut no-shows; `Communities` is discoverable via Home/Explore/Profile without crowding daily logistics.)* |
| **5** | **Profile** | `person` | Identity card, `My Activities` (`Upcoming / Created / Past`), **`Saved Activities`**, **`My Communities`**, **`My Connections`**, **`Safety Centre`** shortcut, and `Settings`. |

**Navigation Rules:**
- Bottom bar remains **fixed** on the 5 top-level tabs and **hides automatically** inside focused sub-flows (Onboarding, Create Activity steps, full-screen Chat Room, Activity Detail CTA bar, Report flow) so primary CTAs (`Join plan`, `Send`, `Publish`) are never obscured.
- **Communities Entry Points:** Accessible in `<= 1 tap` from Home (`Communities` section -> `See all`), Explore (`Communities` pill/shortcut), and Profile (`My Communities` tile).
- **Map Entry Points:** Accessible in `1 tap` from Explore (`Map` pill toggle) and via contextual `View on Map` links inside Activity Detail and Home nearby banners.
- **Notifications & Safety Entry Points:** Bell icon on Home/Explore headers opens Notifications Centre; Safety Shield / Help icon in Profile, Settings, and Activity Detail opens **Safety Centre**.

---

## 22. Safety and Trust Requirements

An India-first consumer meetup platform succeeds or dies on physical safety and women's trust. Every requirement below applies from **MVP Day 1**:

### 22.1 Legal & Privacy Baseline (India DPDP Act, 2023)
- **Strict 18+ Policy (Recommended):** Per DPDP Act Section 2(f) & Section 9, users under 18 require verifiable parental consent and cannot be tracked or profiled. Enforcing `18+` at sign-up protects young users and keeps compliance feasible for a small startup.
- **Data Minimization:** Collect only Name, Email, DOB (age verification only), City/Neighborhood, Bio, Photo, and Interests. **Never** collect Aadhaar, PAN, Passport, or Driving License numbers in MVP—doing so introduces severe storage liability and UIDAI regulatory compliance burdens without preventing social bad actors.
- **Explicit Consent & Account Erasure:** Unbundled consent checkbox at signup; plain-language Privacy Policy; self-serve Account Deletion fulfilling Right to Erasure.

### 22.2 Physical Meetup Safety Guardrails
1. **Public-Venue-Only Enforcement:** Create Activity Step 2 displays an explicit rule banner requiring public venues (*cafes, parks, libraries, sports arenas, community halls*) and blocks common residential/private keywords (`flat no`, `BHK`, `apartment`, `my house`, `my room`, `PG`) with inline warnings plus report flags.
2. **Meet Safely Guide & Pre-Join Checklist:** First 3 times a user joins an activity (and permanently in Safety Centre + Activity Detail safety link), surface 4 actionable rules: *(1) Meet only at busy public spots, (2) Share venue details with a trusted friend/family member outside the app, (3) Keep communication inside EXTROLY chat, (4) Arrange your own commute.*
3. **One-Tap India & Pune Emergency Information:** Accessible from Safety Centre and Active Activity Detail (`Emergency Info` modal):
   - **112** — Pan-India All-in-One Emergency (Police/Fire/Medical)
   - **100** — Pune City Police Control Room
   - **1091** — Women's Helpline (24/7 Maharashtra / Pune)
   - **108** — Emergency Ambulance / Medical
   *(Verified against Pune district / India.gov helpline directories.)*

### 22.3 Profile Integrity & Basic Verification (MVP)
- **Mandatory Email OTP Verification** before publishing, joining, or messaging.
- **Optional Lightweight Selfie / Profile Photo Check (or Phase 1.5):** Basic automated face-present check on profile upload (rejecting blank/meme/celebrity placeholders on primary avatar) and **Verified Email + Completed-Activities Track Record** (`"Hosted 5 plans · 18 attendees"`), building organic behavioral trust without invasive KYC.
- **New-Account Rate Limits:** Newly registered accounts (`<7 days` or `0` attended activities) are limited to hosting max **1 active upcoming activity** and joining max **3 active upcoming activities** simultaneously to prevent spam/mass-fake RSVPs.

### 22.4 Reporting, Blocking & Moderation Workflows
- **1-Tap Reporting:** Every User Profile, Activity, Chat Message, and Community exposes `Report` with reasons (*Harassment / Unwanted Romantic Advances, Unsafe Venue / Private Home, Fake Profile / Catfishing, Commercial Spam, No-Show / Scam, Hate Speech*).
- **Escalation Tiers:**
  - *P0 (Critical Offline Threat / Assault / Minor Risk):* Immediate account freeze/suspension review (`<2 hours` SLA target for on-call founder/ops).
  - *P1 (Harassment / Private Residence Listing / Spam):* Auto-hide at report threshold (`>= 3` unique reporters) + `<12–24h` human ops review.
  - *P2 (Quality / Mild Rudeness / Wrong Category):* Logged for host accountability and private coaching/warnings.
- **Anti-Dating / Anti-Harassment Enforcement:** Explicit Community Guidelines banning unsolicited flirting, creepy DMs, and off-platform WhatsApp/Instagram pressure; repeated reports result in permanent device/email ban.
- **Host Accountability:** Hosts who cancel last-minute (`<4h` before start) 3+ times in 30 days or receive consistent private quality complaints lose hosting privileges temporarily until ops review.

---

## 23. Business Model

> **MVP Directive:** Monetization is **STRICTLY EXCLUDED** from MVP (`₹0` fees, no subscriptions, no ads). Focus 100% on Pune user acquisition, host supply liquidity, real-world attendance, and trust.

### 23.1 Future Monetization Evaluation (Phase 3+)

| Model | Concept | Fit for EXTROLY | Timing & Recommendation |
| :--- | :--- | :--- | :--- |
| **1. Paid Hosted Experiences & Booking Fees** | Verified local instructors/hosts (pottery, board-game cafes, weekend Sahyadri treks, badminton coaching, heritage walks) list paid experiences (`₹299–₹1,500`); EXTROLY takes a transparent platform fee (e.g., `8%–12%` + UPI/gateway cost, benchmarked competitively below Eventbrite's US `3.7% + $1.79` structure). | **HIGHEST FIT.** Aligns revenue directly with successful real-world experiences without taxing casual free peer hangouts. | **Phase 3.** Requires UPI/Razorpay integration, refund rules, GST/TDS compliance, and host KYC. |
| **2. Local Venue & Neighborhood Partnerships** | Curated co-promotions with Pune specialty cafes, board-game lounges, coworking hubs, and sports turfs (sponsored empty off-peak turf slots, `10%` Extroly group discount perks). | **HIGH FIT.** Directly improves venue quality and subsidizes casual activities for price-sensitive Gen Z/students. | **Phase 2.5 / Phase 3.** Start as non-monetary pilot perks in Phase 2 (`"20% off coffee for Extroly table"`), monetize via lead/booking fees in Phase 3. |
| **3. Organizer / Pro Community Tools** | Optional SaaS tools for large commercial clubs (>100 members): recurring series automation, attendee CSV/analytics, co-host delegation, custom waitlist priority. | **MEDIUM FIT.** Avoid Meetup's mistake of paywalling casual community hosts (`$29.99/mo` hurts grassroots growth); keep basic communities free forever and charge only commercial/pro tiers. | **Phase 3.** |
| **4. Consumer Premium Subscription (*Extroly Plus*)** | Optional consumer perks: unlimited saved/priority waitlists, custom travel-city browsing, advanced profile insights, or discounts on paid experiences. | **LOW-MEDIUM FIT (Risky if premature).** Never lock core friendship, messaging, or safety behind paywalls (avoid Bumble-style paywall frustration). | **Phase 3+ / Future.** Only viable once free core loop has deep retention. |
| **5. Display Advertising** | Traditional ad banners in feeds. | **REJECTED.** Erodes trust, clogs mobile UI, and conflicts with DPDP privacy/low-noise brand identity. | **Never / Avoid.** |

---

## 24. MVP vs Phase 2 vs Phase 3 (and Future Ideas)

### 24.1 Ruthless Scope Matrix

| Scope Tier | Objective | Included Capabilities |
| :--- | :--- | :--- |
| **MVP — Initial Launch** *(Months 1–3, Pune)* | Prove people in Pune safely discover, join, attend, and connect around free/informational-cost peer plans. | • Splash + 3-slide Onboarding + 18+ Consent<br>• Email + Password + Email OTP + Reset Password<br>• Lean 4-step Profile Setup + Progressive Completion<br>• Rule-based Home Feed (`Today`, `Recommended`, `Nearby`, `Trending`)<br>• Explore Search, Category/Date/Distance/Free-Split Filters, List/Map Toggle<br>• **MVP EXTROLY Map** (Public activity pins, clustering, preview card, neighborhood privacy)<br>• 3-Step Create Activity (Public venues only, Open or Approval, Cap `2–30`, Informational cost), Edit, Cancel, Join/Leave, Complete<br>• Automated Activity Group Chats + 1:1 Chat (Connections only)<br>• Activity-anchored Profiles & Connection Requests + Block<br>• Lean Curated/Seed Communities (Discover, View, Join/Leave, Linked Plans)<br>• Push/In-app Reminders & Notification Preferences<br>• Profile Hub (`My Activities`, `Saved`, `Connections`, `Communities`)<br>• Safety Centre, Meet Safely Guide, Pune Helplines, Report/Block + Basic Ops Admin Queue |
| **Phase 2 — Social Growth** *(Months 4–7)* | Deepen retention, repeat circles, spontaneous hangouts, and self-serve community Flywheels. | • **Spontaneous Social Discovery (`"I'm Free"` & Quick Plans)** with 1–4h auto-expiry & privacy controls<br>• **Self-Serve Community Creation**, Community Posts Feed, Community Group Chats, Co-moderator roles<br>• **Standalone People Search & Suggested People** (shared hobbies + mutual plans)<br>• **Google & Apple Sign-In**, optional **Phone/SMS OTP**<br>• **Waitlists** with timed claim window when spots open<br>• **In-Person Check-In** (4-digit/QR code host check-in) & Public Host Reliability/Star Reviews<br>• **Non-Connection Message Requests** (rate-limited, opt-in) & Chat Image Sharing<br>• Invite links / QR invites for friends & external share previews<br>• **Map Phase 2:** Quick-Plan pins, `"Search this area"`, Activity Hotspots |
| **Phase 3 — Advanced Platform** *(Months 8–14)* | Monetize via commercial hosted experiences, expand trusted social map, and scale city-to-city. | • **Paid Hosted Experiences**, UPI/Card Checkout (Razorpay), Refunds, Host Dashboard, Earnings & Payouts<br>• **Third-Party Host KYC** (for paid commercial hosts only)<br>• **Map Phase 3:** Opt-in Trusted-Friend Live Location Sharing, **Ghost Mode**, Expiring Location Sessions<br>• **Organizer Pro Tools** (recurring templates, analytics, attendance insights)<br>• Local Venue Partnerships & Sponsored Perks (cafes, turfs)<br>• Safety Arrival Check-In (`"I arrived home safely"` timer) |
| **Future Ideas** *(Post-Month 14)* | Long-term differentiation once multi-city network effects mature. | • AI/ML semantic activity & circle matching<br>• Expansion beyond Pune (Bengaluru, Mumbai, Hyderabad, Delhi NCR, then global)<br>• Multi-language UI (Marathi, Hindi, regional languages)<br>• Campus-verified college circles (`.edu` / `.ac.in` email badges)<br>• Corporate / HR newcomer relocation partnerships<br>• Smart group icebreakers & recurring calendar sync |

---

## 25. KPIs and Success Metrics

EXTROLY optimizes for **real-world social outcomes**—specifically *attended plans* and *repeat participation*—rather than passive screen time or raw downloads.

| Metric | Definition / Formula | Why It Matters (Outcome Focus) | MVP Target Benchmark *(Pune 90-Day Pilot)* |
| :--- | :--- | :--- | :--- |
| **1. Signup Completion Rate** | `(Verified Email Accounts / Onboarding Starts) × 100` | Validates auth/OTP friction and 18+ gate clarity. | `>= 65%` |
| **2. Profile Completion Rate** | `(Users completing 4-step Setup / Verified Accounts) × 100` | Ensures recommendation inputs (3 interests + neighborhood) exist. | `>= 80%` (full optional completion `>= 45%`) |
| **3. Activity Discovery Rate** | `(Active Users viewing >= 1 Activity Detail / WAU) × 100` | Measures feed, Explore, and EXTROLY Map relevance. | `>= 75%` |
| **4. Activity Join Conversion** | `(Unique Users confirming Join or Approval Request / Activity Detail Viewers) × 100` | Measures clarity of listings, trust signals, and venue fit. | `>= 18%` |
| **5. Activity Creation Rate** | `(Unique Users publishing >= 1 Activity in 30d / MAU) × 100` | Measures supply health—whether peers become hosts, not just consumers. | `>= 8%–12%` (aided by early host seeding) |
| **6. Activity Attendance Rate** *(North Star Quality)* | `(Completed Check-ins or Post-Activity "Attended" Confirmations / Confirmed RSVPs) × 100` | Separates real-world impact from flaky online RSVPs. | `>= 70%` |
| **7. Activities Completed (Weekly)** | Total distinct published activities reaching `Completed` state with `>= 2` attendees | Measures real-world liquidity across Pune neighborhoods. | `50+` weekly completed plans in core Pune zones by Month 3 |
| **8. Repeat Participation Rate** | `(Users attending >= 2 distinct Activities within 30 days / Users attending >= 1 Activity) × 100` | Core proof of habit formation and circle building. | `>= 35%` |
| **9. Connections Created** | Avg accepted Connections per attendee after 2+ activities | Measures transition from single meetup to lasting friendship. | `>= 1.5` connections per repeat attendee |
| **10. 7-Day & 30-Day Retention** | `% of Cohort returning and performing meaningful action (browse/chat/join) on D7 / D30` | Validates sustained utility vs one-time curiosity. | D7: `>= 30%`; D30: `>= 16%` |
| **11. Safety Incident & Report Rate** | `(Substantiated Safety Reports / Total Completed Attendances) × 1,000` + `% P0/P1 resolved within SLA` | Safeguards trust, particularly female retention (`>= 40%` target gender balance). | `< 2` incidents per 1,000 attendances; `100%` P0 triaged `<2h` |

---

## 26. Risks and Constraints

| Risk / Constraint | Severity | Impact | Mitigation Strategy |
| :--- | :--- | :--- | :--- |
| **1. Hyper-Local Cold-Start Problem** | **Critical** | Empty Explore/Map in a user's neighborhood kills retention on Day 1. | Concentrate launch strictly in 3–4 dense Pune pockets (KP, Baner, Kothrud, Viman Nagar); seed 20–30 reliable weekly anchor plans with local micro-hosts before open marketing. |
| **2. Dating Creep / Female Safety Incidents** | **Critical** | Unwanted flirting or a single bad offline meetup destroys brand reputation in Pune college/work networks. | Zero swipe mechanics, Approval-required hosting, Public-venue enforcement, active moderation SLA, strict anti-dating guidelines, and immediate block/ban policies. |
| **3. High No-Show ("Flaking") Rate** | **High** | Host shows up alone to a cafe or turf with 4 no-shows and churns permanently. | Small group caps (`4–10`), `T-24h` & `T-2h` reminders, easy 1-tap `Leave` prompt asking users to free spots early, and silent internal reliability tracking. |
| **4. Small-Team Engineering Bandwidth** | **High** | Attempting 315 Stitch screens in v1 stalls launch for 12+ months. | Enforce ruthless MVP boundaries (Section 24); reuse shared UI tokens; skip payments, ML, live friend tracking, and self-serve community CMS in MVP. |
| **5. DPDP Act 2023 Regulatory Risk** | **High** | Collecting under-18 data without verifiable parental consent or hoarding ID documents risks severe penalties (`up to ₹200 Cr`). | Hard `18+` age gate at registration; zero govt-ID collection in MVP; minimal PII + self-serve account erasure. |
| **6. Map Tile & Location API Costs** | **Medium** | Unbounded map loads spike Google Maps / Mapbox bills on thin startup budgets. | Cache Pune viewport tiles/clusters, use Mapbox/MapLibre/OSM-compatible pricing tiers wisely, paginate bounding-box queries, and load map SDK lazily when Map tab/toggle opens. |

---

## 27. Open Questions Requiring Founder Decisions

The following policy, legal, and product scope decisions require explicit founder sign-off prior to beginning the TRD and App Flow:

1. **Minimum Age Policy (`18+` vs `16–17` College Freshers):** Do founders approve a strict **`18+` minimum age policy** for MVP to comply cleanly with India's DPDP Act 2023 without building Aadhaar/DigiLocker verifiable parental consent? *(Recommendation: Yes, strict `18+`.)*
2. **Authentication Methods at Launch:** Do founders confirm **Email + Password + Email OTP** only for MVP, deferring **Google Sign-In, Apple Sign-In, and Phone/SMS OTP** (due to SMS DLT registration/cost and iOS Apple-login pairing mandate) to Phase 2?
3. **Communities in MVP vs Phase 2:** Should MVP ship **Lean Read/Join Seed Communities** (discover curated Pune communities + view/join linked activities, with community creation handled via an ops form) OR include full **Self-Serve Community Creation + Community Group Chat** in MVP at the cost of extra engineering/moderation weeks? *(Recommendation: Lean Read/Join Seed Communities in MVP; full self-serve in Phase 2.)*
4. **Spontaneous `"I'm Free"` Launch Timing:** Do founders confirm deferring the **Spontaneous `"I'm Free"` availability broadcast** to **Phase 2** (using `Today / Tonight` quick filters on Home/Explore in MVP until Pune user density supports live spontaneous matching)?
5. **Host-to-Joiner Pre-Connection 1:1 DMs:** In MVP, should 1:1 Direct Messaging be restricted **strictly to accepted Connections** (meaning activity logistics happen solely inside the Activity Group Chat), OR may a Host message an individual approved/pending joiner directly inside an active plan context? *(Recommendation: Connections-only for 1:1 DMs in MVP; all pre-event coordination stays transparent in Activity Group Chat.)*
6. **Public-Only vs Private/Invite-Only Activities in MVP:** Should MVP exclude truly hidden/invite-only private plans (`hidden from Explore/Map`) to maximize public discovery supply, or support an `"Invite Link Only"` visibility toggle at launch?
7. **Women-Only / Comfort-Specific Activities:** Should hosts in MVP be permitted to tag an activity as **"Women-Only"** (verified/moderated for female safety in India) or keep all activities open/host-approved without gender tags until Phase 2? *(Recommendation: Evaluate carefully—enabling opt-in Women-Only circles hosted by verified women hosts significantly improves female safety adoption in Pune, provided profile gender isn't exposed as a dating filter.)*
8. **Attendance Marking & Reliability Thresholds:** For MVP, should host post-activity attendance marking (`Attended / No-show`) be optional and purely silent/internal, or required before marking an activity complete? Also confirm late-cancel cutoff window (`2 hours` participant / `4 hours` host).
9. **Map SDK Provider:** Confirm preferred map vendor budget for TRD planning (e.g., Google Maps Platform vs Mapbox vs MapLibre + OpenStreetMap/Protomaps tiles for Pune).

---

## 28. Glossary

| Term | Definition in EXTROLY |
| :--- | :--- |
| **Activity / Plan** | A scheduled, time-bound, real-world social gathering hosted at a public venue with a defined category, capacity, and participant rules (e.g., *Sunrise Breathwork in Koregaon Park*). Used interchangeably in user-facing copy as *Plan* or *Activity*. |
| **Activity Group Chat** | An in-app group conversation automatically created when an activity is published, accessible exclusively to the Host and confirmed participants for logistics coordination. |
| **Activity Lifecycle** | The complete progression of an activity through `Draft -> Published (Open / Full) -> In Progress -> Completed -> Archived` (or `Cancelled`). |
| **Approval Required** | A host participation rule where interested users submit a Join Request and wait for explicit Host approval before receiving a spot, exact meetup instructions, and chat access. |
| **Circle** | A user's informal recurring network of trusted real-world friends and connections built through repeated shared activities on EXTROLY (*"Create your own circle"*). |
| **Community** | A persistent interest- or neighborhood-based group (e.g., *KP Morning Runners*) that hosts recurring activities over time. |
| **Connection** | A mutually accepted, platonic 1:1 friendship link between two EXTROLY users, unlocking direct 1:1 chat and mutual-circle visibility. |
| **EXTROLY Map** | EXTROLY's interactive spatial discovery interface showing local activities and clusters on a city map without compromising personal user location privacy. |
| **Ghost Mode** | *(Phase 3)* A privacy control that immediately halts all personal live-location sharing and hides the user's position from all friends on the map. |
| **Host** | The user (peer or organizer) who creates, manages, sets participation rules for, and assumes accountability for an Activity. |
| **Meetup Point / Gate Note** | Specific micro-location instructions at a public venue (e.g., *"Wait near the main gate coffee kiosk"*) revealed only to confirmed participants. |
| **Neighborhood Precision** | A privacy-preserving location standard displaying only broad Pune localities (`Kothrud`, `Baner`) and rounded distances (`~1.5 km`) instead of exact user coordinates or residential addresses. |
| **Open Activity** | An activity join rule where any eligible user can instantly claim an available spot without host review until capacity is reached. |
| **Quick Plan / "I'm Free"** | *(Phase 2)* Ephemeral, time-boxed (`1–4h`) spontaneous social availability status or lightweight same-day hangout card. |
| **Seed Community / Host** | Early curated Pune hobby leaders and communities onboarded prior to public launch to ensure reliable initial activity supply. |

---

## References & Research Sources

1. **Stitch UI References (`docs/design/`):** [Design System](../design/stitch_application_ui_redesign/extroly_design_system.md) and [315-Screen Index](../design/README.md) extracted from `stitch_application_ui_redesign (1).zip` for design tokens, Pune localization patterns, screen coverage, and MVP scoping alignment.
2. **Digital Personal Data Protection (DPDP) Act, 2023 (India):** Sections 2(f) & 9(1), Rule 10 (Under-18 "Child" definition, verifiable parental consent, prohibition on behavioral tracking/targeted ads, up to ₹200 crore penalties) — Ministry of Electronics and Information Technology (MeitY) & legal summaries (`meity.gov.in`, `dpdpa.com`, `ksandk.com`, `taxmann.com`).
3. **Competitor Benchmarks:**
   - **Meetup:** Organizer subscription tiers (`meetup.com`, `kannect.co`, `clubfinder.us`, `eventship.com`).
   - **Eventbrite:** Free vs paid ticket fee structure (`eventbrite.com`).
   - **Bumble For Friends (BFF) & Geneva:** Platonic matching, selfie verification, Plans tab, and Bumble acquisition of Geneva (`bumble.com`, `geneva.com`, `businessinsider.com`, `creatorstackclub.com`).
   - **Snapchat Snap Map:** Default-off location sharing, Ghost Mode durations, and granular audience permissions (`snapchat.com`, `serus.ai`, `3rd-i.com`).
4. **India & Pune Emergency Helplines:** National Emergency (`112`), Pune City Police (`100`), Women's Helpline (`1091`), Emergency Medical/Ambulance (`108`) — (`india.gov.in`, `pune.gov.in`, `pmrda.gov.in`).
