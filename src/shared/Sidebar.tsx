import {
  BarChart3,
  Building,
  Building2,
  Clock,
  FolderTree,
  LayoutDashboard,
  Settings,
  Sparkles,
  Ticket,
  User2,
  UserCog,
  Users
} from 'lucide-react';
import { useAuth } from 'context/AuthContext';
import QuickStats from 'pages/Quick Stats';
import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import ticketingLogo from '../assets/ticketing_logo.jpg';

const navigation = [
  { name: 'Dashboard', href: '/dashboard', icon: LayoutDashboard, sectionKey: 'dashboard' },
  { name: 'Ticket', href: '/tickets', icon: Ticket, sectionKey: 'tickets' },
  { name: 'Analytics', href: '/analytics', icon: BarChart3, sectionKey: 'analytics' },
  { name: 'Users', href: '/users', icon: User2, sectionKey: 'users' },
  { name: 'Customers', href: '/customers', icon: Users, sectionKey: 'customers' },
  { name: 'Settings', href: '/settings', icon: Settings, sectionKey: 'settings' },
  { name: 'SLA Rules', href: '/sla-rules', icon: Clock, sectionKey: 'sla-rules' },
  { name: 'Roles', href: '/roles', icon: UserCog, sectionKey: 'roles' },
  { name: 'Department', href: '/department', icon: Building, sectionKey: 'department' },
  { name: 'Support Type', href: '/support-type', icon: FolderTree, sectionKey: 'support-type' },
  { name: 'Company', href: '/companies', icon: Building2, sectionKey: 'company' },
  { name: 'AI Assistant', href: '/ai-assistant', icon: Sparkles }
];
interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
  isCollapsed: boolean;
}
const Sidebar: React.FC<SidebarProps> = ({ isOpen, onClose, isCollapsed }) => {
  const location = useLocation();
  const { hasSectionPermission } = useAuth();
  const visibleNavigation = navigation.filter(item => hasSectionPermission(item.sectionKey));
  return (
    <>
      <nav
        className={`hidden md:block h-[calc(100vh-64px)] overflow-auto border-r border-gray-200 fixed left-0 top-16 z-40
    bg-white shadow-sm transition-all duration-300
    ${isCollapsed ? 'w-16' : 'w-64'}
  `}
      >
        <div className={isCollapsed ? 'py-4 px-3' : 'p-4'}>
          <ul className="space-y-3">
            {visibleNavigation.map(item => {
              const isActive = location.pathname === item.href;
              const Icon = item.icon;

              return (
                <li key={item.name}>
                  <Link
                    title={item.name}
                    to={item.href}
                    className={`flex items-center px-3 py-2 rounded-md text-sm font-medium
                transition-colors no-underline
                ${isActive
                        ? '!bg-primary-50 !text-primary-700 border-r-2 !border-primary-500'
                        : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
                      }
                ${isCollapsed && isActive ? ' !bg-primary-600 !text-white' : ''}
                ${isCollapsed ? ' !p-2' : 'px-3 py-2'}
              `}
                  >
                    <Icon className={isCollapsed ? '!h-5 !w-5' : 'h-5 w-5'} />

                    {/* hide text when collapsed */}
                    {!isCollapsed && <span className="ml-3">{item.name}</span>}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>

        {/* Hide bottom stats when minimized */}
        {!isCollapsed && <QuickStats />}
      </nav>

      {/* Mobile sidebar overlay */}
      <div
        className={`fixed inset-0 z-[60] transition-opacity ${isOpen ? 'pointer-events-auto' : 'pointer-events-none'}`}
        aria-hidden={!isOpen}
      >
        <div
          className={`absolute inset-0 bg-black/30 transition-opacity ${isOpen ? 'opacity-100' : 'opacity-0'}`}
          onClick={onClose}
        />

        <aside
          className={`absolute left-0 top-0 bottom-0 w-64 bg-white shadow-lg transform transition-transform overflow-y-auto ${isOpen ? 'translate-x-0' : '-translate-x-full'
            }`}
          role="dialog"
          aria-modal="true"
        >
          <div className="p-4 pt-6">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <img
                  src={ticketingLogo}
                  alt="DoubleClick Support"
                  className="h-9 w-9 rounded-lg object-contain shrink-0"
                />
                <div className="ml-1">
                  <h3 className="text-sm font-semibold text-gray-900">DoubleClick</h3>
                  <p className="text-xs text-gray-500">Support</p>
                </div>
              </div>
              <button onClick={onClose} className="px-2 py-1 text-xs font-medium text-gray-600 hover:bg-gray-100 rounded-md">
                Close
              </button>
            </div>

            <ul className="space-y-1.5">
              {visibleNavigation.map(item => {
                const isActive = location.pathname === item.href;
                const Icon = item.icon;
                return (
                  <li key={item.name}>
                    <Link
                      to={item.href}
                      onClick={onClose}
                      className={`flex items-center px-3 py-2 rounded-md text-sm font-medium transition-colors no-underline ${isActive
                          ? '!bg-primary-50 !text-primary-700 border-r-2 !border-primary-500'
                          : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
                        }`}
                    >
                      <Icon className="mr-3 h-5 w-5 shrink-0" />
                      <span>{item.name}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>

          <div className="border-t border-gray-100 mt-2">
            <QuickStats />
          </div>
        </aside>
      </div>

      {/* spacer to push content on desktop (so main content doesn't overlap) */}
      <div className={`hidden md:block ${isCollapsed ? 'w-16' : 'w-64'}`} aria-hidden="true" />
    </>
  );
};

export default Sidebar;
// import {
//   AlertTriangle,
//   BarChart3,
//   Eye,
//   LayoutDashboard,
//   Settings,
//   Ticket,
//   Users,
//   User,
//   ChevronDown,
//   ChevronRight
// } from 'lucide-react';
// import React, { useState } from 'react';
// import { Link, useLocation } from 'react-router-dom';
// import { useTickets } from '../context/TicketContext';

// const navigation = [
//   { name: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
//   { name: 'Tickets', href: '/tickets', icon: Ticket },
//   { name: 'Analytics', href: '/analytics', icon: BarChart3 },
//   { name: 'Users', href: '/users', icon: User },
//   { name: 'Customers', href: '/customers', icon: Users },
//   { name: 'Team Views', href: '/team-views', icon: Eye },
//   { name: 'Escalations', href: '/escalations', icon: AlertTriangle },
//   {
//     name: 'Settings',
//     icon: Settings,
//     children: [
//       { name: 'System Settings', href: '/system-setting' },
//       { name: 'Email Configuration', href: '/settings/email' }
//     ]
//   }
// ];

// const Sidebar: React.FC = () => {
//   const { state } = useTickets();
//   const location = useLocation();
//   const [openMenu, setOpenMenu] = useState<string | null>(null);

//   const toggleMenu = (name: string) => {
//     setOpenMenu(openMenu === name ? null : name);
//   };

//   return (
//     <nav className="w-64 bg-white shadow-sm h-[calc(100vh-64px)] border-r border-gray-200">
//       <div className="p-4">
//         <ul className="space-y-2">
//           {navigation.map(item => {
//             const isActive = location.pathname === item.href;

//             if (item.children) {
//               const isExpanded = openMenu === item.name;
//               return (
//                 <li key={item.name}>
//                   <button
//                     onClick={() => toggleMenu(item.name)}
//                     className={`flex items-center w-full px-3 py-2 rounded-md text-sm font-medium transition-colors ${
//                       isExpanded
//                         ? 'bg-primary-50 text-primary-700'
//                         : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
//                     }`}
//                   >
//                     <item.icon className="mr-3 h-5 w-5" />
//                     <span className="flex-1 text-left">{item.name}</span>
//                     {isExpanded ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
//                   </button>

//                   {isExpanded && (
//                     <ul className="mt-2 ml-8 space-y-1">
//                       {item.children.map(sub => {
//                         const isSubActive = location.pathname === sub.href;
//                         return (
//                           <li key={sub.name}>
//                             <Link
//                               to={sub.href}
//                               className={`block px-3 py-1 rounded-md text-sm ${
//                                 isSubActive
//                                   ? 'bg-primary-100 text-primary-700'
//                                   : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'
//                               }`}
//                             >
//                               {sub.name}
//                             </Link>
//                           </li>
//                         );
//                       })}
//                     </ul>
//                   )}
//                 </li>
//               );
//             }

//             return (
//               <li key={item.name}>
//                 <Link
//                   to={item.href}
//                   className={`flex items-center px-3 py-2 rounded-md text-sm font-medium transition-colors ${
//                     isActive
//                       ? 'bg-primary-50 text-primary-700 border-r-2 border-primary-500'
//                       : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
//                   }`}
//                 >
//                   <item.icon className="mr-3 h-5 w-5" />
//                   {item.name}
//                 </Link>
//               </li>
//             );
//           })}
//         </ul>
//       </div>

//       {/* Quick Stats */}
//       <div className="p-4 border-t border-gray-200 mt-8">
//         <h3 className="text-sm font-medium text-gray-900 mb-3">Quick Stats</h3>
//         <div className="space-y-2">
//           <div className="flex justify-between text-sm">
//             <span className="text-gray-600">Open Tickets</span>
//             <span className="font-medium text-blue-600">{state.stats.open_tickets || 0}</span>
//           </div>
//           <div className="flex justify-between text-sm">
//             <span className="text-gray-600">In Progress</span>
//             <span className="font-medium text-orange-600">{state.stats.in_progress_tickets || 0}</span>
//           </div>
//           <div className="flex justify-between text-sm">
//             <span className="text-gray-600">SLA Breached</span>
//             <span className="font-medium text-red-600">{state.stats.sla_breached || 0}</span>
//           </div>
//         </div>
//       </div>
//     </nav>
//   );
// };

// export default Sidebar;
