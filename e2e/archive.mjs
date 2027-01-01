// Fictional records for SSR, search, private pages and the reader.
const sourcePassages = {
  'yt:abcdefghijk': [
    {
      start: 65,
      end: 72,
      text: 'A sound can bring a memory back in an instant. Think of the whistle of a train.',
    },
  ],
  'ap:123456789': [
    {
      start: 89,
      end: 102,
      text: 'The city holds a collective memory of the people who built it.',
    },
  ],
  'yt:lmnopqrstuv': [
    {
      start: 113,
      end: 126,
      text: 'The memory of a coastline is preserved in layers of sediment.',
    },
  ],
}
const sources = [
  ['yt', 'abcdefghijk', 'How memory shapes the stories we tell', 'The Mind Lab', 48],
  ['ap', '123456789', 'The hidden patterns of city life', 'Field Notes', 32],
  ['yt', 'lmnopqrstuv', 'A brief history of the deep ocean', 'Blue Planet Lab', 57],
  ['sp', '1RDGllXyZABKL', 'The creative process, from idea to draft', 'Open Studio', 24],
  ['tw', '2145678901', 'Building a human interface', 'Design Forum', 60],
  ['x', '1823456789012345678', 'Where does attention go?', 'Common Ground', 19],
].map(([source_type, source_id, title, creator_name, source_mins], i) => ({
  id: i + 1,
  source_type,
  source_id,
  title,
  creator_name,
  source_mins,
  lang: 'en',
  is_public: true,
  status: 'ready',
  submitter_id: 'qa-user',
  thumbnail: '/covers/' + i + '.svg',
}))
const summaries = [
  {
    lang: 'en',
    complete: true,
    key_takeaways: [
      'Each time we tell a story, we reconstruct parts of the original event.',
      'A familiar sound can bring back details of a place we thought we had forgotten.',
    ],
    key_qa: { 'How do we remember places?': 'We use sensory cues.' },
    summary: [
      {
        at: 0,
        title: 'The stories we keep',
        summary:
          'A childhood kitchen is the starting point for a discussion about how we remember. Details change each time we tell the same story.',
      },
      {
        at: 65,
        title: 'Sound and recall',
        summary:
          'Two people hear a train whistle. Each recalls a different scene. The same sound can lead to very different memories.',
      },
    ],
  },
]
const transcript = `1
00:00:00,000 --> 00:00:12,000
Think of your first kitchen. What do you see when you close your eyes?

2
00:01:05,000 --> 00:01:12,000
A sound can bring a memory back in an instant. Think of the whistle of a train.

3
00:02:18,000 --> 00:02:35,000
Our stories change a little each time we share them.`
const arcs = ['Memory and perception', 'The shape of cities', 'Ocean science'].map((name, i) => ({
  uid: ['memory', 'cities', 'ocean'][i],
  name,
  description: [
    'How our senses shape the past.',
    'A closer look at urban design.',
    'Life below the surface.',
  ][i],
  is_public: true,
  user_id: 'qa-user',
  thumbnail_url: '/covers/' + (i + 3) + '.svg',
  tracks_count: [12, 1, null][i],
}))
const history = [
  {
    id: 1,
    ...sources[0],
    creator: 'The Mind Lab',
    created_at: '2026-10-12T09:00:00Z',
    request: { command: 'blog_post', manner: 'writer' },
    response: '## Memory and sound\n\nThe whistle of a train brings the past into focus.',
  },
]

const sampleResearchRun = {
  id: 'sample-ai-pricing-margins',
  goal_prompt: 'AI pricing, inference margins, and outcome-based packaging',
  mode: 'mini',
  is_public: true,
  status: 'ready',
  candidates_found: 18,
  transcripts_scanned: 14,
  sources_selected: 2,
  playlist_uid: 'memory',
  credits_reserved: 0,
  credits_charged: 0,
  error_message: null,
  created_at: '2026-12-20T12:00:00Z',
  updated_at: '2026-12-20T12:00:30Z',
  highlight_reel: [
    {
      clip_id: 'clip_1',
      title: 'Hybrid seat plus usage caps convert CFOs',
      why_it_matters: 'Maya Patel (Operator Economics Podcast, 2026-12-18) — verified timestamp.',
      citation_id: 'c_ap_pricing_1',
      source_type: 'ap',
      source_id: '123456789',
      speaker_full_name: 'Maya Patel',
      show_title: 'Operator Economics Podcast',
      published_date: '2026-12-18',
      start_sec: 75,
      end_sec: 120,
      duration_sec: 45,
      media_url: 'https://cdn.example.com/audio/cities.mp3',
      alphy_url: '/ap/123456789?t=75',
    },
  ],
  dossier_markdown: '# Spoken Research Brief: AI pricing\n\n## Do This Tomorrow\n- Hybrid seat + usage caps.\n',
  dossier: {
    headline: 'Spoken Research Brief: AI pricing, inference margins, and outcome-based packaging',
    subheadline: '18 recordings found · 14 transcripts scanned · 2 sources selected · 2 SRT-verified claims',
    executive_answer:
      'Hybrid seats with usage caps protect margins better than pure usage billing [c_ap_pricing_1].\n\nPure usage billing can stall early pilots [c_sp_pricing_2], and caps address that [c_ap_pricing_1] [c_unknown_9].',
    answer_language: 'en',
    do_this_tomorrow: [
      {
        headline: 'Hybrid seat plus usage caps',
        action: 'Heavy inference users dropped CAC efficiency from $64 to $41, flagged as -35.9% actual.',
        citation_ids: ['c_ap_pricing_1'],
      },
      {
        headline: 'Refund failed research runs automatically',
        action: 'Automatic refunds eliminated procurement objections during pilot credit tests.',
        citation_ids: ['c_sp_pricing_2'],
      },
    ],
    killer_clip: {
      clip_id: 'clip_1',
      title: 'Hybrid seat plus usage caps convert CFOs',
      why_it_matters: 'Maya Patel (Operator Economics Podcast, 2026-12-18) — verified timestamp.',
      citation_id: 'c_ap_pricing_1',
      source_type: 'ap',
      source_id: '123456789',
      speaker_full_name: 'Maya Patel',
      show_title: 'Operator Economics Podcast',
      published_date: '2026-12-18',
      start_sec: 75,
      end_sec: 120,
      duration_sec: 45,
      media_url: 'https://cdn.example.com/audio/cities.mp3',
      alphy_url: '/ap/123456789?t=75',
    },
    playbook_sections: [
      {
        heading: 'Candid Numbers & Benchmarks',
        summary: '1 SRT-verified practitioner excerpt (n=1).',
        bullets: [
          {
            headline: 'Inference cost CAC efficiency drop',
            action: 'CAC efficiency moved from $64 to $41.',
            citation_ids: ['c_ap_pricing_1'],
          },
        ],
      },
    ],
    expert_contradictions: [
      {
        topic: 'Pure usage vs hybrid packs',
        operating_variable: 'Unit economics & procurement risk',
        position_a: 'Maya Patel: Hybrid seats plus usage caps beat uncapped token billing.',
        citation_a_id: 'c_ap_pricing_1',
        position_b: 'David Chen: Pure usage billing stalls early B2B pilots when credits dip low.',
        citation_b_id: 'c_sp_pricing_2',
        takeaway: 'Bundle unlimited reading and meter only deep synthesis with failure refunds.',
      },
    ],
    backup_clips: [
      {
        clip_id: 'clip_2',
        title: 'Why pure usage stalls B2B pilots',
        why_it_matters: 'David Chen (Founder Margins Live, 2026-12-15) — verified timestamp.',
        citation_id: 'c_sp_pricing_2',
        source_type: 'sp',
        source_id: '1vAxRvQrMLPxl',
        speaker_full_name: 'David Chen',
        show_title: 'Founder Margins Live',
        published_date: '2026-12-15',
        start_sec: 120,
        end_sec: 165,
        duration_sec: 45,
        media_url: null,
        alphy_url: '/sp/1vAxRvQrMLPxl?t=120',
      },
    ],
    citations: {
      c_ap_pricing_1: {
        claim_id: 'c_ap_pricing_1',
        source_type: 'ap',
        source_id: '123456789',
        speaker_full_name: 'Maya Patel',
        role_and_org: 'Operator / Practitioner · Operator Economics Podcast',
        show_title: 'Operator Economics Podcast',
        episode_title: 'AI Pricing & Margins',
        published_date: '2026-12-18',
        source_url: 'https://podcasts.apple.com/podcast/123?i=456',
        alphy_url: '/ap/123456789?t=75',
        media_url: 'https://cdn.example.com/audio/cities.mp3',
        start_sec: 75,
        end_sec: 120,
        timestamp_label: '01:15',
        quote: 'Heavy users cut CAC efficiency from $64 to $41, initially called a 24% drop.',
        raw_context_window: '[01:15] Heavy users cut CAC efficiency from $64 to $41, initially called a 24% drop.',
        conflict_flag: 'operator',
        claim_text: 'Heavy users cut CAC efficiency from $64 to $41, initially called a 24% drop.',
        numeric_metric: '$64',
        claim_type: 'number',
        math_verification_note: 'Spoken math check: 64 -> 41 is -35.9% (stated 24%).',
        math_verified: false,
      },
      c_sp_pricing_2: {
        claim_id: 'c_sp_pricing_2',
        source_type: 'sp',
        source_id: '1vAxRvQrMLPxl',
        speaker_full_name: 'David Chen',
        role_and_org: 'Operator / Practitioner · Founder Margins Live',
        show_title: 'Founder Margins Live',
        episode_title: 'Why Flat Usage Fails',
        published_date: '2026-12-15',
        source_url: 'https://x.com/i/spaces/1vAxRvQrMLPxl',
        alphy_url: '/sp/1vAxRvQrMLPxl?t=120',
        media_url: null,
        start_sec: 120,
        end_sec: 165,
        timestamp_label: '02:00',
        quote: 'Pure usage-based pricing fails in early B2B pilots when credits run low.',
        raw_context_window: '[02:00] Pure usage-based pricing fails in early B2B pilots when credits run low.',
        conflict_flag: 'operator',
        claim_text: 'Pure usage-based pricing fails in early B2B pilots when credits run low.',
        numeric_metric: null,
        claim_type: 'contrarian',
        math_verification_note: null,
        math_verified: true,
      },
    },
    sources_checked_log: [
      {
        source_type: 'ap',
        source_id: '123456789',
        title: 'AI Pricing & Margins',
        creator_name: 'Operator Economics Podcast',
        published_date: '2026-12-18',
        selection_status: 'selected',
        signal_score: 9.2,
        drop_reason: null,
        claims_extracted: 1,
      },
      {
        source_type: 'yt',
        source_id: 'old_vlog',
        title: 'Old gardening vlog',
        creator_name: 'Garden Channel',
        published_date: '2025-01-02',
        selection_status: 'dropped',
        signal_score: 0,
        drop_reason: 'out_of_date_range',
        claims_extracted: 0,
      },
    ],
    methodology_note: 'Every claim passed SRT quote verification and spoken math sanity checks.',
    math_warnings: ['[Maya Patel · 01:15] Spoken math check: 64 -> 41 is -35.9% (stated 24%).'],
  },
}

export function handle(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Allow-Headers', '*')
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,DELETE,PATCH,OPTIONS')
  res.setHeader('Content-Type', 'application/json')
  const send = (value, status = 200) => {
    res.statusCode = status
    res.end(JSON.stringify(value))
  }
  if (req.method === 'OPTIONS') return send(null, 204)
  const { pathname: path, searchParams: p } = new URL(req.url, 'http://localhost')
  const [, category, type, id, action] = path.split('/')
  const q = (p.get('q') || '').toLowerCase()
  if (req.method === 'POST' && path === '/research/') return send(sampleResearchRun)
  if (req.method !== 'GET') return send({ detail: 'No test handler for this request' }, 405)
  if (path === '/payments/packs')
    return send({
      currency: 'USD',
      auto_refund_sla: '100% automatic credit refund if any research run fails or cannot verify citations.',
      packs: [
        { id: 'free_starter', name: 'Free Starter', price_usd: 0, billing_type: 'free', reports_included: 1, hours_included: 0, minutes_included: 0, expires: false, highlighted: false, tagline: 'Try free', features: [], cta_label: 'Start free mini run' },
        { id: 'starter', name: 'Starter Pack', price_usd: 5, billing_type: 'one_time', reports_included: 3, hours_included: 10, minutes_included: 600, expires: false, highlighted: false, tagline: 'Entry', features: [], cta_label: 'Start for $5' },
        { id: 'builder', name: 'Builder Pack', price_usd: 19, billing_type: 'one_time', reports_included: 10, hours_included: 35, minutes_included: 2100, expires: false, highlighted: true, tagline: 'Non-expiring', features: [], cta_label: 'Buy Builder Pack — $19' },
        { id: 'operator', name: 'Operator Pack', price_usd: 49, billing_type: 'one_time', reports_included: 30, hours_included: 100, minutes_included: 6000, expires: false, highlighted: false, tagline: 'Non-expiring', features: [], cta_label: 'Buy Operator Pack — $49' },
      ],
    })
  if (path === '/payments/estimate')
    return send({ job_type: p.get('job_type') || 'research_quick', estimated_mins: 180, estimated_reports: 1, cost_label: '1 report unit', auto_refund_sla: '100% automatic credit refund' })
  if (path === '/stats')
    return send({ public_total_mins: 12500, public_sources_count: 420, public_arcs_count: 36 })
  if (path === '/sources/sitemap') return send({ sources, playlists: arcs })
  if (path === '/sources/search') {
    const hits = sources
      .filter((s) => !p.get('source_type') || s.source_type === p.get('source_type'))
      .slice(0, 3)
      .map((s, i) => ({
        ...s,
        start: 65 + i * 24,
        end: 78 + i * 24,
        similarity: 0.9,
        text: [
          'A sound can bring a memory back in an instant. Think of the whistle of a train.',
          'The city holds a collective memory of the people who built it.',
          'The memory of a coastline is preserved in layers of sediment.',
        ][i],
      }))
      .filter((s) => s.text.toLowerCase().includes(q) && (!p.get('lang') || s.lang === p.get('lang')))
    return send({ hits, total: hits.length, query: q })
  }
  if (path === '/sources/') {
    const rows =
      p.get('only_my') === 'uploads' ? [{ ...sources[0], source_type: 'up', is_public: false }] : sources
    const offset = Number(p.get('offset'))
    return send(
      rows
        .map((s) => {
          const passages = sourcePassages[`${s.source_type}:${s.source_id}`] || []
          const matched_passages = q
            ? passages.filter((ps) => ps.text.toLowerCase().includes(q))
            : []
          return { ...s, matched_passages }
        })
        .filter(
          (s) =>
            (!q ||
              (s.title + ' ' + s.creator_name).toLowerCase().includes(q) ||
              s.matched_passages.length > 0) &&
            (!p.get('source_type') || s.source_type === p.get('source_type')) &&
            (!p.get('lang') || s.lang === p.get('lang')),
        )
        .slice(offset, offset + Number(p.get('limit') || 20)),
    )
  }
  if (category === 'sources') {
    if (action === 'bookmark') return send({ is_bookmark: false })
    if (action === 'media') {
      const source = sources.find((s) => s.source_id === id)
      if (!source) return send({ detail: 'Not found' }, 404)
      const mediaUrl =
        type === 'ap' && id === '123456789' ? 'https://cdn.example.com/audio/cities.mp3' : null
      return send({
        source_type: type,
        source_id: id,
        media_url: mediaUrl,
        seekable: Boolean(mediaUrl),
      })
    }
    if (id === 'unavailable') return send({ detail: 'Service unavailable' }, 503)
    const source = sources.find((s) => s.source_id === id)
    if (source)
      return send({
        ...source,
        source_type: type,
        is_public: type !== 'up',
        media_url:
          type === 'ap' && id === '123456789' ? 'https://cdn.example.com/audio/cities.mp3' : null,
        summaries,
        transcript,
        complete: true,
      })
  }
  if (path === '/playlists/')
    return send(
      arcs.filter((a) => !q || (a.name + ' ' + a.description).toLowerCase().includes(q)),
    )
  if (category === 'playlists' && id === 'embed')
    return send({
      uid: type,
      name: (arcs.find((a) => a.uid === type) || arcs[0]).name,
      description: 'Shared public research collection.',
      white_label: true,
      workspace_folder: 'Client-QA',
      episode_count: 2,
      episodes: sources.slice(0, 2).map((s) => ({
        source_type: s.source_type,
        source_id: s.source_id,
        title: s.title,
        creator_name: s.creator_name,
        url: `/${s.source_type}/${s.source_id}`,
      })),
      latest_radar: {
        headline: 'Weekly Radar — Memory & perception (2 episodes)',
        markdown_digest: 'Cross-episode narrative shifts tracked.',
        narrative_shifts: [
          { theme: 'vector memory', episode_count: 2, alert: '2 episodes covered vector memory.' },
        ],
      },
    })
  if (category === 'playlists')
    return send({
      ...(arcs.find((a) => a.uid === type) || arcs[0]),
      uid: type,
      tracks: sources.slice(0, 2),
      questions: ['How does memory work?'],
    })
if (category === 'sandbox') return send(history)
  if (path === '/research/featured') return send([sampleResearchRun])
  if (category === 'research' && id === 'export') {
    res.writeHead(200, { 'content-type': 'text/plain; charset=utf-8' })
    return res.end('ok')
  }
  if (category === 'research') return send(sampleResearchRun)
  if (path === '/payments/status')
    return send({ current_tier: 'free', customer_id: null, rem_mins_sub_credits: [0, 120] })
  send({ detail: 'Not found' }, 404)
}
