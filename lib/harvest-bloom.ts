import { flowerCornerProfiles, type FlowerCornerProfile } from './flower-corner-library.ts';
import { flowerCornerArt } from './flower-corner-art.ts';
import { libraryDesignPlants, type DesignPlant } from './layout-plant-catalog.ts';
import { getVaultBotanicalArt } from './vault-botanical-art.ts';

export type PlantTimingCategory = 'Vegetables' | 'Flowers' | 'Herbs' | 'Other';
export type PlantTimingMethod = 'Direct Sow' | 'Start Indoors';
type Art = Pick<DesignPlant, 'src' | 'sprite'>;
export type PlantTiming = {
  id: string;
  category: PlantTimingCategory;
  name: string;
  event: string;
  start: string;
  duration: string;
  art?: Art;
  aliases?: string[];
  href?: string;
  details?: string;
  source?: { title: string; url: string };
};

const mn = { title: 'University of Minnesota Extension', url: 'https://extension.umn.edu/agriculture/specialty-crops/vegetable-farming/crop-and-field-planning-tools-for-vegetable-farmers#crop-specifics' };
const il = { title: 'Illinois Extension', url: 'https://extension.illinois.edu/blogs/good-growing/2019-09-17-how-grow-garlic' };
const botanical = (slug: string) => ({ title: 'Botanical Interests seed directions', url: 'https://www.botanicalinterests.com/products/' + slug });
const sow = 'From sowing outdoors', transplant = 'From transplanting outdoors';
const unknown = 'Varies by variety';
const catalogArt = new Map(libraryDesignPlants.map(p => [p.libraryId, p]));
function vaultArt(name: string, variety = ''): Art | undefined {
  const a = getVaultBotanicalArt(name, variety);
  return a ? { src: a.src, sprite: { column: a.column, row: a.row, columns: a.columns } } : undefined;
}
function crop(id: string, name: string, duration: string, start: string, artId = id, source = mn, aliases: string[] = []): PlantTiming {
  return { id, name, category: id === 'basil' ? 'Herbs' : ['watermelon','day-neutral-strawberry'].includes(id) ? 'Other' : 'Vegetables', event: 'First harvest', duration, start, source, aliases, art: catalogArt.get(artId) };
}
const crops: PlantTiming[] = [
  { ...crop('amish-paste', 'Amish Paste tomato', '80–85 days', transplant, 'tomato', botanical('amish-paste-pole-tomato-seeds'), ['tomato amish paste', 'amish paste pole tomato']), art: vaultArt('Tomato','Amish Paste') || catalogArt.get('tomato') },
  crop('full-size-carrots', 'Full-size carrots', '55–75 days', sow, 'carrot', mn, ['carrot','carrots']),
  crop('bush-beans', 'Bush green beans', '50–55 days', sow, 'bean', mn, ['bush bean','bush beans','bush snap bean','bush snap beans']),
  crop('pole-beans', 'Pole green beans', '50–55 days', sow, 'bean', mn, ['pole bean','pole beans','pole green bean']),
  crop('roma', 'Roma tomato', '65–85 days', transplant, 'tomato', mn, ['tomato roma','roma tomatoes']),
  crop('tomato', 'Slicing tomato', '65–85 days', transplant, 'tomato', mn, ['tomato','tomatoes','slicer tomato']),
  crop('cherry-tomato', 'Cherry tomato', '50–70 days', transplant, 'tomato', mn, ['tomato cherry','cherry tomatoes']),
  crop('bell-pepper', 'Sweet bell pepper', '50–70 days', transplant, 'bell-pepper', mn, ['bell pepper','green bell pepper','sweet pepper']),
  crop('habanero-pepper', 'Habanero pepper', '80–100 days', transplant, 'habanero-pepper',
    {title:"Johnny’s Selected Seeds · Habanero harvest timing",url:'https://www.johnnyseeds.com/vegetables/peppers/hot-peppers/habanero-organic-habanero-pepper-seed-598G.53.html'},
    ['habanero','hot pepper habanero','habanero hot pepper']),
  {...crop('serrano-pepper', 'Serrano pepper', '62–82 days', transplant, 'serrano-pepper',
    {title:"Johnny’s Selected Seeds · Santo Domingo Serrano reference",url:'https://www.johnnyseeds.com/vegetables/peppers/hot-peppers/santo-domingo-f1-serrano-pepper-seed-4337.html'},
    ['serrano','hot pepper serrano','serrano hot pepper','santo domingo serrano']),
    details:'Reference range for green to red Santo Domingo serranos. Timing varies by cultivar and conditions.'},
  crop('okra-clemson-spineless', 'Clemson Spineless okra', 'About 55 days', sow, 'okra',
    {title:'University of Arkansas Extension · Okra variety trial',url:'https://www.uaex.uada.edu/farm-ranch/crops-commercial-horticulture/horticulture/ar-fruit-veg-nut-update-blog/posts/okra_demo_2025.aspx'},
    ['okra clemson spineless','clemson spineless']),
  crop('garlic', 'Garlic', 'Next summer', 'From planting cloves in fall', 'garlic', il, ['hardneck garlic','music garlic']),
  crop('cucumber', 'Slicing cucumber', '40–60 days', transplant, 'cucumber', mn, ['cucumber','cucumbers']),
  crop('broccoli','Broccoli','55–65 days',transplant),
  crop('cabbage','Cabbage','50–100 days',transplant),
  crop('cauliflower','Cauliflower','75–80 days',transplant),
  crop('collards','Collard greens','75–80 days',transplant,'collards',mn,['collards']),
  crop('eggplant','Eggplant','50–70 days',transplant),
  crop('kale','Kale','40–50 days',transplant),
  crop('onion','Bulb onion','About 90 days',transplant,'onion',mn,['onion','onions','bulb onions']),
  crop('zucchini','Zucchini & summer squash','50–55 days',transplant,'zucchini',mn,['zucchini','summer squash']),
  crop('tomatillo','Tomatillo','50–70 days',transplant),
  crop('watermelon','Watermelon','85–90 days',transplant),
  crop('winter-squash','Winter squash','75–80 days',transplant),
  crop('arugula','Arugula','25–45 days',sow),
  crop('beet','Beets','50–55 days',sow,'beet',mn,['beet','beetroot']),
  crop('peas','Snap peas','50–65 days',sow,'pea',mn,['snap pea','sugar snap pea','sugar snap peas','pea','peas']),
  crop('potato','Potatoes','50–100 days','From planting seed potatoes','potato',mn,['potato']),
  crop('lettuce','Leaf lettuce','40–60 days',sow,'lettuce',{title:'University of Minnesota Extension',url:'https://extension.umn.edu/garden-and-home/yard-and-garden/gardening-in-minnesota/planting-vegetables-in-midsummer-for-fall-harvest'},['lettuce']),
  crop('radish','Spring radishes','3–5 weeks',sow,'radish',{title:'University of Minnesota Extension',url:'https://extension.umn.edu/garden-and-home/yard-and-garden/gardening-in-minnesota/growing-radishes'},['radish','radishes','spring radish']),
  crop('basil','Sweet basil','6–8 leaves','When the plant is established','basil',{title:'Utah State University Extension',url:'https://extension.usu.edu/yardandgarden/research/basil-in-the-garden'},['basil']),
  crop('day-neutral-strawberry','Day-neutral strawberries','About 65 days',transplant,'strawberry',mn,['day neutral strawberries']),
];

const daisy: PlantTiming = {
  id:'alaska-shasta-daisy', category:'Flowers', name:'Alaska Shasta daisy', event:'Bloom season', duration:'Summer',
  start:'First-year bloom isn’t guaranteed', aliases:['shasta daisy alaska','shasta daisy','shasta daisies'], source: botanical('alaska-shasta-daisy-seeds'),
};
type Label = [event: string, start: string, duration: string];
const spring: Label = ['Bloom season','On established plants','Spring'];
const summer: Label = ['Bloom season','On established plants','Summer'];
const flowerTiming: Record<string, Label> = {
  zinnias:['First bloom',sow,'8–12 weeks'],
  alyssum:['First bloom','From sowing','6–8 weeks'],
  lisianthus:['First bloom','From seed','About 5 months'],
  cosmos:['Bloom season','Timing varies by cultivar','Summer to fall'],
  calendula:['Bloom conditions','Best in mild temperatures','Cool weather'],
  rudbeckia:['First bloom','Depends on the seed selection','May bloom year one'],
  feverfew:['Bloom season','Timing varies by climate','Early summer onward'],
  yarrow:summer, 'china-asters':['Bloom season','Timing varies by cultivar','Summer to fall'],
  'perennial-asters':['Bloom season','On established plants','Late summer to fall'],
  'japanese-anemone':['Bloom season','On established plants','Late summer to fall'],
  astilbe:summer, tulips:spring, daffodils:['Bloom season','From flowering-size bulbs planted in fall','Next spring'],
  'ornamental-alliums':['Bloom season','On established bulbs','Late spring to summer'],
  'japanese-painted-fern':['Foliage only','Watch for new fronds','Does not flower'],
  'autumn-fern':['Foliage only','Watch for new fronds','Does not flower'],
  brunnera:spring, pulmonaria:spring, tiarella:spring,
  ligularia:['Bloom season','On established plants','Summer to early fall'],
  'bleeding-heart':['First bloom','From undisturbed seedlings','About 2–3 years'],
  hellebores:['Flowering size','From seed','About 4–5 years'],
  coleus:['Foliage display','Grown for leaf color','No bloom target'],
  pansies:['Bloom conditions','Bedding varieties favor mild temperatures','Cool weather'],
  violas:['Bloom conditions','Varies by species and variety','Cool weather'],
};
function timingFromFlower(p: FlowerCornerProfile): PlantTiming {
  const [event,start,duration] = flowerTiming[p.id] || [p.kind === 'foliage' ? 'Seasonal interest' : 'First bloom', 'See growing notes for this plant', unknown];
  const matchingArt = catalogArt.get(p.id);
  return {
    id:p.id, category:'Flowers', name:p.id === 'zinnias' ? 'Zinnia' : p.name, event, start, duration,
    aliases:[p.name,p.botanical,p.artName || '',...(p.id === 'zinnias' ? ['compact zinnia'] : p.id === 'nasturtium' ? ['bush nasturtium'] : [])],
    source:p.id === 'zinnias' ? {title:'Clemson Extension',url:'https://hgic.clemson.edu/factsheet/how-to-grow-zinnias-the-best-varieties-care-tips/'} : undefined,
    art:matchingArt?.src ? matchingArt : flowerCornerArt[p.id] || vaultArt(p.artName || p.name,p.artVariety),
    href:'/flower-corner/' + p.id, details:p.sowToBloom,
  };
}
const flowers = flowerCornerProfiles.map(timingFromFlower);
const flowerById = new Map(flowers.map(p=>[p.id,p]));
export function timingForFlower(id: string) { return flowerById.get(id); }
const extras: PlantTiming[] = [
  {id:'pepper',category:'Vegetables',name:'Peppers',event:'First harvest',start:'Check the pepper type and variety',duration:unknown,aliases:['pepper'],art:catalogArt.get('bell-pepper')},
  daisy,
  {id:'french-marigold',category:'Flowers',name:'French marigold',event:'First bloom',start:'From sowing; check the variety’s packet',duration:'About 6–8 weeks',art:vaultArt('French Marigold'),source:{title:'University of Vermont Extension',url:'https://www.uvm.edu/~entlab/Greenhouse%20IPM/Workshops/2020/DIY%20Guardian%20Plants%20Instructions%20UVM.pdf'}},
  {id:'cape-marigold',category:'Flowers',name:'Cape Marigold African daisy',event:'Bloom conditions',start:'No fixed day count from sowing',duration:'Best in mild weather',aliases:['african daisy cape marigold','cape marigold'],source:botanical('cape-marigold-african-daisy-seeds')},
  {id:'kilimanjaro',category:'Flowers',name:'Kilimanjaro White African marigold',event:'Bloom season',start:'No fixed day count from sowing',duration:'Summer to frost',aliases:['african marigold kilimanjaro white','kilimanjaro white'],source:botanical('kilimanjaro-white-african-marigold')},
  {id:'garden-party-blend',category:'Flowers',name:'Garden Party Blend petunia',event:'Bloom season',start:'No fixed day count from sowing',duration:'Spring to frost',aliases:['petunia garden party blend'],source:botanical('garden-party-blend-petunia-seeds')},
  {id:'incredible-swirl',category:'Flowers',name:'Incredible! Swirl coreopsis',event:'Bloom season',start:'No fixed day count from sowing',duration:'Summer to frost',aliases:['coreopsis incredible swirl'],source:botanical('incredible-swirl-coreopsis-seeds')},
  {id:'miss-jekyll',category:'Flowers',name:'Miss Jekyll Blend love-in-a-mist',event:'Bloom season',start:'No fixed day count from sowing',duration:'Spring',aliases:['love-in-a-mist miss jekyll blend','love in a mist'],source:botanical('miss-jekyll-blend-love-in-a-mist-seeds'),art:flowers.find(p=>p.id==='nigella')?.art},
  {id:'german-chamomile',category:'Herbs',name:'German chamomile',event:'First flower harvest',start:'Pick after flowers open',duration:unknown,aliases:['chamomile german','chamomile'],source:botanical('german-chamomile-seeds')},
];
export const normalizePlantTimingName = (text: string) => text.normalize('NFKD').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const names = (r: PlantTiming) => [r.name,...r.aliases || []].map(normalizePlantTimingName);
const known = [...crops,...flowers,...extras];
const knownNames = new Set(known.flatMap(names));
const fallback = libraryDesignPlants.filter(p => !known.some(x=> x.id === p.libraryId) && !knownNames.has(normalizePlantTimingName(p.name))).map(p => ({
  id:'catalog-' + p.id, category:p.group, name:p.name, event:p.group==='Vegetables' ? 'First harvest' : 'First bloom',
  start:'Check the specific variety’s label', duration:unknown, art:p,
} satisfies PlantTiming));
const featured = ['amish-paste','zinnias','bush-beans','full-size-carrots','alaska-shasta-daisy'];
const rank = (id: string) => featured.includes(id) ? featured.indexOf(id) : featured.length;
// Only link artwork reviewed against the plant name and, for named flowers,
// the packet's bloom form and color. Blend images are representative.
const matureArtById = new Map<string, Art | undefined>([
  ['kilimanjaro', vaultArt('White marigold')],
  ['garden-party-blend', vaultArt('Dwarf Petunia')],
  ['cape-marigold', vaultArt('African Daisy')],
  ['watermelon', vaultArt('Watermelon')],
  ['arugula', vaultArt('Arugula')],
  ['cabbage', vaultArt('Cabbage', 'Green')],
  ['basil', vaultArt('Basil')],
  ['catalog-corn', vaultArt('Corn')],
  ['day-neutral-strawberry', vaultArt('Strawberry')],
]);
export const plantTimingRows: PlantTiming[] = [...known,...fallback].map(r => {
  const art = matureArtById.get(r.id);
  return art ? {...r,art} : r;
}).sort((a,b)=>rank(a.id)-rank(b.id) || a.name.localeCompare(b.name));
const exactTiming = new Map(plantTimingRows.flatMap(r=>names(r).filter(Boolean).map(n=>[n,r] as const)));
// Methods describe how the plant can be started; they do not change the
// event that the displayed duration is counted from. Review alongside the
// linked crop guidance, Flower Corner profiles, or named seed packet.
const bothMethods = new Set([
  'zinnias', 'alyssum', 'cosmos', 'marigolds', 'snapdragons', 'calendula', 'sunflowers', 'rudbeckia',
  'strawflower', 'gomphrena', 'celosia', 'amaranth', 'nigella', 'scabiosa', 'ammi-majus', 'bupleurum',
  'orlaya', 'bells-of-ireland', 'larkspur', 'bachelors-buttons', 'sweet-peas', 'nasturtium',
  'rudbeckia-sahara', 'china-asters', 'coleus', 'cucumber', 'zucchini', 'winter-squash', 'watermelon',
  'lettuce', 'basil', 'french-marigold', 'cape-marigold', 'kilimanjaro', 'incredible-swirl',
  'alaska-shasta-daisy', 'german-chamomile',
]);
const indoorStarts = new Set([
  'amish-paste', 'roma', 'tomato', 'cherry-tomato', 'pepper', 'bell-pepper', 'tomatillo',
  'broccoli', 'cabbage', 'cauliflower', 'collards', 'eggplant', 'kale', 'onion',
  'habanero-pepper', 'catalog-scotch-bonnet-pepper', 'serrano-pepper',
  'dahlias', 'lisianthus', 'statice', 'chantilly-snapdragons', 'pansies', 'garden-party-blend',
]);
const directStarts = new Set(['miss-jekyll', 'catalog-corn', 'catalog-spinach', 'catalog-swiss-chard', 'catalog-okra']);
export function matchesMethod(row: PlantTiming, method: PlantTimingMethod) {
  return bothMethods.has(row.id) || (method === 'Direct Sow'
    ? row.start === sow || directStarts.has(row.id)
    : indoorStarts.has(row.id));
}
export function timingSearch(query: string, {category, method}: {category?: PlantTimingCategory; method?: PlantTimingMethod} = {}) {
  const terms = normalizePlantTimingName(query).split(' ').filter(Boolean);
  return plantTimingRows.filter(r =>
    (!category || category === r.category) && (!method || matchesMethod(r, method)) &&
    terms.every(t=>names(r).join(' ').includes(t)));
}

const dateLabels: Record<string, string> = {
  [sow]: 'Outdoor sowing date',
  [transplant]: 'Outdoor transplant date',
  'From sowing': 'Sowing date',
  'From seed': 'Sowing date',
  'From sowing; check the variety’s packet': 'Sowing date',
  'From planting seed potatoes': 'Seed potato planting date',
};
export function timingDateInput(row: PlantTiming) {
  const label = dateLabels[row.start];
  const duration = row.duration.match(/^(?:About )?(\d+)(?:–(\d+))? (days?|weeks?|months?)$/i);
  if (!label || !duration) return;
  const low = Number(duration[1]);
  const high = Number(duration[2] ?? duration[1]);
  const unit = duration[3].toLowerCase();
  return {label, low, high, unit};
}
const dateFormat = new Intl.DateTimeFormat('en-US', {
  month:'short', day:'numeric', year:'numeric', timeZone:'UTC',
});
export function timingDateWindow(row: PlantTiming, date: string) {
  const timing = timingDateInput(row);
  if (!timing || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return;
  const start = new Date(date + 'T00:00:00Z');
  if (!Number.isFinite(start.getTime()) || start.toISOString().slice(0,10) !== date) return;
  function add(amount: number, unit: string) {
    const result = new Date(start);
    if (unit.startsWith('month')) {
      const day = result.getUTCDate();
      // Clamp end-of-month dates rather than letting excess days overflow.
      result.setUTCMonth(result.getUTCMonth() + amount + 1, 0);
      result.setUTCDate(Math.min(day, result.getUTCDate()));
    } else {
      result.setUTCDate(result.getUTCDate() + amount * (unit.startsWith('week') ? 7 : 1));
    }
    return result;
  }
  return { start, first:add(timing.low,timing.unit), last:add(timing.high,timing.unit) };
}
export function timingDateEstimate(row: PlantTiming, date: string) {
  const window = timingDateWindow(row, date);
  if (!window) return;
  const first = dateFormat.format(window.first);
  return +window.first === +window.last ? first : first + ' – ' + dateFormat.format(window.last);
}
export function timingForSavedPlant(plant: {name:string; variety:string; category:string}): Pick<PlantTiming,'event'|'start'|'duration'> {
  const {name,variety,category} = plant;
  const exact = variety && (exactTiming.get(normalizePlantTimingName(name+' '+variety)) || exactTiming.get(normalizePlantTimingName(variety+' '+name)));
  if (exact) return exact;
  const general = exactTiming.get(normalizePlantTimingName(name));
  if (general) return variety && general.duration !== unknown
    ? {...general,start:general.start+' · typical for this plant type'} : general;
  return {event:category==='Flower' ? 'First bloom' : /Vegetable|Herb|Fruit/.test(category) ? 'First harvest' : 'Growing timing', duration:'No verified estimate', start:'Check the seed packet or plant label'};
}
