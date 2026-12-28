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

export interface SourceShallow {
  id?: number | string
  source_type: SourceType
  source_id: string
  title: string | null
  creator_name: string | null
  thumbnail?: string | null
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
  created_at?: string | null
}

export interface PlaylistDetail extends PlaylistShallow {
  tracks: PlaylistTrack[]
  questions?: string[]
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
