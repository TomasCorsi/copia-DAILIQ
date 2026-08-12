import { useQuery } from "@tanstack/react-query";
import { getMyCouple } from "@/lib/couples.functions";

export type CoupleSection = "calendar" | "finance" | "goals";

export function useCouple() {
  const q = useQuery({
    queryKey: ["my-couple"],
    queryFn: () => getMyCouple(),
    staleTime: 5 * 60_000,
  });
  const data = q.data;
  return {
    isLoading: q.isLoading,
    hasPartner: !!data?.couple,
    partner: data?.partner ?? null,
    me: data?.me ?? null,
    settings: data?.settings ?? { share_calendar: false, share_finance: false, share_goals: false },
    defaultFor(section: CoupleSection): boolean {
      if (!data?.couple) return false;
      const s = data.settings ?? { share_calendar: false, share_finance: false, share_goals: false };
      return section === "calendar" ? s.share_calendar : section === "finance" ? s.share_finance : s.share_goals;
    },
  };
}