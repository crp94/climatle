"use client";

import { geoArea, geoAzimuthalEqualArea, geoCentroid, geoDistance, geoGraticule10, geoPath } from "d3-geo";
import type { Feature, Geometry } from "geojson";
import { useEffect, useMemo, useState } from "react";
import { feature } from "topojson-client";
import type { GeometryCollection, Topology } from "topojson-specification";
import type { Country } from "@/lib/types";

type World = Topology<{ countries: GeometryCollection }>;
const W = 600;
const H = 360;
/** Pixels per radian. Small countries keep about 2,500 km around them, and ocean islands about 6,500. */
const MAX_SCALE = 1500;
const MAX_SCALE_OCEAN = 590;

/** The mystery country, zoomed so that its shape can be seen and its surroundings recognised. */
export default function CountryMap({ country, label }: { country: Country; label: string }) {
  const [world, setWorld] = useState<Feature<Geometry>[] | null>(null);

  useEffect(() => {
    let live = true;
    fetch("/maps/countries-50m.json")
      .then((r) => (r.ok ? (r.json() as Promise<World>) : Promise.reject(r.status)))
      .then((w) => live && setWorld(feature(w, w.objects.countries).features))
      .catch(() => undefined); // The ending reads well without the map.
    return () => {
      live = false;
    };
  }, []);

  const drawn = useMemo(() => {
    if (!world) return null;
    const [lat, lng] = country.ll;
    const max = country.sea ? MAX_SCALE_OCEAN : MAX_SCALE;
    const shape = world.find((f) => f.id === country.m49);
    const projection = geoAzimuthalEqualArea().rotate([-lng, -lat]).clipAngle(90);
    if (shape) {
      projection.fitExtent([[60, 40], [W - 60, H - 40]], mainland(shape, [lng, lat]));
      if (projection.scale() > max) projection.scale(max).translate([W / 2, H / 2]);
    } else projection.scale(max).translate([W / 2, H / 2]);
    projection.clipExtent([[-5, -5], [W + 5, H + 5]]);
    const path = geoPath(projection);
    // By drawn area, not by extent: atolls can be spread over thousands of kilometres of sea.
    const tiny = !shape || path.area(shape) < 250;
    return {
      grid: path(geoGraticule10()) ?? "",
      rest: world.filter((f) => f !== shape).map((f) => path(f) ?? "").join(""),
      shape: shape ? (path(shape) ?? "") : "",
      ring: tiny ? projection([lng, lat]) : null,
    };
  }, [world, country]);

  return (
    <svg className="map" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label}>
      {drawn && (
        <>
          <path d={drawn.grid} className="grid" />
          <path d={drawn.rest} className="land" />
          <path d={drawn.shape} className="target" />
          {drawn.ring && <circle cx={drawn.ring[0]} cy={drawn.ring[1]} r="20" className="ring" />}
        </>
      )}
    </svg>
  );
}

/** Drops far-off territories, such as French Guiana for France, but keeps big islands such as Sumatra. */
function mainland(f: Feature<Geometry>, centre: [number, number]): Feature<Geometry> {
  if (f.geometry.type !== "MultiPolygon") return f;
  const parts = f.geometry.coordinates.map((coordinates) => ({ type: "Feature" as const, properties: {}, geometry: { type: "Polygon" as const, coordinates } }));
  const biggest = Math.max(...parts.map((p) => geoArea(p)));
  const reach = Math.max(0.12, Math.sqrt(biggest) * 1.6);
  const near = parts.filter((p) => {
    const away = geoDistance(geoCentroid(p), centre);
    return away < reach || (away < reach * 2.5 && geoArea(p) > biggest * 0.1);
  });
  return { ...f, geometry: { type: "MultiPolygon", coordinates: (near.length ? near : parts).map((p) => p.geometry.coordinates) } };
}
