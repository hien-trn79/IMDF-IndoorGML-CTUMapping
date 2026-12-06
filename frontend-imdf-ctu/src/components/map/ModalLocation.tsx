import {
  ChevronDown,
  ChevronUp,
  ClockIcon,
  Copy,
  Check,
  Footprints,
  GlobeIcon,
  Loader2,
  GraduationCap,
  Landmark,
  Layers,
  MapPin,
  Navigation,
  QrCode,
  RotateCcw,
  Sparkles,
  X,
} from 'lucide-react'
import { notification } from 'antd'
import { useState } from 'react'
import { useNavigateContext } from '../../context/NavigateContext'
import {
  MAIN_ENTRANCE_COORDINATE,
  MAIN_ENTRANCE_HEX,
  type RouteData,
} from './OutdoorRoutingService'
import { fetchIndoorShortestPath } from '../../services/indoorRoutingService'
import ModalQrScanner from './ModalQrScanner'
import type { SearchResultItem } from '../../utils/searchUtils'

interface ModalLocationProps {
  setIsCloseModal: (isClose: boolean) => void
  onFitRoute?: () => void
  routeData?: RouteData | null
  isRouting?: boolean
  onClearRoute?: () => void
}

export default function ModalLocation({
  setIsCloseModal,
  onFitRoute,
  routeData = null,
  isRouting = false,
  onClearRoute,
}: ModalLocationProps) {
  const navigateCtx = useNavigateContext() as any
  const {
    selectedDestination,
    setShowDirectionsModal,
    buildingData,
    indoorRouteData,
    setIndoorRouteData,
    setIndoorRouteError,
    clearRoute,
    calculateRoute,
    setUserLocation,
    floorLevelIds,
    levelsData,
    setSelectedFloor,
    loadFloorData,
  } = navigateCtx

  const [isCopied, setIsCopied] = useState(false)
  const [showSteps, setShowSteps] = useState(false)
  const [isQrOpen, setIsQrOpen] = useState(false)
  const [isQrProcessing, setIsQrProcessing] = useState(false)
  const [qrError, setQrError] = useState<string | null>(null)

  const dest = selectedDestination

  const isPlace = dest?.category === 'place'
  const isRoom = dest?.category === 'unit' || dest?.category === 'anchor'
  const roomCode: string | undefined =
    dest?.category === 'unit'
      ? dest.title
      : dest?.category === 'anchor'
        ? dest.rawProperties?.unitName
        : undefined

  const buildingProps: any = (buildingData as any)?.properties
  const buildingName: string | undefined = isPlace
    ? undefined
    : (buildingProps?.['name:vi'] ?? buildingProps?.name)

  const [lat, lng] = dest?.coordinates ?? []
  const googleMapsUrl =
    isPlace && lat !== undefined
      ? `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`
      : undefined

  const hasIndoorRoute = Boolean(indoorRouteData?.features && indoorRouteData.features.length > 0)
  const hasAnyRoute = Boolean(routeData) || hasIndoorRoute

  const handleCopyCode = () => {
    if (!roomCode) return
    navigator.clipboard.writeText(roomCode)
    setIsCopied(true)
    setTimeout(() => setIsCopied(false), 2000)
  }

  const handleClearAllRoutes = () => {
    if (onClearRoute) {
      onClearRoute()
    } else {
      clearRoute?.()
    }
    setIndoorRouteData?.(null)
  }

  // Trích xuất ID của Amenity từ chuỗi mã QR (URL ?qrAmenityId=..., số thuần hoặc JSON)
  const parseAmenityIdFromQr = (rawText: string): number | null => {
    const trimmed = rawText.trim()
    if (/^\d+$/.test(trimmed)) {
      const n = Number(trimmed)
      return Number.isInteger(n) && n > 0 ? n : null
    }
    try {
      const url = new URL(trimmed)
      const q = url.searchParams.get('qrAmenityId') ?? url.searchParams.get('amenityId')
      if (q && /^\d+$/.test(q)) return Number(q)
    } catch {
      // Không phải URL hợp lệ, thử regex hoặc JSON bên dưới
    }
    const match = trimmed.match(/[?&]qrAmenityId=(\d+)/i)
    if (match) return Number(match[1])
    try {
      const parsed = JSON.parse(trimmed)
      const candidate = parsed?.qrAmenityId ?? parsed?.amenityId ?? parsed?.id
      const n = Number(candidate)
      if (Number.isInteger(n) && n > 0) return n
    } catch {
      // ignore
    }
    return null
  }

  const resolveTargetEntityId = (item: SearchResultItem): number | null => {
    const candidates =
      item.category === 'unit'
        ? [
            item.unitId,
            item.rawProperties?.unit_id,
            item.rawProperties?.unitId,
            item.rawProperties?.id,
            item.id,
          ]
        : [item.rawProperties?.id, item.id]

    for (const candidate of candidates) {
      if (candidate === null || candidate === undefined || candidate === '') continue
      const parsed = Number(candidate)
      if (Number.isInteger(parsed) && parsed > 0) return parsed
    }
    return null
  }

  // Quét mã QR Amenity -> xác định vị trí & tầng -> tính lại lộ trình tới điểm đích
  const handleQrScanSuccess = async (decodedText: string) => {
    setQrError(null)
    const amenityId = parseAmenityIdFromQr(decodedText)
    if (!amenityId) {
      setQrError('Mã QR không hợp lệ hoặc không chứa thông tin điểm định vị (qrAmenityId).')
      return
    }

    if (!dest) {
      setQrError('Chưa có điểm đích để tính lộ trình.')
      return
    }

    setIsQrProcessing(true)
    try {
      const res = await fetch(`http://localhost:8081/api/amenities/${amenityId}`)
      if (!res.ok) {
        throw new Error(`Không tìm thấy thông tin điểm định vị #${amenityId} (HTTP ${res.status}).`)
      }
      const amenityFeature = await res.json()
      const props = amenityFeature?.properties ?? {}
      const amenityName = props.amenityName || `Vị trí #${amenityId}`
      const ordinal = typeof props.ordinal === 'number' ? props.ordinal : Number(props.ordinal)

      // Cập nhật marker chấm xanh vị trí hiện tại lên bản đồ
      const coords = amenityFeature?.geometry?.coordinates
      if (Array.isArray(coords) && coords.length >= 2) {
        setUserLocation?.([Number(coords[1]), Number(coords[0])])
      }

      // Tìm levelId tương ứng với tầng của Amenity
      const floorKey = ordinal === 0 ? 'G' : String(ordinal)
      let sourceLevelId: number | undefined = floorLevelIds?.[floorKey]
      if (sourceLevelId === undefined && levelsData?.features) {
        const matchedLevel = levelsData.features.find(
          (l: any) => Number(l?.properties?.ordinal) === ordinal
        )
        if (matchedLevel?.id != null) sourceLevelId = Number(matchedLevel.id)
      }

      if (sourceLevelId == null || Number.isNaN(sourceLevelId)) {
        throw new Error(`Không xác định được tầng (Tầng ${ordinal}) trong tòa nhà hiện tại.`)
      }

      setIndoorRouteError?.(null)

      if (dest.category === 'place') {
        // Điểm đích ngoài trời: Indoor từ Amenity ra cổng chính + OSRM từ cổng chính tới đích
        const mainEntranceItem: SearchResultItem = {
          id: MAIN_ENTRANCE_HEX,
          title: 'Cổng chính',
          subtitle: 'Cổng chính trường CNTT & TT',
          category: 'place',
          coordinates: MAIN_ENTRANCE_COORDINATE,
        }
        const ok = await calculateRoute?.(mainEntranceItem, dest)
        if (!ok) throw new Error('Không thể tính tuyến đường ngoài trời tới điểm đích.')

        const indoorData = await fetchIndoorShortestPath({
          sourceNodeId: amenityId,
          sourceLocationType: 'amenity',
          targetNodeId: null as unknown as number,
          targetLocationType: 'anchor',
          sourceLevelId,
          targetLevelId: null as unknown as number,
          isOutdoorIncluded: true,
        })
        setIndoorRouteData?.(indoorData)
      } else {
        // Điểm đích trong nhà: tìm đường trực tiếp từ node Amenity tới đích
        if (dest.levelId == null) {
          throw new Error('Thiếu thông tin tầng của điểm đến.')
        }
        const targetNodeId = resolveTargetEntityId(dest)
        if (targetNodeId == null) {
          throw new Error('Không xác định được ID của điểm đến.')
        }

        clearRoute?.()
        const indoorData = await fetchIndoorShortestPath({
          sourceNodeId: amenityId,
          sourceLocationType: 'amenity',
          targetNodeId,
          targetLocationType: dest.category,
          sourceLevelId,
          targetLevelId: dest.levelId,
          isOutdoorIncluded: false,
        })
        setIndoorRouteData?.(indoorData)
      }

      // Chuyển bản đồ sang tầng của Amenity vừa quét
      setSelectedFloor?.(floorKey)
      await loadFloorData?.(sourceLevelId)

      setIsQrOpen(false)
      notification.success({
        message: 'Đã cập nhật vị trí từ mã QR',
        description: `Xuất phát từ "${amenityName}" (${ordinal === 0 ? 'Tầng trệt' : `Tầng ${ordinal}`}) tới ${dest.title}.`,
      })
      setTimeout(() => onFitRoute?.(), 150)
    } catch (error) {
      setQrError(
        error instanceof Error ? error.message : 'Không thể cập nhật lộ trình từ mã QR.'
      )
    } finally {
      setIsQrProcessing(false)
    }
  }

  return (
    <div className="relative z-1000 mt-0 box-border flex max-h-[78dvh] min-h-0 w-full flex-col overflow-hidden rounded-t-3xl rounded-b-none border border-white/80 bg-white/95 p-4 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-2xl backdrop-blur-md sm:mt-4 sm:max-h-[calc(100dvh-2rem)] sm:rounded-2xl sm:p-5 md:absolute md:right-8 md:top-4 md:bottom-4 md:mt-0 md:max-h-none md:max-w-sm lg:right-10 lg:top-6 lg:bottom-6 animate-in fade-in-50 slide-in-from-bottom-4 sm:zoom-in-95 duration-200">
      {/* Thanh kéo Bottom Sheet trên Mobile */}
      <div className="mx-auto mb-2.5 h-1 w-10 shrink-0 rounded-full bg-slate-300 md:hidden" />

      {/* Nút đóng Modal */}
      <button
        className="absolute top-3 right-3 rounded-full bg-white/90 p-1.5 text-gray-500 shadow-sm transition hover:bg-gray-100 hover:text-gray-700 sm:top-4 sm:right-4 cursor-pointer"
        onClick={() => setIsCloseModal(true)}
        title="Đóng bảng thông tin"
      >
        <X className="h-4 w-4" />
      </button>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain pr-1 [scrollbar-width:thin]">
        {/* TIÊU ĐỀ */}
        <div className="font-bold text-base sm:text-lg leading-relaxed text-primary text-center uppercase tracking-wide flex items-center justify-center gap-1.5">
          <Sparkles size={16} className="text-amber-500" />
          <span>
            {isRoom ? 'THÔNG TIN PHÒNG HỌC' : isPlace ? 'THÔNG TIN ĐỊA ĐIỂM' : 'KẾT QUẢ TÌM KIẾM'}
          </span>
        </div>

        {/* BANNER HÌNH ẢNH / MÃ PHÒNG */}
        <div className="map-photo mt-2.5 relative flex h-28 bg-white items-end justify-between overflow-hidden rounded-xl p-3 sm:mt-4 sm:h-36 sm:rounded-2xl sm:p-4 shadow-inner">
          <img
            src="/map.jpg"
            alt="Hình ảnh minh họa"
            className="absolute inset-0 banner-bg h-full w-full object-cover"
          />

          <div className="relative z-10 space-y-1">
            <div className="flex items-center gap-1.5 text-black text-xs font-semibold">
              {isRoom ? (
                <GraduationCap size={15} />
              ) : isPlace ? (
                <Landmark size={15} />
              ) : (
                <Layers size={15} />
              )}
              <span>Địa điểm</span>
            </div>
          </div>

          <div className="relative z-10 rounded-lg bg-white/90 px-2.5 py-1 font-k2d-medium text-[11px] text-slate-700 shadow-sm">
            {dest?.floorLabel ?? (isPlace ? 'Trên bản đồ' : 'Khuôn viên CTU')}
          </div>
        </div>

        {/* TÊN ĐỊA ĐIỂM TÌM THẤY */}
        <div className="mt-3.5 flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h2 className="font-k2d-bold text-[18px] leading-tight text-slate-950 sm:text-[20px]">
              {dest ? dest.title : 'TÊN ĐỊA ĐIỂM TÌM THẤY'}
            </h2>
            {dest?.subtitle && <p className="text-xs text-slate-500 mt-0.5">{dest.subtitle}</p>}
          </div>

          {roomCode && (
            <button
              onClick={handleCopyCode}
              className="flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-100 transition shrink-0 cursor-pointer"
              title="Sao chép mã phòng"
            >
              {isCopied ? <Check size={12} className="text-emerald-600" /> : <Copy size={12} />}
              <span>{isCopied ? 'Đã chép' : roomCode}</span>
            </button>
          )}
        </div>

        {/* THÔNG TIN CHI TIẾT ĐỊA ĐIỂM */}
        <div className="mt-3 space-y-2 text-xs sm:text-sm text-slate-700 border-t border-slate-100 pt-3">
          <div className="flex items-start gap-2.5">
            <MapPin className="text-primary shrink-0 mt-0.5" size={17} />
            <span className="leading-snug">
              {dest?.address ||
                (isPlace
                  ? 'Chưa có thông tin địa chỉ'
                  : 'Khu II, Đ. 3 Tháng 2, Ninh Kiều, Cần Thơ, Việt Nam')}
            </span>
          </div>

          {isPlace && lat !== undefined && lng !== undefined && (
            <>
              <div className="flex items-center gap-2.5">
                <Navigation className="text-primary shrink-0" size={17} />
                <span className="font-mono text-xs">
                  {lat.toFixed(5)}, {lng.toFixed(5)}
                </span>
              </div>
              {googleMapsUrl && (
                <div className="flex items-center gap-2.5">
                  <GlobeIcon className="text-primary shrink-0" size={17} />
                  <a
                    href={googleMapsUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="text-[#218ac9] hover:underline"
                  >
                    Mở trên Google Maps
                  </a>
                </div>
              )}
              <p className="text-[10px] text-slate-400">
                Dữ liệu địa điểm: © OpenStreetMap contributors
              </p>
            </>
          )}

          {buildingName && (
            <div className="flex items-center gap-2.5">
              <Layers className="text-primary shrink-0" size={17} />
              <span>
                Toà nhà: <strong>{buildingName}</strong>
              </span>
            </div>
          )}

          {isRoom && (
            <div className="flex items-start gap-2.5 rounded-xl bg-amber-50/80 border border-amber-200/80 p-2 text-xs">
              <span className="text-sm shrink-0 mt-0.5">🚪</span>
              <div className="min-w-0">
                <span className="font-bold text-amber-900 block">
                  Cổng vào chính (Điểm vào nội tuyến)
                </span>
                <span className="text-[11px] text-amber-700 block">
                  Bắt đầu đường nội tuyến từ cổng chính Khoa CNTT&TT
                </span>
                <span
                  className="font-mono text-[9px] text-slate-400 block truncate"
                  title="0000000001405A71363E2F0AAE40240FC5A6800F3F"
                >
                  WKB: 0000000001405A71363E2F0AAE40240FC5A6800F3F
                </span>
              </div>
            </div>
          )}

          {!isPlace && (
            <>
              <div className="flex items-center gap-2.5">
                <GlobeIcon className="text-primary shrink-0" size={17} />
                <a
                  href="https://www.ctu.edu.vn/"
                  target="_blank"
                  rel="noreferrer"
                  className="text-[#218ac9] hover:underline"
                >
                  https://www.ctu.edu.vn/
                </a>
              </div>

              <div className="flex items-center gap-2.5">
                <ClockIcon className="text-primary shrink-0" size={17} />
                <span>7:00 - 21:00</span>
                <span className="ml-2 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 border border-emerald-200">
                  Đang mở cửa
                </span>
              </div>
            </>
          )}
        </div>

        {/* THÔNG TIN LỘ TRÌNH ĐƯỜNG ĐI */}
        {hasAnyRoute && (
          <div className="mt-3.5 rounded-xl border border-blue-200 bg-blue-50/70 p-3 animate-in fade-in duration-200">
            <div className="flex items-center justify-between text-blue-900">
              <div className="flex items-center gap-2 font-bold text-sm">
                <Footprints size={17} className="text-blue-600" />
                {routeData ? (
                  <>
                    <span>{routeData.distanceText}</span>
                    <span className="text-blue-400">·</span>
                    <span className="text-emerald-700 font-semibold">{routeData.durationText}</span>
                  </>
                ) : (
                  <span>Lộ trình nội tuyến</span>
                )}
              </div>

              {routeData?.steps && routeData.steps.length > 0 && (
                <button
                  onClick={() => setShowSteps((prev) => !prev)}
                  className="text-xs font-semibold text-blue-600 hover:text-blue-800 flex items-center gap-0.5 cursor-pointer"
                >
                  <span>{showSteps ? 'Thu gọn' : 'Chi tiết'}</span>
                  {showSteps ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                </button>
              )}
            </div>

            <p className="text-[11px] text-blue-700/80 mt-1">
              {routeData && hasIndoorRoute
                ? 'Kết hợp đường đi ngoài trời (OSRM) và đường đi trong tòa nhà.'
                : routeData
                  ? 'Đường đi bộ theo dữ liệu OpenStreetMap (OSRM).'
                  : 'Đường đi nội tuyến theo tầng. Bấm vào marker cầu thang để chuyển tầng.'}
            </p>

            {showSteps && routeData?.steps && routeData.steps.length > 0 && (
              <div className="mt-2.5 max-h-40 overflow-y-auto space-y-1.5 border-t border-blue-200/60 pt-2 text-xs text-slate-700 pr-1">
                {routeData.steps.map((step, idx) => (
                  <div key={idx} className="flex items-start gap-2">
                    <span className="flex size-4.5 shrink-0 items-center justify-center rounded-full bg-blue-600 text-[10px] font-bold text-white mt-0.5">
                      {idx + 1}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="font-medium text-slate-800 leading-tight">{step.instruction}</p>
                      {step.distance > 0 && (
                        <p className="text-[11px] text-slate-500">{step.distance} m</p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* CÁC NÚT THAO TÁC / CHỈ ĐƯỜNG */}
      <div className="shrink-0 border-t border-slate-100 pt-3 mt-3 flex flex-col gap-2">
        <button
          type="button"
          onClick={() => setShowDirectionsModal(true)}
          disabled={isRouting}
          className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-linear-to-r from-blue-600 to-sky-600 py-2.5 px-4 font-k2d-bold text-sm text-white shadow-md shadow-blue-500/25 transition-all hover:from-blue-700 hover:to-sky-700 hover:shadow-lg active:scale-[0.98] disabled:opacity-70"
        >
          <Navigation size={16} className="fill-current" />
          {isRouting ? (
            <>
              <Loader2 size={16} className="animate-spin" />
              <span>Đang tìm đường...</span>
            </>
          ) : (
            <span>{hasAnyRoute ? 'Cập nhật đường đi' : 'Bắt đầu chỉ đường'}</span>
          )}
        </button>

        <button
          type="button"
          onClick={() => {
            setQrError(null)
            setIsQrOpen(true)
          }}
          disabled={isRouting || isQrProcessing}
          className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-indigo-200 bg-indigo-50 py-2.5 px-4 font-k2d-bold text-xs sm:text-sm text-indigo-700 shadow-xs transition-all hover:border-indigo-300 hover:bg-indigo-100 active:scale-[0.98] disabled:opacity-60"
          title="Quét mã QR dán tại các điểm trong tòa nhà để cập nhật vị trí và tính lại lộ trình"
        >
          <QrCode size={16} />
          <span>Quét QR cập nhật vị trí</span>
        </button>

        {hasAnyRoute && (
          <div className="flex gap-2">
            {onFitRoute && (
              <button
                type="button"
                onClick={onFitRoute}
                className="flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white py-2 px-3 text-xs font-semibold text-slate-700 shadow-xs hover:bg-slate-50 transition"
                title="Căn giữa toàn bộ lộ trình"
              >
                <span>Toàn cảnh lộ trình</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleClearAllRoutes}
              className="flex items-center justify-center gap-1 rounded-xl border border-red-200 bg-red-50/60 py-2 px-3 text-xs font-semibold text-red-600 hover:bg-red-100/60 transition cursor-pointer"
              title="Xoá đường đi khỏi bản đồ"
            >
              <RotateCcw size={13} />
              <span>Xoá đường</span>
            </button>
          </div>
        )}
      </div>

      {/* MODAL QUÉT MÃ QR CẬP NHẬT VỊ TRÍ */}
      <ModalQrScanner
        isOpen={isQrOpen}
        isProcessing={isQrProcessing}
        errorMessage={qrError}
        onClose={() => {
          if (!isQrProcessing) setIsQrOpen(false)
        }}
        onScanSuccess={handleQrScanSuccess}
      />
    </div>
  )
}
