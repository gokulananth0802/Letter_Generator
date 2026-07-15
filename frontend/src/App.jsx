import React, { useState } from 'react';
import CertificateForm from './components/CertificateForm';
import AppointmentLetterForm from './components/AppointmentLetterForm';
import ExperienceLetterForm from './components/ExperienceLetterForm';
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

  const currentDoc = DOCUMENT_TYPES.find((d) => d.key === activeDoc);

  return (
    <>
      {/* Visual background decorations */}
      <div className="bg-blobs" aria-hidden="true">
        <div className="blob blob-1"></div>
        <div className="blob blob-2"></div>
      </div>

      <div className="app-container">
        <main className="card">
          <header className="header">
            <div className="brand">
              <div className="brand-icon">AS</div>
              <h1 className="brand-name">Arpina <span>Solutions</span></h1>
            </div>
            <p className="subtitle">HR Portal — {currentDoc.subtitle}</p>
          </header>

          {/* Document Type Selector Tabs */}
          <nav className="doc-tabs" aria-label="Document type selector">
            {DOCUMENT_TYPES.map((docType) => (
              <button
                key={docType.key}
                type="button"
                className={`doc-tab ${activeDoc === docType.key ? 'doc-tab--active' : ''}`}
                onClick={() => setActiveDoc(docType.key)}
              >
                <span className="doc-tab-icon">{docType.icon}</span>
                <span className="doc-tab-label">{docType.label}</span>
              </button>
            ))}
          </nav>
          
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
            {activeDoc === 'salary' && (
              <SalaryStructureForm addToast={addToast} />
            )}
          </section>
        </main>
      </div>

      {/* Dynamic Overlay Notifications */}
      <Toast toasts={toasts} onClose={removeToast} />
    </>
  );
}
