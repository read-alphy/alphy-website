export type SourceType = 'yt' | 'sp' | 'x' | 'tw' | 'ap' | 'up'
export const PUBLIC_SOURCE_TYPES = ['yt', 'sp', 'x', 'tw', 'ap'] as const
export const VALID_SOURCE_TYPES = ['yt', 'sp', 'x', 'tw', 'ap', 'up'] as const
export type SourceStatus = 'queued' | 'transcribing' | 'summarizing' | 'ready' | 'failed'

export interface ChapterSummary {
  title?: string | null
  at?: number | string | null
  summary?: string | string[] | null
}

export type SummaryContentShape =
  | string
  | string[]
  | ChapterSummary[]
  | Record<string, ChapterSummary>

export interface SummaryItem {
  lang: string
  complete?: boolean
  key_takeaways?: string[] | null
  summary?: SummaryContentShape | null
  summary_prettified?: SummaryContentShape | null
  key_qa?: Record<string, string | { answer?: string | null; sources?: AnswerSource[] }> | null
}

export interface SpokenPassageSnippet {
  start: number
  end: number
  text: string
}

export interface SourceShallow {
  id?: number | string
  source_type: SourceType
  source_id: string
  title: string | null
  creator_name: string | null
  thumbnail?: string | null
  primary_topic?: string | null
  topics?: string[]
  source_mins?: number | null
  lang?: string | null
  is_public?: boolean
  media_url?: string | null
  added_ts?: string | null
  updated_at?: string | null
  status?: SourceStatus | null
  error_message?: string | null
  submitter_id?: string | null
  summaries?: SummaryItem[]
  matched_passages?: SpokenPassageSnippet[]
}

export interface SourceDetail extends SourceShallow {
  transcript?: string | null
  complete?: boolean
}

export interface AnswerSource {
  source_type?: SourceType
  source_id?: string
  title?: string | null
  creator_name?: string | null
  thumbnail?: string | null
  text: string
  start?: number | string | null
  end?: number | string | null
  at?: number | string | null
  similarity?: number | null
}

export interface Answer {
  answer: string
  sources: AnswerSource[]
}

export interface SpokenSearchHit {
  source_type: SourceType
  source_id: string
  title: string | null
  creator_name: string | null
  thumbnail: string | null
  lang: string | null
  primary_topic?: string | null
  topics?: string[]
  start: number
  end: number
  text: string
  similarity: number
}

export interface SpokenSearchResponse {
  query: string
  total: number
  hits: SpokenSearchHit[]
}

export interface SitemapSourceItem {
  source_type: SourceType
  source_id: string
  updated_at: string | null
}

export interface SitemapResponse {
  sources: SitemapSourceItem[]
  playlists: { uid: string }[]
}

export interface StatsResponse {
  total_mins: number
  public_total_mins?: number
  public_sources_count?: number
  public_arcs_count?: number
}

export interface PlaylistTrack {
  source_type: SourceType
  source_id: string
  title?: string | null
  creator_name?: string | null
  thumbnail?: string | null
  primary_topic?: string | null
  topics?: string[]
  source_mins?: number | null
  source?: SourceShallow
}

export interface PlaylistShallow {
  uid: string
  id?: string
  name: string
  title?: string
  description?: string | null
  user_id?: string
  is_public?: boolean
  is_visible?: boolean
  thumbnail_url?: string | null
  image_url?: string | null
  primary_topic?: string | null
  topics?: string[]
  created_at?: string | null
  tracks_count?: number | null
}

export interface TopicCatalogItem {
  id: string
  domain: string
  label: string
  sources_count: number
  arcs_count: number
}

export interface TopicDomainItem {
  id: string
  label: string
  sources_count: number
  arcs_count: number
  topics: TopicCatalogItem[]
}

export interface TopicsCatalogResponse {
  version: number
  domains: TopicDomainItem[]
}

export interface PlaylistDetail extends PlaylistShallow {
  tracks: PlaylistTrack[]
  questions?: string[]
}

export interface PlaylistTracksPage {
  tracks: PlaylistTrack[]
  total: number
  has_more: boolean
}

export interface PlaylistCreateInput {
  name: string
  description: string
  sources: Array<{ source_type: SourceType; source_id: string }>
  is_public?: boolean
  user_id?: string
}

export interface PlaylistUpdateInput {
  name?: string
  description?: string
  sources?: Array<{ source_type: SourceType; source_id: string }>
  is_public?: boolean
  user_id?: string
}

export type SandboxPresetCommand =
  | 'twitter_thread'
  | 'blog_post'
  | 'executive_brief_composer'
  | 'newsletter_generator'
  | 'highlight_generator'
  | 'get_actionables'
  | 'generate_quizzes'
  | 'keyword_identifier'
  | 'youtube_shorts'
  | 'audiogram'
  | 'video_topic_generator'
  | 'video_description'
  | 'space_idea_generator'
  | 'space_description_generator'
  | 'investment_analysis'
  | 'investment_insight_extractor'

export type SandboxCommand = SandboxPresetCommand | { prompt: string }
export type SandboxManner = 'friend' | 'teacher' | 'marketer' | 'technical' | 'writer' | 'journalist'
export type SandboxDetailLevel = 'low' | 'mid' | 'high'
export type SandboxLengthLevel = 'short' | 'medium' | 'long'

export interface SandboxHistoryItem {
  id?: string | number
  source_type: SourceType
  source_id: string
  title?: string | null
  creator?: string | null
  creator_name?: string | null
  created_at?: string | null
  request: {
    command: SandboxCommand
    manner?: SandboxManner | null
    slider_detail?: SandboxDetailLevel | null
    slider_length?: SandboxLengthLevel | null
    summary_lang?: string | null
  }
  response: string
}

export interface UserStatus {
  current_tier: 'free' | 'basic' | 'premium' | string | null
  customer_id: string | null
  rem_mins_sub_credits: [number, number]
  canceled_at_period_end?: boolean
}

export interface CheckoutUrlResponse {
  url: string
}

export type UserMetadata = Record<string, unknown> & {
  show_welcome_form?: string | boolean
}

export type ResearchMode = 'mini' | 'quick' | 'deep'
export type ResearchStatus =
  | 'planning'
  | 'harvesting'
  | 'triaging'
  | 'synthesizing'
  | 'ready'
  | 'failed'
export type ConflictFlag = 'vc_investor' | 'vendor' | 'operator' | 'analyst' | 'unknown'
export type ClaimType = 'tactic' | 'mistake' | 'number' | 'contrarian'

export interface VerifiedCitation {
  claim_id: string
  source_type: SourceType
  source_id: string
  speaker_full_name: string
  role_and_org: string
  show_title: string
  episode_title: string
  published_date: string
  source_url: string
  alphy_url: string
  media_url?: string | null
  start_sec: number
  end_sec: number
  timestamp_label: string
  quote: string
  raw_context_window: string
  conflict_flag: ConflictFlag
  claim_text: string
  numeric_metric?: string | null
  claim_type: ClaimType
  math_verification_note?: string | null
  math_verified: boolean
}

export interface ActionBullet {
  headline: string
  action: string
  citation_ids: string[]
}

export interface PlaybookSection {
  heading: string
  summary: string
  bullets: ActionBullet[]
}

export interface ContradictionPair {
  topic: string
  operating_variable: string
  position_a: string
  citation_a_id: string
  position_b: string
  citation_b_id: string
  takeaway: string
}

export interface HighlightClip {
  clip_id: string
  title: string
  why_it_matters: string
  citation_id: string
  source_type: SourceType
  source_id: string
  speaker_full_name: string
  show_title: string
  published_date: string
  start_sec: number
  end_sec: number
  duration_sec: number
  media_url?: string | null
  alphy_url: string
}

export interface SourceAuditEntry {
  source_type: SourceType
  source_id: string
  title: string
  creator_name: string
  published_date: string
  selection_status: string
  signal_score?: number | null
  drop_reason?: string | null
  claims_extracted: number
}

export interface ResearchDossier {
  headline: string
  subheadline: string
  executive_answer?: string | null
  answer_language?: string | null
  do_this_tomorrow: ActionBullet[]
  killer_clip?: HighlightClip | null
  playbook_sections: PlaybookSection[]
  expert_contradictions: ContradictionPair[]
  backup_clips: HighlightClip[]
  citations: Record<string, VerifiedCitation>
  sources_checked_log: SourceAuditEntry[]
  methodology_note: string
  math_warnings: string[]
}

export interface ResearchCreateRequest {
  goal_prompt: string
  days_back?: number | null
  speaker_filter?: string | null
  mode?: ResearchMode
  is_public?: boolean
  context_meta?: Record<string, unknown> | null
}

export interface ResearchRunSummary {
  id: string
  goal_prompt: string
  mode: string
  is_public: boolean
  status: ResearchStatus
  candidates_found: number
  transcripts_scanned: number
  sources_selected: number
  playlist_uid?: string | null
  credits_reserved: number
  credits_charged: number
  error_message?: string | null
  created_at: string
  updated_at: string
}

export interface ResearchRunDetail extends ResearchRunSummary {
  context_meta?: Record<string, unknown> | null
  dossier?: ResearchDossier | null
  dossier_markdown?: string | null
  highlight_reel: HighlightClip[]
}

export interface OutcomePack {
  id: string
  name: string
  price_usd: number
  billing_type: 'free' | 'one_time' | 'monthly'
  reports_included: number
  hours_included: number
  minutes_included: number
  expires: boolean
  highlighted: boolean
  tagline: string
  features: string[]
  cta_label: string
}

export interface OutcomePacksResponse {
  currency: string
  auto_refund_sla: string
  packs: OutcomePack[]
}
