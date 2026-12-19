
import { LoaderCircle } from 'lucide-react'

const variants = {
  primary: 'btn-primary',
  secondary: 'btn-secondary',
  outline:
    'inline-flex items-center justify-center gap-2 rounded-xl border border-slate-500 px-6 py-3 font-semibold transition-colors hover:bg-slate-500/10',
  danger:
    'inline-flex items-center justify-center gap-2 rounded-xl bg-red-700 px-6 py-3 font-semibold text-white transition-colors hover:bg-red-800',
}

function Button({
  children,
  variant = 'primary',
  loading = false,
  disabled = false,
  className = '',
  type = 'button',
  ...props
}) {
  return (
    <button
      {...props}
      type={type}
      disabled={disabled || loading}
      aria-busy={loading}
      className={`${variants[variant] || variants.primary} ${className}`}
    >
      {loading && (
        <LoaderCircle
          size={18}
          className="animate-spin"
          aria-hidden="true"
        />
      )}

      {loading ? 'Please wait...' : children}
    </button>
  )
}

export default Button
