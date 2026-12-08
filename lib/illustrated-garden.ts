export const gardenArtwork='/garden-watercolor.webp';
export const gardenArtworkSize={width:1536,height:1024} as const;
export const areas={
 flowers:[145,6,1220,153], herbs:[28,162,195,678], garlic:[282,153,328,285],
 'green-peppers':[669,154,345,284], okra:[1051,151,369,287],
 'tomatoes-left':[250,442,373,415],'tomatoes-middle':[648,443,362,415],
 'hot-peppers-right':[1049,430,393,230],'hot-peppers-bottom':[1066,652,385,251],
} as const;
export type IllustratedBed=keyof typeof areas;
export function artBed(id:string):IllustratedBed|undefined{
 return Object.hasOwn(areas,id)?id as IllustratedBed:undefined;
}
export function cropBed(name:string,source:IllustratedBed):IllustratedBed|undefined {
 const n=name.trim().toLowerCase();
 if(/\btomato(?:es)?\b/.test(n))return source.startsWith('tomatoes-')?source:'tomatoes-left';
 if(/\b(?:hot pepper|habanero|serrano|scotch bonnet|jalapeño|jalapeno)\b/.test(n))return source.startsWith('hot-peppers-')?source:'hot-peppers-right';
 if(/\b(?:bell|green|sweet) peppers?\b/.test(n))return 'green-peppers';
 if(n==='basil'||n==='parsley')return 'herbs';
 if(n==='zinnia')return 'flowers';
 if(n==='garlic'||n==='okra')return n;
}
