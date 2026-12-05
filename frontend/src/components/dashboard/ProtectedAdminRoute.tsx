import React, { useEffect, useState } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { LoadingSpinner } from '@/components/common/LoadingSpinner';
import {
  authService,
  getPortalDashboardPath,
  getUserPortalRole,
  type StaffRole,
} from '@/services/auth.service';
import { useAppStore } from '@/store/useAppStore';

interface ProtectedAdminRouteProps {
  allowedRoles?: StaffRole[];
}

export const ProtectedAdminRoute: React.FC<ProtectedAdminRouteProps> = ({
  allowedRoles,
}) => {
  const location = useLocation();
  const adminUser = useAppStore((s) => s.adminUser);
  const setAdminUser = useAppStore((s) => s.setAdminUser);
  const [checking, setChecking] = useState(!adminUser);

  useEffect(() => {
    let active = true;
    const verify = async () => {
      if (adminUser) {
        setChecking(false);
        return;
      }
      const user = await authService.verifySession();
      if (active) {
        setAdminUser(user);
        setChecking(false);
      }
    };
    verify();
    return () => {
      active = false;
    };
  }, [adminUser, setAdminUser]);

  if (checking) {
    return <LoadingSpinner fullScreen label="Verifying portal session..." />;
  }

  if (!adminUser) {
    return <Navigate to="/admin/login" state={{ from: location.pathname }} replace />;
  }

  const userRole = getUserPortalRole(adminUser);
  if (allowedRoles && userRole && !allowedRoles.includes(userRole)) {
    return <Navigate to={getPortalDashboardPath(adminUser)} replace />;
  }

  return <Outlet />;
};
