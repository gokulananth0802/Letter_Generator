import React, { useState } from 'react';

/**
 * CertificateForm component.
 * @param {Object} props
 * @param {Function} props.addToast - Function to append a toast message
 */
export default function CertificateForm({ addToast }) {
  const [formData, setFormData] = useState({
    name: '',
    regNo: '',
    startDate: '',
    endDate: '',
    domain: '',
    department: '',
    keySkills: ''
  });
  const [loading, setLoading] = useState(false);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    // 1. Client-side Validations
    if (!formData.name.trim()) {
      addToast('danger', 'Student Name is required.');
      return;
    }
    if (!formData.regNo.trim()) {
      addToast('danger', 'Registration Number is required.');
      return;
    }
    if (!formData.startDate) {
      addToast('danger', 'Start Date is required.');
      return;
    }
    if (!formData.endDate) {
      addToast('danger', 'End Date is required.');
      return;
    }
    if (!formData.domain.trim()) {
      addToast('danger', 'Domain Name is required.');
      return;
    }
    if (!formData.department.trim()) {
      addToast('danger', 'Department is required.');
      return;
    }
    if (!formData.keySkills.trim()) {
      addToast('danger', 'Key Skills is required.');
      return;
    }

    const start = new Date(formData.startDate);
    const end = new Date(formData.endDate);
    if (start > end) {
      addToast('danger', 'Start Date cannot be after End Date.');
      return;
    }

    // 2. Call Generation API
    setLoading(true);
    try {
      const response = await fetch('/api/certificate/generate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(formData)
      });

      if (!response.ok) {
        // Handle validation errors from API
        const errorData = await response.json();
        const errorMsg = errorData.details
          ? errorData.details.join(' ')
          : errorData.error || 'Failed to generate PDF';
        throw new Error(errorMsg);
      }

      // 3. Extract filename from Content-Disposition header
      const contentDisposition = response.headers.get('content-disposition');
      let filename = `${formData.name.trim().replace(/[^a-zA-Z0-9_-]/g, '_')}_Internship_Certificate.pdf`;
      if (contentDisposition) {
        const filenameMatch = contentDisposition.match(/filename="?([^"]+)"?/);
        if (filenameMatch && filenameMatch[1]) {
          filename = filenameMatch[1];
        }
      }

      // 4. Download PDF file
      // Use arrayBuffer + explicit MIME type to guarantee binary integrity
      const arrayBuffer = await response.arrayBuffer();
      const blob = new Blob([arrayBuffer], { type: 'application/pdf' });
      const downloadUrl = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = downloadUrl;
      link.setAttribute('download', filename);
      document.body.appendChild(link);
      link.click();
      
      // Cleanup — defer revocation so the browser has time to capture the download
      link.parentNode.removeChild(link);
      setTimeout(() => window.URL.revokeObjectURL(downloadUrl), 1500);

      addToast('success', 'Certificate generated & downloaded successfully!');
    } catch (error) {
      console.error('Error generating certificate:', error);
      addToast('danger', error.message || 'Server error occurred during certificate generation.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} noValidate>
      <div className="form-group">
        <label htmlFor="student-name">Student Name</label>
        <input
          type="text"
          id="student-name"
          name="name"
          placeholder="e.g. Priya Sharma"
          value={formData.name}
          onChange={handleInputChange}
          disabled={loading}
          required
        />
      </div>

      <div className="form-group">
        <label htmlFor="reg-number">Registration Number</label>
        <input
          type="text"
          id="reg-number"
          name="regNo"
          placeholder="e.g. ARP2026-014"
          value={formData.regNo}
          onChange={handleInputChange}
          disabled={loading}
          required
        />
      </div>

      <div className="form-row">
        <div className="form-group">
          <label htmlFor="start-date">Start Date</label>
          <input
            type="date"
            id="start-date"
            name="startDate"
            value={formData.startDate}
            onChange={handleInputChange}
            disabled={loading}
            required
          />
        </div>

        <div className="form-group">
          <label htmlFor="end-date">End Date</label>
          <input
            type="date"
            id="end-date"
            name="endDate"
            value={formData.endDate}
            onChange={handleInputChange}
            disabled={loading}
            required
          />
        </div>
      </div>

      <div className="form-group">
        <label htmlFor="domain-name">Domain Name</label>
        <input
          type="text"
          id="domain-name"
          name="domain"
          placeholder="e.g. Artificial Intelligence & Machine Learning"
          value={formData.domain}
          onChange={handleInputChange}
          disabled={loading}
          required
        />
      </div>

      <div className="form-row">
        <div className="form-group">
          <label htmlFor="department">Department</label>
          <input
            type="text"
            id="department"
            name="department"
            placeholder="e.g. Research & Development"
            value={formData.department}
            onChange={handleInputChange}
            disabled={loading}
            required
          />
        </div>

        <div className="form-group">
          <label htmlFor="key-skills">Key Skills</label>
          <input
            type="text"
            id="key-skills"
            name="keySkills"
            placeholder="e.g. Python, TensorFlow, NLP"
            value={formData.keySkills}
            onChange={handleInputChange}
            disabled={loading}
            required
          />
        </div>
      </div>

      <button type="submit" id="generate-btn" className="btn" disabled={loading}>
        {loading ? (
          <>
            <span className="spinner" aria-hidden="true"></span>
            Generating Certificate...
          </>
        ) : (
          'Generate & Download PDF'
        )}
      </button>
    </form>
  );
}
