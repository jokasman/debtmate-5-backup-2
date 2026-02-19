import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth, getStoredToken } from "@/context/AuthContext";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogDescription,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import { 
  Plus, 
  Users, 
  ChevronRight, 
  Wallet,
  TrendingUp,
  TrendingDown,
  Link as LinkIcon,
  Loader2
} from "lucide-react";
import { cn } from "@/lib/utils";

const API_URL = process.env.REACT_APP_BACKEND_URL;

// Helper to create fetch options with auth
const authFetch = (url, options = {}) => {
  const token = getStoredToken();
  const headers = { ...options.headers };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  return fetch(url, { ...options, credentials: 'include', headers });
};

export default function Dashboard() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [groups, setGroups] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCreateGroup, setShowCreateGroup] = useState(false);
  const [showJoinGroup, setShowJoinGroup] = useState(false);
  const [newGroupName, setNewGroupName] = useState("");
  const [newGroupDescription, setNewGroupDescription] = useState("");
  const [inviteCode, setInviteCode] = useState("");
  const [creating, setCreating] = useState(false);
  const [joining, setJoining] = useState(false);

  const fetchGroups = useCallback(async () => {
    try {
      const response = await authFetch(`${API_URL}/api/groups`);
      if (response.ok) {
        const data = await response.json();
        setGroups(data);
      }
    } catch (error) {
      console.error("Error fetching groups:", error);
      toast.error("Erro ao carregar grupos");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchGroups();
  }, [fetchGroups]);

  const handleCreateGroup = async (e) => {
    e.preventDefault();
    if (!newGroupName.trim()) return;

    setCreating(true);
    try {
      const response = await authFetch(`${API_URL}/api/groups`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newGroupName,
          description: newGroupDescription || null,
        }),
      });

      if (response.ok) {
        const group = await response.json();
        setGroups([...groups, group]);
        setShowCreateGroup(false);
        setNewGroupName("");
        setNewGroupDescription("");
        toast.success("Grupo criado com sucesso!");
        navigate(`/group/${group.group_id}`);
      } else {
        toast.error("Erro ao criar grupo");
      }
    } catch (error) {
      console.error("Error creating group:", error);
      toast.error("Erro ao criar grupo");
    } finally {
      setCreating(false);
    }
  };

  const handleJoinGroup = async (e) => {
    e.preventDefault();
    if (!inviteCode.trim()) return;

    setJoining(true);
    try {
      const response = await authFetch(`${API_URL}/api/groups/join/${inviteCode}`, {
        method: "POST",
      });

      if (response.ok) {
        const group = await response.json();
        if (!groups.find(g => g.group_id === group.group_id)) {
          setGroups([...groups, group]);
        }
        setShowJoinGroup(false);
        setInviteCode("");
        toast.success("Entrou no grupo com sucesso!");
        navigate(`/group/${group.group_id}`);
      } else {
        toast.error("Código de convite inválido");
      }
    } catch (error) {
      console.error("Error joining group:", error);
      toast.error("Erro ao entrar no grupo");
    } finally {
      setJoining(false);
    }
  };

  return (
    <div className="page-content" data-testid="dashboard-page">
      {/* Header */}
      <header className="sticky-header px-4 py-4">
        <div className="flex items-center justify-between max-w-2xl mx-auto">
          <div>
            <p className="text-sm text-muted-foreground">Olá,</p>
            <h1 className="text-xl font-bold">{user?.name || "Utilizador"}</h1>
          </div>
          <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
            {user?.picture ? (
              <img 
                src={user.picture} 
                alt={user.name} 
                className="w-10 h-10 rounded-full"
              />
            ) : (
              <span className="text-primary font-semibold">
                {user?.name?.charAt(0) || "U"}
              </span>
            )}
          </div>
        </div>
      </header>

      <main className="px-4 py-6 max-w-2xl mx-auto space-y-6">
        {/* Quick Actions */}
        <div className="grid grid-cols-2 gap-3">
          <Dialog open={showCreateGroup} onOpenChange={setShowCreateGroup}>
            <DialogTrigger asChild>
              <button 
                className="quick-action-btn"
                data-testid="create-group-btn"
              >
                <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center">
                  <Plus className="w-6 h-6 text-primary" />
                </div>
                <span className="text-sm font-medium">Novo Grupo</span>
              </button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-md" aria-describedby="create-group-desc">
              <DialogHeader>
                <DialogTitle>Criar Novo Grupo</DialogTitle>
                <DialogDescription id="create-group-desc">
                  Crie um grupo para gerir despesas partilhadas.
                </DialogDescription>
              </DialogHeader>
              <form onSubmit={handleCreateGroup} className="space-y-4 mt-4">
                <div className="space-y-2">
                  <Label htmlFor="groupName">Nome do Grupo</Label>
                  <Input
                    id="groupName"
                    placeholder="Ex: Casa, Viagem, Família"
                    value={newGroupName}
                    onChange={(e) => setNewGroupName(e.target.value)}
                    className="h-12"
                    data-testid="group-name-input"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="groupDesc">Descrição (opcional)</Label>
                  <Input
                    id="groupDesc"
                    placeholder="Ex: Despesas da casa partilhada"
                    value={newGroupDescription}
                    onChange={(e) => setNewGroupDescription(e.target.value)}
                    className="h-12"
                    data-testid="group-desc-input"
                  />
                </div>
                <Button 
                  type="submit" 
                  className="w-full h-12 rounded-full"
                  disabled={creating || !newGroupName.trim()}
                  data-testid="submit-create-group"
                >
                  {creating ? (
                    <Loader2 className="w-5 h-5 animate-spin" />
                  ) : (
                    "Criar Grupo"
                  )}
                </Button>
              </form>
            </DialogContent>
          </Dialog>

          <Dialog open={showJoinGroup} onOpenChange={setShowJoinGroup}>
            <DialogTrigger asChild>
              <button 
                className="quick-action-btn"
                data-testid="join-group-btn"
              >
                <div className="w-12 h-12 rounded-full bg-secondary flex items-center justify-center">
                  <LinkIcon className="w-6 h-6 text-foreground" />
                </div>
                <span className="text-sm font-medium">Entrar em Grupo</span>
              </button>
            </DialogTrigger>
            <DialogContent className="sm:max-w-md" aria-describedby="join-group-desc">
              <DialogHeader>
                <DialogTitle>Entrar num Grupo</DialogTitle>
                <DialogDescription id="join-group-desc">
                  Insira o código de convite para entrar no grupo.
                </DialogDescription>
              </DialogHeader>
              <form onSubmit={handleJoinGroup} className="space-y-4 mt-4">
                <div className="space-y-2">
                  <Label htmlFor="inviteCode">Código de Convite</Label>
                  <Input
                    id="inviteCode"
                    placeholder="Ex: abc12345"
                    value={inviteCode}
                    onChange={(e) => setInviteCode(e.target.value)}
                    className="h-12"
                    data-testid="invite-code-input"
                  />
                </div>
                <Button 
                  type="submit" 
                  className="w-full h-12 rounded-full"
                  disabled={joining || !inviteCode.trim()}
                  data-testid="submit-join-group"
                >
                  {joining ? (
                    <Loader2 className="w-5 h-5 animate-spin" />
                  ) : (
                    "Entrar no Grupo"
                  )}
                </Button>
              </form>
            </DialogContent>
          </Dialog>
        </div>

        {/* Groups Section */}
        <section>
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold">Os Meus Grupos</h2>
            <span className="text-sm text-muted-foreground">
              {groups.length} {groups.length === 1 ? "grupo" : "grupos"}
            </span>
          </div>

          {loading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-20 rounded-xl bg-muted animate-pulse" />
              ))}
            </div>
          ) : groups.length === 0 ? (
            <Card className="p-8 text-center">
              <div className="w-16 h-16 rounded-full bg-muted flex items-center justify-center mx-auto mb-4">
                <Users className="w-8 h-8 text-muted-foreground" />
              </div>
              <h3 className="font-semibold mb-2">Sem grupos</h3>
              <p className="text-sm text-muted-foreground mb-4">
                Crie um grupo para começar a gerir despesas partilhadas.
              </p>
              <Button 
                onClick={() => setShowCreateGroup(true)}
                className="rounded-full"
                data-testid="empty-create-group-btn"
              >
                <Plus className="w-4 h-4 mr-2" />
                Criar Primeiro Grupo
              </Button>
            </Card>
          ) : (
            <div className="space-y-3 stagger-children">
              {groups.map((group) => (
                <GroupCard 
                  key={group.group_id} 
                  group={group} 
                  onClick={() => navigate(`/group/${group.group_id}`)}
                />
              ))}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}

const GroupCard = ({ group, onClick }) => {
  const [balances, setBalances] = useState(null);

  useEffect(() => {
    const fetchBalances = async () => {
      try {
        const response = await authFetch(
          `${API_URL}/api/groups/${group.group_id}/balances`
        );
        if (response.ok) {
          const data = await response.json();
          setBalances(data);
        }
      } catch (error) {
        console.error("Error fetching balances:", error);
      }
    };
    fetchBalances();
  }, [group.group_id]);

  const totalDebt = balances?.reduce((acc, b) => acc + Math.max(0, -b.net_balance), 0) || 0;
  const totalCredit = balances?.reduce((acc, b) => acc + Math.max(0, b.net_balance), 0) || 0;

  return (
    <Card 
      className="group-card"
      onClick={onClick}
      data-testid={`group-card-${group.group_id}`}
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center">
            <Users className="w-6 h-6 text-primary" />
          </div>
          <div>
            <h3 className="font-semibold">{group.name}</h3>
            <p className="text-sm text-muted-foreground">
              {group.members?.length || 1} {group.members?.length === 1 ? "membro" : "membros"}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-4">
          <div className="text-right">
            {totalDebt > 0 && (
              <div className="flex items-center gap-1 text-rose-600 dark:text-rose-400">
                <TrendingDown className="w-4 h-4" />
                <span className="text-sm font-mono font-medium">
                  {totalDebt.toFixed(2)}€
                </span>
              </div>
            )}
            {totalCredit > 0 && (
              <div className="flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                <TrendingUp className="w-4 h-4" />
                <span className="text-sm font-mono font-medium">
                  {totalCredit.toFixed(2)}€
                </span>
              </div>
            )}
            {totalDebt === 0 && totalCredit === 0 && (
              <span className="text-sm text-muted-foreground">Equilibrado</span>
            )}
          </div>
          <ChevronRight className="w-5 h-5 text-muted-foreground" />
        </div>
      </div>
    </Card>
  );
};
