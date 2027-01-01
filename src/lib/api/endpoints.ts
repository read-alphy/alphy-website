import { type ApiFetchOptions, apiFetch } from '@/lib/api/client'
import { API_URL } from '@/lib/config'
import {
  type Answer,
  type CheckoutUrlResponse,
  type OutcomePacksResponse,
  type PlaylistCreateInput,
  type PlaylistDetail,
  type PlaylistShallow,
  type PlaylistTracksPage,
  type PlaylistUpdateInput,
  type ResearchCreateRequest,
  type ResearchRunDetail,
  type ResearchRunSummary,
  type SandboxHistoryItem,
  type SitemapResponse,
  type SourceDetail,
  type SourceShallow,
  type SourceType,
  type SpokenSearchResponse,
  type StatsResponse,
  type SummaryItem,
  type TopicsCatalogResponse,
  type UserMetadata,
  type UserStatus,
} from '@/types/api'

export type EndpointFetchOptions = Pick<
  ApiFetchOptions,
  'timeoutMs' | 'next' | 'cache' | 'signal' | 'auth'
>

export function getStats(fetchOptions?: EndpointFetchOptions): Promise<StatsResponse> {
  return apiFetch<StatsResponse>('/stats', {
    auth: 'none',
    ...fetchOptions,
  })
}

export function getTopicsCatalog(
  fetchOptions?: EndpointFetchOptions,
): Promise<TopicsCatalogResponse> {
  return apiFetch<TopicsCatalogResponse>('/topics/', {
    auth: 'none',
    ...fetchOptions,
  })
}

export type OnlyMyFilter = 'submits' | 'uploads' | 'bookmarks'

export interface GetSourcesParams {
  source_type?: SourceType
  lang?: string
  topic?: string
  q?: string
  limit?: number
  offset?: number
  only_my?: OnlyMyFilter
}

export function getSources(
  params: GetSourcesParams = {},
  fetchOptions?: EndpointFetchOptions,
): Promise<SourceShallow[]> {
  return apiFetch<SourceShallow[]>('/sources/', {
    auth: params.only_my ? 'required' : 'optional',
    query: {
      q: params.q,
      limit: params.limit,
      offset: params.offset,
      only_my: params.only_my,
      source_type: params.source_type,
      lang: params.lang,
      topic: params.topic,
    },
    ...fetchOptions,
  })
}

export interface SearchSpokenMomentsParams {
  q: string
  limit?: number
  offset?: number
  source_type?: SourceType
  lang?: string
  topic?: string
}

export function searchSpokenMoments(
  params: SearchSpokenMomentsParams,
  fetchOptions?: EndpointFetchOptions,
): Promise<SpokenSearchResponse> {
  return apiFetch<SpokenSearchResponse>('/sources/search', {
    auth: 'optional',
    query: {
      q: params.q,
      limit: params.limit,
      offset: params.offset,
      source_type: params.source_type,
      lang: params.lang,
      topic: params.topic,
    },
    ...fetchOptions,
  })
}

export interface GetSitemapParams {
  limit?: number
  offset?: number
}

export function getSitemapData(
  params: GetSitemapParams = {},
  fetchOptions?: EndpointFetchOptions,
): Promise<SitemapResponse> {
  return apiFetch<SitemapResponse>('/sources/sitemap', {
    auth: 'none',
    query: {
      limit: params.limit,
      offset: params.offset,
    },
    ...fetchOptions,
  })
}

export function getSourceDetail(
  sourceType: SourceType,
  sourceId: string,
  fetchOptions?: EndpointFetchOptions,
): Promise<SourceDetail> {
  return apiFetch<SourceDetail>(
    `/sources/${encodeURIComponent(sourceType)}/${encodeURIComponent(sourceId)}`,
    {
      auth: sourceType === 'up' ? 'required' : 'optional',
      ...fetchOptions,
    },
  )
}

export interface SourceMediaResponse {
  source_type: SourceType
  source_id: string
  media_url: string | null
  seekable: boolean
}

export function getSourceMedia(
  sourceType: SourceType,
  sourceId: string,
  fetchOptions?: EndpointFetchOptions,
): Promise<SourceMediaResponse> {
  return apiFetch<SourceMediaResponse>(
    `/sources/${encodeURIComponent(sourceType)}/${encodeURIComponent(sourceId)}/media`,
    {
      auth: sourceType === 'up' ? 'required' : 'optional',
      ...fetchOptions,
    },
  )
}

export function submitSourceUrl(url: string): Promise<SourceDetail> {
  return apiFetch<SourceDetail>('/sources/', {
    method: 'POST',
    auth: 'required',
    body: { url },
  })
}

export function requestSourceTranslation(
  sourceType: SourceType,
  sourceId: string,
  lang: string,
): Promise<SummaryItem> {
  return apiFetch<SummaryItem>(
    `/sources/${encodeURIComponent(sourceType)}/${encodeURIComponent(sourceId)}`,
    {
      method: 'POST',
      auth: 'required',
      query: { lang },
    },
  )
}

export function askSourceQuestion(
  sourceType: SourceType,
  sourceId: string,
  question: string,
  signal?: AbortSignal,
): Promise<Answer> {
  return apiFetch<Answer>(
    `/sources/${encodeURIComponent(sourceType)}/${encodeURIComponent(sourceId)}/question`,
    {
      method: 'POST',
      auth: 'optional',
      contentType: 'text/plain',
      body: question,
      signal,
      timeoutMs: 45000,
    },
  )
}

export function getBookmarkStatus(
  sourceType: SourceType,
  sourceId: string,
): Promise<{ is_bookmark: boolean }> {
  return apiFetch<{ is_bookmark: boolean }>(
    `/sources/${encodeURIComponent(sourceType)}/${encodeURIComponent(sourceId)}/bookmark`,
    {
      auth: 'required',
    },
  )
}

export function setBookmarkStatus(
  sourceType: SourceType,
  sourceId: string,
  bookmark: boolean,
): Promise<void> {
  return apiFetch<void>(
    `/sources/${encodeURIComponent(sourceType)}/${encodeURIComponent(sourceId)}/bookmark`,
    {
      method: 'PATCH',
      auth: 'required',
      query: { bookmark },
    },
  )
}

export function setSourceVisibility(
  sourceType: SourceType,
  sourceId: string,
  isPublic: boolean,
): Promise<void> {
  return apiFetch<void>(
    `/sources/${encodeURIComponent(sourceType)}/${encodeURIComponent(sourceId)}/visibility`,
    {
      method: 'PATCH',
      auth: 'required',
      query: { visibility: isPublic },
    },
  )
}

export interface GetPlaylistsParams {
  limit?: number
  offset?: number
  only_my?: boolean
  topic?: string
  q?: string
}

export function getPlaylists(
  params: GetPlaylistsParams = {},
  fetchOptions?: EndpointFetchOptions,
): Promise<PlaylistShallow[]> {
  return apiFetch<PlaylistShallow[]>('/playlists/', {
    auth: params.only_my ? 'required' : 'optional',
    query: {
      limit: params.limit,
      offset: params.offset,
      only_my: params.only_my,
      topic: params.topic,
      q: params.q,
    },
    ...fetchOptions,
  })
}

export interface GetPlaylistDetailParams {
  nof_questions?: number
  tracks_limit?: number
  tracks_offset?: number
}

export function getPlaylistDetail(
  uid: string,
  params: GetPlaylistDetailParams = {},
  fetchOptions?: EndpointFetchOptions,
): Promise<PlaylistDetail> {
  return apiFetch<PlaylistDetail>(`/playlists/${encodeURIComponent(uid)}`, {
    auth: 'optional',
    query: {
      nof_questions: params.nof_questions,
      tracks_limit: params.tracks_limit,
      tracks_offset: params.tracks_offset,
    },
    ...fetchOptions,
  }).then((arc) => ({ ...arc, tracks: arc.tracks ?? [] }))
}

export interface GetPlaylistTracksParams {
  limit?: number
  offset?: number
  q?: string
}

export function getPlaylistTracks(
  uid: string,
  params: GetPlaylistTracksParams = {},
  fetchOptions?: EndpointFetchOptions,
): Promise<PlaylistTracksPage> {
  return apiFetch<PlaylistTracksPage>(`/playlists/${encodeURIComponent(uid)}/tracks`, {
    auth: 'optional',
    query: {
      limit: params.limit,
      offset: params.offset,
      q: params.q,
    },
    ...fetchOptions,
  }).then((page) => ({
    tracks: Array.isArray(page.tracks) ? page.tracks : [],
    total: typeof page.total === 'number' ? page.total : 0,
    has_more: Boolean(page.has_more),
  }))
}

export function createPlaylist(input: PlaylistCreateInput): Promise<{ uid: string }> {
  return apiFetch<{ uid: string }>('/playlists/', {
    method: 'POST',
    auth: 'required',
    body: {
      name: input.name,
      description: input.description,
      sources: input.sources,
      is_public: input.is_public ?? false,
    },
  })
}

export function updatePlaylist(
  uid: string,
  input: PlaylistUpdateInput,
): Promise<{ uid: string }> {
  return apiFetch<{ uid: string }>(`/playlists/${encodeURIComponent(uid)}`, {
    method: 'PATCH',
    auth: 'required',
    body: {
      name: input.name,
      description: input.description,
      sources: input.sources,
    },
  })
}

export function deletePlaylist(uid: string): Promise<void> {
  return apiFetch<void>(`/playlists/${encodeURIComponent(uid)}`, {
    method: 'DELETE',
    auth: 'required',
  })
}

export function setPlaylistVisibility(uid: string, isPublic: boolean): Promise<void> {
  return apiFetch<void>(`/playlists/${encodeURIComponent(uid)}/visibility`, {
    method: 'PATCH',
    auth: 'required',
    query: { visibility: isPublic },
  })
}

export function askPlaylistQuestion(
  uid: string,
  question: string,
  lang?: string,
  signal?: AbortSignal,
): Promise<Answer> {
  return apiFetch<Answer>(`/playlists/${encodeURIComponent(uid)}/question`, {
    method: 'POST',
    auth: 'optional',
    contentType: 'text/plain',
    body: question,
    query: { lang },
    signal,
    timeoutMs: 45000,
  })
}

export interface AskMyLibraryQuestionParams {
  lang?: string
  include_bookmarks?: boolean
}

export function askMyLibraryQuestion(
  question: string,
  params: AskMyLibraryQuestionParams = {},
  signal?: AbortSignal,
): Promise<Answer> {
  return apiFetch<Answer>('/playlists/my/question', {
    method: 'POST',
    auth: 'required',
    contentType: 'text/plain',
    body: question,
    query: {
      lang: params.lang,
      include_bookmarks: params.include_bookmarks,
    },
    signal,
    timeoutMs: 45000,
  })
}

export interface PaginationParams {
  limit?: number
  offset?: number
}

export function getSandboxHistory(
  params: PaginationParams = {},
  fetchOptions?: EndpointFetchOptions | AbortSignal,
): Promise<SandboxHistoryItem[]> {
  const options =
    fetchOptions instanceof AbortSignal ? { signal: fetchOptions } : fetchOptions
  return apiFetch<SandboxHistoryItem[]>('/sandbox/', {
    auth: 'required',
    query: {
      limit: params.limit,
      offset: params.offset,
    },
    ...options,
  })
}

export function getSourceSandboxHistory(
  sourceType: SourceType,
  sourceId: string,
  params: PaginationParams = {},
  fetchOptions?: EndpointFetchOptions | AbortSignal,
): Promise<SandboxHistoryItem[]> {
  const options =
    fetchOptions instanceof AbortSignal ? { signal: fetchOptions } : fetchOptions
  return apiFetch<SandboxHistoryItem[]>(
    `/sandbox/${encodeURIComponent(sourceType)}/${encodeURIComponent(sourceId)}`,
    {
      auth: 'required',
      query: {
        limit: params.limit,
        offset: params.offset,
      },
      ...options,
    },
  )
}

export function getPaymentStatus(forceRefresh = false): Promise<UserStatus> {
  return apiFetch<UserStatus>('/payments/status', {
    auth: 'required',
    query: { force_refresh: forceRefresh },
  })
}

export type PaidPackId = 'starter' | 'builder' | 'operator'

export interface CreditCheckoutParams {
  quantity?: number
  pack_id?: PaidPackId
  coupon?: string
  promotion_code?: string
}

export function getOutcomePacks(
  fetchOptions?: EndpointFetchOptions,
): Promise<OutcomePacksResponse> {
  return apiFetch<OutcomePacksResponse>('/payments/packs', {
    auth: 'none',
    ...fetchOptions,
  })
}

export function createCreditCheckout(
  params: CreditCheckoutParams = {},
): Promise<CheckoutUrlResponse> {
  return apiFetch<CheckoutUrlResponse>('/payments/v2/credit', {
    method: 'POST',
    auth: 'required',
    query: {
      quantity: params.quantity,
      pack_id: params.pack_id,
      coupon: params.coupon,
      promotion_code: params.promotion_code,
    },
  })
}

export interface SubscriptionCheckoutParams {
  subscription_period: 'monthly' | 'yearly'
  tolt_referral?: string
  coupon?: string
  promotion_code?: string
}

export function createSubscriptionCheckout(
  params: SubscriptionCheckoutParams,
): Promise<CheckoutUrlResponse> {
  return apiFetch<CheckoutUrlResponse>('/payments/v2/subscription', {
    method: 'POST',
    auth: 'required',
    query: {
      subscription_period: params.subscription_period,
      tolt_referral: params.tolt_referral,
      coupon: params.coupon,
      promotion_code: params.promotion_code,
    },
  })
}

export function saveUserMetadata(metadata: UserMetadata): Promise<UserMetadata> {
  return apiFetch<UserMetadata>('/fe-metadata/', {
    method: 'POST',
    auth: 'required',
    body: metadata,
  })
}

export interface CreateResearchRunOptions extends EndpointFetchOptions {
  asyncRun?: boolean
}

export function createResearchRun(
  payload: ResearchCreateRequest,
  options: CreateResearchRunOptions = {},
): Promise<ResearchRunDetail> {
  const { asyncRun, ...fetchOptions } = options
  return apiFetch<ResearchRunDetail>('/research/', {
    method: 'POST',
    auth: 'optional',
    query: {
      async_run: asyncRun ? true : undefined,
    },
    body: payload,
    timeoutMs: asyncRun ? 20_000 : 90_000,
    ...fetchOptions,
  })
}

export function getResearchEventsUrl(runId: string): string {
  return `${API_URL.replace(/\/$/, '')}/research/${encodeURIComponent(runId)}/events`
}

export function getFeaturedResearchRuns(
  limit = 6,
  fetchOptions?: EndpointFetchOptions,
): Promise<ResearchRunSummary[]> {
  return apiFetch<ResearchRunSummary[]>('/research/featured', {
    auth: 'none',
    query: { limit },
    ...fetchOptions,
  })
}

export function getResearchRun(
  runId: string,
  fetchOptions?: EndpointFetchOptions,
): Promise<ResearchRunDetail> {
  return apiFetch<ResearchRunDetail>(`/research/${encodeURIComponent(runId)}`, {
    auth: 'optional',
    ...fetchOptions,
  })
}

export function getResearchExportUrl(
  runId: string,
  format: 'markdown' | 'notion' | 'readwise' | 'csv',
): string {
  return `${API_URL.replace(/\/$/, '')}/research/${encodeURIComponent(runId)}/export?format=${encodeURIComponent(format)}`
}
