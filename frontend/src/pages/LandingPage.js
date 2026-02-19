import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/context/AuthContext";
import { 
  ArrowRight, 
  Users, 
  Zap, 
  Shield, 
  Smartphone,
  CheckCircle2
} from "lucide-react";

const features = [
  {
    icon: Users,
    title: "Grupos Colaborativos",
    description: "Partilhe despesas com família, amigos ou colegas de casa.",
  },
  {
    icon: Zap,
    title: "Liquidação Rápida",
    description: "Salde dívidas com um único toque. Sem complicações.",
  },
  {
    icon: Shield,
    title: "Compensação Inteligente",
    description: "O sistema simplifica automaticamente quem deve a quem.",
  },
  {
    icon: Smartphone,
    title: "Mobile-First",
    description: "Desenhado para telemóveis. Instale como app nativa.",
  },
];

export default function LandingPage() {
  const navigate = useNavigate();
  const { user, login, checkAuth, isLoading } = useAuth();

  useEffect(() => {
    checkAuth();
  }, [checkAuth]);

  useEffect(() => {
    if (user && !isLoading) {
      navigate("/dashboard", { replace: true });
    }
  }, [user, isLoading, navigate]);

  return (
    <div className="min-h-screen bg-background" data-testid="landing-page">
      {/* Hero Section */}
      <section className="relative overflow-hidden">
        {/* Background gradient */}
        <div className="absolute inset-0 bg-gradient-to-b from-primary/5 to-transparent pointer-events-none" />
        
        <div className="container mx-auto px-4 pt-12 pb-16 md:pt-20 md:pb-24">
          <div className="max-w-2xl mx-auto text-center">
            {/* Logo */}
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary/10 text-primary mb-8">
              <CheckCircle2 className="w-5 h-5" />
              <span className="text-sm font-medium">DebtMate</span>
            </div>
            
            <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold tracking-tight mb-6">
              Gestão de dívidas
              <span className="block text-primary">simplificada</span>
            </h1>
            
            <p className="text-base md:text-lg text-muted-foreground mb-8 max-w-xl mx-auto">
              Registe quem deve a quem, salde dívidas com um toque e veja posições líquidas após compensação automática.
            </p>
            
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <Button 
                size="lg" 
                onClick={login}
                className="rounded-full h-14 px-8 text-base font-medium shadow-lg btn-press"
                data-testid="login-btn"
              >
                Começar com Google
                <ArrowRight className="w-5 h-5 ml-2" />
              </Button>
            </div>
            
            <p className="text-xs text-muted-foreground mt-4">
              Grátis para sempre. Sem cartão de crédito.
            </p>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="py-16 bg-secondary/30">
        <div className="container mx-auto px-4">
          <h2 className="text-2xl font-semibold text-center mb-12">
            Tudo o que precisa
          </h2>
          
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 max-w-5xl mx-auto stagger-children">
            {features.map((feature) => {
              const Icon = feature.icon;
              return (
                <div 
                  key={feature.title}
                  className="p-6 rounded-xl bg-card border hover:shadow-md transition-shadow"
                >
                  <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center mb-4">
                    <Icon className="w-6 h-6 text-primary" />
                  </div>
                  <h3 className="font-semibold mb-2">{feature.title}</h3>
                  <p className="text-sm text-muted-foreground">{feature.description}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="py-16">
        <div className="container mx-auto px-4">
          <h2 className="text-2xl font-semibold text-center mb-12">
            Como funciona
          </h2>
          
          <div className="max-w-md mx-auto space-y-6">
            {[
              { step: "1", title: "Crie um grupo", desc: "Adicione os participantes das despesas partilhadas." },
              { step: "2", title: "Registe dívidas", desc: "Anote quem deve quanto a quem, em segundos." },
              { step: "3", title: "Salde com um toque", desc: "Use o botão 'Saldar' para liquidar automaticamente." },
            ].map((item) => (
              <div key={item.step} className="flex gap-4 items-start">
                <div className="w-10 h-10 rounded-full bg-primary text-primary-foreground flex items-center justify-center font-bold shrink-0">
                  {item.step}
                </div>
                <div>
                  <h3 className="font-semibold mb-1">{item.title}</h3>
                  <p className="text-sm text-muted-foreground">{item.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-16 bg-primary text-primary-foreground">
        <div className="container mx-auto px-4 text-center">
          <h2 className="text-2xl sm:text-3xl font-bold mb-4">
            Pronto para simplificar?
          </h2>
          <p className="text-primary-foreground/80 mb-8 max-w-md mx-auto">
            Junte-se a milhares de utilizadores que já gerem as suas despesas partilhadas de forma inteligente.
          </p>
          <Button 
            size="lg" 
            variant="secondary"
            onClick={login}
            className="rounded-full h-14 px-8 text-base font-medium btn-press"
            data-testid="cta-login-btn"
          >
            Criar conta gratuita
            <ArrowRight className="w-5 h-5 ml-2" />
          </Button>
        </div>
      </section>

      {/* Footer */}
      <footer className="py-8 border-t">
        <div className="container mx-auto px-4 text-center">
          <p className="text-sm text-muted-foreground">
            © 2026 DebtMate. Todos os direitos reservados.
          </p>
        </div>
      </footer>
    </div>
  );
}
