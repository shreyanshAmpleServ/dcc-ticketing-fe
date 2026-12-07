import LayoutContext from 'context/LayoutSideBarContext';
import React, { useState } from 'react';
import { Outlet } from 'react-router-dom';
import Header from 'shared/Header';
import Sidebar from 'shared/Sidebar';

const Layout: React.FC = () => {
  const sidebarCollapsedStorage = localStorage.getItem('sidebar_collapsed') === 'true';
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(sidebarCollapsedStorage || false);

  return (
    <LayoutContext.Provider
      value={{
        sidebarOpen,
        sidebarCollapsed,
        setSidebarOpen,
        setSidebarCollapsed
      }}
    >
      <div className="min-h-screen bg-gray-50">
        {/* Header is fixed, so add top padding to main content */}
        <Header
          onToggleCollapse={() => {
            setSidebarCollapsed(c => !c);
            localStorage.setItem('sidebar_collapsed', (!sidebarCollapsed).toString());
          }}
          isCollapsed={sidebarCollapsed}
          onToggleSidebar={() => setSidebarOpen(v => !v)}
        />

        <div className="flex pt-16">
          <Sidebar isOpen={sidebarOpen} isCollapsed={sidebarCollapsed} onClose={() => setSidebarOpen(false)} />

          <main className="flex-1 w-full min-w-0 min-h-[calc(100vh-4rem)] overflow-x-hidden overflow-y-auto p-2.5 sm:p-4 pt-2" role="main">
            <Outlet />
          </main>
        </div>
      </div>
    </LayoutContext.Provider>
  );
};

export default Layout;
