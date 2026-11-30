# SMART ROOM — Madrasa Management System

A multi-device, real-time Cloud Madrasa Management System built with **React 19**, **Vite**, **Tailwind CSS**, and **Google Firebase Cloud Firestore** (`getFirestore`), designed for Sadar Usthads, Teachers, and Students across phones, tablets, and computers.

![SMART ROOM Brand](public/logo-full.jpg)

---

## 🌟 Key Architecture & Features

### 1. Firebase Cloud Firestore Real-Time Synchronization
- Connected to Firebase project `smart-room-d7b8e` with continuous `onSnapshot` listeners.
- Real-time cloud sync across 8 Firestore collections:
  - `madrasas`
  - `teachers`
  - `students`
  - `attendance`
  - `ibadah_records`
  - `homework`
  - `leave_requests`
  - `announcements`
- When any record is added, approved, marked, or updated on any phone, tablet, or PC, all other devices update automatically in real time without refreshing.
- Clean initial sample data is seeded **only if** the `madrasas` collection is completely empty.

### 2. Brand Identity & Visual Theme
- **Brand Mark**: Custom 6-ray radial star SVG mark with a `>` chevron left ray and capsule pill rays.
- **Color Hierarchy**: Deep Forest/Emerald Green (`#064E3B` / `#042F24`) + dark navy accents (`#071326`), vibrant emerald & bright green (`#10B981` / `#22C55E`), soft mint tint (`#F2F8F4`), subtle borders (`#E2ECE6`), and rounded cards (16px–20px radius).
- **Typography**: Plus Jakarta Sans & Outfit.
- **Progressive Web App (PWA)**: Includes `manifest.json`, Service Worker (`public/sw.js`), mobile viewport optimization, and installable standalone app capabilities.

### 3. Super Admin Portal (`/` or `/?view=superadmin`)
- **KPI Summary Cards**: Total Madrasas, Active Portals, Network Students, Network Teachers.
- **Madrasas Directory & Filtering**: Search by name, code, district, or active/suspended status.
- **Onboard New Madrasa Modal**: Capture Madrasa Name, Code (e.g. `SKZ7714`), District, Sadar Usthad Name, Phone, Plan, Expiry Date, Student/Teacher limits, and Admin credentials.
- **Madrasa Card Actions**: Open Admin Page, Copy Admin Link, Share on WhatsApp, Portals & Credentials, Edit, Suspend/Activate toggle, Renew Plan, and Delete. *(Teacher Portal button strictly omitted from Super Admin cards per specification).*
- **Plan Renewals, Broadcasts & Settings**: Manage institutional subscriptions, post network-wide announcements, and inspect Firestore status.

### 4. Madrasa Admin (Sadar Usthad) Login Gate & Dashboard (`/?madrasa=CODE&role=madrasa_admin`)
- **Login Security Gate**: Auto-populates and locks Madrasa Name and Code from URL, validates password against `admin_password` in Firestore.
- **Isolated Admin Dashboard**: All Super Admin / multi-institution controls are hidden; Sadar Usthad manages only their own Madrasa.
- **Single Top Join Link**: Prominent universal registration control at the top with **Copy Join Link** and **Share on WhatsApp** (`/?madrasa=CODE&join=true`).
- **Pending Usthad Approvals Queue**: When an Usthad registers with their selected classes/divisions, the request routes to the Sadar Usthad queue with **Approve & Activate** and **Reject** buttons.
- **Sadar Usthad Supervision Access**: Click **Open Usthad Page** on any teacher to inspect their live class portal, with a **Back to Madrasa Admin** banner.
- **Full Modules**: Overview KPIs, Academic Classes, Student Directory, Faculty List, Attendance Overview, Teacher Check-in, Fees, Exams, Notices, and Settings.

### 5. Universal Single Join Link Landing Page (`/?madrasa=CODE&join=true`)
- Auto-fills and locks Madrasa Name and Madrasa Code.
- Two simple choices: **Usthad** vs. **Are you a Student?**.
- **Usthad Form**: Full Name, Father's Name, Phone/WhatsApp, and dynamic Classes & Divisions (`+ Add Other Class` button). Submits with `approvalStatus: "Pending"`.
- **Student Form**: Name, Parent Name, Phone, Gender (**Boy** / **Girl**), Class & Division, and numeric Class Roll Number.
  - *No manual teacher selection required*: System auto-matches class & division to the assigned Usthad for that Madrasa.
  - Submits with `approvalStatus: "Pending Usthad Approval"` and routes to that Usthad's page.

### 6. Strict Boys-First then Girls Roll Number Sorting
Whenever students are rendered in a Class + Division (on Usthad Portal or Madrasa Admin):
1. **All Boy students first**, sorted in ascending numeric Roll Number order (`1, 2, 3...`)
2. **All Girl students next**, sorted in ascending numeric Roll Number order (`1, 2, 3...`)

### 7. Strict Per-User Page Isolation
- **Usthad Portal (`/?madrasa=CODE&teacher=ID`)**:
  - Shows only this Usthad's classes and students (all other teachers' data hidden).
  - **One separate button per assigned Class + Division** (`Class 5 Division A`, `Class 6 Division A`, etc. — never mixed!).
  - **Pending Student Requests**: Direct **Submit / Accept Request** button that activates student enrollment.
  - **Boys-then-Girls sorted roster** with student cards.
  - **Ibadah Tracker**: Circular completion % ring, submissions count, individual prayer ticks (Fajr, Dhuhr, Asr, Maghrib, Isha, Quran pages, Azkar).
  - **Today's Attendance**: Present/Absent counters, attendance rate ring, one-click Present/Absent buttons, and "Mark All Present" shortcut.
  - **Homework Manager**: Active assignments, due dates, create new homework modal.
  - **Quick Actions & Bottom Navigation**: Home, Check In, Attendance, Menu.
- **Student / Parent Portal (`/?madrasa=CODE&student=ID`)**:
  - Shows only this student's data.
  - **Ibadah Report**: Best Ibadah Performance badge, Rank, Score, Streak counter, interactive 5 Daily Prayers logger (tap to mark Fajr, Dhuhr, Asr, Maghrib, Isha, Quran pages, and Azkar with instant real-time sync).
  - **Attendance History**: Present days, absent days, attendance % ring.
  - **Homework**: Active tasks list and completion status.
  - **Quick Access Grid**: Profile, Attendance, Homework, Ibadah, Fees, Exams, Diary, Leave Request form (submit leave directly to Usthad), Performance, Notices.
  - **Bottom Navigation**: Home, Profile, Attendance, Menu.

### 8. Vercel SPA Configuration (`vercel.json`)
```json
{
  "rewrites": [
    { "source": "/(.*)", "destination": "/index.html" }
  ]
}
```
Ensures direct query links (`/?madrasa=SKZ7714&join=true`, `/?madrasa=SKZ7714&role=madrasa_admin`, etc.) and page reloads work smoothly without 404 errors.

---

## 🚀 Running the Project Locally

```bash
# 1. Install dependencies
npm install

# 2. Start development server
npm run dev

# 3. Build for production
npm run build

# 4. Preview production build
npm run preview
```

## 🌐 Deploy to Vercel

```bash
# Deploy with Vercel CLI
vercel
```
Or push to GitHub:
```bash
git remote add origin https://github.com/sanusadiq04-smart/smart-room.git
git push -u origin main
```
