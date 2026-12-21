import { useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import { LocateFixed, Phone, Clock, AlertCircle, MapPin } from 'lucide-react';
import type { Hospital, HospitalType } from '../types/healthcare';

interface ClinicMapViewProps {
  hospitals: Hospital[];
}

type TileProviderKey = 'osm' | 'carto' | 'opentopo';

const TILE_PROVIDERS: Record<TileProviderKey, { label: string; url: string; attribution: string }> = {
  osm: {
    label: 'OpenStreetMap',
    url: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
    attribution: '&copy; OpenStreetMap contributors',
  },
  carto: {
    label: 'CARTO Light',
    url: 'https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png',
    attribution: '&copy; OpenStreetMap &copy; CARTO',
  },
  opentopo: {
    label: 'OpenTopoMap',
    url: 'https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png',
    attribution: '&copy; OpenStreetMap &copy; OpenTopoMap',
  },
};

const DEFAULT_FALLBACK_HOSPITALS: Hospital[] = [
  {
    id: 'local_hosp_1',
    name: 'Harborview Community Hospital',
    type: 'Community Hospital',
    address: '420 Civic Center Way',
    city: 'Portland',
    phone: '555-010-2400',
    hours: 'Open 24 Hours',
    specialties: 'Emergency, Cardiology, Internal Medicine, Pediatrics',
    latitude: 45.5152,
    longitude: -122.6784,
    emergencyAvailable: true,
  },
  {
    id: 'local_hosp_2',
    name: 'Cedar Park Primary Clinic',
    type: 'Primary Clinic',
    address: '1188 Hawthorne Blvd',
    city: 'Portland',
    phone: '555-010-3190',
    hours: 'Mon-Sat 8:00 AM - 6:00 PM',
    specialties: 'Family Medicine, Preventive Care, Immunizations',
    latitude: 45.5122,
    longitude: -122.654,
    emergencyAvailable: false,
  },
  {
    id: 'local_hosp_3',
    name: 'Westside Diagnostics & Lab',
    type: 'Diagnostic Center',
    address: '890 NW Flanders St',
    city: 'Portland',
    phone: '555-010-4420',
    hours: 'Mon-Fri 7:00 AM - 5:00 PM',
    specialties: 'Blood Work, Imaging, ECG, Ultrasound',
    latitude: 45.5256,
    longitude: -122.6798,
    emergencyAvailable: false,
  },
  {
    id: 'local_hosp_4',
    name: 'Riverbend Urgent Care',
    type: 'Urgent Care',
    address: '2150 SE Division St',
    city: 'Portland',
    phone: '555-010-5810',
    hours: 'Daily 7:00 AM - 10:00 PM',
    specialties: 'Urgent Care, Minor Injuries, X-Ray',
    latitude: 45.5048,
    longitude: -122.6432,
    emergencyAvailable: true,
  },
];

export function ClinicMapView({ hospitals }: ClinicMapViewProps) {
  const sourceHospitals = hospitals.length > 0 ? hospitals : DEFAULT_FALLBACK_HOSPITALS;
  const [tileKey, setTileKey] = useState<TileProviderKey>(
    ((import.meta.env.VITE_MAP_PROVIDER as TileProviderKey) || 'osm') in TILE_PROVIDERS
      ? ((import.meta.env.VITE_MAP_PROVIDER as TileProviderKey) || 'osm')
      : 'osm'
  );
  const [typeFilter, setTypeFilter] = useState<'All' | HospitalType>('All');
  const [emergencyOnly, setEmergencyOnly] = useState(false);
  const [selectedId, setSelectedId] = useState<string>(sourceHospitals[0]?.id ?? '');
  const [userCoords, setUserCoords] = useState<[number, number] | null>(null);
  const [geoStatus, setGeoStatus] = useState<string | null>(null);

  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const markerLayerRef = useRef<L.LayerGroup | null>(null);

  const filtered = useMemo(() => {
    return sourceHospitals.filter((h) => {
      if (typeFilter !== 'All' && h.type !== typeFilter) return false;
      if (emergencyOnly && !h.emergencyAvailable) return false;
      return true;
    });
  }, [sourceHospitals, typeFilter, emergencyOnly]);

  const selected = filtered.find((h) => h.id === selectedId) ?? filtered[0] ?? null;

  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;
    const initialCenter: [number, number] = selected
      ? [selected.latitude, selected.longitude]
      : [45.5152, -122.6784];

    const map = L.map(mapContainerRef.current, {
      center: initialCenter,
      zoom: 13,
      zoomControl: true,
    });

    const provider = TILE_PROVIDERS[tileKey];
    tileLayerRef.current = L.tileLayer(provider.url, {
      attribution: provider.attribution,
      maxZoom: 19,
    }).addTo(map);

    markerLayerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      tileLayerRef.current = null;
      markerLayerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
    }
    const provider = TILE_PROVIDERS[tileKey];
    tileLayerRef.current = L.tileLayer(provider.url, {
      attribution: provider.attribution,
      maxZoom: 19,
    }).addTo(map);
  }, [tileKey]);

  useEffect(() => {
    const group = markerLayerRef.current;
    const map = mapRef.current;
    if (!group || !map) return;
    group.clearLayers();

    filtered.forEach((h) => {
      const isSelected = selected?.id === h.id;
      const color = h.emergencyAvailable ? '#991B1B' : '#0B6E69';
      const marker = L.circleMarker([h.latitude, h.longitude], {
        radius: isSelected ? 10 : 7,
        fillColor: color,
        color: '#FFFFFF',
        weight: 2,
        fillOpacity: 0.92,
      });
      marker.bindTooltip(`${h.name} · ${h.type}`, { direction: 'top', offset: [0, -8] });
      marker.on('click', () => {
        setSelectedId(h.id);
      });
      marker.addTo(group);
    });

    if (userCoords) {
      L.circleMarker(userCoords, {
        radius: 8,
        fillColor: '#1D4ED8',
        color: '#FFFFFF',
        weight: 2,
        fillOpacity: 0.95,
      })
        .bindTooltip('Your browser location', { direction: 'top' })
        .addTo(group);
    }
  }, [filtered, selected, userCoords]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !selected) return;
    map.setView([selected.latitude, selected.longitude], map.getZoom(), { animate: true });
  }, [selected?.id]);

  const handleUseLocation = () => {
    if (!navigator.geolocation) {
      setGeoStatus('Browser geolocation is not available on this device.');
      return;
    }
    setGeoStatus('Requesting location...');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords: [number, number] = [pos.coords.latitude, pos.coords.longitude];
        setUserCoords(coords);
        mapRef.current?.setView(coords, 13, { animate: true });
        setGeoStatus(`Centered on ${coords[0].toFixed(4)}, ${coords[1].toFixed(4)}`);
      },
      () => {
        setGeoStatus('Location permission declined. Showing fictional directory coordinates.');
      },
      { timeout: 8000 }
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-[#0F1D24]">Clinics & Hospitals</h1>
          <p className="text-sm text-[#4B606B] mt-1">
            OpenStreetMap-compatible directory with zero paid map API keys · {filtered.length} facilities shown
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <select
            aria-label="Map tile provider"
            value={tileKey}
            onChange={(e) => setTileKey(e.target.value as TileProviderKey)}
            className="h-9 px-3 text-sm bg-white border border-[#E2E8EC] rounded-md text-[#0F1D24] focus:outline-none focus:ring-2 focus:ring-[#0B6E69]/30"
          >
            {Object.entries(TILE_PROVIDERS).map(([key, cfg]) => (
              <option key={key} value={key}>
                Tile: {cfg.label}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={handleUseLocation}
            className="inline-flex items-center gap-2 h-9 px-3.5 text-sm font-medium text-[#0F1D24] bg-white border border-[#E2E8EC] rounded-md hover:bg-[#F6F8F9] transition-colors whitespace-nowrap"
          >
            <LocateFixed className="w-4 h-4 text-[#0B6E69]" />
            Use my location
          </button>
        </div>
      </div>

      {geoStatus && (
        <p className="text-xs text-[#4B606B] font-mono">{geoStatus}</p>
      )}

      <div className="flex flex-wrap items-center gap-2">
        {(['All', 'Community Hospital', 'Primary Clinic', 'Diagnostic Center', 'Urgent Care'] as const).map(
          (item) => (
            <button
              key={item}
              type="button"
              onClick={() => setTypeFilter(item)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                typeFilter === item
                  ? 'bg-[#0B6E69] text-white'
                  : 'bg-white border border-[#E2E8EC] text-[#4B606B] hover:text-[#0F1D24]'
              }`}
            >
              {item}
            </button>
          )
        )}
        <button
          type="button"
          onClick={() => setEmergencyOnly((prev) => !prev)}
          className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
            emergencyOnly
              ? 'bg-[#991B1B] text-white'
              : 'bg-white border border-[#E2E8EC] text-[#4B606B] hover:text-[#0F1D24]'
          }`}
        >
          Emergency only
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-7 bg-white border border-[#E2E8EC] rounded-lg overflow-hidden min-h-[420px] flex flex-col">
          <div ref={mapContainerRef} className="flex-1 w-full min-h-[400px]" />
          <div className="px-4 py-2.5 border-t border-[#E2E8EC] bg-[#F6F8F9] text-xs text-[#6E818B] flex flex-wrap items-center justify-between gap-2">
            <span>Respects OpenStreetMap tile usage policy · No bulk geocoding</span>
            <span>Red markers: emergency services</span>
          </div>
        </div>

        <div className="lg:col-span-5 flex flex-col bg-white border border-[#E2E8EC] rounded-lg divide-y divide-[#E2E8EC] overflow-hidden">
          {filtered.length === 0 ? (
            <div className="p-8 text-sm text-[#6E818B] text-center">
              No facilities match the active filter.
            </div>
          ) : (
            filtered.map((h) => {
              const active = selected?.id === h.id;
              return (
                <button
                  key={h.id}
                  type="button"
                  onClick={() => setSelectedId(h.id)}
                  className={`w-full text-left p-4 transition-colors ${
                    active ? 'bg-[#EAF4F3]' : 'bg-white hover:bg-[#F6F8F9]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-[#0F1D24]">{h.name}</p>
                      <p className="text-xs text-[#4B606B] mt-0.5">
                        {h.type} · {h.city}
                        {h.emergencyAvailable ? ' · 24/7 Emergency' : ''}
                      </p>
                    </div>
                    <MapPin className={`w-4 h-4 shrink-0 mt-0.5 ${h.emergencyAvailable ? 'text-[#991B1B]' : 'text-[#0B6E69]'}`} />
                  </div>
                  <p className="text-xs text-[#4B606B] mt-2">{h.address}</p>
                  <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#6E818B] tabular-nums">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" />
                      {h.hours}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Phone className="w-3.5 h-3.5" />
                      {h.phone}
                    </span>
                  </div>
                  <p className="text-xs text-[#4B606B] mt-1.5">{h.specialties}</p>
                </button>
              );
            })
          )}
          <div className="p-3.5 bg-[#FFFBEB] text-xs text-[#92400E] flex items-start gap-2 mt-auto">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>
              Directory entries shown are fictional test facilities. Replace coordinates with verified regional clinic data before public launch.
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
