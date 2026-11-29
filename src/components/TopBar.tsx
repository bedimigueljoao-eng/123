import React from 'react';

export type AppView = 'forge' | 'curriculum' | 'videos' | 'schedule' | 'tutor' | 'library';

interface TopBarProps {
  activeView: AppView;
  hasActivePlan: boolean;
  onNavigate: (view: AppView) => void;
}

export const TopBar: React.FC<TopBarProps> = ({ activeView, hasActivePlan, onNavigate }) => {
  const navItems: { id: AppView; label: string; requiresPlan?: boolean }[] = [
    { id: 'curriculum', label: 'Plano de Estudo', requiresPlan: true },
    { id: 'videos', label: 'Vídeos Curados', requiresPlan: true },
    { id: 'schedule', label: 'Cronograma', requiresPlan: true },
    { id: 'tutor', label: 'Tutor Socrático', requiresPlan: true },
    { id: 'library', label: 'Minhas Habilidades' },
  ];

  return (
    <header className="sticky top-0 z-30 bg-[#FFFFFF]/95 backdrop-blur-sm border-b border-slate-200">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        <button
          type="button"
          onClick={() => onNavigate(hasActivePlan ? 'curriculum' : 'forge')}
          className="font-serif text-xl font-semibold tracking-tight text-[#0B1120] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#1D4ED8]"
        >
          Polímata
        </button>

        <nav
          aria-label="Navegação principal"
          className="hidden md:flex items-center gap-7 overflow-x-auto"
        >
          {navItems.map((item) => {
            const disabled = Boolean(item.requiresPlan && !hasActivePlan);
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                disabled={disabled}
                onClick={() => onNavigate(item.id)}
                className={`py-2 text-sm font-medium whitespace-nowrap shrink-0 transition-colors border-b-2 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#1D4ED8] ${
                  isActive
                    ? 'border-[#1D4ED8] text-[#0B1120]'
                    : 'border-transparent text-slate-600 hover:text-[#0B1120]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={() => onNavigate('forge')}
            className="px-4 py-2 text-xs sm:text-sm font-medium rounded-lg bg-[#1D4ED8] text-white hover:bg-[#1E40AF] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8]"
          >
            Nova Habilidade
          </button>
        </div>
      </div>

      {/* Compact mobile navigation row */}
      <div className="md:hidden border-t border-slate-100 px-4 flex items-center gap-5 overflow-x-auto">
        {navItems.map((item) => {
          const disabled = Boolean(item.requiresPlan && !hasActivePlan);
          const isActive = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              disabled={disabled}
              onClick={() => onNavigate(item.id)}
              className={`py-2.5 text-xs font-medium whitespace-nowrap shrink-0 border-b-2 transition-colors disabled:opacity-40 ${
                isActive
                  ? 'border-[#1D4ED8] text-[#0B1120]'
                  : 'border-transparent text-slate-600'
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>
    </header>
  );
};
