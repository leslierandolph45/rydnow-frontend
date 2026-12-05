"use client";

import dynamic from "next/dynamic";
import type { MapProps } from "./MapView";

// Leaflet needs `window`, so the map only renders in the browser.
const MapView = dynamic(() => import("./MapView"), {
  ssr: false,
  loading: () => <div className="skeleton h-full w-full" aria-label="Loading map" />,
});

export function Map(props: MapProps) {
  return (
    <div style={{ height: props.height ?? 280 }} className={props.className}>
      <MapView {...props} className="h-full" />
    </div>
  );
}
