import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import { QUARRY_HUB } from '../data/constants';

function interpolatePosition(startLat, startLng, endLat, endLng, progressPct) {
  const t = Math.max(0, Math.min(1, progressPct / 100));
  return [startLat + (endLat - startLat) * t, startLng + (endLng - startLng) * t];
}

export default function CebuMap({ orders = [], selectedOrderId = null }) {
  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const layerGroupRef = useRef(null);

  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: [10.28, 123.86],
      zoom: 11,
      zoomControl: true,
    });

    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    mapInstanceRef.current = map;
    layerGroupRef.current = L.layerGroup().addTo(map);

    return () => {
      map.remove();
      mapInstanceRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapInstanceRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();

    const quarryIcon = L.divIcon({
      className: 'custom-pin',
      html: `<div style="background:#931e1e;color:#fff;padding:4px 8px;border-radius:6px;font-size:11px;font-weight:700;border:2px solid #ff4d4d;white-space:nowrap;box-shadow:0 2px 8px rgba(0,0,0,0.6);">QUARRY HUB</div>`,
      iconSize: [90, 24],
      iconAnchor: [45, 12],
    });
    L.marker([QUARRY_HUB.lat, QUARRY_HUB.lng], { icon: quarryIcon })
      .bindPopup(`<b>${QUARRY_HUB.name}</b><br/>Main Aggregate Loading Site`)
      .addTo(group);

    const boundsPoints = [[QUARRY_HUB.lat, QUARRY_HUB.lng]];

    orders.forEach((order) => {
      const isSelected = !selectedOrderId || order.id === selectedOrderId;
      const lineColor =
        order.status === 'Delivered'
          ? '#22c55e'
          : isSelected
          ? '#ff4d4d'
          : '#71717a';

      L.polyline(
        [
          [QUARRY_HUB.lat, QUARRY_HUB.lng],
          [order.destLat, order.destLng],
        ],
        {
          color: lineColor,
          weight: isSelected ? 3.5 : 2,
          dashArray: order.status === 'Delivered' ? null : '7, 7',
          opacity: isSelected ? 0.9 : 0.45,
        }
      ).addTo(group);

      const destIcon = L.divIcon({
        className: 'custom-pin',
        html: `<div style="background:#1d1d22;color:#f4f4f6;padding:3px 7px;border-radius:6px;font-size:10px;font-weight:700;border:1.5px solid ${lineColor};white-space:nowrap;">${order.id} SITE</div>`,
        iconSize: [85, 22],
        iconAnchor: [42, 11],
      });
      L.marker([order.destLat, order.destLng], { icon: destIcon })
        .bindPopup(
          `<b>${order.companyName}</b><br/>${order.deliverySite}<br/>${order.volumeCubic} m³ ${order.materialName}`
        )
        .addTo(group);

      boundsPoints.push([order.destLat, order.destLng]);

      if (
        order.status === 'Dispatched' ||
        order.status === 'In Transit' ||
        order.status === 'Delivered'
      ) {
        const [tLat, tLng] = interpolatePosition(
          QUARRY_HUB.lat,
          QUARRY_HUB.lng,
          order.destLat,
          order.destLng,
          order.status === 'Delivered' ? 100 : order.progress
        );

        const truckIcon = L.divIcon({
          className: 'custom-truck',
          html: `<div style="background:${
            order.status === 'Delivered' ? '#16a34a' : '#e53935'
          };color:#fff;padding:4px 8px;border-radius:999px;font-size:11px;font-weight:800;border:2px solid #fff;box-shadow:0 2px 10px rgba(0,0,0,0.7);white-space:nowrap;">🚚 ${
            order.assignedTruckPlate
          }</div>`,
          iconSize: [96, 26],
          iconAnchor: [48, 13],
        });

        L.marker([tLat, tLng], { icon: truckIcon })
          .bindPopup(
            `<b>${order.id} — ${order.status}</b><br/>
            Company: ${order.companyName}<br/>
            Driver: ${order.assignedDriverName}<br/>
            Truck: ${order.assignedTruckPlate} (${order.truckClassName})<br/>
            Progress: ${order.progress}%`
          )
          .addTo(group);
      }
    });

    if (boundsPoints.length > 1) {
      map.fitBounds(boundsPoints, { padding: [45, 45], maxZoom: 13 });
    }
  }, [orders, selectedOrderId]);

  return <div ref={mapContainerRef} className="map-box" />;
}
