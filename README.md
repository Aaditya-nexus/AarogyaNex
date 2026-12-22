# 🏥 AarogyaNex — Intelligent Health Care Management System (IHCMS / AI-HMS)

![Version](https://img.shields.io/badge/version-2.4.0-blue.svg)
![Built with](https://img.shields.io/badge/Google%20Maps%20Platform-Places%20%26%20Routes%20API-green.svg)
![Powered by](https://img.shields.io/badge/AI-Gemini%20Maps%20Grounding-orange.svg)

**AarogyaNex** is an intelligent, role-based hospital and healthcare management system designed to streamline patient care, doctor appointments, hospital discovery, and pharmacy searches with wide-range geolocation capabilities.

---

## ✨ Key Features

### 🔐 Role-Based Health Care Login
Secure, tailored access portals for three distinct user roles:
* **Admin Portal:** Password-protected administrative access.
* **Doctor Portal:** Password-protected portal for medical staff.
* **Patient Portal:** Streamlined passwordless sign-in for patients.

| Role | Login ID | Name | Password |
| :--- | :--- | :--- | :--- |
| **Admin** | `ADM-001` | Aaditya Sahay | `adi17` |
| **Doctor** | `DOC-001` | Dr. Sarah Smith | `doc@2026` |
| **Patient** | `PAT-001` | Eleanor Vance | *No Password* |

> *Note: Change or remove demo credentials before deploying to a production environment.*

### 💊 Nearby Pharmacies (Up to 1000 km · All Directions)
* **Live Pharmacy Name & City Search:** Search pharmacies by store name, city/area name, or both, with city-wide Google Maps results and a one-click reset back to GPS nearby.
* **360° Compass Coverage:** Filter across all 8 compass directions (`N, NE, E, SE, S, SW, W, NW`) or select **All Directions (360°)**.
* **Radial Search Zones:** Implements multi-directional radial search zones with direction badges and formatted drive times while respecting the Google Places API (New) 50 km per-circle limit.

### 🗺️ Hospital Finder & Directions (Up to 500 km)
* Wide-range location selectors up to **500 km** with multi-directional search coverage, distance filtering, compass bearings, and **Gemini Maps grounding** range awareness.

### 📅 Appointments & Doctor Search
* **Live Doctor Search:** Search doctors directly by name in the Appointments section.
* **Instant Overview & Booking:** View doctor timings, indicative OPD fees, contact numbers, directions, and book appointments instantly.
* **Location Range:** Supports appointment searches across a **500 km** radius.

### 👥 Project Synopsis & Team Modal
* Dedicated overview and team directory accessible directly from both the **login screen** and the **main dashboard**.

---

## 🛠️ Tech Stack & APIs

Built using modern Google Maps Platform libraries (no legacy `PlacesService`, `DirectionsService`, or `google.maps.Marker` APIs):
* **Maps JavaScript API:** `@vis.gl/react-google-maps` & `AdvancedMarker`
* **Places API (New):** `Place.searchNearby` & `Place.searchByText`
* **Routes API:** `Route.computeRoutes`
* **AI Integration:** Gemini Maps grounding

---

## 🔒 Architecture, Privacy & Compliance

* **API Safety:** Wide-range 500 km / 1000 km searches fan out using bounded `<= 50,000 m` circle zones per request.
* **API Key Security:** Always restrict your Google Maps API key to your HTTP referrers and designated APIs in Google Cloud Console.
* **User Consent:** Real-time geolocation access requires explicit, revocable user consent.
* **Data Handling:** Live Google Maps content is displayed transiently without scraping, bulk caching, or AI model training.
* **Terms & Disclaimers:** Use of Google Maps Platform APIs is subject to the Google Maps Platform Terms of Service and Acceptable Use Policy. *Google Maps Platform is not intended for HIPAA-regulated medical record storage or emergency dispatch routing.*

---

## 👨‍💻 Team

**Created & Architected by:** Aaditya Sahay (*Lead Architect & Full-Stack Engineer*)

* **Aaditya Sahay**
* **Anish Kumar Sinha**
* **Lakshya Kumar**
* **Abhinav Kumar Pandey**
* **Shourya Suman**

---

## 🚀 Getting Started

1. **Clone the repository:**
   ```bash
   git clone [https://github.com/](https://github.com/)<your-username>/<your-repo-name>.git
   cd <your-repo-name>
