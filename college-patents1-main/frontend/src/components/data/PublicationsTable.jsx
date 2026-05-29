import { useState, useEffect, forwardRef, useImperativeHandle } from "react";
import {
  Search,
  Loader2,
  Trash2,
  AlertCircle,
  Edit,
  FileText,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Inbox,
  LayoutList,
  LayoutGrid,
  X
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import toast from "react-hot-toast";
import api, { getBaseUrl } from "../../api/axios";
import { useAuth } from "../../context/AuthContext";
import { useNavigate } from "react-router-dom";
import EditPublicationModal from "../forms/EditPublicationModal";
import LoadingSkeleton from "../common/LoadingSkeleton";

const openPdfBlob = async (fileUrl) => {
  try {
    // Extract just the /uploads/... path portion regardless of base URL
    let filePath = fileUrl;
    try { filePath = new URL(fileUrl).pathname; } catch {
      /* ignore cleanup error */
    }

    // Call the backend JSON endpoint — IDM cannot intercept JSON responses
    const response = await api.get('/form/pdf-preview', { params: { file: filePath } });
    const { data: base64 } = response.data;

    // Decode base64 → Uint8Array → Blob → blob:// URL
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    const blob = new Blob([bytes], { type: 'application/pdf' });
    const blobUrl = URL.createObjectURL(blob);

    const win = window.open(blobUrl, '_blank');
    setTimeout(() => URL.revokeObjectURL(blobUrl), 30000);
    if (!win) toast.error('Popup blocked — please allow popups for this site.');
  } catch (err) {
    console.error('PDF open error:', err);
    toast.error('Failed to open PDF. Please try again.');
  }
};

const PublicationsTable = forwardRef(({ showActions = false, externalFilters = {} }, ref) => {
  const [viewMode, setViewMode] = useState('table');
  const [globalSearch, setGlobalSearch] = useState("");
  const [globalSearchField, setGlobalSearchField] = useState('all');
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [filters, setFilters] = useState(externalFilters);
  const { user, isAuthenticated, isAnyAdmin } = useAuth();
  const navigate = useNavigate();

  // Sync external filters
  // Sync external filters
  useEffect(() => {
    setFilters(externalFilters);
    setCurrentPage(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [JSON.stringify(externalFilters)]);

  // Pagination state (server-side)
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);
  const [totalRecords, setTotalRecords] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [sortConfig, setSortConfig] = useState({ key: null, direction: 'asc' });

  // Deletion state
  const [deleteId, setDeleteId] = useState(null);

  // Edit state
  const [editItem, setEditItem] = useState(null);
  const [isEditOpen, setIsEditOpen] = useState(false);

  // Expose refresh method and filter state to parent component
  useImperativeHandle(ref, () => ({
    refresh: fetchData,
    getFilters: () => filters,
    getTotalRecords: () => totalRecords,
  }));

  useEffect(() => {
    const timeoutId = setTimeout(() => {
      fetchData();
    }, 400); // 400ms debounce
    return () => clearTimeout(timeoutId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuthenticated, isAnyAdmin, currentPage, itemsPerPage, filters, sortConfig]);

  const fetchData = async () => {
    try {
      // If we already have data, show a subtle overlay instead of full skeleton
      if (data.length > 0) {
        setIsRefreshing(true);
      } else {
        setLoading(true);
      }

      // Use server-side pagination, filtering, sorting
      const response = await api.get("/form/formGet", {
        params: {
          page: currentPage,
          limit: itemsPerPage,
          filters: JSON.stringify(filters),
          sortKey: sortConfig.key || '',
          sortDirection: sortConfig.direction || 'asc'
        }
      });

      // Handle paginated response
      if (response.data.data) {
        setData(response.data.data);
        setTotalRecords(response.data.pagination.total);
        setTotalPages(response.data.pagination.totalPages);
      } else {
        // Backwards compatible: handle non-paginated response
        setData(response.data);
        setTotalRecords(response.data.length);
        setTotalPages(Math.ceil(response.data.length / itemsPerPage));
      }
    } catch (err) {
      setError("Failed to load patents.");
      console.error(err);
    } finally {
      setLoading(false);
      setIsRefreshing(false);
    }
  };

  const handleDeleteClick = (row) => {
    if (!isAuthenticated) {
      navigate("/");
      return;
    }
    setDeleteId(row.id);
  };

  const handleEditClick = (row) => {
    if (!isAuthenticated) {
      navigate("/");
      return;
    }
    setEditItem(row);
    setIsEditOpen(true);
  };

  const confirmDelete = async () => {
    try {
      await api.delete(`/form/deleteEntry/${deleteId}`);
      // Remove from local state
      setData((prev) => prev.filter((item) => item.id !== deleteId));
      setDeleteId(null);
      toast.success("Patent entry deleted successfully");
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to delete patent");
    }
  };

  const handleEditSuccess = () => {
    fetchData(); // Refresh data
    // Modal closes automatically via UploadForm onClose or we can force close here
    setIsEditOpen(false);
    setEditItem(null);
  };

  const requestSort = (key) => {
    let direction = 'asc';
    if (sortConfig.key === key && sortConfig.direction === 'asc') {
      direction = 'desc';
    }
    setSortConfig({ key, direction });
    setCurrentPage(1); // Reset to first page on sort change
  };

  const columns = [
    { key: "facultyName", label: "Faculty Name", minWidth: "190px" },
    { key: "email", label: "Email", minWidth: "160px" },
    { key: "department", label: "Department", minWidth: "130px" },
    { key: "designation", label: "Designation", minWidth: "160px" },
    { key: "caste", label: "Caste", minWidth: "90px" },
    { key: "patentId", label: "Patent ID", minWidth: "150px" },
    { key: "patentTitle", label: "Patent Title", minWidth: "260px" },
    { key: "authors", label: "Author Position", minWidth: "160px" },
    { key: "coApplicants", label: "Co-Applicants", minWidth: "210px" },
    { key: "patentType", label: "Patent Type", minWidth: "130px" },
    { key: "approvalType", label: "Approval Type", minWidth: "140px" },
    { key: "filingDate", label: "Filing Date", minWidth: "130px" },
    { key: "publishingDate", label: "Publishing Date", minWidth: "140px" },
    { key: "grantingDate", label: "Granting Date", minWidth: "130px" },
    { key: "documentLink", label: "Proof of Publish", isLink: true, minWidth: "150px" },
    { key: "grantDocumentLink", label: "Proof of Grant", isLink: true, minWidth: "150px" },
  ];

  const handleFilterChange = (key, value) => {
    setFilters((prev) => ({
      ...prev,
      [key]: value,
    }));
    setCurrentPage(1); // Reset to first page on filter change
  };

  // Unified filtering logic for both Row (table) and Column (card) views
  const filteredItems = data.filter(row => {
    const q = globalSearch.toLowerCase();
    if (!q) return true;

    if (globalSearchField === 'all') {
      return [
        row.facultyName, row.email, row.patentId, row.patentTitle,
        row.department, row.designation, row.caste, row.authors, row.coApplicants,
        row.patentType, row.approvalType, row.filingDate, row.publishingDate, row.grantingDate
      ].some(v => v && String(v).toLowerCase().includes(q));
    } else {
      // For date fields, we might want exact or partial match
      // If the user uses a date picker, q will be YYYY-MM-DD
      // We should check if the row's date includes that string
      const val = row[globalSearchField];
      return val && String(val).toLowerCase().includes(q);
    }
  });

  const currentItems = filteredItems;
  const cardItems = filteredItems;

  const paginate = (pageNumber) => setCurrentPage(pageNumber);

  if (loading && data.length === 0) {
    return <LoadingSkeleton rows={itemsPerPage} />;
  }

  if (error) {
    return <div className="text-center py-20 text-red-500">{error}</div>;
  }

  return (
    <>
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className={`bg-white rounded-xl shadow-xl shadow-slate-400/20 border border-slate-300/50 overflow-hidden flex flex-col h-full relative transition-opacity duration-200 ${isRefreshing ? 'opacity-60 pointer-events-none' : 'opacity-100'}`}
      >
        {isRefreshing && (
          <div className="absolute inset-0 z-30 flex items-center justify-center bg-white/30 backdrop-blur-[1px] rounded-xl">
            <div className="flex items-center gap-2 bg-white/90 border border-slate-200 rounded-lg px-4 py-2 shadow-md">
              <Loader2 size={16} className="animate-spin text-[#2d3a4f]" />
              <span className="text-xs font-semibold text-slate-600">Sorting...</span>
            </div>
          </div>
        )}
        {/* Unified Search and View Toggle Bar */}
        <div className="flex flex-col xl:flex-row items-center justify-between gap-4 px-6 py-4 border-b border-slate-100 bg-slate-50/80">
          <div className="flex items-center gap-3 w-full flex-1">
            <div className="relative flex items-center group w-full bg-white border border-slate-200 rounded-2xl shadow-sm focus-within:ring-2 focus-within:ring-[#2d3a4f]/10 focus-within:border-[#2d3a4f] transition-all">
              <div className="relative border-r border-slate-100 min-w-[140px]">
                <select
                  value={globalSearchField}
                  onChange={e => {
                    setGlobalSearchField(e.target.value);
                    setGlobalSearch(""); // Clear search when field changes
                  }}
                  className="w-full pl-4 pr-10 py-2.5 text-xs font-bold text-[#2d3a4f] bg-slate-100/50 hover:bg-slate-100 transition-colors appearance-none cursor-pointer focus:outline-none rounded-l-2xl"
                >
                  <option value="all">All Fields</option>
                  <option value="patentId">Patent ID</option>
                  <option value="patentTitle">Title</option>
                  <option value="department">Department</option>
                  <option value="designation">Designation</option>
                  <option value="caste">Caste</option>
                  <option value="authors">Author Pos.</option>
                  <option value="coApplicants">Co-Applicants</option>
                  <option value="patentType">Design</option>
                  <option value="filingDate">Filed</option>
                  <option value="publishingDate">Published</option>
                  <option value="grantingDate">Granted</option>
                </select>
                <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400">
                  <ArrowDown size={12} />
                </div>
              </div>

              <div className="flex-1 relative flex items-center">
                <div className="absolute left-4 pointer-events-none text-slate-300">
                  <Search size={16} />
                </div>
                <input
                  type={['filingDate', 'publishingDate', 'grantingDate'].includes(globalSearchField) ? "date" : "text"}
                  placeholder={
                    globalSearchField === 'all'
                      ? "Quick search across all patents..."
                      : `Search by ${columns.find(c => c.key === globalSearchField)?.label || globalSearchField}...`
                  }
                  value={globalSearch}
                  onChange={e => setGlobalSearch(e.target.value)}
                  className="w-full pl-12 pr-10 py-2.5 text-sm bg-transparent focus:outline-none placeholder:text-slate-400 font-medium"
                />
                {globalSearch && (
                  <button
                    onClick={() => setGlobalSearch('')}
                    className="absolute right-3 p-1 hover:bg-slate-100 rounded-full text-slate-400 hover:text-slate-600 transition-colors"
                  >
                    <X size={16} />
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => setViewMode('table')}
              className={`flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-bold border transition-all ${viewMode === 'table'
                  ? 'bg-[#2d3a4f] text-white border-[#2d3a4f] shadow-md shadow-[#2d3a4f]/20'
                  : 'bg-white text-slate-500 border-slate-200 hover:border-[#2d3a4f] hover:text-[#2d3a4f]'
                }`}
            >
              <LayoutList size={17} /> Row View
            </button>
            <button
              onClick={() => setViewMode('card')}
              className={`flex items-center gap-2 px-5 py-2.5 rounded-lg text-sm font-bold border transition-all ${viewMode === 'card'
                  ? 'bg-[#2d3a4f] text-white border-[#2d3a4f] shadow-md shadow-[#2d3a4f]/20'
                  : 'bg-white text-slate-500 border-slate-200 hover:border-[#2d3a4f] hover:text-[#2d3a4f]'
                }`}
            >
              <LayoutGrid size={17} /> Column View
            </button>
          </div>
        </div>

        {viewMode === 'table' ? (
          <div className="overflow-x-auto flex-1">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#2d3a4f] text-[#ffffff] font-bold uppercase tracking-wider text-[10px] border-b border-[#2d3a4f] sticky top-0 z-10">
                <tr>
                  {columns.map((col, index) => (
                    <th
                      key={col.key}
                      className={`px-4 py-3 align-middle font-bold uppercase tracking-wider cursor-pointer transition-colors duration-200 group select-none ${sortConfig.key === col.key ? 'bg-white/10' : 'hover:bg-white/5'} ${index === 0 ? 'rounded-tl-2xl' : ''} ${(!showActions && !isAuthenticated && index === columns.length - 1) ? 'rounded-tr-2xl' : ''}`}
                      style={{ minWidth: col.minWidth }}
                      onClick={() => requestSort(col.key)}
                    >
                      <div className="flex items-center gap-1.5 justify-start">
                        {col.label}
                        <span className="text-white/40">
                          {sortConfig.key === col.key ? (
                            sortConfig.direction === 'asc' ? <ArrowUp size={12} /> : <ArrowDown size={12} />
                          ) : (
                            <ArrowUpDown size={12} className="opacity-0 group-hover:opacity-50 transition-opacity" />
                          )}
                        </span>
                      </div>
                    </th>
                  ))}
                  {(showActions || isAuthenticated) && (
                    <th className="px-4 py-3 w-24 align-middle bg-[#2d3a4f] sticky right-0 z-20 shadow-[-5px_0_10px_-5px_rgb(0,0,0,0.1)] border-b border-[#2d3a4f] font-bold text-[10px] uppercase tracking-wider text-center rounded-tr-2xl">
                      Actions
                    </th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {currentItems.length > 0 ? (
                  currentItems.map((row, index) => {
                    const isOwnEntry = isAuthenticated && user?.userEmail === row.email;

                    return (
                      <tr
                        key={row.id}
                        className={`text-[#1e293b] hover:bg-[#0F1E37]/5 transition-colors duration-150 group cursor-pointer ${index % 2 === 0 ? 'bg-slate-50/50' : 'bg-[#ffffff]'} ${isOwnEntry ? "border-l-[4px] border-l-[#A84E20] shadow-sm" : "border-l-[4px] border-l-transparent hover:border-l-slate-300"
                          }`}
                      >
                        {columns.map((col) => (
                          <td
                            key={`${row.id}-${col.key}`}
                            className="px-4 py-4 text-slate-700 border-b border-slate-50 last:border-0 align-middle"
                          >
                            {col.isLink ? (
                              row[col.key] ? (
                                <button
                                  onClick={() => openPdfBlob(row[col.key].startsWith('http') ? row[col.key] : `${getBaseUrl()}${row[col.key]}`)}
                                  className="text-[#0F1E37] hover:text-[#1A3050] font-medium inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#0F1E37]/5 rounded-full hover:bg-[#0F1E37]/10 transition-colors text-xs border border-[#0F1E37]/10"
                                >
                                  <FileText size={14} className="stroke-[2.5]" /> View
                                </button>
                              ) : (
                                <span className="text-slate-300 ml-2">-</span>
                              )
                            ) : (
                              <div
                                className="whitespace-normal break-words"
                                style={{ minWidth: col.minWidth }}
                              >
                                {col.key === 'email' && isOwnEntry ? (
                                  <span className="font-semibold text-primary-700 flex items-center gap-1">
                                    {row[col.key]}
                                    <span className="text-[10px] bg-primary-100 text-primary-700 px-1.5 py-0.5 rounded shadow-sm border border-primary-200 font-bold">YOU</span>
                                  </span>
                                ) : col.key === 'approvalType' ? (
                                  <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold border shadow-sm ${row[col.key] === 'Granted'
                                    ? 'bg-[#246438]/10 text-[#246438] border-[#246438]/20'
                                    : row[col.key] === 'Published'
                                      ? 'bg-[#0F1E37]/10 text-[#0F1E37] border-[#0F1E37]/20'
                                      : 'bg-[#E8B87A]/20 text-[#A84E20] border-[#E8B87A]/30'
                                    }`}>
                                    <span className={`w-1.5 h-1.5 rounded-full mr-1.5 ${row[col.key] === 'Granted' ? 'bg-[#246438]' : row[col.key] === 'Published' ? 'bg-[#0F1E37]' : 'bg-[#A84E20]'
                                      }`}></span>
                                    {row[col.key] || 'Pending'}
                                  </span>
                                ) : col.key === 'patentType' ? (
                                  <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold border shadow-sm ${row[col.key] === 'Utility'
                                    ? 'bg-[#0F1E37]/10 text-[#0F1E37] border-[#0F1E37]/20'
                                    : row[col.key] === 'Design'
                                      ? 'bg-[#A84E20]/10 text-[#A84E20] border-[#A84E20]/20'
                                      : row[col.key] === 'Plant'
                                        ? 'bg-[#246438]/10 text-[#246438] border-[#246438]/20'
                                        : 'bg-[#E8B87A]/10 text-[#A84E20] border-[#E8B87A]/20'
                                    }`}>
                                    <span className={`w-1.5 h-1.5 rounded-full mr-1.5 ${row[col.key] === 'Utility' ? 'bg-[#0F1E37]' : row[col.key] === 'Design' ? 'bg-[#A84E20]' : row[col.key] === 'Plant' ? 'bg-[#246438]' : 'bg-[#E8B87A]'
                                      }`}></span>
                                    {row[col.key] || 'Utility'}
                                  </span>
                                ) : col.key === 'department' ? (
                                  <span className="inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-semibold bg-cyan-50 text-cyan-700 border border-cyan-200 shadow-sm">
                                    {row[col.key] || <span className="text-slate-300">-</span>}
                                  </span>
                                ) : col.key === 'designation' ? (
                                  <span className="inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-semibold bg-teal-50 text-teal-700 border border-teal-200 shadow-sm">
                                    {row[col.key] || <span className="text-slate-300">-</span>}
                                  </span>
                                ) : col.key === 'caste' ? (
                                  <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold border shadow-sm ${row[col.key] === 'OC' ? 'bg-[#0F1E37]/10 text-[#0F1E37] border-[#0F1E37]/20'
                                    : row[col.key] === 'OBC' ? 'bg-[#0F1E37]/10 text-[#0F1E37] border-[#0F1E37]/20'
                                      : row[col.key] === 'SC' ? 'bg-[#A84E20]/10 text-[#A84E20] border-[#A84E20]/20'
                                        : row[col.key] === 'ST' ? 'bg-[#E8B87A]/20 text-[#A84E20] border-[#E8B87A]/30'
                                          : 'bg-slate-100 text-slate-600 border-slate-200'
                                    }`}>
                                    {row[col.key] || <span className="text-slate-300">-</span>}
                                  </span>
                                ) : col.key === 'patentId' ? (
                                  <span className="inline-flex items-center px-2.5 py-1 rounded-md text-xs font-bold font-mono bg-amber-50 text-amber-700 border border-amber-200 shadow-sm tracking-wide">
                                    {row[col.key] || <span className="text-slate-300">-</span>}
                                  </span>
                                ) : col.key === 'authors' ? (
                                  <span className="inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-semibold bg-[#0F1E37]/5 text-[#0F1E37] border border-[#0F1E37]/10 shadow-sm">
                                    {row[col.key] || <span className="text-slate-300">-</span>}
                                  </span>
                                ) : col.key === 'coApplicants' ? (
                                  <span className="inline-flex flex-wrap gap-1">
                                    {row[col.key]
                                      ? row[col.key].split(/[,;]+/).map((name, i) => (
                                        <span key={i} className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-fuchsia-50 text-fuchsia-700 border border-fuchsia-200 shadow-sm">
                                          {name.trim()}
                                        </span>
                                      ))
                                      : <span className="text-slate-300">-</span>}
                                  </span>
                                ) : col.key === 'facultyName' ? (
                                  <div className="flex items-center gap-2">
                                    <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold text-white shadow-sm flex-shrink-0 ${['bg-[#0F1E37]', 'bg-[#A84E20]', 'bg-[#246438]', 'bg-[#E8B87A]', 'bg-[#42484F]', 'bg-[#1A3050]'][row.facultyName?.length % 6] || 'bg-slate-500'
                                      }`}>
                                      {row.facultyName?.charAt(0) || '?'}
                                    </div>
                                    <span className="font-semibold text-slate-800">{row.facultyName}</span>
                                  </div>
                                ) : (col.key === 'filingDate' || col.key === 'grantingDate' || col.key === 'publishingDate') && row[col.key] ? (
                                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold bg-[#246438]/10 text-[#246438] border border-[#246438]/20 shadow-sm font-mono">
                                    {new Date(row[col.key]).toLocaleDateString()}
                                  </span>
                                ) : (
                                  row[col.key] || <span className="text-slate-300">-</span>
                                )}
                              </div>
                            )}
                          </td>
                        ))}
                        {(showActions || isAuthenticated) && (
                          <td className={`px-4 py-3 text-center sticky right-0 ${index % 2 === 0 ? 'bg-slate-50' : 'bg-[#ffffff]'} group-hover:bg-[#f8fafc] shadow-[-5px_0_10px_-5px_rgb(0,0,0,0.05)] border-l border-transparent z-10`}>
                            <div className="flex items-center justify-center gap-1">
                              {/* Check permissions: Owner OR Admin */}
                              {isAuthenticated &&
                                (isAnyAdmin() || user?.userEmail === row.email) ? (
                                <>
                                  <button
                                    onClick={() => handleEditClick(row)}
                                    className="p-2 text-slate-400 hover:text-[#0F1E37] hover:bg-[#0F1E37]/10 rounded-lg transition-all hover:scale-105 active:scale-95"
                                    title="Edit Entry"
                                    aria-label={`Edit patent ${row.patentTitle || row.patentId}`}
                                  >
                                    <Edit size={16} />
                                  </button>
                                  <button
                                    onClick={() => handleDeleteClick(row)}
                                    className="p-2 text-slate-400 hover:text-red-500 hover:bg-red-50/80 rounded-lg transition-all hover:scale-105 active:scale-95"
                                    title="Delete Entry"
                                    aria-label={`Delete patent ${row.patentTitle || row.patentId}`}
                                  >
                                    <Trash2 size={16} />
                                  </button>
                                </>
                              ) : (
                                <span className="text-slate-200 text-xs px-2">
                                  Read-only
                                </span>
                              )}
                            </div>
                          </td>
                        )}
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td
                      colSpan={columns.length + (showActions || isAuthenticated ? 1 : 0)}
                      className="p-12 text-center"
                    >
                      <div className="flex flex-col items-center justify-center text-slate-400">
                        <div className="w-16 h-16 bg-slate-50 rounded-full flex items-center justify-center mb-4">
                          <Inbox size={32} className="text-slate-300" />
                        </div>
                        <h3 className="text-lg font-semibold text-slate-600 mb-1">No patents found</h3>
                        <p className="text-sm text-slate-500 max-w-xs mx-auto">
                          {Object.keys(filters).length > 0
                            ? "Try adjusting your search filters to find what you're looking for."
                            : "Be the first faculty member to submit a patent entry!"}
                        </p>
                        {Object.keys(filters).length > 0 && (
                          <button
                            onClick={() => setFilters({})}
                            className="mt-4 text-sm text-primary font-medium hover:underline"
                          >
                            Clear all filters
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        ) : (
          /* ── CARD / COLUMN VIEW ── */
          <div className="flex flex-col flex-1 min-h-0 bg-slate-50/30">
            <div className="px-6 py-2 border-b border-slate-100 flex items-center justify-between">
              <div className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">
                Showing <span className="text-slate-600">{cardItems.length}</span> of <span className="text-slate-600">{totalRecords}</span> results
              </div>
            </div>

            {/* Card grid */}
            <div className="overflow-y-auto flex-1 p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {cardItems.length > 0 ? cardItems.map((row, index) => {
                const isOwnEntry = isAuthenticated && user?.userEmail === row.email;
                const avatarColors = ['bg-primary', 'bg-accent', 'bg-gold', 'bg-forest'];
                const avatarColor = avatarColors[row.facultyName?.length % 4] || 'bg-slate-500';
                const fmt = (v) => v ? new Date(v).toLocaleDateString() : null;
                return (
                  <motion.div
                    key={row.id}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.3, delay: index * 0.04 }}
                    className={`rounded-xl border overflow-hidden p-4 flex flex-col gap-3 shadow-sm hover:shadow-md transition-all duration-200 ${isOwnEntry ? 'border-primary/30 bg-primary/5' : 'border-slate-200 bg-white hover:border-primary/20'
                      }`}
                  >
                    {/* Card Header */}
                    <div className="-mx-4 -mt-4 px-4 py-3 flex items-center gap-3 border-b border-[#1B3260]" style={{ background: 'linear-gradient(135deg, #0F1E37, #1B3260)' }}>
                      <div className={`w-12 h-12 rounded-full flex items-center justify-center text-lg font-bold text-white shadow-md flex-shrink-0 border-2 border-white/20 ${avatarColor}`}>
                        {row.facultyName?.charAt(0) || '?'}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="font-bold text-white text-base truncate tracking-wide">{row.facultyName || '-'}</div>
                        <div className="text-sm text-[#E8B87A] opacity-90 truncate">{row.email || '-'}</div>
                      </div>
                      {isOwnEntry && <span className="ml-auto text-[10px] bg-[#E8B87A] text-[#0F1E37] px-2 py-1 rounded font-bold shadow-sm">YOU</span>}
                    </div>

                    {/* Fields */}
                    <div className="flex flex-col gap-1.5 text-xs">
                      {[
                        { label: 'Patent ID', value: row.patentId, badge: 'bg-gold/20 text-accent border-gold/40 font-mono font-bold' },
                        { label: 'Title', value: row.patentTitle, badge: 'bg-primary/10 text-primary border-primary/20 font-medium' },
                        { label: 'Department', value: row.department, badge: 'bg-forest/10 text-forest border-forest/20' },
                        { label: 'Designation', value: row.designation, badge: 'bg-accent/10 text-accent border-accent/20' },
                        { label: 'Caste', value: row.caste, badge: 'bg-slate-100 text-slate-600 border-slate-200' },
                        { label: 'Author Pos.', value: row.authors, badge: 'bg-gold/10 text-gold border-gold/20' },
                      ].map(({ label, value, badge }) => (
                        <div key={label} className="flex items-center gap-2">
                          <span className="text-slate-400 font-medium w-24 flex-shrink-0">{label}</span>
                          <span className={`inline-flex items-center px-2 py-0.5 rounded border text-xs break-all ${badge}`}>{value || <span className="text-slate-300">-</span>}</span>
                        </div>
                      ))}

                      {/* Co-Applicants */}
                      {row.coApplicants && (
                        <div className="flex items-start gap-2 pt-0.5">
                          <span className="text-slate-400 font-medium w-24 flex-shrink-0 mt-0.5">Co-Applicants</span>
                          <span className="inline-flex flex-wrap gap-1">
                            {row.coApplicants.split(/[,;]+/).map((n, i) => (
                              <span key={i} className="px-2 py-0.5 rounded-full text-xs font-medium bg-primary/10 text-primary border border-primary/20">{n.trim()}</span>
                            ))}
                          </span>
                        </div>
                      )}

                      {/* Badges row */}
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold border ${row.patentType === 'Utility' ? 'bg-primary/10 text-primary border-primary/20'
                          : row.patentType === 'Design' ? 'bg-accent/10 text-accent border-accent/20'
                            : 'bg-gold/10 text-gold border-gold/20'
                          }`}>
                          <span className="w-1.5 h-1.5 rounded-full bg-current"></span>
                          {row.patentType || 'Utility'}
                        </span>
                        <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold border ${row.approvalType === 'Granted' ? 'bg-forest/10 text-forest border-forest/30'
                          : row.approvalType === 'Published' ? 'bg-primary/10 text-primary border-primary/20'
                            : 'bg-gold/20 text-accent border-gold/40'
                          }`}>
                          <span className="w-1.5 h-1.5 rounded-full bg-current"></span>
                          {row.approvalType || 'Pending'}
                        </span>
                      </div>

                      {/* Dates */}
                      <div className="flex flex-wrap gap-1.5 mt-1">
                        {fmt(row.filingDate) && <span className="px-2 py-0.5 rounded-md bg-[#246438]/10 text-[#246438] border border-[#246438]/20 font-mono text-[11px]">Filed: {fmt(row.filingDate)}</span>}
                        {fmt(row.publishingDate) && <span className="px-2 py-0.5 rounded-md bg-[#246438]/10 text-[#246438] border border-[#246438]/20 font-mono text-[11px]">Published: {fmt(row.publishingDate)}</span>}
                        {fmt(row.grantingDate) && <span className="px-2 py-0.5 rounded-md bg-[#246438]/10 text-[#246438] border border-[#246438]/20 font-mono text-[11px]">Granted: {fmt(row.grantingDate)}</span>}
                      </div>

                      {/* Document links */}
                      <div className="flex flex-wrap gap-2 pt-1">
                        {row.documentLink && (
                          <button onClick={() => openPdfBlob(row.documentLink.startsWith('http') ? row.documentLink : `${getBaseUrl()}${row.documentLink}`)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-[#0F1E37]/5 text-[#0F1E37] border border-[#0F1E37]/10 hover:bg-[#0F1E37]/10 transition-colors">
                            <FileText size={12} /> Proof of Publish
                          </button>
                        )}
                        {row.grantDocumentLink && (
                          <button onClick={() => openPdfBlob(row.grantDocumentLink.startsWith('http') ? row.grantDocumentLink : `${getBaseUrl()}${row.grantDocumentLink}`)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-[#0F1E37]/5 text-[#0F1E37] border border-[#0F1E37]/10 hover:bg-[#0F1E37]/10 transition-colors">
                            <FileText size={12} /> Proof of Grant
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Action buttons */}
                    {(showActions || isAuthenticated) && isAuthenticated && (isAnyAdmin() || user?.userEmail === row.email) && (
                      <div className="flex gap-2 pt-2 border-t border-slate-100 mt-auto">
                        <button onClick={() => handleEditClick(row)} className="flex-1 flex items-center justify-center gap-1 py-1.5 rounded-lg text-xs font-medium text-primary bg-slate-100 hover:bg-slate-200 border border-slate-200 transition-all">
                          <Edit size={13} /> Edit
                        </button>
                        <button onClick={() => handleDeleteClick(row)} className="flex-1 flex items-center justify-center gap-1 py-1.5 rounded-lg text-xs font-medium text-red-500 bg-red-50 hover:bg-red-100 border border-red-100 transition-all">
                          <Trash2 size={13} /> Delete
                        </button>
                      </div>
                    )}
                  </motion.div>
                );
              }) : (
                <div className="col-span-full p-12 text-center">
                  <div className="flex flex-col items-center justify-center text-slate-400">
                    <div className="w-16 h-16 bg-slate-50 rounded-full flex items-center justify-center mb-4">
                      <Inbox size={32} className="text-slate-300" />
                    </div>
                    <h3 className="text-lg font-semibold text-slate-600 mb-1">No patents found</h3>
                    <p className="text-sm text-slate-500 max-w-xs mx-auto">Try adjusting your search.</p>
                    {globalSearch && (
                      <button onClick={() => setGlobalSearch('')} className="mt-3 text-sm text-accent font-medium hover:underline">Clear search</button>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Pagination & Footer */}
        <div className="p-3 border-t border-slate-200 bg-slate-50 flex flex-col sm:flex-row justify-between items-center gap-3 shrink-0">
          <div className="flex items-center gap-4 text-xs text-slate-600 font-medium">
            <div className="flex items-center gap-2">
              <span className="text-slate-500">Rows per page:</span>
              <select
                value={itemsPerPage}
                onChange={(e) => {
                  setItemsPerPage(Number(e.target.value));
                  setCurrentPage(1);
                }}
                className="bg-white border border-slate-300 rounded-lg px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-[#0F1E37]/10 focus:border-[#0F1E37] cursor-pointer shadow-sm hover:border-slate-400 transition-colors"
              >
                {[10, 25, 50, 100].map(size => (
                  <option key={size} value={size}>{size}</option>
                ))}
              </select>
            </div>
            <span className="text-slate-500">
              Showing {((currentPage - 1) * itemsPerPage) + 1}-{Math.min(currentPage * itemsPerPage, totalRecords)} of {totalRecords} records
            </span>
          </div>

          {totalPages > 1 && (
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => paginate(currentPage - 1)}
                disabled={currentPage === 1}
                className="w-8 h-8 flex items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 hover:bg-slate-50 hover:text-slate-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-sm"
              >
                <svg width="16" height="16" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
                </svg>
              </button>

              <div className="flex gap-1">
                {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                  // Logic to show pages around current page
                  let pageNum;
                  if (totalPages <= 5) {
                    pageNum = i + 1;
                  } else if (currentPage <= 3) {
                    pageNum = i + 1;
                  } else if (currentPage >= totalPages - 2) {
                    pageNum = totalPages - 4 + i;
                  } else {
                    pageNum = currentPage - 2 + i;
                  }

                  return (
                    <button
                      key={pageNum}
                      onClick={() => paginate(pageNum)}
                      className={`w-8 h-8 flex items-center justify-center text-xs font-medium rounded-lg border transition-all shadow-sm ${currentPage === pageNum
                        ? "bg-primary text-white border-primary shadow-primary/25 ring-2 ring-primary/20"
                        : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50 hover:border-slate-300"
                        }`}
                    >
                      {pageNum}
                    </button>
                  );
                })}
              </div>

              <button
                onClick={() => paginate(currentPage + 1)}
                disabled={currentPage === totalPages}
                className="w-8 h-8 flex items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 hover:bg-slate-50 hover:text-slate-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-sm"
              >
                <svg width="16" height="16" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                </svg>
              </button>
            </div>
          )}
        </div>
      </motion.div >

      {/* Delete Confirmation Modal */}
      < AnimatePresence >
        {deleteId && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-black/20 backdrop-blur-sm"
              onClick={() => setDeleteId(null)}
            />
            <motion.div
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              className="relative bg-white rounded-xl shadow-xl w-full max-w-sm p-6 border border-slate-100"
            >
              <div className="flex flex-col items-center text-center gap-4">
                <div className="w-12 h-12 bg-red-50 rounded-full flex items-center justify-center text-red-500">
                  <AlertCircle size={24} />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-slate-900">
                    Delete Patent?
                  </h3>
                  <p className="text-sm text-slate-500 mt-1">
                    This action cannot be undone.
                  </p>
                </div>
                <div className="flex w-full gap-3 mt-2">
                  <button
                    onClick={() => setDeleteId(null)}
                    className="flex-1 btn bg-white border border-slate-200 text-slate-700 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={confirmDelete}
                    className="flex-1 btn bg-red-600 text-white hover:bg-red-700 shadow-md shadow-red-500/20"
                  >
                    Delete
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )
        }
      </AnimatePresence >

      {/* Edit Modal */}
      < EditPublicationModal
        isOpen={isEditOpen}
        onClose={() => {
          setIsEditOpen(false);
          setEditItem(null);
        }}
        publication={editItem}
        onSuccess={handleEditSuccess}
      />
    </>
  );
});

PublicationsTable.displayName = 'PublicationsTable';

export default PublicationsTable;

