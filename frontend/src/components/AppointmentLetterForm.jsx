import React, { useState } from 'react';

/**
 * AppointmentLetterForm component.
 * @param {Object} props
 * @param {Function} props.addToast - Function to append a toast message
 */
export default function AppointmentLetterForm({ addToast }) {
  const [formData, setFormData] = useState({
    employeeName: '',
    employeeAddress: '',
    employeeId: '',
    position: '',
    date: '',
    startDate: '',
    salaryAmount: '',
    salaryInWords: ''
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

    // Client-side validation
    if (!formData.employeeName.trim()) {
      addToast('danger', 'Employee Name is required.');
      return;
    }
    if (!formData.employeeAddress.trim()) {
      addToast('danger', 'Employee Address is required.');
      return;
    }
    if (!formData.employeeId.trim()) {
      addToast('danger', 'Employee ID is required.');
      return;
    }
    if (!formData.position.trim()) {
      addToast('danger', 'Position / Job Title is required.');
      return;
    }
    if (!formData.startDate) {
      addToast('danger', 'Employment Start Date is required.');
      return;
    }
    if (!formData.salaryAmount.trim()) {
      addToast('danger', 'Salary Amount is required.');
      return;
    }
    if (!formData.salaryInWords.trim()) {
      addToast('danger', 'Salary in Words is required.');
      return;
    }

    // Call the API
    setLoading(true);
    try {
      const response = await fetch('/api/appointment-letter/generate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(formData)
      });

      if (!response.ok) {
        let errorMsg = `Server error (${response.status})`;
        try {
          const errorData = await response.json();
          errorMsg = errorData.details
            ? errorData.details.join(' ')
            : errorData.error || errorMsg;
        } catch {
          // Response body is not valid JSON (e.g. 502 Bad Gateway)
        }
        throw new Error(errorMsg);
      }

      // Extract filename from Content-Disposition header
      const contentDisposition = response.headers.get('content-disposition');
      let filename = `${formData.employeeName.trim().replace(/[^a-zA-Z0-9_-]/g, '_')}_Appointment_Letter.pdf`;
      if (contentDisposition) {
        const filenameMatch = contentDisposition.match(/filename="?([^"]+)"?/);
        if (filenameMatch && filenameMatch[1]) {
          filename = filenameMatch[1];
        }
      }

      // Download PDF
      const arrayBuffer = await response.arrayBuffer();
      const blob = new Blob([arrayBuffer], { type: 'application/pdf' });
      const downloadUrl = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = downloadUrl;
      link.setAttribute('download', filename);
      document.body.appendChild(link);
      link.click();

      link.parentNode.removeChild(link);
      setTimeout(() => window.URL.revokeObjectURL(downloadUrl), 1500);

      addToast('success', 'Appointment Letter generated & downloaded successfully!');
    } catch (error) {
      console.error('Error generating appointment letter:', error);
      addToast('danger', error.message || 'Server error occurred during PDF generation.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} noValidate>
      <div className="form-row">
        <div className="form-group">
          <label htmlFor="al-employee-name">Employee Name</label>
          <input
            type="text"
            id="al-employee-name"
            name="employeeName"
            placeholder="e.g. Priya Sharma"
            value={formData.employeeName}
            onChange={handleInputChange}
            disabled={loading}
            required
          />
        </div>

        <div className="form-group">
          <label htmlFor="al-employee-id">Employee ID</label>
          <input
            type="text"
            id="al-employee-id"
            name="employeeId"
            placeholder="e.g. 1042"
            value={formData.employeeId}
            onChange={handleInputChange}
            disabled={loading}
            required
          />
        </div>
      </div>

      <div className="form-group">
        <label htmlFor="al-employee-address">Employee Address</label>
        <textarea
          id="al-employee-address"
          name="employeeAddress"
          placeholder="e.g. 12-3-456, Banjara Hills&#10;Hyderabad, Telangana 500034"
          value={formData.employeeAddress}
          onChange={handleInputChange}
          disabled={loading}
          rows={3}
          required
        />
      </div>

      <div className="form-group">
        <label htmlFor="al-position">Position / Job Title</label>
        <input
          type="text"
          id="al-position"
          name="position"
          placeholder="e.g. Software Developer"
          value={formData.position}
          onChange={handleInputChange}
          disabled={loading}
          required
        />
      </div>

      <div className="form-row">
        <div className="form-group">
          <label htmlFor="al-date">Letter Date</label>
          <input
            type="date"
            id="al-date"
            name="date"
            value={formData.date}
            onChange={handleInputChange}
            disabled={loading}
          />
        </div>

        <div className="form-group">
          <label htmlFor="al-start-date">Employment Start Date</label>
          <input
            type="date"
            id="al-start-date"
            name="startDate"
            value={formData.startDate}
            onChange={handleInputChange}
            disabled={loading}
            required
          />
        </div>
      </div>

      <div className="form-row">
        <div className="form-group">
          <label htmlFor="al-salary-amount">Salary (CTC ₹)</label>
          <input
            type="text"
            id="al-salary-amount"
            name="salaryAmount"
            placeholder="e.g. 3,00,000"
            value={formData.salaryAmount}
            onChange={handleInputChange}
            disabled={loading}
            required
          />
        </div>

        <div className="form-group">
          <label htmlFor="al-salary-words">Salary in Words</label>
          <input
            type="text"
            id="al-salary-words"
            name="salaryInWords"
            placeholder="e.g. Three Lakhs"
            value={formData.salaryInWords}
            onChange={handleInputChange}
            disabled={loading}
            required
          />
        </div>
      </div>

      <button type="submit" id="generate-appointment-btn" className="btn" disabled={loading}>
        {loading ? (
          <>
            <span className="spinner" aria-hidden="true"></span>
            Generating Appointment Letter...
          </>
        ) : (
          'Generate & Download PDF'
        )}
      </button>
    </form>
  );
}
