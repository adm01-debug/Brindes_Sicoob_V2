import { randomBytes, randomUUID } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import { validateE2ETarget } from './e2e-target.mjs';

const url = process.env.E2E_SUPABASE_URL;
const publishableKey = process.env.E2E_SUPABASE_PUBLISHABLE_KEY;
const serviceRoleKey = process.env.E2E_SUPABASE_SERVICE_ROLE_KEY;
const projectId = process.env.E2E_SUPABASE_PROJECT_ID;
const allowedProjectId = process.env.E2E_ALLOWED_PROJECT_ID;

try {
  validateE2ETarget({ url, projectId, allowedProjectId, publishableKey, serviceRoleKey });
} catch (err) {
  console.error(`❌ ${err.message}`);
  process.exit(err.message === 'Configuração obrigatória do destino E2E ausente.' ? 2 : 1);
}

const client = (key) =>
  createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
const admin = client(serviceRoleKey);
const actorA = client(publishableKey);
const actorB = client(publishableKey);
const suffix = randomUUID();
const emailA = `rls-a-${suffix}@example.com`;
const emailB = `rls-b-${suffix}@example.com`;
const passwordA = `Qa!${randomBytes(18).toString('base64url')}1a`;
const passwordB = `Qa!${randomBytes(18).toString('base64url')}1b`;
let userAId;
let userBId;
let quoteId;
let orderId;
const quoteMarker = '[QA RLS] isolamento entre vendedores';
const orderMarker = '[QA RLS] isolamento de pedido PA';

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

async function createPersona(email, password, label) {
  const { data, error } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
  });
  if (error || !data.user) {
    throw new Error(
      `Falha ao criar a persona efêmera ${label}: ${error?.message ?? 'usuário ausente'}`,
    );
  }
  return data.user.id;
}

async function signIn(instance, email, password, label) {
  const { data, error } = await instance.auth.signInWithPassword({ email, password });
  if (error || !data.user) {
    throw new Error(`Falha no login da persona ${label}: ${error?.message ?? 'usuário ausente'}`);
  }
  return data.user.id;
}

async function selectedQuoteIds(instance) {
  const { data, error } = await instance.from('quotes').select('id').eq('id', quoteId).limit(1);
  if (error) throw new Error(`Consulta RLS inconclusiva: ${error.message}`);
  return (data ?? []).map((row) => row.id);
}

async function selectedOrderIds(instance) {
  const { data, error } = await instance
    .from('sicoob_orders')
    .select('id')
    .eq('id', orderId)
    .limit(1);
  if (error) throw new Error(`Consulta RLS de pedido inconclusiva: ${error.message}`);
  return (data ?? []).map((row) => row.id);
}

// PLA-T024: a matriz antiga cobria só `quotes` e sempre com sessão válida. Um
// pedido de PA carrega verba e é lido por `sicoob_current_actor_can_read_order`,
// então precisa da mesma prova positiva/negativa.
async function assertOrderIsolation() {
  const inserted = await admin
    .from('sicoob_orders')
    .insert({ seller_id: userBId, client_name: orderMarker, status: 'waiting_approval' })
    .select('id')
    .single();
  if (inserted.error || !inserted.data) {
    throw new Error(
      `Não foi possível semear o pedido de QA: ${inserted.error?.message ?? 'linha ausente'}`,
    );
  }
  orderId = inserted.data.id;

  const [idsA, idsB] = await Promise.all([selectedOrderIds(actorA), selectedOrderIds(actorB)]);
  assert(idsB.length === 1 && idsB[0] === orderId, 'O pedido de B não está visível para B.');
  assert(idsA.length === 0, 'VULNERABILIDADE: o vendedor A leu o pedido de PA do vendedor B.');

  const foreignUpdate = await actorA
    .from('sicoob_orders')
    .update({ notes: '[QA RLS] alteração indevida' })
    .eq('id', orderId)
    .select('id');
  assert(
    !foreignUpdate.error && (foreignUpdate.data ?? []).length === 0,
    'VULNERABILIDADE: o vendedor A alterou o pedido de PA do vendedor B.',
  );

  // Pedido bloqueado (waiting_approval) não pode ser apagado nem pelo dono; a
  // prova é que a linha sobrevive para a verificação seguinte.
  await actorB.from('sicoob_orders').delete().eq('id', orderId);
  const stillThere = await admin.from('sicoob_orders').select('id').eq('id', orderId).maybeSingle();
  assert(stillThere.data?.id === orderId, 'O pedido em aprovação foi apagado pelo vendedor.');
  console.log('Isolamento RLS de pedido de PA confirmado entre duas cooperativas.');
}

// PLA-T024: papel válido com sessão revogada não pode continuar lendo. O teste
// derruba a sessão de B e confirma que a mesma linha deixa de aparecer.
async function assertRevokedSessionIsDenied() {
  await actorB.auth.signOut();
  const { data, error } = await actorB
    .from('sicoob_orders')
    .select('id')
    .eq('id', orderId)
    .limit(1);
  assert(
    Boolean(error) || (data ?? []).length === 0,
    'VULNERABILIDADE: sessão encerrada continuou lendo o pedido.',
  );
  console.log('Sessão revogada foi recusada pelo banco.');
}

async function cleanup() {
  await Promise.allSettled([actorA.auth.signOut(), actorB.auth.signOut()]);
  const errors = [];
  const attempt = async (label, operation) => {
    try {
      const { error } = await operation();
      if (error) errors.push(`${label}: ${error.message}`);
    } catch (error) {
      errors.push(`${label}: ${error instanceof Error ? error.message : 'falha desconhecida'}`);
    }
  };

  if (quoteId) {
    await attempt('orçamento de QA', () => admin.from('quotes').delete().eq('id', quoteId));
  } else if (userBId) {
    // Recupera também uma inserção cujo servidor confirmou, mas cuja resposta
    // perdeu-se na rede antes de o teste receber o ID da linha.
    await attempt('orçamento de QA', () =>
      admin.from('quotes').delete().eq('seller_id', userBId).eq('client_name', quoteMarker),
    );
  }
  if (orderId) {
    await attempt('pedido de QA', () => admin.from('sicoob_orders').delete().eq('id', orderId));
  } else if (userBId) {
    await attempt('pedido de QA', () =>
      admin.from('sicoob_orders').delete().eq('seller_id', userBId).eq('client_name', orderMarker),
    );
  }
  if (userAId) await attempt('persona A', () => admin.auth.admin.deleteUser(userAId));
  if (userBId) await attempt('persona B', () => admin.auth.admin.deleteUser(userBId));
  return errors;
}

async function testCompliance() {
  let testError;
  try {
    userAId = await createPersona(emailA, passwordA, 'A');
    userBId = await createPersona(emailB, passwordB, 'B');
    const [signedA, signedB] = await Promise.all([
      signIn(actorA, emailA, passwordA, 'A'),
      signIn(actorB, emailB, passwordB, 'B'),
    ]);
    assert(
      signedA === userAId && signedB === userBId && signedA !== signedB,
      'As sessões autenticadas não correspondem às personas efêmeras.',
    );

    const inserted = await actorB
      .from('quotes')
      .insert({
        seller_id: userBId,
        client_name: quoteMarker,
        status: 'draft',
        subtotal: 100,
        total: 100,
      })
      .select('id')
      .single();
    if (inserted.error || !inserted.data) {
      throw new Error(
        `A persona proprietária não conseguiu criar o orçamento: ${inserted.error?.message ?? 'linha ausente'}`,
      );
    }
    quoteId = inserted.data.id;

    const [idsA, idsB] = await Promise.all([selectedQuoteIds(actorA), selectedQuoteIds(actorB)]);
    assert(
      idsB.length === 1 && idsB[0] === quoteId,
      'A fixture privada não está visível para a persona proprietária B.',
    );
    assert(idsA.length === 0, 'VULNERABILIDADE: a persona A leu o orçamento privado da persona B.');

    const foreignUpdate = await actorA
      .from('quotes')
      .update({ notes: '[QA RLS] alteração indevida' })
      .eq('id', quoteId)
      .select('id');
    assert(
      !foreignUpdate.error && (foreignUpdate.data ?? []).length === 0,
      'VULNERABILIDADE: a persona A alterou ou obteve erro inesperado ao alterar o orçamento de B.',
    );

    const foreignDelete = await actorA.from('quotes').delete().eq('id', quoteId).select('id');
    assert(
      !foreignDelete.error && (foreignDelete.data ?? []).length === 0,
      'VULNERABILIDADE: a persona A removeu ou obteve erro inesperado ao remover o orçamento de B.',
    );

    const ownerUpdate = await actorB
      .from('quotes')
      .update({ notes: '[QA RLS] alteração do proprietário' })
      .eq('id', quoteId)
      .select('id,notes')
      .single();
    assert(
      !ownerUpdate.error && ownerUpdate.data?.id === quoteId,
      `A persona proprietária não conseguiu atualizar seu orçamento: ${ownerUpdate.error?.message ?? 'linha ausente'}`,
    );

    const ownerDelete = await actorB
      .from('quotes')
      .delete()
      .eq('id', quoteId)
      .select('id')
      .single();
    assert(
      !ownerDelete.error && ownerDelete.data?.id === quoteId,
      `A persona proprietária não conseguiu remover seu orçamento: ${ownerDelete.error?.message ?? 'linha ausente'}`,
    );
    quoteId = undefined;

    await assertOrderIsolation();
    await assertRevokedSessionIsDenied();
    orderId = undefined;

    console.log(
      'Isolamento RLS confirmado com duas personas efêmeras e as quatro operações de quotes.',
    );
  } catch (error) {
    testError = error;
  }

  const cleanupErrors = await cleanup();
  if (testError && cleanupErrors.length > 0) {
    throw new AggregateError(
      [testError, new Error(`Falha ao remover dados efêmeros de QA: ${cleanupErrors.join('; ')}`)],
      'A validação RLS falhou e o cleanup deixou resíduos no projeto de QA.',
    );
  }
  if (testError) throw testError;
  if (cleanupErrors.length > 0) {
    throw new Error(`Falha ao remover dados efêmeros de QA: ${cleanupErrors.join('; ')}`);
  }
}

testCompliance().catch((error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
});
