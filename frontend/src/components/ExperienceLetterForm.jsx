import React, { useState } from 'react';
import * as XLSX from 'xlsx';

export default function ExperienceLetterForm({ addToast }) {
  const [activeTab, setActiveTab] = useState('single'); // 'single' or 'bulk'
  const [formData, setFormData] = useState({
    employeeName: '',
    designation: '',
    joiningDate: '',
    leavingDate: ''
  });

  // Bulk generation state
  const [selectedFile, setSelectedFile] = useState(null);
  const [excelData, setExcelData] = useState([]);
  const [loading, setLoading] = useState(false);

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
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

        // Verify configuration columns match requirement exactly
        const requiredColumns = ['employeeName', 'designation', 'joiningDate', 'leavingDate'];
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
      const headers = ['employeeName', 'designation', 'joiningDate', 'leavingDate'];
      const data = [headers];
      const worksheet = XLSX.utils.aoa_to_sheet(data);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, 'Template');

      worksheet['!cols'] = [
        { wch: 20 }, // employeeName
        { wch: 20 }, // designation
        { wch: 15 }, // joiningDate
        { wch: 15 }  // leavingDate
      ];

      const excelBuffer = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });
      const blob = new Blob([excelBuffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'employees_template.xlsx';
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
        } catch { /* non-JSON response fallback */ }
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

  const handleBulkSubmit = async (e) => {
    e.preventDefault();
    if (!excelData || excelData.length === 0) {
      addToast('danger', 'Please choose a valid Excel file first.');
      return;
    }

    setLoading(true);
    try {
      const response = await fetch('/api/experience-letter/bulk-generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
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
            displayErrors.forEach((err) => addToast('danger', err));
            if (remaining > 0) {
              addToast('danger', `... and ${remaining} more validation errors. Please check your Excel data.`);
            }
            return;
          } else {
            errorMsg = errorData.error || errorMsg;
          }
        } catch { /* non-JSON response fallback */ }
        throw new Error(errorMsg);
      }

      const contentDisposition = response.headers.get('content-disposition');
      let filename = 'Experience_Letters.zip';
      if (contentDisposition) {
        const filenameMatch = contentDisposition.match(/filename="?([^"]+)"?/);
        if (filenameMatch && filenameMatch[1]) filename = filenameMatch[1];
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
      addToast('success', 'Bulk Experience Letters ZIP generated & downloaded successfully!');
    } catch (error) {
      console.error('Error generating bulk experience letters:', error);
      addToast('danger', error.message || 'Server error occurred during bulk generation.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="certificate-section-wrapper">
      {/* Sub-tabs switcher matches CertificateForm layout */}
      <div className="sub-tabs">
        <button
          type="button"
          className={`sub-tab ${activeTab === 'single' ? 'sub-tab--active' : ''}`}
          onClick={() => handleTabChange('single')}
          disabled={loading}
        >
          Single Letter
        </button>
        <button
          type="button"
          className={`sub-tab ${activeTab === 'bulk' ? 'sub-tab--active' : ''}`}
          onClick={() => handleTabChange('bulk')}
          disabled={loading}
        >
          Bulk Letters
        </button>
      </div>

      {activeTab === 'single' ? (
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
      ) : (
        <div className="bulk-container">
          <div className="bulk-description">
            Generate multiple experience letters at once by uploading employee details in an Excel file.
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
                Generating Experience Letters ZIP...
              </>
            ) : (
              'Generate Experience Letters ZIP'
            )}
          </button>
        </div>
      )}
    </div>
  );
}