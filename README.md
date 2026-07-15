# Internship Certificate Generation Portal

A full-stack Node.js and React application designed to generate high-quality PDF certificates matching the Arpina Solutions "Internship Training Certificate" template.

## Features

### Frontend (React + Vite)
- **HR Input Dashboard**: A highly polished, responsive form for inputting student details.
- **Glassmorphism Interface**: Sleek dark slate layout (`#0F172A`) with vibrant Arpina orange accents (`#F7941D`), floating glowing background blobs, and smooth state micro-animations.
- **Dynamic File Downloader**: Receives the binary PDF stream and triggers automatic download in the client browser.
- **Validation Alerts**: Includes an interactive toast alert system to catch empty fields or chronological date errors.

### Backend (Express + PDFKit)
- **PDF Generation**: Renders a dynamic PDF certificate including the company logo, ceo signature, centered watermark, custom vector-drawn angled separators, and footer block.
- **Dynamic Text Binding**: Automatically wraps and formats parameters like Student Name, Registration Number, and dates.
- **Date Formatting**: Formats dates to `DD/MM/YYYY`.
- **Validation**: Rejects invalid inputs with descriptive `400 Bad Request` messages.

---

## Installation & Setup

1. **Install Root and Backend Dependencies**:
   ```bash
   npm install
   ```

2. **Install Frontend React Dependencies**:
   ```bash
   cd frontend
   npm install
   cd ..
   ```

3. **Start the Development Portal**:
   Runs both the Express server (port `4000`) and the Vite React Dev Server (port `3000`) concurrently.
   ```bash
   npm run dev
   ```
   *Open [http://localhost:3000/](http://localhost:3000/) in your browser to view the HR Portal.*

---

## Folder Structure

```
letter-generator/
├── server.js                 # Express server and router configuration
├── certificateGenerator.js   # PDFKit rendering logic (geometry, layouts, texts)
├── assets/
│   ├── logo.png               # Arpina Solutions logo (with transparency)
│   └── signature.png          # CEO signature and stamp (with transparency)
├── frontend/                 # React Frontend Application
│   ├── vite.config.js        # Vite config with API proxy
│   ├── index.html            # Entry HTML template with SEO tags
│   ├── package.json          # React dependencies
│   └── src/
│       ├── main.jsx          # React entry point
│       ├── App.jsx           # Main layout structure and state coordinate
│       ├── index.css         # Premium global stylesheets (Outfit & Inter fonts)
│       └── components/
│           ├── CertificateForm.jsx  # Input form logic and validation
│           └── Toast.jsx            # Toast alerts feedback
├── package.json              # Root package configuration
└── README.md
```

---

## API Endpoints

### 1. Health Check
Checks if the backend service is up and running.
- **URL**: `/health`
- **Method**: `GET`
- **Response**:
  ```json
  { "status": "ok" }
  ```

### 2. Generate Certificate
Generates a custom PDF certificate and streams it directly to the client as a download attachment.
- **URL**: `/api/certificates`
- **Method**: `POST`
- **Headers**: `Content-Type: application/json`
- **Request Body**:
  ```json
  {
    "name": "Priya Sharma",
    "regNo": "ARP2026-014",
    "startDate": "2026-01-05",
    "endDate": "2026-04-05"
  }
  ```

#### Success Response
- **Status**: `200 OK`
- **Content-Type**: `application/pdf`
- **Content-Disposition**: `attachment; filename="Priya_Sharma_Internship_Certificate.pdf"`
- **Response Body**: Binary PDF stream.

---

## Image Assets

The logo and signature files are saved in the `assets/` folder:
- `assets/logo.png` — Logo image with transparent background (placed at the top-center and as a faint watermark).
- `assets/signature.png` — CEO signature and company stamp image with transparent background (placed above the CEO details block).

*Note: In the setup phase, these assets were automatically cropped and extracted from the original template image with background transparency.*
