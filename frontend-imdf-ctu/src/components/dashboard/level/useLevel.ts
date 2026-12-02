import { useCallback, useEffect, useState } from 'react'
import { useUser } from '../../../context/UserContext'
import type { LevelGeoJson, LevelGeojsonItem } from '../../../model/imdf models/Level.model'

const API_URL = 'http://localhost:8081/api'

/** Tải danh sách tầng của một building. Chưa chọn building (null) thì không gọi API. */
export function useLevels(buildingId: number | null) {
  const { token } = useUser()
  const [levels, setLevels] = useState<LevelGeojsonItem[] | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)

  const refetch = useCallback(() => setReloadKey((k) => k + 1), [])

  useEffect(() => {
    if (!token || buildingId === null) {
      setLevels(null)
      setIsLoading(false)
      setError('')
      return
    }

    const controller = new AbortController()
    setLevels(null)
    setIsLoading(true)
    setError('')

    fetch(`${API_URL}/levels?buildingId=${buildingId}`, {
      headers: { Authorization: `Bearer ${token}` },
      signal: controller.signal,
    })
      .then((res) => {
        if (!res.ok) throw new Error(`Lỗi ${res.status}`)
        return res.json() as Promise<LevelGeoJson>
      })
      .then((json) => {
        if (controller.signal.aborted) return
        setLevels(json.features ?? [])
        setIsLoading(false)
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return
        console.error('Lỗi tải level:', err)
        setLevels([])
        setError(err instanceof Error ? err.message : 'Không tải được dữ liệu')
        setIsLoading(false)
      })

    return () => controller.abort()
  }, [token, buildingId, reloadKey])

  return { levels, isLoading, error, refetch }
}
