"use client";

import dynamic from "next/dynamic";
import { SkeletonBlock } from "@/components/ui/StatesAndBanners";
import type { KrakatauMapProps } from "./KrakatauMapClient";

const KrakatauMapClient = dynamic(() => import("./KrakatauMapClient"), {
  ssr: false,
  loading: () => <SkeletonBlock className="h-full min-h-[380px] w-full rounded-[16px]" />,
});

export function KrakatauMap(props: KrakatauMapProps) {
  return <KrakatauMapClient {...props} />;
}
