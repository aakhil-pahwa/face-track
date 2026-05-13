import { Switch, Route, Router as WouterRouter } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { AppLayout } from "@/components/layout";
import NotFound from "@/pages/not-found";
import LoginPage from "@/pages/login";

// Import pages
import Dashboard from "@/pages/dashboard";
import AttendanceScanner from "@/pages/attendance";
import UsersRegistry from "@/pages/users";
import RegisterUser from "@/pages/register-user";
import SecurityLogs from "@/pages/security";
import Reports from "@/pages/reports";
import Settings from "@/pages/settings";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

function Router() {
  return (
    <Switch>
      <Route path="/" component={LoginPage} />
      
      <Route path="/dashboard">
        <AppLayout><Dashboard /></AppLayout>
      </Route>
      
      <Route path="/attendance">
        <AppLayout><AttendanceScanner /></AppLayout>
      </Route>

      <Route path="/users">
        <AppLayout><UsersRegistry /></AppLayout>
      </Route>
      
      <Route path="/users/register">
        <AppLayout><RegisterUser /></AppLayout>
      </Route>

      <Route path="/security">
        <AppLayout><SecurityLogs /></AppLayout>
      </Route>

      <Route path="/reports">
        <AppLayout><Reports /></AppLayout>
      </Route>

      <Route path="/settings">
        <AppLayout><Settings /></AppLayout>
      </Route>
      
      <Route>
        <AppLayout><NotFound /></AppLayout>
      </Route>
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
          <Router />
        </WouterRouter>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
