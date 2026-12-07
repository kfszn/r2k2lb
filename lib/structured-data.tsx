const SITE_URL = 'https://r2k2.gg'
const BRAND_NAME = 'R2K2'

const SOCIAL_PROFILES = [
  'https://kick.com/r2ktwo',
  'https://x.com/r2ktwo',
  'https://instagram.com/R2KtwoKick',
  'https://discord.gg/r2k2',
]

type JsonLdData = Record<string, unknown>

export function JsonLd({ data }: { data: JsonLdData }) {
  // Escaping "<" keeps any string value from closing the script tag early.
  const json = JSON.stringify(data).replace(/</g, '\\u003c')
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: json }} />
}

export const siteStructuredData: JsonLdData = {
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'Organization',
      '@id': `${SITE_URL}/#organization`,
      name: BRAND_NAME,
      url: SITE_URL,
      logo: `${SITE_URL}/assets/logo.png`,
      sameAs: SOCIAL_PROFILES,
    },
    {
      '@type': 'WebSite',
      '@id': `${SITE_URL}/#website`,
      name: BRAND_NAME,
      url: SITE_URL,
      publisher: { '@id': `${SITE_URL}/#organization` },
      inLanguage: 'en',
    },
  ],
}

export function leaderboardStructuredData({
  name,
  path,
  description,
}: {
  name: string
  path: string
  description: string
}): JsonLdData {
  const url = `${SITE_URL}${path}`
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebPage',
        '@id': `${url}#webpage`,
        url,
        name,
        description,
        isPartOf: { '@id': `${SITE_URL}/#website` },
        publisher: { '@id': `${SITE_URL}/#organization` },
        breadcrumb: { '@id': `${url}#breadcrumb` },
      },
      {
        '@type': 'BreadcrumbList',
        '@id': `${url}#breadcrumb`,
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Home', item: SITE_URL },
          { '@type': 'ListItem', position: 2, name, item: url },
        ],
      },
    ],
  }
}
