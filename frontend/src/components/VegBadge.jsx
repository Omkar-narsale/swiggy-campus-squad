export default function VegBadge({ isVeg, size = 'sm' }) {
  const outer = size === 'sm' ? 'w-3.5 h-3.5' : 'w-4 h-4'
  const dot = size === 'sm' ? 'w-1.5 h-1.5' : 'w-2 h-2'

  if (isVeg) {
    return (
      <span
        className={`inline-flex items-center justify-center ${outer} rounded-[3px] border border-emerald-600 bg-white shrink-0`}
        title="Veg"
        aria-label="Vegetarian"
      >
        <span className={`${dot} rounded-full bg-emerald-600`} />
      </span>
    )
  }

  return (
    <span
      className={`inline-flex items-center justify-center ${outer} rounded-[3px] border border-red-600 bg-white shrink-0`}
      title="Non-Veg"
      aria-label="Non-Vegetarian"
    >
      <span
        className="w-0 h-0 border-l-[3.5px] border-l-transparent border-r-[3.5px] border-r-transparent border-b-[6px] border-b-red-600"
      />
    </span>
  )
}
