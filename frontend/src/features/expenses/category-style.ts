import { CarFront, HeartPulse, House, MoreHorizontal, ShoppingBag, Utensils, WalletCards, Zap, type LucideIcon } from "lucide-react";

const categoryIcons: Record<string, { icon: LucideIcon; className: string }> = {
  home: { icon: House, className: "category-icon--home" },
  food: { icon: Utensils, className: "category-icon--food" },
  shopping: { icon: ShoppingBag, className: "category-icon--shopping" },
  transport: { icon: CarFront, className: "category-icon--transport" },
  bills: { icon: Zap, className: "category-icon--bills" },
  health: { icon: HeartPulse, className: "category-icon--health" },
  subscriptions: { icon: WalletCards, className: "category-icon--subscriptions" },
};

export function getCategoryStyle(category: string) {
  return categoryIcons[category.toLowerCase()] ?? { icon: MoreHorizontal, className: "category-icon--other" };
}
