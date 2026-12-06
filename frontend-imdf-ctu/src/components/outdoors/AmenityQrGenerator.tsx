import { useEffect, useRef } from 'react'
import QRCodeStyling from 'qr-code-styling'
import ctuLogo from '../assets/ctu-logo.png'

interface AmenityQrProps {
  amenityFeature: {
    id: string | number
    properties: {
      amenityName: string
      amenityCateName: string
      ordinal: number
      unitName?: string | null
    }
  }
}

export default function AmenityQrGenerator({ amenityFeature }: AmenityQrProps) {
  const qrRef = useRef<HTMLDivElement>(null)
  const qrCode = useRef<QRCodeStyling | null>(null)

  const { id, properties } = amenityFeature

  // Chỉ hiển thị nếu đối tượng thuộc loại QR Location
  if (properties.amenityCateName !== 'QR Location') return null

  // Chuỗi chuẩn hóa nhúng vào QR
  const qrPayload = `${window.location.origin}/map?qrAmenityId=${id}`
  const floorLabel = properties.ordinal === 0 ? 'Tầng Trệt (Tầng 0)' : `Tầng ${properties.ordinal}`
  const subLabel = properties.unitName ? `${properties.unitName} - ${floorLabel}` : floorLabel

  useEffect(() => {
    qrCode.current = new QRCodeStyling({
      width: 220,
      height: 220,
      type: 'canvas',
      data: qrPayload,
      image: ctuLogo,
      dotsOptions: { color: '#0054A6', type: 'rounded' },
      cornersSquareOptions: { color: '#003B73', type: 'extra-rounded' },
      backgroundOptions: { color: '#FFFFFF' },
      imageOptions: { crossOrigin: 'anonymous', margin: 4, imageSize: 0.25 },
      qrOptions: { errorCorrectionLevel: 'H' }, // Mức sửa lỗi cao để không bị logo che mất dữ liệu
    })

    if (qrRef.current) {
      qrRef.current.innerHTML = ''
      qrCode.current.append(qrRef.current)
    }
  }, [qrPayload])

  // Xuất file PNG hoàn chỉnh gồm: Khung + QR Logo CTU + Tên địa điểm & Tầng bên dưới
  const handleDownloadQrCard = async () => {
    if (!qrCode.current) return
    const blob = await qrCode.current.getRawData('png')
    if (!blob) return

    const img = new Image()
    img.src = URL.createObjectURL(blob)
    await new Promise((resolve) => (img.onload = resolve))

    const canvas = document.createElement('canvas')
    canvas.width = 360
    canvas.height = 450
    const ctx = canvas.getContext('2d')!

    // Nền trắng & viền xanh CTU
    ctx.fillStyle = '#FFFFFF'
    ctx.fillRect(0, 0, 360, 450)
    ctx.strokeStyle = '#0054A6'
    ctx.lineWidth = 6
    ctx.strokeRect(8, 8, 344, 434)

    // Tiêu đề trên
    ctx.fillStyle = '#0054A6'
    ctx.font = 'bold 16px sans-serif'
    ctx.textAlign = 'center'
    ctx.fillText('CTU MAPPING - QUÉT VỊ TRÍ', 180, 42)

    // Chèn ảnh QR vào giữa
    ctx.drawImage(img, 50, 60, 260, 260)

    // Thông tin điểm tiện ích bên dưới
    ctx.fillStyle = '#0F172A'
    ctx.font = 'bold 16px sans-serif'
    ctx.fillText(properties.amenityName.toUpperCase(), 180, 360)

    ctx.fillStyle = '#475569'
    ctx.font = '14px sans-serif'
    ctx.fillText(subLabel, 180, 388)

    ctx.fillStyle = '#94A3B8'
    ctx.font = '12px monospace'
    ctx.fillText(`ID: #${id}`, 180, 415)

    const link = document.createElement('a')
    link.download = `QR_${id}_${properties.amenityName.replace(/\s+/g, '_')}.png`
    link.href = canvas.toDataURL('image/png')
    link.click()
  }

  return (
    <div className="mt-4 rounded-xl border border-blue-100 bg-blue-50/40 p-4 text-center">
      <h4 className="mb-2 text-sm font-semibold text-slate-800">Mã QR Định Vị Điểm</h4>
      <div className="mx-auto inline-block rounded-lg bg-white p-2 shadow-sm">
        <div ref={qrRef} />
      </div>
      <p className="mt-2 text-sm font-bold text-slate-900">{properties.amenityName}</p>
      <p className="text-xs text-slate-500">{subLabel}</p>
      <button
        type="button"
        onClick={handleDownloadQrCard}
        className="mt-3 w-full rounded-lg bg-[#0054A6] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#003B73]"
      >
        Xuất mã QR (.PNG)
      </button>
    </div>
  )
}
