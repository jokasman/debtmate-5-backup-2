import { useNavigate } from "react-router-dom";
import { useAuth } from "@/context/AuthContext";
import { useTheme } from "@/components/ThemeProvider";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  ArrowLeft,
  User,
  Moon,
  Sun,
  Monitor,
  LogOut,
  Shield,
  Info,
} from "lucide-react";

export default function SettingsPage() {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const { theme, setTheme } = useTheme();

  return (
    <div className="page-content" data-testid="settings-page">
      {/* Header */}
      <header className="sticky-header px-4 py-3">
        <div className="flex items-center gap-3 max-w-2xl mx-auto">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => navigate("/dashboard")}
            className="rounded-full"
            data-testid="back-btn"
          >
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <h1 className="font-bold text-lg">Definições</h1>
        </div>
      </header>

      <main className="px-4 py-6 max-w-2xl mx-auto space-y-6">
        {/* Profile Section */}
        <section>
          <h2 className="text-sm font-medium text-muted-foreground mb-3">PERFIL</h2>
          <Card className="p-4">
            <div className="flex items-center gap-4">
              <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center overflow-hidden">
                {user?.picture ? (
                  <img
                    src={user.picture}
                    alt={user.name}
                    className="w-16 h-16 rounded-full object-cover"
                  />
                ) : (
                  <User className="w-8 h-8 text-primary" />
                )}
              </div>
              <div>
                <p className="font-semibold text-lg">{user?.name || "Utilizador"}</p>
                <p className="text-sm text-muted-foreground">{user?.email}</p>
              </div>
            </div>
          </Card>
        </section>

        {/* Appearance Section */}
        <section>
          <h2 className="text-sm font-medium text-muted-foreground mb-3">APARÊNCIA</h2>
          <Card className="divide-y">
            <div className="p-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                {theme === "dark" ? (
                  <Moon className="w-5 h-5 text-muted-foreground" />
                ) : theme === "light" ? (
                  <Sun className="w-5 h-5 text-muted-foreground" />
                ) : (
                  <Monitor className="w-5 h-5 text-muted-foreground" />
                )}
                <div>
                  <p className="font-medium">Tema</p>
                  <p className="text-sm text-muted-foreground">
                    Escolha o tema da aplicação
                  </p>
                </div>
              </div>
              <Select value={theme} onValueChange={setTheme}>
                <SelectTrigger className="w-32" data-testid="theme-select">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="system">
                    <div className="flex items-center gap-2">
                      <Monitor className="w-4 h-4" />
                      Sistema
                    </div>
                  </SelectItem>
                  <SelectItem value="light">
                    <div className="flex items-center gap-2">
                      <Sun className="w-4 h-4" />
                      Claro
                    </div>
                  </SelectItem>
                  <SelectItem value="dark">
                    <div className="flex items-center gap-2">
                      <Moon className="w-4 h-4" />
                      Escuro
                    </div>
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>
          </Card>
        </section>

        {/* About Section */}
        <section>
          <h2 className="text-sm font-medium text-muted-foreground mb-3">SOBRE</h2>
          <Card className="divide-y">
            <div className="p-4 flex items-center gap-3">
              <Info className="w-5 h-5 text-muted-foreground" />
              <div>
                <p className="font-medium">DebtMate</p>
                <p className="text-sm text-muted-foreground">Versão 1.0.0</p>
              </div>
            </div>
            <div className="p-4 flex items-center gap-3">
              <Shield className="w-5 h-5 text-muted-foreground" />
              <div>
                <p className="font-medium">Privacidade</p>
                <p className="text-sm text-muted-foreground">
                  Os seus dados estão seguros e encriptados
                </p>
              </div>
            </div>
          </Card>
        </section>

        {/* Logout */}
        <Button
          variant="destructive"
          onClick={logout}
          className="w-full rounded-full h-12"
          data-testid="logout-btn"
        >
          <LogOut className="w-5 h-5 mr-2" />
          Terminar Sessão
        </Button>
      </main>
    </div>
  );
}
