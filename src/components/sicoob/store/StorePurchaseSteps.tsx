import { PackageCheck, Palette, ShieldCheck, Truck } from "lucide-react";

const PURCHASE_STEPS = [
  { number: "1", title: "Escolha", detail: "Selecione produtos e quantidades.", Icon: PackageCheck },
  { number: "2", title: "Personalize", detail: "Defina aplicação e envie a marca.", Icon: Palette },
  { number: "3", title: "Valide", detail: "Confira prazo, arte e orçamento.", Icon: ShieldCheck },
  { number: "4", title: "Acompanhe", detail: "Siga a produção até a entrega.", Icon: Truck },
] as const;

/** Seção `#como-funciona` referenciada pelo CTA do hero. */
export function StorePurchaseSteps() {
  return (
    <section id="como-funciona" aria-labelledby="como-funciona-titulo" className="mx-auto mt-12 max-w-[1500px] scroll-mt-24 px-4 sm:px-6 lg:px-8">
      <div className="overflow-hidden rounded-[28px] bg-[#003641] px-6 py-9 text-white sm:px-10 lg:px-14 lg:py-12">
        <div className="grid gap-10 lg:grid-cols-[0.7fr_1.3fr] lg:items-center">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#7AD7CE]">Do produto ao pedido</p>
            <h2 id="como-funciona-titulo" className="mt-2 text-3xl font-bold tracking-tight">Comprar ficou mais simples e seguro.</h2>
            <p className="mt-3 text-sm leading-relaxed text-white/75">
              A cooperativa acompanha cada decisão, enquanto o portal organiza disponibilidade, personalização, aprovação e verba.
            </p>
          </div>
          <ol className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {PURCHASE_STEPS.map(({ number, title, detail, Icon: StepIcon }) => (
              <li key={number} className="rounded-2xl border border-white/10 bg-white/[0.07] p-4">
                <div className="flex items-center justify-between">
                  <span className="grid h-7 w-7 place-items-center rounded-full bg-[#7AD7CE] text-xs font-bold text-[#003641]">{number}</span>
                  <StepIcon className="h-5 w-5 text-[#7AD7CE]" aria-hidden="true" />
                </div>
                <p className="mt-5 text-sm font-bold">{title}</p>
                <p className="mt-1 text-xs leading-relaxed text-white/70">{detail}</p>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}
