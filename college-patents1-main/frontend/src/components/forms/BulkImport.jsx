import { useState, useRef, useEffect } from 'react';
import ExcelJS from 'exceljs';
import { saveAs } from 'file-saver';
import { Upload, FileSpreadsheet, CheckCircle, AlertCircle, X, Download } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { isValidEmailDomain, getEmailDomainError, DEPARTMENTS } from '../../config/constants';
import api from '../../api/axios';

const BulkImport = ({ isOpen, onClose, onSuccess }) => {
  const [loading, setLoading] = useState(false);
  const [stats, setStats] = useState({ total: 0, success: 0, failed: 0 });
  const [errors, setErrors] = useState([]);
  const [resultData, setResultData] = useState([]);
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef(null);

  const [parsedRows, setParsedRows] = useState([]);
  const [localFailures, setLocalFailures] = useState([]);
  const [fileLoaded, setFileLoaded] = useState(false);
  const [importCompleted, setImportCompleted] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setLoading(false);
      setStats({ total: 0, success: 0, failed: 0 });
      setErrors([]);
      setResultData([]);
      setParsedRows([]);
      setLocalFailures([]);
      setFileLoaded(false);
      setImportCompleted(false);
    }
  }, [isOpen]);

  // Window-level drag detection for external file drags
  useEffect(() => {
    if (!isOpen) return;

    const handleWindowDragEnter = (e) => {
      if (e.dataTransfer?.types?.includes('Files')) {
        e.preventDefault();
        setIsDragging(true);
      }
    };

    const handleWindowDragOver = (e) => {
      if (e.dataTransfer?.types?.includes('Files')) {
        e.preventDefault();
      }
    };

    const handleWindowDragLeave = (e) => {
      // Only hide if leaving the window entirely
      if (e.clientX === 0 && e.clientY === 0) {
        setIsDragging(false);
      }
    };

    const handleWindowDrop = (e) => {
      e.preventDefault();
      setIsDragging(false);
    };

    window.addEventListener('dragenter', handleWindowDragEnter);
    window.addEventListener('dragover', handleWindowDragOver);
    window.addEventListener('dragleave', handleWindowDragLeave);
    window.addEventListener('drop', handleWindowDrop);

    return () => {
      window.removeEventListener('dragenter', handleWindowDragEnter);
      window.removeEventListener('dragover', handleWindowDragOver);
      window.removeEventListener('dragleave', handleWindowDragLeave);
      window.removeEventListener('drop', handleWindowDrop);
    };
  }, [isOpen]);

  const generateResultExcel = async () => {
    const workbook = new ExcelJS.Workbook();
    const worksheet = workbook.addWorksheet('Import Results');

    // Define headers
    const headers = [
      'Row #', 'Status', 'Error Message', 'Email', 'Faculty Name', 'Department', 'Designation',
      'Caste', 'Patent ID', 'Patent Title', 'Co-Applicants', 'Patent Type', 'Approval Type',
      'Filing Date', 'Publishing Date', 'Granting Date', 'Document Link', 'Grant Document Link', 'Authors'
    ];

    // Add header row with styling
    const headerRow = worksheet.addRow(headers);
    headerRow.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    headerRow.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FF4472C4' }
    };
    headerRow.alignment = { vertical: 'middle', horizontal: 'center' };

    // Add data rows
    resultData.forEach((result) => {
      const row = worksheet.addRow([
        result.rowNumber,
        result.status === 'success' ? '✅ SUCCESS' : '❌ FAILED',
        result.error || '',
        result.data['Email'] || result.data['email'] || '',
        result.data['Faculty Name'] || result.data['facultyName'] || '',
        result.data['Department'] || result.data['department'] || '',
        result.data['Designation'] || result.data['designation'] || '',
        result.data['Caste'] || result.data['caste'] || '',
        result.data['Patent ID'] || result.data['patentId'] || '',
        result.data['Patent Title'] || result.data['patentTitle'] || '',
        result.data['Co-Applicants'] || result.data['coApplicants'] || '',
        result.data['Patent Type'] || result.data['patentType'] || '',
        result.data['Approval Type'] || result.data['approvalType'] || '',
        result.data['Filing Date'] || result.data['filingDate'] || '',
        result.data['Publishing Date'] || result.data['publishingDate'] || '',
        result.data['Granting Date'] || result.data['grantingDate'] || '',
        result.data['Document Link'] || result.data['Proof of Publish Link'] || result.data['documentLink'] || '',
        result.data['Grant Document Link'] || result.data['Proof of Grant Link'] || result.data['grantDocumentLink'] || '',
        result.data['Authors'] || result.data['authors'] || ''
      ]);

      // Color code the row
      if (result.status === 'success') {
        row.fill = {
          type: 'pattern',
          pattern: 'solid',
          fgColor: { argb: 'FFC6EFCE' } // Light green
        };
      } else {
        row.fill = {
          type: 'pattern',
          pattern: 'solid',
          fgColor: { argb: 'FFFFC7CE' } // Light red
        };
      }
    });

    // Auto-fit columns
    worksheet.columns.forEach(column => {
      column.width = 15;
    });
    worksheet.getColumn(2).width = 12; // Status
    worksheet.getColumn(3).width = 30; // Error Message

    // Generate and download
    const buffer = await workbook.xlsx.writeBuffer();
    const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    saveAs(blob, `import-results-${new Date().getTime()}.xlsx`);
  };

  const handleFileUpload = async (fileOrEvent) => {
    // Handle both File objects (from drag-drop) and events (from input)
    let file;
    if (fileOrEvent instanceof File) {
      file = fileOrEvent;
    } else {
      file = fileOrEvent.target?.files?.[0];
    }

    if (!file) return;

    setLoading(true);
    setStats({ total: 0, success: 0, failed: 0 });
    setErrors([]);
    setResultData([]);
    setParsedRows([]);
    setLocalFailures([]);
    setFileLoaded(false);
    setImportCompleted(false);

    const reader = new FileReader();
    reader.onload = async (evt) => {
      try {
        const buffer = evt.target.result;
        const workbook = new ExcelJS.Workbook();
        await workbook.xlsx.load(buffer);
        
        const worksheet = workbook.worksheets[0];
        if (!worksheet || worksheet.rowCount <= 1) {
          throw new Error('Sheet is empty');
        }

        const data = [];
        
        // Dynamically detect header row (usually row 1, but row 2 if row 1 contains "FACULTY PATENTS" title)
        let headerRowNumber = 1;
        const firstCellVal = worksheet.getRow(1).getCell(1).value;
        if (firstCellVal && typeof firstCellVal === 'string' && firstCellVal.toLowerCase().includes('faculty patents')) {
          headerRowNumber = 2;
        }

        const headers = worksheet.getRow(headerRowNumber).values; // Note: ExcelJS array is 1-indexed

        worksheet.eachRow((row, rowNumber) => {
          if (rowNumber <= headerRowNumber) return; // skip header and title rows
          const rowData = {};
          row.eachCell((cell, colNumber) => {
            let cellValue = cell.value;
            if (cellValue && typeof cellValue === 'object') {
              if (cellValue.richText) {
                cellValue = cellValue.richText.map(rt => rt.text).join('');
              } else if (cellValue.result !== undefined) {
                cellValue = cellValue.result;
              }
            }
            
            const header = headers[colNumber];
            if (header) {
              rowData[header] = cellValue;
            }
          });
          data.push({ rowData, rowNumber });
        });

        const validPayloads = [];
        const failures = [];
        const newErrors = [];

        for (let i = 0; i < data.length; i++) {
          const { rowData: rawRow, rowNumber } = data[i];

          // Normalize row keys (remove instructions in parentheses)
          const normalizedRow = {};
          Object.keys(rawRow).forEach(key => {
            const cleanKey = key.split('(')[0].trim();
            normalizedRow[cleanKey] = rawRow[key];
          });

          const row = normalizedRow;

          // Robust getter that ignores spaces, casing, and dashes
          const getVal = (...keys) => {
            const rawKeys = Object.keys(row);
            for (let searchKey of keys) {
              const cleanSearchKey = searchKey.toLowerCase().replace(/[^a-z0-9]/g, '');
              for (let rawKey of rawKeys) {
                const cleanRawKey = rawKey.toLowerCase().replace(/[^a-z0-9]/g, '');
                if (cleanSearchKey === cleanRawKey) {
                  return row[rawKey];
                }
              }
            }
            return '';
          };

          const formatDateStr = (val) => {
            if (!val) return '';
            // Handle native ExcelJS date objects
            if (val instanceof Date) {
              // Convert to local YYYY-MM-DD
              return new Date(val.getTime() - val.getTimezoneOffset() * 60000).toISOString().split('T')[0];
            }
            return String(val).trim();
          };

          try {
            const rawEmail = getVal('Email');
            const email = String(rawEmail).trim();

            const patentType = getVal('Patent Type', 'PatentType', 'Type') || 'Utility';
            const approvalType = getVal('Approval Type', 'ApprovalType', 'Status') || 'Published';

            const payload = {
              email: email,
              facultyName: getVal('Faculty Name', 'FacultyName', 'Name', 'Faculty'),
              department: getVal('Department', 'Dept'),
              designation: getVal('Designation', 'Role'),
              caste: getVal('Caste'),
              patentId: getVal('Patent ID', 'PatentId', 'Application No'),
              patentTitle: getVal('Patent Title', 'PatentTitle', 'Title'),
              coApplicants: getVal('Co-Applicants', 'CoApplicants', 'Co Applicants'),
              patentType: patentType,
              approvalType: approvalType,
              filingDate: formatDateStr(getVal('Filing Date', 'FilingDate', 'Filed', 'Date of Filing')),
              publishingDate: formatDateStr(getVal('Publishing Date', 'PublishingDate', 'Published', 'Date of Publication')),
              grantingDate: formatDateStr(getVal('Granting Date', 'GrantingDate', 'Granted', 'Date of Grant')),
              documentLink: getVal('Document Link', 'DocumentLink', 'Proof of Publish Link', 'Proof of Publish'),
              grantDocumentLink: getVal('Grant Document Link', 'GrantDocumentLink', 'Proof of Grant Link', 'Proof of Grant'),
              authors: getVal('Authors', 'Author Position', 'Inventors'),
            };

            // Validate date requirements
            if (!payload.filingDate) {
              throw new Error('Filing date is required');
            }
            if (!payload.publishingDate) {
              throw new Error('Publishing date is required');
            }
            // grantingDate is optional for all patent types

            // Validate email field exists
            if (!payload.email || payload.email.trim() === '') {
              throw new Error('Email is required');
            }

            // Validate email format (basic check)
            if (!payload.email.includes('@') || payload.email.split('@').length !== 2) {
              throw new Error('Invalid email format');
            }

            // Validate email domain (only if domain restriction is configured)
            if (!isValidEmailDomain(payload.email)) {
              throw new Error(getEmailDomainError());
            }

            // Validate facultyName (letters, spaces, dots, numbers allowed for flexibility)
            if (payload.facultyName && !/^[a-zA-Z0-9\s.]*$/.test(String(payload.facultyName))) {
              throw new Error(`Invalid Faculty Name: '${payload.facultyName}'. Must contain letters, numbers, spaces, and dots only.`);
            }

            // Validate coApplicants (letters, spaces, dots, commas, numbers allowed)
            if (payload.coApplicants && !/^[a-zA-Z0-9\s.,]*$/.test(String(payload.coApplicants))) {
              throw new Error(`Invalid Co-Applicants: '${payload.coApplicants}'. Must contain letters, numbers, spaces, dots, and commas only.`);
            }

            // Validate department against allowed values (Case Insensitive)
            if (payload.department) {
              const upperDept = payload.department.trim().toUpperCase();
              if (!DEPARTMENTS.includes(upperDept)) {
                throw new Error(`Invalid department: '${payload.department}'. Must be one of: ${DEPARTMENTS.join(', ')}`);
              }
              payload.department = upperDept;
            } else {
              throw new Error('Department is required');
            }

            validPayloads.push({ payload, rowNumber, rawRow });

          } catch (err) {
            const errorMsg = err.message || 'Validation failed';
            newErrors.push(`Row ${rowNumber}: ${errorMsg}`);
            failures.push({
              rowNumber,
              status: 'failed',
              data: rawRow,
              error: errorMsg
            });
          }
        }

        setParsedRows(validPayloads);
        setLocalFailures(failures);
        setErrors(newErrors);
        setFileLoaded(true);
        setStats({
          total: data.length,
          success: 0,
          failed: failures.length
        });

      } catch (err) {
        console.error('File parsing error', err);
        setErrors(['Failed to parse Excel file. Ensure standard format.']);
      } finally {
        setLoading(false);
        if (fileInputRef.current) fileInputRef.current.value = '';
      }
    };

    reader.readAsArrayBuffer(file);
  };

  const handleUploadToDatabase = async () => {
    if (parsedRows.length === 0) return;
    setLoading(true);
    setErrors([]);

    try {
      const payloadsOnly = parsedRows.map(pr => ({
        ...pr.payload,
        rowNumber: pr.rowNumber
      }));

      const response = await api.post('/form/bulkImport', payloadsOnly);
      const { successful, failed } = response.data;

      // Map successes
      const successResults = parsedRows.filter(pr => 
        successful.some(s => s.rowNumber === pr.rowNumber)
      ).map(pr => ({
        rowNumber: pr.rowNumber,
        status: 'success',
        data: pr.rawRow,
        error: null
      }));

      // Map backend failures
      const backendFailureResults = parsedRows.filter(pr => 
        failed.some(f => f.rowNumber === pr.rowNumber)
      ).map(pr => {
        const backEndErr = failed.find(f => f.rowNumber === pr.rowNumber);
        return {
          rowNumber: pr.rowNumber,
          status: 'failed',
          data: pr.rawRow,
          error: backEndErr?.error || 'Database insert failed'
        };
      });

      // Combine all results
      const allResults = [...localFailures, ...successResults, ...backendFailureResults];
      allResults.sort((a, b) => a.rowNumber - b.rowNumber);

      setResultData(allResults);

      const totalErrors = [
        ...localFailures.map(lf => `Row ${lf.rowNumber}: ${lf.error}`),
        ...backendFailureResults.map(bf => `Row ${bf.rowNumber}: ${bf.error}`)
      ];

      setErrors(totalErrors);
      setStats({
        total: localFailures.length + parsedRows.length,
        success: successResults.length,
        failed: localFailures.length + backendFailureResults.length
      });

      setImportCompleted(true);

      if (successResults.length > 0 && onSuccess) {
        onSuccess();
      }
    } catch (err) {
      console.error('Import upload failed:', err);
      const errorMsg = err.response?.data?.message || err.message || 'Bulk upload failed';
      setErrors([`Upload failed: ${errorMsg}`]);
    } finally {
      setLoading(false);
    }
  };

  const handleModalDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);

    const file = e.dataTransfer.files[0];
    if (file && (file.name.endsWith('.xlsx') || file.name.endsWith('.xls'))) {
      handleFileUpload(file);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" onDrop={handleModalDrop}>
          {/* Full-Screen Drag Overlay */}
          <AnimatePresence>
            {isDragging && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0 }}
                className="absolute inset-0 z-50 bg-slate-900/90 flex flex-col items-center justify-center"
                style={{ willChange: 'opacity' }}
              >
                <div className="flex flex-col items-center gap-6">
                  <div className="p-6 bg-white/10 rounded-3xl border-4 border-dashed border-white/40">
                    <FileSpreadsheet size={80} className="text-white" strokeWidth={1.5} />
                  </div>
                  <div className="text-center">
                    <p className="text-2xl font-semibold text-white mb-2">
                      Drop files here to upload
                    </p>
                    <p className="text-sm text-white/70">
                      Excel files only (.xlsx, .xls)
                    </p>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-black/40 backdrop-blur-sm"
          />

          <motion.div
            initial={{ scale: 0.95, opacity: 0, y: 20 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.95, opacity: 0, y: 20 }}
            className="relative w-full max-w-lg bg-white border border-white/20 shadow-premium rounded-2xl overflow-hidden z-10"
          >
            <div className="bg-gradient-to-r from-slate-50 to-white px-6 py-4 border-b border-slate-200 flex justify-between items-center">
              <h3 className="font-semibold text-slate-900 flex items-center gap-2">
                <div className="p-2 bg-green-50 rounded-lg text-green-600">
                  <FileSpreadsheet size={20} />
                </div>
                Bulk Import Patents
              </h3>
              <button
                onClick={onClose}
                className="p-1 hover:bg-slate-100 rounded-full transition-colors text-slate-500"
              >
                <X size={20} />
              </button>
            </div>

            <div className="p-6 space-y-6 relative">


              {!fileLoaded ? (
                <div className="text-center space-y-4">
                  <p className="text-sm text-slate-500">
                    Upload an Excel file (.xlsx) containing multiple patent records. Ensure column names match the standard format.
                  </p>

                  <input
                    type="file"
                    accept=".xlsx, .xls"
                    ref={fileInputRef}
                    onChange={handleFileUpload}
                    className="hidden"
                    id="bulk-import-modal-input"
                    disabled={loading}
                  />
                  <label
                    htmlFor="bulk-import-modal-input"
                    className={`inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl border-2 border-dashed bg-[#0F1E37]/5 text-[#0F1E37] font-medium hover:bg-[#0F1E37]/10 w-full cursor-pointer transition-all ${loading ? 'opacity-50 cursor-not-allowed' : 'border-[#0F1E37]/20 hover:border-[#0F1E37]/40'}`}
                  >
                    {!loading && <Upload size={20} />}
                    {loading ? 'Processing...' : 'Click to Upload or Drag & Drop Excel File'}
                  </label>
                </div>
              ) : (
                <div className="p-4 bg-slate-50 rounded-xl border border-slate-100 text-sm space-y-4">
                  <div className="flex justify-between items-center mb-3 text-xs font-semibold text-slate-400 uppercase tracking-wider">
                    <span>{importCompleted ? 'Import Completed' : 'File Parsed'}</span>
                    <span>Total Rows: {stats.total}</span>
                  </div>
                  <div className="flex gap-4">
                    <div className="flex-1 flex items-center gap-2 bg-white p-2 rounded-lg border border-green-100 text-green-700 shadow-sm">
                      <CheckCircle size={16} />
                      <div className="flex flex-col leading-none">
                        <span className="font-bold">{importCompleted ? stats.success : parsedRows.length}</span>
                        <span className="text-[10px] opacity-70">{importCompleted ? 'Success' : 'Ready to Import'}</span>
                      </div>
                    </div>
                    <div className="flex-1 flex items-center gap-2 bg-white p-2 rounded-lg border border-red-100 text-red-700 shadow-sm">
                      <AlertCircle size={16} />
                      <div className="flex flex-col leading-none">
                        <span className="font-bold">{importCompleted ? stats.failed : localFailures.length}</span>
                        <span className="text-[10px] opacity-70">{importCompleted ? 'Failed' : 'Validation Errors'}</span>
                      </div>
                    </div>
                  </div>

                  {errors.length > 0 && (
                    <div className="mt-3 pt-3 border-t border-slate-200">
                      <div className="flex items-center justify-between mb-2">
                        <p className="text-xs font-semibold text-red-500">
                          {errors.length} row{errors.length > 1 ? 's' : ''} {importCompleted ? 'failed' : 'failed validation'}:
                        </p>
                        <span className="text-[10px] text-slate-400">{errors.length} error{errors.length > 1 ? 's' : ''}</span>
                      </div>
                      <ul className="text-xs text-red-500 space-y-1 max-h-40 overflow-y-auto custom-scrollbar pr-1">
                        {errors.map((e, i) => {
                          const colonIdx = e.indexOf(':');
                          const rowPart = colonIdx > -1 ? e.slice(0, colonIdx) : `Row ${i + 1}`;
                          const reason = colonIdx > -1 ? e.slice(colonIdx + 1).trim() : e;
                          return (
                            <li key={i} className="flex items-start gap-1.5 bg-red-50 border border-red-100 rounded-lg px-2 py-1.5">
                              <span className="shrink-0 bg-red-500 text-white text-[9px] font-bold px-1.5 py-0.5 rounded-md">{rowPart}</span>
                              <span className="text-red-600">{reason}</span>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  )}

                  {/* Actions Section */}
                  <div className="mt-4 pt-3 border-t border-slate-200 space-y-2">
                    {!importCompleted ? (
                      <>
                        <button
                          onClick={handleUploadToDatabase}
                          disabled={loading || parsedRows.length === 0}
                          className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-gradient-to-r from-[#0F1E37] to-[#A84E20] hover:from-[#1A3050] hover:to-[#8B3A16] disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold rounded-lg shadow-md hover:shadow-lg transition-all"
                        >
                          <Upload size={18} />
                          {loading ? 'Uploading...' : `Upload ${parsedRows.length} Records to Database`}
                        </button>
                        <button
                          onClick={() => {
                            setFileLoaded(false);
                            setParsedRows([]);
                            setLocalFailures([]);
                            setErrors([]);
                          }}
                          disabled={loading}
                          className="w-full flex items-center justify-center gap-2 px-4 py-2 bg-white hover:bg-slate-50 text-slate-700 font-semibold rounded-lg border border-slate-200 transition-all text-xs"
                        >
                          Cancel & Upload Another File
                        </button>
                      </>
                    ) : (
                      <>
                        {resultData.length > 0 && (
                          <button
                            onClick={generateResultExcel}
                            className="w-full flex items-center justify-center gap-2 px-4 py-2.5 bg-[#1A5C30] hover:bg-[#246438] text-white font-semibold rounded-lg shadow-md hover:shadow-lg transition-all"
                          >
                            <Download size={18} />
                            Download Result Report
                          </button>
                        )}
                        <button
                          onClick={() => {
                            setFileLoaded(false);
                            setImportCompleted(false);
                            setParsedRows([]);
                            setLocalFailures([]);
                            setErrors([]);
                            setResultData([]);
                          }}
                          className="w-full flex items-center justify-center gap-2 px-4 py-2 bg-white hover:bg-slate-50 text-slate-700 font-semibold rounded-lg border border-slate-200 transition-all text-xs"
                        >
                          Import Another File
                        </button>
                      </>
                    )}
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};

export default BulkImport;
