import React, { useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Bell,
  Briefcase,
  ChevronRight,
  ClipboardCheck,
  CreditCard,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Settings,
  ShoppingBag,
  Users,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { BrandLogo } from '@/components/common/BrandLogo';
import { Badge } from '@/components/ui/Badge';
import { env } from '@/config/env';
import { adminService } from '@/services/admin.service';
import {
  authService,
  getPortalDashboardPath,
  getUserPortalRole,
  type StaffRole,
} from '@/services/auth.service';
import { useAppStore } from '@/store/useAppStore';
import { cn } from '@/utils/cn';
import { formatDateTime } from '@/utils/formatters';

interface SidebarLinkItem {
  to: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  visible: boolean;
  allowedRoles: StaffRole[];
}

const SIDEBAR_LINKS: SidebarLinkItem[] = [
  {
    to: '/admin/dashboard',
    label: 'Support Dashboard',
    icon: LayoutDashboard,
    visible: true,
    allowedRoles: ['ADMIN', 'AGENT', 'SUPER_TECHNICIAN'],
  },
  {
    to: '/admin/customers',
    label: 'Customers',
    icon: Users,
    visible: true,
    allowedRoles: ['ADMIN'],
  },
  {
    to: '/admin/services',
    label: 'Services',
    icon: Briefcase,
    visible: env.enableAdminServiceManagement,
    allowedRoles: ['ADMIN'],
  },
  {
    to: '/admin/orders',
    label: 'Orders & Invoices',
    icon: ShoppingBag,
    visible: true,
    allowedRoles: ['ADMIN'],
  },
  {
    to: '/admin/payments',
    label: 'Payments',
    icon: CreditCard,
    visible: true,
    allowedRoles: ['ADMIN'],
  },
  {
    to: '/admin/onboarding',
    label: 'Onboarding Intake',
    icon: ClipboardCheck,
    visible: true,
    allowedRoles: ['ADMIN'],
  },
  {
    to: '/admin/conversations',
    label: 'Support Sessions',
    icon: MessageSquare,
    visible: env.enableAiChat,
    allowedRoles: ['ADMIN', 'AGENT', 'SUPER_TECHNICIAN'],
  },
  {
    to: '/admin/settings',
    label: 'Settings',
    icon: Settings,
    visible: true,
    allowedRoles: ['ADMIN'],
  },
];

export const AdminLayout: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();

  const adminUser = useAppStore((s) => s.adminUser);
  const setAdminUser = useAppStore((s) => s.setAdminUser);
  const collapsed = useAppStore((s) => s.adminSidebarCollapsed);
  const toggleSidebar = useAppStore((s) => s.toggleAdminSidebar);

  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [globalQuery, setGlobalQuery] = useState('');

  const { data: notifications = [], refetch: refetchNotifs } = useQuery({
    queryKey: ['admin-notifications'],
    queryFn: () => adminService.getNotifications(),
    refetchInterval: 5000,
    retry: false,
  });

  const unreadCount = notifications.filter((n) => !n.read).length;

  const portalHome = getPortalDashboardPath(adminUser);
  const userRole = getUserPortalRole(adminUser) ?? 'AGENT';
  const isAdmin = userRole === 'ADMIN';
  const portalLabel =
    userRole === 'ADMIN'
      ? 'Admin Portal'
      : userRole === 'SUPER_TECHNICIAN'
        ? 'Super Technician Portal'
        : 'Employee Portal';

  const navLinks = SIDEBAR_LINKS.filter(
    (item) => item.visible && item.allowedRoles.includes(userRole)
  ).map((item) =>
    item.label === 'Support Dashboard' ? { ...item, to: portalHome } : item
  );

  const currentModule =
    navLinks.find((link) => location.pathname.startsWith(link.to))?.label ?? 'CRM';

  const handleLogout = async () => {
    await authService.logout();
    setAdminUser(null);
    queryClient.clear();
    toast.success('Signed out of Admin CRM.');
    navigate('/admin/login');
  };

  const handleGlobalSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (!globalQuery.trim()) return;
    navigate(`/admin/customers?q=${encodeURIComponent(globalQuery.trim())}`);
    setGlobalQuery('');
  };

  return (
    <div className="flex min-h-screen bg-slate-50">
      {/* Desktop Sidebar */}
      <aside
        className={cn(
          'hidden border-r border-white/[0.08] bg-[#080C14] text-slate-300 lg:flex lg:flex-col transition-all duration-200',
          collapsed ? 'w-20' : 'w-64'
        )}
      >
        <div className="flex h-16 items-center justify-between border-b border-white/[0.08] px-4">
          <Link to={portalHome} className="overflow-hidden">
            <BrandLogo variant="light" compact />
          </Link>
        </div>

        <nav className="flex-1 space-y-1 px-3 py-5" aria-label="CRM Modules">
          {navLinks.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                className={({ isActive }) =>
                  cn(
                    'flex items-center gap-3 rounded-md border-l-2 px-3 py-2.5 text-[13px] font-medium transition-colors duration-150',
                    isActive
                      ? 'border-[#2855FF] bg-white/[0.07] text-white'
                      : 'border-transparent text-slate-400 hover:bg-white/[0.04] hover:text-slate-100'
                  )
                }
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                {!collapsed && <span>{item.label}</span>}
              </NavLink>
            );
          })}
        </nav>

        <div className="border-t border-navy-800 p-3 space-y-2">
          <button
            type="button"
            onClick={toggleSidebar}
            className="flex w-full items-center gap-3 rounded-sm px-3 py-2 text-xs font-medium text-slate-300 hover:bg-navy-900 hover:text-white"
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {collapsed ? (
              <PanelLeftOpen className="h-4 w-4 shrink-0" />
            ) : (
              <>
                <PanelLeftClose className="h-4 w-4 shrink-0" />
                <span>Collapse Sidebar</span>
              </>
            )}
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="flex w-full items-center gap-3 rounded-sm px-3 py-2 text-xs font-medium text-red-300 hover:bg-navy-900 hover:text-red-200"
          >
            <LogOut className="h-4 w-4 shrink-0" />
            {!collapsed && <span>Sign Out</span>}
          </button>
        </div>
      </aside>

      {/* Mobile Sidebar Overlay */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden" role="dialog" aria-modal="true">
          <div
            className="fixed inset-0 bg-navy-950/60"
            onClick={() => setMobileNavOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 flex w-64 flex-col bg-[#080C14] text-slate-300">
            <div className="flex h-16 items-center justify-between border-b border-white/[0.08] px-4">
              <BrandLogo variant="light" compact />
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                aria-label="Close sidebar"
                className="p-1.5 text-slate-300 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 space-y-1 px-3 py-4">
              {navLinks.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    onClick={() => setMobileNavOpen(false)}
                    className={({ isActive }) =>
                      cn(
                        'flex items-center gap-3 rounded-md border-l-2 px-3 py-2.5 text-[13px] font-medium transition-colors',
                        isActive
                          ? 'border-[#2855FF] bg-white/[0.07] text-white'
                          : 'border-transparent text-slate-400 hover:bg-white/[0.04] hover:text-white'
                      )
                    }
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </NavLink>
                );
              })}
            </nav>
            <div className="border-t border-navy-800 p-3">
              <button
                type="button"
                onClick={handleLogout}
                className="flex w-full items-center gap-3 rounded-sm px-3 py-2 text-xs font-medium text-red-300 hover:bg-navy-900"
              >
                <LogOut className="h-4 w-4" />
                <span>Sign Out</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 border-b border-slate-200 bg-white">
          <div className="flex h-16 items-center justify-between gap-4 px-4 sm:px-6">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileNavOpen(true)}
                aria-label="Open navigation menu"
                className="rounded-sm border border-slate-200 p-1.5 text-navy-900 lg:hidden"
              >
                <Menu className="h-5 w-5" />
              </button>
              <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-slate-500">
                <Link to={portalHome} className="hover:text-navy-900">
                  {portalLabel}
                </Link>
                <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="font-semibold text-navy-900">{currentModule}</span>
              </nav>
            </div>

            <div className="flex items-center gap-3">
              {isAdmin && (
                <form onSubmit={handleGlobalSearch} className="hidden md:block">
                  <div className="relative">
                    <Search
                      className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400"
                      aria-hidden="true"
                    />
                    <input
                      type="search"
                      value={globalQuery}
                      onChange={(e) => setGlobalQuery(e.target.value)}
                      placeholder="Search customers..."
                      aria-label="Global CRM customer search"
                      className="h-8 w-52 rounded-sm border border-slate-200 bg-slate-50 pl-8 pr-3 text-xs text-navy-900 focus:border-corporate-blue focus:bg-white focus:outline-none"
                    />
                  </div>
                </form>
              )}

              {env.useMockApi && (
                <Badge variant="warning" className="hidden sm:inline-flex">
                  Demo Data (Mock Mode)
                </Badge>
              )}

              <div className="relative">
                <button
                  type="button"
                  onClick={() => setNotifOpen((prev) => !prev)}
                  aria-label="Open notifications"
                  className="relative rounded-sm border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 hover:text-navy-900"
                >
                  <Bell className="h-4 w-4" />
                  {unreadCount > 0 && (
                    <span className="absolute -right-1 -top-1 flex h-4 w-4 items-center justify-center rounded-full bg-corporate-blue text-[10px] font-bold text-white">
                      {unreadCount}
                    </span>
                  )}
                </button>

                {notifOpen && (
                  <div className="absolute right-0 mt-2 w-80 border border-slate-200 bg-white shadow-elevated z-40">
                    <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
                      <span className="font-display text-xs font-bold uppercase tracking-wider text-navy-900">
                        Notifications
                      </span>
                      <button
                        type="button"
                        onClick={async () => {
                          await adminService.markAllNotificationsRead();
                          refetchNotifs();
                        }}
                        className="text-[11px] font-semibold text-corporate-blue hover:underline"
                      >
                        Mark all read
                      </button>
                    </div>
                    <div className="max-h-72 divide-y divide-slate-100 overflow-y-auto">
                      {notifications.length === 0 ? (
                        <p className="px-4 py-6 text-center text-xs text-slate-500">
                          No pending support notifications.
                        </p>
                      ) : (
                        notifications.map((n) => (
                          <div key={n.id} className={cn('px-4 py-3', !n.read && 'bg-blue-50/40')}>
                            <p className="text-xs font-semibold text-navy-900">{n.title}</p>
                            <p className="mt-0.5 text-[11px] text-slate-600">{n.description}</p>
                            <p className="mt-1 text-[10px] text-slate-400">
                              {formatDateTime(n.createdAt)}
                            </p>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                )}
              </div>

              <div className="hidden border-l border-slate-200 pl-3 sm:block text-right">
                <p className="text-xs font-semibold text-navy-900">{adminUser?.name}</p>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-[#2563EB]">
                  {portalLabel}
                </p>
              </div>
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
};
