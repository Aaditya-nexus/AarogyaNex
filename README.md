# AI-HMS — Intelligent Health care Management System

[![License: Apache 2.0](https://img.shields.io/badge/License-Apache%202.0-blue.svg)](LICENSE)
[![Status: Production-Grade](https://img.shields.io/badge/Status-Production--Ready-emerald.svg)]()
[![Stack: React + Node + FastAPI](https://img.shields.io/badge/Full--Stack-React%20%7C%20FastAPI%20%7C%20Node-cyan.svg)]()

AI-HMS is a centralized, enterprise-grade AI-powered Hospital Management System. It unites conventional hospital operations (patient registration, doctor scheduling, conflict-free appointment booking, electronic medical records, pharmacy inventory, itemized billing, and bed occupancy) with **10 specialized clinical and operational AI services**.

---

## 🏥 Key Features & Architecture

### 1. Three Core Role-Based Dashboards
- **Admin**: Full hospital overview, doctors and staff management, ward census, pharmacy reorder thresholds, financial billing, operational telemetry, and audit compliance logs.
- **Doctor**: Assigned inpatient and outpatient rosters, full electronic health records (EHR), vital sign trends, consultation documentation, automated SOAP scribing, emergency triage clinical decision support, imaging screening review, and prescription generation.
- **Receptionist**: Fast patient intake registration with auto-generated medical record numbers (`PAT-2024-XXX`), doctor availability schedules, real-time appointment booking with doctor schedule conflict prevention, and invoice receipt generation.

---

### 2. Ten Fully Functional AI Clinical & Operational Modules

1. **AI Receptionist & Multilingual Concierge (`/api/v1/ai/chat`)**
   - Natural language voice interaction via browser Web Speech API.
   - Answers hospital FAQs, clinic hours, insurance policies, and department routing.
   - Multilingual support (English, Spanish, French, German, Chinese, Hindi).
   - Preliminary symptom triage intake with automated safety notices.

2. **AI Emergency Triage Clinical Assistant (`/api/v1/ai/triage`)**
   - Transparent clinical urgency scoring based on blood pressure, pulse, SpO2, temperature, respiratory rate, age, and red flag chief complaints.
   - Factors explanation breakdown and automated station routing (Resuscitation Red Zone, Urgent Yellow Zone, Fast Track Green Zone).

3. **AI Ambient Clinical Scribe (`/api/v1/ai/scribe`)**
   - Voice dictation or dialogue transcript conversion into structured SOAP notes (Subjective, Objective, Assessment, Plan).
   - Physician review interface with one-click electronic sign-off and EHR persistence.

4. **Automated Medical Coding (`/api/v1/ai/coding`)**
   - Maps clinical narratives to ICD-10 diagnostic codes and CPT procedural billing codes.
   - Provides confidence percentages, standardized descriptions, and clinical rationale.

5. **Smart Drug Interaction & Allergy Safety Checker (`/api/v1/ai/drug-safety`)**
   - Cross-checks multi-drug regimens against patient documented allergies (e.g., Penicillin cross-reactivity).
   - Intercepts fatal drug-drug interactions (e.g., Warfarin + NSAID hemorrhage risks, ACEi + Spironolactone hyperkalemia).
   - Validates renal function adjustments against patient eGFR.

6. **AI Medical Imaging Screening Demonstration (`/api/v1/ai/imaging`)**
   - Evaluates digital chest radiographs and CT studies.
   - Extracts cardiothoracic ratio, opacity / consolidation probability, and pleural effusion indicators with transparent research demonstration notices.

7. **Predictive Bed Allocation & Length-of-Stay (LOS) (`/api/v1/ai/bed-prediction`)**
   - Machine learning operational regression model predicting inpatient duration based on primary diagnosis, age, acuity, and comorbidity indices.
   - Ward occupancy forecasting and planned discharge queue.

8. **OPD Appointment No-Show Predictor (`/api/v1/ai/no-show`)**
   - Logistic risk estimation based on historical attendance rates, lead time, day of week, and travel distance.
   - Actionable non-punitive intervention recommendations (SMS confirmations, telehealth alternatives).

9. **Early Clinical Deterioration & Sepsis Warning (`/api/v1/ai/monitoring`)**
   - Standardized National Early Warning Score 2 (NEWS2) algorithm monitoring continuous vitals.
   - Automatic sepsis screening trigger and nursing escalation protocols.

10. **30-Day Hospital Readmission Risk (`/api/v1/ai/readmission`)**
    - LACE+ index calculation (Length of Stay, Acuity of Admission, Charlson Comorbidity, Emergency Department visits).
    - High-risk discharge identification and customized transition-of-care plans.

---

## 💻 Tech Stack

- **Frontend**: React 19, Vite, Tailwind CSS v4, Lucide React icons, Recharts analytics, Canvas Confetti.
- **Backend & API**: Node.js + Express 4 (`server.ts`) with Vite middleware integration; companion Python FastAPI + Pydantic backend (`backend/server.py`).
- **Database**: Document store with automatic JSON disk persistence (`hospital_db.json`) and MongoDB / PostgreSQL adapters.
- **Speech Integration**: Browser Web Speech API (speech recognition and synthesis).

---

## 🚀 Quickstart & Local Installation

### Running with Node.js & Vite (Default In-App Runtime)
```bash
# 1. Install dependencies
npm install

# 2. Start the unified full-stack server on port 3000
npm run dev
```
Open [http://localhost:3000](http://localhost:3000) in your browser.

### Running with Python FastAPI & MongoDB (Optional Backend)
```bash
# 1. Create a Python virtual environment
python3 -m venv venv
source venv/bin/activate

# 2. Install Python requirements
pip install -r backend/requirements.txt

# 3. Start the FastAPI server on port 8000
python3 backend/server.py
```

### Running with Docker Compose
```bash
docker-compose up --build
```

---

## 🔑 Demo Access Profiles

Switch roles instantly from the top-left sidebar switcher:
| Role | Demo Email | Capabilities |
| :--- | :--- | :--- |
| **Admin** | `admin@aihms.org` | Full hospital access, system telemetry, audit compliance logs |
| **Doctor** | `doctor.smith@aihms.org` | Assigned patients, EHR, SOAP scribe, triage, imaging, drug safety |
| **Receptionist** | `reception@aihms.org` | Patient registration, doctor schedule booking, billing receipts |

---

## 🌐 Cloud Deployment Guide

### Deploying Frontend to Vercel
1. Push the codebase to a GitHub repository:
   ```bash
   git init
   git add .
   git commit -m "feat: AI-HMS Initial Release"
   git remote add origin https://github.com/your-username/AI-HMS.git
   git push -u origin main
   ```
2. Import the repository in [Vercel](https://vercel.com).
3. Set Build Command to `npm run build` and Output Directory to `dist`.

### Deploying Backend to Render or Railway
1. Create a Web Service on [Render](https://render.com).
2. Choose Environment: `Python` (or `Node`).
3. Set Start Command: `uvicorn backend.server:app --host 0.0.0.0 --port $PORT`.
4. Add Environment Variable: `MONGODB_URI` pointing to MongoDB Atlas.

---

## 📄 License
This project is licensed under the Apache 2.0 License.
