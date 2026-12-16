import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { getBuildingProfile } from "@/lib/finance";
import { handleApiError } from "@/lib/api-helpers";

export async function GET() {
  try {
    const db = await getDb();
    const user = await getCurrentUser();
    const building = await getBuildingProfile(db);
    return NextResponse.json({
      user,
      building: user
        ? building
        : {
            name: building.name,
            street: building.street,
            streetNumber: building.streetNumber,
            city: building.city,
            logoDataUrl: building.logoDataUrl,
          },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
