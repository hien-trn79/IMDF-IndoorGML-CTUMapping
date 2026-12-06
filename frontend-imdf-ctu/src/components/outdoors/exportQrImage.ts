import QRCodeStyling from 'qr-code-styling'
import ctuLogo from '/ctu-logo.png'

interface ExportQrOptions {
  featureId: string | number
  amenityName: string
  ordinal?: number
  unitName?: string | null
}

export async function downloadAmenityQrImage({
  featureId,
  amenityName,
  ordinal = 0,
  unitName,
}: ExportQrOptions) {
  // 1. Nội dung chuẩn hóa bên trong mã QR
  const qrPayload = `${window.location.origin}/map?qrAmenityId=${featureId}`

  // 2. Khởi tạo mã QR có logo CTU ở giữa
  const qrCode = new QRCodeStyling({
    width: 280,
    height: 280,
    type: 'canvas',
    data: qrPayload,
    image: ctuLogo,
    dotsOptions: {
      color: '#0054A6',
      type: 'rounded',
    },
    cornersSquareOptions: {
      color: '#003B73',
      type: 'extra-rounded',
    },
    backgroundOptions: {
      color: '#FFFFFF',
    },
    imageOptions: {
      crossOrigin: 'anonymous',
      margin: 5,
      imageSize: 0.25,
    },
    qrOptions: {
      errorCorrectionLevel: 'H', // Bắt buộc mức H (30%) để không bị logo che mất dữ liệu
    },
  })

  // 3. Chuyển QR thành đối tượng Image
  const rawBlob = await qrCode.getRawData('png')
  if (!rawBlob) throw new Error('Không thể tạo dữ liệu ảnh QR')

  const qrImg = new Image()
  const objectUrl = URL.createObjectURL(rawBlob)
  qrImg.src = objectUrl
  await new Promise<void>((resolve, reject) => {
    qrImg.onload = () => resolve()
    qrImg.onerror = () => reject(new Error('Lỗi tải ảnh QR'))
  })

  // 4. Vẽ khung tem in hoàn chỉnh lên Canvas (QR + Logo + Tên địa điểm & Tầng)
  const canvas = document.createElement('canvas')
  const width = 380
  const height = 470
  canvas.width = width
  canvas.height = height

  const ctx = canvas.getContext('2d')!

  // Nền trắng & khung viền xanh CTU
  ctx.fillStyle = '#FFFFFF'
  ctx.fillRect(0, 0, width, height)
  ctx.strokeStyle = '#0054A6'
  ctx.lineWidth = 6
  ctx.strokeRect(10, 10, width - 20, height - 20)

  // Tiêu đề phía trên
  ctx.fillStyle = '#0054A6'
  ctx.font = 'bold 16px sans-serif'
  ctx.textAlign = 'center'
  ctx.fillText('CẬP NHẬT ĐỊNH VỊ TRONG NHÀ', width / 2, 46)

  // Vẽ mã QR vào giữa
  ctx.drawImage(qrImg, 50, 65, 280, 280)

  // Nhãn tên địa điểm bên dưới
  const title = (amenityName || `Vị trí #${featureId}`).toUpperCase()
  ctx.fillStyle = '#0F172A'
  ctx.font = 'bold 16px sans-serif'
  ctx.fillText(title, width / 2, 380)

  // Nhãn tầng & phòng (nếu có)
  const floorText = ordinal === 0 ? 'Tầng Trệt (Tầng 0)' : `Tầng ${ordinal}`
  const subText = unitName ? `${unitName} - ${floorText}` : floorText
  ctx.fillStyle = '#475569'
  ctx.font = '14px sans-serif'
  ctx.fillText(subText, width / 2, 408)

  // Mã ID nhỏ ở đáy tem
  ctx.fillStyle = '#94A3B8'
  ctx.font = '12px monospace'
  ctx.fillText(`ID: #${featureId}`, width / 2, 436)

  // 5. Kích hoạt tải file PNG về máy
  const link = document.createElement('a')
  const safeName = (amenityName || `qr_${featureId}`).replace(/\s+/g, '_')
  link.download = `QR_${featureId}_${safeName}.png`
  link.href = canvas.toDataURL('image/png')
  link.click()

  URL.revokeObjectURL(objectUrl)
}
