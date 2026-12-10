// src/main.jsx
import React from "react";
import ReactDOM from "react-dom/client";
import { createBrowserRouter, RouterProvider } from "react-router-dom";
import "./index.css";

import LoginPage from "./pages/LoginPage.jsx";
import RequireAuth from "./components/RequireAuth.jsx";
import AppErrorBoundary from "./components/AppErrorBoundary.jsx";
import Home from "./pages/home.jsx";

import { applyStoredTheme } from "./lib/theme.js";

applyStoredTheme();

const router = createBrowserRouter([
  { path: "/", element: <LoginPage /> },
  {
    element: <RequireAuth />,
    children: [{ path: "/home/:convId?", element: <Home /> }],
  },
]);

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <AppErrorBoundary>
      <RouterProvider router={router} />
    </AppErrorBoundary>
  </React.StrictMode>
);
