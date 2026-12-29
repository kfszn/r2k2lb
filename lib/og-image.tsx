import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { ImageResponse } from 'next/og'

export const ogImageSize = { width: 1200, height: 630 }
export const ogImageAlt = 'R2K2 — Roobet $20,000 monthly and LuxDrop $1,500 monthly leaderboards. Use code R2K2.'

const colors = {
  background: '#0a0e1f',
  surface: '#141a33',
  primary: '#4f7cff',
  text: '#f4f6ff',
  muted: '#9aa3c7',
}

function Chip({ label, value }: { label: string; value: string }) {
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        padding: '18px 26px',
        borderRadius: 18,
        background: colors.surface,
        border: `2px solid ${colors.primary}55`,
      }}
    >
      <div style={{ fontSize: 24, color: colors.muted }}>{label}</div>
      <div style={{ fontSize: 40, fontWeight: 700, color: colors.text }}>{value}</div>
    </div>
  )
}

export async function renderOgImage() {
  const logo = await readFile(join(process.cwd(), 'public/assets/logo.png'))
  const logoSrc = `data:image/png;base64,${logo.toString('base64')}`

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          alignItems: 'center',
          gap: 56,
          padding: '0 72px',
          background: colors.background,
          fontFamily: 'sans-serif',
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={logoSrc} width={360} height={415} alt="" style={{ objectFit: 'contain' }} />
        <div style={{ display: 'flex', flexDirection: 'column', gap: 28, flex: 1 }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ fontSize: 30, color: colors.primary, fontWeight: 700, letterSpacing: 4 }}>
              R2K2.GG
            </div>
            <div style={{ fontSize: 62, fontWeight: 800, color: colors.text, lineHeight: 1.1 }}>
              Leaderboards, rewards and exclusive perks
            </div>
          </div>
          <div style={{ display: 'flex', gap: 20 }}>
            <Chip label="Roobet monthly" value="$20,000" />
            <Chip label="LuxDrop monthly" value="$1,500" />
          </div>
          <div style={{ display: 'flex', fontSize: 32, color: colors.muted }}>
            Use code&nbsp;<span style={{ color: colors.text, fontWeight: 800 }}>R2K2</span>
          </div>
        </div>
      </div>
    ),
    ogImageSize,
  )
}
