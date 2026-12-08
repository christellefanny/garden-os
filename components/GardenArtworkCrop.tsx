import {areas,gardenArtwork,gardenArtworkSize,type IllustratedBed} from '@/lib/illustrated-garden';
export default function GardenArtworkCrop({bed,className}:{bed:IllustratedBed;className?:string}){
 return <svg viewBox={areas[bed].join(' ')} preserveAspectRatio="xMidYMid slice" className={className}
    aria-hidden="true" focusable="false" data-garden-art={bed}>
   <image href={gardenArtwork} width={gardenArtworkSize.width} height={gardenArtworkSize.height}/>
 </svg>;
}
