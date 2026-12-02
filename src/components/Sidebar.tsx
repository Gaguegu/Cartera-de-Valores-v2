import React, { useEffect, useRef } from 'react';
import {
  LayoutDashboard,
  Briefcase,
  ArrowLeftRight,
  Archive,
  Coins,
  BarChart3,
  FileSpreadsheet,
  Printer,
  Calendar,
  Settings,
  X,
  TrendingUp,
  Star,
  GitCommit,
  RefreshCw,
  Shield,
  Lock,
  FileKey,
  Globe,
  ArrowUp,
} from 'lucide-react';
import { ActiveTab } from '../types/portfolio';

const ANSAMA_LOGO_SRC = '/assets/aistudio/Cartera_de_Valores_0c6e5927.png';

interface SidebarProps {
  currentTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  isOpen: boolean;
  onClose: () => void;
  onOpenGuide?: () => void;
  currentVersion?: string;
  onOpenVersionsModal?: () => void;
  onCheckForUpdates?: () => void;
  isCheckingVersion?: boolean;
  hasPendingUpdate?: boolean;
  hasPassword?: boolean;
  onLockApp?: () => void;
  onOpenSecurityModal?: (tab?: 'backup' | 'import' | 'password' | 'inspect') => void;
}

export function Sidebar({
  currentTab,
  onSelectTab,
  isOpen,
  onClose,
  currentVersion,
  onOpenVersionsModal,
  onCheckForUpdates,
  isCheckingVersion = false,
  hasPendingUpdate = false,
  hasPassword = false,
  onLockApp,
  onOpenSecurityModal,
}: SidebarProps) {
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  // Bloquear el scroll del fondo (body) cuando el menú lateral está abierto en móvil
  // para evitar que los gestos se escapen a la página
  useEffect(() => {
    if (isOpen) {
      const originalOverflow = document.body.style.overflow;
      const originalOverscroll = document.body.style.overscrollBehavior;

      document.body.style.overflow = 'hidden';
      document.body.style.overscrollBehavior = 'none';

      return () => {
        document.body.style.overflow = originalOverflow;
        document.body.style.overscrollBehavior = originalOverscroll;
      };
    }
  }, [isOpen]);

  const scrollToTop = () => {
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const navItems: { id: ActiveTab; label: string; icon: React.ReactNode }[] = [
    { id: 'dashboard', label: 'Inicio', icon: <LayoutDashboard className="w-4 h-4" /> },
    { id: 'current', label: 'Cartera actual', icon: <Briefcase className="w-4 h-4" /> },
    { id: 'quotes', label: 'Cotizaciones 🌐', icon: <Globe className="w-4 h-4 text-cyan-400" /> },
    { id: 'operations', label: 'Operaciones', icon: <ArrowLeftRight className="w-4 h-4" /> },
    { id: 'closed', label: 'Carteras cerradas', icon: <Archive className="w-4 h-4" /> },
    { id: 'dividends', label: 'Dividendos', icon: <Coins className="w-4 h-4" /> },
    { id: 'analytics', label: 'Análisis', icon: <BarChart3 className="w-4 h-4" /> },
    { id: 'tax', label: 'Fiscal / IRPF', icon: <FileSpreadsheet className="w-4 h-4" /> },
    { id: 'reports', label: 'Informes', icon: <Printer className="w-4 h-4" /> },
    { id: 'calendar', label: 'Calendario dividendos', icon: <Calendar className="w-4 h-4" /> },
    { id: 'watchlist', label: 'Lista seguimiento ⭐', icon: <Star className="w-4 h-4 text-amber-400" /> },
    { id: 'config', label: 'Configuración', icon: <Settings className="w-4 h-4" /> },
  ];

  return (
    <>
      {/* Mobile Backdrop */}
      {isOpen && (
        <div
          onClick={onClose}
          className="fixed inset-0 bg-black/60 backdrop-blur-sm z-40 lg:hidden touch-none"
        />
      )}

      {/* Sidebar container - Fijo en la vista lateral sin desbordamiento */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-72 max-w-[85vw] bg-[#0c182c] border-r border-slate-800/80 flex flex-col h-[100dvh] lg:h-full overflow-hidden overscroll-none touch-pan-y transition-transform duration-300 ease-in-out lg:static lg:inset-auto lg:z-auto lg:shrink-0 lg:translate-x-0 ${
          isOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
        style={{ overscrollBehavior: 'none' }}
      >
        {/* Brand Header - Tocarlo vuelve al inicio del menú */}
        <div className="p-4 sm:p-5 border-b border-slate-800 flex items-center justify-between shrink-0 bg-[#0c182c]">
          <div
            onClick={scrollToTop}
            className="flex items-center gap-3 cursor-pointer group"
            title="Toca para subir al principio del menú"
          >
            <div className="w-11 h-11 rounded-full shadow-md flex items-center justify-center shrink-0 overflow-hidden group-hover:scale-105 transition-transform">
              <img
                src={ANSAMA_LOGO_SRC}
                alt="Logo ANSAMA Cartera de Valores"
                className="w-full h-full object-contain"
              />
            </div>
            <div>
              <span className="font-extrabold text-base tracking-wider text-white flex items-center gap-1.5">
                <span>Cartera de Valores</span>
              </span>
              <span className="block text-[10px] text-blue-400 font-semibold tracking-wider uppercase">
                Gestión de Inversiones
              </span>
            </div>
          </div>
          <button
            onClick={onClose}
            className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
            aria-label="Cerrar menú"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Navigation list and Bottom Controls in one single smooth scrollable container */}
        <div
          ref={scrollContainerRef}
          className="flex-1 min-h-0 overflow-y-auto overscroll-none p-3 space-y-4 touch-pan-y"
          style={{ overscrollBehavior: 'none', WebkitOverflowScrolling: 'touch' }}
        >
          <div className="space-y-1">
            {navItems.map(item => {
              const isActive = currentTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    onSelectTab(item.id);
                    onClose();
                  }}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-all touch-manipulation ${
                    isActive
                      ? 'bg-blue-600 text-white shadow-md shadow-blue-600/30'
                      : 'text-slate-300 hover:text-white hover:bg-slate-800/60'
                  }`}
                >
                  <span className={isActive ? 'text-white' : 'text-slate-400'}>{item.icon}</span>
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>

          {/* Bottom Banner & Controls */}
          <div className="pt-3 pb-8 border-t border-slate-800/80">
            {/* Botón directo y accesible para volver a subir al inicio */}
            <button
              type="button"
              onClick={scrollToTop}
              className="w-full mb-3 flex items-center justify-center gap-2 py-2 px-3 rounded-xl bg-blue-600/25 hover:bg-blue-600/35 active:bg-blue-600/50 text-blue-300 hover:text-white border border-blue-500/40 text-xs font-bold transition-all cursor-pointer touch-manipulation"
              title="Volver a la parte superior del menú"
            >
              <ArrowUp className="w-4 h-4 text-cyan-400" />
              <span>Volver arriba (Inicio)</span>
            </button>

            <div className="p-3 rounded-xl bg-gradient-to-br from-blue-950/80 to-slate-900 border border-blue-900/40 text-center">
              <span className="font-black text-xs text-white tracking-widest block uppercase">
                Cartera de Valores
              </span>
              <span className="text-[10px] text-blue-300 block font-medium">
                Tu cartera, siempre bajo control
              </span>

              {onOpenVersionsModal && (
                <button
                  onClick={() => {
                    onOpenVersionsModal();
                    onClose();
                  }}
                  className="mt-3 w-full flex flex-col items-center justify-center py-1.5 px-4 rounded-full bg-gradient-to-b from-[#0f2343] via-[#0b1a32] to-[#071222] border-2 border-blue-500/80 hover:border-cyan-400 shadow-[0_0_12px_rgba(59,130,246,0.25)] hover:shadow-[0_0_18px_rgba(6,182,212,0.4)] transition-all cursor-pointer group active:scale-95"
                  title={`Versión ${currentVersion || 'v1.0.0'} · Ver versiones modificadas en GitHub`}
                >
                  <div className="flex items-center gap-1.5 leading-none">
                    <span className="text-[10px] font-black uppercase tracking-widest text-cyan-400 group-hover:text-cyan-300">
                      VERSIÓN
                    </span>
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
                  </div>
                  <span className="text-xs font-black text-white tracking-tight leading-none mt-0.5 font-mono">
                    {currentVersion || 'v1.0.0'}
                  </span>
                </button>
              )}

              {onCheckForUpdates && (
                <button
                  onClick={() => {
                    onCheckForUpdates();
                    onClose();
                  }}
                  disabled={isCheckingVersion}
                  className="mt-2 w-full flex items-center justify-center gap-1.5 py-1 px-3 rounded-lg bg-slate-900/90 hover:bg-slate-800 text-[11px] font-semibold text-slate-300 hover:text-white border border-slate-700/70 transition-colors cursor-pointer"
                  title="Comprobar si están todas las actualizaciones al día con GitHub"
                >
                  <RefreshCw className={`w-3 h-3 ${isCheckingVersion ? 'animate-spin text-cyan-400' : 'text-blue-400'}`} />
                  <span>{isCheckingVersion ? 'Comprobando...' : 'Comprobar al día'}</span>
                </button>
              )}

              {/* Acceso rápido a Seguridad y Copias Cifradas */}
              {onOpenSecurityModal && (
                <div className="mt-2.5 pt-2 border-t border-slate-800/80 flex items-center gap-1.5">
                  <button
                    onClick={() => {
                      onOpenSecurityModal();
                      onClose();
                    }}
                    className="flex-1 flex items-center justify-center gap-1 py-1.5 px-2 rounded-lg bg-cyan-950/40 hover:bg-cyan-900/50 text-[11px] font-bold text-cyan-300 border border-cyan-800/50 transition-colors cursor-pointer"
                    title="Abrir panel de Seguridad y Copias de Seguridad"
                  >
                    <Shield className="w-3 h-3 text-cyan-400" />
                    <span>Seguridad & Copias</span>
                  </button>

                  {hasPassword && onLockApp && (
                    <button
                      onClick={() => {
                        onLockApp();
                        onClose();
                      }}
                      className="p-1.5 rounded-lg bg-slate-900 hover:bg-rose-950/50 text-slate-400 hover:text-rose-300 border border-slate-800 hover:border-rose-800/50 transition-colors cursor-pointer"
                      title="Bloquear aplicación ahora"
                    >
                      <Lock className="w-3 h-3" />
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      </aside>
    </>
  );
}
