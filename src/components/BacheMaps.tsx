/// <reference types="google.maps" />
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AdvancedMarker,
  APILoadingStatus,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useAdvancedMarkerRef,
  useApiLoadingStatus,
  useMap,
  useMapsLibrary,
} from '@vis.gl/react-google-maps';
import { Crosshair, MapPin, Navigation, Search, X } from 'lucide-react';
import { DAMAGE_META, HQ_DEMO_ORIGIN, formatMoney } from '../data/limaDistricts';
import type { CivicReport } from '../types/bache';

const ATTRIBUTION_IDS = ['gmp_mcp_codeassist_v1_aistudio'];
const MAP_ID = 'DEMO_MAP_ID';

function MapLoadingFallback({ heightClass }: { heightClass: string }) {
  const status = useApiLoadingStatus();
  if (status === APILoadingStatus.FAILED || status === APILoadingStatus.AUTH_FAILURE) {
    return (
      <div
        className={`${heightClass} w-full rounded-xl border border-amber-200 bg-amber-50/70 flex flex-col items-center justify-center p-6 text-center`}
      >
        <MapPin className="w-7 h-7 text-amber-700 mb-2" />
        <p className="text-sm font-semibold text-amber-950">
          No se pudo cargar Google Maps Platform
        </p>
        <p className="text-xs text-amber-800 mt-1 max-w-sm">
          Verifica la conectividad o la cuota activa de tu clave de Google Maps Platform.
        </p>
      </div>
    );
  }
  return null;
}

interface ReportMarkerItemProps {
  report: CivicReport;
  selected: boolean;
  zIndex: number;
  onSelect: (report: CivicReport, marker: google.maps.marker.AdvancedMarkerElement) => void;
}

function ReportMarkerItem({ report, selected, zIndex, onSelect }: ReportMarkerItemProps) {
  const [markerRef, marker] = useAdvancedMarkerRef();
  const isSolved = report.status === 'Resuelto';
  const meta = DAMAGE_META[report.type];
  const color = isSolved ? '#16A34A' : meta.color;
  const borderColor = selected ? '#111722' : isSolved ? '#14532D' : meta.border;

  return (
    <AdvancedMarker
      ref={markerRef}
      position={{ lat: report.lat, lng: report.lng }}
      zIndex={selected ? 1000 : zIndex}
      title={`${report.id} · ${meta.short} · ${report.street}`}
      onClick={() => {
        if (marker) onSelect(report, marker);
      }}
    >
      <Pin
        background={color}
        borderColor={borderColor}
        glyphColor="#FFFFFF"
        glyphText={isSolved ? '✓' : meta.glyph}
        scale={selected ? 1.25 : 1.05}
      />
    </AdvancedMarker>
  );
}

function MapCameraSync({
  center,
  zoom,
  syncSeq = 0,
}: {
  center: { lat: number; lng: number };
  zoom: number;
  syncSeq?: number;
}) {
  const map = useMap();
  useEffect(() => {
    if (!map) return;
    map.setCenter(center);
    map.setZoom(zoom);
  }, [map, center.lat, center.lng, zoom, syncSeq]);
  return null;
}

interface ReportsGoogleMapProps {
  reports: CivicReport[];
  center: { lat: number; lng: number };
  zoom: number;
  heightClass?: string;
  onDonateClick: (reportId: string) => void;
}

export function ReportsGoogleMap({
  reports,
  center,
  zoom,
  heightClass = 'h-[420px]',
  onDonateClick,
}: ReportsGoogleMapProps) {
  const status = useApiLoadingStatus();
  const [selectedReport, setSelectedReport] = useState<CivicReport | null>(null);
  const [anchorMarker, setAnchorMarker] =
    useState<google.maps.marker.AdvancedMarkerElement | null>(null);

  const sortedReports = useMemo(
    () => [...reports].sort((a, b) => b.lat - a.lat),
    [reports]
  );

  const handleSelect = useCallback(
    (report: CivicReport, marker: google.maps.marker.AdvancedMarkerElement) => {
      setSelectedReport(report);
      setAnchorMarker(marker);
    },
    []
  );

  const handleClose = useCallback(() => {
    setSelectedReport(null);
    setAnchorMarker(null);
  }, []);

  useEffect(() => {
    if (selectedReport && !reports.some((r) => r.id === selectedReport.id)) {
      handleClose();
    }
  }, [reports, selectedReport, handleClose]);

  if (status === APILoadingStatus.FAILED || status === APILoadingStatus.AUTH_FAILURE) {
    return <MapLoadingFallback heightClass={heightClass} />;
  }

  return (
    <div className={`w-full ${heightClass} rounded-xl overflow-hidden border border-slate-200 relative bg-slate-100`}>
      <GoogleMap
        mapId={MAP_ID}
        defaultCenter={center}
        defaultZoom={zoom}
        gestureHandling="greedy"
        streetViewControl={false}
        mapTypeControl={false}
        fullscreenControl={true}
        internalUsageAttributionIds={ATTRIBUTION_IDS}
        className="w-full h-full"
      >
        <MapCameraSync center={center} zoom={zoom} />

        {sortedReports.map((report, idx) => (
          <ReportMarkerItem
            key={report.id}
            report={report}
            selected={selectedReport?.id === report.id}
            zIndex={idx + 1}
            onSelect={handleSelect}
          />
        ))}

        {selectedReport && anchorMarker && (
          <InfoWindow
            anchor={anchorMarker}
            maxWidth={320}
            pixelOffset={[0, -4]}
            onCloseClick={handleClose}
          >
            <div className="p-1 min-w-[240px] max-w-[290px] font-sans text-[#111722]">
              <div className="flex gap-3 items-start">
                {selectedReport.photo ? (
                  <img
                    src={selectedReport.photo}
                    alt={`Evidencia en ${selectedReport.street}`}
                    className="w-16 h-16 rounded-lg object-cover shrink-0 border border-slate-200"
                  />
                ) : null}
                <div className="min-w-0 flex-1">
                  <div className="text-[11px] font-mono font-bold text-slate-500 uppercase tracking-wide">
                    {selectedReport.id} · {DAMAGE_META[selectedReport.type].short}
                  </div>
                  <h4 className="font-bold text-sm leading-snug mt-0.5 truncate">
                    {selectedReport.street}
                  </h4>
                  <p className="text-xs text-slate-600 mt-0.5">
                    {selectedReport.district} · {selectedReport.status}
                  </p>
                  <p className="text-xs font-mono font-semibold text-slate-800 mt-1 tabular-nums">
                    {formatMoney(selectedReport.raised)} / {formatMoney(selectedReport.goal)}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  const id = selectedReport.id;
                  handleClose();
                  onDonateClick(id);
                }}
                className="mt-2.5 w-full rounded-lg bg-[#FFCC05] hover:bg-[#F2BE00] text-[#111722] text-xs font-bold py-2 px-3 transition-colors cursor-pointer"
              >
                Ver y apoyar este reporte →
              </button>
            </div>
          </InfoWindow>
        )}
      </GoogleMap>
    </div>
  );
}

interface ReportPickerGoogleMapProps {
  center: { lat: number; lng: number };
  district: string;
  street?: string;
  streetLocateSeq?: number;
  pickedPoint: { lat: number; lng: number } | null;
  onPickPoint: (point: { lat: number; lng: number }, addressHint?: string) => void;
}

export function ReportPickerGoogleMap({
  center,
  district,
  street = '',
  streetLocateSeq = 0,
  pickedPoint,
  onPickPoint,
}: ReportPickerGoogleMapProps) {
  const status = useApiLoadingStatus();
  const placesLib = useMapsLibrary('places');
  const [searchText, setSearchText] = useState('');
  const [suggestions, setSuggestions] = useState<google.maps.places.AutocompleteSuggestion[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [locatingAddress, setLocatingAddress] = useState(false);
  const [focusCenter, setFocusCenter] = useState(center);
  const [focusZoom, setFocusZoom] = useState(14);
  const [syncSeq, setSyncSeq] = useState(0);
  const sessionTokenRef = useRef<google.maps.places.AutocompleteSessionToken | null>(null);
  const lastDistrictRef = useRef(district);
  const lastStreetQueryRef = useRef('');

  // Sincronizar inmediatamente la cámara cada vez que cambia el distrito
  useEffect(() => {
    const districtChanged = lastDistrictRef.current !== district;
    lastDistrictRef.current = district;
    if (districtChanged || !pickedPoint) {
      setFocusCenter(center);
      setFocusZoom(14);
      setSyncSeq((s) => s + 1);
      lastStreetQueryRef.current = '';
    }
  }, [district, center.lat, center.lng]);

  // Ubicar automáticamente cuando cambia la dirección (Avenida / Calle) o al pulsar "Ubicar en mapa"
  useEffect(() => {
    const cleanStreet = street.trim();
    if (!placesLib || cleanStreet.length < 4) return;

    const queryKey = `${cleanStreet}::${district}::${streetLocateSeq}`;
    if (lastStreetQueryRef.current === queryKey) return;

    const delay = streetLocateSeq > 0 ? 120 : 650;
    const timer = window.setTimeout(async () => {
      try {
        setLocatingAddress(true);
        const textQuery = `${cleanStreet}, ${district}, Lima, Perú`;
        const res = await placesLib.Place.searchByText({
          textQuery,
          fields: ['displayName', 'formattedAddress', 'location'],
          locationBias: {
            center: { lat: center.lat, lng: center.lng },
            radius: 10000,
          },
          language: 'es',
          region: 'PE',
          maxResultCount: 1,
        });
        const first = res.places?.[0];
        if (first?.location) {
          const coords = {
            lat: first.location.lat(),
            lng: first.location.lng(),
          };
          lastStreetQueryRef.current = queryKey;
          setFocusCenter(coords);
          setFocusZoom(16);
          setSyncSeq((s) => s + 1);
          onPickPoint(coords);
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('429') || msg.includes('QUOTA')) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
      } finally {
        setLocatingAddress(false);
      }
    }, delay);

    return () => window.clearTimeout(timer);
  }, [placesLib, street, district, streetLocateSeq, center.lat, center.lng]);

  // Autocompletado del buscador integrado en el mapa
  useEffect(() => {
    if (!placesLib || !searchText.trim() || searchText.trim().length < 3) {
      setSuggestions([]);
      return;
    }

    const timer = window.setTimeout(async () => {
      try {
        if (!sessionTokenRef.current) {
          sessionTokenRef.current = new placesLib.AutocompleteSessionToken();
        }
        setIsSearching(true);
        const res = await placesLib.AutocompleteSuggestion.fetchAutocompleteSuggestions({
          input: `${searchText}, ${district}`,
          sessionToken: sessionTokenRef.current,
          includedRegionCodes: ['PE'],
          language: 'es',
          locationBias: {
            center: { lat: center.lat, lng: center.lng },
            radius: 16000,
          },
        });
        setSuggestions(res.suggestions || []);
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('429') || msg.includes('QUOTA')) {
          window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
        }
        setSuggestions([]);
      } finally {
        setIsSearching(false);
      }
    }, 280);

    return () => window.clearTimeout(timer);
  }, [placesLib, searchText, district, center.lat, center.lng]);

  const handleSelectSuggestion = async (
    suggestion: google.maps.places.AutocompleteSuggestion
  ) => {
    if (!placesLib || !suggestion.placePrediction) return;
    try {
      const place = suggestion.placePrediction.toPlace();
      await place.fetchFields({
        fields: ['displayName', 'formattedAddress', 'location'],
      });
      if (place.location) {
        const coords = {
          lat: place.location.lat(),
          lng: place.location.lng(),
        };
        const label =
          place.displayName || suggestion.placePrediction.mainText?.text || '';
        setFocusCenter(coords);
        setFocusZoom(16);
        setSyncSeq((s) => s + 1);
        onPickPoint(coords, label);
      }
      sessionTokenRef.current = null;
      setSuggestions([]);
      setSearchText('');
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.includes('RESOURCE_EXHAUSTED') || msg.includes('429') || msg.includes('QUOTA')) {
        window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
      }
    }
  };

  if (status === APILoadingStatus.FAILED || status === APILoadingStatus.AUTH_FAILURE) {
    return <MapLoadingFallback heightClass="h-[340px]" />;
  }

  return (
    <div className="space-y-2.5">
      <div className="relative">
        <div className="relative flex items-center">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 pointer-events-none" />
          <input
            type="text"
            value={searchText}
            onChange={(ev) => setSearchText(ev.target.value)}
            placeholder={`Buscar calle, avenida o referencia en ${district}...`}
            className="w-full rounded-xl border border-slate-300 bg-white pl-9 pr-9 py-2.5 text-sm text-[#111722] placeholder:text-slate-400 focus:border-[#FFCC05] focus:ring-2 focus:ring-[#FFCC05]/30 focus:outline-none"
          />
          {searchText && (
            <button
              type="button"
              onClick={() => {
                setSearchText('');
                setSuggestions([]);
              }}
              aria-label="Limpiar búsqueda"
              className="absolute right-2.5 text-slate-400 hover:text-slate-600 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {(suggestions.length > 0 || isSearching) && (
          <div className="absolute z-20 mt-1.5 w-full rounded-xl border border-slate-200 bg-white shadow-lg overflow-hidden">
            {isSearching ? (
              <div className="px-3.5 py-2.5 text-xs text-slate-500">
                Buscando ubicaciones en {district}...
              </div>
            ) : (
              <ul className="divide-y divide-slate-100 max-h-52 overflow-y-auto">
                {suggestions.map((s, idx) => (
                  <li key={idx}>
                    <button
                      type="button"
                      onClick={() => void handleSelectSuggestion(s)}
                      className="w-full text-left px-3.5 py-2.5 hover:bg-amber-50/70 transition-colors flex items-start gap-2.5 cursor-pointer"
                    >
                      <MapPin className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                      <span className="text-xs text-[#111722] font-medium">
                        {s.placePrediction?.text.text}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>

      <div className="w-full h-[340px] rounded-xl overflow-hidden border border-slate-200 relative bg-slate-100">
        <GoogleMap
          mapId={MAP_ID}
          defaultCenter={focusCenter}
          defaultZoom={focusZoom}
          gestureHandling="greedy"
          streetViewControl={false}
          mapTypeControl={false}
          internalUsageAttributionIds={ATTRIBUTION_IDS}
          className="w-full h-full"
          onClick={(ev) => {
            if (ev.detail.latLng) {
              const pt = { lat: ev.detail.latLng.lat, lng: ev.detail.latLng.lng };
              setFocusCenter(pt);
              setSyncSeq((s) => s + 1);
              onPickPoint(pt);
            }
          }}
        >
          <MapCameraSync center={focusCenter} zoom={focusZoom} syncSeq={syncSeq} />
          {pickedPoint && (
            <AdvancedMarker position={pickedPoint} title="Ubicación del daño">
              <Pin
                background="#FFCC05"
                borderColor="#111722"
                glyphColor="#111722"
                glyphText="✓"
                scale={1.18}
              />
            </AdvancedMarker>
          )}
        </GoogleMap>
        <div className="pointer-events-none absolute bottom-3 left-3 bg-[#111722]/85 text-white text-[11px] font-medium px-3 py-1.5 rounded-lg backdrop-blur-xs flex items-center gap-1.5">
          <Crosshair className="w-3.5 h-3.5 text-[#FFCC05]" />
          {locatingAddress
            ? `Ubicando dirección en ${district}...`
            : `Zona: ${district} · Haz clic o escribe una avenida para ubicar el punto`}
        </div>
      </div>
    </div>
  );
}

function BachecitoRoutePolyline({
  origin,
  destination,
}: {
  origin: { lat: number; lng: number };
  destination: { lat: number; lng: number };
}) {
  const map = useMap();
  const mapsLib = useMapsLibrary('maps');

  useEffect(() => {
    if (!map || !mapsLib) return;

    const mid1 = {
      lat: origin.lat * 0.65 + destination.lat * 0.35,
      lng: origin.lng * 0.65 + destination.lng * 0.35 - 0.003,
    };
    const mid2 = {
      lat: origin.lat * 0.3 + destination.lat * 0.7,
      lng: origin.lng * 0.3 + destination.lng * 0.7 + 0.002,
    };

    const path = [origin, mid1, mid2, destination];

    const backdrop = new mapsLib.Polyline({
      path,
      geodesic: true,
      strokeColor: '#111722',
      strokeOpacity: 0.45,
      strokeWeight: 7,
      map,
    });

    const dashed = new mapsLib.Polyline({
      path,
      geodesic: true,
      strokeColor: '#FFCC05',
      strokeOpacity: 0,
      strokeWeight: 4,
      icons: [
        {
          icon: {
            path: 'M 0,-1 0,1',
            strokeOpacity: 1,
            strokeColor: '#FFCC05',
            scale: 3.5,
          },
          offset: '0',
          repeat: '16px',
        },
      ],
      map,
    });

    const bounds = new google.maps.LatLngBounds();
    path.forEach((pt) => bounds.extend(pt));
    map.fitBounds(bounds, 72);

    return () => {
      backdrop.setMap(null);
      dashed.setMap(null);
    };
  }, [map, mapsLib, origin.lat, origin.lng, destination.lat, destination.lng]);

  return null;
}

export function BachecitoFlightGoogleMap({
  destination,
  destinationLabel,
}: {
  destination: { lat: number; lng: number };
  destinationLabel: string;
}) {
  const status = useApiLoadingStatus();

  if (status === APILoadingStatus.FAILED || status === APILoadingStatus.AUTH_FAILURE) {
    return <MapLoadingFallback heightClass="h-[420px]" />;
  }

  return (
    <div className="w-full h-[420px] rounded-xl overflow-hidden border border-slate-200 relative bg-slate-100">
      <GoogleMap
        mapId={MAP_ID}
        defaultCenter={{
          lat: (HQ_DEMO_ORIGIN.lat + destination.lat) / 2,
          lng: (HQ_DEMO_ORIGIN.lng + destination.lng) / 2,
        }}
        defaultZoom={12}
        gestureHandling="greedy"
        streetViewControl={false}
        mapTypeControl={false}
        internalUsageAttributionIds={ATTRIBUTION_IDS}
        className="w-full h-full"
      >
        <BachecitoRoutePolyline origin={HQ_DEMO_ORIGIN} destination={destination} />

        <AdvancedMarker
          position={HQ_DEMO_ORIGIN}
          title="Instalaciones BACHE · Cercado de Lima"
        >
          <Pin
            background="#FFCC05"
            borderColor="#111722"
            glyphColor="#111722"
            glyphText="B"
            scale={1.15}
          />
        </AdvancedMarker>

        <AdvancedMarker position={destination} title={destinationLabel}>
          <Pin
            background="#DC2626"
            borderColor="#7F1D1D"
            glyphColor="#FFFFFF"
            glyphText="!"
            scale={1.15}
          />
        </AdvancedMarker>
      </GoogleMap>
      <div className="pointer-events-none absolute bottom-3 left-3 bg-[#111722]/85 text-white text-[11px] font-medium px-3 py-1.5 rounded-lg flex items-center gap-1.5">
        <Navigation className="w-3.5 h-3.5 text-[#FFCC05]" />
        Recorrido de BACHECITO (instalaciones BACHE → destino registrado)
      </div>
    </div>
  );
}
