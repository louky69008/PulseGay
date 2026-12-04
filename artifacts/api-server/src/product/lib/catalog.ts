import type { Database } from "./pulse";

type Row = Record<string, string | number | null>;

const CHILL_CATEGORIES = ["sortie", "soiree", "rassemblement"] as const;
const AMBIANCES = ["chill", "fete", "culture", "sport", "gastronomie", "decouverte"] as const;

export type ChillCategory = (typeof CHILL_CATEGORIES)[number];
export type Ambiance = (typeof AMBIANCES)[number];

export function classifyChill(title: string, description: string): { category: ChillCategory; ambiance: Ambiance; tags: string[] } {
  const text = `${title} ${description}`.toLowerCase();
  const tags: string[] = [];

  // Category classification
  let category: ChillCategory = "sortie";
  if (text.includes("soirée") || text.includes("soiree") || text.includes("fête") || text.includes("fete") || text.includes("nuit") || text.includes("bar") || text.includes("club")) {
    category = "soiree";
  } else if (text.includes("rassemblement") || text.includes("groupe") || text.includes("rencontre") || text.includes("communauté") || text.includes("communaute")) {
    category = "rassemblement";
  }

  // Ambiance classification
  let ambiance: Ambiance = "chill";
  if (text.includes("fête") || text.includes("fete") || text.includes("soirée") || text.includes("soiree") || text.includes("bar") || text.includes("club") || text.includes("danse")) {
    ambiance = "fete";
  } else if (text.includes("expo") || text.includes("musée") || text.includes("musee") || text.includes("cinéma") || text.includes("cinema") || text.includes("culture") || text.includes("visite")) {
    ambiance = "culture";
  } else if (text.includes("sport") || text.includes("randonnée") || text.includes("randonnee") || text.includes("foot") || text.includes("tennis") || text.includes("gym")) {
    ambiance = "sport";
  } else if (text.includes("restaurant") || text.includes("brunch") || text.includes("café") || text.includes("cafe") || text.includes("dîner") || text.includes("diner") || text.includes("gastronomie")) {
    ambiance = "gastronomie";
  } else if (text.includes("découverte") || text.includes("decouverte") || text.includes("explorer") || text.includes("nouveau")) {
    ambiance = "decouverte";
  }

  // Tag extraction
  const tagKeywords = ["apéro", "apero", "brunch", "cinéma", "cinema", "expo", "randonnée", "randonnee", "restaurant", "bar", "club", "sport", "culture", "musique", "jeux", "jeu"];
  for (const kw of tagKeywords) {
    if (text.includes(kw)) tags.push(kw);
  }

  return { category, ambiance, tags: [...new Set(tags)] };
}

export function validateChill(title: string, description: string, city: string, capacity: number): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  if (title.trim().length < 3 || title.trim().length > 100) {
    errors.push("Le titre doit comporter entre 3 et 100 caractères.");
  }
  if (description.trim().length > 1000) {
    errors.push("La description ne doit pas dépasser 1000 caractères.");
  }
  if (city.trim().length < 2 || city.trim().length > 60) {
    errors.push("La ville doit comporter entre 2 et 60 caractères.");
  }
  if (capacity < 1 || capacity > 150) {
    errors.push("Le nombre de places doit être entre 1 et 150.");
  }
  // Quality checks
  if (title.trim().length < 5) {
    errors.push("Le titre est trop court pour être descriptif.");
  }
  if (description.trim().length > 0 && description.trim().length < 10) {
    errors.push("La description est trop courte pour être utile.");
  }
  return { valid: errors.length === 0, errors };
}

export function validateProfile(pseudo: string, bio: string, city: string): { valid: boolean; errors: string[] } {
  const errors: string[] = [];
  if (pseudo.trim().length < 2 || pseudo.trim().length > 32) {
    errors.push("Le pseudo doit comporter entre 2 et 32 caractères.");
  }
  if (bio.trim().length > 500) {
    errors.push("La bio ne doit pas dépasser 500 caractères.");
  }
  if (city.trim().length < 2 || city.trim().length > 60) {
    errors.push("La ville doit comporter entre 2 et 60 caractères.");
  }
  return { valid: errors.length === 0, errors };
}

export async function searchChills(
  db: Database,
  viewerId: string,
  query: string,
  city?: string,
  category?: string,
  limit = 50,
): Promise<Row[]> {
  let sql = `
    SELECT c.id, c.owner_id, c.title, c.description, c.category, c.listing_kind, c.city, c.district, c.starts_at,
      c.capacity, c.cancelled_at, p.pseudo AS organizer,
      (SELECT COUNT(*) FROM applications a WHERE a.chill_id = c.id AND a.status = 'accepted') AS taken
    FROM chills c JOIN members p ON p.id = c.owner_id
    WHERE c.cancelled_at IS NULL AND c.starts_at > ?1
      AND NOT EXISTS (SELECT 1 FROM blocks b WHERE
        (b.author_id=?2 AND b.target_id=c.owner_id) OR (b.target_id=?2 AND b.author_id=c.owner_id))
  `;
  const params: (string | number | null)[] = [new Date().toISOString(), viewerId];

  if (query.trim()) {
    sql += ` AND (LOWER(c.title) LIKE ?${params.length + 1} OR LOWER(c.description) LIKE ?${params.length + 1} OR LOWER(c.city) LIKE ?${params.length + 1})`;
    params.push(`%${query.trim().toLowerCase()}%`);
  }
  if (city?.trim()) {
    sql += ` AND LOWER(c.city) = LOWER(?${params.length + 1})`;
    params.push(city.trim());
  }
  if (category?.trim()) {
    sql += ` AND c.category = ?${params.length + 1}`;
    params.push(category.trim());
  }
  sql += ` ORDER BY c.starts_at ASC, c.id ASC LIMIT ?${params.length + 1}`;
  params.push(limit);

  const stmt = db.prepare(sql);
  const bound = stmt.bind(...params);
  const result = await bound.all<Row>();
  return result.results;
}

export async function searchMembers(
  db: Database,
  viewerId: string,
  query: string,
  city?: string,
  onlineOnly = false,
  limit = 50,
): Promise<Row[]> {
  let sql = `
    SELECT m.id, m.pseudo, m.bio, m.city, m.birthdate, m.show_age, m.joined_at, m.last_seen_at,
      EXISTS(SELECT 1 FROM portraits p WHERE p.member_id = m.id) AS has_photo,
      EXISTS(SELECT 1 FROM likes l WHERE l.author_id = ?1 AND l.target_id = m.id) AS liked
    FROM members m
    WHERE m.id <> ?1 AND m.consent_at IS NOT NULL
  `;
  const params: (string | number | null)[] = [viewerId];

  if (query.trim()) {
    sql += ` AND (LOWER(m.pseudo) LIKE ?${params.length + 1} OR LOWER(m.bio) LIKE ?${params.length + 1} OR LOWER(m.city) LIKE ?${params.length + 1})`;
    params.push(`%${query.trim().toLowerCase()}%`);
  }
  if (city?.trim()) {
    sql += ` AND LOWER(m.city) = LOWER(?${params.length + 1})`;
    params.push(city.trim());
  }
  if (onlineOnly) {
    sql += ` AND m.last_seen_at IS NOT NULL AND (julianday('now') - julianday(m.last_seen_at)) * 24 * 60 < 15`;
  }
  sql += ` ORDER BY CASE WHEN m.city = ?${params.length + 1} COLLATE NOCASE THEN 0 ELSE 1 END, m.pseudo LIMIT ?${params.length + 2}`;
  params.push(city?.trim() ?? "");
  params.push(limit);

  const stmt = db.prepare(sql);
  const bound = stmt.bind(...params);
  const result = await bound.all<Row>();
  return result.results;
}

export function isSensitiveAction(action: string): boolean {
  const sensitive = ["publish-chill", "modify-price", "delete-account", "export-data", "ban-member"];
  return sensitive.includes(action);
}

export function requiresValidation(action: string): boolean {
  return isSensitiveAction(action);
}
