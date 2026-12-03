import type {
  EvaluatedEntry,
  FollowCheckState,
  ManualFollowMap,
  RawComment,
  RuleConfig,
  SponsorAccount,
} from "./types";

/**
 * Normalize an Instagram handle: strip leading @, trim whitespace, lowercase.
 */
export function normalizeHandle(input: string): string {
  return input
    .trim()
    .replace(/^@+/, "")
    .replace(/^https?:\/\/(www\.)?instagram\.com\//i, "")
    .replace(/[/?#].*$/, "")
    .replace(/\.+$/, "")
    .toLowerCase();
}

/**
 * Extract all @mentions from a comment text.
 */
export function extractMentions(text: string): string[] {
  const regex = /(?:^|[^a-zA-Z0-9._])@([a-zA-Z0-9._]{1,30})/g;
  const mentions: string[] = [];
  let match: RegExpExecArray | null;
  while ((match = regex.exec(text)) !== null) {
    const cleaned = match[1].replace(/\.+$/, "").toLowerCase();
    if (cleaned.length > 0) {
      mentions.push(cleaned);
    }
  }
  return mentions;
}

/**
 * RFC-4180 style CSV/TSV parser that handles quoted fields and embedded newlines.
 */
function parseDelimitedTable(input: string, delimiter: string): string[][] {
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentField = "";
  let inQuotes = false;

  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    const next = input[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        currentField += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        currentField += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === delimiter) {
        currentRow.push(currentField.trim());
        currentField = "";
      } else if (ch === "\r" && next === "\n") {
        currentRow.push(currentField.trim());
        rows.push(currentRow);
        currentRow = [];
        currentField = "";
        i++;
      } else if (ch === "\n" || ch === "\r") {
        currentRow.push(currentField.trim());
        rows.push(currentRow);
        currentRow = [];
        currentField = "";
      } else {
        currentField += ch;
      }
    }
  }

  if (currentField.length > 0 || currentRow.length > 0) {
    currentRow.push(currentField.trim());
    rows.push(currentRow);
  }

  return rows.filter((row) => row.some((cell) => cell.length > 0));
}

function detectDelimiter(sampleLine: string): string | null {
  const candidates = ["\t", ",", ";"];
  let best: string | null = null;
  let bestCount = 0;
  for (const delim of candidates) {
    const count = sampleLine.split(delim).length - 1;
    if (count > bestCount) {
      bestCount = count;
      best = delim;
    }
  }
  return bestCount >= 1 ? best : null;
}

/**
 * Parse raw comments from JSON, CSV/TSV, or plain text lines.
 * Supported plain text patterns:
 *   - "username: komentar @a @b @c @d @e"
 *   - "@username komentar @a @b @c @d @e"
 *   - "username\tkomentar..."
 */
export function parseCommentsInput(raw: string): {
  comments: RawComment[];
  detectedFormat: "json" | "csv" | "text";
  error?: string;
} {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { comments: [], detectedFormat: "text" };
  }

  // 1. Try JSON
  if (trimmed.startsWith("[") || trimmed.startsWith("{")) {
    try {
      const parsed = JSON.parse(trimmed);
      const list: unknown[] = Array.isArray(parsed)
        ? parsed
        : Array.isArray(parsed.comments)
          ? parsed.comments
          : Array.isArray(parsed.data)
            ? parsed.data
            : [];

      if (list.length > 0) {
        const comments: RawComment[] = [];
        list.forEach((item, idx) => {
          if (!item || typeof item !== "object") return;
          const rec = item as Record<string, unknown>;
          const rawUser =
            rec.username ??
            rec.user ??
            rec.ownerUsername ??
            rec.author ??
            (typeof rec.owner === "object" && rec.owner !== null
              ? (rec.owner as Record<string, unknown>).username
              : undefined) ??
            "";
          const rawText =
            rec.text ?? rec.comment ?? rec.body ?? rec.message ?? rec.komentar ?? "";
          const username = normalizeHandle(String(rawUser));
          const text = String(rawText).trim();
          if (username && text) {
            comments.push({
              id: `c-${idx + 1}`,
              username,
              text,
              timestamp: rec.timestamp ? String(rec.timestamp) : undefined,
            });
          }
        });

        if (comments.length > 0) {
          return { comments, detectedFormat: "json" };
        }
      }
      return {
        comments: [],
        detectedFormat: "json",
        error:
          "JSON terbaca, tetapi tidak ditemukan field username & text/comment yang valid.",
      };
    } catch {
      return {
        comments: [],
        detectedFormat: "json",
        error: "Format JSON tidak valid. Periksa tanda kurung atau koma.",
      };
    }
  }

  // 2. Check if CSV / TSV
  const firstLine = trimmed.split(/\r?\n/)[0] ?? "";
  const delimiter = detectDelimiter(firstLine);
  const looksLikeColonText =
    /^[a-zA-Z0-9._@]{2,35}\s*:\s+/.test(firstLine) && delimiter !== "\t";

  if (delimiter && !looksLikeColonText) {
    const rows = parseDelimitedTable(trimmed, delimiter);
    if (rows.length > 0) {
      const header = rows[0].map((h) => h.toLowerCase().trim());
      const userColIdx = header.findIndex((h) =>
        ["username", "user", "author", "owner", "akun", "handle", "nama"].some(
          (k) => h.includes(k)
        )
      );
      const textColIdx = header.findIndex((h) =>
        ["comment", "text", "komentar", "body", "message", "isi"].some((k) =>
          h.includes(k)
        )
      );

      const hasHeader = userColIdx !== -1 || textColIdx !== -1;
      const uIdx = userColIdx !== -1 ? userColIdx : 0;
      const tIdx = textColIdx !== -1 ? textColIdx : uIdx === 0 ? 1 : 0;
      const startRow = hasHeader ? 1 : 0;

      const comments: RawComment[] = [];
      for (let i = startRow; i < rows.length; i++) {
        const row = rows[i];
        const username = normalizeHandle(row[uIdx] ?? "");
        const text = (row[tIdx] ?? "").trim();
        if (username && text) {
          comments.push({
            id: `c-${comments.length + 1}`,
            username,
            text,
          });
        }
      }

      if (comments.length > 0) {
        return { comments, detectedFormat: "csv" };
      }
    }
  }

  // 3. Fallback: Plain text line-by-line
  const lines = trimmed.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const comments: RawComment[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    // Pattern A: "username: komentar..." or "@username: komentar..."
    const colonMatch = line.match(/^@?([a-zA-Z0-9._]{1,30})\s*[:|-]\s+(.+)$/);
    if (colonMatch) {
      comments.push({
        id: `c-${comments.length + 1}`,
        username: normalizeHandle(colonMatch[1]),
        text: colonMatch[2].trim(),
      });
      continue;
    }

    // Pattern B: "@username komentar..."
    const spaceMatch = line.match(/^@([a-zA-Z0-9._]{1,30})\s+(.+)$/);
    if (spaceMatch) {
      comments.push({
        id: `c-${comments.length + 1}`,
        username: normalizeHandle(spaceMatch[1]),
        text: spaceMatch[2].trim(),
      });
      continue;
    }

    // Pattern C: "username" on one line, comment text on the next line (IG web copy-paste)
    const bareHandle = line.match(/^@?([a-zA-Z0-9._]{1,30})$/);
    if (bareHandle && i + 1 < lines.length) {
      const nextLine = lines[i + 1];
      if (!/^@?([a-zA-Z0-9._]{1,30})$/.test(nextLine)) {
        comments.push({
          id: `c-${comments.length + 1}`,
          username: normalizeHandle(bareHandle[1]),
          text: nextLine,
        });
        i++;
      }
    }
  }

  if (comments.length === 0) {
    return {
      comments: [],
      detectedFormat: "text",
      error:
        "Tidak ada komentar yang bisa dibaca. Gunakan format 'username: komentar @a @b @c @d @e', CSV (username,komentar), atau JSON.",
    };
  }

  return { comments, detectedFormat: "text" };
}

/**
 * Parse Instagram official followers export (JSON / HTML) or plain CSV/TXT username list.
 */
export function parseFollowersFile(
  content: string,
  fileName: string
): { followers: Set<string>; error?: string } {
  const followers = new Set<string>();
  const trimmed = content.trim();
  if (!trimmed) {
    return { followers, error: "File kosong." };
  }

  const lowerName = fileName.toLowerCase();

  // 1. JSON (Instagram official followers_1.json or array of strings/objects)
  if (lowerName.endsWith(".json") || trimmed.startsWith("[") || trimmed.startsWith("{")) {
    try {
      const parsed = JSON.parse(trimmed);
      const extractFromArray = (arr: unknown[]) => {
        for (const item of arr) {
          if (typeof item === "string") {
            const h = normalizeHandle(item);
            if (h) followers.add(h);
          } else if (item && typeof item === "object") {
            const rec = item as Record<string, unknown>;
            if (Array.isArray(rec.string_list_data)) {
              for (const entry of rec.string_list_data) {
                if (entry && typeof entry === "object") {
                  const val = (entry as Record<string, unknown>).value;
                  if (typeof val === "string") {
                    const h = normalizeHandle(val);
                    if (h) followers.add(h);
                  }
                }
              }
            }
            const direct =
              rec.username ?? rec.value ?? rec.handle ?? rec.user ?? rec.name;
            if (typeof direct === "string") {
              const h = normalizeHandle(direct);
              if (h) followers.add(h);
            }
          }
        }
      };

      if (Array.isArray(parsed)) {
        extractFromArray(parsed);
      } else if (parsed && typeof parsed === "object") {
        const obj = parsed as Record<string, unknown>;
        for (const val of Object.values(obj)) {
          if (Array.isArray(val)) {
            extractFromArray(val);
          }
        }
      }

      if (followers.size === 0) {
        return {
          followers,
          error:
            "File JSON terbaca, tetapi tidak ditemukan daftar username followers.",
        };
      }
      return { followers };
    } catch {
      return { followers, error: "File JSON gagal dibaca." };
    }
  }

  // 2. HTML (Instagram official followers_1.html)
  if (lowerName.endsWith(".html") || lowerName.endsWith(".htm") || trimmed.includes("<a ")) {
    const linkRegex = /instagram\.com\/(?:_u\/)?([a-zA-Z0-9._]{1,30})/gi;
    let match: RegExpExecArray | null;
    while ((match = linkRegex.exec(trimmed)) !== null) {
      const h = normalizeHandle(match[1]);
      if (h && !["p", "reel", "stories", "explore", "accounts"].includes(h)) {
        followers.add(h);
      }
    }
    if (followers.size > 0) {
      return { followers };
    }
  }

  // 3. CSV / TXT (one username per line, or first column of CSV)
  const lines = trimmed.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i].trim();
    if (!rawLine) continue;
    const firstCell = rawLine.split(/[,;\t]/)[0]?.replace(/^"|"$/g, "") ?? "";
    const h = normalizeHandle(firstCell);
    if (i === 0 && ["username", "user", "handle", "followers", "akun"].includes(h)) {
      continue;
    }
    if (h && /^[a-z0-9._]{1,30}$/.test(h)) {
      followers.add(h);
    }
  }

  if (followers.size === 0) {
    return {
      followers,
      error: "Tidak ada username valid yang ditemukan dalam file.",
    };
  }

  return { followers };
}

function validateTagsForUser(
  username: string,
  extractedTags: string[],
  rules: RuleConfig,
  sponsorHandlesSet: Set<string>
): { validTags: string[]; passed: boolean; reason?: string } {
  let working = [...extractedTags];
  const reasons: string[] = [];

  if (rules.disallowSelfTag) {
    const before = working.length;
    working = working.filter((t) => t !== username);
    if (working.length < before && working.length < rules.minTags) {
      reasons.push("tag diri sendiri tidak dihitung");
    }
  }

  if (rules.disallowSponsorTag && sponsorHandlesSet.size > 0) {
    const before = working.length;
    working = working.filter((t) => !sponsorHandlesSet.has(t));
    if (working.length < before && working.length < rules.minTags) {
      reasons.push("tag akun sponsor tidak dihitung");
    }
  }

  if (rules.requireUniqueTags) {
    const unique = Array.from(new Set(working));
    if (unique.length < working.length && unique.length < rules.minTags) {
      reasons.push("ada tag akun yang sama berulang");
    }
    working = unique;
  }

  const passed = working.length >= rules.minTags;
  if (!passed) {
    const base = `Baru ${working.length}/${rules.minTags} tag valid`;
    return {
      validTags: working,
      passed: false,
      reason: reasons.length > 0 ? `${base} (${reasons.join(", ")})` : base,
    };
  }

  return { validTags: working, passed: true };
}

/**
 * Evaluate all comments against tag rules, duplicate policy, and 5-account follow lists.
 */
export function evaluateParticipants(
  comments: RawComment[],
  sponsors: SponsorAccount[],
  followerSets: Record<string, Set<string>>,
  manualChecks: ManualFollowMap,
  rules: RuleConfig
): EvaluatedEntry[] {
  const activeSponsors = sponsors.filter((s) => normalizeHandle(s.handle).length > 0);
  const sponsorHandlesSet = new Set(
    activeSponsors.map((s) => normalizeHandle(s.handle))
  );

  // Count total comments per username
  const commentsByUser = new Map<string, RawComment[]>();
  for (const c of comments) {
    const u = normalizeHandle(c.username);
    if (!u) continue;
    const arr = commentsByUser.get(u) ?? [];
    arr.push({ ...c, username: u });
    commentsByUser.set(u, arr);
  }

  const buildFollowEval = (username: string) => {
    const followStatus: Record<string, FollowCheckState> = {};
    let followedCount = 0;
    let failedFollowCount = 0;
    let uncheckedFollowCount = 0;

    for (const sp of activeSponsors) {
      const manual = manualChecks[username]?.[sp.id];
      const set = followerSets[sp.id];

      let state: FollowCheckState;
      if (manual === "yes") {
        state = "manual-yes";
      } else if (manual === "no") {
        state = "manual-no";
      } else if (set && set.size > 0) {
        state = set.has(username) ? "auto-yes" : "auto-no";
      } else {
        state = "unchecked";
      }

      followStatus[sp.id] = state;
      if (state === "auto-yes" || state === "manual-yes") {
        followedCount++;
      } else if (state === "auto-no" || state === "manual-no") {
        failedFollowCount++;
      } else {
        uncheckedFollowCount++;
      }
    }

    const allFollowed =
      activeSponsors.length === 0 ||
      (followedCount === activeSponsors.length && failedFollowCount === 0);

    return {
      followStatus,
      followedCount,
      failedFollowCount,
      uncheckedFollowCount,
      allFollowed,
    };
  };

  const deriveOverallStatus = (
    tagPassed: boolean,
    allFollowed: boolean,
    failedFollowCount: number
  ): EvaluatedEntry["overallStatus"] => {
    if (!tagPassed || failedFollowCount > 0) return "disqualified";
    if (allFollowed) return "eligible";
    return "needs-check";
  };

  const entries: EvaluatedEntry[] = [];

  if (rules.duplicatePolicy === "one-per-user") {
    for (const [username, userComments] of commentsByUser.entries()) {
      // Evaluate each comment by this user and pick the best one (passing first, then most valid tags)
      const evaluatedCandidates = userComments.map((c) => {
        const extracted = extractMentions(c.text);
        const tagEval = validateTagsForUser(
          username,
          extracted,
          rules,
          sponsorHandlesSet
        );
        return { comment: c, extracted, tagEval };
      });

      evaluatedCandidates.sort((a, b) => {
        if (a.tagEval.passed !== b.tagEval.passed) {
          return a.tagEval.passed ? -1 : 1;
        }
        return b.tagEval.validTags.length - a.tagEval.validTags.length;
      });

      const best = evaluatedCandidates[0];
      const f = buildFollowEval(username);
      entries.push({
        entryId: best.comment.id,
        username,
        rawText: best.comment.text,
        commentCountByUser: userComments.length,
        extractedTags: best.extracted,
        validTags: best.tagEval.validTags,
        tagPassed: best.tagEval.passed,
        tagFailReason: best.tagEval.reason,
        ...f,
        overallStatus: deriveOverallStatus(
          best.tagEval.passed,
          f.allFollowed,
          f.failedFollowCount
        ),
      });
    }
  } else if (rules.duplicatePolicy === "merge-tags") {
    for (const [username, userComments] of commentsByUser.entries()) {
      const combinedText = userComments.map((c) => c.text).join(" | ");
      const extracted = extractMentions(combinedText);
      const tagEval = validateTagsForUser(
        username,
        extracted,
        rules,
        sponsorHandlesSet
      );
      const f = buildFollowEval(username);
      entries.push({
        entryId: `merged-${username}`,
        username,
        rawText: combinedText,
        commentCountByUser: userComments.length,
        extractedTags: extracted,
        validTags: tagEval.validTags,
        tagPassed: tagEval.passed,
        tagFailReason: tagEval.reason,
        ...f,
        overallStatus: deriveOverallStatus(
          tagEval.passed,
          f.allFollowed,
          f.failedFollowCount
        ),
      });
    }
  } else {
    // allow-multiple: every comment becomes an entry
    for (const c of comments) {
      const username = normalizeHandle(c.username);
      if (!username) continue;
      const userComments = commentsByUser.get(username) ?? [c];
      const extracted = extractMentions(c.text);
      const tagEval = validateTagsForUser(
        username,
        extracted,
        rules,
        sponsorHandlesSet
      );
      const f = buildFollowEval(username);
      entries.push({
        entryId: c.id,
        username,
        rawText: c.text,
        commentCountByUser: userComments.length,
        extractedTags: extracted,
        validTags: tagEval.validTags,
        tagPassed: tagEval.passed,
        tagFailReason: tagEval.reason,
        ...f,
        overallStatus: deriveOverallStatus(
          tagEval.passed,
          f.allFollowed,
          f.failedFollowCount
        ),
      });
    }
  }

  // Sort: eligible first, then needs-check, then disqualified
  const rank: Record<EvaluatedEntry["overallStatus"], number> = {
    eligible: 0,
    "needs-check": 1,
    disqualified: 2,
  };

  entries.sort((a, b) => {
    if (rank[a.overallStatus] !== rank[b.overallStatus]) {
      return rank[a.overallStatus] - rank[b.overallStatus];
    }
    return b.validTags.length - a.validTags.length;
  });

  return entries;
}

/**
 * Export evaluated entries to a downloadable CSV string.
 */
export function buildCsvExport(
  entries: EvaluatedEntry[],
  sponsors: SponsorAccount[]
): string {
  const activeSponsors = sponsors.filter((s) => normalizeHandle(s.handle).length > 0);
  const escapeCsv = (val: string) => {
    if (/[",\n\r]/.test(val)) {
      return `"${val.replace(/"/g, '""')}"`;
    }
    return val;
  };

  const headers = [
    "No",
    "Username",
    "Total Komentar User",
    "Jumlah Tag Valid",
    "Daftar Tag Valid",
    "Lolos Tag",
    ...activeSponsors.map((s) => `Follow @${normalizeHandle(s.handle)}`),
    "Status Akhir",
    "Isi Komentar",
  ];

  const statusMap: Record<EvaluatedEntry["overallStatus"], string> = {
    eligible: "LOLOS SEMUA",
    "needs-check": "PERLU CEK FOLLOW",
    disqualified: "GUGUR",
  };

  const followLabel: Record<FollowCheckState, string> = {
    "auto-yes": "YA (Auto)",
    "manual-yes": "YA (Manual)",
    "auto-no": "TIDAK (Auto)",
    "manual-no": "TIDAK (Manual)",
    unchecked: "BELUM DICEK",
  };

  const rows = entries.map((entry, idx) => [
    String(idx + 1),
    `@${entry.username}`,
    String(entry.commentCountByUser),
    String(entry.validTags.length),
    entry.validTags.map((t) => `@${t}`).join(" "),
    entry.tagPassed ? "YA" : `TIDAK (${entry.tagFailReason ?? ""})`,
    ...activeSponsors.map((s) => followLabel[entry.followStatus[s.id] ?? "unchecked"]),
    statusMap[entry.overallStatus],
    entry.rawText,
  ]);

  return [headers, ...rows]
    .map((r) => r.map(escapeCsv).join(","))
    .join("\r\n");
}
