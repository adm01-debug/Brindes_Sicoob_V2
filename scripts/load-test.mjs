/**
 * Load and Stress Testing Script
 * Measures latency and stability under high concurrency.
 *
 * Opcional: com LOAD_TEST_RECORD=1 e SUPABASE_SERVICE_ROLE_KEY, grava o resultado em
 * test_suites_runs (tela /admin/qualidade/suites). Sem a variável, nada muda.
 */
import { recordTestSuiteRun, resolveGitSha } from './lib/test-suite-run-recorder.mjs';

if (!process.env.VITE_SUPABASE_URL || !process.env.SUPABASE_ANON_KEY) {
  console.error('❌ VITE_SUPABASE_URL e SUPABASE_ANON_KEY são obrigatórios. Configure no .env antes de rodar o load test.');
  process.exit(2);
}
const TARGET_URL = process.env.VITE_SUPABASE_URL + '/functions/v1/health-check';
const ANON_KEY = process.env.SUPABASE_ANON_KEY;
const CONCURRENCY = Number(process.env.LOAD_TEST_CONCURRENCY ?? 50);
const TOTAL_REQUESTS = Number(process.env.LOAD_TEST_REQUESTS ?? 1000);
// Limites de aprovação: sem eles o script só imprime números e sempre sai com
// código 0, então nunca reprova uma regressão de latência ou de erro.
const MAX_P95_MS = Number(process.env.LOAD_TEST_P95_MS ?? 1000);
const MAX_ERROR_RATE = Number(process.env.LOAD_TEST_MAX_ERROR_RATE ?? 1);

async function runLoadTest() {
  console.log(`🔥 Starting Load Test on ${TARGET_URL}`);
  console.log(`Concurrency: ${CONCURRENCY}, Total Requests: ${TOTAL_REQUESTS}`);

  const startTime = Date.now();
  const results = {
    success: 0,
    failed: 0,
    latencies: []
  };

  let dispatched = 0;
  const pool = Array(CONCURRENCY).fill(0).map(async () => {
    while (dispatched < TOTAL_REQUESTS) {
      dispatched++; // reserva o slot de forma síncrona, antes do await
      const start = Date.now();
      try {
        // health-check é sonda de liveness GET — responde { status: "ok" }
        const res = await fetch(TARGET_URL, {
          method: 'GET',
          headers: { Authorization: `Bearer ${ANON_KEY}` },
        });
        const latency = Date.now() - start;
        results.latencies.push(latency);
        if (res.ok) results.success++; else results.failed++;
      } catch (err) {
        results.failed++;
      }
    }
  });

  await Promise.all(pool);

  const totalRequests = results.success + results.failed;
  const totalTime = Date.now() - startTime;
  const sortedLatencies = results.latencies.sort((a, b) => a - b);
  const p95 = sortedLatencies.length > 0
    ? sortedLatencies[Math.min(sortedLatencies.length - 1, Math.floor(sortedLatencies.length * 0.95))]
    : 0;
  const avg = results.latencies.length > 0
    ? results.latencies.reduce((a, b) => a + b, 0) / results.latencies.length
    : 0;
  const errorRate = totalRequests > 0 ? (results.failed / totalRequests) * 100 : 100;

  console.log('\n📈 Load Test Results:');
  console.log(`Total Time: ${totalTime}ms`);
  console.log(`Requests/sec: ${(totalRequests / (totalTime / 1000)).toFixed(2)}`);
  console.log(`Success Rate: ${((results.success / totalRequests) * 100).toFixed(2)}%`);
  console.log(`Avg Latency: ${avg.toFixed(2)}ms`);
  console.log(`P95 Latency: ${p95.toFixed(2)}ms`);
  console.log(`Limites: p95 <= ${MAX_P95_MS}ms e erro <= ${MAX_ERROR_RATE}%`);

  const violacoes = [];
  if (results.latencies.length === 0) violacoes.push('nenhuma resposta foi medida (todas as requisições falharam antes do fetch)');
  if (p95 > MAX_P95_MS) violacoes.push(`p95 ${p95}ms acima de ${MAX_P95_MS}ms`);
  if (errorRate > MAX_ERROR_RATE) violacoes.push(`taxa de erro ${errorRate.toFixed(2)}% acima de ${MAX_ERROR_RATE}%`);

  await recordTestSuiteRun({
    testType: 'load-test',
    results: {
      success: results.success,
      failed: results.failed,
      total: totalRequests,
      p95_ms: p95,
      avg_ms: Number(avg.toFixed(2)),
      error_rate: Number(errorRate.toFixed(2)),
      requests_per_sec: Number((totalRequests / (totalTime / 1000)).toFixed(2)),
      total_time_ms: totalTime,
      passed: violacoes.length === 0,
      violations: violacoes,
      limits: { max_p95_ms: MAX_P95_MS, max_error_rate: MAX_ERROR_RATE },
    },
    metadata: {
      git_sha: resolveGitSha(),
      target: TARGET_URL,
      concurrency: CONCURRENCY,
      total_requests: TOTAL_REQUESTS,
    },
  });

  if (violacoes.length > 0) {
    console.error(`\n❌ Load test reprovado: ${violacoes.join(' · ')}`);
    process.exitCode = 1;
    return;
  }
  console.log('\n✅ Load test aprovado dentro dos limites.');
}

runLoadTest().catch(console.error);
