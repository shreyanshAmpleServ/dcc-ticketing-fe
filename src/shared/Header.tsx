import ProfileMenu from 'components/ProfileMenu';
import AivaAssistant from 'components/AivaAssistant';
// import { Search } from 'lucide-react';
import NotificationBell from 'components/NotificationBell';
import React from 'react';
import TicketSearchDropdown from './HeaderSearch';
import { ArrowLeftToLine, ArrowRightToLine } from 'lucide-react';
import ticketingLogo from '../assets/ticketing_logo.jpg';
interface HeaderProps {
  onToggleSidebar?: () => void;
  onToggleCollapse?: () => void; // desktop collapse
  isCollapsed?: boolean;
}

const Header: React.FC<HeaderProps> = ({ onToggleSidebar, onToggleCollapse, isCollapsed }) => {
  return (
    <header className="bg-white shadow-sm border-b border-gray-200 h-16 fixed inset-x-0 top-0 z-50">
      <div className="mx-auto px-3 sm:px-6 h-16 flex items-center justify-between gap-2">
        {/* Left: brand + sidebar toggle */}
        <div className="flex items-center gap-3">
          <div
            className="flex items-center cursor-pointer md:cursor-default"
            onClick={() => {
              if (window.innerWidth < 768) {
                onToggleSidebar?.();
              }
            }}
          >
            <img
              src={ticketingLogo}
              alt="DoubleClick IT Support"
              className="h-9 w-9 sm:h-10 sm:w-10 rounded-lg object-contain shrink-0"
            />
            <div className="ml-2 hidden sm:block">
              <h1 className="text-base md:text-lg font-semibold text-gray-900">DoubleClick IT Support</h1>
              <p className="text-xs md:text-sm text-gray-500">Ticketing System</p>
            </div>
          </div>

          {/* Mobile Sidebar Toggle Button */}
          <button
            onClick={onToggleSidebar}
            aria-label="Toggle menu"
            className="p-2 rounded-md text-gray-600 hover:bg-gray-100 md:hidden"
          >
            <ArrowLeftToLine size={20} className="!font-bold" />
          </button>
          {/* Desktop Collapse Button */}
          <button className="hidden md:block p-2 rounded-md hover:bg-gray-100 text-gray-600" onClick={onToggleCollapse}>
            {isCollapsed ? (
              <ArrowRightToLine size={20} className="!font-bold" />
            ) : (
              <ArrowLeftToLine size={20} className="!font-bold" />
            )}
          </button>
        </div>

        {/* Middle: search - show only on sm+; mobile can use a separate search UX */}
        <div className="flex-1 mx-4 min-w-0">
          <div className="hidden sm:block">
            <TicketSearchDropdown />
          </div>
        </div>

        {/* Right: Aiva assistant + notifications + profile */}
        <div className="flex items-center space-x-2 sm:space-x-3">
          <AivaAssistant />
          <NotificationBell />
          <div className="hidden md:block">
            <ProfileMenu />
          </div>
        </div>
      </div>
    </header>
  );
};

export default Header;
