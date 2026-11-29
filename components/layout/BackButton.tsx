'use client'

import { ArrowLeft } from 'lucide-react'
import { useRouter } from 'next/navigation'

export default function BackButton({ className = '' }: { className?: string }) {
  const router = useRouter()
  function goBack() {
    if (window.history.length > 1) router.back()
    else router.push('/')
  }
  return (
    <button type="button" className={['hw-back-button', className].filter(Boolean).join(' ')} onClick={goBack} aria-label="Go back" title="Go back">
      <ArrowLeft size={17} aria-hidden="true" />
      <span className="hw-back-button-label">Back</span>
    </button>
  )
}
