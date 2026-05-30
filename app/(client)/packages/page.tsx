"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { Check } from "lucide-react";

import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/page-header";
import { formatRupiah } from "@/lib/format";
import type { Package } from "@/types";

export default function PackagesPage() {
  const supabase = createClient();
  const [packages, setPackages] = useState<Package[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    supabase
      .from("packages")
      .select("*")
      .eq("is_active", true)
      .order("price", { ascending: true })
      .then(({ data }) => {
        setPackages((data as Package[]) ?? []);
        setLoading(false);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div>
      <PageHeader
        title="Paket Layanan"
        description="Pilih paket dokumentasi yang sesuai kebutuhan acaramu"
      />
      <div className="mx-auto max-w-5xl p-6">
        {loading ? (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-96 w-full rounded-xl" />
            ))}
          </div>
        ) : packages.length === 0 ? (
          <p className="py-16 text-center text-sm text-muted-foreground">
            Belum ada paket tersedia.
          </p>
        ) : (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {packages.map((pkg) => {
              const features = Array.isArray(pkg.features) ? pkg.features : [];
              return (
                <Card key={pkg.id} className="overflow-hidden pt-0">
                  <div className="relative aspect-[4/3] w-full bg-muted">
                    {pkg.image_url && (
                      <Image
                        src={pkg.image_url}
                        alt={pkg.name}
                        fill
                        sizes="(max-width: 768px) 100vw, 33vw"
                        className="object-cover"
                      />
                    )}
                    {pkg.badge && (
                      <Badge className="absolute left-3 top-3">{pkg.badge}</Badge>
                    )}
                  </div>
                  <CardContent className="flex flex-1 flex-col gap-3">
                    <div>
                      <h3 className="font-bold">{pkg.name}</h3>
                      {pkg.description && (
                        <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">
                          {pkg.description}
                        </p>
                      )}
                    </div>

                    {features.length > 0 && (
                      <ul className="space-y-1.5">
                        {features.map((f, i) => (
                          <li
                            key={i}
                            className="flex items-start gap-2 text-sm"
                          >
                            <Check className="mt-0.5 size-4 shrink-0 text-primary" />
                            <span>{f}</span>
                          </li>
                        ))}
                      </ul>
                    )}

                    <div className="mt-auto pt-2">
                      <div className="flex items-baseline gap-2">
                        <span className="text-lg font-black text-primary">
                          {formatRupiah(pkg.price)}
                        </span>
                        {pkg.original_price != null &&
                          pkg.original_price > pkg.price && (
                            <span className="text-sm text-muted-foreground line-through">
                              {formatRupiah(pkg.original_price)}
                            </span>
                          )}
                      </div>
                      <Button asChild className="mt-3 w-full">
                        <Link href={`/booking?packageId=${pkg.id}`}>
                          Pilih Paket
                        </Link>
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
