# UCP WFP — Unified Campaign Platform

Production-ready web application for **WFP Somalia** telecom campaign management:
OBD (outbound voice), SMS, CRBT, M-Survey, Verified Caller ID, Bulk Email, eSIM/SIM
and a real-time analytics dashboard.

- **Backend:** FastAPI + SQLAlchemy 2.0, modular architecture (Routers · Services · Models · Schemas)
- **Database:** SQLite by default, PostgreSQL-ready via `UCP_DATABASE_URL`
- **Frontend:** Responsive HTML5 + custom CSS, Chart.js, Leaflet.js

---

## 1. Quick start

```bash
cd backend
python3 -m venv venv
./venv/bin/pip install -r requirements.txt   # first time only

# Run the server (auto-creates + seeds the database on first boot)
./venv/bin/python -m uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```

Or use the launcher from the project root:

```bash
./start.sh            # http://0.0.0.0:8000
PORT=9000 ./start.sh  # custom port
```

Open **http://localhost:8000** — the dashboard loads with realistic seeded data.

Interactive API docs: **http://localhost:8000/docs**

---

## 2. What gets seeded

The first boot automatically generates a deterministic dataset that reproduces the
exact KPIs of the design spec:

| KPI | Value |
|---|---|
| Total Records | 320 (14 unique dates) |
| OBD / SMS | 180 (56.3%) / 140 (43.8%) |
| Delivery Rate | 51.4% (72 delivered) |
| Answer Rate | 16.7% (30 answered) |
| Avg Duration | 58.4s (30 calls) |
| Failed Rate | 30.9% (99 failed) |
| No Answer | 15.6% (28 records) |
| Others | 50.6% (91 busy/unavail) |
| Campaigns / Senders | 6 / 4 |
| Programme gauges | Relief 28% · Baxnano 27% · VAM 23% · Food 22% |

Reseed at any time:

```bash
curl -X POST "http://localhost:8000/api/system/seed?force=true"
```

---

## 3. Project structure

```
ucp-wfp-platform/
├── backend/
│   ├── app/
│   │   ├── main.py            # FastAPI app, lifespan seeding, static hosting
│   │   ├── config.py          # Settings (env-prefixed with UCP_)
│   │   ├── database.py        # Engine, session, Base, get_db
│   │   ├── models.py          # Campaign, CampaignRecord, AnalyticsSummary, ...
│   │   ├── schemas.py         # Pydantic request/response models
│   │   ├── routers/           # dashboard, campaigns, records, reports, integrations
│   │   └── services/          # analytics_service, campaign_service, seed_service
│   ├── data/                  # SQLite database (auto-created)
│   ├── uploads/               # audience + voice uploads
│   ├── requirements.txt
│   └── run.py
├── frontend/
│   ├── index.html             # SPA shell with all page sections
│   ├── css/styles.css         # Design system / palette
│   └── js/                    # app.js · dashboard.js · create-campaign.js · modules.js
├── start.sh
└── README.md
```

---

## 4. Database models

| Model | Purpose |
|---|---|
| `Campaign` | name, department, interface, sender, charging units, location, schedule, retry, language, status, media paths |
| `CampaignRecord` | per-recipient result: status, duration, programme, geo, interface, sender, date |
| `AnalyticsSummary` | persisted daily aggregate cache |
| `SenderID`, `CrbtRecord`, `SimRecord` | sender registry and weekly CRBT / SIM series |
| `Integration`, `ActivityLog`, `Notification` | platform operations |

### PostgreSQL

```bash
export UCP_DATABASE_URL="postgresql+psycopg2://user:pass@localhost:5432/ucp_wfp"
```

---

## 5. API reference (selected)

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/health` | Service + DB status |
| GET | `/api/v1/dashboard/analytics?interface=OBD\|SMS` | **Phase 1 canonical payload** (see below) |
| GET | `/api/dashboard?interface=OBD\|SMS` | Legacy dashboard payload (module pages) |
| GET | `/api/campaigns` · `/api/campaigns/options` | List campaigns / form option sets |
| POST | `/api/campaigns/launch` | Multipart create + dispatch (audience + voice files) |
| POST | `/api/campaigns` · `PUT/DELETE /api/campaigns/{id}` | CRUD / save as draft |
| GET | `/api/records` | Paginated, filterable call records |
| GET | `/api/reports/summary` · `/api/reports/export` | Aggregations · CSV export |
| GET | `/api/integrations` · `/api/activity-logs` · `/api/notifications` · `/api/senders` | Platform data |
| GET | `/api/system/status` | Telecom interface health |

### `GET /api/v1/dashboard/analytics` response shape

```jsonc
{
  "generated_at": "2026-10-14T...",
  "summary_cards": {
    "total_records": {"value": 320, "display": "320", "subtext": "14 unique dates", "accent": "#0066FF"},
    "delivery_rate": {"display": "51.4%", "subtext": "72 delivered"}, "answer_rate": {...},
    "avg_duration": {"display": "58.4s"}, "failed_rate": {...}, "campaigns": {...},
    "no_answer": {...}, "others": {"display": "50.6%", "subtext": "91 busy/unavail."}
  },
  "interface_overview": {"obd": {"total": 180, "percentage": 56.3}, "sms": {"total": 140, "percentage": 43.8}},
  "daily_volume_trend": [{"date": "2026-10-01", "total": 16}, ...],
  "status_mix": [{"status": "Busy", "count": 40, "color": "#8B5CF6"}, ...],
  "crbt_performance": {"labels": ["W1".."W7"], "active": [...], "failed": [...], "total_active": 38970, "total_failed": 806},
  "sim_performance": {"labels": ["Week 1".."Week 6"], "esim": [...], "physical": [...], "cancelled": [...]},
  "sender_performance": {"senders": [{"name": "WFP-OPS", "answered": 23, "others": 99}, ...]},
  "programme_usage": {"Relief": {"percentage": 28, "count": 90, "total": 320, "threshold": "Getting there"}, ...},
  "programme_trend": {"labels": ["Baxnano","Relief","Food","VAM"], "answered": [...], "others": [...]},
  "location_map": {"center": [5.1521, 46.1996], "locations": [{"name": "Mogadishu", "lat": 2.0469, "lng": 45.3182, "records": 80, "answered": 25}, ...]}
}
```

---

## 6. Create Campaign workflow

1. Fill **Campaign Details** (name, department, schedule now/later, interface, sender ID, charging units, location).
2. Upload the **audience** (`.xlsx` / `.csv`, header-aware, max 50k rows) or download the sample template.
3. For OBD, upload the **voice recording** (`.mp3` / `.wav`); for SMS, enter the message text.
4. Set **retry count** and **language**.
5. **Save as Draft** or **Launch Campaign** — launching simulates dispatch and creates per-recipient records, which immediately feed the dashboard analytics.

---

## 7. Design system

| Token | Value |
|---|---|
| Primary | `#0066FF` |
| Success | `#10B981` |
| Warning | `#F59E0B` |
| Danger | `#EF4444` |
| Purple | `#8B5CF6` |
| Cyan | `#06B6D4` |
| Background | `#F8FAFC` |
| Border | `#E2E8F0` |

Cards use 12–16px radii, subtle borders and soft shadows; layout is fully responsive
from mobile (collapsible sidebar) to ultra-wide.
