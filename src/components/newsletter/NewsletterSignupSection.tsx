/**
 * NewsletterSignupSection — captacao publica de e-mail (ADM-03).
 *
 * A tela `/admin/newsletter` gerenciava uma lista que nada alimentava: o banco
 * tinha `newsletter_subscribers` com policy de INSERT anonima e nenhum
 * formulario no site. Este bloco fecha o ciclo — quem visita a loja se inscreve,
 * o admin ve o lead na lista e dispara a campanha pela mesma tela.
 *
 * Regra de negocio: e-mail unico. Reinscricao do mesmo endereco nao e erro para
 * quem digitou; devolvemos "ja inscrito" em vez de vazar a existencia do
 * cadastro alheio.
 */
import { useState, type FormEvent } from 'react';
import { Mail, Loader2, CheckCircle2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { supabase } from '@/integrations/supabase/client';
import { useSystemFeature } from '@/contexts/SystemFeaturesContext';

const EMAIL_PATTERN = /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/;

type Status = 'idle' | 'sending' | 'done' | 'duplicate' | 'error';

export function NewsletterSignupSection() {
  const newsletterLigado = useSystemFeature('feature_marketing_newsletter');
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [status, setStatus] = useState<Status>('idle');
  const [message, setMessage] = useState('');

  // Modulo desligado no admin = bloco nao aparece na loja (mesma flag da tela).
  if (!newsletterLigado) return null;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (status === 'sending') return;

    const cleanEmail = email.trim().toLowerCase();
    if (!EMAIL_PATTERN.test(cleanEmail) || cleanEmail.length > 254) {
      setStatus('error');
      setMessage('Informe um e-mail valido.');
      return;
    }

    setStatus('sending');
    setMessage('');
    const { error } = await supabase.from('newsletter_subscribers').insert({
      email: cleanEmail,
      full_name: name.trim() || null,
      source: 'site',
      is_active: true,
    });

    if (!error) {
      setStatus('done');
      setMessage('Inscricao confirmada. Voce vai receber as novidades por e-mail.');
      setEmail('');
      setName('');
      return;
    }

    // 23505 = unique_violation em newsletter_subscribers_email_key.
    if (error.code === '23505') {
      setStatus('duplicate');
      setMessage('Este e-mail ja esta na nossa lista.');
      return;
    }

    setStatus('error');
    setMessage('Nao foi possivel concluir a inscricao agora. Tente novamente.');
  };

  return (
    <section
      aria-labelledby="newsletter-signup-title"
      className="w-full border-y border-border/60 bg-muted/30 px-4 py-10"
    >
      <div className="mx-auto flex max-w-3xl flex-col items-center gap-3 text-center">
        <Mail className="h-7 w-7 text-primary" aria-hidden="true" />
        <h2 id="newsletter-signup-title" className="font-display text-2xl font-semibold">
          Receba as novidades do catalogo
        </h2>
        <p className="text-sm text-muted-foreground">
          Lancamentos, promocoes e ideias de brinde no seu e-mail. Sem spam.
        </p>

        {status === 'done' || status === 'duplicate' ? (
          <div className="flex items-center gap-2 rounded-lg border border-border bg-background px-4 py-3 text-sm">
            <CheckCircle2 className="h-4 w-4 text-success" aria-hidden="true" />
            <span role="status">{message}</span>
          </div>
        ) : (
          <form onSubmit={submit} className="flex w-full max-w-xl flex-col gap-2 sm:flex-row">
            <label className="sr-only" htmlFor="newsletter-email">E-mail</label>
            <Input
              id="newsletter-email"
              type="email"
              required
              autoComplete="email"
              placeholder="seu@email.com"
              value={email}
              maxLength={254}
              onChange={(event) => setEmail(event.target.value)}
              disabled={status === 'sending'}
            />
            <label className="sr-only" htmlFor="newsletter-name">Nome (opcional)</label>
            <Input
              id="newsletter-name"
              type="text"
              autoComplete="name"
              placeholder="Nome (opcional)"
              value={name}
              maxLength={120}
              onChange={(event) => setName(event.target.value)}
              disabled={status === 'sending'}
            />
            <Button type="submit" disabled={status === 'sending'}>
              {status === 'sending' ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              Quero receber
            </Button>
          </form>
        )}

        {status === 'error' && (
          <p role="alert" className="text-sm text-destructive">{message}</p>
        )}
      </div>
    </section>
  );
}
