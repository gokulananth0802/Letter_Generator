import React, { useState } from 'react';
import * as XLSX from 'xlsx';

/**
 * CertificateForm component.
 * @param {Object} props
 * @param {Function} props.addToast - Function to append a toast message
 */
export default function CertificateForm({ addToast }) {
  const [activeTab, setActiveTab] = useState('single'); // 'single' or 'bulk'
  const [formData, setFormData] = useState({
    name: '',
    regNo: '',
    startDate: '',
    endDate: '',
    domain: '',
    department: '',
    keySkills: ''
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
    // Reset file state if switching back to single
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

        // Verify required columns are present in the first row
        const requiredColumns = ['name', 'regNo', 'startDate', 'endDate', 'domain', 'department', 'keySkills'];
        const firstRowKeys = Object.keys(json[0]);
        const missingCols = requiredColumns.filter(col => !firstRowKeys.includes(col));

        if (missingCols.length > 0) {
          addToast('danger', `Excel file is missing required columns: ${missingCols.join(', ')}`);
          return;
        }

        setExcelData(json);
        setSelectedFile(file);
        addToast('success', `Parsed ${json.length} student rows from "${file.name}" successfully!`);
      } catch (err) {
        console.error('FileReader error:', err);
        addToast('danger', 'Failed to read Excel file. Please try again.');
      }
    };
    reader.readAsArrayBuffer(file);
  };

  const downloadTemplate = () => {
    try {
      const headers = ['name', 'regNo', 'startDate', 'endDate', 'domain', 'department', 'keySkills'];
      const data = [headers];

      const worksheet = XLSX.utils.aoa_to_sheet(data);
      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, 'Template');

      // Polished column widths
      worksheet['!cols'] = [
        { wch: 15 }, // name
        { wch: 12 }, // regNo
        { wch: 12 }, // startDate
        { wch: 12 }, // endDate
        { wch: 25 }, // domain
        { wch: 15 }, // department
        { wch: 25 }  // keySkills
      ];

      const excelBuffer = XLSX.write(workbook, { bookType: 'xlsx', type: 'array' });
      const blob = new Blob([excelBuffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
      const url = URL.createObjectURL(blob);

      const link = document.createElement('a');
      link.href = url;
      link.download = 'students_template.xlsx';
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
      const response = await fetch('https://letter-generator-henna.vercel.app/api/certificate/generate', {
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
          // Fallback if not JSON
        }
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

      addToast('success', 'Certificate generated & downloaded successfully!');
    } catch (error) {
      console.error('Error generating certificate:', error);
      addToast('danger', error.message || 'Server error occurred during certificate generation.');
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
      const response = await fetch('/api/certificate/bulk-generate', {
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
      let filename = 'Internship_Certificates.zip';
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

      addToast('success', 'Bulk certificates ZIP generated & downloaded successfully!');
    } catch (error) {
      console.error('Error generating bulk certificates:', error);
      addToast('danger', error.message || 'Server error occurred during bulk generation.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="certificate-section-wrapper">
      {/* Sub-tabs switcher */}
      <div className="sub-tabs">
        <button
          type="button"
          className={`sub-tab ${activeTab === 'single' ? 'sub-tab--active' : ''}`}
          onClick={() => handleTabChange('single')}
          disabled={loading}
        >
          Single Certificate
        </button>
        <button
          type="button"
          className={`sub-tab ${activeTab === 'bulk' ? 'sub-tab--active' : ''}`}
          onClick={() => handleTabChange('bulk')}
          disabled={loading}
        >
          Bulk Certificate
        </button>
      </div>

      {activeTab === 'single' ? (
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
      ) : (
        <div className="bulk-container">
          <div className="bulk-description">
            Generate multiple certificates at once by uploading student details in an Excel file.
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
                Generating Certificates ZIP...
              </>
            ) : (
              'Generate Certificates ZIP'
            )}
          </button>
        </div>
      )}
    </div>
  );
}
