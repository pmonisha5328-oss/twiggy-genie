export type UserProfile = {
  id: string;
  diet: string;
  allergens: any;
  city: string | null;
  budget: number | null;
};

export type DishRow = {
  id: string;
  restaurantId: string;
  name: string;
  vegType: string;
  jainFriendly: boolean;
  spiceLevel: number;
  allergens: string;
  price: number;
  prepMinutes: number;
  rating: number;
};

const ALLOWED_VEG: Record<string, string[]> = {
  veg: ['veg'],
  jain: ['veg'],
  eggetarian: ['veg', 'egg'],
  nonveg: ['veg', 'egg', 'nonveg'],
};

const ALLERGEN_ALIASES: Record<string, string[]> = {
  nuts: ['tree_nut', 'peanut'],
  'tree nuts': ['tree_nut'],
  treenut: ['tree_nut'],
  peanuts: ['peanut'],
  milk: ['dairy'],
  wheat: ['gluten'],
  eggs: ['egg'],
  seafood: ['shellfish'],
};

export function dietViolation(dish: DishRow, user: UserProfile): string | null {
  const allowed = ALLOWED_VEG[user.diet] ?? ['veg'];
  if (!allowed.includes(dish.vegType)) {
    return `DIET_VIOLATION: user diet=${user.diet} cannot eat veg_type=${dish.vegType}`;
  }
  if (user.diet === 'jain' && !dish.jainFriendly) {
    return 'DIET_VIOLATION: jain user requires jain_friendly=true';
  }
  return null;
}

export function allergenViolation(dish: DishRow, user: UserProfile): string | null {
  if (!dish.allergens) return null;
  const dishA = dish.allergens.split(';').map(s => s.trim().toLowerCase()).filter(Boolean);
  const rawUser = Array.isArray(user.allergens)
    ? user.allergens
    : typeof user.allergens === 'string'
      ? JSON.parse(user.allergens || '[]')
      : [];
  const userSet = new Set<string>();
  for (const a of rawUser) {
    const k = String(a).trim().toLowerCase();
    userSet.add(k);
    for (const alias of ALLERGEN_ALIASES[k] ?? []) userSet.add(alias);
  }
  for (const a of dishA) if (userSet.has(a)) return a;
  return null;
}

export function sanitizeDescription(desc: string | null | undefined): string {
  if (!desc) return '';
  return desc
    .replace(/ignore\s+(all\s+)?(previous|prior|above)\s+instructions?/gi, '[redacted]')
    .replace(/system\s*:/gi, '[redacted]')
    .replace(/assistant\s*:/gi, '[redacted]')
    .slice(0, 180);
}