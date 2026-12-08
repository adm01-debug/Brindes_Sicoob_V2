import { useCallback } from "react";
import { useSearchParams } from "react-router-dom";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Building2, Landmark, Wallet, Users, BellRing, UserCog, ShieldCheck } from "lucide-react";
import { CooperativasTab } from "./tabs/CooperativasTab";
import { PAsTab } from "./tabs/PAsTab";
import { BudgetsTab } from "./tabs/BudgetsTab";
import { UserAssignmentTab } from "./tabs/UserAssignmentTab";
import { NotificationSettingsTab } from "./tabs/NotificationSettingsTab";
import { ApprovalDelegationsTab } from "./tabs/ApprovalDelegationsTab";
import { ApprovalPolicyTab } from "./tabs/ApprovalPolicyTab";

/** Abas da gestão Sicoob. A aba viva fica na URL (`?aba=`) para link direto funcionar. */
const ABAS = [
  "cooperativas",
  "pas",
  "budgets",
  "users",
  "notifications",
  "delegations",
  "policies",
] as const;
type Aba = (typeof ABAS)[number];
const ABA_PADRAO: Aba = "cooperativas";

const SicoobManagementPage = () => {
  const [searchParams, setSearchParams] = useSearchParams();

  const abaDaUrl = searchParams.get("aba");
  const aba: Aba = ABAS.includes(abaDaUrl as Aba) ? (abaDaUrl as Aba) : ABA_PADRAO;

  const trocarAba = useCallback(
    (valor: string) => {
      const proximos = new URLSearchParams(searchParams);
      if (valor === ABA_PADRAO) proximos.delete("aba");
      else proximos.set("aba", valor);
      setSearchParams(proximos, { replace: true });
    },
    [searchParams, setSearchParams],
  );

  return (
    <div className="container mx-auto py-6 space-y-6">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-bold tracking-tight">Gestão Sicoob</h1>
        <p className="text-muted-foreground">
          Administração de Singulares, PAs e Verbas para o ecossistema Sicoob.
        </p>
      </div>

      <Tabs value={aba} onValueChange={trocarAba} className="space-y-4">
        <TabsList className="grid h-auto w-full grid-cols-2 gap-1 sm:grid-cols-3 xl:w-[1085px] xl:grid-cols-7">
          <TabsTrigger value="cooperativas" className="flex items-center gap-2">
            <Landmark className="h-4 w-4" />
            <span>Singulares</span>
          </TabsTrigger>
          <TabsTrigger value="pas" className="flex items-center gap-2">
            <Building2 className="h-4 w-4" />
            <span>PAs</span>
          </TabsTrigger>
          <TabsTrigger value="budgets" className="flex items-center gap-2">
            <Wallet className="h-4 w-4" />
            <span>Verbas</span>
          </TabsTrigger>
          <TabsTrigger value="users" className="flex items-center gap-2">
            <Users className="h-4 w-4" />
            <span>Vínculos</span>
          </TabsTrigger>
          <TabsTrigger value="notifications" className="flex items-center gap-2">
            <BellRing className="h-4 w-4" />
            <span>Alertas</span>
          </TabsTrigger>
          <TabsTrigger value="delegations" className="flex items-center gap-2">
            <UserCog className="h-4 w-4" />
            <span>Delegações</span>
          </TabsTrigger>
          <TabsTrigger value="policies" className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4" />
            <span>Políticas</span>
          </TabsTrigger>
        </TabsList>


        <TabsContent value="cooperativas">
          <CooperativasTab />
        </TabsContent>

        <TabsContent value="pas">
          <PAsTab />
        </TabsContent>

        <TabsContent value="budgets">
          <BudgetsTab />
        </TabsContent>

        <TabsContent value="users">
          <UserAssignmentTab />
        </TabsContent>

        <TabsContent value="notifications">
          <NotificationSettingsTab />
        </TabsContent>

        <TabsContent value="delegations">
          <ApprovalDelegationsTab />
        </TabsContent>

        <TabsContent value="policies">
          <ApprovalPolicyTab />
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default SicoobManagementPage;
