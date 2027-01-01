import {
  type SandboxCommand,
  type SandboxDetailLevel,
  type SandboxLengthLevel,
  type SandboxManner,
  type SandboxPresetCommand,
} from '@/types/api'

export type StudioToolId = 'custom' | SandboxPresetCommand
export type StudioCategory = 'all' | 'writing' | 'social' | 'research' | 'video' | 'finance'

export interface StudioTool {
  id: StudioToolId
  title: string
  description: string
  category: Exclude<StudioCategory, 'all'>
  iconName:
    | 'Sparkles'
    | 'MessageSquare'
    | 'FileText'
    | 'Briefcase'
    | 'Mail'
    | 'Highlighter'
    | 'CheckSquare'
    | 'HelpCircle'
    | 'Search'
    | 'Film'
    | 'AudioLines'
    | 'Lightbulb'
    | 'AlignLeft'
    | 'Radio'
    | 'Mic'
    | 'LineChart'
    | 'TrendingUp'
}

export const STUDIO_TOOLS: readonly StudioTool[] = [
  {
    id: 'custom',
    title: 'Custom Prompt',
    description: 'Create any format from this source with your own instructions.',
    category: 'writing',
    iconName: 'Sparkles',
  },
  {
    id: 'twitter_thread',
    title: 'X Thread',
    description: 'Write a concise, high-signal X thread from the conversation.',
    category: 'social',
    iconName: 'MessageSquare',
  },
  {
    id: 'blog_post',
    title: 'Blog Post',
    description: 'Turn the conversation into a structured, readable article.',
    category: 'writing',
    iconName: 'FileText',
  },
  {
    id: 'executive_brief_composer',
    title: 'Executive Brief',
    description: 'Distill strategic takeaways and recommendations for decision-makers.',
    category: 'writing',
    iconName: 'Briefcase',
  },
  {
    id: 'newsletter_generator',
    title: 'Newsletter',
    description: 'Draft a send-ready newsletter issue from the key ideas.',
    category: 'writing',
    iconName: 'Mail',
  },
  {
    id: 'highlight_generator',
    title: 'Highlights',
    description: 'Extract the sharpest quotes and pivotal moments.',
    category: 'research',
    iconName: 'Highlighter',
  },
  {
    id: 'get_actionables',
    title: 'Actionables',
    description: 'Convert insights into concrete, ordered next steps.',
    category: 'research',
    iconName: 'CheckSquare',
  },
  {
    id: 'generate_quizzes',
    title: 'Pop Quiz',
    description: 'Generate comprehension questions to test retention.',
    category: 'research',
    iconName: 'HelpCircle',
  },
  {
    id: 'keyword_identifier',
    title: 'SEO Keywords',
    description: 'Identify core topics and search terms mentioned in the talk.',
    category: 'research',
    iconName: 'Search',
  },
  {
    id: 'youtube_shorts',
    title: 'YouTube Shorts',
    description: 'Pinpoint 5 standalone clips suited for short-form video.',
    category: 'video',
    iconName: 'Film',
  },
  {
    id: 'audiogram',
    title: 'Audiogram Clips',
    description: 'Find 5 punchy audio moments ready for social audiograms.',
    category: 'video',
    iconName: 'AudioLines',
  },
  {
    id: 'video_topic_generator',
    title: 'YouTube Video Ideas',
    description: 'Propose follow-up video concepts with segment outlines.',
    category: 'video',
    iconName: 'Lightbulb',
  },
  {
    id: 'video_description',
    title: 'YouTube Description',
    description: 'Write a clear, discoverable description for this video.',
    category: 'video',
    iconName: 'AlignLeft',
  },
  {
    id: 'space_idea_generator',
    title: 'X Space Idea',
    description: 'Design a follow-up X Space topic and discussion agenda.',
    category: 'social',
    iconName: 'Radio',
  },
  {
    id: 'space_description_generator',
    title: 'X Space Description',
    description: 'Write a crisp promo post to drive X Space replays.',
    category: 'social',
    iconName: 'Mic',
  },
  {
    id: 'investment_analysis',
    title: 'Investment Analysis',
    description: 'Surface thesis points, risks, and diligence questions.',
    category: 'finance',
    iconName: 'LineChart',
  },
  {
    id: 'investment_insight_extractor',
    title: 'Financial Insights',
    description: 'Extract market signals and key facts for investors.',
    category: 'finance',
    iconName: 'TrendingUp',
  },
] as const

export const STUDIO_CATEGORIES: readonly { id: StudioCategory; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'writing', label: 'Writing' },
  { id: 'social', label: 'Social' },
  { id: 'research', label: 'Research' },
  { id: 'video', label: 'Video & Audio' },
  { id: 'finance', label: 'Finance' },
] as const

export const STUDIO_MANNERS: readonly {
  id: SandboxManner
  label: string
  description: string
}[] = [
  { id: 'writer', label: 'Writer', description: 'Editorial and fluid' },
  { id: 'journalist', label: 'Journalist', description: 'Direct and objective' },
  { id: 'technical', label: 'Technical', description: 'Precise and in-depth' },
  { id: 'teacher', label: 'Teacher', description: 'Clear and structured' },
  { id: 'marketer', label: 'Marketer', description: 'Engaging and persuasive' },
  { id: 'friend', label: 'Friend', description: 'Conversational and warm' },
] as const

export const STUDIO_DETAIL_LEVELS: readonly { id: SandboxDetailLevel; label: string }[] = [
  { id: 'low', label: 'Concise' },
  { id: 'mid', label: 'Balanced' },
  { id: 'high', label: 'Detailed' },
] as const

export const STUDIO_LENGTH_LEVELS: readonly { id: SandboxLengthLevel; label: string }[] = [
  { id: 'short', label: 'Short' },
  { id: 'medium', label: 'Medium' },
  { id: 'long', label: 'Long' },
] as const

const TOOL_TITLE_MAP = new Map<string, string>(
  STUDIO_TOOLS.map((tool) => [tool.id, tool.title]),
)

export function formatCommandLabel(cmd: SandboxCommand): string {
  if (typeof cmd === 'string') {
    return TOOL_TITLE_MAP.get(cmd) ?? cmd.replace(/_/g, ' ')
  }
  const trimmed = cmd.prompt.trim()
  if (!trimmed) {
    return 'Custom Prompt'
  }
  return trimmed.length > 64 ? `${trimmed.slice(0, 61)}...` : trimmed
}
