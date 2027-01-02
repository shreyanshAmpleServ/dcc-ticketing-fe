import EscalationManager from 'components/EscalationManager';
import { PageLoader } from 'components/Loader';
import ProtectedRoute from 'components/ProtectedRoute';
import PublicRoute from 'components/PublicRoute';
import ScrollToTop from 'components/ScrollToTop';
// import SharedTicketViews from 'components/SharedTicketViews';
import { useAuth } from 'context/AuthContext';
import { getAuthToken } from 'utils/authStorage';
import Analytics from 'pages/Analytics';
import CustomerManagement from 'pages/Customers';
import CustomerDetail from 'pages/Customers/CustomerDetail';
// import Dashboard from 'pages/Dashboard';
import Login from 'pages/Login';
import Settings from 'pages/Settings';
import TicketDetail from 'pages/TicketDetail';
import UserProfile from 'pages/UserProfile';
import UserManagement from 'pages/Users';
import UserDetail from 'pages/Users/UserDetail';
// import Tickets from 'pages/Tickets';
import TicketManagement from 'pages/Ticket';
import DeletedTicketsPage from 'pages/Ticket/DeletedTickets';
import SuspendedTicketsPage from 'pages/Ticket/SuspendedTickets';
import UnsolvedTicketsPage from 'pages/Ticket/UnsolvedTickets';
import NotificationsPage from 'components/AllNotifications';
import ForgotPasswordOtp from 'components/forgetPasswordOTP';
import ForgotPassword from 'components/ForgetPasswords';
import ResetPassword from 'components/ResetPassword';
import ResetPasswordOtp from 'components/ResetPasswordOTP';
import VerifyOtp from 'components/verifyOTP';
import Layout from 'layout';
import CategoriesManagement from 'pages/Category';
import CompaniesManagement from 'pages/Companies';
import Dashboard from 'pages/Dashboard/Dashboard';
import DepartmentManagement from 'pages/Department';
import EmailConfigurationsManagement from 'pages/EmailConfiguration';
import RolesManagement from 'pages/Roles';
import SLAConfigurations from 'pages/SLAConfiguration';
import SystemSettingsManagement from 'pages/SystemSetting';
import AIAssistantPage from 'pages/AIAssistant';
import GroupByManagement from 'pages/GroupBy';
import { ReactElement } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
// import AgentsManagement from 'pages/Agents';

interface RouteType {
  path: string;
  element: ReactElement;
  title: string;
  status: boolean;
  requiresAuth: boolean;
  sectionKey?: string;
  icon?: string;
}

/**
 * Array of route objects defining the routes for the application.
 * @type {Array<RouteType>}
 */
const routes: RouteType[] = [
  // Public Routes
  {
    path: '/login',
    element: <Login />,
    title: 'Login',
    status: true,
    requiresAuth: false
  },

  // Protected Routes
  {
    path: '/dashboard',
    element: <Dashboard />,
    title: 'Dashboard',
    status: true,
    requiresAuth: true
  },
  // {
  //   path: '/dashboard',
  //   element: <Dashboard />,
  //   title: 'Dashboard',
  //   status: true,
  //   requiresAuth: true
  // },
  // {
  //   path: '/tickets',
  //   element: <Tickets />,
  //   title: 'Tickets',
  //   status: true,
  //   requiresAuth: true,
  //   icon: 'Tickets'
  // },
  {
    path: '/tickets',
    element: <TicketManagement />, // 👈 correct component name
    title: 'Ticket',
    status: true,
    requiresAuth: true,
    icon: 'Ticket'
  },
  {
    path: '/tickets/unsolved',
    element: <UnsolvedTicketsPage />,
    title: 'Unsolved Tickets',
    status: true,
    requiresAuth: true,
    sectionKey: 'tickets',
    icon: 'AlertCircle'
  },
  {
    path: '/suspended-tickets',
    element: <SuspendedTicketsPage />,
    title: 'Suspended Tickets',
    status: true,
    requiresAuth: true,
    sectionKey: 'suspended-tickets',
    icon: 'ShieldAlert'
  },
  {
    path: '/deleted-tickets',
    element: <DeletedTicketsPage />,
    title: 'Deleted Tickets',
    status: true,
    requiresAuth: true,
    sectionKey: 'deleted-tickets',
    icon: 'Trash2'
  },
  {
    path: '/support-type',
    element: <CategoriesManagement />, // 👈 correct component name
    title: 'Categories',
    status: true,
    requiresAuth: true,
    icon: 'FolderTree'
  },
  {
    path: '/companies',
    element: <CompaniesManagement />,
    title: 'Companies',
    status: true,
    requiresAuth: true,
    icon: 'Building2'
  },

  {
    path: '/tickets/:id',
    element: <TicketDetail />,
    title: 'Ticket Detail',
    status: true,
    requiresAuth: true,
    icon: 'FileText'
  },
  {
    path: '/analytics',
    element: <Analytics />,
    title: 'Analytics',
    status: true,
    requiresAuth: true,
    icon: 'BarChart3'
  },
  {
    path: '/settings',
    element: <Settings />,
    title: 'Settings',
    status: true,
    requiresAuth: true,
    icon: 'Settings'
  },
  {
    path: '/sla-rules',
    element: <SLAConfigurations />,
    title: 'SLA Rules',
    status: true,
    requiresAuth: true
  },
  {
    path: '/email-configuration',
    element: <EmailConfigurationsManagement />,
    title: 'Email Configuration',
    status: true,
    requiresAuth: true
  },
  {
    path: '/users',
    element: <UserManagement />,
    title: 'User Management',
    status: true,
    requiresAuth: true
  },
  {
    path: '/users/:id',
    element: <UserDetail />,
    title: 'User Details & Report',
    status: true,
    requiresAuth: true
  },
  {
    path: '/profile',
    element: <UserProfile />,
    title: 'Profile',
    status: true,
    requiresAuth: true
  },
  {
    path: '/customers',
    element: <CustomerManagement />,
    title: 'Customer Management',
    status: true,
    requiresAuth: true
  },
  {
    path: '/customers/:id',
    element: <CustomerDetail />,
    title: 'Customer Details & Report',
    status: true,
    requiresAuth: true
  },
  {
    path: '/roles',
    element: <RolesManagement />,
    title: 'Roles Management',
    status: true,
    requiresAuth: true
  },
  {
    path: '/department',
    element: <DepartmentManagement />,
    title: 'Department Management',
    status: true,
    requiresAuth: true
  },
  {
    path: '/notifications',
    element: <NotificationsPage />,
    title: 'All Notifications',
    status: true,
    requiresAuth: true
  },
  // {
  //   path: '/agents', // match the href from sidebar
  //   element: <AgentsManagement />, // component to render
  //   title: 'Agent Management', // page title
  //   status: true, // active route
  //   requiresAuth: true // route protected
  // },
  {
    path: '/escalations',
    element: (
      <EscalationManager escalationRules={[]} onCreateRule={() => {}} onUpdateRule={() => {}} onDeleteRule={() => {}} />
    ),
    title: 'Escalations',
    status: true,
    requiresAuth: true
  },
  // {
  //   path: '/team-views',
  //   element: (
  //     // <SharedTicketViews
  //       teamViews={[]}
  //       tickets={[]}
  //       currentUserId="1"
  //       onCreateView={() => {}}
  //       onUpdateView={() => {}}
  //       onDeleteView={() => {}}
  //       onSelectView={() => {}}
  //     />
  //   ),
  //   title: 'Team Views',
  //   status: true,
  //   requiresAuth: true
  // },
  {
    path: '/system-setting',
    element: <SystemSettingsManagement />,
    title: 'System Settings',
    status: true,
    requiresAuth: true,
    icon: 'Sliders'
  },
  {
    path: '/ai-assistant',
    element: <AIAssistantPage />,
    title: 'AI Assistant',
    status: true,
    requiresAuth: true,
    icon: 'Sparkles'
  },
  {
    path: '/group-by',
    element: <GroupByManagement />,
    title: 'Group By',
    status: true,
    requiresAuth: true,
    sectionKey: 'group-by',
    icon: 'Layers'
  }
];

const ROUTE_SECTION_MAP: Record<string, string> = {
  '/dashboard': 'dashboard',
  '/tickets': 'tickets',
  '/tickets/:id': 'tickets',
  '/suspended-tickets': 'suspended-tickets',
  '/deleted-tickets': 'deleted-tickets',
  '/analytics': 'analytics',
  '/users': 'users',
  '/users/:id': 'users',
  '/customers': 'customers',
  '/customers/:id': 'customers',
  '/settings': 'settings',
  '/email-configuration': 'settings',
  '/system-setting': 'settings',
  '/sla-rules': 'sla-rules',
  '/roles': 'roles',
  '/department': 'department',
  '/support-type': 'support-type',
  '/companies': 'company',
  '/group-by': 'group-by'
};

const RootRedirect = () => {
  const { isAuthenticated, isLoading } = useAuth();
  const hasToken = !!getAuthToken();

  if (isLoading && hasToken) {
    return <PageLoader mode="minimal" statusText="Loading..." />;
  }

  return <Navigate to={isAuthenticated ? '/dashboard' : '/login'} replace />;
};

const Routers = () => {
  return (
    <>
      <ScrollToTop />
      <Routes>
        <Route path="/" element={<RootRedirect />} />

        {/* Public Routes */}
        <Route
          path="/login"
          element={
            <PublicRoute>
              <Login />
            </PublicRoute>
          }
        />

        <Route
          path="/forgot-password"
          element={
            <PublicRoute>
              <ForgotPassword />
            </PublicRoute>
          }
        />

        <Route
          path="/reset-password"
          element={
            <PublicRoute>
              <ResetPassword />
            </PublicRoute>
          }
        />
        <Route
          path="/forgot-password-otp"
          element={
            <PublicRoute>
              <ForgotPasswordOtp />
            </PublicRoute>
          }
        />
        <Route
          path="/verify-otp"
          element={
            <PublicRoute>
              <VerifyOtp />
            </PublicRoute>
          }
        />
        <Route
          path="/reset-password-otp"
          element={
            <PublicRoute>
              <ResetPasswordOtp />
            </PublicRoute>
          }
        />

        {/* Protected Routes with Layout */}
        <Route
          element={
            <ProtectedRoute>
              <Layout />
            </ProtectedRoute>
          }
        >
          {routes.map(route => (
            <Route
              key={route.path}
              path={route.path}
              element={
                <ProtectedRoute sectionKey={route.sectionKey || ROUTE_SECTION_MAP[route.path]}>
                  {route.element}
                </ProtectedRoute>
              }
            />
          ))}
        </Route>
        {/* Catch all route */}
        <Route path="*" element={<RootRedirect />} />
      </Routes>
    </>
  );
};

export default Routers;
export { routes };
