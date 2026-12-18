
import { useEffect, useRef, useState } from 'react'
import { Image as ImageIcon, Info, RefreshCw } from 'lucide-react'

import auditService from '../../services/auditService.js'

function isValidMarker(marker) {
  if (marker?.type !== 'bounding_box') {
    return false
  }

  const { x, y, width, height } = marker

  return (
    [x, y, width, height].every(Number.isFinite) &&
    x >= 0 &&
    y >= 0 &&
    width > 0 &&
    height > 0 &&
    x + width <= 1.000001 &&
    y + height <= 1.000001
  )
}

const markerStyles = {
  critical: 'border-red-500 bg-red-500/10',
  high: 'border-orange-500 bg-orange-500/10',
  medium: 'border-amber-400 bg-amber-400/10',
  low: 'border-blue-500 bg-blue-500/10',
}

export default function AnnotatedRoomImage({
  file,
  report,
  hazards = [],
  isMockMode = false,
}) {
  const imageRef = useRef(null)

  const [remoteUrl, setRemoteUrl] = useState(
    report?.image_access?.view_url || null
  )

  const [loaded, setLoaded] = useState(false)
  const [failed, setFailed] = useState(false)
  const [refreshing, setRefreshing] = useState(false)

  useEffect(() => {
    const image = imageRef.current

    if (!image) return

    let objectUrl = null

    if (isMockMode && file) {
      objectUrl = URL.createObjectURL(file)
      image.src = objectUrl
    } else if (remoteUrl) {
      image.src = remoteUrl
    }

    return () => {
      image.removeAttribute('src')

      if (objectUrl) {
        URL.revokeObjectURL(objectUrl)
      }
    }
  }, [file, remoteUrl, isMockMode])

  const handleRefresh = async () => {
    if (refreshing || isMockMode) return

    setRefreshing(true)

    try {
      const latestReport =
        await auditService.getAudit(report.audit_id)

      const nextUrl =
        latestReport?.image_access?.view_url

      if (
        latestReport.audit_id !== report.audit_id ||
        latestReport.object_key !== report.object_key ||
        !nextUrl
      ) {
        throw new Error('Image unavailable')
      }

      setLoaded(false)
      setFailed(false)

      if (nextUrl === remoteUrl && imageRef.current) {
        imageRef.current.src = nextUrl
      } else {
        setRemoteUrl(nextUrl)
      }
    } catch {
      setFailed(true)
    } finally {
      setRefreshing(false)
    }
  }

  const hasImage = isMockMode
    ? Boolean(file)
    : Boolean(remoteUrl)

  const markers = hazards
    .map((hazard, index) => ({
      hazard,
      index,
    }))
    .filter(({ hazard }) =>
      isValidMarker(hazard.marker)
    )

  return (
    <section className="
      min-w-0 rounded-2xl border
      border-slate-200 bg-white
      p-5 shadow-sm
    ">
      <header className="mb-4 flex items-center gap-2">
        <ImageIcon className="h-5 w-5 text-orange-600" />

        <h2 className="font-semibold text-slate-900">
          Room image
        </h2>
      </header>

      {hasImage && (
        <div className="
          relative overflow-hidden
          rounded-xl bg-slate-100
        ">
          <img
            ref={imageRef}
            alt="Room submitted for safety assessment"
            onLoad={() => {
              setLoaded(true)
              setFailed(false)
            }}
            onError={() => {
              setLoaded(false)
              setFailed(true)
            }}
            className={`
              block h-auto w-full
              ${failed ? 'hidden' : ''}
            `}
          />

          {!isMockMode && loaded && !failed &&
            markers.map(({ hazard, index }) => {
              const marker = hazard.marker

              return (
                <a
                  key={hazard.hazard_id}
                  href={`#hazard-${hazard.hazard_id}`}
                  aria-label={`Review hazard ${index + 1}: ${hazard.title}`}
                  title={hazard.title}
                  className={`
                    absolute border-2
                    ${markerStyles[hazard.severity] ||
                      'border-slate-500'}
                  `}
                  style={{
                    left: `${marker.x * 100}%`,
                    top: `${marker.y * 100}%`,
                    width: `${marker.width * 100}%`,
                    height: `${marker.height * 100}%`,
                  }}
                >
                  <span className="
                    absolute left-0 top-0
                    rounded-br-md bg-slate-900
                    px-2 py-1 text-xs
                    font-bold text-white
                  ">
                    {index + 1}
                  </span>
                </a>
              )
            })
          }
        </div>
      )}

      {(!hasImage || failed) && (
        <div className="rounded-xl bg-slate-50 p-6 text-center">
          <ImageIcon className="mx-auto mb-3 h-8 w-8 text-slate-400" />

          <p className="text-sm text-slate-500">
            Room image unavailable.
          </p>

          {!isMockMode && (
            <button
              type="button"
              disabled={refreshing}
              onClick={handleRefresh}
              className="
                mt-3 inline-flex items-center gap-2
                text-sm font-semibold text-orange-600
                disabled:opacity-50
              "
            >
              <RefreshCw className="h-4 w-4" />
              {refreshing ? 'Refreshing...' : 'Refresh image'}
            </button>
          )}
        </div>
      )}

      <div className="
        mt-4 flex items-start gap-2
        rounded-xl bg-slate-50 p-3
      ">
        <Info className="h-4 w-4 shrink-0 text-slate-500" />

        <p className="text-xs leading-relaxed text-slate-600">
          {isMockMode
            ? 'Your uploaded image is displayed for reference only. Sample hazard markers are not applied to your photograph.'
            : 'Highlighted areas are approximate visual observations. Non-visual hazards may not have image markers.'}
        </p>
      </div>
    </section>
  )
}
