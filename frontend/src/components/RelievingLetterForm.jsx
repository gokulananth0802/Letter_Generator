import React, { useState } from 'react';
import * as XLSX from 'xlsx';

export default function RelievingLetterForm({ addToast }) {
  const [activeTab, setActiveTab] = useState('single'); // 'single' or 'bulk'
  const [formData, setFormData] = useState({
    employeeName: '',
    employeeAddress: '',
    employeeId: '',
    designation: '',
    dateOfJoining: '',
    letterDate: '',
    lastWorkingDate: '',
    reasonForSeparation: ''
  });

  // Bulk generation state
  const [selectedFile, setSelectedFile] = useState(null);
  const [excelData, setExcelData] = useState([]);
  const [loading, setLoading] = useState(false);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value
    }));
  };

  const handleTabChange = (tab) => {
    setActiveTab(tab);
    if (tab === 'single') {
      setSelectedFile(null);
      setExcelData([]);
    }
  };

  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const ext = file.name.split('.').pop().toLowerCase();
    if (ext !== 'xlsx' && ext !== 'xls') {
      addToast('danger', 'Please select a valid Excel file (.xlsx or .xls).');
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const data = new Uint8Array(event.target.result);
        const workbook = XLSX.read(data, { type: 'array', cellDates: true });
        const firstSheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[firstSheetName];
        const json = XLSX.utils.sheet_to_json(worksheet);

        if (json.length === 0) {
          addToast('danger', 'The selected Excel file contains no data.');
          return;
        }

        // Verify required columns
        const requiredColumns = [
          'employeeName', 
          'employeeAddress', 
          'employeeId', 
          'designation', 
          'dateOfJoining', 
          'letterDate', 
          'lastWorkingDate', 
          'reasonForSeparation'
        ];
        const firstRowKeys = Object.keys(json[0]);
        const missingCols = requiredColumns.filter(col => !firstRowKeys.includes(col));

        if (missingCols.length > 0) {
          addToast('danger', `Excel file is missing required columns: ${missingCols.join(', ')}`);
          return;
        }

        setExcelData(json);
        setSelectedFile(file);
        addToast('success', `Parsed ${json.length} employee rows from "${file.name}" successfully!`);
      } catch (err) {
        console.error('FileReader error:', err);
        addToast('danger', 'Failed to read Excel file. Please try again.');
      }
    };
    reader.readAsArrayBuffer(file);
  };

  const downloadTemplate = () => {
    try {
      const headers = [
        'employeeName', 
        'employeeAddress', 
        'employeeId', 
        'designation', 
        'dateOfJoining', 
        'letterDate', 
        'lastWorkingDate', 
        'reasonForSeparation'
      ];
      const data = [headers];
      const worksheet = XLSX.utils.aoa_to_sheet(data);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, 'Template');

      worksheet['!cols'] = [
        { wch: 20 }, // employeeName
        { wch: 30 }, // employeeAddress
        { wch: 15 }, // employeeId
        { wch: 20 }, // designation
        { wch: 15 }, // dateOfJoining
        { wch: 15 }, // letterDate
        { wch: 15 }, // lastWorkingDate
        { wch: 25 }  // reasonForSeparation
      ];

      const excelBuffer = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });
      const blob = new Blob([excelBuffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'employees_relieving_template.xlsx';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      addToast('success', 'Excel template downloaded successfully!');
    } catch (err) {
      console.error('Download template error:', err);
      addToast('danger', 'Failed to generate Excel template.');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.employeeName.trim()) {
      addToast('danger', 'Employee Name is required.');
      return;
    }
    if (!formData.employeeId.trim()) {
      addToast('danger', 'Employee ID is required.');
      return;
    }
    if (!formData.designation.trim()) {
      addToast('danger', 'Designation is required.');
      return;
    }
    if (!formData.employeeAddress.trim()) {
      addToast('danger', 'Address is required.');
      return;
    }
    if (!formData.dateOfJoining) {
      addToast('danger', 'Date of Joining is required.');
      return;
    }
    if (!formData.letterDate) {
      addToast('danger', 'Letter Date is required.');
      return;
    }
    if (!formData.lastWorkingDate) {
      addToast('danger', 'Last Working Date is required.');
      return;
    }
    if (!formData.reasonForSeparation.trim()) {
      addToast('danger', 'Reason for Separation is required.');
      return;
    }

    const letter = new Date(formData.letterDate);
    const leaving = new Date(formData.lastWorkingDate);
    if (letter > leaving) {
      addToast('danger', 'Letter Date cannot be after Last Working Date.');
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

      const contentDisposition = response.headers.get('content-disposition');
      let filename = `${formData.employeeName.trim().replace(/[^a-zA-Z0-9_-]/g, '_')}_Relieving_Letter.pdf`;
      if (contentDisposition) {
        const match = contentDisposition.match(/filename="?([^"]+)"?/);
        if (match && match[1]) {
          filename = match[1];
        }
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
      setTimeout(() => {
        window.URL.revokeObjectURL(downloadUrl);
      }, 1500);
      addToast('success', 'Relieving Letter generated & downloaded successfully!');
    } catch (error) {
      console.error('Error generating relieving letter:', error);
      addToast('danger', error.message || 'Server error occurred during PDF generation.');
    } finally {
      setLoading(false);
    }
  };

  const handleBulkSubmit = async (e) => {
    e.preventDefault();
    if (!excelData || excelData.length === 0) {
      addToast('danger', 'Please choose a valid Excel file first.');
      return;
    }

    setLoading(true);
    try {
      const response = await fetch('/api/relieving-letter/bulk-generate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(excelData)
      });

      if (!response.ok) {
        let errorMsg = `Server error (${response.status})`;
        try {
          const errorData = await response.json();
          if (errorData.details && Array.isArray(errorData.details)) {
            const limit = 3;
            const displayErrors = errorData.details.slice(0, limit);
            const remaining = errorData.details.length - limit;
            displayErrors.forEach((err) => {
              addToast('danger', err);
            });
            if (remaining > 0) {
              addToast('danger', `... and ${remaining} more validation errors. Please check your Excel data.`);
            }
            return;
          } else {
            errorMsg = errorData.error || errorMsg;
          }
        } catch {
          // Fallback if not JSON
        }
        throw new Error(errorMsg);
      }

      const contentDisposition = response.headers.get('content-disposition');
      let filename = 'Relieving_Letters.zip';
      if (contentDisposition) {
        const filenameMatch = contentDisposition.match(/filename="?([^"]+)"?/);
        if (filenameMatch && filenameMatch[1]) {
          filename = filenameMatch[1];
        }
      }

      const arrayBuffer = await response.arrayBuffer();
      const blob = new Blob([arrayBuffer], { type: 'application/zip' });
      const downloadUrl = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = downloadUrl;
      link.setAttribute('download', filename);
      document.body.appendChild(link);
      link.click();
      link.parentNode.removeChild(link);
      setTimeout(() => window.URL.revokeObjectURL(downloadUrl), 1500);
      addToast('success', 'Bulk Relieving Letters ZIP generated & downloaded successfully!');
    } catch (error) {
      console.error('Error generating bulk relieving letters:', error);
      addToast('danger', error.message || 'Server error occurred during bulk generation.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="certificate-section-wrapper">
      <div className="sub-tabs">
        <button
          type="button"
          className={`sub-tab ${activeTab === 'single' ? 'sub-tab--active' : ''}`}
          onClick={() => handleTabChange('single')}
          disabled={loading}
        >
          Single Relieving Letter
        </button>
        <button
          type="button"
          className={`sub-tab ${activeTab === 'bulk' ? 'sub-tab--active' : ''}`}
          onClick={() => handleTabChange('bulk')}
          disabled={loading}
        >
          Bulk Relieving Letter
        </button>
      </div>

      {activeTab === 'single' ? (
        <form onSubmit={handleSubmit} noValidate>
          <div className="form-row">
            <div className="form-group">
              <label htmlFor="rl-employee-name">Employee Name</label>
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
              <label htmlFor="rl-employee-id">Employee ID</label>
              <input
                type="text"
                id="rl-employee-id"
                name="employeeId"
                placeholder="e.g. ASPL-2026-045"
                value={formData.employeeId}
                onChange={handleInputChange}
                disabled={loading}
                required
              />
            </div>
          </div>

          <div className="form-row">
            <div className="form-group">
              <label htmlFor="rl-designation">Designation</label>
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
            <div className="form-group">
              <label htmlFor="rl-date-joining">Date of Joining</label>
              <input
                type="date"
                id="rl-date-joining"
                name="dateOfJoining"
                value={formData.dateOfJoining}
                onChange={handleInputChange}
                disabled={loading}
                required
              />
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="rl-address">Address</label>
            <textarea
              id="rl-address"
              name="employeeAddress"
              rows="3"
              placeholder="Enter Employee Address"
              value={formData.employeeAddress}
              onChange={handleInputChange}
              disabled={loading}
              required
            />
          </div>

          <div className="form-row">
            <div className="form-group">
              <label htmlFor="rl-resignation-date">Letter Date</label>
              <input
                type="date"
                id="rl-resignation-date"
                name="letterDate"
                value={formData.letterDate}
                onChange={handleInputChange}
                disabled={loading}
                required
              />
            </div>
            <div className="form-group">
              <label htmlFor="rl-relieving-date">Last Working Date</label>
              <input
                type="date"
                id="rl-relieving-date"
                name="lastWorkingDate"
                value={formData.lastWorkingDate}
                onChange={handleInputChange}
                disabled={loading}
                required
              />
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="rl-reason-separation">Reason for Separation</label>
            <input
              type="text"
              id="rl-reason-separation"
              name="reasonForSeparation"
              placeholder="e.g. Better Career Opportunities / Resignation"
              value={formData.reasonForSeparation}
              onChange={handleInputChange}
              disabled={loading}
              required
            />
          </div>

          <button
            type="submit"
            id="generate-relieving-btn"
            className="btn"
            disabled={loading}
          >
            {loading ? (
              <>
                <span className="spinner" aria-hidden="true"></span>
                Generating Relieving Letter...
              </>
            ) : (
              'Generate & Download PDF'
            )}
          </button>
        </form>
      ) : (
        <div className="bulk-container">
          <div className="bulk-description">
            Generate multiple relieving letters at once by uploading employee details in an Excel file.
          </div>
          <div className="bulk-actions-row">
            <button
              type="button"
              className="btn-secondary"
              onClick={downloadTemplate}
              disabled={loading}
            >
              📥 Download Excel Template
            </button>
            <div className="file-upload-wrapper">
              <label className="file-upload-label">
                📂 Choose Excel File
                <input
                  type="file"
                  accept=".xlsx, .xls"
                  className="file-upload-input"
                  onChange={handleFileChange}
                  disabled={loading}
                />
              </label>
            </div>
          </div>

          {selectedFile && (
            <div className="selected-file-card">
              <div className="selected-file-info">
                <span className="file-icon">📄</span>
                <span className="file-name">{selectedFile.name}</span>
              </div>
              <button
                type="button"
                className="btn-remove-file"
                onClick={() => {
                  setSelectedFile(null);
                  setExcelData([]);
                }}
                disabled={loading}
              >
                ✕
              </button>
            </div>
          )}

          <button
            type="button"
            className="btn"
            onClick={handleBulkSubmit}
            disabled={loading || !selectedFile}
          >
            {loading ? (
              <>
                <span className="spinner" aria-hidden="true"></span>
                Generating Letters ZIP...
              </>
            ) : (
              'Generate Letters ZIP'
            )}
          </button>
        </div>
      )}
    </div>
  );
}