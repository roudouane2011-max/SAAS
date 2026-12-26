// Wave 13B — vertical icon renderer, extracted verbatim from RetailPosSuiteView.tsx (ADR-048).
import { Utensils, Shirt, Cake, ShoppingBag, Wrench, Smartphone, BookOpen, Sparkles, Package, Store } from 'lucide-react';

export function renderVerticalIcon(id: string, className = 'w-4 h-4') {
  switch (id) {
    case 'restaurants':
      return <Utensils className={className} />;
    case 'clothing':
      return <Shirt className={className} />;
    case 'pastry':
      return <Cake className={className} />;
    case 'grocery':
      return <ShoppingBag className={className} />;
    case 'hardware':
      return <Wrench className={className} />;
    case 'electronics':
    case 'phones_repair':
      return <Smartphone className={className} />;
    case 'bookstores':
      return <BookOpen className={className} />;
    case 'cosmetics':
      return <Sparkles className={className} />;
    case 'wholesale':
    case 'furniture_decor':
      return <Package className={className} />;
    case 'auto_parts':
      return <Wrench className={className} />;
    case 'pharmacy':
      return <Sparkles className={className} />;
    default:
      return <Store className={className} />;
  }
}
