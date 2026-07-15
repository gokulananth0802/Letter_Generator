import React, { useState } from 'react';

export default function RelievingLetterForm({ addToast }) {
  const [formData, setFormData] = useState({
    employeeName: '',
    address: '',
    designation: '',
    resignationDate: '',
    relievingDate: ''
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

    if (!formData.employeeName.trim()) {
      addToast('danger', 'Employee Name is required.');
      return;
    }

    if (!formData.address.trim()) {
      addToast('danger', 'Address is required.');
      return;
    }

    if (!formData.designation.trim()) {
      addToast('danger', 'Designation is required.');
      return;
    }

    if (!formData.resignationDate) {
      addToast('danger', 'Resignation Date is required.');
      return;
    }

    if (!formData.relievingDate) {
      addToast('danger', 'Relieving Date is required.');
      return;
    }

    const resignation = new Date(formData.resignationDate);
    const relieving = new Date(formData.relievingDate);

    if (resignation > relieving) {
      addToast(
        'danger',
        'Resignation Date cannot be after Relieving Date.'
      );
      return;
    }

    setLoading(true);

    try {
      const response = await fetch('/api/relieving-letter/generate', {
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
          // Non JSON response
        }

        throw new Error(errorMsg);
      }

      const contentDisposition =
        response.headers.get('content-disposition');

      let filename = `${formData.employeeName
        .trim()
        .replace(/[^a-zA-Z0-9_-]/g, '_')}_Relieving_Letter.pdf`;

      if (contentDisposition) {
        const match = contentDisposition.match(
          /filename="?([^"]+)"?/
        );

        if (match && match[1]) {
          filename = match[1];
        }
      }

      const arrayBuffer = await response.arrayBuffer();

      const blob = new Blob([arrayBuffer], {
        type: 'application/pdf'
      });

      const downloadUrl = window.URL.createObjectURL(blob);

      const link = document.createElement('a');

      link.href = downloadUrl;
      link.setAttribute('download', filename);

      document.body.appendChild(link);

      link.click();

      link.parentNode.removeChild(link);

      setTimeout(() => {
        window.URL.revokeObjectURL(downloadUrl);
      }, 1500);

      addToast(
        'success',
        'Relieving Letter generated & downloaded successfully!'
      );
    } catch (error) {
      console.error('Error generating relieving letter:', error);

      addToast(
        'danger',
        error.message ||
          'Server error occurred during PDF generation.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} noValidate>
      <div className="form-row">
        <div className="form-group">
          <label htmlFor="rl-employee-name">
            Employee Name
          </label>

          <input
            type="text"
            id="rl-employee-name"
            name="employeeName"
            placeholder="e.g. John Doe"
            value={formData.employeeName}
            onChange={handleInputChange}
            disabled={loading}
            required
          />
        </div>

        <div className="form-group">
          <label htmlFor="rl-designation">
            Designation
          </label>

          <input
            type="text"
            id="rl-designation"
            name="designation"
            placeholder="e.g. Software Engineer"
            value={formData.designation}
            onChange={handleInputChange}
            disabled={loading}
            required
          />
        </div>
      </div>

      <div className="form-group">
        <label htmlFor="rl-address">
          Address
        </label>

        <textarea
          id="rl-address"
          name="address"
          rows="4"
          placeholder="Enter Employee Address"
          value={formData.address}
          onChange={handleInputChange}
          disabled={loading}
          required
        />
      </div>

      <div className="form-row">
        <div className="form-group">
          <label htmlFor="rl-resignation-date">
            Resignation Date
          </label>

          <input
            type="date"
            id="rl-resignation-date"
            name="resignationDate"
            value={formData.resignationDate}
            onChange={handleInputChange}
            disabled={loading}
            required
          />
        </div>

        <div className="form-group">
          <label htmlFor="rl-relieving-date">
            Relieving Date
          </label>

          <input
            type="date"
            id="rl-relieving-date"
            name="relievingDate"
            value={formData.relievingDate}
            onChange={handleInputChange}
            disabled={loading}
            required
          />
        </div>
      </div>

      <button
        type="submit"
        id="generate-relieving-btn"
        className="btn"
        disabled={loading}
      >
        {loading ? (
          <>
            <span
              className="spinner"
              aria-hidden="true"
            ></span>
            Generating Relieving Letter...
          </>
        ) : (
          'Generate & Download PDF'
        )}
      </button>
    </form>
  );
}