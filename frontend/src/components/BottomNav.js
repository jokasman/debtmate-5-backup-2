import { useLocation, useNavigate } from "react-router-dom";
import { Home, Users, Settings } from "lucide-react";
import { cn } from "@/lib/utils";

const navItems = [
  {
    icon: Home,
    label: "Início",
    path: "/dashboard",
  },
  {
    icon: Users,
    label: "Grupos",
    path: "/dashboard",
    section: "groups",
  },
  {
    icon: Settings,
    label: "Definições",
    path: "/settings",
  },
];

export const BottomNav = () => {
  const location = useLocation();
  const navigate = useNavigate();

  const isActive = (path) => {
    if (path === "/dashboard" && location.pathname === "/dashboard") return true;
    return location.pathname === path;
  };

  return (
    <nav className="bottom-nav" data-testid="bottom-nav">
      <div className="flex items-center justify-around h-16 max-w-md mx-auto">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = isActive(item.path);
          
          return (
            <button
              key={item.label}
              onClick={() => navigate(item.path)}
              className={cn(
                "flex flex-col items-center justify-center gap-1 px-4 py-2 rounded-xl transition-colors touch-manipulation",
                active 
                  ? "text-primary" 
                  : "text-muted-foreground hover:text-foreground"
              )}
              data-testid={`nav-${item.label.toLowerCase()}`}
            >
              <Icon className={cn("w-5 h-5", active && "stroke-[2.5px]")} />
              <span className={cn("text-xs", active ? "font-medium" : "font-normal")}>
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
