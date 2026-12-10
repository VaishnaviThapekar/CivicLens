"use client";

import { useEffect, useState } from "react";
import MapVisualizer from "@/components/MapVisualizer";
import { Flame, TrendingUp, Sparkles } from "lucide-react";
import { fetchStats, fetchClusters, fetchComplaints } from "@/lib/api";

function projectPinCoordinates(complaints: any[]) {
  if (!complaints || complaints.length === 0) return [];
  const lats = complaints.map((c) => c.location?.lat ?? 19.9975);
  const lngs = complaints.map((c) => c.location?.lng ?? 73.7898);
  const minLat = Math.min(...lats);
  const maxLat = Math.max(...lats);
  const minLng = Math.min(...lngs);
  const maxLng = Math.max(...lngs);

  return complaints.map((c, idx) => {
    const lat = c.location?.lat ?? 19.9975;
    const lng = c.location?.lng ?? 73.7898;
    const x = maxLng === minLng ? 35 + ((idx * 17) % 45) : 20 + ((lng - minLng) / (maxLng - minLng)) * 60;
    const y = maxLat === minLat ? 30 + ((idx * 19) % 45) : 75 - ((lat - minLat) / (maxLat - minLat)) * 50;
    const priorityStr = String(c.priority || "");
    const severity = priorityStr.includes("P1") ? "Critical" : priorityStr.includes("P2") ? "High" : "Medium";

    return {
      id: c.id,
      tracking_number: c.tracking_number,
      title: c.title,
      category: c.category || "Civic Infrastructure",
      subcategory: c.structured_understanding?.subcategory || "Incident",
      severity,
      priority_score: severity === "Critical" ? 94 : severity === "High" ? 78 : 62,
      status: c.status || "Submitted",
      lat,
      lng,
      ward: c.location?.ward || "Ward 63",
      road: c.location?.road_name || c.location?.address || c.title,
      landmark: c.location?.nearest_landmark || c.location?.city || "Nashik",
      email: "dispatch@civiclens.org",
      phone: "+91 1800-22-CIVIC",
      supporting_count: 1,
      ai_confidence: Math.round((c.ai_detection?.confidence || c.structured_understanding?.confidence || 0.9) * 100),
      area_m2: c.ai_detection?.estimated_area_m2 || 1.8,
      created_at: c.created_at || "Recent",
      root_cause: c.priority_reason || "Automated spatial clustering assessment",
      image_url: c.image_url || "https://images.unsplash.com/photo-1515162816999-a0c47dc192f7?w=600&auto=format&fit=crop",
      x: Number(x.toFixed(1)),
      y: Number(y.toFixed(1)),
    };
  });
}

export default function CityMapPage() {
  const [selectedIssueDetail, setSelectedIssueDetail] = useState<any | null>(null);
  const [stats, setStats] = useState<any>(null);
  const [clusters, setClusters] = useState<any[]>([]);
  const [livePins, setLivePins] = useState<any[]>([]);

  useEffect(() => {
    async function loadLiveMapData() {
      const [statsRes, clustersRes, complaintsRes] = await Promise.allSettled([
        fetchStats(),
        fetchClusters(),
        fetchComplaints(),
      ]);

      if (statsRes.status === "fulfilled") setStats(statsRes.value);
      if (clustersRes.status === "fulfilled" && Array.isArray(clustersRes.value)) {
        setClusters(clustersRes.value);
      }
      if (complaintsRes.status === "fulfilled" && Array.isArray(complaintsRes.value)) {
        setLivePins(projectPinCoordinates(complaintsRes.value));
      }
    }
    loadLiveMapData();
  }, []);

  const totalReports = stats?.total_reports ?? 0;
  const verifiedResolved = stats?.verified_resolved ?? 0;
  const resolutionRate = totalReports > 0 ? Math.round((verifiedResolved / totalReports) * 100) : 0;
  const activeHotspotsCount = clusters.length > 0 ? clusters.length : livePins.length;

  return (
    <div className="space-y-8 pb-16 animate-fade-in">
      {/* Header Title */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="text-xs font-black text-[#287C73] uppercase tracking-wider bg-[#287C73]/10 px-3.5 py-1 rounded-full border border-[#287C73]/20">
            Live City GIS Spatial Intelligence
          </span>
          <h1 className="text-3xl font-black text-[#102C2B] mt-2">Interactive City Map &amp; Hotspots</h1>
          <p className="text-xs text-[#4B6363] font-medium mt-1">
            Real-time PostGIS spatial mapping of active issues, resolved fixes, civic hotspots, and emerging infrastructure risks.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="bg-white border border-[#E7E9E4] px-3 py-2 rounded-2xl text-center shadow-sm">
            <span className="block text-[10px] text-[#4B6363] font-bold">Active Hotspots</span>
            <span className="text-sm font-black text-[#D94F4F]">
              {activeHotspotsCount} {activeHotspotsCount === 1 ? "Cluster" : "Hotspots"}
            </span>
          </div>

          <div className="bg-white border border-[#E7E9E4] px-3 py-2 rounded-2xl text-center shadow-sm">
            <span className="block text-[10px] text-[#4B6363] font-bold">Resolution Rate</span>
            <span className="text-sm font-black text-[#287C73]">
              {totalReports > 0 ? `${resolutionRate}% AI Verified` : `${totalReports} Tracked`}
            </span>
          </div>
        </div>
      </div>

      {/* Main Interactive Map Component */}
      <MapVisualizer
        showHeatmapToggle={true}
        pins={livePins}
        onSelectIssue={(issue) => setSelectedIssueDetail(issue)}
      />

      {selectedIssueDetail && (
        <div className="bg-white border border-[#287C73]/30 rounded-2xl px-5 py-3 text-xs flex flex-wrap items-center justify-between gap-2 shadow-sm">
          <span className="font-bold text-[#102C2B]">
            Selected Pin: <strong className="text-[#287C73]">{selectedIssueDetail.tracking_number || selectedIssueDetail.id}</strong> — {selectedIssueDetail.title}
          </span>
          <span className="text-[#4B6363] font-semibold">
            {selectedIssueDetail.ward} • Status: {selectedIssueDetail.status}
          </span>
        </div>
      )}

      {/* Civic Hotspots & Emerging Risk Clusters */}
      {clusters.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-4">
          {clusters.slice(0, 3).map((cluster, idx) => (
            <div key={cluster.cluster_id || idx} className="bg-white border border-[#E7E9E4] rounded-3xl p-6 space-y-3 shadow-sm">
              <div className="flex items-center justify-between">
                <div className={`w-10 h-10 rounded-2xl flex items-center justify-center font-bold ${
                  idx === 0 ? "bg-[#D94F4F]/10 text-[#D94F4F]" : idx === 1 ? "bg-[#F3B83F]/10 text-[#F3B83F]" : "bg-[#287C73]/10 text-[#287C73]"
                }`}>
                  {idx === 0 ? <Flame className="w-5 h-5" /> : idx === 1 ? <TrendingUp className="w-5 h-5" /> : <Sparkles className="w-5 h-5" />}
                </div>
                <span className={`text-[10px] font-black uppercase tracking-wider px-2.5 py-1 rounded-full ${
                  idx === 0 ? "bg-red-100 text-red-700" : idx === 1 ? "bg-amber-100 text-amber-700" : "bg-[#287C73]/10 text-[#287C73]"
                }`}>
                  {cluster.priority || `Hotspot #${idx + 1}`}
                </span>
              </div>
              <h3 className="text-base font-extrabold text-[#102C2B]">
                {cluster.ward || "Central Ward"} — {cluster.category}
              </h3>
              <p className="text-xs text-[#4B6363] font-medium">
                {cluster.root_cause_hypothesis || cluster.issue_summary}
              </p>
              <div className="pt-2 border-t border-[#E7E9E4] flex justify-between text-xs font-bold">
                <span className="text-[#4B6363]">Supporting Reports:</span>
                <span className="text-[#287C73]">{cluster.reports_count || cluster.complaint_ids?.length || 1} Citizens</span>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="bg-white border border-[#E7E9E4] rounded-3xl p-6 text-center text-xs text-[#4B6363] font-semibold shadow-sm">
          Spatial cluster feed synced with backend — submit multiple nearby reports to generate live DBSCAN hotspot cards.
        </div>
      )}
    </div>
  );
}
