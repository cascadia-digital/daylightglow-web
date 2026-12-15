// Michael's other apps, for the "More apps" row in the footer.
// The list lives on mikelaroy.ca (https://mikelaroy.ca/apps.json) and is read once, when the
// site builds. If that fetch fails or times out, the checked-in copy in
// src/data/apps.fallback.json is used instead, so a build never breaks.
// To try another copy of the list, set APPS_JSON_URL when building.
// The same file is in stepglow.app, daylightglow.app, stillread.app and framegrab.app.
import fallback from '../data/apps.fallback.json';

export type Platform = 'Mac' | 'iPhone';

export interface App {
    name: string;
    slug: string;
    platform: Platform;
    url: string;
    tagline: string;
    description: string;
    /** A square PNG with its own transparent margin, so Mac and iPhone icons line up. */
    icon: string;
}

export interface AppGroup {
    platform: Platform;
    label: string;
    apps: App[];
}

const DEFAULT_URL = 'https://mikelaroy.ca/apps.json';
const TIMEOUT_MS = 4000;
const labels: Record<Platform, string> = { Mac: 'For Mac', iPhone: 'For iPhone' };

function clean(data: unknown): App[] {
    const list = (data as { apps?: unknown })?.apps;
    if (!Array.isArray(list)) return [];
    return list.filter((app): app is App =>
        !!app &&
        ['name', 'slug', 'url', 'tagline', 'icon'].every((key) => typeof app[key] === 'string' && app[key]) &&
        (app.platform === 'Mac' || app.platform === 'iPhone'),
    ).map((app) => ({ ...app, description: app.description || app.tagline }));
}

let loaded: Promise<App[]> | undefined;

/** Every app on the list, fetched once per build. */
export function allApps(): Promise<App[]> {
    loaded ??= (async () => {
        const url = globalThis.process?.env?.APPS_JSON_URL || DEFAULT_URL;
        try {
            const response = await fetch(url, { signal: AbortSignal.timeout(TIMEOUT_MS) });
            if (!response.ok) throw new Error(`HTTP ${response.status}`);
            const apps = clean(await response.json());
            if (!apps.length) throw new Error('no apps in the list');
            return apps;
        } catch (error) {
            console.warn(`[apps] Couldn't read ${url} (${(error as Error).message}). Using src/data/apps.fallback.json.`);
            return clean(fallback);
        }
    })();
    return loaded;
}

/** The other apps, leaving out this site's own. */
export async function otherApps(self: string): Promise<App[]> {
    return (await allApps()).filter((app) => app.slug !== self);
}

/** The other apps grouped by platform, with this site's own platform first. */
export async function moreApps(self: string): Promise<AppGroup[]> {
    const all = await allApps();
    const own = all.find((app) => app.slug === self)?.platform ?? 'Mac';
    const others = all.filter((app) => app.slug !== self);
    const order: Platform[] = own === 'iPhone' ? ['iPhone', 'Mac'] : ['Mac', 'iPhone'];
    return order
        .map((platform) => ({ platform, label: labels[platform], apps: others.filter((app) => app.platform === platform) }))
        .filter((group) => group.apps.length);
}
