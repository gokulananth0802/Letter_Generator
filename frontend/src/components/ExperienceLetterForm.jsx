import React, { useState } from 'react';

export default function ExperienceLetterForm({ addToast }) {
  const [formData, setFormData] = useState({
    employeeName: '',
    designation: '',
    joiningDate: '',
    leavingDate: ''
  });
  const [loading, setLoading] = useState(false);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!formData.employeeName.trim()) { addToast('danger', 'Employee Name is required.'); return; }
    if (!formData.designation.trim()) { addToast('danger', 'Designation is required.'); return; }
    if (!formData.joiningDate) { addToast('danger', 'Joining Date is required.'); return; }
    if (!formData.leavingDate) { addToast('danger', 'Leaving Date is required.'); return; }

    const start = new Date(formData.joiningDate);
    const end = new Date(formData.leavingDate);
    if (start > end) { addToast('danger', 'Joining Date cannot be after Leaving Date.'); return; }

    setLoading(true);
    try {
      const response = await fetch('/api/experience-letter/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData)
      });

      if (!response.ok) {
        let errorMsg = `Server error (${response.status})`;
        try {
          const errorData = await response.json();
          errorMsg = errorData.details ? errorData.details.join(' ') : errorData.error || errorMsg;
        } catch { /* non-JSON response */ }
        throw new Error(errorMsg);
      }

      const contentDisposition = response.headers.get('content-disposition');
      let filename = `${formData.employeeName.trim().replace(/[^a-zA-Z0-9_-]/g, '_')}_Experience_Letter.pdf`;
      if (contentDisposition) {
        const match = contentDisposition.match(/filename="?([^"]+)"?/);
        if (match && match[1]) filename = match[1];
      }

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

      addToast('success', 'Experience Letter generated & downloaded successfully!');
    } catch (error) {
      console.error('Error generating experience letter:', error);
      addToast('danger', error.message || 'Server error occurred during PDF generation.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} noValidate>
      <div className="form-row">
        <div className="form-group">
          <label htmlFor="el-employee-name">Employee Name</label>
          <input type="text" id="el-employee-name" name="employeeName" placeholder="e.g. Priya Sharma" value={formData.employeeName} onChange={handleInputChange} disabled={loading} required />
        </div>
        <div className="form-group">
          <label htmlFor="el-designation">Designation</label>
          <input type="text" id="el-designation" name="designation" placeholder="e.g. Software Developer" value={formData.designation} onChange={handleInputChange} disabled={loading} required />
        </div>
      </div>

      <div className="form-row">
        <div className="form-group">
          <label htmlFor="el-joining-date">Joining Date</label>
          <input type="date" id="el-joining-date" name="joiningDate" value={formData.joiningDate} onChange={handleInputChange} disabled={loading} required />
        </div>
        <div className="form-group">
          <label htmlFor="el-leaving-date">Leaving Date</label>
          <input type="date" id="el-leaving-date" name="leavingDate" value={formData.leavingDate} onChange={handleInputChange} disabled={loading} required />
        </div>
      </div>

      <button type="submit" id="generate-experience-btn" className="btn" disabled={loading}>
        {loading ? (
          <><span className="spinner" aria-hidden="true"></span>Generating Experience Letter...</>
        ) : (
          'Generate & Download PDF'
        )}
      </button>
    </form>
  );
}
