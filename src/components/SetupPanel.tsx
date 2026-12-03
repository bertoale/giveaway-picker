"use client";

import { useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  FileUp,
  HelpCircle,
  Plus,
  Trash2,
  Upload,
} from "lucide-react";
import type { DuplicatePolicy, RuleConfig, SponsorAccount } from "@/lib/types";
import { normalizeHandle } from "@/lib/parsers";
import { NativeDialog } from "./NativeDialog";

interface SetupPanelProps {
  rawCommentsText: string;
  onRawCommentsChange: (val: string) => void;
  commentParseError?: string;
  parsedCommentCount: number;
  detectedFormat: string;
  sponsors: SponsorAccount[];
  onSponsorHandleChange: (id: string, handle: string) => void;
  onAddSponsor: () => void;
  onRemoveSponsor: (id: string) => void;
  onUploadFollowers: (
    sponsorId: string,
    fileName: string,
    content: string
  ) => string | undefined;
  onClearFollowers: (sponsorId: string) => void;
  rules: RuleConfig;
  onRulesChange: (next: RuleConfig) => void;
  onContinueToTable: () => void;
}

export function SetupPanel({
  rawCommentsText,
  onRawCommentsChange,
  commentParseError,
  parsedCommentCount,
  detectedFormat,
  sponsors,
  onSponsorHandleChange,
  onAddSponsor,
  onRemoveSponsor,
  onUploadFollowers,
  onClearFollowers,
  rules,
  onRulesChange,
  onContinueToTable,
}: SetupPanelProps) {
  const [uploadErrors, setUploadErrors] = useState<Record<string, string>>({});
  const [commentFileError, setCommentFileError] = useState<string>();
  const [showGuide, setShowGuide] = useState(false);

  const handleCommentFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const text = await file.text();
      setCommentFileError(undefined);
      onRawCommentsChange(text);
    } catch {
      setCommentFileError("Gagal membaca file komentar. Pastikan format CSV, JSON, atau TXT.");
    }
  };

  const handleFollowerFile = async (
    sponsorId: string,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const content = await file.text();
      const err = onUploadFollowers(sponsorId, file.name, content);
      setUploadErrors((prev) => {
        const next = { ...prev };
        if (err) next[sponsorId] = err;
        else delete next[sponsorId];
        return next;
      });
    } catch {
      setUploadErrors((prev) => ({
        ...prev,
        [sponsorId]: "Gagal membaca file followers.",
      }));
    }
  };

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
      {/* Left: Comments Input */}
      <section className="lg:col-span-7 flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-[#0174BE] font-mono text-xs font-bold text-white">
                01
              </span>
              <h2 className="text-lg font-bold tracking-tight text-[#0C356A]">
                Data Komentar Instagram
              </h2>
            </div>
            <p className="mt-1 text-sm text-[#455D7E]">
              Upload file CSV/JSON/TXT atau tempel langsung daftar komentar di bawah.
            </p>
          </div>
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-[#0174BE]/35 bg-white px-3.5 py-2 text-sm font-semibold text-[#0174BE] transition-colors hover:bg-[#E8F4FC] active:scale-[0.98] focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[#0174BE]">
            <FileUp className="h-4 w-4" />
            <span>Upload CSV / JSON</span>
            <input
              type="file"
              accept=".csv,.tsv,.json,.txt"
              onChange={handleCommentFile}
              className="sr-only"
            />
          </label>
        </div>

        <div className="relative">
          <textarea
            value={rawCommentsText}
            onChange={(e) => onRawCommentsChange(e.target.value)}
            rows={12}
            spellCheck={false}
            placeholder={`Contoh format teks:\nrina_kartika: Bismillah @dina @sari @budi @agus @tina\ndimas.pratama: Mau banget @fajar @rizky @hendra @wahyu @yoga\n\nAtau tempel isi CSV (username,komentar) maupun JSON.`}
            aria-label="Data komentar Instagram"
            className="w-full rounded-2xl border border-[#D6E0EC] bg-white p-4 font-mono text-xs leading-relaxed text-[#0C356A] shadow-[0_1px_4px_rgba(12,53,106,0.04)] placeholder:text-[#7E93AF] focus:border-[#0174BE] focus:outline-none focus:ring-2 focus:ring-[#0174BE]/25"
          />
          <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs">
            {commentParseError || commentFileError ? (
              <p className="inline-flex items-center gap-1.5 font-semibold text-[#BE2323]" role="alert">
                <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                <span>{commentFileError ?? commentParseError}</span>
              </p>
            ) : parsedCommentCount > 0 ? (
              <p className="inline-flex items-center gap-1.5 font-semibold text-[#157347]">
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                <span className="tabular-nums">
                  Terbaca {parsedCommentCount} komentar (format terdeteksi:{" "}
                  {detectedFormat.toUpperCase()})
                </span>
              </p>
            ) : (
              <p className="text-[#455D7E]">
                Mendukung format:{" "}
                <code className="rounded bg-[#FFF0CE] px-1.5 py-0.5 font-mono text-[11px] text-[#0C356A]">
                  username: komentar
                </code>
                , CSV/TSV, dan JSON.
              </p>
            )}

            {rawCommentsText.trim().length > 0 && (
              <button
                type="button"
                onClick={() => onRawCommentsChange("")}
                className="font-medium text-[#455D7E] underline-offset-2 hover:text-[#BE2323] hover:underline"
              >
                Kosongkan teks
              </button>
            )}
          </div>
        </div>

        {/* Rule Configuration */}
        <div className="mt-1 rounded-2xl border border-[#E5DAC1] bg-[#FFF0CE]/45 p-5">
          <h3 className="text-xs font-bold uppercase tracking-[0.08em] text-[#0C356A]">
            Aturan Penyaringan Komentar
          </h3>

          <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="min-tags-input"
                className="block text-sm font-semibold text-[#0C356A]"
              >
                Minimal Tag Orang (@mention)
              </label>
              <input
                id="min-tags-input"
                type="number"
                min={0}
                max={50}
                value={rules.minTags}
                onChange={(e) =>
                  onRulesChange({
                    ...rules,
                    minTags: Math.max(0, Number(e.target.value) || 0),
                  })
                }
                className="mt-1.5 w-full rounded-xl border border-[#D6E0EC] bg-white px-3.5 py-2 text-sm font-semibold tabular-nums text-[#0C356A] focus:border-[#0174BE] focus:outline-none focus:ring-2 focus:ring-[#0174BE]/25"
              />
            </div>

            <div>
              <label
                htmlFor="dup-policy-select"
                className="block text-sm font-semibold text-[#0C356A]"
              >
                Jika 1 User Komen Lebih dari 1x
              </label>
              <select
                id="dup-policy-select"
                value={rules.duplicatePolicy}
                onChange={(e) =>
                  onRulesChange({
                    ...rules,
                    duplicatePolicy: e.target.value as DuplicatePolicy,
                  })
                }
                className="mt-1.5 w-full rounded-xl border border-[#D6E0EC] bg-white px-3.5 py-2 text-sm font-medium text-[#0C356A] focus:border-[#0174BE] focus:outline-none focus:ring-2 focus:ring-[#0174BE]/25"
              >
                <option value="one-per-user">
                  1 user = 1 kesempatan (ambil komentar terbaik)
                </option>
                <option value="allow-multiple">
                  Boleh berkali-kali (tiap komentar valid dihitung)
                </option>
                <option value="merge-tags">
                  Gabungkan tag dari semua komentar user tsb
                </option>
              </select>
            </div>
          </div>

          <div className="mt-4 flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:gap-x-6">
            <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-medium text-[#0C356A]">
              <input
                type="checkbox"
                checked={rules.requireUniqueTags}
                onChange={(e) =>
                  onRulesChange({ ...rules, requireUniqueTags: e.target.checked })
                }
                className="h-4 w-4 rounded border-[#B5C5D9] accent-[#0174BE]"
              />
              <span>Wajib tag akun berbeda (anti-duplikat tag)</span>
            </label>

            <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-medium text-[#0C356A]">
              <input
                type="checkbox"
                checked={rules.disallowSelfTag}
                onChange={(e) =>
                  onRulesChange({ ...rules, disallowSelfTag: e.target.checked })
                }
                className="h-4 w-4 rounded border-[#B5C5D9] accent-[#0174BE]"
              />
              <span>Abaikan tag diri sendiri</span>
            </label>

            <label className="inline-flex cursor-pointer items-center gap-2 text-sm font-medium text-[#0C356A]">
              <input
                type="checkbox"
                checked={rules.disallowSponsorTag}
                onChange={(e) =>
                  onRulesChange({ ...rules, disallowSponsorTag: e.target.checked })
                }
                className="h-4 w-4 rounded border-[#B5C5D9] accent-[#0174BE]"
              />
              <span>Abaikan tag akun sponsor</span>
            </label>
          </div>
        </div>
      </section>

      {/* Right: 5 Accounts to Follow */}
      <section className="lg:col-span-5 flex flex-col gap-4 border-t border-[#E5DAC1] pt-6 lg:border-l lg:border-t-0 lg:pl-8 lg:pt-0">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
              <span className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-[#0174BE] font-mono text-xs font-bold text-white">
                02
              </span>
              <h2 className="text-lg font-bold tracking-tight text-[#0C356A]">
                Akun Wajib Follow ({sponsors.length})
              </h2>
            </div>
            <p className="mt-1 text-sm text-[#455D7E]">
              Upload file followers resmi IG untuk cek otomatis, atau biarkan kosong untuk cek manual di tabel.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowGuide(true)}
            className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[#0174BE]/25 bg-[#E8F4FC] px-2.5 py-1.5 text-xs font-semibold text-[#0174BE] transition-colors hover:bg-[#D5ECFA] active:scale-[0.98]"
          >
            <HelpCircle className="h-3.5 w-3.5" />
            <span>Cara Export</span>
          </button>
        </div>

        <div className="divide-y divide-[#E9EEF5] overflow-hidden rounded-2xl border border-[#D6E0EC] bg-white shadow-[0_2px_10px_rgba(12,53,106,0.04)]">
          {sponsors.map((sp, idx) => {
            const cleanHandle = normalizeHandle(sp.handle);
            const hasFile = sp.followerCount > 0;
            const err = uploadErrors[sp.id];

            return (
              <div key={sp.id} className="p-3.5">
                <div className="flex items-center gap-2">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-[#FFF0CE] font-mono text-xs font-bold text-[#0C356A] tabular-nums">
                    {idx + 1}
                  </span>
                  <div className="relative flex-1">
                    <span className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 font-mono text-sm font-semibold text-[#0174BE]">
                      @
                    </span>
                    <input
                      type="text"
                      value={sp.handle}
                      onChange={(e) => onSponsorHandleChange(sp.id, e.target.value)}
                      placeholder={`akun_wajib_${idx + 1}`}
                      aria-label={`Username akun wajib follow ke-${idx + 1}`}
                      className="w-full rounded-xl border border-[#D6E0EC] bg-[#FFFBF2] py-1.5 pl-7 pr-2.5 text-sm font-medium text-[#0C356A] placeholder:text-[#8CA0BA] focus:border-[#0174BE] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0174BE]/20"
                    />
                  </div>
                  {sponsors.length > 1 && (
                    <button
                      type="button"
                      onClick={() => onRemoveSponsor(sp.id)}
                      aria-label={`Hapus akun ${cleanHandle || idx + 1}`}
                      className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#6B7E99] transition-colors hover:bg-[#FEF2F2] hover:text-[#BE2323] active:scale-[0.97]"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>

                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 pl-8">
                  {hasFile ? (
                    <div className="flex items-center gap-2 text-xs">
                      <span className="inline-flex items-center gap-1 rounded-md bg-[#ECFDF5] px-2 py-0.5 font-semibold text-[#157347] tabular-nums">
                        <CheckCircle2 className="h-3 w-3" />
                        Auto: {sp.followerCount.toLocaleString("id-ID")} followers
                      </span>
                      <button
                        type="button"
                        onClick={() => onClearFollowers(sp.id)}
                        className="text-[#5A708F] hover:text-[#BE2323] hover:underline"
                      >
                        Hapus file
                      </button>
                    </div>
                  ) : (
                    <span className="text-xs text-[#5A708F]">
                      Mode: Cek manual di tabel
                    </span>
                  )}

                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#D6E0EC] bg-[#F7FAFD] px-2.5 py-1 text-xs font-semibold text-[#0C356A] transition-colors hover:border-[#0174BE]/40 hover:bg-[#E8F4FC] hover:text-[#0174BE] active:scale-[0.98]">
                    <Upload className="h-3 w-3" />
                    <span>{hasFile ? "Ganti file" : "Upload followers"}</span>
                    <input
                      type="file"
                      accept=".json,.html,.htm,.csv,.txt"
                      onChange={(e) => handleFollowerFile(sp.id, e)}
                      className="sr-only"
                    />
                  </label>
                </div>

                {err && (
                  <p className="mt-1.5 pl-8 text-xs font-medium text-[#BE2323]" role="alert">
                    {err}
                  </p>
                )}
              </div>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <button
            type="button"
            onClick={onAddSponsor}
            className="inline-flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-sm font-semibold text-[#0174BE] transition-colors hover:bg-[#E8F4FC] hover:text-[#0C356A]"
          >
            <Plus className="h-4 w-4" />
            <span>Tambah akun lain</span>
          </button>

          <button
            type="button"
            onClick={onContinueToTable}
            disabled={parsedCommentCount === 0}
            className="inline-flex items-center justify-center rounded-xl bg-[#0174BE] px-5 py-2.5 text-sm font-bold text-white shadow-[0_2px_0_#0C356A] transition-colors hover:bg-[#015E9A] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-45 disabled:shadow-none"
          >
            Lihat Daftar Peserta →
          </button>
        </div>
      </section>

      <NativeDialog
        open={showGuide}
        onClose={() => setShowGuide(false)}
        title="Cara Export Daftar Followers Resmi Instagram"
      >
        <ol className="list-decimal space-y-2.5 pl-5 text-sm leading-relaxed text-[#455D7E]">
          <li>
            Buka aplikasi atau web Instagram, masuk ke{" "}
            <strong className="font-semibold text-[#0C356A]">
              Settings → Accounts Center
            </strong>
            .
          </li>
          <li>
            Pilih{" "}
            <strong className="font-semibold text-[#0C356A]">
              Your information and permissions → Download your information
            </strong>
            .
          </li>
          <li>
            Pilih akun yang ingin dicek, klik{" "}
            <strong className="font-semibold text-[#0C356A]">
              Some of your information
            </strong>{" "}
            lalu centang bagian{" "}
            <strong className="font-semibold text-[#0C356A]">
              Followers and following
            </strong>
            .
          </li>
          <li>
            Pilih format <strong className="font-semibold text-[#0C356A]">JSON</strong>{" "}
            (atau HTML) dan rentang waktu{" "}
            <strong className="font-semibold text-[#0C356A]">All time</strong>.
          </li>
          <li>
            Setelah file ZIP diunduh, ekstrak dan upload file{" "}
            <code className="rounded bg-[#FFF0CE] px-1.5 py-0.5 font-mono text-xs text-[#0C356A]">
              followers_1.json
            </code>{" "}
            ke akun yang sesuai di aplikasi ini. Semua diproses lokal di browser Anda.
          </li>
        </ol>
      </NativeDialog>
    </div>
  );
}
