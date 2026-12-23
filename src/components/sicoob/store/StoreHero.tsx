import { ArrowRight, Check } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

/**
 * Faixa de abertura da loja real. O texto vem da demo (SIC-032); o CTA aponta
 * para o catálogo autenticado em vez de "#produtos-demo".
 */
export function StoreHero() {
  return (
    <section className="mx-auto max-w-[1500px] px-4 pt-5 sm:px-6 sm:pt-7 lg:px-8">
      <div className="relative isolate min-h-[420px] overflow-hidden rounded-[28px] bg-[#EAE7DE] shadow-[0_12px_38px_rgba(0,54,65,0.12)] lg:min-h-[480px]">
        <img
          src="/brand/store/hero-brindes-v1.webp"
          alt="Seleção ilustrativa de mochila, garrafa, caderno e caneca em tons de verde"
          className="absolute inset-0 h-full w-full object-cover object-[63%_center] sm:object-center"
          loading="eager"
          decoding="async"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#F7F4ED] via-[#F7F4ED]/95 to-[#F7F4ED]/0 sm:via-[#F7F4ED]/75" />
        <div className="relative flex min-h-[420px] max-w-xl flex-col justify-center p-7 sm:p-12 lg:min-h-[480px] lg:p-16">
          <Badge className="mb-5 w-fit border-0 bg-[#CDEEE9] text-[#004D45] hover:bg-[#CDEEE9]">
            Curadoria para cooperativas
          </Badge>
          <h1 className="max-w-lg text-3xl font-bold leading-[1.05] tracking-[-0.035em] text-[#003641] sm:text-5xl lg:text-6xl">
            Brindes que aproximam pessoas da sua cooperativa.
          </h1>
          <p className="mt-5 max-w-md text-base leading-relaxed text-[#385C5D] sm:text-lg">
            Encontre, personalize e solicite seu orçamento com preço, prazo e verba organizados em uma jornada simples.
          </p>
          <div className="mt-7 flex flex-col gap-3 sm:flex-row">
            <Button className="h-12 gap-2 rounded-full bg-[#003641] px-6 text-white shadow-lg shadow-[#003641]/15 hover:bg-[#002B34]" asChild>
              <a href="#produtos">Explorar produtos <ArrowRight className="h-4 w-4" /></a>
            </Button>
            <Button variant="outline" className="h-12 rounded-full border-[#89C9C2] bg-white/75 px-6 text-[#005E55] backdrop-blur hover:bg-white" asChild>
              <a href="#como-funciona">Como funciona</a>
            </Button>
          </div>
          <div className="mt-8 flex flex-wrap gap-x-5 gap-y-2 text-xs font-medium text-[#315657]">
            <span className="flex items-center gap-1.5"><Check className="h-3.5 w-3.5 text-[#007A70]" /> Consulta de estoque</span>
            <span className="flex items-center gap-1.5"><Check className="h-3.5 w-3.5 text-[#007A70]" /> Personalização guiada</span>
            <span className="flex items-center gap-1.5"><Check className="h-3.5 w-3.5 text-[#007A70]" /> Controle de verba</span>
          </div>
        </div>
      </div>
    </section>
  );
}
