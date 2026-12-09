/**
 * ComponentMediaManager — Mini galeria de mídia por componente de kit
 * Tabela `component_media` + bucket privado `component-media` (banco Sicoob).
 */
import { useState, useCallback, useRef, type ChangeEvent } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Image, Video, Trash2, Loader2, Star, Upload, AlertCircle, ExternalLink } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { toast } from 'sonner';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible';
import { PrivateStorageImage } from '@/components/common/PrivateStorageImage';
import { resolvePrivateStorageUrl } from '@/lib/private-storage';

import {
  COMPONENT_MEDIA_BUCKET,
  COMPONENT_MEDIA_EXTENSIONS,
  COMPONENT_MEDIA_MAX_MB,
  deleteComponentMedia,
  fetchComponentMedia,
  setComponentMediaCover,
  uploadComponentMedia,
  type ComponentMedia,
} from './api';

interface Props {
  componentId: string;
  productId: string;
  componentName: string;
}

interface MediaActions {
  onDelete: (item: ComponentMedia) => void;
  onSetCover: (item: ComponentMedia) => void;
}

async function openVideo(item: ComponentMedia) {
  try {
    const url = await resolvePrivateStorageUrl(item.url, COMPONENT_MEDIA_BUCKET);
    if (!url) throw new Error('sem URL');
    window.open(url, '_blank', 'noopener,noreferrer');
  } catch {
    toast.error('Não foi possível abrir o vídeo');
  }
}

function MediaItem({ item, onDelete, onSetCover }: { item: ComponentMedia } & MediaActions) {
  return (
    <div className={cn('relative group rounded-lg border overflow-hidden aspect-square bg-muted/30', item.is_cover && 'ring-2 ring-primary ring-offset-1 ring-offset-background')}>
      {item.media_type === 'image'
        ? <PrivateStorageImage value={item.url} bucket={COMPONENT_MEDIA_BUCKET} alt={item.title || 'Mídia do componente'} className="w-full h-full object-cover" loading="lazy" />
        : <div className="w-full h-full flex items-center justify-center bg-muted"><Video className="h-5 w-5 text-warning" /></div>}
      <div className="absolute top-1 left-1">
        {item.media_type === 'video' && <Badge className="text-[8px] px-1 py-0 h-3.5 bg-warning/80 text-primary-foreground border-0">Vídeo</Badge>}
        {item.is_cover && <Badge className="text-[8px] px-1 py-0 h-3.5 bg-primary/80 text-primary-foreground border-0">Capa</Badge>}
      </div>
      <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity flex items-center justify-center gap-1">
        {item.media_type === 'image' && !item.is_cover && (
          <button type="button" onClick={() => onSetCover(item)} className="p-1.5 rounded-md bg-white/20 hover:bg-white/30 text-primary-foreground transition-colors" title="Definir como capa" aria-label="Definir como capa"><Star className="h-3 w-3" /></button>
        )}
        {item.media_type === 'video' && (
          <button type="button" onClick={() => void openVideo(item)} className="p-1.5 rounded-md bg-white/20 hover:bg-white/30 text-primary-foreground transition-colors" title="Abrir vídeo" aria-label="Abrir vídeo"><ExternalLink className="h-3 w-3" /></button>
        )}
        <button type="button" onClick={() => onDelete(item)} className="p-1.5 rounded-md bg-destructive/60 hover:bg-destructive/80 text-primary-foreground transition-colors" title="Excluir" aria-label="Excluir mídia"><Trash2 className="h-3 w-3" /></button>
      </div>
    </div>
  );
}

function useComponentMedia(componentId: string, productId: string, enabled: boolean) {
  const queryClient = useQueryClient();
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [uploadErrors, setUploadErrors] = useState<string[]>([]);
  const { data: media = [], isLoading, error, refetch } = useQuery({ queryKey: ['component-media', componentId], queryFn: () => fetchComponentMedia(componentId), enabled: enabled && Boolean(componentId), staleTime: 5 * 60 * 1000 });
  const invalidate = useCallback(() => { void queryClient.invalidateQueries({ queryKey: ['component-media', componentId] }); }, [queryClient, componentId]);

  const handleUpload = async (files: File[]) => {
    if (!files.length) return;
    const errors: string[] = [];
    let done = 0;
    let nextOrder = media.reduce((max, current) => Math.max(max, current.sort_order ?? 0), -1) + 1;
    setUploadErrors([]);
    setUploadProgress(0);
    for (const file of files) {
      try {
        await uploadComponentMedia({ componentId, productId, file, sortOrder: nextOrder });
        nextOrder += 1;
        done += 1;
      } catch (uploadError) {
        errors.push(uploadError instanceof Error ? uploadError.message : `Erro ao enviar ${file.name}`);
      }
      setUploadProgress(Math.round(((done + errors.length) / files.length) * 100));
    }
    setUploadProgress(null);
    setUploadErrors(errors);
    if (done > 0) { toast.success(`${done} arquivo(s) enviado(s)`); invalidate(); }
  };

  const handleDelete = async (item: ComponentMedia) => {
    try { await deleteComponentMedia(item); toast.success('Mídia removida'); }
    catch (deleteError) { toast.error(deleteError instanceof Error ? deleteError.message : 'Erro ao remover'); }
    invalidate();
  };
  const handleSetCover = async (item: ComponentMedia) => {
    try { await setComponentMediaCover(componentId, item.id); toast.success('Capa definida'); invalidate(); }
    catch (coverError) { toast.error(coverError instanceof Error ? coverError.message : 'Erro ao definir capa'); }
  };
  return { media, isLoading, error, refetch, uploadProgress, uploadErrors, handleUpload, handleDelete, handleSetCover };
}

function MediaContent({ media, loading, error, onRetry, onDelete, onSetCover }: { media: ComponentMedia[]; loading: boolean; error: Error | null; onRetry: () => void } & MediaActions) {
  if (loading) return <div className="flex items-center justify-center py-4 text-muted-foreground text-xs"><Loader2 className="h-4 w-4 animate-spin mr-2" /> Carregando mídia...</div>;
  if (error) return (
    <div role="alert" className="flex items-center justify-center gap-2 py-4 text-destructive text-xs">
      <AlertCircle className="h-4 w-4" /> Erro ao carregar a mídia: {error.message}
      <Button type="button" variant="outline" size="sm" className="h-6 text-[10px]" onClick={onRetry}>Tentar novamente</Button>
    </div>
  );
  if (media.length === 0) return <div className="text-center py-4 text-muted-foreground text-[11px]">Nenhuma mídia adicionada a este componente</div>;
  return <div className="grid grid-cols-4 sm:grid-cols-5 md:grid-cols-6 gap-2">{media.map(item => <MediaItem key={item.id} item={item} onDelete={onDelete} onSetCover={onSetCover} />)}</div>;
}

function UploadBar({ progress, errors, onFiles }: { progress: number | null; errors: string[]; onFiles: (files: File[]) => void }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const uploading = progress !== null;
  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files ?? []);
    if (inputRef.current) inputRef.current.value = '';
    onFiles(files);
  };
  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2">
        <input ref={inputRef} type="file" multiple accept={COMPONENT_MEDIA_EXTENSIONS.join(',')} className="hidden" onChange={handleChange} aria-label="Selecionar arquivos de mídia" />
        <Button type="button" variant="outline" size="sm" className="h-7 text-[11px]" disabled={uploading} onClick={() => inputRef.current?.click()}>
          {uploading ? <Loader2 className="h-3 w-3 mr-1 animate-spin" /> : <Upload className="h-3 w-3 mr-1" />}
          Adicionar mídia
        </Button>
        <span className="text-[10px] text-muted-foreground">Imagem (JPG, PNG, WebP) ou vídeo (MP4, WebM) até {COMPONENT_MEDIA_MAX_MB} MB</span>
      </div>
      {uploading && <Progress value={progress} className="h-1.5" aria-label="Progresso do envio" />}
      {errors.length > 0 && (
        <ul role="alert" className="space-y-0.5 text-[11px] text-destructive">
          {errors.map(message => <li key={message}>{message}</li>)}
        </ul>
      )}
    </div>
  );
}

function DeleteMediaDialog({ item, onCancel, onConfirm }: { item: ComponentMedia | null; onCancel: () => void; onConfirm: (item: ComponentMedia) => void }) {
  return (
    <AlertDialog open={item !== null} onOpenChange={(open) => { if (!open) onCancel(); }}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Excluir mídia?</AlertDialogTitle>
          <AlertDialogDescription>
            {item?.title ? `"${item.title}" será removida` : 'A mídia será removida'} da galeria e do armazenamento. Essa ação não pode ser desfeita.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancelar</AlertDialogCancel>
          <AlertDialogAction onClick={() => { if (item) onConfirm(item); }}>Excluir</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}

export function ComponentMediaManager({ componentId, productId }: Props) {
  const [isOpen, setIsOpen] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<ComponentMedia | null>(null);
  const { media, isLoading, error, refetch, uploadProgress, uploadErrors, handleUpload, handleDelete, handleSetCover } = useComponentMedia(componentId, productId, isOpen);

  const imageCount = media.filter(m => m.media_type === 'image').length;
  const videoCount = media.filter(m => m.media_type === 'video').length;

  return (
    <Collapsible open={isOpen} onOpenChange={setIsOpen}>
      <CollapsibleTrigger asChild>
        <button
          type="button"
          className={cn(
            'flex items-center gap-2 w-full px-3 py-1.5 text-[10px] rounded-b-lg border border-t-0 transition-colors',
            'text-muted-foreground hover:text-foreground hover:bg-accent/30',
            isOpen && 'bg-accent/20 text-foreground',
          )}
        >
          <Image className="h-3 w-3" />
          <span>Mídia</span>
          {(imageCount > 0 || videoCount > 0) && (
            <div className="flex items-center gap-1 ml-1">
              {imageCount > 0 && (
                <Badge variant="secondary" className="text-[9px] px-1 py-0 h-3.5">
                  {imageCount} <Image className="h-2 w-2 ml-0.5" />
                </Badge>
              )}
              {videoCount > 0 && (
                <Badge variant="secondary" className="text-[9px] px-1 py-0 h-3.5 bg-warning/15 text-warning border-warning/30">
                  {videoCount} <Video className="h-2 w-2 ml-0.5" />
                </Badge>
              )}
            </div>
          )}
        </button>
      </CollapsibleTrigger>

      <CollapsibleContent>
        <div className="border border-t-0 rounded-b-lg p-3 space-y-3">
          <UploadBar progress={uploadProgress} errors={uploadErrors} onFiles={(files) => void handleUpload(files)} />
          <MediaContent media={media} loading={isLoading} error={error} onRetry={() => void refetch()} onDelete={setPendingDelete} onSetCover={(item) => void handleSetCover(item)} />
        </div>
      </CollapsibleContent>
      <DeleteMediaDialog item={pendingDelete} onCancel={() => setPendingDelete(null)} onConfirm={(item) => { setPendingDelete(null); void handleDelete(item); }} />
    </Collapsible>
  );
}
