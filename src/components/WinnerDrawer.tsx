"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  CheckCircle2,
  Copy,
  Dices,
  ExternalLink,
  HelpCircle,
  RotateCcw,
  Trophy,
  X,
  XCircle,
} from "lucide-react";
import type {
  EvaluatedEntry,
  FollowCheckState,
  SponsorAccount,
  WinnerRecord,
} from "@/lib/types";
import { normalizeHandle } from "@/lib/parsers";

interface WinnerDrawerProps {
  entries: EvaluatedEntry[];
  sponsors: SponsorAccount[];
  winners: WinnerRecord[];
  onCycleManualFollow: (username: string, sponsorId: string) => void;
  onAddWinner: (entry: EvaluatedEntry) => void;
  onUpdateWinnerStatus: (
    winnerId: string,
    status: WinnerRecord["status"]
  ) => void;
  onRemoveWinner: (winnerId: string) => void;
  onClearWinners: () => void;
}

type DrawPoolMode = "eligible-only" | "tag-passed";

export function WinnerDrawer({
  entries,
  sponsors,
  winners,
  onCycleManualFollow,
  onAddWinner,
  onUpdateWinnerStatus,
  onRemoveWinner,
  onClearWinners,
}: WinnerDrawerProps) {
  const [poolMode, setPoolMode] = useState<DrawPoolMode>("eligible-only");
  const [isRolling, setIsRolling] = useState(false);
  const [rollingName, setRollingName] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const rollTimerRef = useRef<number | null>(null);

  const activeSponsors = useMemo(
    () => sponsors.filter((s) => normalizeHandle(s.handle).length > 0),
    [sponsors]
  );

  const excludedUsernames = useMemo(
    () => new Set(winners.map((w) => w.username)),
    [winners]
  );

  const eligiblePool = useMemo(() => {
    return entries.filter((e) => {
      if (excludedUsernames.has(e.username)) return false;
      if (poolMode === "eligible-only") {
        return e.overallStatus === "eligible";
      }
      return e.tagPassed && e.failedFollowCount === 0;
    });
  }, [entries, excludedUsernames, poolMode]);

  const activePendingWinner = useMemo(
    () => winners.find((w) => w.status === "pending") ?? null,
    [winners]
  );

  const activeWinnerEntry = useMemo(() => {
    if (!activePendingWinner) return null;
    return (
      entries.find((e) => e.entryId === activePendingWinner.entryId) ??
      entries.find((e) => e.username === activePendingWinner.username) ??
      null
    );
  }, [activePendingWinner, entries]);

  const confirmedWinners = useMemo(
    () => winners.filter((w) => w.status === "confirmed"),
    [winners]
  );

  useEffect(() => {
    return () => {
      if (rollTimerRef.current) {
        window.clearInterval(rollTimerRef.current);
      }
    };
  }, []);

  const pickRandomWinner = () => {
    if (eligiblePool.length === 0 || isRolling) return;

    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const chooseFinal = () => {
      const randomBytes = new Uint32Array(1);
      crypto.getRandomValues(randomBytes);
      const chosen = eligiblePool[randomBytes[0] % eligiblePool.length];
      onAddWinner(chosen);
      setIsRolling(false);
      setRollingName(null);
    };

    if (prefersReduced || eligiblePool.length === 1) {
      chooseFinal();
      return;
    }

    setIsRolling(true);
    let ticks = 0;
    const maxTicks = 18;
    rollTimerRef.current = window.setInterval(() => {
      const preview =
        eligiblePool[Math.floor(Math.random() * eligiblePool.length)];
      setRollingName(preview.username);
      ticks++;
      if (ticks >= maxTicks) {
        if (rollTimerRef.current) {
          window.clearInterval(rollTimerRef.current);
          rollTimerRef.current = null;
        }
        chooseFinal();
      }
    }, 65);
  };

  const handleDisqualifyAndRedraw = (winnerId: string) => {
    onUpdateWinnerStatus(winnerId, "disqualified");
    window.setTimeout(() => {
      pickRandomWinner();
    }, 80);
  };

  const copyConfirmedList = async () => {
    if (confirmedWinners.length === 0) return;
    const text = confirmedWinners
      .map((w, idx) => `${idx + 1}. @${w.username}`)
      .join("\n");
    await navigator.clipboard.writeText(text);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
      {/* Left: Draw Control & Active Candidate */}
      <section className="lg:col-span-7 flex flex-col gap-5">
        <div className="flex flex-col gap-4 rounded-2xl border border-[#D6E0EC] bg-white p-5 shadow-[0_2px_10px_rgba(12,53,106,0.05)]">
          <div>
            <h2 className="text-lg font-bold tracking-tight text-[#0C356A]">
              Pengundian Pemenang Acak
            </h2>
            <p className="mt-0.5 text-sm text-[#455D7E]">
              Menggunakan{" "}
              <code className="rounded bg-[#FFF0CE] px-1.5 py-0.5 font-mono text-xs text-[#0C356A]">
                crypto.getRandomValues
              </code>{" "}
              agar pemilihan benar-benar acak dan adil.
            </p>
          </div>

          <fieldset className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <legend className="sr-only">Pilih sumber peserta undian</legend>
            <label
              className={`flex cursor-pointer items-start gap-2.5 rounded-xl border p-3.5 transition-colors ${
                poolMode === "eligible-only"
                  ? "border-[#0174BE] bg-[#E8F4FC]/70"
                  : "border-[#D6E0EC] hover:bg-[#FFFBF2]"
              }`}
            >
              <input
                type="radio"
                name="draw-pool"
                checked={poolMode === "eligible-only"}
                onChange={() => setPoolMode("eligible-only")}
                className="mt-0.5 accent-[#0174BE]"
              />
              <div className="text-xs">
                <p className="font-bold text-[#0C356A]">
                  Hanya Lolos Semua Syarat
                </p>
                <p className="mt-0.5 leading-relaxed text-[#455D7E]">
                  Tag valid + semua {activeSponsors.length} akun sudah terverifikasi follow.
                </p>
              </div>
            </label>

            <label
              className={`flex cursor-pointer items-start gap-2.5 rounded-xl border p-3.5 transition-colors ${
                poolMode === "tag-passed"
                  ? "border-[#0174BE] bg-[#E8F4FC]/70"
                  : "border-[#D6E0EC] hover:bg-[#FFFBF2]"
              }`}
            >
              <input
                type="radio"
                name="draw-pool"
                checked={poolMode === "tag-passed"}
                onChange={() => setPoolMode("tag-passed")}
                className="mt-0.5 accent-[#0174BE]"
              />
              <div className="text-xs">
                <p className="font-bold text-[#0C356A]">
                  Semua Lolos Tag (Cek Follow Saat Menang)
                </p>
                <p className="mt-0.5 leading-relaxed text-[#455D7E]">
                  Undi dulu dari yang tag-nya valid, lalu cek {activeSponsors.length || 5} akun di kartu pemenang.
                </p>
              </div>
            </label>
          </fieldset>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E9EEF5] pt-4">
            <p className="text-sm text-[#455D7E]">
              Peserta siap diundi:{" "}
              <strong className="font-mono text-base font-bold text-[#0C356A] tabular-nums">
                {eligiblePool.length}
              </strong>
            </p>

            <button
              type="button"
              onClick={pickRandomWinner}
              disabled={eligiblePool.length === 0 || isRolling || Boolean(activePendingWinner)}
              className="inline-flex items-center gap-2 rounded-xl bg-[#FFC436] px-5 py-2.5 text-sm font-extrabold text-[#0C356A] shadow-[0_2px_0_#C99212] transition-colors hover:bg-[#F2B522] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-45 disabled:shadow-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0C356A]"
            >
              <Dices className="h-4 w-4" />
              <span>{isRolling ? "Mengundi..." : "Undi 1 Pemenang"}</span>
            </button>
          </div>
        </div>

        {/* Rolling Slot Stage */}
        {isRolling && rollingName && (
          <div className="flex flex-col items-center justify-center rounded-2xl border-2 border-[#FFC436] bg-[#0C356A] px-6 py-12 text-center shadow-[0_12px_28px_rgba(12,53,106,0.2)]">
            <p className="font-mono text-xs font-semibold uppercase tracking-[0.16em] text-[#FFF0CE]">
              Memilih Kandidat...
            </p>
            <p className="mt-3 font-mono text-3xl font-bold tracking-tight text-[#FFC436] sm:text-4xl">
              @{rollingName}
            </p>
          </div>
        )}

        {/* Active Pending Winner Spotlight Card */}
        {!isRolling && activePendingWinner && (
          <div className="overflow-hidden rounded-2xl border-2 border-[#FFC436] bg-white shadow-[0_10px_28px_rgba(12,53,106,0.12)]">
            <div className="flex items-center justify-between bg-[#0C356A] px-5 py-3">
              <div className="flex items-center gap-2">
                <Trophy className="h-4 w-4 text-[#FFC436]" />
                <p className="font-mono text-xs font-bold uppercase tracking-[0.12em] text-[#FFC436]">
                  Kandidat Pemenang Terpilih
                </p>
              </div>
              <span className="rounded-md bg-[#FFC436]/15 px-2 py-0.5 text-[11px] font-semibold text-[#FFF0CE]">
                Menunggu Verifikasi
              </span>
            </div>

            <div className="p-5">
              <a
                href={`https://www.instagram.com/${activePendingWinner.username}/`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 font-mono text-2xl font-bold text-[#0C356A] hover:text-[#0174BE] hover:underline"
              >
                <span>@{activePendingWinner.username}</span>
                <ExternalLink className="h-4 w-4 text-[#0174BE]" />
              </a>

              <blockquote className="mt-3 rounded-xl border border-[#E5DAC1] bg-[#FFF0CE]/45 p-3.5 text-sm leading-relaxed text-[#0C356A]">
                {activePendingWinner.rawText}
              </blockquote>

              <div className="mt-3 flex flex-wrap gap-1.5">
                {activePendingWinner.validTags.map((tag) => (
                  <span
                    key={tag}
                    className="rounded-md bg-[#E8F4FC] px-2 py-0.5 font-mono text-xs font-medium text-[#0C356A]"
                  >
                    @{tag}
                  </span>
                ))}
              </div>

              {/* Live follow verification right on the winner card */}
              {activeSponsors.length > 0 && activeWinnerEntry && (
                <div className="mt-4 border-t border-[#E9EEF5] pt-4">
                  <p className="text-xs font-bold uppercase tracking-[0.06em] text-[#455D7E]">
                    Verifikasi Follow {activeSponsors.length} Akun (Klik untuk ubah)
                  </p>
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    {activeSponsors.map((sp) => {
                      const state: FollowCheckState =
                        activeWinnerEntry.followStatus[sp.id] ?? "unchecked";
                      const clean = normalizeHandle(sp.handle);
                      const isYes = state === "auto-yes" || state === "manual-yes";
                      const isNo = state === "auto-no" || state === "manual-no";

                      return (
                        <button
                          key={sp.id}
                          type="button"
                          onClick={() =>
                            onCycleManualFollow(activePendingWinner.username, sp.id)
                          }
                          className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 font-mono text-xs font-semibold transition-colors active:scale-[0.97] ${
                            isYes
                              ? "border-[#A7DFC2] bg-[#ECFDF5] text-[#157347]"
                              : isNo
                                ? "border-[#F3BABA] bg-[#FEF2F2] text-[#BE2323]"
                                : "border-[#D6E0EC] bg-[#F7FAFD] text-[#0C356A] hover:bg-[#E8F4FC]"
                          }`}
                        >
                          {isYes ? (
                            <Check className="h-3.5 w-3.5" />
                          ) : isNo ? (
                            <X className="h-3.5 w-3.5" />
                          ) : (
                            <HelpCircle className="h-3.5 w-3.5" />
                          )}
                          <span>@{clean}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="mt-5 flex flex-wrap items-center gap-2.5 border-t border-[#E9EEF5] pt-4">
                <button
                  type="button"
                  onClick={() =>
                    onUpdateWinnerStatus(activePendingWinner.id, "confirmed")
                  }
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#157347] px-4 py-2.5 text-sm font-bold text-white transition-colors hover:bg-[#105C38] active:scale-[0.98]"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  <span>Konfirmasi Pemenang</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleDisqualifyAndRedraw(activePendingWinner.id)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#F3BABA] bg-[#FEF2F2] px-4 py-2.5 text-sm font-semibold text-[#BE2323] transition-colors hover:bg-[#FDE2E2] active:scale-[0.98]"
                >
                  <RotateCcw className="h-4 w-4" />
                  <span>Gugurkan &amp; Undi Ulang</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Right: Confirmed Winners Ledger */}
      <section className="lg:col-span-5 flex flex-col gap-4 border-t border-[#E5DAC1] pt-6 lg:border-l lg:border-t-0 lg:pl-8 lg:pt-0">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-lg font-bold tracking-tight text-[#0C356A]">
            Daftar Pemenang ({confirmedWinners.length})
          </h2>
          {confirmedWinners.length > 0 && (
            <button
              type="button"
              onClick={copyConfirmedList}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#0174BE]/35 bg-white px-3 py-1.5 text-xs font-semibold text-[#0174BE] transition-colors hover:bg-[#E8F4FC] active:scale-[0.98]"
            >
              <Copy className="h-3.5 w-3.5" />
              <span>{copied ? "Tersalin" : "Salin Daftar"}</span>
            </button>
          )}
        </div>

        {confirmedWinners.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#D6E0EC] bg-white px-5 py-10 text-center">
            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-[#FFF0CE] text-[#0C356A]">
              <Trophy className="h-5 w-5" />
            </div>
            <p className="mt-3 text-sm font-bold text-[#0C356A]">
              Belum ada pemenang terkonfirmasi
            </p>
            <p className="mt-1 text-xs leading-relaxed text-[#455D7E]">
              Klik &ldquo;Undi 1 Pemenang&rdquo;, periksa kecocokan syaratnya, lalu konfirmasi untuk mencatatnya di sini.
            </p>
          </div>
        ) : (
          <ol className="divide-y divide-[#E9EEF5] overflow-hidden rounded-2xl border border-[#D6E0EC] bg-white shadow-[0_2px_10px_rgba(12,53,106,0.04)]">
            {confirmedWinners.map((w, idx) => (
              <li
                key={w.id}
                className="flex items-center justify-between gap-3 px-4 py-3.5"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#FFC436] font-mono text-xs font-bold text-[#0C356A] tabular-nums">
                    {idx + 1}
                  </span>
                  <div className="min-w-0">
                    <a
                      href={`https://www.instagram.com/${w.username}/`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="block truncate font-mono text-sm font-bold text-[#0C356A] hover:text-[#0174BE] hover:underline"
                    >
                      @{w.username}
                    </a>
                    <p className="truncate text-xs text-[#455D7E]">{w.rawText}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onRemoveWinner(w.id)}
                  aria-label={`Hapus @${w.username} dari pemenang`}
                  className="shrink-0 text-[#8CA0BA] transition-colors hover:text-[#BE2323]"
                >
                  <XCircle className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ol>
        )}

        {winners.some((w) => w.status === "disqualified") && (
          <div className="mt-2 rounded-xl border border-[#E5DAC1] bg-[#FFF0CE]/45 p-3.5">
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold uppercase tracking-wider text-[#455D7E]">
                Digugurkan Saat Undian
              </p>
              <button
                type="button"
                onClick={onClearWinners}
                className="text-xs font-semibold text-[#0174BE] hover:text-[#BE2323] hover:underline"
              >
                Reset riwayat undian
              </button>
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {winners
                .filter((w) => w.status === "disqualified")
                .map((w) => (
                  <span
                    key={w.id}
                    className="inline-flex items-center gap-1 rounded-md border border-[#D6E0EC] bg-white px-2 py-1 font-mono text-xs text-[#5A708F] line-through"
                  >
                    @{w.username}
                  </span>
                ))}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
