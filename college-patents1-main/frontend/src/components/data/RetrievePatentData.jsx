import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { Download, Filter, Calendar, Building2, CheckCircle2, AlertCircle } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../api/axios';

const RetrievePatentData = ({ onDataRetrieved }) => {
  const [retrieveMode, setRetrieveMode] = useState('all'); // 'all', 'department', 'dateRange'
  const [selectedDepartment, setSelectedDepartment] = useState('');
  const [departments, setDepartments] = useState([]);
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [retrievedData, setRetrievedData] = useState(null);
  const [showPreview, setShowPreview] = useState(false);

  useEffect(() => {
    fetchDepartments();
  }, []);

  const fetchDepartments = async () => {
    try {
      const res = await api.get('/admin/departments');
      setDepartments(res.data || []);
    } catch (err) {
      console.warn('Could not fetch departments:', err);
    }
  };

  const handleRetrieve = async () => {
    if (isLoading) return;

    let params = {};
    
    // Validate selections
    if (retrieveMode === 'department' && !selectedDepartment) {
      toast.error('Please select a department');
      return;
    }
    
    if (retrieveMode === 'dateRange') {
      if (!dateFrom || !dateTo) {
        toast.error('Please select both start and end dates');
        return;
      }
      params.dateFrom = dateFrom;
      params.dateTo = dateTo;
    }
    
    if (retrieveMode === 'department') {
      params.department = selectedDepartment;
    }

    setIsLoading(true);
    try {
      const res = await api.get('/form/formGet', { params: { ...params, limit: 10000, page: 1 } });
      const data = Array.isArray(res.data?.data) ? res.data.data : (Array.isArray(res.data) ? res.data : []);
      
      if (data.length === 0) {
        toast.error('No patents found matching your criteria');
        setRetrievedData(null);
        return;
      }

      setRetrievedData({
        mode: retrieveMode,
        count: data.length,
        data: data,
        criteria: retrieveMode === 'department' 
          ? `Department: ${selectedDepartment}`
          : retrieveMode === 'dateRange'
          ? `Date: ${dateFrom} to ${dateTo}`
          : 'All patents',
        timestamp: new Date().toLocaleString('en-IN')
      });
      
      toast.success(`Retrieved ${data.length} patent records`);
      setShowPreview(true);
      
      if (onDataRetrieved) {
        onDataRetrieved(data);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to retrieve patent data');
      console.error('Retrieve error:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const fadeUp = { hidden: { opacity: 0, y: 20 }, visible: { opacity: 1, y: 0, transition: { duration: 0.5 } } };

  return (
    <section className="py-12 md:py-16 bg-gradient-to-b from-slate-50 to-white">
      <div className="w-full px-4 sm:px-6 lg:px-8 max-w-6xl mx-auto">
        
        {/* Section header */}
        <motion.div
          className="text-center mb-10"
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
        >
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-xs font-semibold mb-3" style={{ background: 'rgba(232,184,122,0.1)', color: '#A84E20', border: '1px solid rgba(232,184,122,0.3)' }}>
            <Filter size={12} /> Smart Retrieval
          </div>
          <h2 className="text-3xl md:text-4xl font-bold text-gray-900">
            Retrieve Patent <span style={{ color: '#A84E20' }}>Records</span>
          </h2>
          <p className="text-gray-500 mt-2 text-sm max-w-md mx-auto">
            Select filters to retrieve specific patent data based on your criteria
          </p>
        </motion.div>

        {/* Retrieval options card */}
        <motion.div
          className="bg-white rounded-2xl border border-slate-200 overflow-hidden"
          style={{ boxShadow: '0 10px 40px rgba(0,0,0,0.06)' }}
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6 }}
        >
          {/* Header accent */}
          <div className="h-1 w-full" style={{ background: 'linear-gradient(90deg, #E8B87A, #A84E20)' }} />

          <div className="p-6 md:p-8">
            {/* Mode selector */}
            <div className="mb-8">
              <label className="block text-sm font-semibold text-gray-700 mb-4">Select Retrieval Mode</label>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {[
                  { value: 'all', label: 'All Patents', icon: '📋' },
                  { value: 'department', label: 'By Department', icon: '🏢' },
                  { value: 'dateRange', label: 'By Date Range', icon: '📅' }
                ].map(mode => (
                  <button
                    key={mode.value}
                    onClick={() => setRetrieveMode(mode.value)}
                    className={`p-3 rounded-lg border-2 font-medium transition-all ${
                      retrieveMode === mode.value
                        ? 'border-orange-500 bg-orange-50 text-orange-700'
                        : 'border-slate-200 bg-white text-gray-700 hover:border-slate-300'
                    }`}
                  >
                    <span className="text-xl">{mode.icon}</span>
                    <span className="block text-sm mt-1">{mode.label}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Dynamic filter inputs */}
            <motion.div
              className="mb-8"
              initial="hidden"
              animate="visible"
              variants={{ visible: { transition: { staggerChildren: 0.1 } } }}
            >
              {retrieveMode === 'department' && (
                <motion.div variants={fadeUp}>
                  <label className="block text-sm font-semibold text-gray-700 mb-3">
                    <Building2 size={14} className="inline mr-2" />
                    Select Department
                  </label>
                  <select
                    value={selectedDepartment}
                    onChange={(e) => setSelectedDepartment(e.target.value)}
                    className="w-full px-4 py-2.5 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500 focus:border-transparent bg-white text-gray-700"
                  >
                    <option value="">-- Choose a department --</option>
                    {departments.map((dept, idx) => (
                      <option key={idx} value={dept}>
                        {dept}
                      </option>
                    ))}
                  </select>
                </motion.div>
              )}

              {retrieveMode === 'dateRange' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <motion.div variants={fadeUp}>
                    <label className="block text-sm font-semibold text-gray-700 mb-3">
                      <Calendar size={14} className="inline mr-2" />
                      From Date
                    </label>
                    <input
                      type="date"
                      value={dateFrom}
                      onChange={(e) => setDateFrom(e.target.value)}
                      className="w-full px-4 py-2.5 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500 focus:border-transparent"
                    />
                  </motion.div>
                  <motion.div variants={fadeUp}>
                    <label className="block text-sm font-semibold text-gray-700 mb-3">
                      <Calendar size={14} className="inline mr-2" />
                      To Date
                    </label>
                    <input
                      type="date"
                      value={dateTo}
                      onChange={(e) => setDateTo(e.target.value)}
                      className="w-full px-4 py-2.5 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-orange-500 focus:border-transparent"
                    />
                  </motion.div>
                </div>
              )}
            </motion.div>

            {/* Retrieve button */}
            <motion.button
              onClick={handleRetrieve}
              disabled={isLoading}
              className="w-full py-3 rounded-lg font-semibold text-white flex items-center justify-center gap-2 transition-all active:scale-95 disabled:opacity-60"
              style={{
                background: isLoading
                  ? 'linear-gradient(135deg, #A8934E, #8B7A3E)'
                  : 'linear-gradient(135deg, #A84E20, #6B2810)',
                boxShadow: '0 4px 15px rgba(168,78,32,0.3)'
              }}
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
            >
              {isLoading ? (
                <>
                  <span className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                  Retrieving Data...
                </>
              ) : (
                <>
                  <Download size={18} />
                  Retrieve Patent Records
                </>
              )}
            </motion.button>
          </div>
        </motion.div>

        {/* Results preview */}
        {retrievedData && showPreview && (
          <motion.div
            className="mt-8 bg-white rounded-2xl border border-slate-200 overflow-hidden p-6 md:p-8"
            style={{ boxShadow: '0 10px 40px rgba(0,0,0,0.06)' }}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <div className="flex items-start justify-between mb-6">
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <CheckCircle2 size={20} style={{ color: '#16a34a' }} />
                  <h3 className="text-lg font-bold text-gray-900">Data Retrieved Successfully</h3>
                </div>
                <p className="text-sm text-gray-500">
                  Retrieved on: {retrievedData.timestamp}
                </p>
              </div>
              <motion.button
                onClick={() => setShowPreview(false)}
                className="text-xl font-bold text-gray-400 hover:text-gray-600"
                whileHover={{ scale: 1.1 }}
              >
                ×
              </motion.button>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
              <div className="p-4 bg-gradient-to-br from-blue-50 to-blue-100 rounded-lg">
                <p className="text-xs text-gray-600 font-medium">Total Records</p>
                <p className="text-2xl font-black text-blue-600">{retrievedData.count}</p>
              </div>
              <div className="p-4 bg-gradient-to-br from-orange-50 to-orange-100 rounded-lg col-span-2 md:col-span-2">
                <p className="text-xs text-gray-600 font-medium">Filter Criteria</p>
                <p className="text-sm font-bold text-orange-600">{retrievedData.criteria}</p>
              </div>
              <div className="p-4 bg-gradient-to-br from-green-50 to-green-100 rounded-lg">
                <p className="text-xs text-gray-600 font-medium">Status</p>
                <p className="text-sm font-bold text-green-600">Ready</p>
              </div>
            </div>

            {/* Data preview table */}
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50">
                    <th className="px-4 py-3 text-left font-semibold text-gray-700">Faculty Name</th>
                    <th className="px-4 py-3 text-left font-semibold text-gray-700">Patent Title</th>
                    <th className="px-4 py-3 text-left font-semibold text-gray-700">Department</th>
                    <th className="px-4 py-3 text-left font-semibold text-gray-700">Filing Date</th>
                  </tr>
                </thead>
                <tbody>
                  {retrievedData.data.slice(0, 5).map((patent, idx) => (
                    <tr key={idx} className="border-b border-slate-100 hover:bg-slate-50">
                      <td className="px-4 py-3 text-gray-700">{patent.facultyName || '-'}</td>
                      <td className="px-4 py-3 text-gray-700 truncate max-w-xs">{patent.patentTitle || '-'}</td>
                      <td className="px-4 py-3 text-gray-600">{patent.department || '-'}</td>
                      <td className="px-4 py-3 text-gray-600">
                        {patent.filingDate ? new Date(patent.filingDate).toLocaleDateString('en-IN') : '-'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {retrievedData.data.length > 5 && (
                <div className="px-4 py-3 text-sm text-gray-500 bg-slate-50 text-center border-t border-slate-200">
                  ... and {retrievedData.data.length - 5} more records
                </div>
              )}
            </div>
          </motion.div>
        )}
      </div>
    </section>
  );
};

export default RetrievePatentData;
