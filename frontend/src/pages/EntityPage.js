import { useState, useEffect, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { getStoredToken } from "@/context/AuthContext";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { toast } from "sonner";
import {
  ArrowLeft,
  TrendingUp,
  TrendingDown,
  Receipt,
  Wallet,
  CheckCircle2,
  Loader2,
  User,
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

export default function EntityPage() {
  const { entityId } = useParams();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [entities, setEntities] = useState([]);

  const fetchEntityData = useCallback(async () => {
    try {
      const response = await authFetch(`${API_URL}/api/entities/${entityId}/history`);
      if (response.ok) {
        const result = await response.json();
        setData(result);
        
        // Fetch all entities for name resolution
        if (result.entity?.group_id) {
          const entitiesRes = await authFetch(
            `${API_URL}/api/entities?group_id=${result.entity.group_id}`
          );
          if (entitiesRes.ok) {
            setEntities(await entitiesRes.json());
          }
        }
      }
    } catch (error) {
      console.error("Error fetching entity data:", error);
      toast.error("Erro ao carregar entidade");
    } finally {
      setLoading(false);
    }
  }, [entityId]);

  useEffect(() => {
    fetchEntityData();
  }, [fetchEntityData]);

  const handleSettleDebt = async (debtId) => {
    try {
      const response = await authFetch(`${API_URL}/api/debts/settle`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ debt_id: debtId }),
      });

      if (response.ok) {
        toast.success("Dívida saldada!");
        fetchEntityData();
      }
    } catch (error) {
      toast.error("Erro ao saldar dívida");
    }
  };

  const getEntityName = (id) => {
    const entity = entities.find((e) => e.entity_id === id);
    return entity?.name || "Desconhecido";
  };

  if (loading) {
    return (
      <div className="page-content flex items-center justify-center min-h-screen">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!data) {
    return (
      <div className="page-content p-4">
        <Button variant="ghost" onClick={() => navigate(-1)}>
          <ArrowLeft className="w-5 h-5 mr-2" />
          Voltar
        </Button>
        <p className="text-center text-muted-foreground mt-8">Entidade não encontrada</p>
      </div>
    );
  }

  const { entity, debts, payments, to_pay, to_receive, net_balance } = data;

  return (
    <div className="page-content" data-testid="entity-page">
      {/* Header */}
      <header className="sticky-header px-4 py-3">
        <div className="flex items-center gap-3 max-w-2xl mx-auto">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => navigate(-1)}
            className="rounded-full"
            data-testid="back-btn"
          >
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <div className="flex items-center gap-3">
            <div className="entity-avatar w-10 h-10">
              {entity.name.charAt(0).toUpperCase()}
            </div>
            <div>
              <h1 className="font-bold">{entity.name}</h1>
              <p className="text-xs text-muted-foreground capitalize">{entity.entity_type}</p>
            </div>
          </div>
        </div>
      </header>

      <main className="px-4 py-4 max-w-2xl mx-auto space-y-4">
        {/* Balance Summary */}
        <Card
          className={cn(
            "p-6 text-center",
            net_balance > 0
              ? "bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-900"
              : net_balance < 0
              ? "bg-rose-50 dark:bg-rose-950/30 border-rose-200 dark:border-rose-900"
              : ""
          )}
        >
          <p className="text-sm text-muted-foreground mb-1">Saldo Líquido</p>
          <p
            className={cn(
              "text-4xl font-bold font-mono",
              net_balance > 0
                ? "text-emerald-600 dark:text-emerald-400"
                : net_balance < 0
                ? "text-rose-600 dark:text-rose-400"
                : "text-foreground"
            )}
          >
            {net_balance >= 0 ? "+" : ""}
            {net_balance.toFixed(2)}€
          </p>
          <p className="text-xs text-muted-foreground mt-2">
            {net_balance > 0 && "A receber"}
            {net_balance < 0 && "A pagar"}
            {net_balance === 0 && "Equilibrado"}
          </p>
        </Card>

        {/* Stats Grid */}
        <div className="grid grid-cols-2 gap-3">
          <Card className="p-4">
            <div className="flex items-center gap-2 mb-1">
              <TrendingDown className="w-4 h-4 text-rose-500" />
              <span className="text-xs text-muted-foreground">A Pagar</span>
            </div>
            <p className="text-xl font-bold font-mono text-rose-600 dark:text-rose-400">
              {to_pay.toFixed(2)}€
            </p>
          </Card>
          <Card className="p-4">
            <div className="flex items-center gap-2 mb-1">
              <TrendingUp className="w-4 h-4 text-emerald-500" />
              <span className="text-xs text-muted-foreground">A Receber</span>
            </div>
            <p className="text-xl font-bold font-mono text-emerald-600 dark:text-emerald-400">
              {to_receive.toFixed(2)}€
            </p>
          </Card>
        </div>

        {/* Debts Section */}
        <section>
          <h2 className="text-lg font-semibold mb-3 flex items-center gap-2">
            <Receipt className="w-5 h-5" />
            Dívidas ({debts.filter((d) => d.status !== "paid").length})
          </h2>

          {debts.filter((d) => d.status !== "paid").length === 0 ? (
            <Card className="p-6 text-center">
              <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto mb-2" />
              <p className="text-sm text-muted-foreground">Sem dívidas pendentes</p>
            </Card>
          ) : (
            <ScrollArea className="h-[200px]">
              <div className="space-y-2">
                {debts
                  .filter((d) => d.status !== "paid")
                  .map((debt) => {
                    const isDebtor = debt.debtor_id === entityId;
                    const otherParty = isDebtor ? debt.creditor_id : debt.debtor_id;

                    return (
                      <Card key={debt.debt_id} className="p-3">
                        <div className="flex items-center justify-between">
                          <div>
                            <p className="text-sm">
                              {isDebtor ? (
                                <>
                                  Deve a <span className="font-medium">{getEntityName(otherParty)}</span>
                                </>
                              ) : (
                                <>
                                  <span className="font-medium">{getEntityName(otherParty)}</span> deve
                                </>
                              )}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {new Date(debt.created_at).toLocaleDateString("pt-PT")}
                            </p>
                          </div>
                          <div className="text-right">
                            <p
                              className={cn(
                                "font-mono font-bold",
                                isDebtor
                                  ? "text-rose-600 dark:text-rose-400"
                                  : "text-emerald-600 dark:text-emerald-400"
                              )}
                            >
                              {isDebtor ? "-" : "+"}
                              {debt.amount.toFixed(2)}€
                            </p>
                            <Button
                              onClick={() => handleSettleDebt(debt.debt_id)}
                              variant="ghost"
                              size="sm"
                              className="text-xs h-6 px-2"
                              data-testid={`settle-${debt.debt_id}`}
                            >
                              Saldar
                            </Button>
                          </div>
                        </div>
                      </Card>
                    );
                  })}
              </div>
            </ScrollArea>
          )}
        </section>

        {/* Payments Section */}
        <section>
          <h2 className="text-lg font-semibold mb-3 flex items-center gap-2">
            <Wallet className="w-5 h-5" />
            Pagamentos ({payments.length})
          </h2>

          {payments.length === 0 ? (
            <Card className="p-6 text-center">
              <Wallet className="w-10 h-10 text-muted-foreground mx-auto mb-2" />
              <p className="text-sm text-muted-foreground">Sem pagamentos registados</p>
            </Card>
          ) : (
            <ScrollArea className="h-[200px]">
              <div className="space-y-2">
                {payments.map((payment) => {
                  const isPayer = payment.payer_id === entityId;
                  const otherParty = isPayer ? payment.receiver_id : payment.payer_id;

                  return (
                    <Card key={payment.payment_id} className="p-3">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-sm">
                            {isPayer ? (
                              <>
                                Pagou a <span className="font-medium">{getEntityName(otherParty)}</span>
                              </>
                            ) : (
                              <>
                                Recebeu de <span className="font-medium">{getEntityName(otherParty)}</span>
                              </>
                            )}
                          </p>
                          <p className="text-xs text-muted-foreground">
                            {new Date(payment.created_at).toLocaleDateString("pt-PT")}
                            {payment.note && ` • ${payment.note}`}
                          </p>
                        </div>
                        <p
                          className={cn(
                            "font-mono font-bold",
                            isPayer
                              ? "text-rose-600 dark:text-rose-400"
                              : "text-emerald-600 dark:text-emerald-400"
                          )}
                        >
                          {isPayer ? "-" : "+"}
                          {payment.amount.toFixed(2)}€
                        </p>
                      </div>
                    </Card>
                  );
                })}
              </div>
            </ScrollArea>
          )}
        </section>
      </main>
    </div>
  );
}
