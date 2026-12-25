import { useEffect, useRef, useState, type ChangeEvent, type FormEvent, type ReactNode } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { profileSchema, type ProfileFormData } from "@/lib/validations/profileSchema";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Loader2, Upload, Trash2, KeyRound, User, ShieldCheck, ShieldOff, PenLine } from "lucide-react";
import { MfaEnrollmentDialog } from "@/components/security/MfaEnrollmentDialog";
import { ActiveSessionsCard } from "@/components/security/ActiveSessionsCard";
import { ReauthDialog } from "@/components/security/ReauthDialog";
import { useReauthentication } from "@/hooks/useReauthentication";
import { MSG_REDEFINICAO_ENVIADA, baseUrlDeRedefinicao, podeSolicitarRedefinicao } from "@/lib/security/senha";
import { toast } from "sonner";
import { PageSEO } from "@/components/seo/PageSEO";

const AVATAR_BUCKET = "avatars";
const AVATAR_MAX_BYTES = 2 * 1024 * 1024;
const AVATAR_MIME_TYPES = ["image/png", "image/jpeg", "image/webp"];
const MIN_PASSWORD_LENGTH = 8;
const SESSION_EXPIRED_MESSAGE = "Sessão expirada. Entre novamente.";
const AVATAR_ACCEPT = AVATAR_MIME_TYPES.join(",");
// DB-11: bucket criado em 20260220174735 — publico, escrita restrita ao dono.
const SIGNATURE_BUCKET = "signatures";

function initialsOf(name: string | null | undefined): string {
  const parts = (name ?? "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  const first = parts[0]?.[0] ?? "";
  const last = parts.length > 1 ? (parts[parts.length - 1]?.[0] ?? "") : "";
  return (first + last).toUpperCase() || "?";
}

function validateAvatarFile(file: File): string | null {
  if (!AVATAR_MIME_TYPES.includes(file.type)) return "Use uma imagem PNG, JPG ou WEBP.";
  if (file.size > AVATAR_MAX_BYTES) return "A imagem precisa ter no máximo 2 MB.";
  return null;
}

function usePickFile(onFile: (file: File) => void) {
  return (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (file) onFile(file);
  };
}

/**
 * DB-11: remove a URL da coluna indicada em `profiles`. Fica num hook para
 * nao duplicar a mesma mutacao entre foto e assinatura.
 */
function useClearProfileField(
  userId: string | undefined,
  column: "avatar_url" | "signature_url",
  messages: { success: string; failure: string },
  onCleared: (url: null) => void,
) {
  return useMutation({
    mutationFn: async () => {
      if (!userId) throw new Error(SESSION_EXPIRED_MESSAGE);
      const payload = { [column]: null } as never;
      const { error } = await supabase.from("profiles").update(payload).eq("user_id", userId);
      if (error) throw error;
    },
    onSuccess: () => {
      onCleared(null);
      toast.success(messages.success);
    },
    onError: (error: Error) => toast.error(error.message || messages.failure),
  });
}

interface AvatarSectionProps {
  userId: string | undefined;
  avatarUrl: string | null;
  displayName: string;
  onSaved: (url: string | null) => void;
}

function AvatarSection({ userId, avatarUrl, displayName, onSaved }: AvatarSectionProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const upload = useMutation({
    mutationFn: async (file: File) => {
      if (!userId) throw new Error(SESSION_EXPIRED_MESSAGE);
      const invalid = validateAvatarFile(file);
      if (invalid) throw new Error(invalid);

      const ext = file.name.split(".").pop()?.toLowerCase() ?? "png";
      const path = `${userId}/avatar.${ext}`;
      const { error: uploadError } = await supabase.storage
        .from(AVATAR_BUCKET)
        .upload(path, file, { upsert: true, contentType: file.type });
      if (uploadError) throw uploadError;

      const { data } = supabase.storage.from(AVATAR_BUCKET).getPublicUrl(path);
      const publicUrl = `${data.publicUrl}?t=${Date.now()}`;
      const { error } = await supabase.from("profiles").update({ avatar_url: publicUrl }).eq("user_id", userId);
      if (error) throw error;
      return publicUrl;
    },
    onSuccess: (url) => {
      onSaved(url);
      toast.success("Foto atualizada.");
    },
    onError: (error: Error) => toast.error(error.message || "Falha ao enviar a foto."),
  });

  const remove = useClearProfileField(
    userId,
    "avatar_url",
    { success: "Foto removida.", failure: "Falha ao remover a foto." },
    onSaved,
  );

  const handleFileChange = usePickFile((file) => upload.mutate(file));

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Foto</CardTitle>
        <CardDescription>PNG, JPG ou WEBP, até 2 MB.</CardDescription>
      </CardHeader>
      <CardContent className="flex flex-wrap items-center gap-4">
        <Avatar className="h-20 w-20">
          {avatarUrl ? <AvatarImage src={avatarUrl} alt={displayName || "Foto de perfil"} /> : null}
          <AvatarFallback className="text-lg">{initialsOf(displayName)}</AvatarFallback>
        </Avatar>
        <div className="flex flex-wrap gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept={AVATAR_ACCEPT}
            className="hidden"
            onChange={handleFileChange}
          />
          <Button
            type="button"
            variant="outline"
            disabled={upload.isPending}
            onClick={() => fileInputRef.current?.click()}
          >
            {upload.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
            Enviar foto
          </Button>
          {avatarUrl ? (
            <Button type="button" variant="ghost" disabled={remove.isPending} onClick={() => remove.mutate()}>
              <Trash2 className="h-4 w-4" /> Remover
            </Button>
          ) : null}
        </div>
      </CardContent>
    </Card>
  );
}

interface SignatureSectionProps {
  userId: string | undefined;
  signatureUrl: string | null;
  displayName: string;
  onSaved: (url: string | null) => void;
}

/**
 * DB-11: assinatura digitalizada do vendedor. Sem imagem cadastrada o PDF
 * continua saindo com o nome em fonte manuscrita (fallback do rodape).
 */
function SignatureSection({ userId, signatureUrl, displayName, onSaved }: SignatureSectionProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const upload = useMutation({
    mutationFn: async (file: File) => {
      if (!userId) throw new Error(SESSION_EXPIRED_MESSAGE);
      const invalid = validateAvatarFile(file);
      if (invalid) throw new Error(invalid);

      const ext = file.name.split(".").pop()?.toLowerCase() ?? "png";
      const path = `${userId}/assinatura.${ext}`;
      const { error: uploadError } = await supabase.storage
        .from(SIGNATURE_BUCKET)
        .upload(path, file, { upsert: true, contentType: file.type });
      if (uploadError) throw uploadError;

      const { data } = supabase.storage.from(SIGNATURE_BUCKET).getPublicUrl(path);
      const publicUrl = `${data.publicUrl}?t=${Date.now()}`;
      const { error } = await supabase
        .from("profiles")
        .update({ signature_url: publicUrl } as never)
        .eq("user_id", userId);
      if (error) throw error;
      return publicUrl;
    },
    onSuccess: (url) => {
      onSaved(url);
      toast.success("Assinatura atualizada nas propostas.");
    },
    onError: (error: Error) => toast.error(error.message || "Falha ao enviar a assinatura."),
  });

  const remove = useClearProfileField(
    userId,
    "signature_url",
    { success: "Assinatura removida.", failure: "Falha ao remover a assinatura." },
    onSaved,
  );

  const handleFileChange = usePickFile((file) => upload.mutate(file));

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base flex items-center gap-2">
          <PenLine className="h-4 w-4" /> Assinatura nas propostas
        </CardTitle>
        <CardDescription>
          Imagem com fundo transparente, PNG ou JPG até 2 MB. Aparece no rodapé do PDF da proposta.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-wrap items-center gap-4">
        <div className="flex h-20 min-w-[160px] items-center justify-center rounded-md border bg-muted/30 px-3">
          {signatureUrl ? (
            <img src={signatureUrl} alt={`Assinatura de ${displayName || "vendedor"}`} className="max-h-16 max-w-[180px] object-contain" />
          ) : (
            <span className="text-xs text-muted-foreground">Sem assinatura — o PDF usa o nome em fonte manuscrita.</span>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <input ref={fileInputRef} type="file" accept={AVATAR_ACCEPT} className="hidden" onChange={handleFileChange} />
          <Button type="button" variant="outline" disabled={upload.isPending} onClick={() => fileInputRef.current?.click()}>
            {upload.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
            Enviar assinatura
          </Button>
          {signatureUrl ? (
            <Button type="button" variant="ghost" disabled={remove.isPending} onClick={() => remove.mutate()}>
              <Trash2 className="h-4 w-4" /> Remover
            </Button>
          ) : null}
        </div>
      </CardContent>
    </Card>
  );
}

interface ProfileDataCardProps {
  userId: string | undefined;
  email: string;
  form: ProfileFormData;
  onChange: (next: ProfileFormData) => void;
  errors: Record<string, string>;
  onSaved: () => void;
  onInvalid: (errors: Record<string, string>) => void;
}

function ProfileDataCard({ userId, email, form, onChange, errors, onSaved, onInvalid }: ProfileDataCardProps) {
  const save = useMutation({
    mutationFn: async (data: ProfileFormData) => {
      if (!userId) throw new Error(SESSION_EXPIRED_MESSAGE);
      const payload = { full_name: data.full_name.trim(), phone: data.phone?.trim() || null };
      const { error } = await supabase.from("profiles").update(payload).eq("user_id", userId);
      if (error) throw error;
      const { error: authError } = await supabase.auth.updateUser({ data: { full_name: payload.full_name } });
      if (authError) throw authError;
    },
    onSuccess: () => {
      toast.success("Perfil atualizado.");
      onSaved();
    },
    onError: (error: Error) => toast.error(error.message || "Não foi possível salvar o perfil."),
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Dados pessoais</CardTitle>
        <CardDescription>O nome aparece nos orçamentos e aprovações.</CardDescription>
      </CardHeader>
      <CardContent>
        <form
          onSubmit={(event: FormEvent) => {
            event.preventDefault();
            const parsed = profileSchema.safeParse(form);
            if (!parsed.success) {
              onInvalid(collectErrors(form));
              return;
            }
            save.mutate(parsed.data);
          }}
          className="space-y-4"
          noValidate
        >
          <div className="space-y-2">
            <Label htmlFor="profile-name">Nome completo</Label>
            <Input
              id="profile-name"
              value={form.full_name}
              onChange={(event) => onChange({ ...form, full_name: event.target.value })}
              aria-invalid={Boolean(errors.full_name)}
              autoComplete="name"
            />
            {errors.full_name ? <p className="text-xs text-destructive">{errors.full_name}</p> : null}
          </div>

          <div className="space-y-2">
            <Label htmlFor="profile-phone">Telefone</Label>
            <Input
              id="profile-phone"
              value={form.phone ?? ""}
              onChange={(event) => onChange({ ...form, phone: event.target.value })}
              placeholder="(11) 99999-9999"
              aria-invalid={Boolean(errors.phone)}
              autoComplete="tel"
            />
            {errors.phone ? <p className="text-xs text-destructive">{errors.phone}</p> : null}
            <UsabilityNote />
          </div>

          <div className="space-y-1">
            <Label>E-mail</Label>
            <div className="flex items-center gap-2">
              <Input value={email} readOnly disabled />
              <Badge variant="secondary">Não editável</Badge>
            </div>
            <p className="text-xs text-muted-foreground">Para trocar o e-mail, peça ao administrador.</p>
          </div>

          <Button type="submit" disabled={save.isPending}>
            {save.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            Salvar dados
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

function UsabilityNote() {
  return <p className="text-xs text-muted-foreground">Usado para avisos e notificações por WhatsApp.</p>;
}

function PasswordCard() {
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  // DOC-14: sem a senha atual, a troca passa pelo link por e-mail.
  const reauth = useReauthentication();
  const { user } = useAuth();
  const [linkEnviado, setLinkEnviado] = useState(false);
  const pedirLink = useMutation({
    mutationFn: async () => {
      if (!user?.email) throw new Error("Conta sem e-mail cadastrado.");
      const { error } = await supabase.auth.resetPasswordForEmail(user.email, {
        redirectTo: baseUrlDeRedefinicao(window.location.origin),
      });
      if (error) throw error;
    },
    onSuccess: () => setLinkEnviado(true),
    onError: (error: Error) => toast.error(error.message || "Não foi possível enviar o link."),
  });

  const change = useMutation({
    mutationFn: async (password: string) => {
      const { error } = await supabase.auth.updateUser({ password });
      if (error) throw error;
    },
    onSuccess: () => {
      setNewPassword("");
      setConfirmPassword("");
      toast.success("Senha alterada.");
    },
    onError: (error: Error) => toast.error(error.message || "Não foi possível trocar a senha."),
  });

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (newPassword.length < MIN_PASSWORD_LENGTH) {
      toast.error(`A senha precisa ter pelo menos ${MIN_PASSWORD_LENGTH} caracteres.`);
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error("As senhas não conferem.");
      return;
    }
    if (!(await reauth.pedir(user?.email ?? ""))) return;
    change.mutate(newPassword);
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base flex items-center gap-2">
          <KeyRound className="h-4 w-4" /> Senha
        </CardTitle>
        <CardDescription>Mínimo de {MIN_PASSWORD_LENGTH} caracteres.</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={submit} className="space-y-4" noValidate>
          <div className="space-y-2">
            <Label htmlFor="new-password">Nova senha</Label>
            <Input
              id="new-password"
              type="password"
              value={newPassword}
              onChange={(event) => setNewPassword(event.target.value)}
              autoComplete="new-password"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="confirm-password">Confirme a nova senha</Label>
            <Input
              id="confirm-password"
              type="password"
              value={confirmPassword}
              onChange={(event) => setConfirmPassword(event.target.value)}
              autoComplete="new-password"
            />
          </div>
          <Separator />
          <Button type="submit" variant="outline" disabled={change.isPending || !newPassword || !confirmPassword}>
            {change.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            Trocar senha
          </Button>
          <Separator />
          <div className="space-y-2">
            <p className="text-xs text-muted-foreground">
              Não lembra a senha atual? Mandamos um link por e-mail para você criar uma nova.
            </p>
            <Button
              type="button"
              variant="ghost"
              disabled={pedirLink.isPending || !podeSolicitarRedefinicao(user?.email)}
              onClick={() => pedirLink.mutate()}
            >
              {pedirLink.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              Enviar link para criar nova senha
            </Button>
            {linkEnviado && (
              <p role="status" className="text-sm text-muted-foreground">{MSG_REDEFINICAO_ENVIADA}</p>
            )}
          </div>
        </form>
      </CardContent>
      <ReauthDialog
        {...reauth.dialogo}
        titulo="Confirme sua senha atual"
        descricao="Digite a senha atual para trocar por uma nova. Se não lembrar, peça o link por e-mail."
      />
    </Card>
  );
}

/**
 * Segundo fator da propria conta (ADM-21).
 *
 * O fluxo de TOTP existia (`MfaEnrollmentDialog`) e so era alcancado pelo gate
 * de admin: quem nao e admin nunca conseguia ativar 2FA. Aqui ele fica
 * disponivel para qualquer usuario autenticado.
 */
function TwoFactorCard() {
  const { user } = useAuth();
  const [enrollOpen, setEnrollOpen] = useState(false);
  const [verificado, setVerificado] = useState<boolean | null>(null);

  const fatores = useQuery({
    queryKey: ["mfa-fatores", user?.id],
    enabled: !!user?.id,
    queryFn: async () => {
      const { data, error } = await supabase.auth.mfa.listFactors();
      if (error) throw error;
      return data.totp.filter((f) => f.status === "verified");
    },
  });

  useEffect(() => {
    if (fatores.data) setVerificado(fatores.data.length > 0);
  }, [fatores.data]);

  const desativar = useMutation({
    mutationFn: async (factorId: string) => {
      const { error } = await supabase.auth.mfa.unenroll({ factorId });
      if (error) throw error;
    },
    onSuccess: () => {
      void fatores.refetch();
      toast.success("Segundo fator desativado.");
    },
    onError: (error: Error) => toast.error(error.message || "Nao foi possivel desativar."),
  });

  const ativo = verificado === true;
  let rodape: ReactNode = null;
  if (fatores.isLoading) {
    rodape = <p className="text-sm text-muted-foreground">Verificando...</p>;
  } else if (fatores.isError) {
    rodape = (
      <p role="alert" className="text-sm text-muted-foreground">
        Nao foi possivel consultar o segundo fator agora.{" "}
        <Button variant="link" size="sm" className="h-auto p-0" onClick={() => void fatores.refetch()}>
          Tentar novamente
        </Button>
      </p>
    );
  } else if (ativo) {
    rodape = (
      <div className="space-y-3">
        <Badge variant="outline" className="bg-primary/10 text-primary border-primary/30">Ativo</Badge>
        <p className="text-sm text-muted-foreground">
          Voce pede um codigo do app autenticador a cada entrada, alem da senha.
        </p>
        {(fatores.data ?? []).map((fator) => (
          <Button
            key={fator.id}
            variant="outline"
            size="sm"
            className="gap-2"
            disabled={desativar.isPending}
            onClick={() => desativar.mutate(fator.id)}
          >
            <ShieldOff className="h-4 w-4" /> Desativar
          </Button>
        ))}
      </div>
    );
  } else {
    rodape = (
      <div className="space-y-3">
        <Badge variant="outline">Inativo</Badge>
        <p className="text-sm text-muted-foreground">
          Proteja a conta com um codigo do app autenticador (Google Authenticator, 1Password...).
        </p>
        <Button variant="outline" size="sm" className="gap-2" onClick={() => setEnrollOpen(true)}>
          <ShieldCheck className="h-4 w-4" /> Ativar segundo fator
        </Button>
      </div>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base flex items-center gap-2">
          <ShieldCheck className="h-4 w-4" /> Segundo fator (2FA)
        </CardTitle>
        <CardDescription>Aplicativo autenticador, sem depender do administrador.</CardDescription>
      </CardHeader>
      <CardContent>{rodape}</CardContent>
      <MfaEnrollmentDialog
        open={enrollOpen}
        onOpenChange={(open) => {
          setEnrollOpen(open);
          if (!open) void fatores.refetch();
        }}
      />
    </Card>
  );
}

function collectErrors(data: ProfileFormData): Record<string, string> {
  const parsed = profileSchema.safeParse(data);
  if (parsed.success) return {};
  const next: Record<string, string> = {};
  for (const issue of parsed.error.issues) next[String(issue.path[0])] = issue.message;
  return next;
}

interface InitialProfileState {
  name: string;
  phone: string;
  avatar: string | null;
  signature: string | null;
}

export function deriveInitialState(
  profile: {
    full_name?: string | null;
    phone?: string | null;
    avatar_url?: string | null;
    signature_url?: string | null;
  } | null,
  metadataName: unknown,
): InitialProfileState {
  const metadata = typeof metadataName === "string" ? metadataName : "";
  const orNull = (value: string | null | undefined) => (value ? value : null);
  return {
    name: profile?.full_name || metadata || "",
    phone: profile?.phone || "",
    avatar: orNull(profile?.avatar_url),
    signature: orNull(profile?.signature_url),
  };
}

export default function MeuPerfilPage() {
  const { user, profile, refreshProfile } = useAuth();
  const [form, setForm] = useState<ProfileFormData>({ full_name: "", phone: "" });
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [signatureUrl, setSignatureUrl] = useState<string | null>(null);
  const [validationErrors, setValidationErrors] = useState<Record<string, string>>({});

  const initial = deriveInitialState(profile, user?.user_metadata?.full_name);
  const initialKey = [initial.name, initial.phone, initial.avatar, initial.signature].join("\u0000");

  useEffect(() => {
    setForm({ full_name: initial.name, phone: initial.phone });
    setAvatarUrl(initial.avatar);
    setSignatureUrl(initial.signature);
  }, [initialKey]);

  const handleSaved = () => void refreshProfile();

  return (
    <>
      <PageSEO title="Meu perfil" description="Edite seu nome, telefone, foto e senha." />
      <div className="container mx-auto max-w-3xl space-y-6 p-4 md:p-6">
        <div>
          <h1 className="font-display text-2xl font-bold flex items-center gap-2">
            <User className="h-6 w-6" /> Meu perfil
          </h1>
          <p className="text-sm text-muted-foreground">
            Seus dados de contato e acesso — sem precisar pedir ao administrador.
          </p>
        </div>

        <AvatarSection
          userId={user?.id}
          avatarUrl={avatarUrl}
          displayName={form.full_name}
          onSaved={(url) => {
            setAvatarUrl(url);
            handleSaved();
          }}
        />

        <SignatureSection
          userId={user?.id}
          signatureUrl={signatureUrl}
          displayName={form.full_name}
          onSaved={(url) => {
            setSignatureUrl(url);
            handleSaved();
          }}
        />

        <ProfileDataCard
          userId={user?.id}
          email={profile?.email ?? user?.email ?? ""}
          form={form}
          errors={validationErrors}
          onChange={setForm}
          onSaved={() => {
            setValidationErrors({});
            handleSaved();
          }}
          onInvalid={setValidationErrors}
        />

        <PasswordCard />

        <TwoFactorCard />

        <ActiveSessionsCard />
      </div>
    </>
  );
}
