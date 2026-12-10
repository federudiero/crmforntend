// src/pages/LoginPage.jsx
import { Navigate, useLocation } from "react-router-dom";
import { useAuthState } from "../hooks/useAuthState.js";
import Login from "../components/Login.jsx";
import AppLoadingScreen from "../components/AppLoadingScreen.jsx";

export default function LoginPage() {
  const { user, loading } = useAuthState();
  const loc = useLocation();

  if (loading) {
    return (
      <AppLoadingScreen
        title="Validando sesión"
        message="Revisando si ya hay una sesión activa en este navegador…"
      />
    );
  }

  if (user) return <Navigate to="/home" replace state={{ from: loc }} />;
  return <Login />;
}
