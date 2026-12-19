
import { useRef, useState } from 'react'

import {
  CloudUpload,
  ImagePlus,
} from 'lucide-react'

import {
  IMAGE_ACCEPT,
} from '../../utils/fileValidation.js'

export default function ImageDropzone({
  onFileSelect,
  onSelectionError,
  disabled = false,
}) {
  const fileInputRef = useRef(null)

  const dragCounterRef = useRef(0)

  const [isDragging, setIsDragging] =
    useState(false)

  const handleFiles = (files) => {
    if (disabled || !files?.length) {
      return
    }

    if (files.length > 1) {
      onSelectionError?.(
        'Please select only one room image at a time.'
      )

      return
    }

    onFileSelect?.(files[0])
  }

  const handleBrowse = () => {
    if (disabled) {
      return
    }

    fileInputRef.current?.click()
  }

  const handleInputChange = (event) => {
    handleFiles(event.target.files)

    // Allow the same file to be selected again.
    event.target.value = ''
  }

  const handleDragEnter = (event) => {
    event.preventDefault()
    event.stopPropagation()

    if (
      disabled ||
      !Array.from(
        event.dataTransfer.types
      ).includes('Files')
    ) {
      return
    }

    dragCounterRef.current += 1

    setIsDragging(true)
  }

  const handleDragOver = (event) => {
    event.preventDefault()
    event.stopPropagation()

    event.dataTransfer.dropEffect =
      disabled ? 'none' : 'copy'
  }

  const handleDragLeave = (event) => {
    event.preventDefault()
    event.stopPropagation()

    dragCounterRef.current = Math.max(
      0,
      dragCounterRef.current - 1
    )

    if (dragCounterRef.current === 0) {
      setIsDragging(false)
    }
  }

  const handleDrop = (event) => {
    event.preventDefault()
    event.stopPropagation()

    dragCounterRef.current = 0

    setIsDragging(false)

    if (disabled) {
      return
    }

    handleFiles(event.dataTransfer.files)
  }

  const dropzoneStyles = disabled
    ? 'cursor-not-allowed border-slate-200 bg-slate-100 opacity-60'
    : isDragging
      ? 'border-orange-500 bg-orange-50 ring-4 ring-orange-100'
      : 'border-slate-300 bg-slate-50 hover:border-orange-400 hover:bg-orange-50/40'

  return (
    <div
      role="group"
      aria-label="Room image upload"
      aria-disabled={disabled}
      onDragEnter={handleDragEnter}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      className={`
        relative flex min-w-0 flex-col
        items-center justify-center
        rounded-2xl border-2 border-dashed
        px-4 py-10 text-center
        transition-colors duration-200
        sm:px-8 sm:py-14
        ${dropzoneStyles}
      `}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept={IMAGE_ACCEPT}
        onChange={handleInputChange}
        disabled={disabled}
        aria-label="Select room image"
        className="hidden"
      />

      <div
        className="
          mb-5 flex h-16 w-16
          items-center justify-center
          rounded-2xl bg-orange-100
          text-orange-600
          sm:h-20 sm:w-20
        "
      >
        <CloudUpload
          className="h-8 w-8 sm:h-10 sm:w-10"
          aria-hidden="true"
        />
      </div>

      <h3
        className="
          text-lg font-semibold
          text-slate-900 sm:text-xl
        "
      >
        {!disabled && isDragging
          ? 'Drop your room image here'
          : 'Drag and drop your room image'}
      </h3>

      <p
        className="
          mt-2 max-w-sm text-sm
          leading-relaxed text-slate-500
        "
      >
        Or select an image from your device
        to begin your safety assessment.
      </p>

      <button
        type="button"
        onClick={handleBrowse}
        disabled={disabled}
        className="
          mt-6 inline-flex items-center
          justify-center gap-2
          rounded-xl bg-orange-600
          px-5 py-3 text-sm font-semibold
          text-white shadow-sm
          transition-colors
          hover:bg-orange-700
          focus-visible:outline-none
          focus-visible:ring-4
          focus-visible:ring-orange-200
          disabled:cursor-not-allowed
          disabled:bg-slate-400
        "
      >
        <ImagePlus
          className="h-5 w-5"
          aria-hidden="true"
        />

        Browse Files
      </button>

      <p
        className="
          mt-4 text-xs leading-relaxed
          text-slate-500
        "
      >
        JPG, JPEG, PNG or WebP
        <span className="mx-2">·</span>
        Maximum 5 MB
      </p>

      <span
        className="sr-only"
        aria-live="polite"
      >
        {disabled
          ? 'Image selection is unavailable.'
          : isDragging
            ? 'Ready to receive your image.'
            : 'Ready for image selection.'}
      </span>
    </div>
  )
}
