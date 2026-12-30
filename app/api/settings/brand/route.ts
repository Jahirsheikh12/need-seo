import { NextRequest, NextResponse } from "next/server";
import { logoKey, logoTypeOf, MAX_LOGO_BYTES } from "@/lib/brand";
import { files } from "@/lib/files";
import { PLAN_LIMITS } from "@/lib/plans";
import { refuse, requireUser } from "@/lib/signed-in-route";
import { getOrCreateUser, updateUserBrand } from "@/lib/store";

/** Saves the name, colour and logo shown on reports. Sending no logo keeps the current one. */
export async function POST(request: NextRequest) {
  const userId = await requireUser(request, "/api/settings/brand");
  if (userId instanceof NextResponse) return userId;
  const user = await getOrCreateUser(userId);
  if (!PLAN_LIMITS[user.plan].paidExtras) return refuse("Your own brand on reports needs a paid plan.", 403);
  if (Number(request.headers.get("content-length") ?? 0) > MAX_LOGO_BYTES + 10_000) return refuse("The logo is too big. Use a file under 300 KB.", 413);

  const form = await request.formData().catch(() => undefined);
  if (!form) return refuse("Nothing was sent.", 400);
  const name = String(form.get("name") ?? "").trim().slice(0, 80);
  const color = String(form.get("color") ?? "");
  if (color && !/^#[0-9a-f]{6}$/i.test(color)) return refuse("The colour must look like #1a4be0.", 400);

  let logoType = form.get("removeLogo") ? undefined : user.brand.logoType;
  const logo = form.get("logo");
  if (logo instanceof File && logo.size) {
    if (logo.size > MAX_LOGO_BYTES) return refuse("The logo is too big. Use a file under 300 KB.", 413);
    const bytes = new Uint8Array(await logo.arrayBuffer());
    logoType = logoTypeOf(bytes);
    if (!logoType) return refuse("Use a PNG or JPEG logo.", 400);
    await files().put(logoKey(userId), bytes);
  }

  const { brand } = await updateUserBrand(userId, { name: name || undefined, color: color || undefined, logoType });
  return NextResponse.json({ brand });
}
