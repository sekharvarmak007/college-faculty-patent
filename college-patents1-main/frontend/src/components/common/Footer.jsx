import { useState } from 'react';
import { Code, ArrowUp, MapPin, Mail } from 'lucide-react';
import { motion } from 'framer-motion';
import DeveloperModal from './DeveloperModal';

const Footer = () => {
  const [isDevOpen, setIsDevOpen] = useState(false);
  const currentYear = new Date().getFullYear();

  return (
    <>
      <footer className="relative text-white mt-auto overflow-hidden" style={{ background: 'linear-gradient(135deg, #0A1628 0%, #0F1E37 60%, #1A2A18 100%)', borderTop: '1px solid rgba(168,78,32,0.3)' }}>
        {/* Animated gradient bar at top */}
        <div className="h-0.5 w-full" style={{ background: 'linear-gradient(90deg, #A84E20, #1A4228, #E8B87A, #A84E20)', backgroundSize: '200%', animation: 'borderChase 4s linear infinite' }} />

        {/* Subtle background pattern */}
        <div className="absolute inset-0 pointer-events-none opacity-[0.03]" style={{
          backgroundImage: `radial-gradient(circle at 1px 1px, white 1px, transparent 0)`,
          backgroundSize: '28px 28px'
        }} />

        <div className="relative w-full px-4 sm:px-6 lg:px-8 xl:px-12 2xl:px-16 py-6 md:py-8">
          <div className="flex flex-col lg:flex-row items-center justify-between gap-6">

            {/* Logo + Info */}
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 md:w-11 md:h-11 rounded-full flex items-center justify-center p-0.5 overflow-hidden"
                style={{ background: 'rgba(255,255,255,0.1)', border: '1px solid rgba(232,184,122,0.3)' }}>
                <img src="/NRI-logo.png" alt="NRI Logo" className="w-full h-full object-contain" />
              </div>
              <div className="flex flex-col justify-center">
                <span className="text-sm md:text-base font-semibold text-white block">Dr. RVR NRI INSTITUTE OF TECHNOLOGY</span>
                <span className="text-xs mt-0.5" style={{ color: '#E8B87A' }}>© {currentYear} Patents Repository</span>
              </div>
            </div>

            {/* Quick info */}
            <div className="hidden md:flex items-center gap-6 text-sm text-slate-300">
              <span className="flex items-center gap-2"><MapPin size={16} style={{ color: '#E8B87A' }} /> Chintalapudi, Andhra Pradesh</span>
              <span className="flex items-center gap-2"><Mail size={16} style={{ color: '#E8B87A' }} /> admin@nriit.edu.in</span>
            </div>

            {/* Actions */}
            <div className="flex items-center gap-2">
              <button
                onClick={() => setIsDevOpen(true)}
                className="px-4 py-2.5 rounded-lg text-sm font-medium flex items-center gap-2 transition-all hover:-translate-y-0.5"
                style={{ background: 'rgba(255,255,255,0.07)', border: '1px solid rgba(255,255,255,0.1)', color: '#94A3B8' }}
              >
                <Code size={16} /> Developer
              </button>
              <motion.button
                onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
                className="w-10 h-10 flex items-center justify-center rounded-lg transition-all hover:-translate-y-0.5"
                style={{ background: 'linear-gradient(135deg,#A84E20,#6B2810)', boxShadow: '0 4px 12px rgba(168,78,32,0.3)' }}
                whileTap={{ scale: 0.9 }}
              >
                <ArrowUp size={18} className="text-white" />
              </motion.button>
            </div>
          </div>
        </div>
      </footer>

      <DeveloperModal isOpen={isDevOpen} onClose={() => setIsDevOpen(false)} />
    </>
  );
};

export default Footer;
