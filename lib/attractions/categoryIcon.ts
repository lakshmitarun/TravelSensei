import {
  BedDouble,
  Building2,
  Church,
  Landmark,
  MapPin,
  Palette,
  ShoppingBag,
  Ticket,
  TreePine,
  Trees,
  Utensils,
  Waves,
  type LucideIcon,
} from "lucide-react";

export interface CategoryIconResult {
  Icon: LucideIcon;
  name: string;
}

/**
 * Maps attraction/place source types and API categories/subcategories
 * to consistent Lucide React SVG icons.
 */
export function getCategoryLucideIcon(
  categories: string[] = [],
  sourceType?: "attraction" | "restaurant" | "event"
): CategoryIconResult {
  if (sourceType === "restaurant") {
    return { Icon: Utensils, name: "Utensils" };
  }
  if (sourceType === "event") {
    return { Icon: Ticket, name: "Ticket" };
  }

  const catStr = categories.join(" ").toLowerCase();

  // Religious sites (check before generic building/historic)
  if (
    catStr.includes("religion") ||
    catStr.includes("religious") ||
    catStr.includes("worship") ||
    catStr.includes("church") ||
    catStr.includes("temple") ||
    catStr.includes("mosque") ||
    catStr.includes("cathedral") ||
    catStr.includes("shrine") ||
    catStr.includes("monastery") ||
    catStr.includes("pagoda") ||
    catStr.includes("synagogue")
  ) {
    return { Icon: Church, name: "Church" };
  }

  // Museums & History
  if (catStr.includes("museum")) {
    return { Icon: Landmark, name: "Landmark" };
  }

  if (
    catStr.includes("history") ||
    catStr.includes("historic") ||
    catStr.includes("heritage") ||
    catStr.includes("monument") ||
    catStr.includes("memorial") ||
    catStr.includes("castle") ||
    catStr.includes("fort") ||
    catStr.includes("ruin") ||
    catStr.includes("archaeolog") ||
    catStr.includes("palace") ||
    catStr.includes("tomb") ||
    catStr.includes("unesco") ||
    catStr.includes("ancient")
  ) {
    return { Icon: Landmark, name: "Landmark" };
  }

  // Food / Restaurant
  if (
    catStr.includes("catering") ||
    catStr.includes("restaurant") ||
    catStr.includes("food") ||
    catStr.includes("cafe") ||
    catStr.includes("café") ||
    catStr.includes("dining") ||
    catStr.includes("bakery") ||
    catStr.includes("bistro") ||
    catStr.includes("bar") ||
    catStr.includes("culinary") ||
    catStr.includes("eatery")
  ) {
    return { Icon: Utensils, name: "Utensils" };
  }

  // Beach / Coastal
  if (
    catStr.includes("beach") ||
    catStr.includes("coast") ||
    catStr.includes("shore") ||
    catStr.includes("bay")
  ) {
    return { Icon: Waves, name: "Waves" };
  }

  // Park / Garden
  if (
    catStr.includes("park") ||
    catStr.includes("garden") ||
    catStr.includes("botanical")
  ) {
    return { Icon: TreePine, name: "TreePine" };
  }

  // Nature / Natural
  if (
    catStr.includes("natural") ||
    catStr.includes("nature") ||
    catStr.includes("forest") ||
    catStr.includes("mountain") ||
    catStr.includes("waterfall") ||
    catStr.includes("lake") ||
    catStr.includes("river") ||
    catStr.includes("wildlife") ||
    catStr.includes("reserve") ||
    catStr.includes("canyon") ||
    catStr.includes("valley")
  ) {
    return { Icon: Trees, name: "Trees" };
  }

  // Culture / Arts
  if (
    catStr.includes("culture") ||
    catStr.includes("cultural") ||
    catStr.includes("art") ||
    catStr.includes("gallery") ||
    catStr.includes("craft") ||
    catStr.includes("folklore")
  ) {
    return { Icon: Palette, name: "Palette" };
  }

  // Shopping
  if (
    catStr.includes("shopping") ||
    catStr.includes("shop") ||
    catStr.includes("mall") ||
    catStr.includes("market") ||
    catStr.includes("bazaar") ||
    catStr.includes("commercial")
  ) {
    return { Icon: ShoppingBag, name: "ShoppingBag" };
  }

  // Hotel / Accommodation
  if (
    catStr.includes("hotel") ||
    catStr.includes("accommodation") ||
    catStr.includes("lodging") ||
    catStr.includes("resort") ||
    catStr.includes("hostel") ||
    catStr.includes("motel") ||
    catStr.includes("guest_house")
  ) {
    return { Icon: BedDouble, name: "BedDouble" };
  }

  // Entertainment
  if (
    catStr.includes("entertainment") ||
    catStr.includes("theatre") ||
    catStr.includes("theater") ||
    catStr.includes("cinema") ||
    catStr.includes("amusement") ||
    catStr.includes("zoo") ||
    catStr.includes("aquarium") ||
    catStr.includes("concert") ||
    catStr.includes("festival") ||
    catStr.includes("nightclub")
  ) {
    return { Icon: Ticket, name: "Ticket" };
  }

  // Building / Architecture
  if (
    catStr.includes("building") ||
    catStr.includes("architecture") ||
    catStr.includes("tower") ||
    catStr.includes("bridge")
  ) {
    return { Icon: Building2, name: "Building2" };
  }

  // Unknown category fallback
  return { Icon: MapPin, name: "MapPin" };
}
