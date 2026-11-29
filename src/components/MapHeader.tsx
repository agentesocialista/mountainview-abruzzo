import { Info, Star, X } from "lucide-react";
import { useEffect, useRef } from "react";
import type { DatasetMeta, Poi, WebcamPoi } from "../types";
import { formatElevation, kindLabel } from "../lib/geo";
import { Logo } from "./Logo";
import { SearchBox } from "./SearchBox";
import { uniqueWebcamSources, WebcamSourceLinks } from "./WebcamSources";

export type HeaderPanel = "favorites" | "sources" | null;

interface MapHeaderProps {
  pois: Poi[];
  webcams: WebcamPoi[];
  meta: DatasetMeta | null;
  favoritePois: Poi[];
  favoritesOnly: boolean;
  onToggleFavorites: () => void;
  onToggleFavorite: (id: string) => void;
  search: string;
  onSearchChange: (value: string) => void;
  onSelect: (poi: Poi) => void;
  searchInputRef: React.RefObject<HTMLInputElement | null>;
  panel: HeaderPanel;
  onTogglePanel: (panel: Exclude<HeaderPanel, null>) => void;
  onClosePanel: () => void;
}

export function MapHeader({
  pois,
  webcams,
  meta,
  favoritePois,
  favoritesOnly,
  onToggleFavorites,
  onToggleFavorite,
  search,
  onSearchChange,
  onSelect,
  searchInputRef,
  panel,
  onTogglePanel,
  onClosePanel,
}: MapHeaderProps) {
  const headerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!panel) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!headerRef.current?.contains(event.target as Node)) onClosePanel();
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [panel, onClosePanel]);

  const selectPoi = (poi: Poi) => {
    onSelect(poi);
    onClosePanel();
  };

  return (
    <div className="map-header" ref={headerRef}>
      <button
        type="button"
        className="map-header__brand"
        onClick={() => searchInputRef.current?.focus()}
        aria-label="Cerca un luogo"
      >
        <Logo compact />
      </button>

      <div className="map-header__search">
        <SearchBox
          pois={pois}
          value={search}
          onChange={onSearchChange}
          onSelect={selectPoi}
          inputRef={searchInputRef}
        />
      </div>

      <div className="map-header__actions">
        {favoritePois.length > 0 && (
          <button
            type="button"
            className="icon-button icon-button--glass"
            onClick={() => onTogglePanel("favorites")}
            aria-label="Apri i preferiti"
            aria-expanded={panel === "favorites"}
            title="Preferiti"
          >
            <Star size={18} aria-hidden="true" />
          </button>
        )}
        <button
          type="button"
          className="icon-button icon-button--glass"
          onClick={() => onTogglePanel("sources")}
          aria-label="Mostra le fonti dei dati"
          aria-expanded={panel === "sources"}
          title="Fonti e attribuzioni"
        >
          <Info size={18} aria-hidden="true" />
        </button>
      </div>

      {panel === "favorites" && (
        <div className="header-popover" role="dialog" aria-label="I tuoi preferiti">
          <div className="header-popover__title">
            <h2>Preferiti</h2>
            <button
              type="button"
              className="search__clear"
              onClick={onClosePanel}
              aria-label="Chiudi i preferiti"
            >
              <X size={15} aria-hidden="true" />
            </button>
          </div>
          <button
            type="button"
            className={`header-popover__filter ${favoritesOnly ? "is-active" : ""}`}
            aria-pressed={favoritesOnly}
            onClick={onToggleFavorites}
          >
            <Star size={14} fill={favoritesOnly ? "currentColor" : "none"} aria-hidden="true" />
            {favoritesOnly ? "Mostra tutti i luoghi" : "Mostra solo i preferiti"}
          </button>
          <div className="favorite-list">
            {favoritePois.map((poi) => (
              <div className="favorite-row" key={poi.id}>
                <button type="button" className="favorite-row__main" onClick={() => selectPoi(poi)}>
                  <span className={`favorite-row__icon favorite-row__icon--${poi.kind}`}>
                    <Star size={14} aria-hidden="true" />
                  </span>
                  <span className="favorite-row__text">
                    <strong>{poi.name}</strong>
                    <span>
                      {kindLabel(poi.kind)} · {formatElevation(poi.elevation)} · {poi.group}
                    </span>
                  </span>
                </button>
                <button
                  type="button"
                  className="favorite-row__remove"
                  onClick={() => onToggleFavorite(poi.id)}
                  aria-label={`Rimuovi ${poi.name} dai preferiti`}
                  title="Rimuovi dai preferiti"
                >
                  <Star size={15} fill="currentColor" aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
          <p className="header-popover__hint">Salvati su questo dispositivo.</p>
        </div>
      )}

      {panel === "sources" && (
        <div className="header-popover" role="dialog" aria-label="Fonti e attribuzioni">
          <div className="header-popover__title">
            <h2>Fonti e attribuzioni</h2>
            <button
              type="button"
              className="search__clear"
              onClick={onClosePanel}
              aria-label="Chiudi le fonti"
            >
              <X size={15} aria-hidden="true" />
            </button>
          </div>
          <p className="header-popover__note">
            Immagini webcam per gentile concessione dei rispettivi proprietari:{" "}
            <WebcamSourceLinks sources={uniqueWebcamSources(webcams)} />.
          </p>
          {meta && (
            <>
              <ul className="header-popover__sources">
                {meta.sources.map((source) => (
                  <li key={source.url}>
                    <a href={source.url} target="_blank" rel="noreferrer">
                      {source.label}
                    </a>
                    <span>{source.license}</span>
                  </li>
                ))}
              </ul>
              <p className="header-popover__hint">
                {meta.counts.total} luoghi · aggiornato al{" "}
                {new Intl.DateTimeFormat("it-IT", {
                  day: "2-digit",
                  month: "long",
                  year: "numeric",
                }).format(new Date(`${meta.generatedAt}T12:00:00`))}
              </p>
            </>
          )}
        </div>
      )}
    </div>
  );
}
