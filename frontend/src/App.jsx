import React, { useState } from 'react';
import CertificateForm from './components/CertificateForm';
import AppointmentLetterForm from './components/AppointmentLetterForm';
import ExperienceLetterForm from './components/ExperienceLetterForm';
import RelievingLetterForm from './components/RelievingLetterForm';
import SalaryStructureForm from './components/SalaryStructureForm';
import Toast from './components/Toast';

const DOCUMENT_TYPES = [
  {
    key: 'certificate',
    label: 'Internship Certificate',
    icon: '🎓',
    subtitle: 'Internship Training Certificate Generator'
  },
  {
    key: 'appointment',
    label: 'Appointment Letter',
    icon: '📋',
    subtitle: 'Appointment Letter Generator'
  },
  {
    key: 'experience',
    label: 'Experience Letter',
    icon: '📄',
    subtitle: 'Experience Letter Generator'
  },
  {
    key: 'relieving',
    label: 'Relieving Letter',
    icon: '📑',
    subtitle: 'Relieving Letter Generator'
  },
  {
    key: 'salary',
    label: 'Salary Structure',
    icon: '💰',
    subtitle: 'Salary Structure Generator'
  }
];

export default function App() {
  const [activeDoc, setActiveDoc] = useState('certificate');
  const [toasts, setToasts] = useState([]);

  const addToast = (type, message) => {
    const id = Date.now() + Math.random().toString(36).substr(2, 9);

    setToasts((prev) => [...prev, { id, type, message }]);
  };

  const removeToast = (id) => {
    setToasts((prev) => prev.filter((toast) => toast.id !== id));
  };

  const currentDoc = DOCUMENT_TYPES.find(
    (doc) => doc.key === activeDoc
  );

  return (
    <>
      {/* Background Decoration */}
      <div className="bg-blobs" aria-hidden="true">
        <div className="blob blob-1"></div>
        <div className="blob blob-2"></div>
      </div>

      <div className="app-container">
        <main className="card">

          <header className="header">
            <div className="brand">
              <div className="brand-icon">AS</div>

              <h1 className="brand-name">
                Arpina <span>Solutions</span>
              </h1>
            </div>

            <p className="subtitle">
              HR Portal — {currentDoc.subtitle}
            </p>
          </header>

          {/* Document Selector */}

          <div className="document-selector">
            <label htmlFor="document-type" className="selector-label">
              📑 Select Document
            </label>

            <div className="select-wrapper">
              <select
                id="document-type"
                value={activeDoc}
                onChange={(e) => setActiveDoc(e.target.value)}
                className="document-select"
              >
                {DOCUMENT_TYPES.map((doc) => (
                  <option key={doc.key} value={doc.key}>
                    {doc.icon} {doc.label}
                  </option>
                ))}
              </select>

              <div className="select-arrow">
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                >
                  <path
                    d="M7 10L12 15L17 10"
                    stroke="currentColor"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </div>
            </div>
          </div>

          <section className="form-section">

            {activeDoc === 'certificate' && (
              <CertificateForm addToast={addToast} />
            )}

            {activeDoc === 'appointment' && (
              <AppointmentLetterForm addToast={addToast} />
            )}

            {activeDoc === 'experience' && (
              <ExperienceLetterForm addToast={addToast} />
            )}

            {activeDoc === 'relieving' && (
              <RelievingLetterForm addToast={addToast} />
            )}

            {activeDoc === 'salary' && (
              <SalaryStructureForm addToast={addToast} />
            )}

          </section>

        </main>
      </div>

      <Toast
        toasts={toasts}
        onClose={removeToast}
      />
    </>
  );
}