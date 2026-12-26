import { useCMS, type CMSSection } from "@/hooks/useCMS";
import { Link } from "react-router-dom";
import { cn } from "@/lib/utils";
import DOMPurify from "dompurify";

function texto(valor: unknown): string | null {
  return typeof valor === "string" && valor.trim().length > 0 ? valor.trim() : null;
}

function booleano(valor: unknown): boolean {
  return valor === true;
}

function SecaoHtml({ html }: { html: string | null }) {
  // HTML vem do CMS (administrador), mas a página é pública: sem sanitizar,
  // um `<script>` ou `onerror` gravado no CMS roda no navegador de quem compra.
  if (!html) return null;
  return <div className="prose max-w-none" dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(html) }} />;
}

function ConteudoDaSecao({ secao }: { secao: CMSSection }) {
  const conteudo = (secao.content ?? {}) as Record<string, unknown>;
  const tipo = secao.type.trim().toLowerCase();

  if (tipo === "html") return <SecaoHtml html={texto(conteudo.html)} />;

  const titulo = texto(conteudo.title) ?? secao.name;
  const subtitulo = texto(conteudo.subtitle);
  const corpo = texto(conteudo.body) ?? texto(conteudo.text);
  const imagem = texto(conteudo.image_url);
  const linkUrl = texto(conteudo.link_url);
  const linkTexto = texto(conteudo.link_text) ?? "Saiba mais";

  return (
    <section className="rounded-xl border bg-card p-6 shadow-sm sm:p-8">
      <div className="flex flex-col gap-6 sm:flex-row sm:items-center">
        {imagem ? (
          <img
            src={imagem}
            alt={titulo}
            loading="lazy"
            className="h-40 w-full rounded-lg object-cover sm:h-32 sm:w-48"
          />
        ) : null}
        <div className="min-w-0 flex-1 space-y-2">
          <h2 className="font-display text-xl font-bold tracking-tight sm:text-2xl">{titulo}</h2>
          {subtitulo ? <p className="text-sm font-medium text-primary">{subtitulo}</p> : null}
          {corpo ? <p className="text-sm text-muted-foreground sm:text-base">{corpo}</p> : null}
          {linkUrl ? (
            <Link to={linkUrl} className="inline-block text-sm font-semibold text-primary underline-offset-4 hover:underline">
              {linkTexto}
            </Link>
          ) : null}
        </div>
      </div>
    </section>
  );
}

export function CmsSections({ className }: { className?: string }) {
  const { sections, isLoading } = useCMS();

  const visiveis = sections.filter((secao) => {
    const conteudo = (secao.content ?? {}) as Record<string, unknown>;
    if (booleano(conteudo.hide_home)) return false;
    return conteudo && Object.keys(conteudo).length > 0;
  });

  if (isLoading || visiveis.length === 0) return null;

  return (
    <div className={cn("space-y-4", className)} data-testid="cms-sections">
      {visiveis.map((secao) => (
        <ConteudoDaSecao key={secao.id} secao={secao} />
      ))}
    </div>
  );
}