
import {
  Camera,
  Sun,
  Flame,
  Plug,
  Scan,
  ShieldCheck,
  Info,
} from 'lucide-react'

const guidelines = [
  {
    icon: Sun,
    title: 'Use good lighting',
    description:
      'Ensure the room and surrounding objects are clearly visible.',
  },
  {
    icon: Flame,
    title: 'Include heating devices',
    description:
      'Capture heaters and the area around them.',
  },
  {
    icon: Plug,
    title: 'Show electrical connections',
    description:
      'Include visible sockets, plugs and extension boards.',
  },
  {
    icon: Scan,
    title: 'Capture the surrounding area',
    description:
      'Include nearby furniture, curtains and ventilation openings.',
  },
  {
    icon: ShieldCheck,
    title: 'Protect your privacy',
    description:
      'Avoid faces, personal documents and sensitive information.',
  },
]

export default function PhotoGuidelines() {
  return (
    <aside
      aria-labelledby="photo-guidelines-heading"
      className="
        min-w-0 rounded-2xl border
        border-slate-200 bg-white
        p-4 shadow-sm sm:p-6
      "
    >
      <header className="flex items-center gap-3">
        <div
          className="
            flex h-11 w-11 shrink-0
            items-center justify-center
            rounded-xl bg-orange-100
            text-orange-600
          "
        >
          <Camera
            className="h-5 w-5"
            aria-hidden="true"
          />
        </div>

        <div className="min-w-0">
          <h3
            id="photo-guidelines-heading"
            className="
              text-base font-semibold
              text-slate-900
            "
          >
            Photo guidelines
          </h3>

          <p className="mt-1 text-xs text-slate-500">
            Help HeatSafe assess potential hazards.
          </p>
        </div>
      </header>

      <ul className="mt-6 space-y-5">
        {guidelines.map(
          ({ icon: Icon, title, description }) => (
            <li
              key={title}
              className="flex items-start gap-3"
            >
              <div
                className="
                  flex h-9 w-9 shrink-0
                  items-center justify-center
                  rounded-lg bg-slate-100
                  text-slate-600
                "
              >
                <Icon
                  className="h-4 w-4"
                  aria-hidden="true"
                />
              </div>

              <div className="min-w-0">
                <p
                  className="
                    text-sm font-semibold
                    text-slate-700
                  "
                >
                  {title}
                </p>

                <p
                  className="
                    mt-1 text-xs leading-relaxed
                    text-slate-500 sm:text-sm
                  "
                >
                  {description}
                </p>
              </div>
            </li>
          )
        )}
      </ul>

      <div
        className="
          mt-6 flex items-start gap-2
          rounded-xl border border-orange-200
          bg-orange-50 p-3
        "
      >
        <Info
          className="
            mt-0.5 h-4 w-4 shrink-0
            text-orange-600
          "
          aria-hidden="true"
        />

        <p
          className="
            text-xs leading-relaxed
            text-orange-800
          "
        >
          Never touch electrical equipment
          or move an operating heater just
          to capture a photograph.
        </p>
      </div>
    </aside>
  )
}
