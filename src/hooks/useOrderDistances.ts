import {useMemo} from 'react';
import type {OrderListItem} from '@/types/api';
import {haversineDistanceKm, formatDistanceKm} from '@/utils/openMaps';

export function useOrderDistances(
  orders: OrderListItem[],
  riderLat: number | null,
  riderLon: number | null,
  orderCoords?: Record<string, {lat: number; lon: number}>,
) {
  return useMemo(() => {
    const map: Record<string, string | null> = {};

    orders.forEach(order => {
      const coords = orderCoords?.[order.InvoiceNumber];
      if (
        coords &&
        riderLat != null &&
        riderLon != null &&
        !Number.isNaN(riderLat) &&
        !Number.isNaN(riderLon)
      ) {
        const km = haversineDistanceKm(
          riderLat,
          riderLon,
          coords.lat,
          coords.lon,
        );
        map[order.InvoiceNumber] = formatDistanceKm(km * 1000);
      } else {
        map[order.InvoiceNumber] = null;
      }
    });

    return map;
  }, [orders, riderLat, riderLon, orderCoords]);
}

export function sortOrdersByDistance(
  orders: OrderListItem[],
  distances: Record<string, string | null>,
): OrderListItem[] {
  return [...orders].sort((a, b) => {
    const da = distances[a.InvoiceNumber];
    const db = distances[b.InvoiceNumber];
    if (!da && !db) return 0;
    if (!da) return 1;
    if (!db) return -1;
    const parseM = (s: string) => {
      if (s.endsWith(' km')) return parseFloat(s) * 1000;
      if (s.endsWith(' m')) return parseFloat(s);
      return Infinity;
    };
    return parseM(da) - parseM(db);
  });
}
