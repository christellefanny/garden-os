import type { LayoutItem } from "@/lib/layout-design";
import styles from "./LayoutMiniPreview.module.css";

type PreviewItem = Pick<LayoutItem, "id" | "x" | "y" | "w" | "h"> & {kind: LayoutItem["kind"]; color?: string};
const fills: Record<LayoutItem["kind"], string> = {Bed:"#91a988",Container:"#c79266",Path:"#d9cdb2",Border:"#b1bc91",Wall:"#a99c88"};
export default function LayoutMiniPreview({items}: {items: readonly PreviewItem[]}) {
  const valid = items.filter(item => [item.x,item.y,item.w,item.h].every(Number.isFinite) && item.w > 0 && item.h > 0);
  return <svg className={styles.preview} viewBox="0 0 100 100" aria-label={valid.length ? "Diagram preview" : "Empty canvas preview"} role="img">
    <rect width="100" height="100" fill="#f4efe2" />
    {[20,40,60,80].map(line => <path key={line} d={`M0 ${line}h100M${line} 0v100`} stroke="#e9e2d2" strokeWidth=".4" />)}
    {valid.map(item => {
      const fill = item.color && /^#[0-9a-f]{6}$/i.test(item.color) ? item.color : fills[item.kind] ?? fills.Bed;
      return item.kind === "Container"
        ? <ellipse key={item.id} cx={item.x+item.w/2} cy={item.y+item.h/2} rx={item.w/2} ry={item.h/2} fill={fill} stroke="#665c47" strokeWidth=".8" />
        : <rect key={item.id} x={item.x} y={item.y} width={item.w} height={item.h} rx={item.kind === "Bed" ? "2" : "1"} fill={fill} stroke="#665c47" strokeWidth=".7" />;
    })}
    {!valid.length && <text x="50" y="51" textAnchor="middle" fill="#675d4a" fontSize="6">Blank layout</text>}
  </svg>;
}
