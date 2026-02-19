import { useState, useEffect, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useAuth, getStoredToken } from "@/context/AuthContext";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { toast } from "sonner";
import {
  ArrowLeft,
  Plus,
  MoreVertical,
  UserPlus,
  Copy,
  RefreshCw,
  TrendingUp,
  TrendingDown,
  ArrowRight,
  CheckCircle2,
  Loader2,
  Users,
  Wallet,
  Receipt,
  History,
  Pencil,
  Trash2,
  Clock,
  AlertCircle,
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

export default function GroupPage() {
  const { groupId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [group, setGroup] = useState(null);
  const [entities, setEntities] = useState([]);
  const [debts, setDebts] = useState([]);
  const [payments, setPayments] = useState([]);
  const [balances, setBalances] = useState([]);
  const [simplified, setSimplified] = useState([]);
  const [summary, setSummary] = useState(null);
  const [auditHistory, setAuditHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState("raw");
  const [activeTab, setActiveTab] = useState("overview");
  const [deleting, setDeleting] = useState(null);

  // Modal states
  const [showAddDebt, setShowAddDebt] = useState(false);
  const [showAddPayment, setShowAddPayment] = useState(false);
  const [showAddEntity, setShowAddEntity] = useState(false);
  const [showInvite, setShowInvite] = useState(false);
  const [showEditEntity, setShowEditEntity] = useState(false);
  const [showEditDebt, setShowEditDebt] = useState(false);
  const [showEditPayment, setShowEditPayment] = useState(false);

  // Form states
  const [newDebt, setNewDebt] = useState({ debtor_id: "", creditor_id: "", amount: "", note: "" });
  const [newPayment, setNewPayment] = useState({ payer_id: "", receiver_id: "", amount: "", note: "" });
  const [newEntity, setNewEntity] = useState({ name: "", entity_type: "person", note: "" });
  const [editingEntity, setEditingEntity] = useState(null);
  const [editingDebt, setEditingDebt] = useState(null);
  const [editingPayment, setEditingPayment] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const fetchGroupData = useCallback(async () => {
    try {
      const [groupRes, entitiesRes, debtsRes, paymentsRes, balancesRes, simplifiedRes, summaryRes, auditRes] = await Promise.all([
        authFetch(`${API_URL}/api/groups/${groupId}`),
        authFetch(`${API_URL}/api/entities?group_id=${groupId}`),
        authFetch(`${API_URL}/api/debts?group_id=${groupId}`),
        authFetch(`${API_URL}/api/payments?group_id=${groupId}`),
        authFetch(`${API_URL}/api/groups/${groupId}/balances`),
        authFetch(`${API_URL}/api/groups/${groupId}/simplified`),
        authFetch(`${API_URL}/api/groups/${groupId}/summary`),
        authFetch(`${API_URL}/api/groups/${groupId}/audit-history`),
      ]);

      if (groupRes.ok) setGroup(await groupRes.json());
      if (entitiesRes.ok) setEntities(await entitiesRes.json());
      if (debtsRes.ok) setDebts(await debtsRes.json());
      if (paymentsRes.ok) setPayments(await paymentsRes.json());
      if (balancesRes.ok) setBalances(await balancesRes.json());
      if (simplifiedRes.ok) setSimplified(await simplifiedRes.json());
      if (summaryRes.ok) setSummary(await summaryRes.json());
      if (auditRes.ok) setAuditHistory(await auditRes.json());
    } catch (error) {
      console.error("Error fetching group data:", error);
      toast.error("Erro ao carregar dados do grupo");
    } finally {
      setLoading(false);
    }
  }, [groupId]);

  useEffect(() => {
    fetchGroupData();
  }, [fetchGroupData]);

  // WebSocket for real-time updates
  useEffect(() => {
    let ws = null;

    const connectWs = () => {
      try {
        const wsUrl = API_URL.replace('https://', 'wss://').replace('http://', 'ws://');
        ws = new WebSocket(`${wsUrl}/ws/${groupId}`);

        ws.onmessage = (event) => {
          try {
            const data = JSON.parse(event.data);
            if (["debt_created", "payment_created", "debt_settled", "entity_created"].includes(data.type)) {
              fetchGroupData();
            }
          } catch (e) {
            console.error("WebSocket message parse error:", e);
          }
        };

        ws.onerror = () => console.log("WebSocket error - will use polling fallback");
      } catch (error) {
        console.log("WebSocket connection failed");
      }
    };

    connectWs();
    return () => ws?.close();
  }, [groupId, fetchGroupData]);

  const handleCreateEntity = async (e) => {
    e.preventDefault();
    if (!newEntity.name.trim()) return;

    setSubmitting(true);
    try {
      const response = await authFetch(`${API_URL}/api/entities`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...newEntity, group_id: groupId }),
      });

      if (response.ok) {
        const entity = await response.json();
        setEntities([...entities, entity]);
        setShowAddEntity(false);
        setNewEntity({ name: "", entity_type: "person", note: "" });
        toast.success("Entidade criada!");
      }
    } catch (error) {
      toast.error("Erro ao criar entidade");
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpdateEntity = async (e) => {
    e.preventDefault();
    if (!editingEntity) return;

    setSubmitting(true);
    try {
      const response = await authFetch(`${API_URL}/api/entities/${editingEntity.entity_id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: editingEntity.name,
          entity_type: editingEntity.entity_type,
          note: editingEntity.note,
        }),
      });

      if (response.ok) {
        setShowEditEntity(false);
        setEditingEntity(null);
        toast.success("Entidade atualizada!");
        fetchGroupData();
      }
    } catch (error) {
      toast.error("Erro ao atualizar entidade");
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateDebt = async (e) => {
    e.preventDefault();
    if (!newDebt.debtor_id || !newDebt.creditor_id || !newDebt.amount) return;

    setSubmitting(true);
    try {
      const response = await authFetch(`${API_URL}/api/debts`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...newDebt,
          amount: parseFloat(newDebt.amount),
          group_id: groupId,
        }),
      });

      if (response.ok) {
        setShowAddDebt(false);
        setNewDebt({ debtor_id: "", creditor_id: "", amount: "", note: "" });
        toast.success("Dívida registada!");
        fetchGroupData();
      }
    } catch (error) {
      toast.error("Erro ao registar dívida");
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpdateDebt = async (e) => {
    e.preventDefault();
    if (!editingDebt) return;

    setSubmitting(true);
    try {
      const response = await authFetch(`${API_URL}/api/debts/${editingDebt.debt_id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          debtor_id: editingDebt.debtor_id,
          creditor_id: editingDebt.creditor_id,
          amount: parseFloat(editingDebt.amount),
          note: editingDebt.note,
        }),
      });

      if (response.ok) {
        setShowEditDebt(false);
        setEditingDebt(null);
        toast.success("Dívida atualizada!");
        fetchGroupData();
      }
    } catch (error) {
      toast.error("Erro ao atualizar dívida");
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreatePayment = async (e) => {
    e.preventDefault();
    if (!newPayment.payer_id || !newPayment.receiver_id || !newPayment.amount) return;

    setSubmitting(true);
    try {
      const response = await authFetch(`${API_URL}/api/payments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...newPayment,
          amount: parseFloat(newPayment.amount),
          group_id: groupId,
        }),
      });

      if (response.ok) {
        setShowAddPayment(false);
        setNewPayment({ payer_id: "", receiver_id: "", amount: "", note: "" });
        toast.success("Pagamento registado!");
        fetchGroupData();
      }
    } catch (error) {
      toast.error("Erro ao registar pagamento");
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpdatePayment = async (e) => {
    e.preventDefault();
    if (!editingPayment) return;

    setSubmitting(true);
    try {
      const response = await authFetch(`${API_URL}/api/payments/${editingPayment.payment_id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          payer_id: editingPayment.payer_id,
          receiver_id: editingPayment.receiver_id,
          amount: parseFloat(editingPayment.amount),
          note: editingPayment.note,
        }),
      });

      if (response.ok) {
        setShowEditPayment(false);
        setEditingPayment(null);
        toast.success("Pagamento atualizado!");
        fetchGroupData();
      }
    } catch (error) {
      toast.error("Erro ao atualizar pagamento");
    } finally {
      setSubmitting(false);
    }
  };

  const openEditEntity = (entity) => {
    setEditingEntity({ ...entity });
    setShowEditEntity(true);
  };

  const openEditDebt = (debt) => {
    setEditingDebt({ ...debt, amount: debt.original_amount.toString() });
    setShowEditDebt(true);
  };

  const openEditPayment = (payment) => {
    setEditingPayment({ ...payment, amount: payment.amount.toString() });
    setShowEditPayment(true);
  };

  const handleDeleteDebt = async (debtId) => {
    if (!window.confirm("Tem a certeza que quer eliminar esta dívida? Esta ação será registada no histórico.")) {
      return;
    }
    
    setDeleting(debtId);
    try {
      const response = await authFetch(`${API_URL}/api/debts/${debtId}`, {
        method: "DELETE",
      });

      if (response.ok) {
        toast.success("Dívida eliminada");
        fetchGroupData();
      } else {
        toast.error("Erro ao eliminar dívida");
      }
    } catch (error) {
      toast.error("Erro ao eliminar dívida");
    } finally {
      setDeleting(null);
    }
  };

  const handleDeletePayment = async (paymentId) => {
    if (!window.confirm("Tem a certeza que quer eliminar este pagamento? Esta ação será registada no histórico.")) {
      return;
    }
    
    setDeleting(paymentId);
    try {
      const response = await authFetch(`${API_URL}/api/payments/${paymentId}`, {
        method: "DELETE",
      });

      if (response.ok) {
        toast.success("Pagamento eliminado");
        fetchGroupData();
      } else {
        toast.error("Erro ao eliminar pagamento");
      }
    } catch (error) {
      toast.error("Erro ao eliminar pagamento");
    } finally {
      setDeleting(null);
    }
  };

  const copyInviteCode = () => {
    if (group?.invite_code) {
      navigator.clipboard.writeText(group.invite_code);
      toast.success("Código copiado!");
    }
  };

  const getEntityName = (entityId) => {
    const entity = entities.find((e) => e.entity_id === entityId);
    return entity?.name || "Desconhecido";
  };

  if (loading) {
    return (
      <div className="page-content flex items-center justify-center min-h-screen">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="page-content" data-testid="group-page">
      {/* Header */}
      <header className="sticky-header px-4 py-3">
        <div className="flex items-center justify-between max-w-2xl mx-auto">
          <div className="flex items-center gap-3">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => navigate("/dashboard")}
              className="rounded-full"
              data-testid="back-btn"
            >
              <ArrowLeft className="w-5 h-5" />
            </Button>
            <div>
              <h1 className="font-bold text-lg">{group?.name}</h1>
              <p className="text-xs text-muted-foreground">
                {group?.members?.length || 1} membros
              </p>
            </div>
          </div>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon" className="rounded-full" data-testid="group-menu-btn">
                <MoreVertical className="w-5 h-5" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={() => setShowInvite(true)}>
                <UserPlus className="w-4 h-4 mr-2" />
                Convidar
              </DropdownMenuItem>
              <DropdownMenuItem onClick={fetchGroupData}>
                <RefreshCw className="w-4 h-4 mr-2" />
                Atualizar
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </header>

      <main className="px-4 py-4 max-w-2xl mx-auto space-y-4">
        {/* Summary Cards */}
        <div className="grid grid-cols-2 gap-3">
          <Card className="p-4 bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-900">
            <div className="flex items-center gap-2 mb-1">
              <TrendingDown className="w-4 h-4 text-rose-600 dark:text-rose-400" />
              <span className="text-xs text-rose-600 dark:text-rose-400 font-medium">Total a Pagar</span>
            </div>
            <p className="text-2xl font-bold font-mono text-rose-600 dark:text-rose-400">
              {balances.reduce((acc, b) => acc + Math.max(0, b.to_pay), 0).toFixed(2)}€
            </p>
          </Card>
          <Card className="p-4 bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900">
            <div className="flex items-center gap-2 mb-1">
              <TrendingUp className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <span className="text-xs text-emerald-600 dark:text-emerald-400 font-medium">Total a Receber</span>
            </div>
            <p className="text-2xl font-bold font-mono text-emerald-600 dark:text-emerald-400">
              {balances.reduce((acc, b) => acc + Math.max(0, b.to_receive), 0).toFixed(2)}€
            </p>
          </Card>
        </div>

        {/* Natural Language Summary */}
        {summary?.summaries?.length > 0 && (
          <Card className="p-4">
            <h3 className="text-sm font-semibold mb-2 flex items-center gap-2">
              <Wallet className="w-4 h-4" />
              Resumo
            </h3>
            <div className="space-y-1">
              {summary.summaries.map((s, i) => (
                <p key={i} className="text-sm text-muted-foreground">{s}</p>
              ))}
            </div>
          </Card>
        )}

        {/* Tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
          <TabsList className="w-full grid grid-cols-4 h-12">
            <TabsTrigger value="overview" className="text-xs" data-testid="tab-overview">
              <Users className="w-4 h-4 mr-1" />
              Saldos
            </TabsTrigger>
            <TabsTrigger value="debts" className="text-xs" data-testid="tab-debts">
              <Receipt className="w-4 h-4 mr-1" />
              Dívidas
            </TabsTrigger>
            <TabsTrigger value="payments" className="text-xs" data-testid="tab-payments">
              <Wallet className="w-4 h-4 mr-1" />
              Pagamentos
            </TabsTrigger>
            <TabsTrigger value="history" className="text-xs" data-testid="tab-history">
              <History className="w-4 h-4 mr-1" />
              Histórico
            </TabsTrigger>
          </TabsList>

          {/* Overview Tab - Balances */}
          <TabsContent value="overview" className="mt-4 space-y-4">
            {/* View Mode Toggle */}
            <div className="flex gap-2">
              <Button
                variant={viewMode === "raw" ? "default" : "outline"}
                size="sm"
                onClick={() => setViewMode("raw")}
                className="rounded-full text-xs"
                data-testid="view-raw-btn"
              >
                Modo Bruto
              </Button>
              <Button
                variant={viewMode === "simplified" ? "default" : "outline"}
                size="sm"
                onClick={() => setViewMode("simplified")}
                className="rounded-full text-xs"
                data-testid="view-simplified-btn"
              >
                Simplificado
              </Button>
            </div>

            {viewMode === "raw" ? (
              <div className="space-y-2">
                {balances.length === 0 ? (
                  <EmptyState
                    icon={Users}
                    title="Sem entidades"
                    description="Adicione entidades para começar a registar dívidas."
                    action={() => setShowAddEntity(true)}
                    actionLabel="Adicionar Entidade"
                  />
                ) : (
                  balances.map((balance) => (
                    <Card
                      key={balance.entity_id}
                      className="p-4 cursor-pointer hover:bg-accent/50 transition-colors"
                      onClick={() => navigate(`/entity/${balance.entity_id}`)}
                      data-testid={`balance-card-${balance.entity_id}`}
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <div className="entity-avatar">
                            {balance.name.charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <p className="font-medium">{balance.name}</p>
                            <div className="flex flex-col gap-0.5 mt-1">
                              {balance.to_pay > 0 && (
                                <p className="text-xs text-rose-600 dark:text-rose-400">
                                  A pagar: {balance.to_pay.toFixed(2)}€
                                </p>
                              )}
                              {balance.to_receive > 0 && (
                                <p className="text-xs text-emerald-600 dark:text-emerald-400">
                                  A receber: {balance.to_receive.toFixed(2)}€
                                </p>
                              )}
                              {balance.to_pay === 0 && balance.to_receive === 0 && (
                                <p className="text-xs text-muted-foreground">Equilibrado</p>
                              )}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-3">
                          <div className="text-right">
                            <p className="text-xs text-muted-foreground mb-1">Saldo</p>
                            <p
                              className={cn(
                                "font-mono font-bold text-lg",
                                balance.net_balance > 0
                                  ? "text-emerald-600 dark:text-emerald-400"
                                  : balance.net_balance < 0
                                  ? "text-rose-600 dark:text-rose-400"
                                  : "text-muted-foreground"
                              )}
                            >
                              {balance.net_balance >= 0 ? "+" : ""}
                              {balance.net_balance.toFixed(2)}€
                            </p>
                          </div>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                            onClick={(e) => {
                              e.stopPropagation();
                              const entity = entities.find(ent => ent.entity_id === balance.entity_id);
                              if (entity) openEditEntity(entity);
                            }}
                            data-testid={`edit-entity-${balance.entity_id}`}
                          >
                            <Pencil className="w-4 h-4" />
                          </Button>
                        </div>
                      </div>
                    </Card>
                  ))
                )}
              </div>
            ) : (
              // Simplified view with large names
              <div className="space-y-3">
                {simplified.length === 0 ? (
                  <Card className="p-8 text-center">
                    <CheckCircle2 className="w-12 h-12 text-emerald-500 mx-auto mb-3" />
                    <p className="font-semibold">Tudo equilibrado!</p>
                    <p className="text-sm text-muted-foreground">
                      Não há pagamentos pendentes.
                    </p>
                  </Card>
                ) : (
                  simplified.map((item, i) => (
                    <Card key={i} className="p-4">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <div className="flex flex-col items-center">
                            <div className="entity-avatar w-12 h-12 bg-rose-100 dark:bg-rose-900/30 text-rose-600 dark:text-rose-400 text-lg">
                              {item.debtor_name.charAt(0)}
                            </div>
                            <span className="text-sm font-medium mt-1">{item.debtor_name}</span>
                          </div>
                          <ArrowRight className="w-6 h-6 text-muted-foreground mx-2" />
                          <div className="flex flex-col items-center">
                            <div className="entity-avatar w-12 h-12 bg-emerald-100 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400 text-lg">
                              {item.creditor_name.charAt(0)}
                            </div>
                            <span className="text-sm font-medium mt-1">{item.creditor_name}</span>
                          </div>
                        </div>
                        <p className="font-mono font-bold text-xl">{item.amount.toFixed(2)}€</p>
                      </div>
                    </Card>
                  ))
                )}
              </div>
            )}
          </TabsContent>

          {/* Debts Tab - Same style as Payments */}
          <TabsContent value="debts" className="mt-4 space-y-4">
            <Button
              onClick={() => setShowAddDebt(true)}
              className="w-full rounded-full h-12"
              data-testid="add-debt-btn"
            >
              <Plus className="w-5 h-5 mr-2" />
              Registar Dívida
            </Button>

            {debts.length === 0 ? (
              <EmptyState
                icon={Receipt}
                title="Sem dívidas"
                description="Registe uma dívida para começar."
              />
            ) : (
              <ScrollArea className="h-[400px]">
                <div className="space-y-2">
                  {debts.map((debt) => (
                    <Card key={debt.debt_id} className="p-4" data-testid={`debt-card-${debt.debt_id}`}>
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-full bg-rose-100 dark:bg-rose-900/30 flex items-center justify-center">
                            <Receipt className="w-5 h-5 text-rose-600 dark:text-rose-400" />
                          </div>
                          <div>
                            <p className="text-sm">
                              <span className="font-medium">{getEntityName(debt.debtor_id)}</span>
                              <span className="text-muted-foreground"> deve a </span>
                              <span className="font-medium">{getEntityName(debt.creditor_id)}</span>
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {new Date(debt.created_at).toLocaleDateString("pt-PT")}
                              {debt.note && ` • ${debt.note}`}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <p className="font-mono font-bold text-rose-600 dark:text-rose-400">
                            {debt.original_amount.toFixed(2)}€
                          </p>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                            onClick={() => openEditDebt(debt)}
                            data-testid={`edit-debt-${debt.debt_id}`}
                          >
                            <Pencil className="w-4 h-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-rose-600 hover:text-rose-700 hover:bg-rose-100"
                            onClick={() => handleDeleteDebt(debt.debt_id)}
                            disabled={deleting === debt.debt_id}
                            data-testid={`delete-debt-${debt.debt_id}`}
                          >
                            {deleting === debt.debt_id ? (
                              <Loader2 className="w-4 h-4 animate-spin" />
                            ) : (
                              <Trash2 className="w-4 h-4" />
                            )}
                          </Button>
                        </div>
                      </div>
                    </Card>
                  ))}
                </div>
              </ScrollArea>
            )}
          </TabsContent>

          {/* Payments Tab */}
          <TabsContent value="payments" className="mt-4 space-y-4">
            <Button
              onClick={() => setShowAddPayment(true)}
              className="w-full rounded-full h-12"
              data-testid="add-payment-btn"
            >
              <Plus className="w-5 h-5 mr-2" />
              Registar Pagamento
            </Button>

            {payments.length === 0 ? (
              <EmptyState
                icon={Wallet}
                title="Sem pagamentos"
                description="Os pagamentos aparecerão aqui."
              />
            ) : (
              <ScrollArea className="h-[400px]">
                <div className="space-y-2">
                  {payments.map((payment) => (
                    <Card key={payment.payment_id} className="p-4" data-testid={`payment-card-${payment.payment_id}`}>
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-full bg-emerald-100 dark:bg-emerald-900/30 flex items-center justify-center">
                            <Wallet className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                          </div>
                          <div>
                            <p className="text-sm">
                              <span className="font-medium">{getEntityName(payment.payer_id)}</span>
                              <span className="text-muted-foreground"> pagou a </span>
                              <span className="font-medium">{getEntityName(payment.receiver_id)}</span>
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {new Date(payment.created_at).toLocaleDateString("pt-PT")}
                              {payment.note && ` • ${payment.note}`}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <p className="font-mono font-bold text-emerald-600 dark:text-emerald-400">
                            {payment.amount.toFixed(2)}€
                          </p>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8"
                            onClick={() => openEditPayment(payment)}
                            data-testid={`edit-payment-${payment.payment_id}`}
                          >
                            <Pencil className="w-4 h-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-rose-600 hover:text-rose-700 hover:bg-rose-100"
                            onClick={() => handleDeletePayment(payment.payment_id)}
                            disabled={deleting === payment.payment_id}
                            data-testid={`delete-payment-${payment.payment_id}`}
                          >
                            {deleting === payment.payment_id ? (
                              <Loader2 className="w-4 h-4 animate-spin" />
                            ) : (
                              <Trash2 className="w-4 h-4" />
                            )}
                          </Button>
                        </div>
                      </div>
                    </Card>
                  ))}
                </div>
              </ScrollArea>
            )}
          </TabsContent>

          {/* History Tab - Audit Log */}
          <TabsContent value="history" className="mt-4 space-y-4">
            <Card className="p-4 bg-amber-50 dark:bg-amber-950/30 border-amber-200 dark:border-amber-900">
              <div className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                <p className="text-sm text-amber-700 dark:text-amber-300">
                  Este histórico mostra todos os registos eliminados. Estas entradas são imutáveis e servem para auditoria.
                </p>
              </div>
            </Card>
            
            {auditHistory.length === 0 ? (
              <Card className="p-8 text-center">
                <div className="w-16 h-16 rounded-full bg-muted flex items-center justify-center mx-auto mb-4">
                  <History className="w-8 h-8 text-muted-foreground" />
                </div>
                <h3 className="font-semibold mb-2">Histórico Vazio</h3>
                <p className="text-sm text-muted-foreground">
                  Nenhum registo foi eliminado ainda.
                </p>
              </Card>
            ) : (
              <ScrollArea className="h-[400px]">
                <div className="space-y-2">
                  {auditHistory.map((log) => (
                    <Card key={log.audit_id} className="p-4 border-l-4 border-l-amber-500" data-testid={`audit-log-${log.audit_id}`}>
                      <div className="flex items-start gap-3">
                        <div className={cn(
                          "w-10 h-10 rounded-full flex items-center justify-center shrink-0",
                          log.record_type === "debt" 
                            ? "bg-rose-100 dark:bg-rose-900/30" 
                            : "bg-emerald-100 dark:bg-emerald-900/30"
                        )}>
                          {log.record_type === "debt" ? (
                            <Receipt className="w-5 h-5 text-rose-600 dark:text-rose-400" />
                          ) : (
                            <Wallet className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between mb-1">
                            <Badge variant="outline" className="text-amber-600 border-amber-300">
                              <Trash2 className="w-3 h-3 mr-1" />
                              {log.record_type === "debt" ? "Dívida Eliminada" : "Pagamento Eliminado"}
                            </Badge>
                            <p className={cn(
                              "font-mono font-bold",
                              log.record_type === "debt" 
                                ? "text-rose-600 dark:text-rose-400" 
                                : "text-emerald-600 dark:text-emerald-400"
                            )}>
                              {log.amount.toFixed(2)}€
                            </p>
                          </div>
                          <p className="text-sm font-medium">
                            {log.entity_from_name} → {log.entity_to_name}
                          </p>
                          {log.note && (
                            <p className="text-xs text-muted-foreground mt-1">
                              Nota: {log.note}
                            </p>
                          )}
                          <div className="flex items-center gap-1 mt-2 text-xs text-muted-foreground">
                            <Clock className="w-3 h-3" />
                            <span>
                              Eliminado por {log.deleted_by_user_name} em{" "}
                              {new Date(log.deleted_at).toLocaleString("pt-PT", {
                                day: "2-digit",
                                month: "2-digit",
                                year: "numeric",
                                hour: "2-digit",
                                minute: "2-digit"
                              })}
                            </span>
                          </div>
                          <p className="text-xs text-muted-foreground mt-1">
                            Criado originalmente em: {new Date(log.original_created_at).toLocaleDateString("pt-PT")}
                          </p>
                        </div>
                      </div>
                    </Card>
                  ))}
                </div>
              </ScrollArea>
            )}
          </TabsContent>
        </Tabs>

        {/* Quick Action - Add Entity */}
        <Button
          variant="outline"
          onClick={() => setShowAddEntity(true)}
          className="w-full rounded-full h-12"
          data-testid="add-entity-btn"
        >
          <UserPlus className="w-5 h-5 mr-2" />
          Adicionar Entidade
        </Button>
      </main>

      {/* Create Entity Dialog */}
      <Dialog open={showAddEntity} onOpenChange={setShowAddEntity}>
        <DialogContent className="sm:max-w-md" aria-describedby="entity-dialog-desc">
          <DialogHeader>
            <DialogTitle>Nova Entidade</DialogTitle>
            <DialogDescription id="entity-dialog-desc">
              Adicione uma pessoa, conta ou empresa ao grupo.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateEntity} className="space-y-4 mt-4">
            <div className="space-y-2">
              <Label htmlFor="entityName">Nome</Label>
              <Input
                id="entityName"
                placeholder="Ex: João, Restaurante, Supermercado"
                value={newEntity.name}
                onChange={(e) => setNewEntity({ ...newEntity, name: e.target.value })}
                className="h-12"
                data-testid="entity-name-input"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="entityType">Tipo</Label>
              <Select
                value={newEntity.entity_type}
                onValueChange={(value) => setNewEntity({ ...newEntity, entity_type: value })}
              >
                <SelectTrigger className="h-12" data-testid="entity-type-select">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="person">Pessoa</SelectItem>
                  <SelectItem value="account">Conta</SelectItem>
                  <SelectItem value="company">Empresa</SelectItem>
                  <SelectItem value="other">Outro</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <Button
              type="submit"
              className="w-full h-12 rounded-full"
              disabled={submitting || !newEntity.name.trim()}
              data-testid="submit-entity"
            >
              {submitting ? <Loader2 className="w-5 h-5 animate-spin" /> : "Criar Entidade"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* Edit Entity Dialog */}
      <Dialog open={showEditEntity} onOpenChange={setShowEditEntity}>
        <DialogContent className="sm:max-w-md" aria-describedby="edit-entity-dialog-desc">
          <DialogHeader>
            <DialogTitle>Editar Entidade</DialogTitle>
            <DialogDescription id="edit-entity-dialog-desc">
              Atualize os dados da entidade.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleUpdateEntity} className="space-y-4 mt-4">
            <div className="space-y-2">
              <Label htmlFor="editEntityName">Nome</Label>
              <Input
                id="editEntityName"
                value={editingEntity?.name || ""}
                onChange={(e) => setEditingEntity({ ...editingEntity, name: e.target.value })}
                className="h-12"
                data-testid="edit-entity-name-input"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="editEntityType">Tipo</Label>
              <Select
                value={editingEntity?.entity_type || "person"}
                onValueChange={(value) => setEditingEntity({ ...editingEntity, entity_type: value })}
              >
                <SelectTrigger className="h-12" data-testid="edit-entity-type-select">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="person">Pessoa</SelectItem>
                  <SelectItem value="account">Conta</SelectItem>
                  <SelectItem value="company">Empresa</SelectItem>
                  <SelectItem value="other">Outro</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <Button
              type="submit"
              className="w-full h-12 rounded-full"
              disabled={submitting || !editingEntity?.name?.trim()}
              data-testid="submit-edit-entity"
            >
              {submitting ? <Loader2 className="w-5 h-5 animate-spin" /> : "Guardar Alterações"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* Create Debt Dialog */}
      <Dialog open={showAddDebt} onOpenChange={setShowAddDebt}>
        <DialogContent className="sm:max-w-md" aria-describedby="debt-dialog-desc">
          <DialogHeader>
            <DialogTitle>Registar Dívida</DialogTitle>
            <DialogDescription id="debt-dialog-desc">
              Registe quem deve a quem e o valor.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateDebt} className="space-y-4 mt-4">
            <div className="space-y-2">
              <Label>Quem deve?</Label>
              <Select
                value={newDebt.debtor_id}
                onValueChange={(value) => setNewDebt({ ...newDebt, debtor_id: value })}
              >
                <SelectTrigger className="h-12" data-testid="debt-debtor-select">
                  <SelectValue placeholder="Selecionar devedor" />
                </SelectTrigger>
                <SelectContent>
                  {entities.map((entity) => (
                    <SelectItem key={entity.entity_id} value={entity.entity_id}>
                      {entity.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>A quem?</Label>
              <Select
                value={newDebt.creditor_id}
                onValueChange={(value) => setNewDebt({ ...newDebt, creditor_id: value })}
              >
                <SelectTrigger className="h-12" data-testid="debt-creditor-select">
                  <SelectValue placeholder="Selecionar credor" />
                </SelectTrigger>
                <SelectContent>
                  {entities
                    .filter((e) => e.entity_id !== newDebt.debtor_id)
                    .map((entity) => (
                      <SelectItem key={entity.entity_id} value={entity.entity_id}>
                        {entity.name}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Valor (€)</Label>
              <div className="currency-input-wrapper">
                <span className="currency-symbol">€</span>
                <Input
                  type="number"
                  step="0.01"
                  min="0.01"
                  placeholder="0.00"
                  value={newDebt.amount}
                  onChange={(e) => setNewDebt({ ...newDebt, amount: e.target.value })}
                  className="h-12 pl-8 font-mono"
                  data-testid="debt-amount-input"
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Nota (opcional)</Label>
              <Input
                placeholder="Ex: Jantar de terça"
                value={newDebt.note}
                onChange={(e) => setNewDebt({ ...newDebt, note: e.target.value })}
                className="h-12"
                data-testid="debt-note-input"
              />
            </div>
            <div className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setShowAddEntity(true)}
                className="flex-1 h-12 rounded-full"
              >
                <Plus className="w-4 h-4 mr-1" />
                Nova Entidade
              </Button>
              <Button
                type="submit"
                className="flex-1 h-12 rounded-full"
                disabled={submitting || !newDebt.debtor_id || !newDebt.creditor_id || !newDebt.amount}
                data-testid="submit-debt"
              >
                {submitting ? <Loader2 className="w-5 h-5 animate-spin" /> : "Registar"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      {/* Edit Debt Dialog */}
      <Dialog open={showEditDebt} onOpenChange={setShowEditDebt}>
        <DialogContent className="sm:max-w-md" aria-describedby="edit-debt-dialog-desc">
          <DialogHeader>
            <DialogTitle>Editar Dívida</DialogTitle>
            <DialogDescription id="edit-debt-dialog-desc">
              Atualize os dados da dívida.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleUpdateDebt} className="space-y-4 mt-4">
            <div className="space-y-2">
              <Label>Quem deve?</Label>
              <Select
                value={editingDebt?.debtor_id || ""}
                onValueChange={(value) => setEditingDebt({ ...editingDebt, debtor_id: value })}
              >
                <SelectTrigger className="h-12" data-testid="edit-debt-debtor-select">
                  <SelectValue placeholder="Selecionar devedor" />
                </SelectTrigger>
                <SelectContent>
                  {entities.map((entity) => (
                    <SelectItem key={entity.entity_id} value={entity.entity_id}>
                      {entity.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>A quem?</Label>
              <Select
                value={editingDebt?.creditor_id || ""}
                onValueChange={(value) => setEditingDebt({ ...editingDebt, creditor_id: value })}
              >
                <SelectTrigger className="h-12" data-testid="edit-debt-creditor-select">
                  <SelectValue placeholder="Selecionar credor" />
                </SelectTrigger>
                <SelectContent>
                  {entities
                    .filter((e) => e.entity_id !== editingDebt?.debtor_id)
                    .map((entity) => (
                      <SelectItem key={entity.entity_id} value={entity.entity_id}>
                        {entity.name}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Valor (€)</Label>
              <div className="currency-input-wrapper">
                <span className="currency-symbol">€</span>
                <Input
                  type="number"
                  step="0.01"
                  min="0.01"
                  value={editingDebt?.amount || ""}
                  onChange={(e) => setEditingDebt({ ...editingDebt, amount: e.target.value })}
                  className="h-12 pl-8 font-mono"
                  data-testid="edit-debt-amount-input"
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Nota (opcional)</Label>
              <Input
                value={editingDebt?.note || ""}
                onChange={(e) => setEditingDebt({ ...editingDebt, note: e.target.value })}
                className="h-12"
                data-testid="edit-debt-note-input"
              />
            </div>
            <Button
              type="submit"
              className="w-full h-12 rounded-full"
              disabled={submitting || !editingDebt?.debtor_id || !editingDebt?.creditor_id || !editingDebt?.amount}
              data-testid="submit-edit-debt"
            >
              {submitting ? <Loader2 className="w-5 h-5 animate-spin" /> : "Guardar Alterações"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* Create Payment Dialog */}
      <Dialog open={showAddPayment} onOpenChange={setShowAddPayment}>
        <DialogContent className="sm:max-w-md" aria-describedby="payment-dialog-desc">
          <DialogHeader>
            <DialogTitle>Registar Pagamento</DialogTitle>
            <DialogDescription id="payment-dialog-desc">
              Registe um pagamento efectuado.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreatePayment} className="space-y-4 mt-4">
            <div className="space-y-2">
              <Label>Quem pagou?</Label>
              <Select
                value={newPayment.payer_id}
                onValueChange={(value) => setNewPayment({ ...newPayment, payer_id: value })}
              >
                <SelectTrigger className="h-12" data-testid="payment-payer-select">
                  <SelectValue placeholder="Selecionar pagador" />
                </SelectTrigger>
                <SelectContent>
                  {entities.map((entity) => (
                    <SelectItem key={entity.entity_id} value={entity.entity_id}>
                      {entity.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>A quem?</Label>
              <Select
                value={newPayment.receiver_id}
                onValueChange={(value) => setNewPayment({ ...newPayment, receiver_id: value })}
              >
                <SelectTrigger className="h-12" data-testid="payment-receiver-select">
                  <SelectValue placeholder="Selecionar recebedor" />
                </SelectTrigger>
                <SelectContent>
                  {entities
                    .filter((e) => e.entity_id !== newPayment.payer_id)
                    .map((entity) => (
                      <SelectItem key={entity.entity_id} value={entity.entity_id}>
                        {entity.name}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Valor (€)</Label>
              <div className="currency-input-wrapper">
                <span className="currency-symbol">€</span>
                <Input
                  type="number"
                  step="0.01"
                  min="0.01"
                  placeholder="0.00"
                  value={newPayment.amount}
                  onChange={(e) => setNewPayment({ ...newPayment, amount: e.target.value })}
                  className="h-12 pl-8 font-mono"
                  data-testid="payment-amount-input"
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Nota (opcional)</Label>
              <Input
                placeholder="Ex: Transferência bancária"
                value={newPayment.note}
                onChange={(e) => setNewPayment({ ...newPayment, note: e.target.value })}
                className="h-12"
                data-testid="payment-note-input"
              />
            </div>
            <Button
              type="submit"
              className="w-full h-12 rounded-full"
              disabled={submitting || !newPayment.payer_id || !newPayment.receiver_id || !newPayment.amount}
              data-testid="submit-payment"
            >
              {submitting ? <Loader2 className="w-5 h-5 animate-spin" /> : "Registar Pagamento"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* Edit Payment Dialog */}
      <Dialog open={showEditPayment} onOpenChange={setShowEditPayment}>
        <DialogContent className="sm:max-w-md" aria-describedby="edit-payment-dialog-desc">
          <DialogHeader>
            <DialogTitle>Editar Pagamento</DialogTitle>
            <DialogDescription id="edit-payment-dialog-desc">
              Atualize os dados do pagamento.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleUpdatePayment} className="space-y-4 mt-4">
            <div className="space-y-2">
              <Label>Quem pagou?</Label>
              <Select
                value={editingPayment?.payer_id || ""}
                onValueChange={(value) => setEditingPayment({ ...editingPayment, payer_id: value })}
              >
                <SelectTrigger className="h-12" data-testid="edit-payment-payer-select">
                  <SelectValue placeholder="Selecionar pagador" />
                </SelectTrigger>
                <SelectContent>
                  {entities.map((entity) => (
                    <SelectItem key={entity.entity_id} value={entity.entity_id}>
                      {entity.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>A quem?</Label>
              <Select
                value={editingPayment?.receiver_id || ""}
                onValueChange={(value) => setEditingPayment({ ...editingPayment, receiver_id: value })}
              >
                <SelectTrigger className="h-12" data-testid="edit-payment-receiver-select">
                  <SelectValue placeholder="Selecionar recebedor" />
                </SelectTrigger>
                <SelectContent>
                  {entities
                    .filter((e) => e.entity_id !== editingPayment?.payer_id)
                    .map((entity) => (
                      <SelectItem key={entity.entity_id} value={entity.entity_id}>
                        {entity.name}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Valor (€)</Label>
              <div className="currency-input-wrapper">
                <span className="currency-symbol">€</span>
                <Input
                  type="number"
                  step="0.01"
                  min="0.01"
                  value={editingPayment?.amount || ""}
                  onChange={(e) => setEditingPayment({ ...editingPayment, amount: e.target.value })}
                  className="h-12 pl-8 font-mono"
                  data-testid="edit-payment-amount-input"
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label>Nota (opcional)</Label>
              <Input
                value={editingPayment?.note || ""}
                onChange={(e) => setEditingPayment({ ...editingPayment, note: e.target.value })}
                className="h-12"
                data-testid="edit-payment-note-input"
              />
            </div>
            <Button
              type="submit"
              className="w-full h-12 rounded-full"
              disabled={submitting || !editingPayment?.payer_id || !editingPayment?.receiver_id || !editingPayment?.amount}
              data-testid="submit-edit-payment"
            >
              {submitting ? <Loader2 className="w-5 h-5 animate-spin" /> : "Guardar Alterações"}
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* Invite Dialog */}
      <Dialog open={showInvite} onOpenChange={setShowInvite}>
        <DialogContent className="sm:max-w-md" aria-describedby="invite-dialog-desc">
          <DialogHeader>
            <DialogTitle>Convidar Membros</DialogTitle>
            <DialogDescription id="invite-dialog-desc">
              Partilhe o código de convite para adicionar membros ao grupo.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 mt-4">
            <p className="text-sm text-muted-foreground">
              Partilhe este código de convite com quem quer adicionar ao grupo.
            </p>
            <div className="flex items-center gap-2">
              <Input
                value={group?.invite_code || ""}
                readOnly
                className="h-12 font-mono text-center text-lg"
                data-testid="invite-code-display"
              />
              <Button
                variant="outline"
                size="icon"
                onClick={copyInviteCode}
                className="h-12 w-12 shrink-0"
                data-testid="copy-invite-btn"
              >
                <Copy className="w-5 h-5" />
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

// Helper Components
const EmptyState = ({ icon: Icon, title, description, action, actionLabel }) => (
  <Card className="p-8 text-center">
    <div className="w-16 h-16 rounded-full bg-muted flex items-center justify-center mx-auto mb-4">
      <Icon className="w-8 h-8 text-muted-foreground" />
    </div>
    <h3 className="font-semibold mb-2">{title}</h3>
    <p className="text-sm text-muted-foreground mb-4">{description}</p>
    {action && (
      <Button onClick={action} className="rounded-full">
        <Plus className="w-4 h-4 mr-2" />
        {actionLabel}
      </Button>
    )}
  </Card>
);
