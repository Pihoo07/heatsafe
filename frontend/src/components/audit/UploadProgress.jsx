
import {
  AlertCircle,
  CheckCircle2,
  CloudUpload,
  Info,
  LoaderCircle,
} from 'lucide-react'

export default function UploadProgress({
  stage = 'idle',
  progress = 0,
  error = null,
  isMockMode = false,
}) {
  if (stage === 'idle') {
    return null
  }

  const isPreparing =
    stage === 'requesting_url'

  const isUploading =
    stage === 'uploading'

  const isCompleted =
    stage === 'completed'

  const isFailed =
    stage === 'failed'

  if (
    !isPreparing &&
    !isUploading &&
    !isCompleted &&
    !isFailed
  ) {
    return null
  }

  const safeProgress = isCompleted
    ? 100
    : isPreparing
      ? 0
      : Number.isFinite(progress)
        ? Math.max(
            0,
            Math.min(99, Math.round(progress))
          )
        : 0

  const title = isCompleted
    ? 'Image upload successful'
    : isFailed
      ? 'Image upload failed'
      : isPreparing
        ? 'Preparing image upload'
        : 'Uploading room image'

  const description = isCompleted
    ? 'Your image is ready for the safety questionnaire.'
    : isFailed
      ? 'Your selected image has been preserved.'
      : isPreparing
        ? 'Requesting upload information. Please wait.'
        : 'Please wait while your image is uploaded.'

  const containerStyles = isCompleted
    ? 'border-emerald-200 bg-emerald-50'
    : isFailed
      ? 'border-red-200 bg-red-50'
      : 'border-slate-200 bg-white'

  const iconStyles = isCompleted
    ? 'bg-emerald-100 text-emerald-600'
    : isFailed
      ? 'bg-red-100 text-red-600'
      : 'bg-orange-100 text-orange-600'

  const progressStyles = isCompleted
    ? 'bg-emerald-500'
    : 'bg-orange-500'

  const percentageStyles = isCompleted
    ? 'text-emerald-700'
    : 'text-orange-600'

  return (
    <section
      aria-label="Image upload status"
      className={`
        min-w-0 rounded-2xl border
        p-4 transition-colors
        sm:p-5
        ${containerStyles}
      `}
    >
      <div
        role={isFailed ? 'alert' : 'status'}
        className="
          flex items-start gap-3
          sm:items-center
        "
      >
        <div
          className={`
            flex h-11 w-11 shrink-0
            items-center justify-center
            rounded-xl
            sm:h-12 sm:w-12
            ${iconStyles}
          `}
        >
          {isCompleted ? (
            <CheckCircle2
              className="h-6 w-6"
              aria-hidden="true"
            />
          ) : isFailed ? (
            <AlertCircle
              className="h-6 w-6"
              aria-hidden="true"
            />
          ) : isPreparing ? (
            <LoaderCircle
              className="
                h-6 w-6
                motion-safe:animate-spin
              "
              aria-hidden="true"
            />
          ) : (
            <CloudUpload
              className="h-6 w-6"
              aria-hidden="true"
            />
          )}
        </div>

        <div className="min-w-0 flex-1">
          <h3
            className="
              text-sm font-semibold
              text-slate-900
              sm:text-base
            "
          >
            {title}
          </h3>

          <p
            className="
              mt-1 text-xs
              leading-relaxed
              text-slate-500
              sm:text-sm
            "
          >
            {description}
          </p>

          {isFailed && (
            <p
              className="
                mt-3 break-words
                text-sm leading-relaxed
                text-red-700
              "
            >
              {error ||
                'Unable to upload your image. Please try again.'}
            </p>
          )}
        </div>

        {!isFailed && (
          <span
            aria-hidden="true"
            className={`
              shrink-0 text-lg
              font-bold tabular-nums
              sm:text-xl
              ${percentageStyles}
            `}
          >
            {safeProgress}%
          </span>
        )}
      </div>

      {!isFailed && (
        <div className="mt-5">
          <div
            role="progressbar"
            aria-label="Image upload progress"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={safeProgress}
            className="
              h-2.5 w-full
              overflow-hidden rounded-full
              bg-slate-200
            "
          >
            <div
              className={`
                h-full rounded-full
                motion-safe:transition-all
                motion-safe:duration-300
                ${progressStyles}
              `}
              style={{
                width: `${safeProgress}%`,
              }}
            />
          </div>

          <div
            className="
              mt-2 flex items-center
              justify-between gap-2
              text-xs text-slate-500
            "
          >
            <span>
              {isCompleted
                ? 'Upload complete'
                : 'Upload progress'}
            </span>

            <span className="tabular-nums">
              {safeProgress}%
            </span>
          </div>
        </div>
      )}

      {isFailed && (
        <div
          className="
            mt-4 rounded-xl
            border border-red-200
            bg-white/70 p-3
          "
        >
          <p
            className="
              text-xs leading-relaxed
              text-red-700 sm:text-sm
            "
          >
            Use the Retry Upload button below
            to try again without selecting
            your image again.
          </p>
        </div>
      )}

      {isMockMode && (
        <div
          className="
            mt-4 flex items-start gap-2
            border-t border-slate-200
            pt-3
          "
        >
          <Info
            className="
              mt-0.5 h-4 w-4
              shrink-0 text-slate-500
            "
            aria-hidden="true"
          />

          <p
            className="
              text-xs leading-relaxed
              text-slate-500
            "
          >
            Demonstration mode — upload
            progress is simulated. No
            photograph is transmitted
            to the server.
          </p>
        </div>
      )}
    </section>
  )
}
