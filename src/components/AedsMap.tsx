"use client";

import { useEffect, useRef } from "react";
import { MapContainer, TileLayer, useMap } from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import "leaflet.markercluster";
import { districtName } from "@/lib/aed/districts";
import { googleWalkingUrl } from "@/lib/aed/distance";
import { escapeHtml } from "@/lib/aed/format";
import { t } from "@/lib/aed/i18n";
import type { AedRecord, Lang } from "@/lib/aed/types";

export const HK_CENTER: [number, number] = [22.34, 114.17];

export type PinTone = "green" | "red" | "slate";

export function pinTone(a: Pick<AedRecord, "is24h" | "isPublic">): PinTone {
  if (!a.isPublic) return "slate";
  return a.is24h ? "green" : "red";
}

const TONE_COLOR: Record<PinTone, string> = {
  green: "#10B981",
  red: "#DC2626",
  slate: "#64748B",
};

const PIN_HEART =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.6C6.2 16.9 2.8 13.2 2.8 9.2 2.8 6.4 5 4.2 7.7 4.2c1.5 0 3 .7 4.3 2.1 1.3-1.4 2.8-2.1 4.3-2.1 2.7 0 4.9 2.2 4.9 5 0 4-3.4 7.7-9.2 11.4Z" fill="currentColor"/></svg>';

function makePin(tone: PinTone, selected: boolean): L.DivIcon {
  return L.divIcon({
    className: "aed-pin-wrap",
    html: `<div class="aed-pin${selected ? " is-selected" : ""}" style="--pin:${TONE_COLOR[tone]}">${PIN_HEART}</div>`,
    iconSize: [26, 26],
    iconAnchor: [13, 13],
    popupAnchor: [0, -14],
  });
}

function makeUserIcon(): L.DivIcon {
  return L.divIcon({
    className: "user-loc-wrap",
    html: '<div class="user-loc"></div>',
    iconSize: [18, 18],
    iconAnchor: [9, 9],
  });
}

function buildPopup(aed: AedRecord, lang: Lang): string {
  const tone = pinTone(aed);
  const statusText = !aed.isPublic
    ? t(lang, "badgeNonPublic")
    : aed.is24h
      ? t(lang, "badge24h")
      : t(lang, "badgeRestricted");
  const statusClass = tone === "green" ? "is-green" : tone === "red" ? "is-red" : "is-slate";
  const colon = lang === "en" ? ": " : "：";
  return `
  <div class="aed-pop" data-testid="map-popup">
    <div class="flex flex-wrap items-center gap-1.5">
      <span class="aed-pop-status ${statusClass}">${escapeHtml(statusText)}</span>
      ${
        aed.isPublic
          ? `<span class="aed-pop-status is-green">${escapeHtml(t(lang, "badgePublic"))}</span>`
          : ""
      }
      ${
        aed.streetLevel
          ? `<span class="aed-pop-status is-slate">${escapeHtml(t(lang, "badgeStreet"))}</span>`
          : ""
      }
      <span class="aed-pop-status is-slate">${escapeHtml(districtName(aed.district, lang))}</span>
    </div>
    <div class="aed-pop-name">${escapeHtml(aed.name)}</div>
    <div class="aed-pop-addr">${escapeHtml(aed.address || t(lang, "noAddress"))}</div>
    <div class="aed-pop-detail"><b>${escapeHtml(t(lang, "popupDetail"))}${colon}</b>${escapeHtml(
      aed.detail || t(lang, "noDetail"),
    )}</div>
    ${
      !aed.is24h && aed.serviceHours
        ? `<div class="aed-pop-hours">🕐 ${escapeHtml(aed.serviceHours)}</div>`
        : ""
    }
    <a class="aed-pop-link" href="${googleWalkingUrl(aed)}" target="_blank" rel="noopener noreferrer">${escapeHtml(
      t(lang, "popupDirections"),
    )} ↗</a>
  </div>`;
}

interface MapFocus {
  key: number;
  lat: number;
  lng: number;
  zoom: number;
}

interface ControllerProps {
  aeds: AedRecord[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  lang: Lang;
  focus: MapFocus | null;
  userLoc: { lat: number; lng: number } | null;
  langLabel: string;
}

type ToneMarker = L.Marker & { __tone?: PinTone };

function MapController({ aeds, selectedId, onSelect, lang, focus, userLoc, langLabel }: ControllerProps) {
  const map = useMap();
  const clusterRef = useRef<L.MarkerClusterGroup | null>(null);
  const markersRef = useRef<Map<string, ToneMarker>>(new Map());
  const userMarkerRef = useRef<L.Marker | null>(null);
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;
  const selectedRef = useRef<string | null>(selectedId);
  const prevSelectedRef = useRef<string | null>(null);
  const firstFocusRef = useRef(true);

  // Cluster layer (created once per map instance).
  useEffect(() => {
    const cluster = L.markerClusterGroup({
      maxClusterRadius: 46,
      spiderfyOnMaxZoom: true,
      showCoverageOnHover: false,
      zoomToBoundsOnClick: true,
      disableClusteringAtZoom: 16,
      chunkedLoading: false,
      iconCreateFunction: (c: L.MarkerCluster) => {
        const count = c.getChildCount();
        const children = c.getAllChildMarkers() as ToneMarker[];
        const allGreen = children.length > 0 && children.every((m) => m.__tone === "green");
        const allSlate = children.length > 0 && children.every((m) => m.__tone === "slate");
        const toneClass = allGreen ? " is-green" : allSlate ? " is-slate" : "";
        const size = count < 10 ? 34 : count < 50 ? 42 : 54;
        return L.divIcon({
          html: `<div class="aed-cluster${toneClass}" style="width:${size}px;height:${size}px"><span>${
            count > 999 ? "999+" : count
          }</span></div>`,
          className: "aed-cluster-wrap",
          iconSize: L.point(size, size),
        });
      },
    });
    cluster.addTo(map);
    clusterRef.current = cluster;
    const markers = markersRef.current;
    return () => {
      map.removeLayer(cluster);
      clusterRef.current = null;
      markers.clear();
    };
  }, [map]);

  // Build / rebuild markers for the filtered list.
  useEffect(() => {
    const cluster = clusterRef.current;
    if (!cluster) return;
    cluster.clearLayers();
    markersRef.current.clear();
    const markers: ToneMarker[] = [];
    const selected = selectedRef.current;
    for (const aed of aeds) {
      const tone = pinTone(aed);
      const marker = L.marker([aed.lat, aed.lng], {
        icon: makePin(tone, aed.id === selected),
        title: aed.name,
        riseOnHover: true,
      }) as ToneMarker;
      marker.__tone = tone;
      marker.bindPopup(buildPopup(aed, lang), {
        className: "aed-popup",
        maxWidth: 290,
        minWidth: 210,
        closeButton: true,
        offset: [0, -4],
        autoPanPadding: [24, 24],
      });
      marker.on("click", () => onSelectRef.current(aed.id));
      markersRef.current.set(aed.id, marker);
      markers.push(marker);
    }
    cluster.addLayers(markers);
    prevSelectedRef.current = null;
    // selectedRef is tracked separately so changing selection doesn't rebuild all pins.
  }, [aeds, lang]);

  // Highlight the selected AED, zoom it into view and open its popup.
  useEffect(() => {
    selectedRef.current = selectedId;
    const prev = prevSelectedRef.current;
    if (prev && prev !== selectedId) {
      const pm = markersRef.current.get(prev);
      if (pm) pm.setIcon(makePin(pm.__tone ?? "red", false));
    }
    prevSelectedRef.current = selectedId;
    if (!selectedId) return;
    const marker = markersRef.current.get(selectedId);
    if (!marker) return;
    marker.setIcon(makePin(marker.__tone ?? "red", true));
    marker.setZIndexOffset(1000);
    const cluster = clusterRef.current;
    const open = () => {
      map.panTo(marker.getLatLng(), { animate: true, duration: 0.3 });
      marker.openPopup();
    };
    if (cluster && cluster.hasLayer(marker)) {
      cluster.zoomToShowLayer(marker, open);
    } else {
      open();
    }
  }, [selectedId, map]);

  // District quick-jump / GPS fly-to.
  useEffect(() => {
    if (!focus) return;
    if (firstFocusRef.current) {
      firstFocusRef.current = false;
      return;
    }
    map.flyTo([focus.lat, focus.lng], focus.zoom, { duration: 0.5 });
  }, [focus, map]);

  // User location dot.
  useEffect(() => {
    if (userMarkerRef.current) {
      map.removeLayer(userMarkerRef.current);
      userMarkerRef.current = null;
    }
    if (!userLoc) return;
    const marker = L.marker([userLoc.lat, userLoc.lng], {
      icon: makeUserIcon(),
      zIndexOffset: 2000,
      interactive: false,
    });
    marker.addTo(map);
    marker.bindTooltip(escapeHtml(langLabel), { direction: "top", offset: [0, -10], className: "aed-tip" });
    userMarkerRef.current = marker;
    return () => {
      if (userMarkerRef.current) {
        map.removeLayer(userMarkerRef.current);
        userMarkerRef.current = null;
      }
    };
  }, [userLoc, map, langLabel]);

  // Make sure Leaflet measures the container after the responsive layout settles.
  useEffect(() => {
    const id = window.setTimeout(() => map.invalidateSize(), 260);
    return () => window.clearTimeout(id);
  }, [map]);

  return null;
}

interface AedsMapProps {
  aeds: AedRecord[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  lang: Lang;
  dark: boolean;
  focus: MapFocus | null;
  userLoc: { lat: number; lng: number } | null;
}

export default function AedsMap({ aeds, selectedId, onSelect, lang, dark, focus, userLoc }: AedsMapProps) {
  return (
    <MapContainer
      center={HK_CENTER}
      zoom={11}
      minZoom={10}
      maxZoom={19}
      scrollWheelZoom
      className="h-full w-full"
      attributionControl
      zoomControl
      markerZoomAnimation={false}
    >
      <TileLayer
        key={dark ? "dark" : "light"}
        url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        maxZoom={19}
      />
      <MapController
        aeds={aeds}
        selectedId={selectedId}
        onSelect={onSelect}
        lang={lang}
        focus={focus}
        userLoc={userLoc}
        langLabel={t(lang, "yourLocation")}
      />
    </MapContainer>
  );
}

export type { MapFocus };
