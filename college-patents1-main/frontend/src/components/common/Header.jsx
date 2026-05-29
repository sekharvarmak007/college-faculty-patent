import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { LogIn, LogOut, Upload, Menu, X, Building2 } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import LoginModal from '../auth/LoginModal';
import { AnimatePresence, motion } from 'framer-motion';

const Header = () => {
  const [isLoginOpen, setIsLoginOpen] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  const { logout, isAuthenticated, isAnyAdmin } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const handleLogout = () => {
    logout();
    navigate('/');
    setIsMobileMenuOpen(false);
  };

  return (
    <>
      <motion.header
        className="fixed top-0 left-0 right-0 z-50 transition-all duration-300"
        style={{
          background: scrolled
            ? 'rgba(15, 30, 55, 0.92)'
            : 'rgba(15, 30, 55, 0.65)',
          backdropFilter: 'blur(16px)',
          WebkitBackdropFilter: 'blur(16px)',
          borderBottom: scrolled
            ? '1px solid rgba(168,78,32,0.35)'
            : '1px solid rgba(255,255,255,0.1)',
          boxShadow: scrolled ? '0 8px 32px rgba(0,0,0,0.3)' : 'none',
        }}
        initial={{ y: -80, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
      >
        <div className="w-full py-3.5 md:py-4">
          <div className="w-full px-4 sm:px-6 lg:px-8 xl:px-12 2xl:px-16 flex items-center justify-between">

            {/* Logo */}
            <Link to="/" className="flex items-center gap-3.5 group">
              <div className="w-12 h-12 md:w-[52px] md:h-[52px] rounded-lg flex items-center justify-center p-1 transition-all duration-300 group-hover:scale-105"
                style={{ background: 'rgba(255,255,255,0.1)', border: '1px solid rgba(255,255,255,0.15)' }}>
                <img src="/NRI-logo.png" alt="NRI Logo" className="w-full h-full object-contain" />
              </div>
              <div className="flex flex-col justify-center">
                <span className="font-bold text-[15px] md:text-[17px] lg:text-[18px] leading-tight tracking-tight text-white">
                  Dr. RVR NRI INSTITUTE OF TECHNOLOGY
                </span>
                <span className="text-xs md:text-[13px] font-medium mt-0.5" style={{ color: '#E8B87A' }}>
                  Patents Repository
                </span>
              </div>
            </Link>

            {/* Desktop Nav */}
            <nav className="hidden md:flex items-center gap-3">
              {isAuthenticated ? (
                <>
                  {isAnyAdmin() && (
                    <Link to="/admin-dashboard"
                      className="flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-slate-300 hover:text-white rounded-lg transition-all"
                      style={{ background: 'rgba(255,255,255,0.05)' }}
                      onMouseEnter={e => e.currentTarget.style.background = 'rgba(255,255,255,0.1)'}
                      onMouseLeave={e => e.currentTarget.style.background = 'rgba(255,255,255,0.05)'}
                    >
                      <Building2 size={16} /> Admin
                    </Link>
                  )}
                  <Link to="/upload"
                    className="flex items-center gap-2 px-4 py-2 text-white text-sm font-semibold rounded-lg transition-all hover:shadow-lg hover:-translate-y-0.5"
                    style={{ background: 'linear-gradient(135deg,#A84E20,#6B2810)', boxShadow: '0 4px 12px rgba(168,78,32,0.35)' }}
                  >
                    <Upload size={15} /> Submit Patent
                  </Link>
                  <button onClick={handleLogout}
                    className="p-2 text-slate-400 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-all ml-1"
                    title="Logout">
                    <LogOut size={17} />
                  </button>
                </>
              ) : (
                <motion.button
                  onClick={() => setIsLoginOpen(true)}
                  className="flex items-center gap-2 px-5 py-2.5 text-white text-sm font-semibold rounded-lg transition-all hover:-translate-y-0.5"
                  style={{ background: 'linear-gradient(135deg,#A84E20,#6B2810)', boxShadow: '0 4px 15px rgba(168,78,32,0.4)' }}
                  whileTap={{ scale: 0.97 }}
                >
                  <LogIn size={16} /> Login
                </motion.button>
              )}
            </nav>

            {/* Mobile Menu Button */}
            <div className="md:hidden">
              <button
                className="p-2 text-slate-300 hover:text-white rounded-lg transition-colors"
                style={{ background: 'rgba(255,255,255,0.08)' }}
                onClick={() => setIsMobileMenuOpen(v => !v)}
              >
                {isMobileMenuOpen ? <X size={22} /> : <Menu size={22} />}
              </button>
            </div>
          </div>
        </div>

        {/* Mobile Nav */}
        <AnimatePresence>
          {isMobileMenuOpen && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.2 }}
              className="md:hidden overflow-hidden"
              style={{ borderTop: '1px solid rgba(255,255,255,0.1)', background: 'rgba(15,30,55,0.95)' }}
            >
              <div className="p-4 space-y-2">
                {isAuthenticated ? (
                  <>
                    {isAnyAdmin() && (
                      <Link to="/admin-dashboard" onClick={() => setIsMobileMenuOpen(false)}
                        className="flex items-center gap-3 p-3 text-slate-300 hover:bg-white/8 rounded-lg font-medium transition-all">
                        <Building2 size={18} /> Admin
                      </Link>
                    )}
                    <Link to="/upload" onClick={() => setIsMobileMenuOpen(false)}
                      className="flex items-center gap-3 p-3 text-white rounded-lg font-medium"
                      style={{ background: 'linear-gradient(135deg,#A84E20,#6B2810)' }}>
                      <Upload size={18} /> Submit Patent
                    </Link>
                    <button onClick={handleLogout}
                      className="flex items-center gap-3 w-full p-3 text-red-400 hover:bg-red-500/10 rounded-lg font-medium transition-all">
                      <LogOut size={18} /> Logout
                    </button>
                  </>
                ) : (
                  <button
                    onClick={() => { setIsLoginOpen(true); setIsMobileMenuOpen(false); }}
                    className="flex items-center gap-3 w-full p-3 text-white rounded-lg font-semibold"
                    style={{ background: 'linear-gradient(135deg,#A84E20,#6B2810)' }}>
                    <LogIn size={18} /> Login
                  </button>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.header>

      <LoginModal isOpen={isLoginOpen} onClose={() => setIsLoginOpen(false)} />
    </>
  );
};

export default Header;
