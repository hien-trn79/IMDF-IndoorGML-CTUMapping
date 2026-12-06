import { useEffect, useId, useRef, useState } from 'react'
import { Html5Qrcode } from 'html5-qrcode'
import { Camera, ImageUp, Loader2, QrCode, X } from 'lucide-react'

interface ModalQrScannerProps {
  isOpen: boolean
  isProcessing?: boolean
  errorMessage?: string | null
  onClose: () => void
  onScanSuccess: (decodedText: string) => void
}

export default function ModalQrScanner({
  isOpen,
  isProcessing = false,
  errorMessage = null,
  onClose,
  onScanSuccess,
}: ModalQrScannerProps) {
  const [mode, setMode] = useState<'camera' | 'file'>('camera')
  const [cameraError, setCameraError] = useState<string | null>(null)
  const [isStartingCamera, setIsStartingCamera] = useState(false)
  const [fileError, setFileError] = useState<string | null>(null)

  const rawId = useId().replace(/:/g, '')
  const readerElementId = `qr-reader-${rawId}`
  const scannerRef = useRef<Html5Qrcode | null>(null)
  const hasScannedRef = useRef(false)
  const onScanSuccessRef = useRef(onScanSuccess)

  useEffect(() => {
    onScanSuccessRef.current = onScanSuccess
  }, [onScanSuccess])

  const stopCameraSafely = async () => {
    const scanner = scannerRef.current
    if (!scanner) return
    scannerRef.current = null
    try {
      if (scanner.isScanning) {
        await scanner.stop()
      }
    } catch {
      // Bỏ qua lỗi nếu camera đã dừng trước đó
    }
    try {
      scanner.clear()
    } catch {
      // Bỏ qua lỗi khi DOM đã unmount
    }
  }

  useEffect(() => {
    if (!isOpen || mode !== 'camera') {
      void stopCameraSafely()
      return
    }

    let cancelled = false
    hasScannedRef.current = false
    setCameraError(null)
    setIsStartingCamera(true)

    const startScanner = async () => {
      try {
        // Chờ 1 nhịp để DOM element render xong
        await new Promise((r) => setTimeout(r, 80))
        if (cancelled) return

        const el = document.getElementById(readerElementId)
        if (!el) return

        const html5QrCode = new Html5Qrcode(readerElementId)
        scannerRef.current = html5QrCode

        await html5QrCode.start(
          { facingMode: 'environment' },
          {
            fps: 10,
            qrbox: { width: 220, height: 220 },
            aspectRatio: 1.0,
          },
          (decodedText) => {
            if (hasScannedRef.current || cancelled) return
            hasScannedRef.current = true
            void stopCameraSafely()
            onScanSuccessRef.current(decodedText)
          },
          () => {
            // Bỏ qua frame không có mã QR
          }
        )
      } catch (err) {
        if (!cancelled) {
          const msg = err instanceof Error ? err.message : String(err)
          setCameraError(
            msg.toLowerCase().includes('permission') || msg.toLowerCase().includes('notallowed')
              ? 'Trình duyệt chưa được cấp quyền Camera. Vui lòng cấp quyền hoặc chọn ảnh mã QR.'
              : 'Không thể mở Camera trên thiết bị này. Bạn có thể chuyển sang tab "Chọn ảnh QR".'
          )
        }
      } finally {
        if (!cancelled) setIsStartingCamera(false)
      }
    }

    void startScanner()

    return () => {
      cancelled = true
      void stopCameraSafely()
    }
  }, [isOpen, mode, readerElementId])

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return

    setFileError(null)
    const fileScannerId = `${readerElementId}-file`
    let fileScanner: Html5Qrcode | null = null
    try {
      fileScanner = new Html5Qrcode(fileScannerId)
      const decodedText = await fileScanner.scanFile(file, false)
      onScanSuccessRef.current(decodedText)
    } catch {
      setFileError('Không nhận diện được mã QR từ ảnh này. Vui lòng thử ảnh rõ nét hơn.')
    } finally {
      try {
        fileScanner?.clear()
      } catch {
        // ignore
      }
    }
  }

  if (!isOpen) return null

  return (
    <div
      className="fixed inset-0 z-3500 flex items-end sm:items-center justify-center p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Quét mã QR cập nhật vị trí"
    >
      <div className="absolute inset-0 bg-slate-900/50 backdrop-blur-sm" onClick={onClose} />

      <div
        className="relative z-10 w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90dvh] animate-in slide-in-from-bottom sm:zoom-in-95 duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drag handle trên mobile */}
        <div className="flex justify-center pt-2.5 sm:hidden shrink-0">
          <div className="h-1 w-10 rounded-full bg-slate-300" />
        </div>

        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-4 sm:px-5 pt-3 sm:pt-4 pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2.5">
            <div className="rounded-2xl bg-linear-to-br from-sky-600 to-indigo-600 p-2 text-white shadow-md shadow-sky-500/20">
              <QrCode size={18} />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-bold text-slate-900">
                Quét mã QR vị trí
              </h3>
              <p className="text-[11px] text-slate-500">
                Cập nhật điểm xuất phát và tính lại lộ trình
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition cursor-pointer"
            aria-label="Đóng"
          >
            <X size={18} />
          </button>
        </div>

        {/* Tabs chọn chế độ quét */}
        <div className="grid grid-cols-2 gap-2 px-4 sm:px-5 pt-3">
          <button
            type="button"
            onClick={() => {
              setFileError(null)
              setMode('camera')
            }}
            className={`flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-bold border transition cursor-pointer ${
              mode === 'camera'
                ? 'border-sky-500 bg-sky-50 text-sky-700'
                : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
            }`}
          >
            <Camera size={14} />
            <span>Quét Camera</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setCameraError(null)
              setMode('file')
            }}
            className={`flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-bold border transition cursor-pointer ${
              mode === 'file'
                ? 'border-sky-500 bg-sky-50 text-sky-700'
                : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
            }`}
          >
            <ImageUp size={14} />
            <span>Chọn ảnh QR</span>
          </button>
        </div>

        {/* Nội dung quét */}
        <div className="p-4 sm:p-5 space-y-3 overflow-y-auto">
          {isProcessing ? (
            <div className="flex flex-col items-center justify-center py-10 text-center space-y-2">
              <Loader2 size={32} className="animate-spin text-sky-600" />
              <p className="text-sm font-semibold text-slate-700">
                Đang xác định vị trí và cập nhật lộ trình...
              </p>
            </div>
          ) : mode === 'camera' ? (
            <div className="space-y-2">
              <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-slate-950 min-h-60 flex items-center justify-center">
                <div id={readerElementId} className="w-full" />
                {isStartingCamera && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-slate-900/80 text-white text-xs">
                    <Loader2 size={24} className="animate-spin text-sky-400" />
                    <span>Đang khởi động camera...</span>
                  </div>
                )}
              </div>

              {cameraError && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
                  {cameraError}
                </div>
              )}

              <p className="text-center text-[11px] text-slate-500">
                Hướng camera vào mã QR định vị dán tại điểm tiện ích (Amenity).
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              <div id={`${readerElementId}-file`} className="hidden" />
              <label className="flex flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-sky-300 bg-sky-50/50 py-10 px-4 text-center cursor-pointer hover:border-sky-400 hover:bg-sky-50 transition">
                <ImageUp size={32} className="text-sky-600" />
                <span className="text-sm font-bold text-sky-800">
                  Chọn ảnh mã QR từ thiết bị
                </span>
                <span className="text-xs text-slate-500">
                  Hỗ trợ PNG, JPG, JPEG (ví dụ tem QR đã xuất)
                </span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handleFileChange}
                />
              </label>

              {fileError && (
                <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">
                  {fileError}
                </div>
              )}
            </div>
          )}

          {errorMessage && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-medium text-red-700">
              {errorMessage}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
