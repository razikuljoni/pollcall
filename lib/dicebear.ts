/** DiceBear avatars — free, keyless, deterministic from the seed. No account, no upload. */

export const AVATAR_STYLE = "adventurer";

export function avatarUrl(seed: string): string {
  return `https://api.dicebear.com/9.x/${AVATAR_STYLE}/svg?seed=${encodeURIComponent(seed)}`;
}

/** Seeds offered in the avatar picker. */
export const AVATAR_SEEDS = [
  "Felix",
  "Aneka",
  "Milo",
  "Zoe",
  "Leo",
  "Ruby",
  "Max",
  "Ivy",
  "Oscar",
  "Luna",
  "Sam",
  "Priya",
] as const;
