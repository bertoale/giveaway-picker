"use client";

import { useId, useMemo, useState } from "react";
import {
  Check,
  Download,
  ExternalLink,
  HelpCircle,
  Search,
  Users,
  X,
} from "lucide-react";
import type {
  EvaluatedEntry,
  FollowCheckState,
  SponsorAccount,
} from "@/lib/types";
import { buildCsvExport, normalizeHandle } from "@/lib/parsers";

interface ParticipantTableProps {
  entries: EvaluatedEntry[];
  sponsors: SponsorAccount[];
  minTags: number;
  onCycleManualFollow: (username: string, sponsorId: string) => void;
  onGoToSetup: () => void;
  onGoToDraw: () => void;
}

type StatusFilter = "all" | "eligible" | "needs-check" | "disqualified";

export function ParticipantTable({
  entries,
  sponsors,
  minTags,
  onCycleManualFollow,
  onGoToSetup,
  onGoToDraw,
}: ParticipantTableProps) {
  const captionId = useId();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");

  const activeSponsors = useMemo(
    () => sponsors.filter((s) => normalizeHandle(s.handle).length > 0),
    [sponsors]
  );

  const counts = useMemo(() => {
    let eligible = 0;
    let needsCheck = 0;
    let disqualified = 0;
    for (const e of entries) {
      if (e.overallStatus === "eligible") eligible++;
      else if (e.overallStatus === "needs-check") needsCheck++;
      else disqualified++;
    }
    return { all: entries.length, eligible, needsCheck, disqualified };
  }, [entries]);

  const filteredEntries = useMemo(() => {
    const q = search.trim().toLowerCase().replace(/^@/, "");
    return entries.filter((entry) => {
      if (statusFilter !== "all" && entry.overallStatus !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        entry.username.includes(q) ||
        entry.rawText.toLowerCase().includes(q) ||
        entry.validTags.some((t) => t.includes(q))
      );
    });
  }, [entries, search, statusFilter]);

  const triggerDownload = (list: EvaluatedEntry[], filename: string) => {
    const csv = buildCsvExport(list, sponsors);
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  if (entries.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#D6E0EC] bg-white px-6 py-14 text-center">
        <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-[#FFF0CE] text-[#0C356A]">
          <Users className="h-5 w-5" />
        </div>
        <h2 className="text-base font-bold text-[#0C356A]">
          Belum ada data komentar untuk disaring
        </h2>
        <p className="mt-1.5 max-w-md text-sm leading-relaxed text-[#455D7E]">
          Masukkan daftar komentar Instagram (paste teks, CSV, atau JSON) di tab{" "}
          <strong className="font-semibold text-[#0C356A]">Data &amp; Aturan</strong> terlebih dahulu untuk melihat siapa saja yang lolos syarat.
        </p>
        <button
          type="button"
          onClick={onGoToSetup}
          className="mt-5 inline-flex items-center rounded-xl bg-[#0174BE] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#015E9A] active:scale-[0.98]"
        >
          Ke Input Data Komentar
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {/* Toolbar */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter status peserta">
          {(
            [
              { key: "all", label: "Semua", count: counts.all },
              { key: "eligible", label: "Lolos Semua", count: counts.eligible },
              { key: "needs-check", label: "Perlu Cek Follow", count: counts.needsCheck },
              { key: "disqualified", label: "Gugur", count: counts.disqualified },
            ] as const
          ).map((tab) => {
            const active = statusFilter === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setStatusFilter(tab.key)}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-sm font-semibold transition-colors active:scale-[0.98] ${
                  active
                    ? "bg-[#0C356A] text-white shadow-[0_2px_6px_rgba(12,53,106,0.18)]"
                    : "border border-[#D6E0EC] bg-white text-[#0C356A] hover:bg-[#FFF0CE]/60"
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`rounded-md px-1.5 py-0.5 font-mono text-xs font-bold tabular-nums ${
                    active
                      ? "bg-[#FFC436] text-[#0C356A]"
                      : "bg-[#FFF0CE] text-[#0C356A]"
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 sm:w-64 sm:flex-none">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B7E99]" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari @username atau tag..."
              aria-label="Cari peserta"
              className="w-full rounded-xl border border-[#D6E0EC] bg-white py-2 pl-9 pr-3 text-sm text-[#0C356A] placeholder:text-[#7E93AF] focus:border-[#0174BE] focus:outline-none focus:ring-2 focus:ring-[#0174BE]/25"
            />
          </div>

          <button
            type="button"
            onClick={() =>
              triggerDownload(
                entries.filter((e) => e.overallStatus === "eligible"),
                "peserta-lolos-semua.csv"
              )
            }
            disabled={counts.eligible === 0}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#0174BE]/35 bg-white px-3.5 py-2 text-sm font-semibold text-[#0174BE] transition-colors hover:bg-[#E8F4FC] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-45"
          >
            <Download className="h-4 w-4" />
            <span>Export Lolos ({counts.eligible})</span>
          </button>

          <button
            type="button"
            onClick={() => triggerDownload(filteredEntries, "daftar-peserta-filter.csv")}
            disabled={filteredEntries.length === 0}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E5DAC1] bg-[#FFF0CE]/75 px-3.5 py-2 text-sm font-semibold text-[#0C356A] transition-colors hover:bg-[#FFF0CE] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-45"
          >
            <span>CSV Tampilan</span>
          </button>
        </div>
      </div>

      {/* Helper tip for manual clicking */}
      {activeSponsors.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E5DAC1] bg-[#FFF0CE]/65 px-4 py-2.5 text-xs text-[#0C356A]">
          <p>
            Klik tombol akun di kolom <strong className="font-bold">Follow {activeSponsors.length} Akun</strong> untuk mengubah status manual:{" "}
            <span className="font-semibold text-[#157347]">✓ Follow</span> →{" "}
            <span className="font-semibold text-[#BE2323]">✕ Belum</span> →{" "}
            <span className="font-semibold text-[#455D7E]">Reset (Auto/Belum dicek)</span>.
          </p>
          <button
            type="button"
            onClick={onGoToDraw}
            className="shrink-0 font-bold text-[#0174BE] hover:text-[#0C356A] hover:underline"
          >
            Lanjut ke Undian →
          </button>
        </div>
      )}

      {/* Responsive Semantic Table */}
      <div
        tabIndex={0}
        role="region"
        aria-labelledby={captionId}
        className="participant-table-wrapper focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0174BE]"
      >
        <table className="participant-table">
          <caption id={captionId} className="sr-only">
            Daftar evaluasi peserta giveaway Instagram berdasarkan syarat tag dan follow
          </caption>
          <thead>
            <tr>
              <th scope="col" className="w-44">
                Peserta
              </th>
              <th scope="col">Komentar &amp; Tag (Min. {minTags})</th>
              {activeSponsors.length > 0 && (
                <th scope="col" className="min-w-[260px]">
                  Follow {activeSponsors.length} Akun
                </th>
              )}
              <th scope="col" className="w-40">
                Status Akhir
              </th>
            </tr>
          </thead>
          <tbody>
            {filteredEntries.length === 0 ? (
              <tr>
                <td
                  colSpan={activeSponsors.length > 0 ? 4 : 3}
                  className="py-10 text-center text-sm text-[#455D7E]"
                >
                  Tidak ada peserta yang cocok dengan filter atau pencarian &ldquo;{search}&rdquo;.
                </td>
              </tr>
            ) : (
              filteredEntries.map((entry) => (
                <tr key={entry.entryId}>
                  <th scope="row">
                    <div className="flex flex-col gap-1.5">
                      <a
                        href={`https://www.instagram.com/${entry.username}/`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-mono text-sm font-semibold text-[#0C356A] hover:text-[#0174BE] hover:underline"
                      >
                        <span>@{entry.username}</span>
                        <ExternalLink className="h-3 w-3 shrink-0 text-[#6B7E99]" />
                      </a>
                      {entry.commentCountByUser > 1 && (
                        <span className="inline-flex w-fit items-center rounded-md border border-[#E5DAC1] bg-[#FFF0CE] px-1.5 py-0.5 text-[11px] font-semibold text-[#0C356A] tabular-nums">
                          {entry.commentCountByUser}x komentar
                        </span>
                      )}
                    </div>
                  </th>

                  <td data-label={`Komentar & Tag (Min. ${minTags})`}>
                    <p className="max-w-md break-words text-sm leading-relaxed text-[#0C356A]">
                      {entry.rawText}
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                      <span
                        className={`inline-flex items-center rounded-md px-2 py-0.5 font-mono text-xs font-semibold tabular-nums ${
                          entry.tagPassed
                            ? "bg-[#ECFDF5] text-[#157347]"
                            : "bg-[#FEF2F2] text-[#BE2323]"
                        }`}
                      >
                        {entry.validTags.length}/{minTags} tag valid
                      </span>
                      {entry.tagFailReason && (
                        <span className="text-xs font-medium text-[#BE2323]">
                          {entry.tagFailReason}
                        </span>
                      )}
                    </div>
                  </td>

                  {activeSponsors.length > 0 && (
                    <td data-label={`Follow ${activeSponsors.length} Akun`}>
                      <div className="flex flex-wrap gap-1.5">
                        {activeSponsors.map((sp) => {
                          const state: FollowCheckState =
                            entry.followStatus[sp.id] ?? "unchecked";
                          const clean = normalizeHandle(sp.handle);
                          return (
                            <FollowPill
                              key={sp.id}
                              handle={clean}
                              state={state}
                              onClick={() => onCycleManualFollow(entry.username, sp.id)}
                            />
                          );
                        })}
                      </div>
                    </td>
                  )}

                  <td data-label="Status Akhir">
                    <OverallBadge status={entry.overallStatus} />
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function FollowPill({
  handle,
  state,
  onClick,
}: {
  handle: string;
  state: FollowCheckState;
  onClick: () => void;
}) {
  const isYes = state === "auto-yes" || state === "manual-yes";
  const isNo = state === "auto-no" || state === "manual-no";
  const isManual = state === "manual-yes" || state === "manual-no";

  const style = isYes
    ? "border-[#A7DFC2] bg-[#ECFDF5] text-[#157347] hover:bg-[#DDF7E9]"
    : isNo
      ? "border-[#F3BABA] bg-[#FEF2F2] text-[#BE2323] hover:bg-[#FDE2E2]"
      : "border-[#D6E0EC] bg-[#F7FAFD] text-[#455D7E] hover:border-[#0174BE]/40 hover:bg-[#E8F4FC] hover:text-[#0C356A]";

  const title =
    state === "auto-yes"
      ? `Terverifikasi otomatis follow @${handle}. Klik untuk override manual.`
      : state === "auto-no"
        ? `Tidak ditemukan di file followers @${handle}. Klik untuk override manual.`
        : state === "manual-yes"
          ? `Ditandai manual sudah follow @${handle}. Klik untuk ubah.`
          : state === "manual-no"
            ? `Ditandai manual belum follow @${handle}. Klik untuk reset.`
            : `Belum dicek untuk @${handle}. Klik untuk tandai sudah follow.`;

  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 font-mono text-xs font-medium transition-colors active:scale-[0.97] ${style}`}
    >
      {isYes ? (
        <Check className="h-3 w-3 shrink-0" />
      ) : isNo ? (
        <X className="h-3 w-3 shrink-0" />
      ) : (
        <HelpCircle className="h-3 w-3 shrink-0" />
      )}
      <span className="max-w-[110px] truncate">@{handle}</span>
      {isManual && (
        <span className="font-sans text-[10px] font-bold uppercase opacity-75">M</span>
      )}
    </button>
  );
}

function OverallBadge({ status }: { status: EvaluatedEntry["overallStatus"] }) {
  if (status === "eligible") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-[#A7DFC2] bg-[#ECFDF5] px-2.5 py-1 text-xs font-bold text-[#157347]">
        <span className="h-1.5 w-1.5 rounded-full bg-[#157347]" />
        Lolos Semua
      </span>
    );
  }
  if (status === "needs-check") {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full border border-[#E8C56B] bg-[#FFF0CE] px-2.5 py-1 text-xs font-bold text-[#8A4F00]">
        <span className="h-1.5 w-1.5 rounded-full bg-[#D99100]" />
        Perlu Cek Follow
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-[#D6E0EC] bg-[#F1F5FA] px-2.5 py-1 text-xs font-semibold text-[#5A708F]">
      <span className="h-1.5 w-1.5 rounded-full bg-[#8CA0BA]" />
      Gugur
    </span>
  );
}
