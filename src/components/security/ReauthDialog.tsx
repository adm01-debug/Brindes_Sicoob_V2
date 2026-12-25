/**
 * DOC-14 — diálogo que pede a senha de novo antes de ação sensível.
 */
import { useState, type FormEvent } from 'react';
import { Loader2, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { DialogoReauth } from '@/hooks/useReauthentication';

interface ReauthDialogProps extends DialogoReauth {
  titulo?: string;
  descricao?: string;
}

export function ReauthDialog({
  aberto,
  segundosBloqueado,
  cancelar,
  confirmar,
  titulo = 'Confirme sua senha',
  descricao = 'Esta ação mexe na segurança da sua conta. Digite a senha para continuar.',
}: ReauthDialogProps) {
  const [senha, setSenha] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  const enviar = async (event: FormEvent) => {
    event.preventDefault();
    setErro(null);
    setEnviando(true);
    try {
      await confirmar(senha);
      setSenha('');
    } catch (falha) {
      const mensagem = falha instanceof Error ? falha.message : '';
      setErro(
        mensagem.toLowerCase().includes('invalid')
          ? 'Senha incorreta.'
          : mensagem || 'Não foi possível confirmar a senha.',
      );
    } finally {
      setEnviando(false);
    }
  };

  return (
    <Dialog open={aberto} onOpenChange={(proximo) => !proximo && cancelar()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5" aria-hidden="true" />
            {titulo}
          </DialogTitle>
          <DialogDescription>{descricao}</DialogDescription>
        </DialogHeader>

        {segundosBloqueado > 0 ? (
          <p role="alert" className="text-sm text-destructive">
            Muitas tentativas erradas. Tente de novo em {Math.ceil(segundosBloqueado / 60)} minuto(s).
          </p>
        ) : (
          <form onSubmit={enviar} className="space-y-3">
            <div className="space-y-1">
              <Label htmlFor="reauth-senha">Senha</Label>
              <Input
                id="reauth-senha"
                type="password"
                autoComplete="current-password"
                autoFocus
                value={senha}
                onChange={(event) => setSenha(event.target.value)}
                aria-invalid={Boolean(erro)}
                aria-describedby={erro ? 'reauth-erro' : undefined}
              />
            </div>
            {erro && (
              <p id="reauth-erro" role="alert" className="text-sm text-destructive">
                {erro}
              </p>
            )}
            <DialogFooter>
              <Button type="button" variant="ghost" onClick={cancelar} disabled={enviando}>
                Cancelar
              </Button>
              <Button type="submit" disabled={enviando || senha.length === 0}>
                {enviando ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
                Confirmar
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
