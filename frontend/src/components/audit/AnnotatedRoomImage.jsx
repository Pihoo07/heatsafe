import { useEffect, useRef, useState } from 'react'

import {
  Image as ImageIcon,
  Info,
  RefreshCw,
  LoaderCircle,
} from 'lucide-react'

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

function isValidImageUrl(value) {
  if (
    typeof value !== 'string' ||
    !value.trim()
  ) {
    return false
  }

  try {
    const url = new URL(value)

    return (
      url.protocol === 'https:' &&
      !url.username &&
      !url.password &&
      !url.hash &&
      !url.hostname.endsWith('.invalid')
    )
  } catch {
    return false
  }
}

const markerStyles = {
  critical: 'border-red-500 bg-red-500/10',
  high: 'border-orange-500 bg-orange-500/10',
  medium: 'border-amber-400 bg-amber-400/10',
  low: 'border-blue-500 bg-blue-500/10',
}

function RoomImageContent({
  file,
  report,
  hazards,
  isMockMode,
}) {
  const imageRef = useRef(null)
  const mountedRef = useRef(false)
  const refreshLockRef = useRef(false)

  const [remoteUrl, setRemoteUrl] = useState(
    () => {
      const url = report?.image_access?.view_url

      return !isMockMode && isValidImageUrl(url)
        ? url
        : null
    }
  )

  const [imageStatus, setImageStatus] =
    useState('loading')

  const [refreshing, setRefreshing] =
    useState(false)

  const [refreshError, setRefreshError] =
    useState(null)

  const [imageAttempt, setImageAttempt] =
    useState(0)

  useEffect(() => {
    mountedRef.current = true

    return () => {
      mountedRef.current = false
    }
  }, [])

  const hasImage = isMockMode
    ? Boolean(file)
    : Boolean(remoteUrl)

  useEffect(() => {
    const image = imageRef.current

    if (!image) return

    let objectUrl = null

    if (isMockMode && file) {
      objectUrl = URL.createObjectURL(file)
      image.src = objectUrl
    } else if (!isMockMode && remoteUrl) {
      image.src = remoteUrl
    }

    return () => {
      image.removeAttribute('src')

      if (objectUrl) {
        URL.revokeObjectURL(objectUrl)
      }
    }
  }, [
    file,
    remoteUrl,
    isMockMode,
    imageAttempt,
  ])

  const handleRefresh = async () => {
    if (refreshLockRef.current) return

    setRefreshError(null)

    // Retry the local image without contacting
    // the backend in demonstration mode.
    if (isMockMode) {
      if (!file) return

      setImageStatus('loading')
      setImageAttempt((previous) => previous + 1)
      return
    }

    if (
      !report?.audit_id ||
      !report?.object_key
    ) {
      setRefreshError(
        'The original audit reference is unavailable.'
      )
      return
    }

    refreshLockRef.current = true
    setRefreshing(true)

    try {
      const latestReport =
        await auditService.getAudit(report.audit_id)

      if (!mountedRef.current) return

      const nextUrl =
        latestReport?.image_access?.view_url

      if (
        latestReport?.status !== 'success' ||
        latestReport.audit_id !== report.audit_id ||
        latestReport.object_key !== report.object_key ||
        !isValidImageUrl(nextUrl)
      ) {
        throw new Error('Image unavailable')
      }

      setImageStatus('loading')
      setRemoteUrl(nextUrl)

      // Retry even if the returned URL is identical.
      setImageAttempt((previous) => previous + 1)
    } catch (failure) {
      if (!mountedRef.current) return

      setImageStatus('failed')

      switch (failure?.code) {
        case 'UNAUTHORIZED':
        case 'AUTH_REQUIRED':
          setRefreshError(
            'Your session is unavailable or has expired. Sign in again to access this image.'
          )
          break

        case 'ACCESS_DENIED':
          setRefreshError(
            'You do not have permission to access this image.'
          )
          break

        case 'AUDIT_NOT_FOUND':
        case 'IMAGE_NOT_FOUND':
          setRefreshError(
            'The original audit or room image could not be found.'
          )
          break

        case 'NETWORK_ERROR':
        case 'REQUEST_TIMEOUT':
          setRefreshError(
            'Unable to refresh the image. Check your connection and try again.'
          )
          break

        case 'RATE_LIMIT_EXCEEDED':
          setRefreshError(
            'Too many requests. Wait before refreshing again.'
          )
          break

        default:
          setRefreshError(
            'A new image access URL could not be retrieved.'
          )
      }
    } finally {
      refreshLockRef.current = false

      if (mountedRef.current) {
        setRefreshing(false)
      }
    }
  }

  const loaded = imageStatus === 'loaded'
  const failed = imageStatus === 'failed'

  const markers = isMockMode
    ? []
    : hazards
        .map((hazard, index) => ({
          hazard,
          index,
        }))
        .filter(({ hazard }) =>
          hazard.finding_status !== 'resolved' &&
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
            key={imageAttempt}
            ref={imageRef}
            alt="Room submitted for safety assessment"
            referrerPolicy="no-referrer"
            onLoad={() => {
              setImageStatus('loaded')
              setRefreshError(null)
            }}
            onError={() => {
              setImageStatus('failed')
            }}
            className={`
              block h-auto w-full
              ${!loaded ? 'hidden' : ''}
            `}
          />

          {loaded && !failed &&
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

      {(
        refreshing ||
        (hasImage && imageStatus === 'loading')
      ) && (
        <div
          role="status"
          className="
            flex items-center justify-center gap-2
            rounded-xl bg-slate-50 p-6
            text-sm text-slate-600
          "
        >
          <LoaderCircle className="
            h-5 w-5 animate-spin text-orange-600
          " />

          {refreshing
            ? 'Refreshing image access...'
            : 'Loading room image...'}
        </div>
      )}

      {(!hasImage || failed) && !refreshing && (
        <div className="
          rounded-xl bg-slate-50 p-6 text-center
        ">
          <ImageIcon className="
            mx-auto mb-3 h-8 w-8 text-slate-400
          " />

          <p className="text-sm text-slate-500">
            Room image unavailable.
          </p>

          {refreshError && (
            <p
              role="alert"
              className="
                mt-2 text-xs leading-relaxed
                text-red-600
              "
            >
              {refreshError}
            </p>
          )}

          {(!isMockMode || file) && (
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

              {isMockMode
                ? 'Retry image'
                : 'Refresh image'}
            </button>
          )}
        </div>
      )}

      <div className="
        mt-4 flex items-start gap-2
        rounded-xl bg-slate-50 p-3
      ">
        <Info className="
          h-4 w-4 shrink-0 text-slate-500
        " />

        <p className="
          text-xs leading-relaxed text-slate-600
        ">
          {isMockMode
            ? 'Your uploaded image is displayed for reference only. Sample hazard markers are not applied to your photograph.'
            : 'Highlighted areas are approximate visual observations. Non-visual hazards may not have image markers. Image access is temporary and can be refreshed when unavailable.'}
        </p>
      </div>
    </section>
  )
}

export default function AnnotatedRoomImage({
  file,
  report,
  hazards = [],
  isMockMode = false,
}) {
  const mockMode =
    isMockMode ||
    auditService.isMockMode() ||
    report?.is_mock === true

  const imageIdentity = JSON.stringify([
    mockMode,
    report?.audit_id || null,
    report?.object_key || null,
    report?.image_access?.view_url || null,
    file?.name || null,
    file?.size || null,
    file?.lastModified || null,
  ])

  return (
    <RoomImageContent
      key={imageIdentity}
      file={file}
      report={report}
      hazards={hazards}
      isMockMode={mockMode}
    />
  )
}
