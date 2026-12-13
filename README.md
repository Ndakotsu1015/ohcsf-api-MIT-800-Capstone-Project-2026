# OHCSF HRMS: Federal Civil Service Human Resource Management System

A demonstration HRMS for the Office of the Head of the Civil Service of the Federation (Nigeria).
The backend is a **Laravel 11 REST API** and the frontend is an **Angular 22 SPA** with animations.
It is seeded with realistic Nigerian demo data: 37 states, 774 LGAs, 32 ministries, 262 agencies and 640 officers.

> All people, file numbers, IPPIS numbers, NINs, phone numbers and records in the demo data are fictitious.

## Modules

| Module | What it does |
|---|---|
| Dashboard | KPIs, grade-level pyramid, geopolitical-zone spread, gender and age profile, leave mix, posting trend, upcoming retirements, audit feed, latest circulars |
| Staff Directory | Grid and table views, search by name, file no., IPPIS, phone or email, filters (MDA, cadre, grade category, zone, gender, status), CSV nominal-roll export |
| Officer Profile | Bio-data, employment, qualifications, next of kin, career timeline, leave, training, promotions and APER history, passport photo upload |
| Add / Edit Officer | 4-step form with Nigerian validation (11-digit NIN/BVN, `0[789][01]xxxxxxxx` phone), dependent State→LGA, MDA→Department→Unit and Cadre+GL→Designation selects |
| Postings & Transfers | Posting, redeployment, secondment and transfer requests, approve/reject. Approval moves the officer to the new MDA |
| Leave Management | Leave balances, application with live working-day count and relief officer, approvals, "on leave today" |
| Training & Capacity | Programmes (ASCON, PSIN, FTCs, BPP, NITDA…), nominations, attendance, scores, auto-numbered certificates |
| Promotions | Annual exercise with exam and APER scores, a "due for promotion" list (2/3/4 years on grade), one-click recommendation. Approval updates GL, designation and step |
| Performance (APER) | 6-competency evaluation form with live scoring and rating, distribution and competency charts |
| Retirement Planner | 60 years of age or 35 years of service (whichever is earlier), timeline by month, exits by quarter |
| MDAs & Structure | Ministry explorer by sector, department and agency drawer, agency directory |
| Circulars & Memos | HCSF-style circulars with an official letterhead reader and print view |
| Master Data | CRUD for ministries, agencies, departments, cadres, grade levels (GL 01–17, no GL 11), designations, leave types |
| Users & Roles · Audit Trail · Settings | Role-based access, full activity log, password change, light/dark theme |

### Roles (demo logins: password `password`)

| Email | Role | Can |
|---|---|---|
| admin@ohcsf.gov.ng | System Administrator | Everything, including users and the audit trail |
| hos@ohcsf.gov.ng | Head of the Civil Service | Service-wide view, approvals, circulars |
| ps@ohcsf.gov.ng | Permanent Secretary | Approvals, circulars, APER |
| director@ohcsf.gov.ng | Director | Approvals, APER |
| hr@ohcsf.gov.ng | HR Officer | Nominal roll, master data, trainings |
| staff@ohcsf.gov.ng | Staff | Self-service: own profile, leave, trainings, circulars |

## Running locally

Requirements: PHP 8.2+, Composer, Node 20+ (Angular CLI is installed locally in `frontend/`).

```bash
# 1. API
composer install
cp .env.example .env && php artisan key:generate   # SQLite by default
touch database/database.sqlite
php artisan migrate:fresh --seed
php artisan storage:link
php artisan serve                                  # http://127.0.0.1:8000

# 2. Frontend (second terminal)
cd frontend
npm install
npm start                                          # http://localhost:4200 (proxies /api to :8000)
```

Open http://localhost:4200 and click one of the demo-account buttons.

To use MySQL instead, set `DB_CONNECTION=mysql` and the credentials in `.env`, then re-run `migrate:fresh --seed`.

### Tests and build

```bash
php artisan test            # Pest feature tests for the API workflows
cd frontend && npx ng build # production build → frontend/dist/frontend
```

## Architecture

```
app/Http/Controllers/Api/
  CrudController.php          generic list/search/filter/sort/paginate + CRUD with role-based writes
  Concerns/HandlesApproval    approve/reject endpoints with side effects (onApproved)
  Employee, Posting, LeaveRequest, Training, Promotion, Appraisal, Retirement, Dashboard, Lookup, ...
app/Models/Concerns/LogsActivity.php   audit trail on create/update/delete
database/seeders/                       reference data + Nigerian demo workforce (deterministic)
frontend/src/app/
  core/       API client, auth (Sanctum bearer token), guards, interceptor, lookups, toasts, theme
  shared/     icons, generated portraits, charts (Chart.js), modal/drawer, paginator, officer picker, decision dialog
  layout/     shell: animated sidebar, top bar with global search (⌘K), approvals bell, user menu
  features/   one lazy-loaded standalone component per module
```

Angular uses standalone components, signals, zoneless change detection, View Transitions between routes,
and CSS keyframe animations (count-ups, staggered reveals, ring charts, drawers).

## Staff photographs

Officers without a photo get a **generated illustrated portrait**. It is deterministic per officer and reflects
gender, skin tone, gele, hijab, fila or kufi, glasses and attire colours.
Real passport photos can be added in two ways:

1. **Upload**: HR Officer or Admin opens an officer profile and clicks the upload button on the photo.
2. **Bulk for demos**: drop *licensed* photos into `public/staff-photos/male` and `public/staff-photos/female`, then re-seed.
   See `public/staff-photos/README.md`.

The demo deliberately does not attach photos of real, identifiable civil servants to fictitious records.
