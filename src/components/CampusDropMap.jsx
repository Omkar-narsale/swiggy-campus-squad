import { KeyRound, Navigation } from 'lucide-react'

const GATE_COORDS = {
  'Hostel Gate A': { x: 255, y: 46, short: 'Gate A' },
  'Library Entrance': { x: 278, y: 92, short: 'Library' },
  'Hostel Gate B': { x: 260, y: 138, short: 'Gate B' },
}

const KITCHEN = { x: 46, y: 92 }

function getPickupOtp(squadCode) {
  const str = String(squadCode || 'SWG4K9')
  let hash = 0
  for (let i = 0; i < str.length; i++) {
    hash = (hash * 31 + str.charCodeAt(i)) % 9000
  }
  return String(1000 + hash)
}

export default function CampusDropMap({ order }) {
  if (!order) return null

  const target = GATE_COORDS[order.dropPoint] || GATE_COORDS['Hostel Gate B']
  const stageFraction = order.pickedUp
    ? 1
    : [0.06, 0.32, 0.72, 1][Math.min(3, Math.max(0, order.stageIndex))]

  // Quadratic Bezier interpolation from KITCHEN -> control point -> target
  const ctrlX = 152
  const ctrlY = target.y < 92 ? 52 : target.y > 92 ? 132 : 92
  const t = stageFraction
  const riderX =
    (1 - t) * (1 - t) * KITCHEN.x +
    2 * (1 - t) * t * ctrlX +
    t * t * target.x
  const riderY =
    (1 - t) * (1 - t) * KITCHEN.y +
    2 * (1 - t) * t * ctrlY +
    t * t * target.y

  const otp = getPickupOtp(order.squadCode)

  return (
    <div className="bg-white rounded-2xl p-4 shadow-sm border border-slate-200/70 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <Navigation className="w-4 h-4 text-[#FC8019]" />
          <h3 className="text-sm font-extrabold text-slate-900">
            Live Campus Route Map
          </h3>
        </div>

        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-slate-900 text-white text-[11px] font-extrabold tracking-wider">
          <KeyRound className="w-3 h-3 text-[#FC8019]" />
          OTP: {otp}
        </span>
      </div>

      <div className="rounded-2xl overflow-hidden border border-slate-200/80 bg-gradient-to-br from-emerald-50/70 via-slate-50 to-orange-50/60">
        <svg
          viewBox="0 0 320 176"
          className="w-full h-auto block"
          role="img"
          aria-label={`Campus route map from ${order.restaurant.name} to ${order.dropPoint}`}
        >
          {/* Subtle Campus Blocks */}
          <rect
            x="110"
            y="22"
            width="64"
            height="34"
            rx="8"
            fill="#E2E8F0"
            opacity="0.55"
          />
          <text
            x="142"
            y="43"
            textAnchor="middle"
            fontSize="8"
            fontWeight="700"
            fill="#64748B"
          >
            ACADEMIC QUAD
          </text>

          <rect
            x="118"
            y="122"
            width="76"
            height="32"
            rx="8"
            fill="#E2E8F0"
            opacity="0.55"
          />
          <text
            x="156"
            y="141"
            textAnchor="middle"
            fontSize="8"
            fontWeight="700"
            fill="#64748B"
          >
            HOSTEL BLOCKS
          </text>

          {/* Inactive Campus Roads */}
          {Object.entries(GATE_COORDS).map(([name, pt]) => (
            <path
              key={name}
              d={`M ${KITCHEN.x} ${KITCHEN.y} Q 152 ${pt.y < 92 ? 52 : pt.y > 92 ? 132 : 92} ${pt.x} ${pt.y}`}
              fill="none"
              stroke="#CBD5E1"
              strokeWidth="4"
              strokeDasharray="5 5"
              strokeLinecap="round"
            />
          ))}

          {/* Active Highlighted Route */}
          <path
            d={`M ${KITCHEN.x} ${KITCHEN.y} Q ${ctrlX} ${ctrlY} ${target.x} ${target.y}`}
            fill="none"
            stroke="#FC8019"
            strokeWidth="4.5"
            strokeLinecap="round"
          />

          {/* Kitchen Origin Pin */}
          <circle cx={KITCHEN.x} cy={KITCHEN.y} r="10" fill="#0F172A" />
          <text
            x={KITCHEN.x}
            y={KITCHEN.y + 3}
            textAnchor="middle"
            fontSize="9"
            fontWeight="800"
            fill="#FFFFFF"
          >
            R
          </text>
          <text
            x={KITCHEN.x}
            y={KITCHEN.y + 22}
            textAnchor="middle"
            fontSize="8"
            fontWeight="700"
            fill="#334155"
          >
            {order.restaurant.name.slice(0, 12)}
          </text>

          {/* Campus Drop Points */}
          {Object.entries(GATE_COORDS).map(([name, pt]) => {
            const isSelected = name === order.dropPoint
            return (
              <g key={name}>
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r={isSelected ? '9' : '6'}
                  fill={isSelected ? '#10B981' : '#94A3B8'}
                  stroke="#FFFFFF"
                  strokeWidth="2"
                />
                <text
                  x={pt.x}
                  y={pt.y - 13}
                  textAnchor="middle"
                  fontSize="8.5"
                  fontWeight={isSelected ? '800' : '600'}
                  fill={isSelected ? '#065F46' : '#64748B'}
                >
                  {pt.short}
                </text>
              </g>
            )
          })}

          {/* Animated Rider Marker */}
          <g
            style={{
              transform: `translate(${riderX}px, ${riderY}px)`,
              transition: 'transform 0.85s cubic-bezier(0.22, 1, 0.36, 1)',
            }}
          >
            <circle r="13" fill="#FC8019" opacity="0.22">
              <animate
                attributeName="r"
                values="11;17;11"
                dur="1.8s"
                repeatCount="indefinite"
              />
            </circle>
            <circle
              r="9"
              fill="#FC8019"
              stroke="#FFFFFF"
              strokeWidth="2.5"
            />
            <circle r="3" fill="#FFFFFF" />
          </g>
        </svg>
      </div>
    </div>
  )
}
