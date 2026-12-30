import type { Brand } from "@/lib/contracts";
import { files } from "@/lib/files";
import { PLAN_LIMITS } from "@/lib/plans";
import { getOrCreateUser } from "@/lib/store";

export const MAX_LOGO_BYTES = 300_000;
export const logoKey = (userId: string) => `brands/${userId}`;

/** Trusts the file's first bytes, not its name. */
export function logoTypeOf(bytes: Uint8Array): Brand["logoType"] {
  if ([0x89, 0x50, 0x4e, 0x47].every((byte, i) => bytes[i] === byte)) return "image/png";
  if ([0xff, 0xd8, 0xff].every((byte, i) => bytes[i] === byte)) return "image/jpeg";
}

export type ReportBrand = { name?: string; color?: string; logo?: string };

/** The brand on a report's owner's paid plan, with the logo as a data address. */
export async function reportBrand(userId: string): Promise<ReportBrand | undefined> {
  const { plan, brand } = await getOrCreateUser(userId);
  if (!PLAN_LIMITS[plan].paidExtras || !(brand.name || brand.logoType)) return undefined;
  let logo: string | undefined;
  if (brand.logoType) {
    try {
      const file = await files().get(logoKey(userId));
      if (file) logo = `data:${brand.logoType};base64,${Buffer.from(await new Response(file.body).arrayBuffer()).toString("base64")}`;
    } catch (error) {
      // A report without its logo is better than no report
      console.error("Couldn't read a logo:", error);
    }
  }
  return { name: brand.name, color: brand.color, logo };
}
