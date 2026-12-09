import { useMutation } from "@tanstack/react-query";
import { checkAuthIntegrity } from "@/services/authIntegrityService";

/** Mutation do diagnóstico `auth-integrity-check` (somente leitura no servidor). */
export function useAuthIntegrityCheck() {
  return useMutation({ mutationFn: (emails: string[]) => checkAuthIntegrity(emails) });
}
