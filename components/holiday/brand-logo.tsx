import Image from 'next/image'
import { HOLIDAY_THEME } from '@/lib/holiday'
import { cn } from '@/lib/utils'
import { SantaHat } from './santa-hat'

type BrandLogoProps = {
  size: number
  className?: string
  imageClassName?: string
  plainImg?: boolean
}

export function BrandLogo({ size, className, imageClassName, plainImg }: BrandLogoProps) {
  return (
    <span
      className={cn('relative inline-flex shrink-0', className)}
      style={{ width: size, height: size }}
    >
      {plainImg ? (
        <img
          src="/assets/logo.png"
          alt="R2K2 Logo"
          loading="eager"
          decoding="async"
          className={cn('h-full w-full object-contain', imageClassName)}
        />
      ) : (
        <Image
          src="/assets/logo.png"
          alt="R2K2 Logo"
          width={size}
          height={size}
          className={cn('h-full w-full object-contain', imageClassName)}
        />
      )}
      {HOLIDAY_THEME && (
        <SantaHat
          className="absolute -rotate-[8deg] drop-shadow-sm"
          style={{ left: '27%', top: '-19%', width: '46%' }}
        />
      )}
    </span>
  )
}
