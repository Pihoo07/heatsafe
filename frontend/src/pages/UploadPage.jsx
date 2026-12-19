
import {
  useEffect,
  useRef,
  useState,
} from 'react'

import {
  AlertCircle,
  ArrowRight,
  LoaderCircle,
  LockKeyhole,
  X,
} from 'lucide-react'
import { useNavigate } from 'react-router-dom'

import ImageDropzone from '../components/audit/ImageDropzone.jsx'
import ImagePreview from '../components/audit/ImagePreview.jsx'
import UploadProgress from '../components/audit/UploadProgress.jsx'
import PhotoGuidelines from '../components/audit/PhotoGuidelines.jsx'

import useAudit from '../hooks/useAudit.js'
import auditService from '../services/auditService.js'

import {
  validateRoomImage,
  createUploadMetadata,
} from '../utils/fileValidation.js'

export default function UploadPage() {
  const navigate = useNavigate()
  // Global audit context
  const {
    auditState,
    setImageFile,
    setUploadData,
  } = useAudit()

  const {
    imageFile,
    uploadId,
    objectKey,
  } = auditState

  // Image selection and validation state
  const [imageDetails, setImageDetails] =
    useState(null)

  const [error, setError] =
    useState(null)

  const [isValidating, setIsValidating] =
    useState(false)

  const [failedPreviewFile, setFailedPreviewFile] =
    useState(null)

  // Upload state
  const [isUploading, setIsUploading] =
    useState(false)

  const [uploadProgress, setUploadProgress] =
    useState(0)

  const [uploadStage, setUploadStage] =
    useState('idle')

  const [uploadError, setUploadError] =
    useState(null)

  // Asynchronous request protection
  const validationRequestRef = useRef(0)
  const validationLockRef = useRef(false)

  const uploadRequestRef = useRef(0)
  const uploadLockRef = useRef(false)

  const mountedRef = useRef(false)

  // Derived state
  const isBusy =
    isValidating || isUploading

  const isImageUploaded = Boolean(
    imageFile && uploadId && objectKey
  )

  const isMockMode =
    auditService.isMockMode()

  const previewError =
    Boolean(imageFile) &&
    failedPreviewFile === imageFile

  const dimensions =
    imageDetails?.file === imageFile
      ? imageDetails.dimensions
      : null

  // Component lifecycle protection
  useEffect(() => {
    mountedRef.current = true

    return () => {
      mountedRef.current = false

      validationRequestRef.current += 1
      validationLockRef.current = false

      uploadRequestRef.current += 1
      uploadLockRef.current = false
    }
  }, [])

  // Restore image dimensions when
  // returning to the upload page.
  useEffect(() => {
    if (!imageFile) {
      return
    }

    let cancelled = false

    async function restoreImageDetails() {
      const result =
        await validateRoomImage(imageFile)

      if (cancelled) {
        return
      }

      if (result.valid) {
        setImageDetails({
          file: imageFile,
          dimensions: {
            width: result.width,
            height: result.height,
          },
        })
      } else {
        setFailedPreviewFile(imageFile)
      }
    }

    restoreImageDetails()

    return () => {
      cancelled = true
    }
  }, [imageFile])

  // Select or replace an image
  const handleFileSelect = async (file) => {
    if (
      !file ||
      validationLockRef.current ||
      uploadLockRef.current
    ) {
      return
    }

    validationLockRef.current = true

    const requestId =
      ++validationRequestRef.current

    setError(null)
    setIsValidating(true)

    try {
      const result =
        await validateRoomImage(file)

      if (
        !mountedRef.current ||
        requestId !==
        validationRequestRef.current
      ) {
        return
      }

      if (!result.valid) {
        setError(result.message)
        return
      }

      // Update global state only after
      // successful image validation.
      setImageFile(file)

      setImageDetails({
        file,
        dimensions: {
          width: result.width,
          height: result.height,
        },
      })

      setFailedPreviewFile(null)

      // Reset previous upload state.
      setUploadProgress(0)
      setUploadStage('idle')
      setUploadError(null)
    } catch {
      if (
        mountedRef.current &&
        requestId ===
        validationRequestRef.current
      ) {
        setError(
          'Unable to validate the selected image. Please try again.'
        )
      }
    } finally {
      if (
        mountedRef.current &&
        requestId ===
        validationRequestRef.current
      ) {
        validationLockRef.current = false
        setIsValidating(false)
      }
    }
  }

  // Handle dropzone selection errors
  const handleSelectionError = (message) => {
    if (
      !validationLockRef.current &&
      !uploadLockRef.current
    ) {
      setError(message)
    }
  }

  // Remove selected image
  const handleRemoveImage = () => {
    if (
      validationLockRef.current ||
      uploadLockRef.current
    ) {
      return
    }

    validationRequestRef.current += 1
    uploadRequestRef.current += 1

    setImageFile(null)
    setImageDetails(null)
    setFailedPreviewFile(null)
    setError(null)

    setUploadProgress(0)
    setUploadStage('idle')
    setUploadError(null)
  }

  // Handle unexpected preview errors
  const handlePreviewError = () => {
    setFailedPreviewFile(imageFile)

    setError(
      'The selected image could not be displayed. Please replace or remove it.'
    )
  }

  // Main image upload handler
  const handleContinue = async () => {
    if (
      !imageFile ||
      previewError ||
      validationLockRef.current ||
      uploadLockRef.current
    ) {
      return
    }

    // Do not upload the same image again.
    if (isImageUploaded) {
      navigate('/audit/details')
      return
    }

    uploadLockRef.current = true

    const requestId =
      ++uploadRequestRef.current

    const isCurrentRequest = () =>
      mountedRef.current &&
      requestId === uploadRequestRef.current

    setIsUploading(true)
    setUploadProgress(0)
    setUploadStage('requesting_url')
    setUploadError(null)
    setError(null)

    try {
      // Step 1: Prepare upload metadata.
      const metadata =
        createUploadMetadata(imageFile)

      // Step 2: Request a fresh upload URL.
      const uploadData =
        await auditService.getUploadUrl(metadata)

      if (!isCurrentRequest()) {
        return
      }

      // Validate required response fields.
      if (
        typeof uploadData?.upload_id !== 'string' ||
        !uploadData.upload_id.trim() ||
        typeof uploadData.upload_url !== 'string' ||
        !uploadData.upload_url.trim() ||
        typeof uploadData.object_key !== 'string' ||
        !uploadData.object_key.trim() ||
        uploadData.upload_method !== 'PUT'
      ) {
        throw new Error(
          'Invalid upload information received.'
        )
      }

      setUploadStage('uploading')

      // Step 3: Upload the image.
      const uploadResult =
        await auditService.uploadImage(
          uploadData,
          imageFile,
          (progress) => {
            if (
              isCurrentRequest() &&
              Number.isFinite(progress)
            ) {
              setUploadProgress(
                Math.max(
                  0,
                  Math.min(
                    99,
                    Math.round(progress)
                  )
                )
              )
            }
          }
        )

      if (!isCurrentRequest()) {
        return
      }

      // Step 4: Confirm upload success.
      if (
        uploadResult?.status !== 'success' ||
        uploadResult.object_key !==
        uploadData.object_key
      ) {
        throw new Error(
          'The image upload could not be confirmed.'
        )
      }

      // Step 5: Store confirmed upload data.
      setUploadData({
        upload_id: uploadData.upload_id,
        object_key: uploadData.object_key,
      })

      setUploadProgress(100)
      setUploadStage('completed')

      // Proceed only after successful upload.
      navigate('/audit/details')
    } catch (uploadFailure) {
      if (!isCurrentRequest()) {
        return
      }

      setUploadStage('failed')

      switch (uploadFailure?.code) {
        case 'UPLOAD_ACCESS_DENIED':
          setUploadError(
            'The upload was denied or expired. Please try again.'
          )
          break

        case 'NETWORK_ERROR':
          setUploadError(
            'Unable to connect to the upload service. Check your connection and try again.'
          )
          break

        case 'REQUEST_TIMEOUT':
          setUploadError(
            'The image upload timed out. Please try again.'
          )
          break

        case 'RATE_LIMIT_EXCEEDED':
          setUploadError(
            'Too many upload requests. Please wait a moment and try again.'
          )
          break

        case 'SERVICE_UNAVAILABLE':
          setUploadError(
            'The upload service is temporarily unavailable. Please try again later.'
          )
          break

        default:
          setUploadError(
            'Unable to upload your image. Please try again.'
          )
      }
    } finally {
      if (isCurrentRequest()) {
        uploadLockRef.current = false
        setIsUploading(false)
      }
    }
  }
  const handleCancel = () => {
    if (
      validationLockRef.current ||
      uploadLockRef.current
    ) {
      return
    }

    navigate('/')
  }
  return (
    <div className="grid min-w-0 grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
      <section
        aria-labelledby="upload-page-heading"
        className="
        min-w-0 rounded-2xl border
        border-slate-200 bg-white
        p-4 shadow-sm
        sm:p-6 lg:p-8
      "
      >
        {/* Page heading */}
        <header className="mb-6">
          <h2
            id="upload-page-heading"
            className="
            text-xl font-bold
            tracking-tight text-slate-900
            sm:text-2xl
          "
          >
            Upload your room image
          </h2>

          <p
            className="
            mt-2 max-w-2xl text-sm
            leading-relaxed text-slate-500
            sm:text-base
          "
          >
            Start your winter home safety
            assessment with a clear photograph
            of the room you want to assess.
          </p>
        </header>

        <div
          aria-busy={isBusy}
          className="space-y-4"
        >
          {/* Image selection error */}
          {error && (
            <div
              role="alert"
              className="
              flex items-start gap-3
              rounded-xl border
              border-red-200 bg-red-50
              p-4 text-red-700
            "
            >
              <AlertCircle
                className="mt-0.5 h-5 w-5 shrink-0"
                aria-hidden="true"
              />

              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold">
                  Image selection error
                </p>

                <p
                  className="
                  mt-1 break-words
                  text-sm leading-relaxed
                "
                >
                  {error}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setError(null)}
                aria-label="Dismiss error"
                className="
                shrink-0 rounded-md p-1
                hover:bg-red-100
                focus-visible:outline-none
                focus-visible:ring-2
                focus-visible:ring-red-400
              "
              >
                <X
                  className="h-4 w-4"
                  aria-hidden="true"
                />
              </button>
            </div>
          )}

          {/* Image validation status */}
          {isValidating && (
            <div
              role="status"
              className="
              flex items-center gap-3
              rounded-xl border
              border-orange-200 bg-orange-50
              p-4 text-orange-800
            "
            >
              <LoaderCircle
                className="
                h-5 w-5 shrink-0
                animate-spin
              "
                aria-hidden="true"
              />

              <div>
                <p className="text-sm font-semibold">
                  Validating your image...
                </p>

                <p className="mt-1 text-xs">
                  Checking file format, size
                  and image readability.
                </p>
              </div>
            </div>
          )}

          {/* Image preview or dropzone */}
          {imageFile ? (
            <ImagePreview
              file={imageFile}
              dimensions={dimensions}
              onReplace={handleFileSelect}
              onRemove={handleRemoveImage}
              onPreviewError={handlePreviewError}
              previewError={previewError}
              disabled={isBusy}
            />
          ) : (
            <ImageDropzone
              onFileSelect={handleFileSelect}
              onSelectionError={handleSelectionError}
              disabled={isBusy}
            />
          )}

          {/* Upload progress and error status */}
          <UploadProgress
            stage={
              isImageUploaded
                ? 'completed'
                : uploadStage
            }
            progress={uploadProgress}
            error={uploadError}
            isMockMode={isMockMode}
          />

          {/* Privacy notice */}
          <div
            className="
            flex items-start gap-3
            rounded-xl bg-slate-50 p-4
          "
          >
            <LockKeyhole
              className="
              mt-0.5 h-5 w-5 shrink-0
              text-slate-500
            "
              aria-hidden="true"
            />

            <div>
              <p
                className="
                text-sm font-semibold
                text-slate-700
              "
              >
                Your privacy matters
              </p>

              <p
                className="
                mt-1 text-xs leading-relaxed
                text-slate-500 sm:text-sm
              "
              >
                Avoid including people, personal
                documents or sensitive information
                in your room photograph.
              </p>
            </div>
          </div>
        </div>

        {/* Page footer */}
        <footer
          className="
          mt-6 flex flex-col gap-4
          border-t border-slate-200 pt-6
          sm:flex-row sm:items-center
          sm:justify-between
        "
        >
          <p
            className="
            text-xs leading-relaxed
            text-slate-500 sm:text-sm
          "
          >
            {previewError
              ? 'Please replace the selected image.'
              : isImageUploaded
                ? 'Your image has been uploaded successfully.'
                : isUploading
                  ? 'Please wait while your image is uploaded.'
                  : imageFile
                    ? 'Your image is selected and ready.'
                    : 'Select a valid room image to continue.'}
          </p>

          <div
            className="
    flex flex-col gap-3
    sm:flex-row sm:items-center
  "
          >
            <button
              type="button"
              onClick={handleCancel}
              disabled={isBusy}
              className="
      inline-flex items-center
      justify-center rounded-xl
      border border-slate-300
      bg-white px-5 py-3
      text-sm font-semibold
      text-slate-600
      transition-colors
      hover:bg-slate-50
      focus-visible:outline-none
      focus-visible:ring-4
      focus-visible:ring-slate-200
      disabled:cursor-not-allowed
      disabled:opacity-50
    "
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleContinue}
              disabled={
                !imageFile ||
                previewError ||
                isBusy
              }
              className="
            inline-flex items-center
            justify-center gap-2
            rounded-xl bg-orange-600
            px-5 py-3 text-sm
            font-semibold text-white
            transition-colors
            hover:bg-orange-700
            focus-visible:outline-none
            focus-visible:ring-4
            focus-visible:ring-orange-200
            disabled:cursor-not-allowed
            disabled:bg-slate-200
            disabled:text-slate-400
          "
            >
              {isUploading ? (
                <>
                  <LoaderCircle
                    className="h-4 w-4 animate-spin"
                    aria-hidden="true"
                  />

                  Uploading...
                </>
              ) : (
                <>
                  {uploadStage === 'failed'
                    ? 'Retry Upload'
                    : 'Continue to Details'}

                  <ArrowRight
                    className="h-4 w-4"
                    aria-hidden="true"
                  />
                </>
              )}
            </button>
          </div>
        </footer>
      </section>

      <PhotoGuidelines />
    </div>
  )
}