import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router'
import { Descriptions, Modal } from 'antd'
import { Eye, Layers, Search } from 'lucide-react'
import { useDashboard } from '../../../context/DashboardContext'
import type { LevelGeojsonItem } from '../../../model/imdf models/Level.model'
import { useLevels } from './useLevel'
import { useBuildings } from '../building/useBuildings'

const PAGE_SIZE = 10

const inputClass =
  'h-9 rounded-lg border border-slate-200 bg-slate-50 text-sm text-slate-700 outline-none transition focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-100'
const thClass = 'px-4 py-3 text-left text-[11px] font-bold uppercase tracking-wider text-slate-500'
const tdClass = 'px-4 py-3 text-sm text-slate-700'

// Level không có tên => tạo nhãn từ ordinal
const levelLabel = (level: LevelGeojsonItem) =>
  level.properties.ordinal === 0 ? 'Tầng trệt' : `Tầng ${level.properties.ordinal}`

// Đếm số đỉnh trong mảng tọa độ GeoJSON lồng nhau
const countPoints = (c: unknown): number => {
  if (!Array.isArray(c)) return 0
  if (typeof c[0] === 'number') return 1
  return c.reduce((sum: number, item: unknown) => sum + countPoints(item), 0)
}

export default function DashboardLevel() {
  const [searchParams, setSearchParams] = useSearchParams()
  const { venueData, levelCateData, restrictionCateData } = useDashboard()

  const venues = venueData?.features ?? []
  const levelCategories = levelCateData ?? []

  // Bước 1: venueId từ URL (?venueId=2), mặc định venue đầu tiên
  const venueParam = Number(searchParams.get('venueId'))
  const venueId: number | null =
    Number.isInteger(venueParam) && venueParam > 0 ? venueParam : (venues[0]?.id ?? null)

  // Bước 2: các building thuộc venue
  const { buildings, isLoading: isBuildingsLoading } = useBuildings(venueId)
  const buildingList = useMemo(() => buildings ?? [], [buildings])

  // Bước 3: buildingId từ URL (?buildingId=1), phải thuộc venue, mặc định building đầu tiên
  const buildingParam = Number(searchParams.get('buildingId'))
  const buildingId: number | null = useMemo(() => {
    const ids = buildingList.map((b) => Number(b.id))
    if (Number.isInteger(buildingParam) && ids.includes(buildingParam)) return buildingParam
    return ids[0] ?? null
  }, [buildingList, buildingParam])

  // Bước 4: các tầng thuộc building
  const { levels, isLoading, error, refetch } = useLevels(buildingId)

  const [keyword, setKeyword] = useState('')
  const [categoryId, setCategoryId] = useState('')
  const [page, setPage] = useState(1)

  const [detailOpen, setDetailOpen] = useState(false)
  const [selectedLevel, setSelectedLevel] = useState<LevelGeojsonItem | null>(null)

  const levelCategoryName = (id: number) => {
    const c = levelCategories.find((x) => x.id === id)
    return c ? c.levelCategoryVietnameseName || c.levelCategoryName : `#${id}`
  }
  const restrictionName = (id: number) =>
    (restrictionCateData ?? []).find((x) => x.id === id)?.restrictionCateName ?? `#${id}`

  const filtered = useMemo(() => {
    const q = keyword.trim().toLowerCase()
    return [...(levels ?? [])]
      .sort((a, b) => a.properties.ordinal - b.properties.ordinal)
      .filter((l) => {
        const matchName = !q || levelLabel(l).toLowerCase().includes(q)
        const matchCate = !categoryId || l.properties.levelCategoryId === Number(categoryId)
        return matchName && matchCate
      })
  }, [levels, keyword, categoryId])

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const safePage = Math.min(page, totalPages)
  const pageItems = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE)

  const resetFilters = () => {
    setKeyword('')
    setCategoryId('')
    setPage(1)
  }

  const handleChangeVenue = (value: string) => {
    // Đổi venue thì bỏ buildingId cũ
    setSearchParams(value ? { venueId: value } : {}, { replace: true })
    resetFilters()
  }

  const handleChangeBuilding = (value: string) => {
    const next: Record<string, string> = {}
    if (venueId !== null) next.venueId = String(venueId)
    if (value) next.buildingId = value
    setSearchParams(next, { replace: true })
    resetFilters()
  }

  const handleView = (level: LevelGeojsonItem) => {
    setSelectedLevel(level)
    setDetailOpen(true)
  }

  const renderBody = () => {
    if (venueData === null) return <MessageRow text="Đang tải danh sách địa điểm..." />
    if (venueId === null) return <MessageRow text="Chưa có địa điểm nào. Hãy tạo Venue trước." />
    if (isBuildingsLoading) return <MessageRow text="Đang tải danh sách tòa nhà..." />
    if (buildingId === null) {
      return <MessageRow text="Địa điểm này chưa có tòa nhà. Hãy tạo Building trước." />
    }
    if (isLoading) return <MessageRow text="Đang tải dữ liệu..." />
    if (error) {
      return (
        <tr>
          <td colSpan={7} className="py-12 text-center text-sm text-red-500">
            Không tải được dữ liệu ({error}).{' '}
            <button
              type="button"
              onClick={refetch}
              className="cursor-pointer font-semibold underline"
            >
              Thử lại
            </button>
          </td>
        </tr>
      )
    }
    if (pageItems.length === 0) {
      return (
        <tr>
          <td colSpan={7} className="py-12 text-center">
            <Layers size={28} className="mx-auto mb-2 text-slate-300" />
            <p className="text-sm text-slate-500">Không có tầng phù hợp</p>
          </td>
        </tr>
      )
    }

    return pageItems.map((l) => (
      <tr key={l.id} className="transition hover:bg-sky-50/60">
        <td className={`${tdClass} text-slate-400`}>{l.id}</td>
        <td className={`${tdClass} font-semibold text-slate-800`}>{levelLabel(l)}</td>
        <td className={tdClass}>{l.properties.ordinal}</td>
        <td className={tdClass}>
          <span className="rounded-full bg-sky-100 px-2.5 py-0.5 text-xs font-semibold text-sky-700">
            {levelCategoryName(l.properties.levelCategoryId)}
          </span>
        </td>
        <td className={tdClass}>
          {l.properties.outdoor ? (
            <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
              Ngoài trời
            </span>
          ) : (
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-600">
              Trong nhà
            </span>
          )}
        </td>
        <td className={tdClass}>{restrictionName(l.properties.restrictionCategoryId)}</td>
        <td className={tdClass}>
          <div className="flex justify-end gap-1">
            <button
              type="button"
              title="Xem chi tiết"
              onClick={() => handleView(l)}
              className="cursor-pointer rounded-lg p-1.5 text-slate-500 transition hover:bg-sky-50 hover:text-sky-600"
            >
              <Eye size={16} />
            </button>
          </div>
        </td>
      </tr>
    ))
  }

  const detailProps = selectedLevel?.properties
  const display = detailProps?.displayPoint?.coordinates
  const selectedBuilding = buildingList.find((b) => Number(b.id) === buildingId)

  return (
    <div className="space-y-3 px-2">
      <header className="pt-2">
        <h1 className="text-base font-bold uppercase text-blue-700">
          Quản lý danh sách Tầng - Level
        </h1>
        <p className="text-xs text-slate-500">
          Chọn địa điểm, sau đó chọn tòa nhà để xem danh sách tầng
        </p>
      </header>

      <div className="rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-wrap items-center gap-3 border-b border-slate-100 p-3">
          <div className="flex items-center gap-2">
            <label htmlFor="venueSelect" className="text-sm font-bold text-slate-700">
              Địa điểm <span className="text-red-500">*</span>
            </label>
            <select
              id="venueSelect"
              value={venueId ?? ''}
              onChange={(e) => handleChangeVenue(e.target.value)}
              className={`${inputClass} max-w-[240px] px-3`}
            >
              {venues.length === 0 && <option value="">-- Chưa có địa điểm --</option>}
              {venues.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.properties.venueName}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="buildingSelect" className="text-sm font-bold text-slate-700">
              Tòa nhà <span className="text-red-500">*</span>
            </label>
            <select
              id="buildingSelect"
              value={buildingId ?? ''}
              onChange={(e) => handleChangeBuilding(e.target.value)}
              disabled={buildingList.length === 0}
              className={`${inputClass} max-w-[240px] px-3 disabled:cursor-not-allowed disabled:opacity-60`}
            >
              {buildingList.length === 0 && <option value="">-- Chưa có tòa nhà --</option>}
              {buildingList.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.properties.buildingName}
                </option>
              ))}
            </select>
          </div>

          <div className="relative min-w-[180px] flex-1 sm:max-w-[220px]">
            <Search
              size={15}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              type="text"
              value={keyword}
              onChange={(e) => {
                setKeyword(e.target.value)
                setPage(1)
              }}
              placeholder="Tìm theo tên tầng..."
              className={`${inputClass} w-full pl-9 pr-3`}
            />
          </div>

          <select
            value={categoryId}
            onChange={(e) => {
              setCategoryId(e.target.value)
              setPage(1)
            }}
            className={`${inputClass} px-3`}
          >
            <option value="">Tất cả loại</option>
            {levelCategories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.levelCategoryVietnameseName || c.levelCategoryName}
              </option>
            ))}
          </select>

          <span className="ml-auto text-xs text-slate-500">{filtered.length} tầng</span>
        </div>

        <div className="overflow-x-auto">
          <table className="min-w-full">
            <thead className="bg-slate-50">
              <tr>
                <th className={thClass}>ID</th>
                <th className={thClass}>Tầng</th>
                <th className={thClass}>Ordinal</th>
                <th className={thClass}>Loại tầng</th>
                <th className={thClass}>Vị trí</th>
                <th className={thClass}>Restriction</th>
                <th className={`${thClass} text-right`}>Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">{renderBody()}</tbody>
          </table>
        </div>

        {filtered.length > PAGE_SIZE && (
          <div className="flex items-center justify-between border-t border-slate-100 px-4 py-2.5 text-xs text-slate-500">
            <span>
              Trang {safePage} / {totalPages}
            </span>
            <div className="flex gap-1.5">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setPage(safePage - 1)}
                className="cursor-pointer rounded-md border border-slate-200 px-3 py-1 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Trước
              </button>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setPage(safePage + 1)}
                className="cursor-pointer rounded-md border border-slate-200 px-3 py-1 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Sau
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Modal chi tiết tầng */}
      <Modal
        open={detailOpen}
        onCancel={() => setDetailOpen(false)}
        afterClose={() => setSelectedLevel(null)}
        footer={null}
        centered
        width={720}
        destroyOnHidden
        title={
          <div className="flex items-center gap-2 text-blue-700">
            <Layers size={18} />
            <span className="font-bold uppercase">Chi tiết tầng</span>
            {selectedLevel && (
              <span className="text-xs font-normal normal-case text-slate-500">
                — {levelLabel(selectedLevel)}
                {selectedBuilding ? ` (${selectedBuilding.properties.buildingName})` : ''}
              </span>
            )}
          </div>
        }
        styles={{ body: { maxHeight: '70vh', overflowY: 'auto' } }}
      >
        {selectedLevel && detailProps && (
          <div className="space-y-5 pt-2">
            <Descriptions
              title="Thông tin chung"
              size="small"
              bordered
              column={{ xs: 1, sm: 2 }}
              labelStyle={{ fontWeight: 600, width: 170 }}
              items={[
                { key: 'id', label: 'ID Tầng', children: selectedLevel.id },
                { key: 'levelId', label: 'Level ID', children: detailProps.levelId ?? '—' },
                { key: 'ordinal', label: 'Ordinal', children: detailProps.ordinal },
                { key: 'buildingId', label: 'ID Tòa nhà', children: detailProps.buildingId },
                {
                  key: 'cate',
                  label: 'Loại tầng',
                  children: levelCategoryName(detailProps.levelCategoryId),
                },
                {
                  key: 'restr',
                  label: 'Loại hạn chế',
                  children: restrictionName(detailProps.restrictionCategoryId),
                },
                {
                  key: 'outdoor',
                  label: 'Vị trí',
                  span: 2,
                  children: detailProps.outdoor ? 'Ngoài trời' : 'Trong nhà',
                },
              ]}
            />

            <Descriptions
              title="Vị trí"
              size="small"
              bordered
              column={{ xs: 1, sm: 2 }}
              labelStyle={{ fontWeight: 600, width: 170 }}
              items={[
                {
                  key: 'display',
                  label: 'Điểm hiển thị (kinh độ, vĩ độ)',
                  span: 2,
                  children: display ? `${display[0]}, ${display[1]}` : '—',
                },
                {
                  key: 'type',
                  label: 'Loại Geometry',
                  children: selectedLevel.geometry?.type ?? '—',
                },
                {
                  key: 'points',
                  label: 'Số đỉnh',
                  children: countPoints(selectedLevel.geometry?.coordinates),
                },
              ]}
            />

            <div>
              <h4 className="mb-2 text-sm font-semibold text-slate-700">Tọa độ (GeoJSON)</h4>
              <pre className="max-h-64 overflow-auto rounded-lg bg-slate-900 p-3 text-xs text-emerald-300">
                {JSON.stringify(selectedLevel.geometry?.coordinates, null, 2)}
              </pre>
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}

function MessageRow({ text }: { text: string }) {
  return (
    <tr>
      <td colSpan={7} className="py-12 text-center text-sm text-slate-400">
        {text}
      </td>
    </tr>
  )
}
