import { Navigate, useLocation } from "react-router-dom";

const ProtectedRoute = ({ children }: { children: JSX.Element }) => {
  const location = useLocation();
  const userDataRaw = localStorage.getItem("userData");

  let isAuthenticated = false;

  try {
    const userData = JSON.parse(userDataRaw || "{}");
    isAuthenticated = !!userData?.Token;
  } catch {
    isAuthenticated = false;
  }

  console.log("ProtectedRoute isAuthenticated:", isAuthenticated);

  return isAuthenticated ? (
    children
  ) : (
    <Navigate to="/login" replace state={{ from: location }} />
  );
};

export default ProtectedRoute;
