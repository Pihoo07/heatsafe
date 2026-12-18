
import { useEffect, useRef } from 'react'

import {
  AlertCircle,
  CheckCircle2,
  Image as ImageIcon,
  RefreshCw,
  Trash2,
} from 'lucide-react'

import {
  IMAGE_ACCEPT,
  formatFileSize,
} from '../../utils/fileValidation.js'

function PreviewImage({
  file,
  onLoad,
  onError,
}) {
  const imageRef = useRef(null)

  useEffect(() => {
    const imageElement = imageRef.current

    if (!imageElement || !file) {
      return
    }

    const objectUrl = URL.createObjectURL(file)

    imageElement.src = objectUrl

    return () => {
      imageElement.removeAttribute('src')
      URL.revokeObjectURL(objectUrl)
    }
  }, [file])

  return (
    <img
      ref={imageRef}
      alt="Selected room for safety assessment"
      onLoad={onLoad}
      onError={onError}
      className="
        block max-h-[420px] w-full
        object-contain
      "
    />
  )
}

export default function ImagePreview({
  file,
  dimensions = null,
  onReplace,
  onRemove,
  onPreviewError,
  disabled = false,
  previewError = false,
}) {
  const fileInputRef = useRef(null)

  if (!file) {
    return null
  }

  const fileType =
    file.type.split('/')[1]?.toUpperCase() ||
    'IMAGE'

  const hasDimensions =
    dimensions?.width > 0 &&
    dimensions?.height > 0

  const handleReplace = () => {
    if (!disabled) {
      fileInputRef.current?.click()
    }
  }

  const handleReplacementChange = (event) => {
    const replacementFile =
      event.target.files?.[0]

    event.target.value = ''

    if (replacementFile && !disabled) {
      onReplace?.(replacementFile)
    }
  }

  const handleRemove = () => {
    if (!disabled) {
      onRemove?.()
    }
  }

  return (
    <section
      aria-label="Selected room image"
      className="
        min-w-0 overflow-hidden
        rounded-2xl border
        border-slate-200 bg-white
      "
    >
      <input
        ref={fileInputRef}
        type="file"
        accept={IMAGE_ACCEPT}
        onChange={handleReplacementChange}
        disabled={disabled}
        aria-label="Select replacement room image"
        className="hidden"
      />

      <div className="p-4 sm:p-5">
        <div
          role="status"
          className={`
            mb-4 flex items-center gap-2
            text-sm font-medium
            ${previewError
              ? 'text-red-700'
              : 'text-emerald-700'}
          `}
        >
          {previewError ? (
            <AlertCircle
              className="h-5 w-5 shrink-0"
              aria-hidden="true"
            />
          ) : (
            <CheckCircle2
              className="h-5 w-5 shrink-0"
              aria-hidden="true"
            />
          )}

          {previewError
            ? 'Image preview unavailable'
            : 'Image successfully selected'}
        </div>

        <div
          className="
            relative flex min-h-40
            items-center justify-center
            overflow-hidden rounded-xl
            bg-slate-100
          "
        >
          {previewError ? (
            <div
              className="
                flex flex-col items-center
                gap-3 px-4 py-10
                text-center text-slate-500
              "
            >
              <AlertCircle
                className="h-10 w-10 text-red-500"
                aria-hidden="true"
              />

              <p className="text-sm">
                This image could not be displayed.
                Please replace or remove it.
              </p>
            </div>
          ) : (
            <PreviewImage
              file={file}
              onError={onPreviewError}
            />
          )}
        </div>

        <div
          className="
            mt-4 flex min-w-0
            items-center gap-3
          "
        >
          <div
            className="
              flex h-12 w-12 shrink-0
              items-center justify-center
              rounded-xl bg-orange-50
              text-orange-600
            "
          >
            <ImageIcon
              className="h-6 w-6"
              aria-hidden="true"
            />
          </div>

          <div className="min-w-0 flex-1">
            <p
              title={file.name}
              className="
                break-all text-sm
                font-semibold text-slate-900
              "
            >
              {file.name}
            </p>

            <div
              className="
                mt-1 flex flex-wrap
                items-center gap-x-2 gap-y-1
                text-xs text-slate-500
              "
            >
              <span>{fileType}</span>

              <span aria-hidden="true">·</span>

              <span>
                {formatFileSize(file.size)}
              </span>

              {hasDimensions && (
                <>
                  <span aria-hidden="true">
                    ·
                  </span>

                  <span>
                    {dimensions.width}
                    {' × '}
                    {dimensions.height}
                  </span>
                </>
              )}
            </div>
          </div>

          {!previewError && (
            <CheckCircle2
              className="
                h-5 w-5 shrink-0
                text-emerald-600
              "
              aria-hidden="true"
            />
          )}
        </div>
      </div>

      <div
        className="
          grid grid-cols-1 gap-3
          border-t border-slate-200
          bg-slate-50 p-4
          sm:grid-cols-2 sm:p-5
        "
      >
        <button
          type="button"
          onClick={handleReplace}
          disabled={disabled}
          className="
            inline-flex items-center
            justify-center gap-2
            rounded-xl border
            border-slate-300 bg-white
            px-4 py-3 text-sm
            font-semibold text-slate-700
            transition-colors
            hover:border-orange-300
            hover:bg-orange-50
            hover:text-orange-700
            focus-visible:outline-none
            focus-visible:ring-4
            focus-visible:ring-orange-200
            disabled:cursor-not-allowed
            disabled:opacity-50
          "
        >
          <RefreshCw
            className="h-4 w-4"
            aria-hidden="true"
          />

          Replace Image
        </button>

        <button
          type="button"
          onClick={handleRemove}
          disabled={disabled}
          className="
            inline-flex items-center
            justify-center gap-2
            rounded-xl border
            border-red-200 bg-white
            px-4 py-3 text-sm
            font-semibold text-red-600
            transition-colors
            hover:border-red-300
            hover:bg-red-50
            focus-visible:outline-none
            focus-visible:ring-4
            focus-visible:ring-red-200
            disabled:cursor-not-allowed
            disabled:opacity-50
          "
        >
          <Trash2
            className="h-4 w-4"
            aria-hidden="true"
          />

          Remove Image
        </button>
      </div>
    </section>
  )
}
