import { AnimatePresence, motion } from 'framer-motion';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BudgetFinder, type TripPreset } from './components/BudgetFinder';
import { Filters } from './components/Filters';
import { HistoryPanel } from './components/HistoryPanel';
import { PassportPanel } from './components/PassportPanel';
import { Quiz } from './components/Quiz';
import journeysRaw from './data/journeys.json';
import { Globe, type GlobeHandle } from './components/Globe';
import { FlightHud, HelpPanel, Intro, Toast } from './components/Overlays';
import { PlacePanel, type PanelTab } from './components/PlacePanel';
import { FlightCancelled } from './components/PlaneAnimation';
import { RoutePanel } from './components/RoutePanel';
import { SearchBar } from './components/SearchBar';
import { InstallPrompt } from './components/InstallPrompt';
import { Logo, LogoMark } from './components/Logo';
import { LanguageSwitch } from './components/Toolbar';
import { DEFAULT_VIEW, ViewMenu, type ViewSettings } from './components/ViewMenu';
import { loadPlaces } from './data/placesRepository';
import type { Journey, Place } from './data/types';
import { useLocalStorage } from './hooks/useLocalStorage';
import { usePwaInstall } from './hooks/usePwaInstall';
import { useIsDesktop, usePrefersReducedMotion } from './hooks/useMediaQuery';
import { useI18n } from './i18n/I18nContext';
import { activeFilterCount, applyFilters, EMPTY_FILTERS, type FilterState } from './lib/filters';
import { guessHome, type LatLng } from './lib/geo';
import { Icon, type IconName } from './lib/icons';
import { useUsdRate } from './services/currency';
import { loadPartners } from './lib/tripCost';
import { formatYears } from './lib/timeline';
import { speakAsync, speechSupported, stopSpeaking } from './lib/speak';
import type { GlobeArc } from './components/Globe';

const JOURNEYS = journeysRaw as Journey[];

const SAMARKAND: LatLng = { lat: 39.6542, lng: 66.9597 };
type Sheet = 'filters' | 'budget' | 'history' | 'route' | 'passport' | 'settings' | null;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export default function App() {
  const { t, tr, lang } = useI18n();
  const globe = useRef<GlobeHandle>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const isDesktop = useIsDesktop();

  const [places, setPlaces] = useState<Place[] | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [ready, setReady] = useState(false);

  const [filters, setFilters] = useState<FilterState>(EMPTY_FILTERS);
  const [favorites, setFavorites] = useLocalStorage<string[]>('tg:favorites', []);
  const [routeIds, setRouteIds] = useLocalStorage<string[]>('tg:route', []);
  const [viewRaw, setView] = useLocalStorage<ViewSettings>('tg:view', DEFAULT_VIEW);
  const view = { ...DEFAULT_VIEW, ...viewRaw };
  const [animPref, setAnimPref] = useLocalStorage<boolean>('tg:animations', true);
  const [introSeen, setIntroSeen] = useLocalStorage<boolean>('tg:introSeen', false);
  const reducedMotionSystem = usePrefersReducedMotion();
  const animations = animPref && !reducedMotionSystem;

  const [selected, setSelected] = useState<Place | null>(null);
  const [panelOpen, setPanelOpen] = useState(false);
  const [panelTab, setPanelTab] = useState<PanelTab>('info');
  const [tripPreset, setTripPreset] = useState<TripPreset | undefined>(undefined);
  /** Byudjet qidiruvi natijasi: globusda faqat shu joylar (null — filtr yo'q) */
  const [budgetIds, setBudgetIds] = useState<string[] | null>(null);
  const usdRate = useUsdRate();
  /** Globusda chizilgan tarixiy marshrut */
  const [activeJourney, setActiveJourney] = useState<string | null>(null);
  const [visited, setVisited] = useLocalStorage<string[]>('tg:visited', []);
  const [quizOpen, setQuizOpen] = useState(false);
  const [quizBest, setQuizBest] = useLocalStorage<number>('tg:quizBest', 0);
  /** Audio gid: sayohat paytida har bir joy tavsifi ovoz chiqarib o'qiladi */
  const [guide, setGuide] = useLocalStorage<boolean>('tg:guide', false);
  const [flight, setFlight] = useState<{ target: string; from: string } | null>(null);
  const [flightProgress, setFlightProgress] = useState(0);
  const [sheet, setSheet] = useState<Sheet>(null);
  const [touring, setTouring] = useState(false);
  const [showIntro, setShowIntro] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const pwa = usePwaInstall();
  const [installOpen, setInstallOpen] = useState(false);
  const [installDismissedAt, setInstallDismissedAt] = useLocalStorage<number>('tg:installDismissed', 0);

  const home = useMemo(guessHome, []);
  /** Samolyotning joriy joylashuvi: oxirgi qo'ngan joy yoki foydalanuvchi shahri */
  const position = useRef<{ point: LatLng; place: Place | null }>({ point: home, place: null });
  const flightCounter = useRef(0);
  const tourToken = useRef(0);
  const toastTimer = useRef<number | undefined>(undefined);
  const lastProgress = useRef(0);

  useEffect(() => {
    // Parallel: hamkorlar joy paneli ochilgunicha (samolyot uchib bo'lguncha) yuklanib ulguradi
    loadPartners();
    loadPlaces().then(setPlaces).catch(() => setLoadError(true));
  }, []);

  const filtered = useMemo(() => {
    if (!places) return [];
    const f = applyFilters(places, filters, favorites);
    return budgetIds ? f.filter((p) => budgetIds.includes(p.id)) : f;
  }, [places, filters, favorites, budgetIds]);
  const route = useMemo(() => (places ? routeIds.map((id) => places.find((p) => p.id === id)).filter((p): p is Place => !!p) : []), [places, routeIds]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 2600);
  }, []);

  /** Asosiy harakat: samolyot joriy nuqtadan tanlangan joyga uchadi, qo'ngach panel ochiladi */
  const flyTo = useCallback(
    async (place: Place, opts: { fromTour?: boolean; tab?: PanelTab; preset?: TripPreset } = {}): Promise<boolean> => {
      const g = globe.current;
      if (!g) return false;
      if (!opts.fromTour) {
        tourToken.current++;
        stopSpeaking();
        setTouring(false);
      }
      const id = ++flightCounter.current;
      const from = position.current;
      setSheet(null);
      setPanelOpen(false);
      setSelected(place);
      setPanelTab(opts.tab ?? 'info');
      setTripPreset(opts.preset);
      setShowIntro(false);

      if (from.place?.id === place.id) {
        g.pointOfView({ lat: place.lat, lng: place.lng, altitude: 0.55 }, animations ? 800 : 0);
        setPanelOpen(true);
        return true;
      }

      setFlight({ target: tr(place.name), from: from.place ? tr(from.place.name) : tr(home.name) });
      setFlightProgress(0);
      lastProgress.current = 0;
      try {
        await g.flyTo(from.point, place, {
          instant: !animations,
          onProgress: (p) => {
            // React holatini har kadrda emas, ~3% qadam bilan yangilaymiz
            if (p - lastProgress.current > 0.03 || p === 1) {
              lastProgress.current = p;
              setFlightProgress(p);
            }
          },
        });
      } catch (e) {
        if (e instanceof FlightCancelled) return false;
        throw e;
      }
      if (id !== flightCounter.current) return false;
      position.current = { point: place, place };
      setFlight(null);
      setPanelOpen(true);
      history.replaceState(null, '', `?place=${encodeURIComponent(place.id)}`);
      return true;
    },
    [animations, home.name, tr],
  );

  const closePanel = useCallback(() => {
    setPanelOpen(false);
    setSelected(null);
    history.replaceState(null, '', location.pathname);
  }, []);

  const randomTrip = () => {
    const pool = (filtered.length ? filtered : places ?? []).filter((p) => p.id !== position.current.place?.id);
    if (pool.length) flyTo(pool[Math.floor(Math.random() * pool.length)]);
  };

  const startTour = async (list: Place[] = route) => {
    if (list.length === 0) return;
    const token = ++tourToken.current;
    setTouring(true);
    setSheet(null);
    for (const p of list) {
      if (token !== tourToken.current) return;
      const ok = await flyTo(p, { fromTour: true });
      if (!ok || token !== tourToken.current) return;
      if (guide && speechSupported()) {
        // Panel ochilishini kutamiz (u ochilganda avvalgi ovozni to'xtatadi)
        await sleep(500);
        if (token !== tourToken.current) return;
        await speakAsync(`${tr(p.name)}. ${tr(p.short)}`, lang);
        if (token !== tourToken.current) return;
        await sleep(1200);
      } else {
        await sleep(animations ? 4200 : 3200);
      }
    }
    if (token === tourToken.current) setTouring(false);
  };

  const stopTour = () => {
    tourToken.current++;
    stopSpeaking();
    setTouring(false);
  };

  const journeyStops = useCallback(
    (j: Journey) => (places ? j.stops.map((id) => places.find((p) => p.id === id)).filter((p): p is Place => !!p) : []),
    [places],
  );
  const activeJourneyObj = activeJourney ? JOURNEYS.find((j) => j.id === activeJourney) ?? null : null;
  const journeyArcs = useMemo<GlobeArc[]>(() => {
    if (!activeJourneyObj) return [];
    const stops = journeyStops(activeJourneyObj);
    return stops.slice(1).map((p, i) => ({ startLat: stops[i].lat, startLng: stops[i].lng, endLat: p.lat, endLng: p.lng, color: activeJourneyObj.color }));
  }, [activeJourneyObj, journeyStops]);
  const showJourney = (id: string | null) => {
    setActiveJourney(id);
    const j = id ? JOURNEYS.find((x) => x.id === id) : null;
    const stops = j ? journeyStops(j) : [];
    if (stops.length) {
      // Kamerani marshrutning o'rtasiga qaratamiz
      const lat = stops.reduce((a, p) => a + p.lat, 0) / stops.length;
      const lng = stops.reduce((a, p) => a + p.lng, 0) / stops.length;
      globe.current?.pointOfView({ lat, lng, altitude: 2.4 }, animations ? 1200 : 0);
    }
  };

  const toggleFavorite = (id: string) => setFavorites((f) => (f.includes(id) ? f.filter((x) => x !== id) : [...f, id]));
  const toggleVisited = (id: string) => {
    if (visited.includes(id)) {
      setVisited(visited.filter((x) => x !== id));
    } else {
      setVisited([...visited, id]);
      showToast(t.visitedAdded);
    }
  };
  const toggleRoute = (id: string) => setRouteIds((r) => (r.includes(id) ? r.filter((x) => x !== id) : [...r, id]));
  const moveInRoute = (id: string, dir: -1 | 1) =>
    setRouteIds((r) => {
      const i = r.indexOf(id);
      const j = i + dir;
      if (i < 0 || j < 0 || j >= r.length) return r;
      const next = [...r];
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });

  // Globus tayyor bo'lgach: intro (globus Samarqand tomonga aylanadi) yoki havola bo'yicha joyga uchish
  const onGlobeReady = useCallback(() => setReady(true), []);
  useEffect(() => {
    if (!ready || !places) return;
    const g = globe.current!;
    const deepId = new URLSearchParams(location.search).get('place');
    const deepPlace = deepId ? places.find((p) => p.id === deepId) : undefined;

    if (!introSeen && !deepPlace) {
      setShowIntro(true);
      if (animations) {
        g.pointOfView({ lat: 12, lng: -40, altitude: 3.6 }, 0);
        setTimeout(() => g.pointOfView({ ...SAMARKAND, altitude: 2.1 }, 3200), 200);
      } else {
        g.pointOfView({ ...SAMARKAND, altitude: 2.1 }, 0);
      }
      const timer = setTimeout(() => {
        setShowIntro(false);
        setIntroSeen(true);
      }, 4600);
      return () => clearTimeout(timer);
    }
    g.pointOfView({ ...SAMARKAND, altitude: 2.3 }, 0);
    if (deepPlace) setTimeout(() => flyTo(deepPlace), 400);
    // Faqat bir marta, globus va ma'lumot tayyor bo'lganda
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, places]);

  // Ilovani o'rnatish taklifi: sayt tayyor bo'lgach 4 soniyadan keyin (rad etilgan bo'lsa — 7 kun ko'rsatilmaydi)
  useEffect(() => {
    if (!ready || showIntro || pwa.mode === 'none') return;
    if (Date.now() - installDismissedAt < 7 * 86400000) return;
    const id = window.setTimeout(() => setInstallOpen(true), 4000);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, showIntro, pwa.mode]);

  const dismissInstall = () => {
    setInstallOpen(false);
    setInstallDismissedAt(Date.now());
  };
  const runInstall = async () => {
    const ok = await pwa.install();
    setInstallOpen(false);
    if (ok) showToast(t.installDone);
    else setInstallDismissedAt(Date.now());
  };

  // Klaviatura boshqaruvi
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName) || target.isContentEditable;
      if (e.key === 'Escape') {
        if (sheet) setSheet(null);
        else if (panelOpen) closePanel();
        return;
      }
      if (typing || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === '/') {
        e.preventDefault();
        searchRef.current?.focus();
        return;
      }
      // Strelkalar faqat fokus globus ustida (yoki hech qayerda) bo'lganda globusni aylantiradi
      const onGlobe = target === document.body || target.classList.contains('gm');
      if (!onGlobe || flight) return;
      const g = globe.current;
      const map: Record<string, () => void> = {
        ArrowLeft: () => g?.nudge(0, -12),
        ArrowRight: () => g?.nudge(0, 12),
        ArrowUp: () => g?.nudge(8, 0),
        ArrowDown: () => g?.nudge(-8, 0),
        '+': () => g?.zoomBy(0.7),
        '=': () => g?.zoomBy(0.7),
        '-': () => g?.zoomBy(1.4),
      };
      if (map[e.key]) {
        e.preventDefault();
        map[e.key]();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [sheet, panelOpen, closePanel, flight]);

  const nameOf = useCallback((p: Place) => tr(p.name), [tr]);
  const clusterLabel = useCallback((n: number) => t.clusterLabel.replace('{n}', String(n)), [t]);
  const filterCount = activeFilterCount(filters);
  const sheetTitle = sheet === 'filters' ? t.filters : sheet === 'budget' ? t.budgetShort : sheet === 'history' ? t.historyShort : sheet === 'route' ? t.myRoute : sheet === 'passport' ? t.passportTitle : t.settingsShort;
  const globeOffset = useMemo<[number, number]>(
    () => (panelOpen ? (isDesktop ? [-230, 0] : [0, -Math.round(window.innerHeight * 0.28)]) : [0, 0]),
    [panelOpen, isDesktop],
  );

  if (loadError) {
    return <div className="grid h-dvh place-items-center bg-night-950 p-6 text-center text-white/80">{t.loadError}</div>;
  }

  return (
    <div className="relative h-dvh w-full overflow-hidden bg-night-950 text-white">
      <h1 className="sr-only">{t.appName}</h1>
      <p className="sr-only">{t.keyboardHint}</p>

      {places && (
        <div className="globe-wrap absolute inset-0 isolate z-0">
          <Globe
            ref={globe}
            places={filtered}
            selectedId={selected?.id ?? null}
            lightMode={view.lightMode}
            autoRotate={view.autoRotate && !panelOpen && !flight && !touring && !showIntro}
            showAtmosphere={view.atmosphere}
            showGraticules={view.graticules}
            visitedIds={visited}
            arcs={journeyArcs}
            staticArcs={!animations}
            lang={lang}
            name={nameOf}
            clusterLabel={clusterLabel}
            onPlaceClick={flyTo}
            onReady={onGlobeReady}
            offset={globeOffset}
          />
        </div>
      )}
      <div className="vignette pointer-events-none absolute inset-0" aria-hidden="true" />

      {/* Yuqori panel */}
      <header className="pointer-events-none absolute inset-x-0 top-0 z-30 flex flex-wrap items-center gap-2 p-3 pt-[max(0.75rem,env(safe-area-inset-top))] md:flex-nowrap md:gap-4 md:p-4 md:pt-[max(1rem,env(safe-area-inset-top))]">
        <a href="/" aria-label={t.appName} className="pointer-events-auto rounded-xl">
          <span className={panelOpen ? '' : 'lg:hidden'}><Logo compact /></span>
          <span className={panelOpen ? 'hidden' : 'hidden lg:block'}><Logo tagline={t.tagline} /></span>
        </a>
        <div
          className={`pointer-events-auto order-3 w-full md:order-none md:flex-1 ${panelOpen ? 'md:mr-auto md:max-w-[calc(100vw-560px)] lg:max-w-[calc(100vw-620px)]' : 'md:mx-auto md:max-w-md'}`}
        >
          <SearchBar ref={searchRef} places={places ?? []} onSelect={flyTo} />
        </div>
        <div className={`pointer-events-auto ml-auto ${panelOpen ? 'md:invisible' : ''}`}>
          <LanguageSwitch />
        </div>
      </header>

      {/* Pastki menyu: har bir tugma yozuvi bilan */}
      <nav
        aria-label={t.menu}
        className={`glass-strong absolute inset-x-1.5 bottom-1.5 z-20 flex justify-around gap-0.5 rounded-2xl px-1 py-1.5 min-[400px]:inset-x-2 min-[400px]:bottom-2 min-[400px]:gap-1 min-[400px]:px-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))] transition-opacity md:inset-x-auto md:bottom-3 md:left-3 md:justify-start md:gap-1.5 ${panelOpen && !isDesktop ? 'pointer-events-none opacity-0' : ''}`}
      >
        <DockBtn compact={panelOpen} icon="filter" label={t.dock.filters} title={t.filters} active={sheet === 'filters'} badge={filterCount || undefined} onClick={() => setSheet(sheet === 'filters' ? null : 'filters')} />
        <DockBtn compact={panelOpen} icon="wallet" label={t.dock.budget} title={t.budgetTitle} active={sheet === 'budget' || !!budgetIds} onClick={() => setSheet(sheet === 'budget' ? null : 'budget')} accent />
        <DockBtn compact={panelOpen} icon="dice" label={t.dock.random} title={t.randomTrip} onClick={randomTrip} accent />
        <DockBtn compact={panelOpen} icon="hourglass" label={t.dock.history} title={t.historyShort} active={sheet === 'history' || !!filters.years || !!activeJourney} onClick={() => setSheet(sheet === 'history' ? null : 'history')} />
        <DockBtn compact={panelOpen} icon="route" label={t.dock.route} title={t.myRoute} active={sheet === 'route' || touring} badge={route.length || undefined} onClick={() => setSheet(sheet === 'route' ? null : 'route')} />
        <DockBtn compact={panelOpen} icon="ticket" label={t.dock.passport} title={t.passportTitle} active={sheet === 'passport'} badge={visited.length || undefined} onClick={() => setSheet(sheet === 'passport' ? null : 'passport')} />
        <DockBtn compact={panelOpen} icon="globe" label={t.dock.settings} title={t.settingsShort} active={sheet === 'settings'} onClick={() => setSheet(sheet === 'settings' ? null : 'settings')} />
      </nav>

      <AnimatePresence>
        {sheet && (
          <motion.section
            key={sheet}
            aria-label={sheetTitle}
            className="glass-strong scroll-thin absolute bottom-[84px] left-2 right-2 z-30 max-h-[calc(100dvh-170px)] overflow-y-auto rounded-3xl p-4 shadow-2xl md:left-3 md:right-auto md:w-[380px]"
            initial={{ opacity: 0, y: 16, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 16, scale: 0.98 }}
            transition={{ duration: animations ? 0.2 : 0 }}
          >
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-display text-base">{sheetTitle}</h2>
              <button type="button" onClick={() => setSheet(null)} aria-label={t.close} className="grid h-8 w-8 place-items-center rounded-full hover:bg-white/10">
                <Icon name="close" size={16} />
              </button>
            </div>
            {sheet === 'filters' && places && <Filters places={places} value={filters} onChange={setFilters} resultCount={filtered.length} />}
            {sheet === 'budget' && places && (
              <>
                <BudgetFinder
                  places={places}
                  home={home}
                  onPick={(p, preset) => flyTo(p, { tab: 'trip', preset })}
                  onShowOnGlobe={(ids) => {
                    setBudgetIds(ids);
                    setSheet(null);
                    globe.current?.pointOfView({ ...SAMARKAND, altitude: 2.6 }, animations ? 1200 : 0);
                  }}
                />
                {usdRate.rate > 0 && (
                  <p className="mt-3 text-[11px] text-white/45">
                    {(usdRate.date ? t.rateLive.replace('{date}', usdRate.date) : t.rateFallback).replace('{rate}', usdRate.rate.toLocaleString('ru-RU', { maximumFractionDigits: 2 }))}
                  </p>
                )}
              </>
            )}
            {sheet === 'history' && places && (
              <HistoryPanel
                places={places}
                journeys={JOURNEYS}
                years={filters.years}
                onYears={(years) => setFilters((f) => ({ ...f, years }))}
                activeJourney={activeJourney}
                onShowJourney={showJourney}
                onFlyJourney={(j) => {
                  setActiveJourney(j.id);
                  startTour(journeyStops(j));
                }}
                onAddJourneyToRoute={(j) => {
                  setRouteIds((r) => [...r, ...j.stops.filter((id) => !r.includes(id))]);
                  showToast(t.journeyAdded);
                }}
              />
            )}
            {sheet === 'history' && speechSupported() && <GuideToggle on={guide} onChange={setGuide} label={t.guideMode} hint={t.guideHint} />}
            {sheet === 'route' && (
              <RoutePanel
                route={route}
                touring={touring}
                onFly={() => startTour(route)}
                onStop={stopTour}
                onClear={() => setRouteIds([])}
                onRemove={(id) => setRouteIds((r) => r.filter((x) => x !== id))}
                onMove={moveInRoute}
                onSelect={(p) => flyTo(p)}
              />
            )}
            {sheet === 'route' && route.length > 0 && speechSupported() && <GuideToggle on={guide} onChange={setGuide} label={t.guideMode} hint={t.guideHint} />}
            {sheet === 'settings' && (
              <>
                <ViewMenu
                  value={view}
                  onChange={setView}
                  animations={animations}
                  reducedMotionSystem={reducedMotionSystem}
                  onToggleAnimations={() => {
                    setAnimPref(!animPref);
                    showToast(animPref ? t.animationOff : t.animationOn);
                  }}
                />
                <div className="my-4 border-t border-white/10" />
                {pwa.mode !== 'none' && (
                  <button
                    type="button"
                    onClick={() => {
                      setSheet(null);
                      setInstallOpen(true);
                    }}
                    className="mb-4 flex w-full items-center gap-3 rounded-2xl border border-gold/40 bg-gradient-to-r from-gold/20 to-lojuvard/30 p-3 text-left transition hover:border-gold/70"
                  >
                    <LogoMark size={36} className="shrink-0" />
                    <span className="flex-1 font-semibold text-white">{t.installApp}</span>
                    <Icon name="chevronRight" className="text-gold-light" />
                  </button>
                )}
                <HelpPanel />
              </>
            )}
            {sheet === 'passport' && places && (
              <PassportPanel
                places={places}
                journeys={JOURNEYS}
                visited={visited}
                home={home}
                quizBest={quizBest}
                onPlay={() => {
                  setSheet(null);
                  setQuizOpen(true);
                }}
                onSelect={(p) => flyTo(p)}
                onClear={() => setVisited([])}
              />
            )}
          </motion.section>
        )}
      </AnimatePresence>

      {/* Masshtab tugmalari */}
      <div className={`absolute bottom-24 right-3 z-20 hidden flex-col gap-2 md:flex ${panelOpen ? 'md:hidden' : ''}`}>
        <button type="button" aria-label="Zoom +" onClick={() => globe.current?.zoomBy(0.7)} className="glass grid h-11 w-11 place-items-center rounded-full hover:bg-white/10">
          <Icon name="plus" />
        </button>
        <button type="button" aria-label="Zoom −" onClick={() => globe.current?.zoomBy(1.4)} className="glass grid h-11 w-11 place-items-center rounded-full hover:bg-white/10">
          <Icon name="minus" />
        </button>
      </div>

      {/* Yuqoridagi holat belgilari: byudjet, davr, tarixiy marshrut, sayohatni to'xtatish */}
      {!flight && (touring || (!panelOpen && (budgetIds || filters.years || activeJourneyObj))) && (
        <div className="pointer-events-none absolute left-1/2 top-[120px] z-20 flex -translate-x-1/2 flex-col items-center gap-2 md:top-20">
          {touring && (
            <button type="button" onClick={stopTour} className="glass-strong pointer-events-auto flex items-center gap-2 rounded-full px-4 py-2 text-sm">
              <Icon name="stop" size={14} filled className="text-red-400" /> {t.stopTour}
            </button>
          )}
          {budgetIds && !panelOpen && (
            <Chip icon="wallet" label={t.budgetGlobeChip.replace('{n}', String(budgetIds.length))} action={t.budgetShort} onAction={() => setSheet('budget')} onClear={() => setBudgetIds(null)} clearLabel={t.budgetShowAll} />
          )}
          {filters.years && !panelOpen && (
            <Chip
              icon="hourglass"
              label={t.timelineChip.replace('{range}', formatYears(filters.years, lang))}
              action={t.historyShort}
              onAction={() => setSheet('history')}
              onClear={() => setFilters({ ...filters, years: null })}
              clearLabel={t.timelineClear}
            />
          )}
          {activeJourneyObj && !touring && !panelOpen && (
            <Chip icon="route" color={activeJourneyObj.color} label={tr(activeJourneyObj.name)} action={t.historyShort} onAction={() => setSheet('history')} onClear={() => setActiveJourney(null)} clearLabel={t.journeyHide} />
          )}
        </div>
      )}

      {quizOpen && places && (
        <Quiz
          places={places}
          best={quizBest}
          reducedMotion={!animations}
          onFinish={(score) => score > quizBest && setQuizBest(score)}
          onClose={() => setQuizOpen(false)}
          onFlyTo={(p) => {
            setQuizOpen(false);
            flyTo(p);
          }}
        />
      )}

      <FlightHud target={flight?.target ?? null} from={flight?.from ?? ''} progress={flightProgress} />
      <Intro show={showIntro} onSkip={() => { setShowIntro(false); setIntroSeen(true); }} />
      <Toast message={toast} />
      <InstallPrompt open={installOpen && !(panelOpen && !isDesktop) && !flight} mode={pwa.mode} reducedMotion={!animations} onInstall={runInstall} onClose={dismissInstall} />

      <AnimatePresence>
        {panelOpen && selected && places && (
          <PlacePanel
            key={selected.id + panelTab}
            place={selected}
            tripPreset={tripPreset}
            allPlaces={places}
            home={home}
            initialTab={panelTab}
            isFavorite={favorites.includes(selected.id)}
            inRoute={routeIds.includes(selected.id)}
            reducedMotion={!animations}
            onToggleFavorite={() => toggleFavorite(selected.id)}
            onToggleRoute={() => toggleRoute(selected.id)}
            isVisited={visited.includes(selected.id)}
            onToggleVisited={() => toggleVisited(selected.id)}
            onClose={closePanel}
            onFlyTo={(p) => flyTo(p)}
            onToast={showToast}
          />
        )}
      </AnimatePresence>

      {/* Yuklanish ekrani */}
      <AnimatePresence>
        {(!places || !ready) && (
          <motion.div className="absolute inset-0 z-50 grid place-items-center bg-night-950" exit={{ opacity: 0, transition: { duration: 0.6 } }} role="status" aria-live="polite">
            <div className="flex flex-col items-center gap-4">
              <div className="relative grid place-items-center">
                <div className="loader absolute h-[92px] w-[92px]" aria-hidden="true" />
                <LogoMark size={64} />
              </div>
              <p className="font-display text-xl"><span className="text-white">Fly</span><span className="text-gradient">Tale</span></p>
              <p className="text-sm text-white/60">{t.loading}</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function DockBtn({ icon, label, title, onClick, active, badge, accent, compact }: { icon: IconName; label: string; title?: string; onClick: () => void; active?: boolean; badge?: number; accent?: boolean; compact?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      aria-label={title ?? label}
      title={title ?? label}
      className={`relative flex min-w-0 flex-1 flex-col items-center gap-0.5 rounded-xl px-0 py-1.5 text-[10px] font-semibold tracking-tight transition hover:bg-white/10 min-[400px]:gap-1 min-[400px]:text-[10.5px] min-[400px]:tracking-normal md:flex-none md:flex-row md:gap-2 md:px-3.5 md:py-2.5 md:text-sm ${active ? 'bg-white/10 text-turquoise' : accent ? 'text-gold-light' : 'text-white/85'}`}
    >
      <Icon name={icon} size={20} className="shrink-0" />
      <span className={`max-w-full overflow-hidden whitespace-nowrap ${compact ? 'md:sr-only' : ''}`}>{label}</span>
      {badge !== undefined && (
        <span className="absolute right-1 top-0 grid h-5 min-w-5 place-items-center rounded-full bg-gold px-1 text-[11px] font-bold text-night-900 md:-right-1 md:-top-1.5">{badge}</span>
      )}
    </button>
  );
}

function Chip({ icon, label, action, onAction, onClear, clearLabel, color }: { icon: IconName; label: string; action: string; onAction: () => void; onClear: () => void; clearLabel: string; color?: string }) {
  return (
    <div className="glass-strong pointer-events-auto flex max-w-[calc(100vw-24px)] items-center gap-2 rounded-full py-1.5 pl-4 pr-1.5 text-sm">
      <Icon name={icon} size={14} className="shrink-0 text-gold-light" style={color ? { color } : undefined} />
      <span className="truncate">{label}</span>
      <button type="button" onClick={onAction} className="shrink-0 rounded-full px-2 py-1 text-xs font-semibold text-turquoise hover:bg-white/10">
        {action}
      </button>
      <button type="button" onClick={onClear} aria-label={clearLabel} title={clearLabel} className="grid h-7 w-7 shrink-0 place-items-center rounded-full hover:bg-white/10">
        <Icon name="close" size={14} />
      </button>
    </div>
  );
}

function GuideToggle({ on, onChange, label, hint }: { on: boolean; onChange: (v: boolean) => void; label: string; hint: string }) {
  return (
    <label className="mt-4 flex cursor-pointer items-start gap-3 rounded-2xl bg-white/[0.05] p-3">
      <input type="checkbox" checked={on} onChange={(e) => onChange(e.target.checked)} className="mt-0.5 h-4 w-4 shrink-0 accent-[#1fb5c4]" />
      <span>
        <span className="flex items-center gap-1.5 text-sm font-semibold text-white">
          <Icon name="speaker" size={14} /> {label}
        </span>
        <span className="block text-xs text-white/60">{hint}</span>
      </span>
    </label>
  );
}
