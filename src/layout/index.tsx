import LayoutContext from 'context/LayoutSideBarContext';
import { useTheme } from 'context/ThemeContext';
import React, { useState } from 'react';
import { Outlet } from 'react-router-dom';
import Header from 'shared/Header';
import Sidebar from 'shared/Sidebar';

const Layout: React.FC = () => {
  const sidebarCollapsedStorage = localStorage.getItem('sidebar_collapsed') === 'true';
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(sidebarCollapsedStorage || false);
  const { darkMode, toggleDarkMode } = useTheme();

  const handleToggleCollapse = () => {
    setSidebarCollapsed(prev => {
      const next = !prev;
      localStorage.setItem('sidebar_collapsed', String(next));
      return next;
    });
  };

  return (
    <LayoutContext.Provider
      value={{
        sidebarOpen,
        sidebarCollapsed,
        setSidebarOpen,
        setSidebarCollapsed
      }}
    >
      <div className={`min-h-screen flex ${darkMode ? 'app-dark bg-[#0b1024]' : 'bg-[#f3f5fc]'}`}>
        <Sidebar
          isOpen={sidebarOpen}
          isCollapsed={sidebarCollapsed}
          onClose={() => setSidebarOpen(false)}
          onToggleCollapse={handleToggleCollapse}
        />

        <div className="flex-1 flex flex-col min-w-0 min-h-screen">
          <Header
            onToggleSidebar={() => setSidebarOpen(v => !v)}
            darkMode={darkMode}
            onToggleDarkMode={toggleDarkMode}
          />

          <main
            className="flex-1 w-full min-w-0 overflow-x-clip px-3 sm:px-6 pb-6 pt-4"
            role="main"
          >
            <Outlet />
          </main>
        </div>
      </div>
    </LayoutContext.Provider>
  );
};

export default Layout;
