import { createBrowserRouter } from "react-router-dom";
import Login from "../components/Login";
import ChangePassword from "../components/Auth/ChangePassword";
import ForgotPassword from "../components/Auth/ForgotPassword";
import ProtectedRoute from "../components/ProtectedRoute";

import Main from "../layout/Main";
import Dashboard from "../pages/Dashboard";
import Projects from "../pages/Projects";
import WorkflowAndClosure from "../pages/WorkflowAndClosure";
import TicketView from "../pages/tickets/TicketView";
import TicketList from "../pages/tickets/TicketList";
import VoiceAssistant from "../components/VoiceAssistant";

const router = createBrowserRouter([
  {
    path: "/",
    element: (
      <ProtectedRoute>
        <Main />
        <VoiceAssistant/>
      </ProtectedRoute>
    ),
    children: [
      // {
      //   index: true,
      //   element: <Dashboard currentUser={{ name: "Admin User" }} />,
      // },
      {
        path: "/projects",
        element: <Projects />,
      },
      {
        path: "workflow",
        element: <WorkflowAndClosure currentUser={{ name: "Admin User" }} />,
      },
      {
        path: "dashboard",
        element: <Dashboard currentUser={{ name: "Admin User" }} />,
      },
            {
        path: "tickets", 
        element: <TicketList />,
      },
      {
        path: "tickets/:id", 
        element: <TicketView />,
      },
      {
        path: "change-password",
        element: <ChangePassword />,
      },
    ],
  },
  {
    path: "/login",
    element: <Login />,
  },
  {
    path: "/forgot-password",
    element: <ForgotPassword />,
  },
]);

export default router;
