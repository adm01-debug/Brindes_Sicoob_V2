// Roteador local do edge-runtime: um worker por função, com o código do repositório.
/* global Deno */
declare const EdgeRuntime: {
  userWorkers: { create(o: Record<string, unknown>): Promise<{ fetch(r: Request): Promise<Response> }> };
};

Deno.serve(async (req: Request) => {
  const nome = new URL(req.url).pathname.split('/')[1] ?? '';
  const pasta = `/functions/${nome}`;
  try {
    await Deno.stat(`${pasta}/index.ts`);
  } catch {
    return new Response(JSON.stringify({ error: 'funcao inexistente' }), { status: 404 });
  }
  try {
    const worker = await EdgeRuntime.userWorkers.create({
      servicePath: pasta,
      memoryLimitMb: 256,
      workerTimeoutMs: 120_000,
      envVars: Object.entries(Deno.env.toObject()),
    });
    return await worker.fetch(req);
  } catch (erro) {
    return new Response(JSON.stringify({ error: String(erro) }), { status: 500 });
  }
});
