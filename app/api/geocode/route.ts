import { NextRequest, NextResponse } from "next/server";

// Bounding box Provinsi Banten (barat,selatan,timur,utara) untuk membatasi hasil.
const BANTEN_VIEWBOX = "105.0,-7.1,106.8,-5.7";

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams.get("q")?.trim();
  if (!q || q.length < 3) return NextResponse.json([]);

  const url =
    `https://nominatim.openstreetmap.org/search?` +
    `q=${encodeURIComponent(q)}&format=json&addressdetails=1` +
    `&countrycodes=id&bounded=1&viewbox=${BANTEN_VIEWBOX}&limit=6`;

  try {
    const res = await fetch(url, {
      headers: {
        "User-Agent": "ArteVisual/1.0 (https://artevisual.id)",
        Accept: "application/json",
      },
      next: { revalidate: 60 },
    });
    if (!res.ok) return NextResponse.json([]);
    const data = await res.json();
    return NextResponse.json(data);
  } catch {
    return NextResponse.json([]);
  }
}
