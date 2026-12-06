"use client";
// Champ de recherche d'adresse, de ville ou de code postal, avec suggestions (géocodage IGN).
// Accessible au clavier : flèches haut/bas, Entrée, Échap (motif « combobox »).
import { LocateFixed, MapPin, Search, X } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";
import { geocoder } from "@/lib/client";
import type { ResultatGeocodage } from "@/lib/api";
import type { Position } from "@/lib/types";

export function RechercheLieu({
  libelle,
  placeholder = "Ville, code postal ou adresse",
  valeurInitiale = "",
  onChoix,
  avecMaPosition = false,
  onMaPosition,
  autoFocus = false,
}: {
  libelle: string;
  placeholder?: string;
  valeurInitiale?: string;
  onChoix: (p: Position) => void;
  avecMaPosition?: boolean;
  onMaPosition?: () => void;
  autoFocus?: boolean;
}) {
  const [texte, setTexte] = useState(valeurInitiale);
  const [resultats, setResultats] = useState<ResultatGeocodage[]>([]);
  const [ouvert, setOuvert] = useState(false);
  const [actif, setActif] = useState(-1);
  const [erreur, setErreur] = useState<string | null>(null);
  const id = useId();
  const champ = useRef<HTMLInputElement>(null);

  // Recherche avec un petit délai pour ne pas appeler l'API à chaque touche.
  useEffect(() => {
    const q = texte.trim();
    if (q.length < 3 || q === valeurInitiale) return;
    const ctrl = new AbortController();
    const t = setTimeout(() => {
      geocoder(q, ctrl.signal)
        .then((r) => {
          setResultats(r);
          setErreur(r.length ? null : "Aucun lieu trouvé.");
          setActif(-1);
        })
        .catch((e: Error) => {
          if (e.name !== "AbortError") setErreur(e.message);
        });
    }, 250);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [texte, valeurInitiale]);

  function choisir(r: ResultatGeocodage) {
    setTexte(r.libelle);
    setOuvert(false);
    setResultats([]);
    onChoix({ lat: r.lat, lon: r.lon, libelle: r.libelle });
  }

  // Les suggestions ne valent que pour une saisie d'au moins 3 caractères.
  const saisieValide = texte.trim().length >= 3 && texte.trim() !== valeurInitiale;
  const suggestions = saisieValide ? resultats : [];
  const listeVisible = ouvert && (suggestions.length > 0 || avecMaPosition || (saisieValide && erreur));

  return (
    <div className="relative">
      <label htmlFor={`${id}-champ`} className="sr-only">
        {libelle}
      </label>
      <div className="flex items-center gap-2 rounded-2xl border border-bordure bg-surface-forte px-3 focus-within:border-teal-400/70">
        <Search aria-hidden className="size-5 shrink-0 text-texte-3" />
        <input
          ref={champ}
          id={`${id}-champ`}
          role="combobox"
          aria-expanded={!!listeVisible}
          aria-controls={`${id}-liste`}
          aria-autocomplete="list"
          aria-activedescendant={actif >= 0 ? `${id}-option-${actif}` : undefined}
          autoComplete="off"
          autoFocus={autoFocus}
          enterKeyHint="search"
          className="min-h-12 w-full bg-transparent text-base outline-none placeholder:text-texte-3"
          placeholder={placeholder}
          value={texte}
          onFocus={() => setOuvert(true)}
          onBlur={() => setTimeout(() => setOuvert(false), 150)}
          onChange={(e) => {
            setTexte(e.target.value);
            setOuvert(true);
          }}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setActif((a) => Math.min(suggestions.length - 1, a + 1));
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setActif((a) => Math.max(0, a - 1));
            } else if (e.key === "Enter" && suggestions.length) {
              e.preventDefault();
              choisir(suggestions[Math.max(0, actif)]);
            } else if (e.key === "Escape") setOuvert(false);
          }}
        />
        {texte && (
          <button
            type="button"
            aria-label="Effacer"
            onClick={() => {
              setTexte("");
              champ.current?.focus();
            }}
            className="grid size-9 place-items-center rounded-full text-texte-3"
          >
            <X aria-hidden className="size-4" />
          </button>
        )}
      </div>
      {listeVisible && (
        <ul
          id={`${id}-liste`}
          role="listbox"
          aria-label={`Suggestions pour ${libelle}`}
          className="verre absolute inset-x-0 top-full z-50 mt-2 max-h-72 overflow-auto rounded-2xl p-1 shadow-douce"
        >
          {avecMaPosition && (
            <li role="option" aria-selected={false}>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  setOuvert(false);
                  onMaPosition?.();
                }}
                className="flex min-h-12 w-full items-center gap-3 rounded-xl px-3 text-left font-medium text-teal-600 hover:bg-bordure dark:text-teal-400"
              >
                <LocateFixed aria-hidden className="size-5" /> Ma position
              </button>
            </li>
          )}
          {suggestions.map((r, i) => (
            <li key={`${r.lat},${r.lon},${i}`} id={`${id}-option-${i}`} role="option" aria-selected={i === actif}>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => choisir(r)}
                className={`flex min-h-12 w-full items-center gap-3 rounded-xl px-3 py-2 text-left hover:bg-bordure ${i === actif ? "bg-bordure" : ""}`}
              >
                <MapPin aria-hidden className="size-5 shrink-0 text-texte-3" />
                <span className="min-w-0">
                  <span className="block truncate font-medium">{r.libelle}</span>
                  <span className="block truncate text-xs text-texte-3">{r.detail}</span>
                </span>
              </button>
            </li>
          ))}
          {erreur && saisieValide && suggestions.length === 0 && (
            <li className="px-3 py-3 text-sm text-texte-2">{erreur}</li>
          )}
        </ul>
      )}
    </div>
  );
}
