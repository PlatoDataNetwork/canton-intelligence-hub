import { useState } from "react";
import { hue, initials, isLogin } from "./data";
import { ResponsiveImage } from '@/components/ResponsiveImage';

/** GitHub avatar: exact by account id or login when known; else a name that looks like a login; else initials. */
export function DevAvatar({ name, size, login, gid }: { name: string; size: number; login?: string | null; gid?: number | null }) {
  const [failed, setFailed] = useState(false);
  const style = { width: size, height: size, fontSize: size * 0.38, background: `hsl(${hue(name)} 35% 22%)`, color: `hsl(${hue(name)} 80% 78%)` };
  const src = gid ? `https://avatars.githubusercontent.com/u/${gid}?s=${size * 2}&v=4` : login ? `https://github.com/${login}.png?size=${size * 2}` : isLogin(name) ? `https://github.com/${name}.png?size=${size * 2}` : null;
  if (src && !failed) return <ResponsiveImage className="dv-av" src={src} alt="" width={size} height={size} loading="lazy" onError={() => setFailed(true)} style={style} />;
  return <span className="dv-av" style={style} aria-hidden>{initials(name)}</span>;
}
