import { DashboardSkeleton, Skeleton } from "@/components/analytics/viz";

export default function Loading() {
  return <><Skeleton className="mb-6 h-10 w-64" /><DashboardSkeleton /></>;
}
