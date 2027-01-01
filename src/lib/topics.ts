export type TopicDomainId =
  | 'technology'
  | 'crypto'
  | 'business'
  | 'science'
  | 'health'
  | 'society'
  | 'humanities'
  | 'culture'
  | 'lifestyle'
  | 'other'

export type TopicId =
  | 'ai_ml'
  | 'software_dev'
  | 'hardware_robotics'
  | 'cybersecurity_privacy'
  | 'bitcoin_crypto_markets'
  | 'defi_protocols'
  | 'web3_community'
  | 'investing_markets'
  | 'startups_entrepreneurship'
  | 'economics_macro'
  | 'marketing_sales'
  | 'personal_finance_career'
  | 'physics_astronomy'
  | 'biology_nature'
  | 'neuroscience_cognition'
  | 'engineering_energy'
  | 'math_logic'
  | 'medicine_health'
  | 'fitness_nutrition'
  | 'mental_health_therapy'
  | 'politics_geopolitics'
  | 'news_current_affairs'
  | 'law_justice'
  | 'society_demographics'
  | 'education_learning'
  | 'history'
  | 'philosophy_ethics'
  | 'psychology_behavior'
  | 'religion_spirituality'
  | 'literature_books'
  | 'film_tv_media'
  | 'music_arts_design'
  | 'gaming_esports'
  | 'relationships_parenting'
  | 'sports_athletics'
  | 'travel_adventure'
  | 'food_cooking'
  | 'beauty_fashion_lifestyle'
  | 'kids_family'
  | 'other'

export type TopicFilterValue = TopicDomainId | TopicId

export interface TopicDomainSpec {
  id: TopicDomainId
  label: string
}

export interface TopicSpec {
  id: TopicId
  domain: TopicDomainId
  label: string
}

export const TOPIC_DOMAINS: readonly TopicDomainSpec[] = [
  { id: 'technology', label: 'Technology & AI' },
  { id: 'crypto', label: 'Crypto & Web3' },
  { id: 'business', label: 'Business & Finance' },
  { id: 'science', label: 'Science & Engineering' },
  { id: 'health', label: 'Health & Body' },
  { id: 'society', label: 'Society, Politics & Law' },
  { id: 'humanities', label: 'Humanities & Ideas' },
  { id: 'culture', label: 'Culture, Media & Arts' },
  { id: 'lifestyle', label: 'Life, Lifestyle & Sports' },
  { id: 'other', label: 'General' },
] as const

export const TOPICS: readonly TopicSpec[] = [
  // Technology & AI
  { id: 'ai_ml', domain: 'technology', label: 'AI & Machine Learning' },
  { id: 'software_dev', domain: 'technology', label: 'Software & Programming' },
  { id: 'hardware_robotics', domain: 'technology', label: 'Hardware & Robotics' },
  { id: 'cybersecurity_privacy', domain: 'technology', label: 'Cybersecurity & Infrastructure' },
  // Crypto & Web3
  { id: 'bitcoin_crypto_markets', domain: 'crypto', label: 'Crypto Markets & Trading' },
  { id: 'defi_protocols', domain: 'crypto', label: 'DeFi & Blockchain Protocols' },
  { id: 'web3_community', domain: 'crypto', label: 'Web3 Culture, NFTs & DAOs' },
  // Business & Finance
  { id: 'investing_markets', domain: 'business', label: 'Investing & Stock Markets' },
  { id: 'startups_entrepreneurship', domain: 'business', label: 'Startups & Founders' },
  { id: 'economics_macro', domain: 'business', label: 'Economics & Macro' },
  { id: 'marketing_sales', domain: 'business', label: 'Marketing, Sales & Growth' },
  { id: 'personal_finance_career', domain: 'business', label: 'Personal Finance & Career' },
  // Science & Engineering
  { id: 'physics_astronomy', domain: 'science', label: 'Physics & Space' },
  { id: 'biology_nature', domain: 'science', label: 'Biology & Nature' },
  { id: 'neuroscience_cognition', domain: 'science', label: 'Neuroscience & Brain' },
  { id: 'engineering_energy', domain: 'science', label: 'Engineering, Energy & Climate' },
  { id: 'math_logic', domain: 'science', label: 'Mathematics & Statistics' },
  // Health & Body
  { id: 'medicine_health', domain: 'health', label: 'Medicine & Longevity' },
  { id: 'fitness_nutrition', domain: 'health', label: 'Fitness & Nutrition' },
  { id: 'mental_health_therapy', domain: 'health', label: 'Mental Health & Therapy' },
  // Society, Politics & Law
  { id: 'politics_geopolitics', domain: 'society', label: 'Politics & Geopolitics' },
  { id: 'news_current_affairs', domain: 'society', label: 'News & Current Affairs' },
  { id: 'law_justice', domain: 'society', label: 'Law & Justice' },
  { id: 'society_demographics', domain: 'society', label: 'Society & Sociology' },
  { id: 'education_learning', domain: 'society', label: 'Education & Learning' },
  // Humanities & Ideas
  { id: 'history', domain: 'humanities', label: 'History & Archaeology' },
  { id: 'philosophy_ethics', domain: 'humanities', label: 'Philosophy & Ethics' },
  { id: 'psychology_behavior', domain: 'humanities', label: 'Psychology & Behavior' },
  { id: 'religion_spirituality', domain: 'humanities', label: 'Religion & Spirituality' },
  // Culture, Media & Arts
  { id: 'literature_books', domain: 'culture', label: 'Literature & Books' },
  { id: 'film_tv_media', domain: 'culture', label: 'Film, TV & Creator Media' },
  { id: 'music_arts_design', domain: 'culture', label: 'Music, Arts & Design' },
  { id: 'gaming_esports', domain: 'culture', label: 'Gaming & Esports' },
  // Life, Lifestyle & Sports
  { id: 'relationships_parenting', domain: 'lifestyle', label: 'Relationships & Parenting' },
  { id: 'sports_athletics', domain: 'lifestyle', label: 'Sports & Athletics' },
  { id: 'travel_adventure', domain: 'lifestyle', label: 'Travel & Geography' },
  { id: 'food_cooking', domain: 'lifestyle', label: 'Food & Cooking' },
  { id: 'beauty_fashion_lifestyle', domain: 'lifestyle', label: 'Beauty, Fashion & Lifestyle' },
  { id: 'kids_family', domain: 'lifestyle', label: 'Kids & Family' },
  // General
  { id: 'other', domain: 'other', label: 'Other / General' },
] as const

const DOMAIN_MAP: Readonly<Record<string, TopicDomainSpec>> = Object.fromEntries(
  TOPIC_DOMAINS.map((domain) => [domain.id, domain]),
)

const TOPIC_MAP: Readonly<Record<string, TopicSpec>> = Object.fromEntries(
  TOPICS.map((topic) => [topic.id, topic]),
)

export const TOPICS_BY_DOMAIN: Readonly<Record<TopicDomainId, readonly TopicSpec[]>> =
  TOPIC_DOMAINS.reduce(
    (acc, domain) => {
      acc[domain.id] = TOPICS.filter((topic) => topic.domain === domain.id)
      return acc
    },
    {} as Record<TopicDomainId, TopicSpec[]>,
  )

export function isValidTopicFilter(value?: string | null): value is TopicFilterValue {
  if (!value) return false
  const cleaned = value.trim().toLowerCase()
  return Object.hasOwn(TOPIC_MAP, cleaned) || Object.hasOwn(DOMAIN_MAP, cleaned)
}

export function getTopicLabel(slug?: string | null): string | null {
  if (!slug) return null
  return TOPIC_MAP[slug.trim().toLowerCase()]?.label ?? null
}

export function getDomainLabel(slug?: string | null): string | null {
  if (!slug) return null
  return DOMAIN_MAP[slug.trim().toLowerCase()]?.label ?? null
}

export function getTopicFilterLabel(slug?: string | null): string | null {
  if (!slug) return null
  const cleaned = slug.trim().toLowerCase()
  return TOPIC_MAP[cleaned]?.label ?? DOMAIN_MAP[cleaned]?.label ?? null
}
