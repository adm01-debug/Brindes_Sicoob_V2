import { useEffect, useCallback } from "react";
import { toast } from "sonner";
import { isOverlayDismissEvent } from "@/lib/overlay";

interface KeyboardShortcutsProps {
  onGenerate: () => void;
  onReset: () => void;
  onDownload: () => void;
  canGenerate: boolean;
  canDownload: boolean;
  isLoading: boolean;
}

function isTypingTarget(target: EventTarget | null) {
  const element = target as HTMLElement | null;
  if (!element) return false;
  return element.tagName === "INPUT" || element.tagName === "TEXTAREA" || element.isContentEditable;
}

function hasCommandModifier(event: KeyboardEvent) {
  return event.ctrlKey || event.metaKey;
}

// FE-171: comparar `event.key` cru quebra com CapsLock ligado ou Shift pressionado
// ("D" !== "d"), e o atalho anunciado simplesmente nao dispara. Normalizamos.
function keyIs(event: KeyboardEvent, expected: string) {
  return event.key.toLowerCase() === expected;
}

function runGenerateShortcut(event: KeyboardEvent, props: KeyboardShortcutsProps) {
  if (!hasCommandModifier(event) || !keyIs(event, "enter")) return false;
  event.preventDefault();
  if (props.canGenerate && !props.isLoading) {
    props.onGenerate();
    toast.info("⌨️ Gerando mockup...", { duration: 1500 });
  } else if (!props.canGenerate) {
    toast.warning("Complete todos os campos antes de gerar");
  }
  return true;
}

function runDownloadShortcut(event: KeyboardEvent, props: KeyboardShortcutsProps) {
  if (!hasCommandModifier(event) || !keyIs(event, "d") || event.shiftKey) return false;
  event.preventDefault();
  if (props.canDownload) {
    props.onDownload();
    toast.info("⌨️ Baixando mockup...", { duration: 1500 });
  }
  return true;
}

function runResetShortcut(event: KeyboardEvent, props: KeyboardShortcutsProps) {
  // FE-171: Ctrl+Shift+R e o reload forcado do navegador; interceptar isso
  // destruia o formulario em vez de recarregar. Tambem exigimos ausencia de Alt.
  const commandReset = hasCommandModifier(event) && keyIs(event, "r") && !event.shiftKey && !event.altKey;
  // Escape que veio de fechar um overlay (Voltar) não pode limpar o formulário
  // nem apagar o rascunho salvo — só Escape digitado pelo usuário faz isso.
  const escapeReset = event.key === "Escape" && !props.isLoading && !isOverlayDismissEvent(event);
  if (!commandReset && !escapeReset) return false;
  event.preventDefault();
  props.onReset();
  toast.info("⌨️ Formulário limpo", { duration: 1500 });
  return true;
}

export function useKeyboardShortcuts({
  onGenerate,
  onReset,
  onDownload,
  canGenerate,
  canDownload,
  isLoading,
}: KeyboardShortcutsProps) {
  const handleKeyDown = useCallback(
    (event: KeyboardEvent) => {
      const shortcutProps = { onGenerate, onReset, onDownload, canGenerate, canDownload, isLoading };
      if (isTypingTarget(event.target)) return;
      if (runGenerateShortcut(event, shortcutProps)) return;
      if (runDownloadShortcut(event, shortcutProps)) return;
      runResetShortcut(event, shortcutProps);
    },
    [canGenerate, canDownload, isLoading, onGenerate, onDownload, onReset]
  );

  useEffect(() => {
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [handleKeyDown]);
}

// Component that shows keyboard shortcuts hint
export function KeyboardShortcutsHint({ className }: { className?: string }) {
  return (
    <div className={className}>
      <div className="flex flex-wrap gap-4 text-[10px] text-muted-foreground">
        <span className="flex items-center gap-1">
          <kbd className="px-1.5 py-0.5 bg-muted rounded text-[9px] font-mono">Ctrl</kbd>
          <span>+</span>
          <kbd className="px-1.5 py-0.5 bg-muted rounded text-[9px] font-mono">Enter</kbd>
          <span className="ml-1">Gerar</span>
        </span>
        <span className="flex items-center gap-1">
          <kbd className="px-1.5 py-0.5 bg-muted rounded text-[9px] font-mono">Ctrl</kbd>
          <span>+</span>
          <kbd className="px-1.5 py-0.5 bg-muted rounded text-[9px] font-mono">D</kbd>
          <span className="ml-1">Baixar</span>
        </span>
        <span className="flex items-center gap-1">
          <kbd className="px-1.5 py-0.5 bg-muted rounded text-[9px] font-mono">Esc</kbd>
          <span className="ml-1">Limpar</span>
        </span>
      </div>
    </div>
  );
}
