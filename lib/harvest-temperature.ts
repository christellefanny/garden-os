type PlantTemperatureNote = {label:string; source:string; url:string};

const tomato:PlantTemperatureNote = {
  label:'Plant out: nights 50°F or warmer',
  source:'University of Maryland Extension planting guide',
  url:'https://www.extension.umd.edu/resource/planting-vegetable-transplants',
};
const pepper:PlantTemperatureNote = {
  label:'Plant out: nights above 55°F',
  source:'Washington State University Extension planting guide',
  url:'https://s3.wp.wsu.edu/uploads/sites/2079/2014/02/TenderVegetables.pdf',
};

// Practical planting guidance, not a lethal-temperature threshold. Soil
// requirements for direct sowing must not be presented as night air readings.
const notes = new Map<string, PlantTemperatureNote>([
  ['amish-paste',{
    label:'Plant out: nights 45°F or warmer',
    source:'Botanical Interests Amish Paste seed directions',
    url:'https://www.botanicalinterests.com/products/amish-paste-pole-tomato-seeds',
  }],
  ['tomato',tomato],['roma',tomato],['cherry-tomato',tomato],
  ['pepper',pepper],['bell-pepper',pepper],
  ['catalog-habanero-pepper',pepper],['catalog-scotch-bonnet-pepper',pepper],['catalog-serrano-pepper',pepper],
  ['eggplant',{
    label:'Plant out: nights above 50°F',
    source:'University of Minnesota Extension eggplant guide',
    url:'https://extension.umn.edu/garden-and-home/yard-and-garden/gardening-in-minnesota/growing-eggplant',
  }],
  ['zinnias',{
    label:'Direct sow: soil 70°F or warmer',
    source:'University of Minnesota Extension zinnia guide',
    url:'https://extension.umn.edu/garden-and-home/yard-and-garden/gardening-in-minnesota/zinnia',
  }],
]);
export function plantingTemperatureNote(plantId:string) { return notes.get(plantId); }
