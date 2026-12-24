import React from "react";
import { motion } from "framer-motion";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { 
  Star, 
  TrendingUp, 
  Award, 
  Clock, 
  ShieldCheck, 
  Users, 
  Zap,
  ThumbsUp,
  Flame,
  Crown
} from "lucide-react";
import { cn } from "@/lib/utils";

const PRIMARY_TONE = "bg-primary/10 text-primary";
const WARNING_TONE = "bg-warning/10 text-warning";
const PRIMARY_TEXT = "text-primary";
const SUCCESS_TEXT = "text-success";

// Product popularity badge
interface PopularityBadgeProps {
  views?: number;
  sales?: number;
  variant?: "views" | "sales" | "trending" | "bestseller";
  className?: string;
}

export function PopularityBadge({ 
  views, 
  sales, 
  variant = "views",
  className 
}: PopularityBadgeProps) {
  const config = {
    views: {
      icon: Users,
      label: `${views?.toLocaleString("pt-BR")} visualizações`,
      color: PRIMARY_TONE
    },
    sales: {
      icon: TrendingUp,
      label: `${sales?.toLocaleString("pt-BR")} vendidos`,
      color: "bg-success/10 text-success"
    },
    trending: {
      icon: Flame,
      label: "Em alta",
      color: PRIMARY_TONE
    },
    bestseller: {
      icon: Crown,
      label: "Mais vendido",
      color: WARNING_TONE
    }
  };

  const { icon: Icon, label, color } = config[variant];

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.8 }}
      animate={{ opacity: 1, scale: 1 }}
      className={cn(
        "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full",
        "text-xs font-medium",
        color,
        className
      )}
    >
      <Icon className="w-3.5 h-3.5" />
      <span>{label}</span>
    </motion.div>
  );
}

// Trust badges
type TrustBadgeType = "verified" | "fast" | "quality" | "secure" | "popular" | "new" | "sale" | "bestseller" | "freeShipping";

// Highlighted badges get colored backgrounds; others stay text-only
const HIGHLIGHTED_BADGES: Set<TrustBadgeType> = new Set(["new", "sale", "bestseller", "freeShipping"]);

interface TrustBadgeProps {
  type: TrustBadgeType;
  tooltip?: string;
  className?: string;
}

const trustBadges: Record<TrustBadgeType, { icon: React.ElementType; label: string; color: string; bg: string }> = {
  verified: {
    icon: ShieldCheck,
    label: "Fornecedor verificado",
    color: PRIMARY_TEXT,
    bg: PRIMARY_TONE,
  },
  fast: {
    icon: Zap,
    label: "Entrega rápida",
    color: "text-warning",
    bg: WARNING_TONE,
  },
  quality: {
    icon: Award,
    label: "Alta qualidade",
    color: PRIMARY_TEXT,
    bg: PRIMARY_TONE,
  },
  secure: {
    icon: ShieldCheck,
    label: "Compra segura",
    color: SUCCESS_TEXT,
    bg: "bg-success/10 text-success",
  },
  popular: {
    icon: ThumbsUp,
    label: "Escolha popular",
    color: PRIMARY_TEXT,
    bg: PRIMARY_TONE,
  },
  new: {
    icon: Zap,
    label: "Novidade",
    color: SUCCESS_TEXT,
    bg: "bg-success/20 text-success border border-success/30",
  },
  sale: {
    icon: Flame,
    label: "Promoção",
    color: PRIMARY_TEXT,
    bg: "bg-primary/20 text-primary border border-primary/30",
  },
  bestseller: {
    icon: Crown,
    label: "Mais vendido",
    color: "text-warning",
    bg: "bg-warning/20 text-warning border border-warning/30",
  },
  freeShipping: {
    icon: TrendingUp,
    label: "Frete grátis",
    color: SUCCESS_TEXT,
    bg: "bg-success/20 text-success border border-success/30",
  },
};

export const TrustBadge = React.forwardRef<HTMLDivElement, TrustBadgeProps>(
  function TrustBadge({ type, tooltip, className }, ref) {
    const { icon: Icon, label, color, bg } = trustBadges[type];
    const isHighlighted = HIGHLIGHTED_BADGES.has(type);

    const content = (
      <div ref={!tooltip ? ref : undefined} className={cn(
        "flex items-center gap-1.5 cursor-default transition-all duration-300",
        isHighlighted && "animate-scale-in",
        isHighlighted
          ? cn("px-2.5 py-1 rounded-full text-xs font-semibold shadow-sm hover:shadow-md hover:scale-105 hover:brightness-110", bg)
          : "text-sm text-muted-foreground hover:text-foreground",
        className
      )}>
        <Icon className={cn("w-3.5 h-3.5 shrink-0", !isHighlighted && color)} />
        <span>{label}</span>
      </div>
    );

    if (!tooltip) return content;

    return (
      <Tooltip>
        <TooltipTrigger asChild>
          <div ref={ref} className="inline-flex">
            {content}
          </div>
        </TooltipTrigger>
        <TooltipContent side="bottom" className="text-xs max-w-[200px]">
          {tooltip}
        </TooltipContent>
      </Tooltip>
    );
  }
);

// Trust badges row
export const TrustBadgesRow = React.forwardRef<HTMLDivElement, { className?: string }>(
  function TrustBadgesRow({ className }, ref) {
    return (
      <div ref={ref} className={cn("flex flex-wrap gap-4", className)}>
        <TrustBadge type="verified" />
        <TrustBadge type="fast" />
        <TrustBadge type="quality" />
      </div>
    );
  }
);

/** Dados de confiança obtidos de uma fonte auditável. */
export interface SupplierTrustData {
  isVerified: boolean;
  deliveryDays: number | null;
  avgRating: number | null;
}

/** Product flags for badge display */
export interface ProductBadgeFlags {
  newArrival?: boolean;
  onSale?: boolean;
  /** `is_bestseller` do catálogo, já descontada a validade. NÃO use `is_featured` aqui: destaque é posição no catálogo, não venda. */
  bestseller?: boolean;
  freeShipping?: boolean;
  minQuantity?: number;
}

/** Dynamic trust badges that show/hide based on supplier + product data */
interface DynamicTrustBadgesProps {
  trust: SupplierTrustData;
  productFlags?: ProductBadgeFlags;
  className?: string;
}

function appendProductFlagBadges(badges: React.ReactNode[], productFlags?: ProductBadgeFlags) {
  if (productFlags?.newArrival) {
    badges.push(<TrustBadge key="new" type="new" tooltip="Produto adicionado recentemente ao catálogo" />);
  }
  if (productFlags?.onSale) {
    badges.push(<TrustBadge key="sale" type="sale" tooltip="Este produto está com preço promocional" />);
  }
  if (productFlags?.bestseller) {
    badges.push(<TrustBadge key="bestseller" type="bestseller" tooltip="Um dos produtos mais vendidos do catálogo" />);
  }
  appendShippingBadge(badges, productFlags);
}

function appendShippingBadge(badges: React.ReactNode[], productFlags?: ProductBadgeFlags) {
  const qualifiesForFreeShipping = productFlags?.freeShipping === true
    || (productFlags?.minQuantity ?? 0) >= 500;
  if (qualifiesForFreeShipping) {
    badges.push(<TrustBadge key="freeShipping" type="freeShipping" tooltip="Frete grátis para pedidos acima da quantidade mínima" />);
  }
}

function appendSupplierTrustBadges(badges: React.ReactNode[], trust: SupplierTrustData) {
  if (trust.isVerified) {
    badges.push(<TrustBadge key="verified" type="verified" tooltip="Fornecedor aprovado e com histórico de qualidade comprovada" />);
  }
  if (trust.deliveryDays !== null && trust.deliveryDays <= 5) {
    badges.push(<TrustBadge key="fast" type="fast" tooltip={`Prazo de entrega: ${trust.deliveryDays} dia${trust.deliveryDays > 1 ? 's' : ''} úteis`} />);
  }
  if (trust.avgRating !== null && trust.avgRating >= 4.0) {
    badges.push(<TrustBadge key="quality" type="quality" tooltip={`Avaliação: ${trust.avgRating.toFixed(1)}/5.0 baseado em avaliações de compradores`} />);
  }
}

export function DynamicTrustBadges({ trust, productFlags, className }: DynamicTrustBadgesProps) {
  const badges: React.ReactNode[] = [];
  appendProductFlagBadges(badges, productFlags);
  appendSupplierTrustBadges(badges, trust);

  if (badges.length === 0) return null;

  return (
    <div className={cn("flex flex-wrap items-center gap-x-2 gap-y-1", className)}>
      {badges}
    </div>
  );
}
// Star rating display
interface StarRatingProps {
  rating: number; // 0-5
  totalReviews?: number;
  size?: "sm" | "md" | "lg";
  showCount?: boolean;
  className?: string;
}

const starSizes = {
  sm: "w-3 h-3",
  md: "w-4 h-4",
  lg: "w-5 h-5"
};

export function StarRating({ 
  rating, 
  totalReviews, 
  size = "md",
  showCount = true,
  className 
}: StarRatingProps) {
  const fullStars = Math.floor(rating);
  const hasHalfStar = rating % 1 >= 0.5;
  const emptyStars = 5 - fullStars - (hasHalfStar ? 1 : 0);

  return (
    <div className={cn("flex items-center gap-1.5", className)}>
      <div className="flex">
        {/* Full stars */}
        {Array.from({ length: fullStars }).map((_, i) => (
          <Star key={`full-${i}`} className={cn(starSizes[size], "fill-warning text-warning")} />
        ))}
        
        {/* Half star */}
        {hasHalfStar && (
          <div className="relative">
            <Star className={cn(starSizes[size], "text-muted-foreground/30")} />
            <div className="absolute inset-0 overflow-hidden w-1/2">
              <Star className={cn(starSizes[size], "fill-warning text-warning")} />
            </div>
          </div>
        )}
        
        {/* Empty stars */}
        {Array.from({ length: emptyStars }).map((_, i) => (
          <Star key={`empty-${i}`} className={cn(starSizes[size], "text-muted-foreground/30")} />
        ))}
      </div>
      
      {showCount && totalReviews !== undefined && (
        <span className="text-sm text-muted-foreground">
          ({totalReviews.toLocaleString("pt-BR")})
        </span>
      )}
    </div>
  );
}

// Recent activity indicator
interface RecentActivityProps {
  count: number;
  timeframe?: string;
  className?: string;
}

export function RecentActivity({ 
  count, 
  timeframe = "últimas 24h",
  className 
}: RecentActivityProps) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className={cn(
        "flex items-center gap-2 text-sm",
        className
      )}
    >
      <div className="relative">
        <Users className="w-4 h-4 text-muted-foreground" />
        <span className="absolute -top-1 -right-1 w-2 h-2 bg-success rounded-full animate-pulse" />
      </div>
      <span className="text-muted-foreground">
        <strong className="text-foreground">{count}</strong> pessoas viram nas {timeframe}
      </span>
    </motion.div>
  );
}

// Low stock urgency
interface LowStockAlertProps {
  quantity: number;
  threshold?: number;
  className?: string;
}

export function LowStockAlert({ 
  quantity, 
  threshold = 10,
  className 
}: LowStockAlertProps) {
  if (quantity > threshold) return null;

  return (
    <motion.div
      initial={{ opacity: 0, x: -10 }}
      animate={{ opacity: 1, x: 0 }}
      className={cn(
        "flex items-center gap-2 px-3 py-1.5 rounded-lg",
        WARNING_TONE,
        "text-sm font-medium",
        className
      )}
    >
      <Clock className="w-4 h-4" />
      <span>
        {quantity === 0 
          ? "Esgotado" 
          : `Restam apenas ${quantity} unidades`
        }
      </span>
    </motion.div>
  );
}

// Client testimonial card
interface TestimonialProps {
  quote: string;
  author: string;
  company?: string;
  rating?: number;
  className?: string;
}

export function Testimonial({ 
  quote, 
  author, 
  company, 
  rating = 5,
  className 
}: TestimonialProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      className={cn(
        "p-4 rounded-xl bg-muted/50 border border-border",
        className
      )}
    >
      <StarRating rating={rating} showCount={false} size="sm" className="mb-3" />
      <blockquote className="text-sm text-foreground italic mb-3">
        "{quote}"
      </blockquote>
      <div className="text-sm">
        <span className="font-medium text-foreground">{author}</span>
        {company && (
          <span className="text-muted-foreground"> • {company}</span>
        )}
      </div>
    </motion.div>
  );
}

// Conversion stats
interface ConversionStatsProps {
  ordersToday?: number;
  activeUsers?: number;
  satisfactionRate?: number;
  className?: string;
}

export function ConversionStats({
  ordersToday = 0,
  activeUsers = 0,
  satisfactionRate = 0,
  className
}: ConversionStatsProps) {
  return (
    <div className={cn(
      "flex flex-wrap gap-6 py-4 px-6 rounded-xl bg-muted/30",
      className
    )}>
      <div className="text-center">
        <div className="text-2xl font-bold text-foreground">{ordersToday}</div>
        <div className="text-xs text-muted-foreground">Pedidos hoje</div>
      </div>
      <div className="text-center">
        <div className="text-2xl font-bold text-foreground">{activeUsers}</div>
        <div className="text-xs text-muted-foreground">Usuários ativos</div>
      </div>
      <div className="text-center">
        <div className="text-2xl font-bold text-success">{satisfactionRate}%</div>
        <div className="text-xs text-muted-foreground">Satisfação</div>
      </div>
    </div>
  );
}
