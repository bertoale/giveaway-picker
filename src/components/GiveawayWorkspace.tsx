"use client";

import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import {
  Award,
  ClipboardList,
  Database,
  Dices,
  RotateCcw,
  SlidersHorizontal,
} from "lucide-react";
import type {
  EvaluatedEntry,
  ManualFollowMap,
  RuleConfig,
  SponsorAccount,
  WinnerRecord,
} from "@/lib/types";
import {
  evaluateParticipants,
  parseCommentsInput,
  parseFollowersFile,
} from "@/lib/parsers";
import {
  SAMPLE_COMMENTS_TEXT,
  SAMPLE_FOLLOWER_SETS,
  SAMPLE_SPONSORS,
} from "@/lib/sampleData";
import { SetupPanel } from "./SetupPanel";
import { ParticipantTable } from "./ParticipantTable";
import { WinnerDrawer } from "./WinnerDrawer";
import { NativeDialog } from "./NativeDialog";

const STORAGE_KEY = "ig-giveaway-picker-v1";

const DEFAULT_SPONSORS: SponsorAccount[] = [
  { id: "sp-1", handle: "", followerCount: 0 },
  { id: "sp-2", handle: "", followerCount: 0 },
  { id: "sp-3", handle: "", followerCount: 0 },
  { id: "sp-4", handle: "", followerCount: 0 },
  { id: "sp-5", handle: "", followerCount: 0 },
];

const DEFAULT_RULES: RuleConfig = {
  minTags: 5,
  requireUniqueTags: true,
  disallowSelfTag: true,
  disallowSponsorTag: true,
  duplicatePolicy: "one-per-user",
};

type WorkspaceTab = "setup" | "participants" | "draw";

interface PersistedState {
  rawCommentsText: string;
  sponsors: Array<{ id: string; handle: string }>;
  rules: RuleConfig;
  manualChecks: ManualFollowMap;
  winners: WinnerRecord[];
}

const emptySubscribe = () => () => {};

function readPersistedState(): Partial<PersistedState> | null {
  if (typeof window === "undefined") return null;
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    return saved ? (JSON.parse(saved) as Partial<PersistedState>) : null;
  } catch {
    return null;
  }
}

export function GiveawayWorkspace() {
  const isClient = useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  if (!isClient) {
    return <WorkspaceSkeleton />;
  }

  return <GiveawayWorkspaceInner />;
}

function WorkspaceSkeleton() {
  return (
    <div className="flex flex-1 flex-col">
      <div className="border-b-[3px] border-[#FFC436] bg-[#0C356A]">
        <div className="mx-auto w-full max-w-7xl px-4 py-7 sm:px-6 lg:px-8">
          <div className="h-3 w-36 animate-pulse rounded bg-white/15" />
          <div className="mt-2.5 h-8 w-72 animate-pulse rounded bg-white/20" />
          <div className="mt-2.5 h-4 w-96 max-w-full animate-pulse rounded bg-white/15" />
        </div>
      </div>
      <div className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        <div className="grid grid-cols-2 divide-y divide-[#E5DAC1] rounded-2xl border border-[#E5DAC1] bg-white sm:grid-cols-4 sm:divide-x sm:divide-y-0">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="p-4">
              <div className="h-3 w-24 animate-pulse rounded bg-[#FFF0CE]" />
              <div className="mt-2.5 h-7 w-14 animate-pulse rounded bg-[#E8F4FC]" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function GiveawayWorkspaceInner() {
  const [initial] = useState<Partial<PersistedState> | null>(() =>
    readPersistedState()
  );
  const [activeTab, setActiveTab] = useState<WorkspaceTab>("setup");
  const [rawCommentsText, setRawCommentsText] = useState(
    () => (typeof initial?.rawCommentsText === "string" ? initial.rawCommentsText : "")
  );
  const [sponsors, setSponsors] = useState<SponsorAccount[]>(() =>
    Array.isArray(initial?.sponsors) && initial.sponsors.length > 0
      ? initial.sponsors.map((s) => ({
          id: s.id,
          handle: s.handle,
          followerCount: 0,
        }))
      : DEFAULT_SPONSORS
  );
  const [followerSets, setFollowerSets] = useState<Record<string, Set<string>>>({});
  const [manualChecks, setManualChecks] = useState<ManualFollowMap>(
    () => initial?.manualChecks ?? {}
  );
  const [rules, setRules] = useState<RuleConfig>(() =>
    initial?.rules ? { ...DEFAULT_RULES, ...initial.rules } : DEFAULT_RULES
  );
  const [winners, setWinners] = useState<WinnerRecord[]>(() =>
    Array.isArray(initial?.winners) ? initial.winners : []
  );
  const [showResetDialog, setShowResetDialog] = useState(false);

  // Persist lightweight state to localStorage
  useEffect(() => {
    try {
      const payload: PersistedState = {
        rawCommentsText,
        sponsors: sponsors.map((s) => ({ id: s.id, handle: s.handle })),
        rules,
        manualChecks,
        winners,
      };
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore quota errors
    }
  }, [rawCommentsText, sponsors, rules, manualChecks, winners]);

  const parsedResult = useMemo(
    () => parseCommentsInput(rawCommentsText),
    [rawCommentsText]
  );

  const evaluatedEntries = useMemo(
    () =>
      evaluateParticipants(
        parsedResult.comments,
        sponsors,
        followerSets,
        manualChecks,
        rules
      ),
    [parsedResult.comments, sponsors, followerSets, manualChecks, rules]
  );

  const stats = useMemo(() => {
    let tagPassed = 0;
    let eligible = 0;
    let needsCheck = 0;
    let disqualified = 0;

    for (const e of evaluatedEntries) {
      if (e.tagPassed) tagPassed++;
      if (e.overallStatus === "eligible") eligible++;
      else if (e.overallStatus === "needs-check") needsCheck++;
      else disqualified++;
    }

    return {
      totalComments: parsedResult.comments.length,
      totalEntries: evaluatedEntries.length,
      tagPassed,
      eligible,
      needsCheck,
      disqualified,
    };
  }, [evaluatedEntries, parsedResult.comments.length]);

  const handleSponsorHandleChange = (id: string, handle: string) => {
    setSponsors((prev) =>
      prev.map((s) => (s.id === id ? { ...s, handle } : s))
    );
  };

  const handleAddSponsor = () => {
    setSponsors((prev) => [
      ...prev,
      { id: `sp-${Date.now()}`, handle: "", followerCount: 0 },
    ]);
  };

  const handleRemoveSponsor = (id: string) => {
    setSponsors((prev) => prev.filter((s) => s.id !== id));
    setFollowerSets((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
  };

  const handleUploadFollowers = (
    sponsorId: string,
    fileName: string,
    content: string
  ): string | undefined => {
    const { followers, error } = parseFollowersFile(content, fileName);
    if (error) return error;

    setFollowerSets((prev) => ({ ...prev, [sponsorId]: followers }));
    setSponsors((prev) =>
      prev.map((s) =>
        s.id === sponsorId
          ? { ...s, fileName, followerCount: followers.size }
          : s
      )
    );
    return undefined;
  };

  const handleClearFollowers = (sponsorId: string) => {
    setFollowerSets((prev) => {
      const next = { ...prev };
      delete next[sponsorId];
      return next;
    });
    setSponsors((prev) =>
      prev.map((s) =>
        s.id === sponsorId
          ? { ...s, fileName: undefined, followerCount: 0 }
          : s
      )
    );
  };

  const handleCycleManualFollow = (username: string, sponsorId: string) => {
    setManualChecks((prev) => {
      const userMap = { ...(prev[username] ?? {}) };
      const current = userMap[sponsorId];
      if (!current) {
        userMap[sponsorId] = "yes";
      } else if (current === "yes") {
        userMap[sponsorId] = "no";
      } else {
        delete userMap[sponsorId];
      }
      return { ...prev, [username]: userMap };
    });
  };

  const handleAddWinner = (entry: EvaluatedEntry) => {
    const rec: WinnerRecord = {
      id: `w-${Date.now()}`,
      entryId: entry.entryId,
      username: entry.username,
      rawText: entry.rawText,
      validTags: entry.validTags,
      pickedAt: new Date().toISOString(),
      status: "pending",
    };
    setWinners((prev) => [rec, ...prev]);
  };

  const handleUpdateWinnerStatus = (
    winnerId: string,
    status: WinnerRecord["status"]
  ) => {
    setWinners((prev) =>
      prev.map((w) => (w.id === winnerId ? { ...w, status } : w))
    );
  };

  const handleRemoveWinner = (winnerId: string) => {
    setWinners((prev) => prev.filter((w) => w.id !== winnerId));
  };

  const handleLoadSample = () => {
    setRawCommentsText(SAMPLE_COMMENTS_TEXT);
    setSponsors(SAMPLE_SPONSORS);
    setFollowerSets(SAMPLE_FOLLOWER_SETS);
    setManualChecks({});
    setRules(DEFAULT_RULES);
    setWinners([]);
    setActiveTab("participants");
  };

  const handleConfirmReset = () => {
    setRawCommentsText("");
    setSponsors(DEFAULT_SPONSORS);
    setFollowerSets({});
    setManualChecks({});
    setRules(DEFAULT_RULES);
    setWinners([]);
    setActiveTab("setup");
    setShowResetDialog(false);
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore
    }
  };

  const confirmedCount = winners.filter((w) => w.status === "confirmed").length;

  return (
    <div className="flex flex-1 flex-col">
      {/* Deep Navy Masthead */}
      <header className="border-b-[3px] border-[#FFC436] bg-[#0C356A] text-white">
        <div className="mx-auto flex w-full max-w-7xl flex-col gap-5 px-4 py-6 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <div className="flex items-start gap-3.5">
            <div
              aria-hidden="true"
              className="mt-0.5 flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#FFC436] text-[#0C356A] shadow-[0_2px_0_rgba(0,0,0,0.18)]"
            >
              <Award className="h-6 w-6 stroke-[2.25]" />
            </div>
            <div>
              <p className="font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-[#FFC436]">
                Instagram Audit Ledger
              </p>
              <h1 className="mt-0.5 text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
                Giveaway Picker &amp; Verifier
              </h1>
              <p className="mt-1 max-w-2xl text-sm leading-relaxed text-[#FFF0CE]/85">
                Saring komentar tag {rules.minTags} orang unik, tangani duplikat user, cocokkan follow {sponsors.length} akun secara lokal, dan undi pemenang dengan transparan.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 sm:shrink-0">
            <button
              type="button"
              onClick={handleLoadSample}
              className="inline-flex items-center gap-2 rounded-xl bg-[#0174BE] px-4 py-2.5 text-sm font-semibold text-white shadow-[0_1px_0_rgba(255,255,255,0.15)_inset] transition-colors hover:bg-[#0284D6] active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FFC436]"
            >
              <Database className="h-4 w-4 text-[#FFF0CE]" />
              <span>Muat Data Contoh</span>
            </button>

            <button
              type="button"
              onClick={() => setShowResetDialog(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#FFF0CE]/25 bg-white/8 px-3.5 py-2.5 text-sm font-medium text-[#FFF0CE] transition-colors hover:bg-white/15 hover:text-white active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#FFC436]"
            >
              <RotateCcw className="h-4 w-4" />
              <span>Reset</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Workspace Container */}
      <div className="mx-auto flex w-full max-w-7xl flex-1 flex-col px-4 py-6 sm:px-6 lg:px-8">
        {/* Live Metrics Strip */}
        <section
          aria-label="Ringkasan peserta"
          className="grid grid-cols-2 divide-y divide-[#E5DAC1] overflow-hidden rounded-2xl border border-[#E5DAC1] bg-white shadow-[0_2px_12px_rgba(12,53,106,0.05)] sm:grid-cols-4 sm:divide-x sm:divide-y-0"
        >
          <MetricCell
            label="Total Komentar"
            value={stats.totalComments}
            sub={`${stats.totalEntries} entri dievaluasi`}
          />
          <MetricCell
            label={`Lolos Tag (≥${rules.minTags})`}
            value={stats.tagPassed}
            accent="blue"
            sub={`${stats.totalEntries - stats.tagPassed} kurang / tidak valid`}
          />
          <MetricCell
            label="Lolos Semua Syarat"
            value={stats.eligible}
            accent="pass"
            sub="Tag + Follow lengkap"
          />
          <MetricCell
            label="Perlu Cek / Gugur"
            value={stats.needsCheck}
            accent={stats.needsCheck > 0 ? "warn" : "muted"}
            sub={`${stats.disqualified} gugur`}
          />
        </section>

        {/* Workspace Step Navigation */}
        <nav
          aria-label="Tahapan verifikasi giveaway"
          className="mt-6 flex flex-wrap items-center gap-1.5 rounded-2xl border border-[#E5DAC1] bg-[#FFF0CE]/75 p-1.5"
        >
          {(
            [
              {
                id: "setup",
                step: "1",
                label: "Data & Aturan",
                icon: SlidersHorizontal,
                badge: undefined,
              },
              {
                id: "participants",
                step: "2",
                label: "Daftar & Cek Peserta",
                icon: ClipboardList,
                badge: stats.totalEntries > 0 ? stats.totalEntries : undefined,
              },
              {
                id: "draw",
                step: "3",
                label: "Undi Pemenang",
                icon: Dices,
                badge: confirmedCount > 0 ? confirmedCount : undefined,
              },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                aria-current={active ? "page" : undefined}
                className={`inline-flex flex-1 min-w-[170px] items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition-all active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0174BE] sm:flex-none ${
                  active
                    ? "bg-[#0C356A] text-white shadow-[0_2px_8px_rgba(12,53,106,0.2)]"
                    : "text-[#0C356A]/80 hover:bg-white/75 hover:text-[#0C356A]"
                }`}
              >
                <span
                  className={`flex h-5 w-5 items-center justify-center rounded-md font-mono text-xs font-bold ${
                    active
                      ? "bg-[#FFC436] text-[#0C356A]"
                      : "bg-[#0C356A]/10 text-[#0C356A]"
                  }`}
                >
                  {tab.step}
                </span>
                <Icon className="h-4 w-4 shrink-0" />
                <span>{tab.label}</span>
                {tab.badge !== undefined && (
                  <span
                    className={`rounded-full px-2 py-0.5 font-mono text-xs font-semibold tabular-nums ${
                      active
                        ? "bg-[#0174BE] text-white"
                        : "bg-white text-[#0C356A] ring-1 ring-[#E5DAC1]"
                    }`}
                  >
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Main Content */}
        <main className="mt-6 flex-1 pb-12">
          {activeTab === "setup" && (
            <SetupPanel
              rawCommentsText={rawCommentsText}
              onRawCommentsChange={setRawCommentsText}
              commentParseError={parsedResult.error}
              parsedCommentCount={parsedResult.comments.length}
              detectedFormat={parsedResult.detectedFormat}
              sponsors={sponsors}
              onSponsorHandleChange={handleSponsorHandleChange}
              onAddSponsor={handleAddSponsor}
              onRemoveSponsor={handleRemoveSponsor}
              onUploadFollowers={handleUploadFollowers}
              onClearFollowers={handleClearFollowers}
              rules={rules}
              onRulesChange={setRules}
              onContinueToTable={() => setActiveTab("participants")}
            />
          )}

          {activeTab === "participants" && (
            <ParticipantTable
              entries={evaluatedEntries}
              sponsors={sponsors}
              minTags={rules.minTags}
              onCycleManualFollow={handleCycleManualFollow}
              onGoToSetup={() => setActiveTab("setup")}
              onGoToDraw={() => setActiveTab("draw")}
            />
          )}

          {activeTab === "draw" && (
            <WinnerDrawer
              entries={evaluatedEntries}
              sponsors={sponsors}
              winners={winners}
              onCycleManualFollow={handleCycleManualFollow}
              onAddWinner={handleAddWinner}
              onUpdateWinnerStatus={handleUpdateWinnerStatus}
              onRemoveWinner={handleRemoveWinner}
              onClearWinners={() => setWinners([])}
            />
          )}
        </main>
      </div>

      <NativeDialog
        open={showResetDialog}
        onClose={() => setShowResetDialog(false)}
        title="Reset semua data sesi?"
        maxWidthClass="max-w-md"
      >
        <p className="text-sm leading-relaxed text-[#455D7E]">
          Semua komentar, daftar akun sponsor, ceklis manual, dan daftar pemenang pada sesi ini akan dihapus dari browser.
        </p>
        <div className="mt-5 flex justify-end gap-2.5">
          <button
            type="button"
            autoFocus
            onClick={() => setShowResetDialog(false)}
            className="rounded-xl border border-[#D6E0EC] bg-white px-4 py-2 text-sm font-semibold text-[#0C356A] transition-colors hover:bg-[#FFF0CE]/60 active:scale-[0.98]"
          >
            Batal
          </button>
          <button
            type="button"
            onClick={handleConfirmReset}
            className="rounded-xl bg-[#BE2323] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#9E1C1C] active:scale-[0.98]"
          >
            Ya, Reset Data
          </button>
        </div>
      </NativeDialog>
    </div>
  );
}

function MetricCell({
  label,
  value,
  sub,
  accent = "default",
}: {
  label: string;
  value: number;
  sub: string;
  accent?: "default" | "blue" | "pass" | "warn" | "muted";
}) {
  const valueColor =
    accent === "pass"
      ? "text-[#157347]"
      : accent === "blue"
        ? "text-[#0174BE]"
        : accent === "warn"
          ? "text-[#9A5B00]"
          : accent === "muted"
            ? "text-[#6B7E99]"
            : "text-[#0C356A]";

  return (
    <div className="px-4 py-4 sm:px-5">
      <p className="text-xs font-semibold text-[#455D7E]">{label}</p>
      <p className={`mt-1.5 font-mono text-2xl font-bold tabular-nums tracking-tight ${valueColor}`}>
        {value.toLocaleString("id-ID")}
      </p>
      <p className="mt-0.5 text-xs text-[#5A708F]">{sub}</p>
    </div>
  );
}
