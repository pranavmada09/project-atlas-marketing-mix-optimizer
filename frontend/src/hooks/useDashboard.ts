import { useQuery } from "@tanstack/react-query";
import { fetchDashboard } from "@/services/atlasApi";

export function useDashboard() {
  return useQuery({
    queryKey: ["dashboard"],
    queryFn: fetchDashboard,
    staleTime: 1000 * 60 * 5, // 5 minutes
  });
}