import { createStructuredLogger } from "../_shared/structured-logger.ts";
import { getOrCreateRequestId } from "../_shared/request-id.ts";

Deno.serve((req) => {
  const log = createStructuredLogger({ fn: "sicoob-seed-debug", requestId: getOrCreateRequestId(req), req });
  return log.respond(new Response(JSON.stringify({
    error: "endpoint_desativado",
    message: "Esta rotina foi desativada.",
  }), {
    status: 410,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  }));
});
