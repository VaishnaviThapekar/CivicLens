"use client";

import { useState, useEffect } from "react";
import CivicCertificate from "@/components/CivicCertificate";
import { fetchStats, fetchWards, fetchCitizenImpact, fetchLeaderboard } from "@/lib/api";

export default function ImpactPage() {
  const [activeTab, setActiveTab] = useState<"overview" | "leaderboard" | "rewards" | "certificate">("overview");
  const [redeemedVoucher, setRedeemedVoucher] = useState<string | null>(null);
  const [userProfile, setUserProfile] = useState<any>(null);
  const [stats, setStats] = useState<any>(null);
  const [wardsCount, setWardsCount] = useState<number>(4);
  const [avgResolutionDays, setAvgResolutionDays] = useState<number>(2.4);
  const [impactData, setImpactData] = useState<any>(null);
  const [leaderboard, setLeaderboard] = useState<any[]>([]);

  useEffect(() => {
    let parsedUser: any = null;
    const storedUser = localStorage.getItem("civiclens_user");
    if (storedUser) {
      try {
        parsedUser = JSON.parse(storedUser);
        setUserProfile(parsedUser);
      } catch (err) {
        console.error("Invalid session JSON");
      }
    }

    async function loadLiveImpact() {
      const [statsRes, wardsRes, impactRes, lbRes] = await Promise.allSettled([
        fetchStats(),
        fetchWards(),
        fetchCitizenImpact(parsedUser?.email, parsedUser?.full_name),
        fetchLeaderboard(),
      ]);

      if (statsRes.status === "fulfilled") setStats(statsRes.value);
      if (wardsRes.status === "fulfilled" && Array.isArray(wardsRes.value) && wardsRes.value.length > 0) {
        setWardsCount(wardsRes.value.length);
        const activeAvg = wardsRes.value
          .map((w: any) => Number(w.avg_resolution_days || 0))
          .filter((d: number) => d > 0);
        if (activeAvg.length > 0) {
          setAvgResolutionDays(Number((activeAvg.reduce((a: number, b: number) => a + b, 0) / activeAvg.length).toFixed(1)));
        }
      }
      if (impactRes.status === "fulfilled") setImpactData(impactRes.value);
      if (lbRes.status === "fulfilled" && Array.isArray(lbRes.value)) setLeaderboard(lbRes.value);
    }

    loadLiveImpact();
  }, []);

  const activeName = impactData?.full_name || userProfile?.full_name || "Alex Morgan";
  const karmaPoints = impactData?.civic_karma_points ?? 4850;
  const reportsLogged = impactData?.reports_logged ?? 0;
  const impactRank = impactData?.impact_rank || "#3 in Ward 63";
  const impactLevel = impactData?.level || "Level 5 — Master Urban Guardian";

  const totalReports = stats?.total_reports ?? 0;
  const verifiedResolved = stats?.verified_resolved ?? 0;
  const pendingIssues = stats?.pending_issues ?? 0;
  const badges = impactData?.badges || [];
  const rewards = impactData?.rewards || [
    { title: "₹200 Parking Credit Voucher", code: "CIVIC-PARK-2026-X89", cost_karma: 1500 },
    { title: "5% Property Tax Rebate", code: "CIVIC-TAX-5PCT-99", cost_karma: 3000 },
  ];

  return (
    <div className="max-w-5xl mx-auto space-y-10 pb-16 animate-fade-in text-[#102C2B]">
      {/* Header */}
      <div className="text-center space-y-3">
        <span className="text-xs font-black text-[#287C73] uppercase tracking-wider bg-[#287C73]/10 px-3.5 py-1 rounded-full border border-[#287C73]/20">
          🏆 Feature 01: Gamified Citizen Impact &amp; Rewards
        </span>
        <h1 className="text-4xl font-black text-[#102C2B]">Civic Impact &amp; Karma Rewards</h1>
        <p className="text-sm text-[#4B6363] font-medium max-w-2xl mx-auto">
          Earn Civic Karma points for filing non-duplicate reports, verifying repair quality, and redeem municipal tax rebates.
        </p>
      </div>

      {/* Tab Switcher */}
      <div className="flex bg-[#F7F6F2] p-1.5 rounded-2xl border border-[#E7E9E4] max-w-xl mx-auto text-xs font-extrabold">
        <button
          type="button"
          onClick={() => setActiveTab("overview")}
          className={`flex-1 py-2.5 rounded-xl transition-all ${
            activeTab === "overview" ? "bg-[#287C73] text-white shadow-sm" : "text-[#4B6363]"
          }`}
        >
          📊 Impact Stats
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("leaderboard")}
          className={`flex-1 py-2.5 rounded-xl transition-all ${
            activeTab === "leaderboard" ? "bg-[#287C73] text-white shadow-sm" : "text-[#4B6363]"
          }`}
        >
          🏆 Leaderboard
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("rewards")}
          className={`flex-1 py-2.5 rounded-xl transition-all ${
            activeTab === "rewards" ? "bg-[#287C73] text-white shadow-sm" : "text-[#4B6363]"
          }`}
        >
          🎁 Karma Rewards
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("certificate")}
          className={`flex-1 py-2.5 rounded-xl transition-all ${
            activeTab === "certificate" ? "bg-[#287C73] text-white shadow-sm" : "text-[#4B6363]"
          }`}
        >
          📜 Certificate
        </button>
      </div>

      {activeTab === "overview" && (
        <div className="space-y-8">
          {/* User Karma Banner */}
          <div className="bg-[#287C73] text-white p-8 rounded-3xl shadow-xl flex flex-col md:flex-row items-center justify-between gap-6 teal-glow">
            <div className="space-y-2 text-center md:text-left">
              <span className="text-xs font-black uppercase tracking-wider opacity-80">YOUR CIVIC PROFILE</span>
              <h2 className="text-3xl font-black">{activeName} — {impactLevel}</h2>
              <p className="text-xs opacity-90 font-medium">Ranked {impactRank} • {reportsLogged} Verified Grievances Logged</p>
            </div>

            <div className="bg-white/10 backdrop-blur-md border border-white/20 px-6 py-4 rounded-2xl text-center">
              <span className="text-[10px] font-black uppercase tracking-widest text-white/80">TOTAL CIVIC KARMA</span>
              <div className="text-4xl font-black text-white">{karmaPoints.toLocaleString()} <span className="text-xs font-normal">PTS</span></div>
            </div>
          </div>

          {/* Key Impact KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            <div className="bg-white border border-[#E7E9E4] p-6 rounded-3xl space-y-2 shadow-sm">
              <span className="text-xs font-bold text-[#4B6363]">Total Reports</span>
              <div className="text-4xl font-black text-[#102C2B]">{totalReports.toLocaleString()}</div>
              <div className="text-xs text-[#287C73] font-bold">100% Geo-verified</div>
            </div>

            <div className="bg-white border border-[#E7E9E4] p-6 rounded-3xl space-y-2 shadow-sm">
              <span className="text-xs font-bold text-[#4B6363]">Verified Resolved</span>
              <div className="text-4xl font-black text-[#10B981]">{verifiedResolved.toLocaleString()}</div>
              <div className="text-xs text-[#10B981] font-bold">AI Vision Verified</div>
            </div>

            <div className="bg-white border border-[#E7E9E4] p-6 rounded-3xl space-y-2 shadow-sm">
              <span className="text-xs font-bold text-[#4B6363]">Average SLA</span>
              <div className="text-4xl font-black text-[#287C73]">{avgResolutionDays} Days</div>
              <div className="text-xs text-[#287C73] font-bold">{pendingIssues} Pending Action</div>
            </div>

            <div className="bg-white border border-[#E7E9E4] p-6 rounded-3xl space-y-2 shadow-sm">
              <span className="text-xs font-bold text-[#4B6363]">Active Wards Covered</span>
              <div className="text-4xl font-black text-[#102C2B]">{wardsCount} Wards</div>
              <div className="text-xs text-[#10B981] font-bold">Live Municipal Telemetry</div>
            </div>
          </div>

          {/* Unlocked Badges */}
          <div className="bg-white border border-[#E7E9E4] rounded-3xl p-6 shadow-sm space-y-4">
            <h3 className="text-lg font-black text-[#102C2B]">Unlocked Civic Badges</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {badges.map((badge: any, idx: number) => (
                <div key={idx} className="p-4 rounded-2xl bg-[#F7F6F2] border border-[#E7E9E4] flex items-center gap-3">
                  <div className="w-12 h-12 rounded-xl bg-[#287C73]/10 text-2xl flex items-center justify-center">{badge.icon}</div>
                  <div>
                    <h4 className="font-extrabold text-xs text-[#102C2B]">{badge.title}</h4>
                    <p className="text-[10px] text-[#4B6363]">{badge.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {activeTab === "leaderboard" && (
        <div className="bg-white border border-[#E7E9E4] rounded-3xl p-6 shadow-md space-y-6">
          <div className="flex items-center justify-between">
            <h3 className="text-xl font-black text-[#102C2B]">Ward 63 &amp; City Citizen Leaderboard</h3>
            <span className="text-xs font-bold text-[#287C73] bg-[#287C73]/10 px-3 py-1 rounded-full">Updated Live</span>
          </div>

          <div className="space-y-3">
            {leaderboard.map((item) => (
              <div
                key={item.rank}
                className={`p-4 rounded-2xl border flex items-center justify-between ${
                  item.name === activeName
                    ? "bg-[#287C73]/10 border-[#287C73]"
                    : "bg-[#F7F6F2] border-[#E7E9E4]"
                }`}
              >
                <div className="flex items-center space-x-4">
                  <div className="w-8 h-8 rounded-full bg-[#102C2B] text-white flex items-center justify-center font-black text-xs">
                    #{item.rank}
                  </div>
                  <div>
                    <h4 className="font-extrabold text-sm text-[#102C2B]">{item.name}</h4>
                    <span className="text-xs text-[#4B6363]">{item.ward} • {item.reports} Reports</span>
                  </div>
                </div>

                <div className="text-right">
                  <span className="text-xs font-extrabold text-[#287C73] block">{item.badge}</span>
                  <strong className="text-sm font-black text-[#102C2B]">{item.karma} PTS</strong>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {activeTab === "rewards" && (
        <div className="bg-white border border-[#E7E9E4] rounded-3xl p-6 shadow-md space-y-6">
          <h3 className="text-xl font-black text-[#102C2B]">Redeemable Municipal Vouchers</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {rewards.map((reward: any, idx: number) => (
              <div key={idx} className="p-6 rounded-2xl border border-[#287C73]/30 bg-[#F7F6F2] space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black text-[#287C73] uppercase">MUNICIPAL REWARD</span>
                  <span className="text-xs font-bold bg-[#10B981]/10 text-[#10B981] px-2.5 py-0.5 rounded-full">
                    {reward.status || "AVAILABLE"}
                  </span>
                </div>
                <h4 className="text-lg font-black text-[#102C2B]">{reward.title}</h4>
                <p className="text-xs text-[#4B6363]">Redeemable across Central District civic services.</p>
                <button
                  type="button"
                  onClick={() => setRedeemedVoucher(reward.code)}
                  className="w-full py-2.5 rounded-xl bg-[#287C73] text-white font-extrabold text-xs"
                >
                  {redeemedVoucher === reward.code
                    ? `Code: ${reward.code} ✓`
                    : `Redeem (${(reward.cost_karma || 1500).toLocaleString()} Karma PTS)`}
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {activeTab === "certificate" && (
        <div className="space-y-4">
          <CivicCertificate userName={activeName} karmaPoints={karmaPoints} ward="Ward 63 (College Road)" />
        </div>
      )}
    </div>
  );
}
