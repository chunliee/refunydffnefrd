// app/page.tsx
import StatPieChart from "@/components/dashboard/PieChart";
import TrendRefundValues from "@/components/dashboard/Refund";
import SlaPieChart from "@/components/dashboard/Slapiechart";
import ExportPanel from "@/components/dashboard/ExportPanes";
import HealthBar from "@/components/dashboard/HealthBar";
import HealthBarGate from "@/components/dashboard/HealthBarGate";
import FlStatsCard from "@/components/dashboard/FlStatsCard";
import CheckFlightPanel from "@/components/CheckFlightPanel";

export default function Home() {
  return (
    <div className="min-h-screen bg-gray-50 px-2 py-2 lg:px-10">
      <div className="space-y-6">
        {/* Health Bar — tipis di atas chart */}
        <HealthBarGate />

        {/* Baris atas: FlStatsCard (kiri) + StatPieChart (kanan) */}
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
          <FlStatsCard />
          <StatPieChart />
        </div>

        {/* Baris bawah: chart + export */}
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
          <SlaPieChart />
          <TrendRefundValues />
        </div>

        {/* Export + Check Flight — sebaris di layar besar */}
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
          <ExportPanel />
          <CheckFlightPanel />
        </div>
      </div>
    </div>
  );
}
