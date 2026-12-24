import React, { useContext } from 'react';
import { Navigate, useLocation } from 'react-router';
import { AuthContext } from '../../../Common/AUTH/AuthProvider';


const HrPrivateRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isAuthenticated, isHR, isLoading } = useContext(AuthContext)!;
  const location = useLocation();

 
  if (isLoading) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-page">
        <span className="spinner" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/get-started" state={{ from: location }} replace />;
  }


  if (!isHR) {
    return <Navigate to="/" replace />;
  }

  return <>{children}</>;
};

export default HrPrivateRoute;