export interface MomentImageFixture {
  media: string
  url: string
  alt: string
  caption?: string
  width: number
  height: number
}

export interface MomentListItem {
  id: string
  title?: string
  publishedAt: Date
  tags: string[]
  pinned?: boolean
  contentWarning?: string
  bodyHtml: string
  images: MomentImageFixture[]
}

export function createMomentFixture(overrides: Partial<MomentListItem> = {}): MomentListItem {
  return {
    id: '20260814-223601-a7c31e4f',
    title: '雨夜里的旧街区',
    publishedAt: new Date('2026-08-14T22:36:01+08:00'),
    tags: ['生活札记', '城市观察'],
    bodyHtml: '<p>雨把旧街的招牌擦得很亮。走过转角时，路灯和店门一起落进了积水里。</p>',
    images: [
      {
        media: 'rainy-street-lamp',
        url: '/images/posts/life-cover.svg',
        alt: '雨幕中的旧街路灯',
        caption: '雨势最密时，街角反而安静下来。',
        width: 1200,
        height: 800
      },
      {
        media: 'wet-sign-reflection',
        url: '/images/posts/games-cover.svg',
        alt: '湿润路面上的招牌倒影',
        caption: '颜色沿着路面延伸，像一段没有说完的话。',
        width: 1200,
        height: 800
      }
    ],
    contentWarning: '这条动态包含快速闪动的城市夜景图片。',
    ...overrides
  }
}

export const momentFixtures: MomentListItem[] = [
  createMomentFixture(),
  createMomentFixture({
    id: '20260813-191500-4c8d029a',
    title: undefined,
    publishedAt: new Date('2026-08-13T19:15:00+08:00'),
    tags: ['随手记'],
    contentWarning: undefined,
    bodyHtml: '<p>傍晚买到一颗很甜的桃子。短暂、普通，但值得记住。</p>',
    images: []
  })
]
