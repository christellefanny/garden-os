import {SampleBedReplay} from '@/components/BedReplay';
export const metadata={title:'Bed replay preview · Garden Atelier',robots:{index:false,follow:false}};
export default function Preview() {
  return <main className="seasonal-page min-h-screen px-4 py-6 sm:px-8">
    <div className="mx-auto max-w-3xl">
      <h1 className="editorial-title text-4xl">Season-to-Season Memory</h1>
      <p className="seasonal-muted mt-2">Try April for overwintered garlic, July for succession, and August for photo pins. Then build a next-year draft. Everything on this page uses sample data.</p>
      <SampleBedReplay/>
    </div>
  </main>;
}
