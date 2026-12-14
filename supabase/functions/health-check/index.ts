import { withStructuredLogging } from "../_shared/structured-logger.ts";
import { createLivenessResponse } from "./contract.ts";
import { guardPublicEndpoint, publicEndpointBudgets } from "../_shared/public-endpoint-guard.ts";

// Esta rota é uma sonda de liveness: não acessa banco, secrets ou serviços externos.
Deno.serve(withStructuredLogging("health-check", async (req: Request): Promise<Response> => {
  // PLC-38: sonda publica com teto alto por IP (check_rate_limit).
  if (req.method === "GET") {
    const limitado = await guardPublicEndpoint(req, "health-check", publicEndpointBudgets.probe);
    if (limitado) return limitado;
  }
  return createLivenessResponse(req);
}));
