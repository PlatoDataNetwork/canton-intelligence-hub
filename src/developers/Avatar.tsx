import { useState } from "react";
import { hue, initials, isLogin } from "./data";
import { ResponsiveImage } from '@/components/ResponsiveImage';

export function DevAvatar({ name, size }: { name: string; size: number }) {
  const [failed, setFailed] = useState(false);
  const style = { width: size, height: size, fontSize: size * 0.38, background: `hsl(${hue(name)} 35% 22%)`, color: `hsl(${hue(name)} 80% 78%)` };
  if (isLogin(name) && !failed) return <ResponsiveImage className="dv-av" src={`https://github.com/${name}.png?size=${size * 2}`} alt="" width={size} height={size} loading="lazy" onError={() => setFailed(true)} style={style} />;
  return <span className="dv-av" style={style} aria-hidden>{initials(name)}</span>;
}
