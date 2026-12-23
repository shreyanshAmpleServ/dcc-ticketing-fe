import AivaAssistant from 'components/AivaAssistant';
import NotificationBell from 'components/NotificationBell';
import ProfileMenu from 'components/ProfileMenu';
import { Menu, Moon, Sun } from 'lucide-react';
import React from 'react';
import TicketSearchDropdown from './HeaderSearch';

interface HeaderProps {
  onToggleSidebar?: () => void;
  darkMode?: boolean;
  onToggleDarkMode?: () => void;
}

const Header: React.FC<HeaderProps> = ({
  onToggleSidebar,
  darkMode = false,
  onToggleDarkMode
}) => {
  return (
    <header className="dash-header-bar sticky top-0 z-30 h-[70px] bg-white/95 dark:bg-[#0f1630]/95 backdrop-blur-md border-b border-slate-200/90 dark:border-indigo-200/15 shadow-[0_1px_0_rgba(15,23,42,0.04),0_4px_18px_-6px_rgba(30,41,82,0.09)] dark:shadow-[0_1px_0_rgba(148,163,214,0.08),0_8px_24px_-8px_rgba(2,6,23,0.65)] transition-colors duration-200">
      <div className="h-full px-3 sm:px-6 flex items-center justify-between gap-2.5 sm:gap-4">
        {/* Left: Mobile Sidebar Toggle + Search */}
        <div className="flex items-center gap-2.5 sm:gap-3 flex-1 min-w-0">
          <button
            type="button"
            onClick={onToggleSidebar}
            aria-label="Toggle menu"
            className="dash-header-surface md:hidden h-10 w-10 rounded-xl bg-slate-50 border border-slate-200/90 hover:bg-slate-100 flex items-center justify-center text-slate-700 shrink-0 transition-colors"
          >
            <Menu size={20} strokeWidth={2.2} />
          </button>

          <div className="flex-1 min-w-0">
            <TicketSearchDropdown />
          </div>
        </div>

        {/* Right: Aiva + Theme toggle + Notifications + Separator + Profile */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <AivaAssistant />

          <button
            type="button"
            onClick={onToggleDarkMode}
            title={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
            aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
            className="dash-header-surface flex h-10 w-10 sm:h-[42px] sm:w-[42px] rounded-full bg-slate-50/90 border border-slate-200/90 hover:bg-slate-100 dark:hover:bg-[#1f294d] items-center justify-center text-slate-700 dark:text-amber-300 transition-colors"
          >
            {darkMode ? (
              <Sun className="h-[18px] w-[18px]" strokeWidth={2.1} />
            ) : (
              <Moon className="h-[18px] w-[18px]" strokeWidth={2.1} />
            )}
          </button>

          <NotificationBell />

          <div
            aria-hidden="true"
            className="hidden sm:block h-7 w-px bg-slate-200/90 dark:bg-indigo-200/15 mx-0.5 shrink-0"
          />

          <div className="hidden sm:block">
            <ProfileMenu />
          </div>
        </div>
      </div>
    </header>
  );
};

export default Header;
