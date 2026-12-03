export interface RawComment {
  id: string;
  username: string;
  text: string;
  timestamp?: string;
}

export interface SponsorAccount {
  id: string;
  handle: string;
  fileName?: string;
  followerCount: number;
}

export type DuplicatePolicy =
  | "one-per-user"
  | "allow-multiple"
  | "merge-tags";

export interface RuleConfig {
  minTags: number;
  requireUniqueTags: boolean;
  disallowSelfTag: boolean;
  disallowSponsorTag: boolean;
  duplicatePolicy: DuplicatePolicy;
}

export type FollowCheckState =
  | "auto-yes"
  | "auto-no"
  | "manual-yes"
  | "manual-no"
  | "unchecked";

export type ManualFollowMap = Record<string, Record<string, "yes" | "no">>;

export interface EvaluatedEntry {
  entryId: string;
  username: string;
  rawText: string;
  commentCountByUser: number;
  extractedTags: string[];
  validTags: string[];
  tagPassed: boolean;
  tagFailReason?: string;
  followStatus: Record<string, FollowCheckState>;
  followedCount: number;
  failedFollowCount: number;
  uncheckedFollowCount: number;
  allFollowed: boolean;
  overallStatus: "eligible" | "needs-check" | "disqualified";
}

export interface WinnerRecord {
  id: string;
  entryId: string;
  username: string;
  rawText: string;
  validTags: string[];
  pickedAt: string;
  status: "pending" | "confirmed" | "disqualified";
}
