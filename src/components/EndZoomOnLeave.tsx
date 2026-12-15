import { useEffect } from "react";
import { useMap } from "react-leaflet";

/**
 * Put this inside every <MapContainer>. Leaflet finishes each zoom with a
 * quarter-second timer, but doesn't stop it when the map is removed, so
 * leaving a page mid-zoom throws an error ("reading '_leaflet_pos'"). This
 * marks the zoom as over when the map goes away, so the timer does nothing.
 */
export function EndZoomOnLeave() {
  const map = useMap();
  useEffect(() => {
    map.on("unload", () => {
      (map as typeof map & { _animatingZoom?: boolean })._animatingZoom = false;
    });
  }, [map]);
  return null;
}
