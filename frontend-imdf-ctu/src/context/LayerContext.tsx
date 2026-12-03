import { createContext, useCallback, useContext, useState } from 'react'
import type { PreTopologyResponse } from '../model/route models/preTopology.model'
import { useUser } from './UserContext'

interface LayerContextValue {
  selectedVenueId: number | null
  setSelectedVenueId: (id: number | null) => void
  selectedBuildingId: number | null
  setSelectedBuildingId: (id: number | null) => void
  selectedLevelIndoorId: string | null
  setSelectedLevelIndoorId: (levelIndoorId: string | null) => void
  buildingCoordinates: [number, number] | null
  setBuildingCoordinates: (coords: [number, number] | null) => void
  PreTopologyGeojson: PreTopologyResponse | null
  reloadData: () => void
  dataVersion: number
  selectedTableIndoor: string
  setSelectedTableIndoor: (table: string) => void
  selectedTablesIndoor: string[]
  toggleTableIndoor: (table: string) => void
}

const LayerContext = createContext<LayerContextValue | undefined>(undefined)

const tableDefaultValue = 'grid-lines'

export function LayerProvider({ children }: { children: React.ReactNode }) {
  const { token } = useUser()
  const [selectedVenueId, setSelectedVenueId] = useState<number | null>(2)
  const [selectedBuildingId, setSelectedBuildingId] = useState<number | null>(1)
  const [selectedLevelIndoorId, setSelectedLevelIndoorId] = useState<string | null>('3')
  const [buildingCoordinates, setBuildingCoordinates] = useState<[number, number] | null>(null)
  const [PreTopologyGeojson] = useState<PreTopologyResponse | null>(null)
  const [reloadVersion, setReloadVersion] = useState(0)
  const [selectedTableIndoor, setSelectedTableIndoor] = useState<string>(tableDefaultValue)
  const [selectedTablesIndoor, setSelectedTablesIndoor] = useState<string[]>([tableDefaultValue])

  const reloadData = useCallback(() => {
    if (token) setReloadVersion((version) => version + 1)
  }, [token])

  const toggleTableIndoor = (table: string) => {
    setSelectedTablesIndoor((tables) =>
      tables.includes(table) ? tables.filter((value) => value !== table) : [...tables, table]
    )
    setSelectedTableIndoor(table)
  }

  const selectTableIndoor = (table: string) => {
    setSelectedTableIndoor(table)
    setSelectedTablesIndoor([table])
  }

  return (
    <LayerContext.Provider
      value={{
        selectedVenueId,
        setSelectedVenueId,
        selectedBuildingId,
        setSelectedBuildingId,
        selectedLevelIndoorId,
        setSelectedLevelIndoorId,
        buildingCoordinates,
        setBuildingCoordinates,
        PreTopologyGeojson,
        reloadData,
        dataVersion: reloadVersion,
        selectedTableIndoor,
        setSelectedTableIndoor: selectTableIndoor,
        selectedTablesIndoor,
        toggleTableIndoor,
      }}
    >
      {children}
    </LayerContext.Provider>
  )
}

export function useLayerContext() {
  const context = useContext(LayerContext)
  if (!context) {
    throw new Error('useLayerContext must be used within a LayerProvider')
  }

  return context
}
