import {worldLocationsFor,worldDistrictsFor,worldChoicesFor,worldRoutesFor,internationalWorlds,worldLocale,worldCity} from './continuum-world-international-data.mjs';
import {worldRailRoutes} from './continuum-world-transit.mjs';
import {worldMissionsFor} from './continuum-world-missions.mjs';
import {worldStockFor,worldEventsFor,experienceView} from './continuum-world-experience.mjs';
import {worldRailAnnouncements} from './continuum-world-announcements.mjs';
import {internationalAnnouncements} from './continuum-world-international-experience.mjs';
const cache=new Map();
export function worldCatalog(language='ja'){
 if(!['ja','en','es','pt'].includes(language))throw Error('Unsupported World language');
 if(!cache.has(language))cache.set(language,{language,international:language!=='ja',definition:internationalWorlds[language],locations:worldLocationsFor(language),districts:worldDistrictsFor(language),choices:worldChoicesFor(language),routes:worldRoutesFor(language,worldRailRoutes),missions:worldMissionsFor(language),stock:worldStockFor(language),events:worldEventsFor(language),announcements:internationalAnnouncements[language]||worldRailAnnouncements,experience:value=>experienceView(value,language),locale:scene=>worldLocale(language,scene),city:scene=>worldCity(language,scene)});
 return cache.get(language);
}
