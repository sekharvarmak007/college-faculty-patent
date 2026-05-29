import { useState, useRef, useEffect, useCallback } from 'react';
import { motion, useScroll, useTransform, AnimatePresence } from 'framer-motion';
import { Download, Search, ChevronRight, Award, Filter, FileText, ChevronDown, Sparkles, GraduationCap, Building2, Microscope } from 'lucide-react';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import toast from 'react-hot-toast';
import Header from '../components/common/Header';
import Footer from '../components/common/Footer';
import PublicationsTable from '../components/data/PublicationsTable';
import LoginModal from '../components/auth/LoginModal';
import { useAuth } from '../context/AuthContext';
import { useNavigate } from 'react-router-dom';
import api from '../api/axios';

/* ── Particle config ─────────────────────────────────────── */
const PARTICLES = Array.from({ length: 22 }, (_, i) => ({
  id: i,
  size: Math.random() * 5 + 2,
  left: `${Math.random() * 100}%`,
  delay: Math.random() * 12,
  duration: Math.random() * 10 + 12,
  color: i % 3 === 0 ? 'rgba(232,184,122,0.7)' : i % 3 === 1 ? 'rgba(168,78,32,0.55)' : 'rgba(255,255,255,0.45)',
}));

/* ── Animated counter hook ───────────────────────────────── */
function useCounter(target, duration = 1800, start = false) {
  const [count, setCount] = useState(0);
  useEffect(() => {
    if (!start) return;
    let startTime = null;
    const step = (ts) => {
      if (!startTime) startTime = ts;
      const progress = Math.min((ts - startTime) / duration, 1);
      setCount(Math.floor(progress * target));
      if (progress < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }, [start, target, duration]);
  return count;
}

/* ── Stats component with animated counters ─────────────── */
function StatCard({ value, suffix, label, icon: Icon, delay }) {
  const [visible, setVisible] = useState(false);
  const ref = useRef();
  const count = useCounter(parseInt(value), 1600, visible);

  useEffect(() => {
    const obs = new IntersectionObserver(([e]) => { if (e.isIntersecting) setVisible(true); }, { threshold: 0.4 });
    if (ref.current) obs.observe(ref.current);
    return () => obs.disconnect();
  }, []);

  return (
    <motion.div
      ref={ref}
      initial={{ opacity: 0, y: 30, scale: 0.9 }}
      animate={visible ? { opacity: 1, y: 0, scale: 1 } : {}}
      transition={{ duration: 0.6, delay, ease: [0.22, 1, 0.36, 1] }}
      className="glass-card px-6 py-5 text-center group hover:scale-105 transition-transform duration-300 cursor-default"
      style={{ minWidth: '130px' }}
    >
      <div className="flex justify-center mb-2">
        <div className="p-2 rounded-lg" style={{ background: 'rgba(168,78,32,0.2)' }}>
          <Icon size={18} style={{ color: '#E8B87A' }} />
        </div>
      </div>
      <div className="text-3xl font-black" style={{ color: '#E8B87A' }}>
        {count}{suffix}
      </div>
      <div className="text-xs text-slate-300 mt-1 font-medium">{label}</div>
    </motion.div>
  );
}

/* ══════════════════════════════════════════════════════════
   HOME PAGE
══════════════════════════════════════════════════════════ */
const Home = () => {
  const [isLoginOpen, setIsLoginOpen] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [isExportMenuOpen, setIsExportMenuOpen] = useState(false);
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const tableRef = useRef();
  const exportMenuRef = useRef();
  const heroRef = useRef();

  // Parallax scroll
  const { scrollY } = useScroll();
  const bgY = useTransform(scrollY, [0, 600], ['0%', '25%']);
  const heroOpacity = useTransform(scrollY, [0, 400], [1, 0.2]);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (exportMenuRef.current && !exportMenuRef.current.contains(e.target)) setIsExportMenuOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleScrollToPatents = () => {
    const el = document.getElementById('patents');
    const header = document.querySelector('header');
    if (el && header) {
      window.scrollTo({ top: el.getBoundingClientRect().top + window.pageYOffset - header.offsetHeight - 20, behavior: 'smooth' });
    }
  };

  const handleRefresh = async () => {
    if (!tableRef.current || isRefreshing) return;
    setIsRefreshing(true);
    try { await tableRef.current.refresh(); }
    catch { toast.error('Failed to refresh data'); }
    finally { setTimeout(() => setIsRefreshing(false), 600); }
  };

  const getExportParams = () => {
    const f = tableRef.current?.getFilters() || {};
    const hasActive = Object.values(f).some(v => v && String(v).trim().length > 0);
    const params = {};
    if (hasActive) params.filters = JSON.stringify(f);
    return { params, hasActiveFilters: hasActive };
  };

  const handleExport = async () => {
    if (isExporting) return;
    setIsExporting(true);
    try {
      const { params, hasActiveFilters } = getExportParams();
      const res = await api.get('/form/downloadExcel', { params, responseType: 'arraybuffer' });
      const blob = new Blob([res.data], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a'); a.href = url;
      a.setAttribute('download', hasActiveFilters ? 'patents-filtered.xlsx' : 'patents.xlsx');
      document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
      toast.success(hasActiveFilters ? 'Filtered data exported as Excel' : 'All data exported as Excel');
    } catch { toast.error('Failed to export data'); }
    finally { setIsExporting(false); }
  };

  const handleExportPdf = async () => {
    if (isExportingPdf) return;
    setIsExportingPdf(true);
    try {
      const { params, hasActiveFilters } = getExportParams();
      params.limit = 10000; params.page = 1;
      const res = await api.get('/form/formGet', { params });
      const raw = res.data?.data || res.data || [];
      const data = Array.isArray(raw) ? raw : (raw.data || []);
      if (!data.length) { toast.error('No data to export'); return; }
      const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a3' });
      doc.setFontSize(14); doc.text('Dr. RVR NRI INSTITUTE OF TECHNOLOGY - Patents', 20, 25);
      doc.setFontSize(10); doc.setTextColor(100);
      doc.text(`${hasActiveFilters ? 'Filtered' : 'All'} • ${data.length} records • ${new Date().toLocaleDateString('en-IN')}`, 20, 40);
      const fmt = v => v ? new Date(v).toLocaleDateString('en-IN') : '-';
      const lnk = l => l ? (l.startsWith('/uploads/') ? `${window.location.origin}${l}` : l) : '-';
      autoTable(doc, {
        startY: 55,
        head: [['ID', 'Email', 'Faculty', 'Dept', 'Designation', 'Caste', 'Patent ID', 'Title', 'Authors', 'Co-Applicants', 'Type', 'Approval', 'Filing', 'Publishing', 'Granting', 'Doc', 'Grant Doc']],
        body: data.map(p => [p.id || '-', p.email || '-', p.facultyName || '-', p.department || '-', p.designation || '-', p.caste || '-', p.patentId || '-', p.patentTitle || '-', p.authors || '-', p.coApplicants || '-', p.patentType || '-', p.approvalType || '-', fmt(p.filingDate), fmt(p.publishingDate), fmt(p.grantingDate), lnk(p.documentLink), lnk(p.grantDocumentLink)]),
        theme: 'grid',
        headStyles: { fillColor: [168, 78, 32], fontSize: 6, halign: 'center' },
        styles: { fontSize: 5.5, cellPadding: 2 },
      });
      doc.save(hasActiveFilters ? 'patents-filtered.pdf' : 'patents.pdf');
      toast.success('Exported as PDF');
    } catch { toast.error('Failed to generate PDF'); }
    finally { setIsExportingPdf(false); }
  };

  /* ── Animation variants ─────────────────────────────────── */
  const fadeUp = { hidden: { opacity: 0, y: 40 }, visible: (i = 0) => ({ opacity: 1, y: 0, transition: { duration: 0.7, delay: i * 0.12, ease: [0.22, 1, 0.36, 1] } }) };
  const stagger = { visible: { transition: { staggerChildren: 0.1 } } };

  return (
    <div className="min-h-screen flex flex-col" style={{ background: '#F4F6F8' }}>
      <Header />

      <main className="flex-grow">

        {/* ═══ HERO SECTION ══════════════════════════════════ */}
        <section ref={heroRef} className="relative text-white overflow-hidden" style={{ minHeight: '100vh' }}>

          {/* Parallax background image */}
          <motion.div
            className="absolute inset-0 bg-cover bg-center hero-bg-image"
            style={{ backgroundImage: `url('/NRI.jpeg')`, y: bgY }}
          />

          {/* Multi-layer cinematic overlay */}
          <div className="absolute inset-0" style={{
            background: `
              linear-gradient(to bottom, rgba(10,20,40,0.55) 0%, rgba(10,20,40,0.3) 40%, rgba(10,20,40,0.75) 100%),
              linear-gradient(135deg, rgba(15,30,55,0.85) 0%, rgba(90,40,10,0.6) 50%, rgba(20,50,30,0.80) 100%)
            `
          }} />



          {/* Floating particles */}
          {PARTICLES.map(p => (
            <span key={p.id} className="particle" style={{
              width: p.size, height: p.size,
              left: p.left, bottom: '-10px',
              background: p.color,
              animationDuration: `${p.duration}s`,
              animationDelay: `${p.delay}s`,
              boxShadow: `0 0 ${p.size * 2}px ${p.color}`,
            }} />
          ))}

          {/* Radial light spotlight from top-center */}
          <div className="absolute inset-0 pointer-events-none" style={{
            background: 'radial-gradient(ellipse 60% 50% at 50% 0%, rgba(232,184,122,0.12) 0%, transparent 70%)'
          }} />

          {/* Hero content */}
          <motion.div
            className="relative z-10 flex flex-col items-center justify-center text-center px-4 sm:px-6 lg:px-8"
            style={{ minHeight: '100vh', paddingTop: '80px', opacity: heroOpacity }}
          >
            <motion.div
              className="max-w-4xl mx-auto"
              variants={stagger}
              initial="hidden"
              animate="visible"
            >
              {/* Badge */}
              <motion.a
                variants={fadeUp} custom={0}
                href="https://nriit.edu.in" target="_blank" rel="noreferrer"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-sm font-medium mb-8 hover:scale-105 transition-transform"
                style={{
                  background: 'rgba(168,78,32,0.18)',
                  border: '1px solid rgba(232,184,122,0.4)',
                  color: '#E8B87A',
                  backdropFilter: 'blur(10px)',
                }}
              >
                <Sparkles size={14} />
                <span>Dr. RVR NRI INSTITUTE OF TECHNOLOGY</span>
                <ChevronRight size={13} className="opacity-60" />
              </motion.a>

              {/* Main heading */}
              <motion.h1 variants={fadeUp} custom={1} className="mb-3 leading-none tracking-tight">
                <span className="block text-5xl sm:text-6xl md:text-7xl lg:text-8xl font-black text-white" style={{ textShadow: '0 4px 30px rgba(0,0,0,0.5)' }}>
                  Patents
                </span>
                <span className="block text-3xl sm:text-4xl md:text-5xl font-bold mt-2 shimmer-text">
                  Repository
                </span>
              </motion.h1>

              {/* Animated underline */}
              <motion.div
                className="mx-auto mt-4 mb-6 rounded-full"
                style={{ height: '3px', background: 'linear-gradient(90deg, transparent, #A84E20, #E8B87A, #A84E20, transparent)' }}
                initial={{ width: 0, opacity: 0 }}
                animate={{ width: '220px', opacity: 1 }}
                transition={{ delay: 0.8, duration: 1, ease: 'easeOut' }}
              />

              <motion.p variants={fadeUp} custom={2} className="text-slate-200 text-base sm:text-lg md:text-xl max-w-2xl mx-auto leading-relaxed mb-10" style={{ textShadow: '0 2px 10px rgba(0,0,0,0.4)' }}>
                A digital archive of intellectual property and research innovations from our faculty and scholars.
              </motion.p>

              {/* CTA Buttons */}
              <motion.div variants={fadeUp} custom={3} className="flex flex-col sm:flex-row items-center justify-center gap-4">
                <button
                  onClick={handleScrollToPatents}
                  className="group relative px-8 py-4 rounded-xl font-bold text-base text-white overflow-hidden shadow-2xl hover:shadow-orange-900/50 transition-all duration-300 hover:-translate-y-1"
                  style={{ background: 'linear-gradient(135deg, #A84E20, #6B2810)', boxShadow: '0 8px 30px rgba(168,78,32,0.45)' }}
                >
                  <span className="absolute inset-0 opacity-0 group-hover:opacity-100 transition-opacity duration-300" style={{ background: 'linear-gradient(135deg, #C8703A, #8B3A16)' }} />
                  <span className="relative flex items-center gap-2">
                    <Search size={19} />
                    Browse Repository
                    <ChevronRight size={16} className="opacity-70 group-hover:translate-x-1 transition-transform" />
                  </span>
                </button>

                {isAuthenticated && (
                  <button
                    onClick={() => navigate('/upload')}
                    className="btn-glass px-8 py-4 rounded-xl font-bold text-base hover:-translate-y-1"
                  >
                    Submit Patent
                  </button>
                )}
              </motion.div>

              {/* Stats strip */}
              <motion.div variants={fadeUp} custom={4} className="mt-16 flex flex-wrap justify-center gap-4">
                <StatCard value="200" suffix="+" label="Faculty Patents" icon={GraduationCap} delay={0.1} />
                <StatCard value="15" suffix="+" label="Departments" icon={Building2} delay={0.2} />
                <StatCard value="25" suffix="+" label="Years of Innovation" icon={Microscope} delay={0.3} />
              </motion.div>
            </motion.div>

            {/* Scroll indicator */}
            <motion.div
              className="absolute bottom-8 left-1/2 -translate-x-1/2 flex flex-col items-center gap-2 cursor-pointer"
              onClick={handleScrollToPatents}
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 2 }}
            >
              <span className="text-xs text-slate-400 font-medium tracking-widest uppercase">Scroll</span>
              <motion.div
                className="w-6 h-10 rounded-full flex items-start justify-center pt-2"
                style={{ border: '2px solid rgba(255,255,255,0.2)' }}
              >
                <motion.div
                  className="w-1.5 h-2.5 rounded-full"
                  style={{ background: '#E8B87A' }}
                  animate={{ y: [0, 12, 0] }}
                  transition={{ duration: 1.5, repeat: Infinity, ease: 'easeInOut' }}
                />
              </motion.div>
            </motion.div>
          </motion.div>
        </section>


        {/* ═══ PATENTS TABLE SECTION ═════════════════════════ */}
        <section id="patents" className="py-12 md:py-16">
          <div className="w-full px-4 sm:px-6 lg:px-8">

            {/* Section header */}
            <motion.div
              className="text-center mb-8"
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
            >
              <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-xs font-semibold mb-3" style={{ background: 'rgba(168,78,32,0.1)', color: '#A84E20', border: '1px solid rgba(168,78,32,0.2)' }}>
                <Award size={12} /> Institutional Records
              </div>
              <h2 className="text-4xl md:text-5xl lg:text-6xl font-black text-gray-900">Patent <span style={{ color: '#A84E20' }}>Database</span></h2>
              <p className="text-gray-500 mt-2 text-sm max-w-md mx-auto">Browse, search and filter all registered faculty patents from our institution</p>
            </motion.div>

            {/* Table card */}
            <motion.div
              className="bg-white rounded-2xl overflow-hidden"
              style={{ boxShadow: '0 20px 60px rgba(0,0,0,0.08)', border: '1px solid rgba(168,78,32,0.1)' }}
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
            >
              {/* Top accent bar */}
              <div className="h-1 w-full" style={{ background: 'linear-gradient(90deg, #A84E20, #1A4228, #E8B87A)' }} />

              {/* Toolbar */}
              <div className="border-b border-slate-100 px-5 md:px-6 py-4 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                <div>
                  <h3 className="text-lg font-bold text-slate-800">Patent Records</h3>
                  <p className="text-sm text-slate-400 mt-0.5">Institutional repository • NRI Institute of Technology</p>
                </div>

                <div className="flex flex-wrap gap-2">
                  <button
                    onClick={handleRefresh} disabled={isRefreshing}
                    className="px-3.5 py-2 bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-600 rounded-lg text-sm font-medium flex items-center gap-1.5 transition-all active:scale-95"
                  >
                    <span className={isRefreshing ? 'animate-spin inline-block' : ''}>↻</span> Refresh
                  </button>

                  <div className="relative" ref={exportMenuRef}>
                    <button
                      onClick={() => setIsExportMenuOpen(v => !v)}
                      disabled={isExporting || isExportingPdf}
                      className="px-4 py-2 flex items-center gap-2 rounded-lg text-sm font-semibold text-white transition-all active:scale-95 disabled:opacity-60"
                      style={{ background: isExportMenuOpen ? 'linear-gradient(135deg,#8B3A16,#4A1A08)' : 'linear-gradient(135deg,#A84E20,#6B2810)', boxShadow: '0 4px 12px rgba(168,78,32,0.3)' }}
                    >
                      {isExporting || isExportingPdf
                        ? <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                        : <Download size={15} />}
                      <span className="hidden sm:inline">Export As</span>
                      <span className="sm:hidden">Export</span>
                      <ChevronDown size={14} className={`opacity-60 transition-transform duration-200 ${isExportMenuOpen ? 'rotate-180' : ''}`} />
                    </button>

                    <AnimatePresence>
                      {isExportMenuOpen && (
                        <motion.div
                          initial={{ opacity: 0, scale: 0.95, y: -8 }}
                          animate={{ opacity: 1, scale: 1, y: 0 }}
                          exit={{ opacity: 0, scale: 0.95, y: -8 }}
                          transition={{ duration: 0.15 }}
                          className="absolute right-0 mt-2 w-48 bg-white border border-slate-100 rounded-xl shadow-xl py-1.5 z-50"
                        >
                          <button onClick={() => { setIsExportMenuOpen(false); handleExportPdf(); }} disabled={isExporting || isExportingPdf}
                            className="w-full flex items-center gap-3 px-4 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-800 transition-colors text-left group">
                            <div className="p-1.5 rounded-md bg-slate-100 group-hover:bg-orange-100 group-hover:text-orange-700 transition-colors"><FileText size={14} /></div>
                            PDF Document
                          </button>
                          <button onClick={() => { setIsExportMenuOpen(false); handleExport(); }} disabled={isExporting || isExportingPdf}
                            className="w-full flex items-center gap-3 px-4 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-50 hover:text-emerald-600 transition-colors text-left group">
                            <div className="p-1.5 rounded-md bg-slate-100 group-hover:bg-emerald-100 group-hover:text-emerald-600 transition-colors"><Download size={14} /></div>
                            Excel Spreadsheet
                          </button>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                </div>
              </div>


              <PublicationsTable ref={tableRef} />
            </motion.div>
          </div>
        </section>
      </main>

      <Footer />
      <LoginModal isOpen={isLoginOpen} onClose={() => setIsLoginOpen(false)} />
    </div>
  );
};

export default Home;