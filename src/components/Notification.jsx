import { useEffect, useState } from 'react'
import { AlertCircle, CheckCircle2, CircleAlert, Info, X } from 'lucide-react'

export default function Notification({ type = 'success', message, duration = 3000, onClose }) {
  const [visible, setVisible] = useState(true)
  const [fading, setFading] = useState(false)

  useEffect(() => {
    const fadeTimer = setTimeout(() => {
      setFading(true)
    }, duration - 500)

    const closeTimer = setTimeout(() => {
      setVisible(false)
      onClose?.()
    }, duration)

    return () => {
      clearTimeout(fadeTimer)
      clearTimeout(closeTimer)
    }
  }, [duration, onClose])

  if (!visible) return null

  const notificationStyles = {
    success: { background: 'bg-emerald-50', text: 'text-emerald-900', iconColor: 'text-emerald-600', Icon: CheckCircle2 },
    error: { background: 'bg-[#F8ECEE]', text: 'text-[#9B2635]', iconColor: 'text-[#9B2635]', Icon: CircleAlert },
    warning: { background: 'bg-amber-50', text: 'text-amber-900', iconColor: 'text-amber-600', Icon: AlertCircle },
    info: { background: 'bg-blue-50', text: 'text-blue-900', iconColor: 'text-blue-600', Icon: Info },
  }
  const style = notificationStyles[type] || notificationStyles.success
  const Icon = style.Icon

  return (
    <div
      className={`fixed top-4 right-4 z-50 transition-opacity duration-500 ${
        fading ? 'opacity-0' : 'opacity-100'
      }`}
      role="alert"
    >
      <div
        className={`flex items-center gap-4 rounded-xl border border-gray-200 ${style.background} px-6 py-4 shadow-2xl ${style.text} transition-all duration-500 ${
          fading ? 'scale-95 opacity-0' : 'scale-100 opacity-100'
        }`}
      >
        <Icon className={`h-6 w-6 flex-shrink-0 ${style.iconColor}`} />
        <p className="text-lg font-semibold">{message}</p>
        <button
          onClick={() => {
            setVisible(false)
            onClose?.()
          }}
          className="ml-2 flex-shrink-0 rounded-full p-1 hover:bg-black/5"
        >
          <X className={`h-5 w-5 ${style.text}`} />
        </button>
      </div>
    </div>
  )
}
