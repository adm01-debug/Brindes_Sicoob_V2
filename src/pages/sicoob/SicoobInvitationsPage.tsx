import { type FormEvent, useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, Clipboard, Clock, Mail, RefreshCw, ShieldX, UserPlus } from 'lucide-react';
import { toast } from 'sonner';

import { PageSEO } from '@/components/seo/PageSEO';
import { InvitationEventsTimeline } from '@/components/sicoob/invitations/InvitationEventsTimeline';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { untypedFrom } from '@/lib/supabase-untyped';
import {
  firstInvitationError,
  type InvitationField,
  type InvitationFormErrors,
  validateInvitationForm,
} from '@/lib/sicoob/invitationForm';

interface CooperativeRow {
  id: string;
  nome: string;
  codigo: string;
  is_active: boolean;
}

interface PaRow {
  id: string;
  cooperativa_id: string;
  nome: string;
  codigo: string;
  is_active: boolean;
}

interface InvitationRow {
  id: string;
  email: string;
  cooperative_id: string;
  pa_id: string | null;
  role: string;
  status: string;
  accepted_by: string | null;
  access_revoked_at: string | null;
  expires_at: string;
  created_at: string;
  cooperativas: { nome: string; codigo: string } | null;
  postos_atendimento: { nome: string; codigo: string } | null;
}

interface IssueResult {
  invitation_id: string;
  invitation_token: string | null;
  invitation_expires_at: string;
  reused: boolean;
}

const ROLE_OPTIONS = [
  { value: 'vendedor', label: 'Vendedor', requiresPa: false, managerOnly: false },
  { value: 'gerente_pa', label: 'Gerente de PA', requiresPa: true, managerOnly: false },
  { value: 'comprador_pac', label: 'Comprador de PA', requiresPa: true, managerOnly: false },
  { value: 'gestor_compras', label: 'Gestor de compras', requiresPa: false, managerOnly: true },
  {
    value: 'comprador_singular',
    label: 'Comprador da Singular',
    requiresPa: false,
    managerOnly: true,
  },
  { value: 'supervisor', label: 'Supervisor', requiresPa: false, managerOnly: true },
] as const;

function effectiveStatus(invitation: InvitationRow): string {
  if (invitation.access_revoked_at) return 'access_revoked';
  return invitation.status === 'pending' && new Date(invitation.expires_at).getTime() <= Date.now()
    ? 'expired'
    : invitation.status;
}

const STATUS_LABELS: Record<string, string> = {
  pending: 'Pendente',
  accepted: 'Aceito',
  revoked: 'Revogado',
  superseded: 'Substituído',
  expired: 'Expirado',
  access_revoked: 'Acesso encerrado',
};

const INVITATIONS_QUERY_KEY = ['sicoob-invitations'] as const;

async function loadInvitationCooperatives(isDev: boolean, cooperativeId: string | null) {
  let query = untypedFrom<CooperativeRow>('cooperativas')
    .select('id,nome,codigo,is_active')
    .eq('is_active', true)
    .order('nome');
  if (!isDev && cooperativeId) query = query.eq('id', cooperativeId);
  const { data, error } = await query;
  if (error) throw error;
  return data ?? [];
}

async function loadInvitationPas(cooperativeId: string) {
  const { data, error } = await untypedFrom<PaRow>('postos_atendimento')
    .select('id,cooperativa_id,nome,codigo,is_active')
    .eq('cooperativa_id', cooperativeId)
    .eq('is_active', true)
    .order('nome');
  if (error) throw error;
  return data ?? [];
}

async function loadInvitations() {
  const { data, error } = await untypedFrom<InvitationRow>('sicoob_invitations')
    .select(
      'id,email,cooperative_id,pa_id,role,status,accepted_by,access_revoked_at,expires_at,created_at,cooperativas(nome,codigo),postos_atendimento(nome,codigo)',
    )
    .order('created_at', { ascending: false })
    .limit(100);
  if (error) throw error;
  return data ?? [];
}

interface IssueInvitationInput {
  email: string;
  cooperativeId: string;
  paId: string | null;
  role: string;
  hours: number;
}

async function issueInvitationRequest(input: IssueInvitationInput) {
  const { data, error } = await supabase.rpc(
    'issue_sicoob_invitation' as never,
    {
      p_email: input.email,
      p_cooperative_id: input.cooperativeId,
      p_pa_id: input.paId,
      p_role: input.role,
      p_expires_in_hours: input.hours,
      p_idempotency_key: crypto.randomUUID(),
    } as never,
  );
  if (error) throw error;
  const result = (data as unknown as IssueResult[] | null)?.[0];
  if (!result?.invitation_token)
    throw new Error('O convite já foi criado. Use reenviar para gerar um novo link.');
  return `${window.location.origin}/convite/${result.invitation_token}`;
}

async function revokeInvitationRequest(invitationId: string) {
  const { error } = await supabase.rpc(
    'revoke_sicoob_invitation' as never,
    {
      p_invitation_id: invitationId,
      p_reason: 'Revogado pelo gestor antes do aceite.',
    } as never,
  );
  if (error) throw error;
}

async function revokeUserAccessRequest(userId: string) {
  const { error } = await supabase.rpc(
    'revoke_sicoob_user_access' as never,
    {
      p_user_id: userId,
      p_reason: 'Vínculo institucional encerrado pelo gestor responsável.',
    } as never,
  );
  if (error) throw error;
}

function useInvitationFields(isDev: boolean, authorizedCooperativeId: string | null) {
  const [email, setEmail] = useState('');
  const [cooperativeId, setCooperativeId] = useState(authorizedCooperativeId ?? '');
  const [paId, setPaId] = useState('');
  const [role, setRole] = useState('vendedor');
  const [expiresInHours, setExpiresInHours] = useState('48');
  const [fieldErrors, setFieldErrors] = useState<InvitationFormErrors>({});
  const roleOptions = useMemo(
    () => ROLE_OPTIONS.filter((option) => isDev || !option.managerOnly),
    [isDev],
  );
  const selectedRole = roleOptions.find((option) => option.value === role) ?? roleOptions[0];
  useEffect(() => {
    if (!isDev && authorizedCooperativeId && !cooperativeId)
      setCooperativeId(authorizedCooperativeId);
  }, [authorizedCooperativeId, cooperativeId, isDev]);
  const clearFieldError = (field: InvitationField) => {
    setFieldErrors((current) => ({ ...current, [field]: undefined }));
  };
  return {
    email,
    setEmail,
    cooperativeId,
    setCooperativeId,
    paId,
    setPaId,
    role,
    setRole,
    expiresInHours,
    setExpiresInHours,
    fieldErrors,
    setFieldErrors,
    roleOptions,
    selectedRole,
    clearFieldError,
  };
}

function useInvitationLinkState() {
  const [issuedLink, setIssuedLink] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const copyLink = async () => {
    if (!issuedLink) return;
    try {
      await navigator.clipboard.writeText(issuedLink);
      setCopied(true);
      toast.success('Link copiado.');
    } catch {
      toast.error('Não foi possível copiar automaticamente. Selecione o link acima.');
    }
  };
  return { issuedLink, setIssuedLink, copied, setCopied, copyLink };
}

function useInvitationQueries(
  isDev: boolean,
  authorizedCooperativeId: string | null,
  cooperativeId: string,
) {
  const cooperativesQuery = useQuery({
    queryKey: ['sicoob-invitation-cooperatives', authorizedCooperativeId, isDev],
    queryFn: () => loadInvitationCooperatives(isDev, authorizedCooperativeId),
  });
  const pasQuery = useQuery({
    queryKey: ['sicoob-invitation-pas', cooperativeId],
    queryFn: () => loadInvitationPas(cooperativeId),
    enabled: Boolean(cooperativeId),
  });
  const invitationsQuery = useQuery({ queryKey: INVITATIONS_QUERY_KEY, queryFn: loadInvitations });
  return { cooperativesQuery, pasQuery, invitationsQuery };
}

type InvitationFields = ReturnType<typeof useInvitationFields>;
type InvitationLinkState = ReturnType<typeof useInvitationLinkState>;

function useInvitationMutations(
  queryClient: ReturnType<typeof useQueryClient>,
  fields: InvitationFields,
  linkState: InvitationLinkState,
) {
  const issueInvitation = useMutation({
    mutationFn: issueInvitationRequest,
    onSuccess: async (link) => {
      linkState.setIssuedLink(link);
      linkState.setCopied(false);
      fields.setEmail('');
      fields.setFieldErrors({});
      await queryClient.invalidateQueries({ queryKey: INVITATIONS_QUERY_KEY });
      toast.success('Convite emitido. Copie o link e envie pelo canal institucional aprovado.');
    },
    onError: (error) =>
      toast.error(error instanceof Error ? error.message : 'Não foi possível emitir o convite.'),
  });
  const revokeInvitation = useMutation({
    mutationFn: revokeInvitationRequest,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: INVITATIONS_QUERY_KEY });
      toast.success('Convite revogado.');
    },
    onError: (error) =>
      toast.error(error instanceof Error ? error.message : 'Não foi possível revogar o convite.'),
  });
  const revokeUserAccess = useMutation({
    mutationFn: revokeUserAccessRequest,
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: INVITATIONS_QUERY_KEY });
      toast.success('Acesso encerrado e sessões ativas revogadas.');
    },
    onError: (error) =>
      toast.error(error instanceof Error ? error.message : 'Não foi possível encerrar o acesso.'),
  });
  return { issueInvitation, revokeInvitation, revokeUserAccess };
}

function useInvitationSubmit(
  fields: InvitationFields,
  issueInvitation: ReturnType<typeof useInvitationMutations>['issueInvitation'],
) {
  return (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const errors = validateInvitationForm({
      email: fields.email,
      cooperativeId: fields.cooperativeId,
      role: fields.selectedRole?.value ?? '',
      paId: fields.paId,
      expiresInHours: fields.expiresInHours,
      requiresPa: Boolean(fields.selectedRole?.requiresPa),
    });
    fields.setFieldErrors(errors);
    const firstError = firstInvitationError(errors);
    if (firstError) {
      document.getElementById(`invitation-${firstError}`)?.focus();
      toast.error('Revise os campos indicados no formulário.');
      return;
    }
    if (!fields.selectedRole) return;
    issueInvitation.mutate({
      email: fields.email.trim().toLowerCase(),
      cooperativeId: fields.cooperativeId,
      paId: fields.selectedRole.requiresPa ? fields.paId : null,
      role: fields.selectedRole.value,
      hours: Number(fields.expiresInHours),
    });
  };
}

function useInvitationsPageModel() {
  const { isDev, cooperativaId } = useAuth();
  const queryClient = useQueryClient();
  const fields = useInvitationFields(isDev, cooperativaId);
  const linkState = useInvitationLinkState();
  const queries = useInvitationQueries(isDev, cooperativaId, fields.cooperativeId);
  const mutations = useInvitationMutations(queryClient, fields, linkState);
  const handleSubmit = useInvitationSubmit(fields, mutations.issueInvitation);
  return {
    ...fields,
    ...linkState,
    ...queries,
    ...mutations,
    handleSubmit,
  };
}

type InvitationPageModel = ReturnType<typeof useInvitationsPageModel>;

function ValidationMessage({ id, message }: { id: string; message?: string }) {
  if (!message) return null;
  return (
    <p id={id} role="alert" className="text-sm text-destructive">
      {message}
    </p>
  );
}

function InvitationEmailField({ model }: { model: InvitationPageModel }) {
  const error = model.fieldErrors.email;
  return (
    <div className="space-y-2">
      <Label htmlFor="invitation-email">Email institucional</Label>
      <Input
        id="invitation-email"
        type="email"
        autoComplete="email"
        value={model.email}
        onChange={(event) => {
          model.setEmail(event.target.value);
          model.clearFieldError('email');
        }}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? 'invitation-email-error' : undefined}
        required
      />
      <ValidationMessage id="invitation-email-error" message={error} />
    </div>
  );
}

function CooperativeField({ model }: { model: InvitationPageModel }) {
  const error = model.fieldErrors.cooperative;
  const handleChange = (value: string) => {
    model.setCooperativeId(value);
    model.setPaId('');
    model.clearFieldError('cooperative');
    model.clearFieldError('pa');
  };
  return (
    <div className="space-y-2">
      <Label htmlFor="invitation-cooperative">Cooperativa</Label>
      <Select value={model.cooperativeId} onValueChange={handleChange}>
        <SelectTrigger
          id="invitation-cooperative"
          aria-invalid={Boolean(error)}
          aria-describedby={error ? 'invitation-cooperative-error' : undefined}
        >
          <SelectValue placeholder="Selecione" />
        </SelectTrigger>
        <SelectContent>
          {(model.cooperativesQuery.data ?? []).map((cooperative) => (
            <SelectItem key={cooperative.id} value={cooperative.id}>
              {cooperative.codigo} · {cooperative.nome}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <ValidationMessage id="invitation-cooperative-error" message={error} />
    </div>
  );
}

function RoleField({ model }: { model: InvitationPageModel }) {
  const error = model.fieldErrors.role;
  const handleChange = (value: string) => {
    model.setRole(value);
    model.setPaId('');
    model.clearFieldError('role');
    model.clearFieldError('pa');
  };
  return (
    <div className="space-y-2">
      <Label htmlFor="invitation-role">Papel</Label>
      <Select value={model.role} onValueChange={handleChange}>
        <SelectTrigger
          id="invitation-role"
          aria-invalid={Boolean(error)}
          aria-describedby={error ? 'invitation-role-error' : undefined}
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {model.roleOptions.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <ValidationMessage id="invitation-role-error" message={error} />
    </div>
  );
}

function PaField({ model }: { model: InvitationPageModel }) {
  if (!model.selectedRole?.requiresPa) return null;
  const error = model.fieldErrors.pa;
  return (
    <div className="space-y-2">
      <Label htmlFor="invitation-pa">Posto de atendimento</Label>
      <Select
        value={model.paId}
        onValueChange={(value) => {
          model.setPaId(value);
          model.clearFieldError('pa');
        }}
      >
        <SelectTrigger
          id="invitation-pa"
          aria-invalid={Boolean(error)}
          aria-describedby={error ? 'invitation-pa-error' : undefined}
        >
          <SelectValue placeholder="Selecione" />
        </SelectTrigger>
        <SelectContent>
          {(model.pasQuery.data ?? []).map((pa) => (
            <SelectItem key={pa.id} value={pa.id}>
              {pa.codigo} · {pa.nome}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <ValidationMessage id="invitation-pa-error" message={error} />
    </div>
  );
}

function ExpiryField({ model }: { model: InvitationPageModel }) {
  const error = model.fieldErrors.expiry;
  return (
    <div className="space-y-2">
      <Label htmlFor="invitation-expiry">Validade em horas</Label>
      <Input
        id="invitation-expiry"
        type="number"
        min={1}
        max={168}
        step={1}
        value={model.expiresInHours}
        onChange={(event) => {
          model.setExpiresInHours(event.target.value);
          model.clearFieldError('expiry');
        }}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? 'invitation-expiry-error' : 'invitation-expiry-hint'}
      />
      <p id="invitation-expiry-hint" className="text-xs text-muted-foreground">
        Entre 1 hora e 7 dias.
      </p>
      <ValidationMessage id="invitation-expiry-error" message={error} />
    </div>
  );
}

function IssuedLinkPanel({ model }: { model: InvitationPageModel }) {
  if (!model.issuedLink) return null;
  return (
    <div
      role="status"
      aria-live="polite"
      className="mt-5 space-y-2 rounded-lg border border-sicoob-green/30 bg-sicoob-green/5 p-3"
    >
      <p className="text-sm font-medium">Link exibido uma única vez</p>
      <p className="break-all font-mono text-xs text-muted-foreground">{model.issuedLink}</p>
      <Button size="sm" variant="outline" className="gap-2" onClick={model.copyLink}>
        {model.copied ? <Check className="h-4 w-4" /> : <Clipboard className="h-4 w-4" />}
        {model.copied ? 'Copiado' : 'Copiar link'}
      </Button>
    </div>
  );
}

function InvitationFormCard({ model }: { model: InvitationPageModel }) {
  return (
    <Card>
      <CardHeader>
        <h2 className="text-2xl font-semibold leading-none tracking-tight">Novo convite</h2>
        <CardDescription>
          A conta deve ser criada em Usuários antes do convite e entrar com o mesmo email informado
          abaixo.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form
          className="space-y-4"
          onSubmit={model.handleSubmit}
          noValidate
          aria-busy={model.issueInvitation.isPending}
        >
          <InvitationEmailField model={model} />
          <CooperativeField model={model} />
          <RoleField model={model} />
          <PaField model={model} />
          <ExpiryField model={model} />
          <Button className="w-full gap-2" disabled={model.issueInvitation.isPending} type="submit">
            {model.issueInvitation.isPending ? (
              <RefreshCw className="h-4 w-4 animate-spin" />
            ) : (
              <Mail className="h-4 w-4" />
            )}
            Emitir convite
          </Button>
        </form>
        {model.issueInvitation.error && (
          <p role="alert" className="mt-3 text-sm text-destructive">
            Não foi possível emitir o convite. Revise os dados ou tente novamente.
          </p>
        )}
        <IssuedLinkPanel model={model} />
      </CardContent>
    </Card>
  );
}

function PendingInvitationActions({
  invitation,
  model,
}: {
  invitation: InvitationRow;
  model: InvitationPageModel;
}) {
  const resend = () =>
    model.issueInvitation.mutate({
      email: invitation.email,
      cooperativeId: invitation.cooperative_id,
      paId: invitation.pa_id,
      role: invitation.role,
      hours: 48,
    });
  return (
    <div className="flex flex-wrap gap-2">
      <Button size="sm" variant="outline" className="gap-2" onClick={resend}>
        <RefreshCw className="h-4 w-4" /> Reenviar
      </Button>
      <Button
        size="sm"
        variant="destructive"
        className="gap-2"
        onClick={() => model.revokeInvitation.mutate(invitation.id)}
      >
        <ShieldX className="h-4 w-4" /> Revogar
      </Button>
    </div>
  );
}

function AccessTerminationDialog({
  userId,
  model,
}: {
  userId: string;
  model: InvitationPageModel;
}) {
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button size="sm" variant="destructive" className="gap-2">
          <ShieldX className="h-4 w-4" /> Encerrar acesso
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Encerrar este vínculo institucional?</AlertDialogTitle>
          <AlertDialogDescription>
            Os papéis serão removidos e todas as sessões da conta serão revogadas imediatamente. A
            pessoa precisará de um novo convite para recuperar o acesso.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancelar</AlertDialogCancel>
          <AlertDialogAction
            className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            disabled={model.revokeUserAccess.isPending}
            onClick={() => model.revokeUserAccess.mutate(userId)}
          >
            Encerrar acesso
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

function getInvitationRoleLabel(role: string) {
  return ROLE_OPTIONS.find((option) => option.value === role)?.label ?? role;
}

function getInvitationScopeLabel(invitation: InvitationRow) {
  const cooperative = [invitation.cooperativas?.codigo, invitation.cooperativas?.nome]
    .filter(Boolean)
    .join(' · ');
  const pa = invitation.postos_atendimento;
  return pa ? `${cooperative} · ${pa.codigo} ${pa.nome}` : cooperative;
}

function InvitationRowCard({
  invitation,
  model,
}: {
  invitation: InvitationRow;
  model: InvitationPageModel;
}) {
  const status = effectiveStatus(invitation);
  const roleLabel = getInvitationRoleLabel(invitation.role);
  const scopeLabel = getInvitationScopeLabel(invitation);
  return (
    <article className="space-y-3 rounded-lg border p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="font-medium">{invitation.email}</p>
          <p className="text-xs text-muted-foreground">{scopeLabel}</p>
        </div>
        <Badge variant={status === 'pending' ? 'default' : 'secondary'}>
          {STATUS_LABELS[status] ?? status}
        </Badge>
      </div>
      <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
        <span>{roleLabel}</span>
        <span className="flex items-center gap-1">
          <Clock className="h-3.5 w-3.5" /> Expira em{' '}
          {new Date(invitation.expires_at).toLocaleString('pt-BR')}
        </span>
      </div>
      {status === 'pending' && <PendingInvitationActions invitation={invitation} model={model} />}
      {status === 'accepted' && invitation.accepted_by && (
        <AccessTerminationDialog userId={invitation.accepted_by} model={model} />
      )}
      <InvitationEventsTimeline invitationId={invitation.id} />
    </article>
  );
}

function InvitationHistoryCard({ model }: { model: InvitationPageModel }) {
  const invitations = model.invitationsQuery.data ?? [];
  const isEmpty =
    !model.invitationsQuery.isLoading && !model.invitationsQuery.error && invitations.length === 0;
  return (
    <Card>
      <CardHeader>
        <h2 className="text-2xl font-semibold leading-none tracking-tight">Histórico recente</h2>
        <CardDescription>
          Reenvie emitindo outro convite para o mesmo escopo; o link anterior será invalidado.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {model.invitationsQuery.isLoading && (
          <p role="status" aria-live="polite" className="text-sm text-muted-foreground">
            Carregando convites…
          </p>
        )}
        {model.invitationsQuery.error && (
          <p role="alert" className="text-sm text-destructive">
            Não foi possível carregar os convites.
          </p>
        )}
        {isEmpty && (
          <p className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
            Nenhum convite foi emitido neste escopo.
          </p>
        )}
        {invitations.map((invitation) => (
          <InvitationRowCard key={invitation.id} invitation={invitation} model={model} />
        ))}
      </CardContent>
    </Card>
  );
}

function InvitationsHeader() {
  return (
    <header className="space-y-1">
      <h1 className="text-sicoob-dark-blue flex items-center gap-2 text-2xl font-bold sm:text-3xl">
        <UserPlus className="h-7 w-7" /> Convites institucionais
      </h1>
      <p className="text-sm text-muted-foreground">
        Conceda somente o papel e a unidade aprovados. O link expira, pode ser revogado e funciona
        uma única vez.
      </p>
    </header>
  );
}

export default function SicoobInvitationsPage() {
  const model = useInvitationsPageModel();
  return (
    <div className="mx-auto w-full max-w-7xl space-y-6 p-4 sm:p-6">
      <PageSEO
        title="Convites institucionais"
        description="Gerencie vínculos institucionais do portal Sicoob."
        path="/gestor/convites"
        noIndex
      />
      <InvitationsHeader />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,420px)_1fr]">
        <InvitationFormCard model={model} />
        <InvitationHistoryCard model={model} />
      </div>
    </div>
  );
}
