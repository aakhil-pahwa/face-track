import { useEffect } from "react";
import { useLocation } from "wouter";
import { useGetAdminMe, useAdminLogout } from "@workspace/api-client-react";
import { Link } from "wouter";
import { 
  LayoutDashboard, 
  Users, 
  Camera, 
  ShieldAlert, 
  FileText, 
  Settings,
  LogOut,
  Loader2
} from "lucide-react";
import { cn } from "@/lib/utils";

function SidebarItem({ icon: Icon, label, href, active }: { icon: any, label: string, href: string, active: boolean }) {
  return (
    <Link href={href}>
      <div className={cn(
        "flex items-center gap-3 px-3 py-2 rounded-md transition-colors cursor-pointer",
        active 
          ? "bg-primary/10 text-primary hover:bg-primary/20" 
          : "text-muted-foreground hover:bg-secondary hover:text-foreground"
      )}>
        <Icon className="w-5 h-5" />
        <span className="font-medium">{label}</span>
      </div>
    </Link>
  );
}

export function AppLayout({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();
  const { data: admin, isLoading, isError } = useGetAdminMe();
  const logout = useAdminLogout();
  const [, setLocation] = useLocation();

  useEffect(() => {
    if (!isLoading && (isError || !admin?.loggedIn) && location !== "/") {
      setLocation("/");
    }
  }, [isLoading, isError, admin, location, setLocation]);

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!admin?.loggedIn && location !== "/") {
    return null; // Will redirect
  }

  if (location === "/") {
    return <>{children}</>;
  }

  return (
    <div className="flex h-screen bg-background text-foreground overflow-hidden">
      {/* Sidebar */}
      <div className="w-64 bg-card border-r border-border flex flex-col">
        <div className="p-6 border-b border-border flex items-center gap-3">
          <div className="w-8 h-8 rounded bg-primary flex items-center justify-center">
            <Camera className="w-5 h-5 text-primary-foreground" />
          </div>
          <div className="font-bold text-lg tracking-tight uppercase">FaceGuard</div>
        </div>
        
        <div className="flex-1 p-4 space-y-1 overflow-y-auto">
          <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2 px-2 mt-4">Overview</div>
          <SidebarItem icon={LayoutDashboard} label="Dashboard" href="/dashboard" active={location === "/dashboard"} />
          <SidebarItem icon={Camera} label="Live Scanner" href="/attendance" active={location === "/attendance"} />
          
          <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2 px-2 mt-6">Management</div>
          <SidebarItem icon={Users} label="Registry" href="/users" active={location.startsWith("/users")} />
          <SidebarItem icon={ShieldAlert} label="Security Logs" href="/security" active={location === "/security"} />
          <SidebarItem icon={FileText} label="Reports" href="/reports" active={location === "/reports"} />
          
          <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2 px-2 mt-6">System</div>
          <SidebarItem icon={Settings} label="Settings" href="/settings" active={location === "/settings"} />
        </div>
        
        <div className="p-4 border-t border-border">
          <div 
            className="flex items-center gap-3 px-3 py-2 rounded-md text-muted-foreground hover:bg-destructive/10 hover:text-destructive transition-colors cursor-pointer"
            onClick={() => logout.mutate(undefined, { onSuccess: () => setLocation("/") })}
          >
            <LogOut className="w-5 h-5" />
            <span className="font-medium">Sign Out</span>
          </div>
        </div>
      </div>
      
      {/* Main Content */}
      <div className="flex-1 overflow-y-auto">
        {children}
      </div>
    </div>
  );
}
