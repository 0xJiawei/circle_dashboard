"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { TimeRangeSelector, type TimeRange } from "@circle-monitor/ui";

export const RangeFilter = ({ value }: { value: TimeRange }) => {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const onChange = (next: TimeRange) => {
    const params = new URLSearchParams(searchParams.toString());
    params.set("range", next);
    router.push(`${pathname}?${params.toString()}`);
  };

  return <TimeRangeSelector value={value} onChange={onChange} />;
};
