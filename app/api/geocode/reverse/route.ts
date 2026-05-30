import { NextRequest, NextResponse } from "next/server";

export async function GET(req: NextRequest) {
  const lat = req.nextUrl.searchParams.get("lat");
  const lon = req.nextUrl.searchParams.get("lon");
  if (!lat || !lon) {
    return NextResponse.json({ error: "lat & lon wajib diisi" }, { status: 400 });
  }

  const url =
    `https://nominatim.openstreetmap.org/reverse?` +
    `lat=${lat}&lon=${lon}&format=json&addressdetails=1`;

  try {
    const res = await fetch(url, {
      headers: {
        "User-Agent": "ArteVisual/1.0 (https://artevisual.id)",
        Accept: "application/json",
      },
      next: { revalidate: 60 },
    });
    if (!res.ok) return NextResponse.json({ display_name: null });
    const data = await res.json();
    return NextResponse.json(data);
  } catch {
    return NextResponse.json({ display_name: null });
  }
}
