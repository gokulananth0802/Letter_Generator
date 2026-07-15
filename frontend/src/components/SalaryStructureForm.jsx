import React, { useState } from 'react';

export default function SalaryStructureForm({ addToast }) {
  const [formData, setFormData] = useState({
    employeeName: '',
    employeeId: '',
    employeeAddress: '',
    basicSalary: ''
  });
  const [loading, setLoading] = useState(false);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!formData.employeeName.trim()) { addToast('danger', 'Employee Name is required.'); return; }
    if (!formData.employeeId.trim()) { addToast('danger', 'Employee ID is required.'); return; }
    if (!formData.employeeAddress.trim()) { addToast('danger', 'Employee Address is required.'); return; }
    if (!formData.basicSalary || isNaN(Number(formData.basicSalary)) || Number(formData.basicSalary) <= 0) {
      addToast('danger', 'Basic Salary must be a positive number.'); return;
    }

    setLoading(true);
    try {
      const response = await fetch('/api/salary-structure/generate', {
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
      let filename = `${formData.employeeName.trim().replace(/[^a-zA-Z0-9_-]/g, '_')}_Salary_Structure.pdf`;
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

      addToast('success', 'Salary Structure generated & downloaded successfully!');
    } catch (error) {
      console.error('Error generating salary structure:', error);
      addToast('danger', error.message || 'Server error occurred during PDF generation.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} noValidate>
      <div className="form-row">
        <div className="form-group">
          <label htmlFor="ss-employee-name">Employee Name</label>
          <input type="text" id="ss-employee-name" name="employeeName" placeholder="e.g. S.Kokila" value={formData.employeeName} onChange={handleInputChange} disabled={loading} required />
        </div>
        <div className="form-group">
          <label htmlFor="ss-employee-id">Employee ID</label>
          <input type="text" id="ss-employee-id" name="employeeId" placeholder="e.g. 11" value={formData.employeeId} onChange={handleInputChange} disabled={loading} required />
        </div>
      </div>

      <div className="form-group">
        <label htmlFor="ss-employee-address">Employee Address</label>
        <textarea id="ss-employee-address" name="employeeAddress" placeholder={"e.g. 2/621-8 SPK Nagar, Kuchipalayam,\nKSR College, Erode Main Road,\nTiruchengode - 637215"} value={formData.employeeAddress} onChange={handleInputChange} disabled={loading} rows={3} required />
      </div>

      <div className="form-group">
        <label htmlFor="ss-basic-salary">Salary Package (Per Annum ₹)</label>
        <input type="number" id="ss-basic-salary" name="basicSalary" placeholder="e.g. 12500" value={formData.basicSalary} onChange={handleInputChange} disabled={loading} required min="1" />
      </div>

      <button type="submit" id="generate-salary-btn" className="btn" disabled={loading}>
        {loading ? (
          <><span className="spinner" aria-hidden="true"></span>Generating Salary Structure...</>
        ) : (
          'Generate & Download PDF'
        )}
      </button>
    </form>
  );
}
